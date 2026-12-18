import type { Socket } from 'socket.io-client';

export type VoiceMode = 'open' | 'ptt' | 'listen' | 'deaf';

export interface VoicePeerState {
  mode: VoiceMode;
  speaking: boolean;
  voiceSessionId?: string;
}

export interface RemoteVoicePeerTarget {
  playerId: string;
  voiceSessionId: string;
}

export type PeerConnStatus = 'connecting' | 'connected' | 'relay' | 'failed';

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  {
    urls: [
      'turn:openrelay.metered.ca:80',
      'turn:openrelay.metered.ca:443',
      'turn:openrelay.metered.ca:443?transport=tcp',
    ],
    username: 'openrelayproject',
    credential: 'openrelayproject',
  },
];

function getRtcConfig(): RTCConfiguration {
  const custom = import.meta.env.VITE_ICE_SERVERS_JSON as string | undefined;
  if (custom) {
    try {
      const parsed = JSON.parse(custom) as RTCIceServer[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return { iceServers: parsed };
      }
    } catch {
      // fallback default
    }
  }
  return { iceServers: DEFAULT_ICE_SERVERS };
}

interface PeerEntry {
  pc: RTCPeerConnection;
  remoteSessionId: string;
  polite: boolean;
  makingOffer: boolean;
  ignoreOffer: boolean;
  pendingIce: RTCIceCandidateInit[];
  fallbackTimer: number | null;
}

/**
 * Quản lý Voice trực tiếp lai 2 tầng (WebRTC P2P + Tự động chuyển tiếp PCM qua Socket.IO):
 * - Tầng 1: WebRTC P2P (Perfect Negotiation + hàng đợi ICE) khi 2 máy nối trực tiếp được.
 * - Tầng 2: Tự động chuyển sang Socket.IO Audio Relay (16kHz Int16 PCM qua Web Audio) sau 3.5 giây
 *   hoặc khi WebRTC gặp lỗi NAT/4G/firewall — đảm bảo KHÔNG BAO GIỜ bị "Lỗi nối mạng"!
 */
export class VoiceManager {
  private socket: Socket;
  private myPlayerId: string;
  private voiceSessionId: string;
  private mode: VoiceMode = 'deaf';
  private pttPressed = false;
  private localStream: MediaStream | null = null;
  private rawMicStream: MediaStream | null = null;
  private micGainNode: GainNode | null = null;
  private inputGain = 1.0;
  private outputVolume = 1.0;
  private peers = new Map<string, PeerEntry>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private peerStatuses: Record<string, PeerConnStatus> = {};
  private audiblePeers: Set<string> | null = null;
  private sendablePeers: Set<string> | null = null;
  private onError: (msg: string | null) => void;
  private onStatusChange: (statuses: Record<string, PeerConnStatus>, audioBlocked: boolean) => void;
  private audioBlocked = false;

  // Tầng 2: Web Audio Relay (gửi & phát PCM 16kHz qua Socket.IO khi bị chặn NAT/4G)
  private relayCtx: AudioContext | null = null;
  private relayOutputGain: GainNode | null = null;
  private relaySource: MediaStreamAudioSourceNode | null = null;
  private relayProcessor: ScriptProcessorNode | null = null;
  private relayZeroGain: GainNode | null = null;
  private relayPlayCursor = new Map<string, number>();
  private relayHangoverFrames = 0;

