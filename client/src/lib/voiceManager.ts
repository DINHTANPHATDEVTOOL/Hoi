import type { Socket } from 'socket.io-client';

export type VoiceMode = 'open' | 'ptt' | 'listen' | 'deaf';

export interface VoicePeerState {
  mode: VoiceMode;
  speaking: boolean;
}

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

/**
 * Quản lý kết nối Voice trực tiếp WebRTC (mesh P2P) qua Socket.IO signaling:
 * - Hỗ trợ 4 chế độ: Luôn bật mic (open), Giữ để nói (ptt), Chỉ nghe (listen), Tắt hoàn toàn (deaf)
 * - Tự tránh xung đột offer bằng quy tắc so sánh playerId
 */
export class VoiceManager {
  private socket: Socket;
  private myPlayerId: string;
  private mode: VoiceMode = 'deaf';
  private pttPressed = false;
  private localStream: MediaStream | null = null;
  private peers = new Map<string, RTCPeerConnection>();
  private audioEls = new Map<string, HTMLAudioElement>();
  private onError: (msg: string | null) => void;

  constructor(socket: Socket, myPlayerId: string, onError: (msg: string | null) => void) {
    this.socket = socket;
    this.myPlayerId = myPlayerId;
    this.onError = onError;
  }

  public getMode(): VoiceMode {
    return this.mode;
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
    this.socket.emit('voice:state', { mode: this.mode, speaking: active });
  }

  public async setMode(nextMode: VoiceMode, activePeerIds: string[]): Promise<VoiceMode> {
    this.onError(null);
    this.pttPressed = false;

    if (nextMode === 'deaf') {
      this.mode = 'deaf';
      this.destroyAllPeers();
      this.stopLocalMic();
      this.socket.emit('voice:state', { mode: 'deaf', speaking: false });
      return 'deaf';
    }

    if (nextMode === 'open' || nextMode === 'ptt') {
      const stream = await this.ensureMicStream();
      if (!stream) {
        // Fallback sang chỉ nghe nếu không cấp được mic
        this.mode = 'listen';
        this.syncPeers(activePeerIds);
        this.applyMicTrackState();
        return 'listen';
      }
      this.mode = nextMode;
      // Gắn track mic vào các peer đang có (nếu trước đó đang ở chế độ chỉ nghe)
      for (const [peerId, pc] of this.peers.entries()) {
        const hasAudioSender = pc.getSenders().some((s) => s.track?.kind === 'audio');
        if (!hasAudioSender) {
          for (const track of stream.getAudioTracks()) {
            pc.addTrack(track, stream);
          }
          void this.renegotiate(peerId, pc);
        }
      }
    } else {
      // Chế độ Chỉ nghe (listen)
      this.mode = 'listen';
      this.stopLocalMic();
    }

    // Bỏ tắt tiếng các audio element từ xa
    for (const audio of this.audioEls.values()) {
      audio.muted = false;
      void audio.play().catch(() => {});
    }

    this.syncPeers(activePeerIds);
    this.applyMicTrackState();
    return this.mode;
  }

  public setPttPressed(pressed: boolean) {
    if (this.mode !== 'ptt') return;
    if (this.pttPressed === pressed) return;
    this.pttPressed = pressed;
    this.applyMicTrackState();
  }

  public syncPeers(remoteVoicePeerIds: string[]) {
    if (this.mode === 'deaf') {
      this.destroyAllPeers();
      return;
    }
    const wanted = new Set(remoteVoicePeerIds.filter((id) => id !== this.myPlayerId));

    // Đóng kết nối với người đã rời phòng hoặc chuyển sang deaf
    for (const peerId of Array.from(this.peers.keys())) {
      if (!wanted.has(peerId)) {
        this.closePeer(peerId);
      }
    }

    // Tạo kết nối với người mới vào voice
    for (const peerId of wanted) {
      if (!this.peers.has(peerId)) {
        const shouldInitiate = this.myPlayerId < peerId;
        this.createPeer(peerId, shouldInitiate);
      }
    }
  }

  private createPeer(peerId: string, initiateOffer: boolean): RTCPeerConnection {
    const pc = new RTCPeerConnection(RTC_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        pc.addTrack(track, this.localStream);
      }
    } else {
      // Đảm bảo vẫn nhận được âm thanh chiều về khi đang ở chế độ Chỉ nghe
      pc.addTransceiver('audio', { direction: 'recvonly' });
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
      const stream = ev.streams[0];
      if (!stream) return;
      let audio = this.audioEls.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.setAttribute('playsinline', 'true');
        this.audioEls.set(peerId, audio);
      }
      audio.srcObject = stream;
      audio.muted = this.mode === 'deaf';
      void audio.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
      }
    };

    if (initiateOffer) {
      void this.renegotiate(peerId, pc);
    }

    return pc;
  }

  private async renegotiate(peerId: string, pc: RTCPeerConnection) {
    try {
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.socket.emit('voice:signal', {
        targetPlayerId: peerId,
        data: { type: 'offer', sdp: pc.localDescription },
      });
    } catch {
      // ignore transient renegotiation errors
    }
  }

  public async handleSignal(fromPlayerId: string, data: Record<string, unknown>) {
    if (this.mode === 'deaf') return;
    let pc = this.peers.get(fromPlayerId);
    if (!pc) {
      pc = this.createPeer(fromPlayerId, false);
    }

    try {
      if (data.type === 'offer' && data.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.socket.emit('voice:signal', {
          targetPlayerId: fromPlayerId,
          data: { type: 'answer', sdp: pc.localDescription },
        });
      } else if (data.type === 'answer' && data.sdp) {
        if (pc.signalingState === 'have-local-offer') {
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp as RTCSessionDescriptionInit));
        }
      } else if (data.type === 'ice' && data.candidate) {
        await pc.addIceCandidate(new RTCIceCandidate(data.candidate as RTCIceCandidateInit));
      }
    } catch {
      // ignore stale ICE/SDP candidates
    }
  }

  private closePeer(peerId: string) {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.onicecandidate = null;
      pc.ontrack = null;
      pc.close();
      this.peers.delete(peerId);
    }
    const audio = this.audioEls.get(peerId);
    if (audio) {
      audio.srcObject = null;
      this.audioEls.delete(peerId);
    }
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
