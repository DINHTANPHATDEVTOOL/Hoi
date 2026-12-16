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

export type PeerConnStatus = 'connecting' | 'connected' | 'failed';

const DEFAULT_ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  // OpenRelay TURN công khai miễn phí hỗ trợ xuyên NAT 4G/5G và Wi-Fi chặn P2P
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
  restartedIce: boolean;
}

/**
 * Quản lý Voice trực tiếp WebRTC (Perfect Negotiation + hàng đợi ICE + gắn <audio> vào DOM + TURN xuyên NAT):
 * - 4 chế độ: Luôn bật mic (open), Giữ để nói (ptt), Chỉ nghe (listen), Không nghe (deaf)
 * - Khắc phục triệt để lỗi không nghe nhau do rớt ICE sớm, thiếu ev.streams[0], chặn autoplay di động và NAT 4G
 */
export class VoiceManager {
  private socket: Socket;
  private myPlayerId: string;
  private voiceSessionId: string;
  private mode: VoiceMode = 'deaf';
  private pttPressed = false;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, PeerEntry>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private peerStatuses: Record<string, PeerConnStatus> = {};
  private onError: (msg: string | null) => void;
  private onStatusChange: (statuses: Record<string, PeerConnStatus>, audioBlocked: boolean) => void;
  private audioBlocked = false;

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

  public rotateSessionId() {
    this.voiceSessionId = `vs_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }

  public reannounceState() {
    if (this.mode === 'deaf') return;
    this.rotateSessionId();
    this.applyMicTrackState();
  }

  public getMode(): VoiceMode {
    return this.mode;
  }

  private emitStatus() {
    this.onStatusChange({ ...this.peerStatuses }, this.audioBlocked);
  }

  /** Gọi khi người dùng chạm vào nút để mở khóa autoplay loa trên iOS/Android */
  public unlockRemoteAudio() {
    let stillBlocked = false;
    for (const audio of this.audioEls.values()) {
      audio.muted = this.mode === 'deaf';
      audio.volume = 1;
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
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      this.localStream = stream;
      this.onError(null);
      return stream;
    } catch {
      this.onError('Không mở được micro — bạn có thể chuyển sang chế độ “Chỉ nghe” hoặc cấp quyền mic.');
      return null;
    }
  }

  private stopLocalMic() {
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
      // Gắn hoặc thay thế track mic trên các kết nối hiện có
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
      // Chế độ Chỉ nghe (listen)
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

    // Đóng kết nối cũ nếu người đó rời kênh HOẶC vừa out ra vào lại (đổi voiceSessionId)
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
  }

  private createPeer(peerId: string, initiateOffer: boolean, remoteSessionId: string): PeerEntry {
    const pc = new RTCPeerConnection(getRtcConfig());
    // Người có ID lớn hơn đóng vai "polite peer" để không bao giờ bị xung đột offer (glare)
    const entry: PeerEntry = {
      pc,
      remoteSessionId,
      polite: this.myPlayerId > peerId,
      makingOffer: false,
      ignoreOffer: false,
      pendingIce: [],
      restartedIce: false,
    };
    this.peers.set(peerId, entry);
    this.peerStatuses[peerId] = 'connecting';
    this.emitStatus();

    const micTrack = this.localStream?.getAudioTracks()[0];
    if (micTrack && this.localStream) {
      pc.addTrack(micTrack, this.localStream);
    } else {
      // Dùng sendrecv để về sau chuyển sang bật mic chỉ cần replaceTrack mà không lệch m-line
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
      // Quan trọng: luôn fallback sang new MediaStream([ev.track]) nếu ev.streams[0] trống!
      const stream = ev.streams && ev.streams[0] ? ev.streams[0] : new MediaStream([ev.track]);
      let audio = this.audioEls.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        audio.style.display = 'none';
        // Gắn trực tiếp vào DOM để iOS Safari & Chrome Mobile không tắt tiếng hoặc thu hồi audio
        document.body.appendChild(audio);
        this.audioEls.set(peerId, audio);
      }
      audio.srcObject = stream;
      audio.muted = this.mode === 'deaf';
      audio.volume = 1;
      void audio.play().then(() => {
        if (this.audioBlocked) {
          this.audioBlocked = false;
          this.emitStatus();
        }
      }).catch(() => {
        this.audioBlocked = true;
        this.emitStatus();
      });
    };

    const updateConnState = () => {
      const s = pc.connectionState;
      const ice = pc.iceConnectionState;
      if (s === 'connected' || ice === 'connected' || ice === 'completed') {
        this.peerStatuses[peerId] = 'connected';
        this.emitStatus();
      } else if (s === 'failed' || ice === 'failed') {
        if (!entry.restartedIce && !entry.polite) {
          entry.restartedIce = true;
          void this.negotiatePeer(peerId, entry, true);
        } else {
          this.peerStatuses[peerId] = 'failed';
          this.emitStatus();
        }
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

  private async negotiatePeer(peerId: string, entry: PeerEntry, iceRestart = false) {
    try {
      entry.makingOffer = true;
      const offer = await entry.pc.createOffer(iceRestart ? { iceRestart: true } : undefined);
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
          // Xếp hàng ICE candidate đến sớm để không bao giờ bị rơi mất!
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
      entry.pc.onicecandidate = null;
      entry.pc.ontrack = null;
      entry.pc.onconnectionstatechange = null;
      entry.pc.oniceconnectionstatechange = null;
      entry.pc.close();
      this.peers.delete(peerId);
    }
    delete this.peerStatuses[peerId];
    const audio = this.audioEls.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      this.audioEls.delete(peerId);
    }
    this.emitStatus();
  }

  public destroyAllPeers() {
    for (const peerId of Array.from(this.peers.keys())) {
      this.closePeer(peerId);
    }
  }

  public dispose() {
    this.destroyAllPeers();
    this.stopLocalMic();
  }
}