  constructor(
    socket: Socket,
    myPlayerId: string,
    onError: (msg: string | null) => void,
    onStatusChange?: (statuses: Record<string, PeerConnStatus>, audioBlocked: boolean) => void
  ) {
    this.socket = socket;
    this.myPlayerId = myPlayerId;
    this.voiceSessionId = `vs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this.onError = onError;
    this.onStatusChange = onStatusChange ?? (() => {});
  }

  public getMode(): VoiceMode {
    return this.mode;
  }

  public rotateSessionId() {
    this.voiceSessionId = `vs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  public reannounceState() {
    if (this.mode === 'deaf') return;
    this.rotateSessionId();
    this.applyMicTrackState();
  }

  private emitStatus() {
    this.onStatusChange({ ...this.peerStatuses }, this.audioBlocked);
  }

  public setInputGain(gain: number) {
    this.inputGain = Math.max(0, Math.min(2, gain));
    if (this.micGainNode && this.relayCtx) {
      this.micGainNode.gain.setTargetAtTime(this.inputGain, this.relayCtx.currentTime, 0.04);
    }
  }

  public setOutputVolume(vol: number) {
    this.outputVolume = Math.max(0, Math.min(1.5, vol));
    if (this.relayOutputGain && this.relayCtx) {
      this.relayOutputGain.gain.setTargetAtTime(this.outputVolume, this.relayCtx.currentTime, 0.04);
    }
    for (const audio of this.audioEls.values()) {
      audio.volume = Math.min(1, this.outputVolume);
    }
  }

  private ensureRelayContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.relayCtx) {
      this.relayCtx = new AudioCtx();
      this.relayOutputGain = this.relayCtx.createGain();
      this.relayOutputGain.gain.value = this.outputVolume;
      this.relayOutputGain.connect(this.relayCtx.destination);
    }
    if (this.relayCtx.state !== 'running') {
      void this.relayCtx.resume().catch(() => {});
    }
    return this.relayCtx;
  }

  private needsRelaySending(): boolean {
    const micLive = this.mode === 'open' || (this.mode === 'ptt' && this.pttPressed);
    if (!micLive || !this.localStream) return false;
    return Object.values(this.peerStatuses).some((st) => st === 'relay' || st === 'failed');
  }

  private syncRelayCapture() {
    const shouldCapture = this.needsRelaySending();
    if (!shouldCapture) {
      this.stopRelayCapture();
      return;
    }
    if (this.relayProcessor) return;
    const ctx = this.ensureRelayContext();
    if (!ctx || !this.localStream) return;

    try {
      const source = ctx.createMediaStreamSource(this.localStream);
      // 2048 mẫu (~42ms ở 48kHz) giúp giảm một nửa độ giật khi mạng 4G/Wi-Fi có gói đến trễ
      const processor = ctx.createScriptProcessor(2048, 1, 1);
      const zeroGain = ctx.createGain();
      zeroGain.gain.value = 0;

      const targetRate = 16000;
      const inRate = ctx.sampleRate || 48000;
      const ratio = Math.max(1, inRate / targetRate);

      processor.onaudioprocess = (ev) => {
        if (!this.needsRelaySending()) return;
        const input = ev.inputBuffer.getChannelData(0);

        // Kiểm tra ngưỡng giọng nói kèm đuôi giữ tiếng (hangover ~350ms) để KHÔNG cắt mất đầu/đuôi chữ
        let sumSq = 0;
        for (let i = 0; i < input.length; i += 2) {
          sumSq += input[i] * input[i];
        }
        const rms = Math.sqrt(sumSq / (input.length / 2));
        if (rms >= 0.0018) {
          this.relayHangoverFrames = 8; // ~340ms giữ tiếng tự nhiên sau mỗi âm tiết
        } else if (this.relayHangoverFrames > 0) {
          this.relayHangoverFrames -= 1;
        } else {
          return;
        }

        // Lọc trung bình (box-filter downsampling) chống méo tiếng aliasing khi hạ từ 48kHz -> 16kHz
        const outLen = Math.floor(input.length / ratio);
        const pcm = new Int16Array(outLen);
        for (let i = 0; i < outLen; i++) {
          const start = Math.floor(i * ratio);
          const end = Math.min(input.length, Math.max(start + 1, Math.floor((i + 1) * ratio)));
          let acc = 0;
          for (let k = start; k < end; k++) {
            acc += input[k];
          }
          const avg = acc / (end - start);
          const clamped = Math.max(-1, Math.min(1, avg));
          pcm[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
        }
        this.socket.emit('voice:relay_pcm', {
          sampleRate: Math.round(inRate / ratio),
          pcm: pcm.buffer,
        });
      };

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(ctx.destination);

      this.relaySource = source;
      this.relayProcessor = processor;
      this.relayZeroGain = zeroGain;
    } catch {
      // ignore audio capture setup errors
    }
  }

  private stopRelayCapture() {
    if (this.relayProcessor) {
      this.relayProcessor.onaudioprocess = null;
      try {
        this.relayProcessor.disconnect();
      } catch {
        // ignore
      }
      this.relayProcessor = null;
    }
    if (this.relaySource) {
      try {
        this.relaySource.disconnect();
      } catch {
        // ignore
      }
      this.relaySource = null;
    }
    if (this.relayZeroGain) {
      try {
        this.relayZeroGain.disconnect();
      } catch {
        // ignore
      }
      this.relayZeroGain = null;
    }
  }

  /**
   * Cập nhật bộ lọc Voice theo phòng (dành riêng cho Ai Là Thủ Phạm?):
   * - audiblePeers: danh sách playerId mình được phép NGHE (null = nghe tất cả)
   * - sendablePeers: danh sách playerId được phép NGHE mình nói (null = gửi tới tất cả)
   */
  public setProximityFilter(
    audiblePeerIds: Set<string> | null,
    sendablePeerIds: Set<string> | null
  ) {
    this.audiblePeers = audiblePeerIds;
    this.sendablePeers = sendablePeerIds;

    // 1. Tắt/mở loa nghe từng peer ngay lập tức
    for (const [peerId, audio] of this.audioEls.entries()) {
      const canHear = this.audiblePeers === null || this.audiblePeers.has(peerId);
      audio.muted = this.mode === 'deaf' || !canHear;
    }

    // 2. Ngắt/khôi phục track micro gửi đi cho từng WebRTC peer (người ngoài phòng không nhận gói âm thanh)
    const micTrack = this.localStream?.getAudioTracks()[0] ?? null;
    for (const [peerId, entry] of this.peers.entries()) {
      const canSend = this.sendablePeers === null || this.sendablePeers.has(peerId);
      const audioSender = entry.pc.getSenders().find((s) => s.track?.kind === 'audio' || !s.track);
      if (audioSender) {
        const targetTrack = canSend ? micTrack : null;
        if (audioSender.track !== targetTrack) {
          void audioSender.replaceTrack(targetTrack).catch(() => {});
        }
      }
    }
  }

  /** Nhận & phát gói âm thanh PCM chuyển tiếp từ máy chủ khi WebRTC P2P không nối được */
  public handleRelayPcm(fromPlayerId: string, sampleRate: number, rawPcm: ArrayBuffer | Uint8Array) {
    if (this.mode === 'deaf' || fromPlayerId === this.myPlayerId) return;
    if (this.audiblePeers !== null && !this.audiblePeers.has(fromPlayerId)) return;
    // Nếu WebRTC P2P với người này đã kết nối thành công thì không phát trùng
    if (this.peerStatuses[fromPlayerId] === 'connected') return;

    const ctx = this.ensureRelayContext();
    if (!ctx) return;

    if (this.peerStatuses[fromPlayerId] !== 'relay') {
      this.peerStatuses[fromPlayerId] = 'relay';
      this.emitStatus();
      this.syncRelayCapture();
    }

    if (ctx.state !== 'running') {
      if (!this.audioBlocked) {
        this.audioBlocked = true;
        this.emitStatus();
      }
      return;
    }

    try {
      const int16 =
        rawPcm instanceof Uint8Array
          ? new Int16Array(rawPcm.buffer, rawPcm.byteOffset, Math.floor(rawPcm.byteLength / 2))
          : new Int16Array(rawPcm);
      if (int16.length === 0) return;

      const float32 = new Float32Array(int16.length);
      for (let i = 0; i < int16.length; i++) {
        float32[i] = int16[i] / 0x8000;
      }

      // Làm mượt 3ms ở đầu & cuối gói để triệt tiêu tiếng "tách/rè" khi nối gói
      const fadeSamples = Math.min(48, Math.floor(float32.length / 6));
      for (let i = 0; i < fadeSamples; i++) {
        const gain = i / fadeSamples;
        float32[i] *= gain;
        float32[float32.length - 1 - i] *= gain;
      }

      const safeRate = Math.max(8000, Math.min(48000, Math.round(sampleRate || 16000)));
      const buf = ctx.createBuffer(1, float32.length, safeRate);
      buf.copyToChannel(float32, 0);

      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(this.relayOutputGain ?? ctx.destination);

      const now = ctx.currentTime;
      const prevCursor = this.relayPlayCursor.get(fromPlayerId) ?? 0;
      // Bộ đệm chống giật thích ứng (Jitter Buffer ~110ms): hấp thụ độ trễ chập chờn của 4G/Wi-Fi
      const startAt =
        prevCursor > now + 0.005 && prevCursor - now < 0.45
          ? prevCursor
          : now + 0.11;
      src.start(startAt);
      this.relayPlayCursor.set(fromPlayerId, startAt + buf.duration);
    } catch {
      // ignore malformed chunk
    }
  }

  /** Gọi khi người dùng chạm vào nút để mở khóa autoplay loa trên iOS/Android */
  public unlockRemoteAudio() {
    if (this.relayCtx && this.relayCtx.state !== 'running') {
      void this.relayCtx.resume().catch(() => {});
    }
    let stillBlocked = false;
    for (const [peerId, audio] of this.audioEls.entries()) {
      const canHear = this.audiblePeers === null || this.audiblePeers.has(peerId);
      audio.muted = this.mode === 'deaf' || !canHear;
      audio.volume = Math.min(1, this.outputVolume);
      void audio.play().catch(() => {
        stillBlocked = true;
      });
    }
    this.audioBlocked = stillBlocked;
    this.emitStatus();
  }

  private async ensureMicStream(): Promise<MediaStream | null> {
    if (this.localStream && this.localStream.getAudioTracks().some((t) => t.readyState === 'live')) {
      return this.localStream;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.onError('Trình duyệt cần mở bằng HTTPS (như link Render) để cấp quyền micro.');
      return null;
    }
    try {
      const rawStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
          sampleRate: 48000,
        },
        video: false,
      });
      this.rawMicStream = rawStream;
      // Chuỗi lọc giọng nói sạch (Highpass lọc ù nền + Lowpass chống chói + Compressor cân đều âm lượng + Gain)
      const ctx = this.ensureRelayContext();
      if (ctx) {
        try {
          const src = ctx.createMediaStreamSource(rawStream);
          const hpFilter = ctx.createBiquadFilter();
          hpFilter.type = 'highpass';
          hpFilter.frequency.value = 95;

          const lpFilter = ctx.createBiquadFilter();
          lpFilter.type = 'lowpass';
          lpFilter.frequency.value = 7200;

          const compressor = ctx.createDynamicsCompressor();
          compressor.threshold.value = -24;
          compressor.knee.value = 24;
          compressor.ratio.value = 4;
          compressor.attack.value = 0.005;
          compressor.release.value = 0.15;

          const gainNode = ctx.createGain();
          gainNode.gain.value = this.inputGain;

          const dest = ctx.createMediaStreamDestination();
          src.connect(hpFilter);
          hpFilter.connect(lpFilter);
          lpFilter.connect(compressor);
          compressor.connect(gainNode);
          gainNode.connect(dest);

          this.micGainNode = gainNode;
          this.localStream = dest.stream;
          for (const t of this.localStream.getAudioTracks()) {
            try {
              t.contentHint = 'speech';
            } catch {
              // ignore unsupported browsers
            }
          }
        } catch {
          this.localStream = rawStream;
        }
      } else {
        this.localStream = rawStream;
      }
      this.onError(null);
      return this.localStream;
    } catch {
      this.onError('Không mở được micro — bạn có thể chuyển sang chế độ “Chỉ nghe” hoặc cấp quyền mic.');
      return null;
    }
  }

  private stopLocalMic() {
    this.stopRelayCapture();
    this.micGainNode = null;
    if (this.rawMicStream) {
      for (const track of this.rawMicStream.getTracks()) {
        track.stop();
      }
      this.rawMicStream = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) {
        track.stop();
      }
      this.localStream = null;
    }
  }

  private applyMicTrackState() {
    const active = this.mode === 'open' || (this.mode === 'ptt' && this.pttPressed);
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = active;
      }
    }
    this.syncRelayCapture();
    this.socket.emit('voice:state', {
      mode: this.mode,
      speaking: active,
      voiceSessionId: this.voiceSessionId,
    });
  }

  public async setMode(nextMode: VoiceMode, activePeers: RemoteVoicePeerTarget[]): Promise<VoiceMode> {
    this.onError(null);
    this.pttPressed = false;
    const wasDeaf = this.mode === 'deaf';

    if (nextMode === 'deaf') {
      this.mode = 'deaf';
      this.destroyAllPeers();
      this.stopLocalMic();
      this.socket.emit('voice:state', {
        mode: 'deaf',
        speaking: false,
        voiceSessionId: this.voiceSessionId,
      });
      return 'deaf';
    }

    if (wasDeaf) {
      this.rotateSessionId();
    }

    this.ensureRelayContext();

    if (nextMode === 'open' || nextMode === 'ptt') {
      const stream = await this.ensureMicStream();
      if (!stream) {
        this.mode = 'listen';
        this.syncPeers(activePeers);
        this.applyMicTrackState();
        return 'listen';
      }
      this.mode = nextMode;
      const micTrack = stream.getAudioTracks()[0];
      for (const [peerId, entry] of this.peers.entries()) {
        const audioTransceiver = entry.pc.getTransceivers().find(
          (t) => t.receiver.track?.kind === 'audio' || t.sender.track?.kind === 'audio'
        );
        if (audioTransceiver && micTrack) {
          audioTransceiver.direction = 'sendrecv';
          await audioTransceiver.sender.replaceTrack(micTrack).catch(() => {});
          void this.negotiatePeer(peerId, entry);
        } else if (micTrack) {
          entry.pc.addTrack(micTrack, stream);
          void this.negotiatePeer(peerId, entry);
        }
      }
    } else {
      this.mode = 'listen';
      for (const entry of this.peers.values()) {
        for (const sender of entry.pc.getSenders()) {
          if (sender.track?.kind === 'audio') {
            await sender.replaceTrack(null).catch(() => {});
          }
        }
      }
      this.stopLocalMic();
    }

    this.unlockRemoteAudio();
    this.syncPeers(activePeers);
    this.applyMicTrackState();
    return this.mode;
  }

  public setPttPressed(pressed: boolean) {
    if (this.mode !== 'ptt') return;
    if (this.pttPressed === pressed) return;
    this.pttPressed = pressed;
    this.applyMicTrackState();
  }

  public syncPeers(remotePeers: RemoteVoicePeerTarget[]) {
    if (this.mode === 'deaf') {
      this.destroyAllPeers();
      return;
    }
    const wantedMap = new Map<string, string>();
    for (const p of remotePeers) {
      if (p.playerId !== this.myPlayerId) {
        wantedMap.set(p.playerId, p.voiceSessionId || p.playerId);
      }
    }

    for (const [peerId, entry] of Array.from(this.peers.entries())) {
      const nextSessionId = wantedMap.get(peerId);
      if (!nextSessionId || entry.remoteSessionId !== nextSessionId) {
        this.closePeer(peerId);
      }
    }

    for (const [peerId, remoteSessionId] of wantedMap.entries()) {
      if (!this.peers.has(peerId)) {
        const isInitiator = this.myPlayerId < peerId;
        this.createPeer(peerId, isInitiator, remoteSessionId);
      }
    }
    this.syncRelayCapture();
  }

  private activateRelayFallback(peerId: string, entry: PeerEntry) {
    if (entry.fallbackTimer !== null) {
      window.clearTimeout(entry.fallbackTimer);
      entry.fallbackTimer = null;
    }
    if (this.peerStatuses[peerId] === 'connected') return;
    this.peerStatuses[peerId] = 'relay';
    this.emitStatus();
    this.syncRelayCapture();
  }

  private createPeer(peerId: string, initiateOffer: boolean, remoteSessionId: string): PeerEntry {
    const pc = new RTCPeerConnection(getRtcConfig());
    const entry: PeerEntry = {
      pc,
      remoteSessionId,
      polite: this.myPlayerId > peerId,
      makingOffer: false,
      ignoreOffer: false,
      pendingIce: [],
      fallbackTimer: null,
    };
    this.peers.set(peerId, entry);
    this.peerStatuses[peerId] = 'connecting';
    this.emitStatus();

    // Cho WebRTC P2P đủ 6 giây bắt tay ICE/TURN trên 4G trước khi tự động chuyển sang Relay!
    entry.fallbackTimer = window.setTimeout(() => {
      entry.fallbackTimer = null;
      if (this.peers.get(peerId) === entry && this.peerStatuses[peerId] !== 'connected') {
        this.activateRelayFallback(peerId, entry);
      }
    }, 6000);

    const micTrack = this.localStream?.getAudioTracks()[0];
    const canSendToPeer = this.sendablePeers === null || this.sendablePeers.has(peerId);
    if (micTrack && this.localStream && canSendToPeer) {
      const sender = pc.addTrack(micTrack, this.localStream);
      // Tối ưu bitrate giọng nói Opus ổn định (~32 kbps) cho mạng 4G/Wi-Fi yếu
      try {
        const params = sender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = 32000;
        void sender.setParameters(params).catch(() => {});
      } catch {
        // ignore unsupported setParameters
      }
    } else {
      pc.addTransceiver('audio', { direction: 'sendrecv' });
    }

    pc.onicecandidate = (ev) => {
      if (ev.candidate) {
        this.socket.emit('voice:signal', {
          targetPlayerId: peerId,
          data: { type: 'ice', candidate: ev.candidate.toJSON() },
        });
      }
    };

    pc.ontrack = (ev) => {
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      let audio = this.audioEls.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioEls.set(peerId, audio);
      }
      audio.srcObject = stream;
      const canHear = this.audiblePeers === null || this.audiblePeers.has(peerId);
      audio.muted = this.mode === 'deaf' || !canHear;
      audio.volume = Math.min(1, this.outputVolume);
      void audio
        .play()
        .then(() => {
          if (this.audioBlocked) {
            this.audioBlocked = false;
            this.emitStatus();
          }
        })
        .catch(() => {
          this.audioBlocked = true;
          this.emitStatus();
        });
    };

    const updateConnState = () => {
      const s = pc.connectionState;
      const ice = pc.iceConnectionState;
      if (s === 'connected' || ice === 'connected' || ice === 'completed') {
        if (entry.fallbackTimer !== null) {
          window.clearTimeout(entry.fallbackTimer);
          entry.fallbackTimer = null;
        }
        this.peerStatuses[peerId] = 'connected';
        this.emitStatus();
        this.syncRelayCapture();
      } else if (s === 'failed' || ice === 'failed' || s === 'disconnected') {
        // Không báo lỗi đỏ nữa -> lập tức chuyển sang Relay qua máy chủ để nghe nói mượt!
        this.activateRelayFallback(peerId, entry);
      } else if (s === 'closed') {
        this.closePeer(peerId);
      }
    };

    pc.onconnectionstatechange = updateConnState;
    pc.oniceconnectionstatechange = updateConnState;

    if (initiateOffer) {
      void this.negotiatePeer(peerId, entry);
    }

    return entry;
  }

  private async negotiatePeer(peerId: string, entry: PeerEntry) {
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer();
      if (entry.pc.signalingState !== 'stable') return;
      await entry.pc.setLocalDescription(offer);
      this.socket.emit('voice:signal', {
        targetPlayerId: peerId,
        data: { type: 'offer', sdp: entry.pc.localDescription },
      });
    } catch {
      // ignore transient negotiation errors
    } finally {
      entry.makingOffer = false;
    }
  }

  private async flushPendingIce(entry: PeerEntry) {
    if (!entry.pc.remoteDescription) return;
    while (entry.pendingIce.length > 0) {
      const cand = entry.pendingIce.shift()!;
      try {
        await entry.pc.addIceCandidate(new RTCIceCandidate(cand));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }

  public async handleSignal(fromPlayerId: string, data: Record<string, unknown>) {
    if (this.mode === 'deaf') return;
    let entry = this.peers.get(fromPlayerId);
    if (!entry) {
      entry = this.createPeer(fromPlayerId, false, '');
    }
    const { pc } = entry;

    try {
      if (data.type === 'offer' && data.sdp) {
        const offerCollision = entry.makingOffer || pc.signalingState !== 'stable';
        entry.ignoreOffer = !entry.polite && offerCollision;
        if (entry.ignoreOffer) return;

        if (offerCollision) {
          await pc.setLocalDescription({ type: 'rollback' });
        }
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
        await this.flushPendingIce(entry);
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.socket.emit('voice:signal', {
          targetPlayerId: fromPlayerId,
          data: { type: 'answer', sdp: pc.localDescription },
        });
      } else if (data.type === 'answer' && data.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
          await this.flushPendingIce(entry);
        }
      } else if (data.type === 'ice' && data.candidate) {
        const cand = data.candidate as RTCIceCandidateInit;
        if (!pc.remoteDescription) {
          entry.pendingIce.push(cand);
        } else if (!entry.ignoreOffer) {
          await pc.addIceCandidate(new RTCIceCandidate(cand));
        }
      }
    } catch {
      // ignore transient SDP/ICE errors
    }
  }

  private closePeer(peerId: string) {
    const entry = this.peers.get(peerId);
    if (entry) {
      if (entry.fallbackTimer !== null) {
        window.clearTimeout(entry.fallbackTimer);
        entry.fallbackTimer = null;
      }
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
      this.peers.delete(peerId);
    }
    delete this.peerStatuses[peerId];
    this.relayPlayCursor.delete(peerId);
    const audio = this.audioEls.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      this.audioEls.delete(peerId);
    }
    this.syncRelayCapture();
    this.emitStatus();
  }

  public destroyAllPeers() {
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
    this.stopRelayCapture();
  }

  public dispose() {
    this.destroyAllPeers();
    this.stopLocalMic();
    if (this.relayCtx) {
      void this.relayCtx.close().catch(() => {});
      this.relayCtx = null;
    }
  }
}
