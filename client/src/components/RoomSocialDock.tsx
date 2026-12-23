import React, { useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';
import { PlayerAvatar, type AvatarId } from './illustrations/Avatars';
import { IconCheers, IconClap, IconClose, IconFlame, IconSpark } from './icons/HoiIcons';
import {
  audioEngine,
  MUSIC_CATALOG,
  MUSIC_CATEGORIES,
  type AudioPrefs,
  type MusicRuntimeState,
} from '../lib/audioEngine';
import {
  VoiceManager,
  type PeerConnStatus,
  type RemoteVoicePeerTarget,
  type VoiceMode,
  type VoicePeerState,
} from '../lib/voiceManager';
import type { ClientRoomSnapshot } from '../lib/types';

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  avatar: string;
  text: string;
  time: number;
  isSpectator: boolean;
  deadChannel?: boolean;
}

interface ReactionBurst {
  id: string;
  playerName: string;
  reaction: ReactionId;
}

type ReactionId = 'clap' | 'cheers' | 'laugh' | 'flame' | 'heart' | 'spark';

/* Icon vẽ tay bổ sung cho bộ biểu cảm (không dùng emoji) */
const IconHeartHand: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 20s-7-4.5-8.5-9A5 5 0 0 1 12 6.5 5 5 0 0 1 20.5 11C19 15.5 12 20 12 20Z" />
  </svg>
);

const IconLaughHand: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" />
    <path d="M8 10l2-1.2L8 7.6M16 10l-2-1.2 2-1.2" />
    <path d="M8 14c1 2.4 7 2.4 8 0Z" />
  </svg>
);

const IconMic: React.FC<{ size?: number; muted?: boolean }> = ({ size = 15, muted = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3M8.5 21h7" />
    {muted && <path d="M4 4l16 16" />}
  </svg>
);

const IconChat: React.FC<{ size?: number }> = ({ size = 15 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5v-8Z" />
  </svg>
);

const IconSound: React.FC<{ size?: number; off?: boolean }> = ({ size = 15, off = false }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M11 5L6 9H3v6h3l5 4V5Z" />
    {off ? (
      <path d="M16 9l5 6M21 9l-5 6" />
    ) : (
      <>
        <path d="M15.5 8.5a5 5 0 0 1 0 7" />
        <path d="M18.5 6a8.5 8.5 0 0 1 0 12" />
      </>
    )}
  </svg>
);

const REACTIONS: Array<{ id: ReactionId; label: string; color: string; render: (s: number) => React.ReactNode }> = [
  { id: 'clap', label: 'Vỗ tay', color: '#294C42', render: (s) => <IconClap size={s} /> },
  { id: 'cheers', label: 'Cụng ly', color: '#B28426', render: (s) => <IconCheers size={s} /> },
  { id: 'laugh', label: 'Cười xỉu', color: '#C76B47', render: (s) => <IconLaughHand size={s} /> },
  { id: 'flame', label: 'Cháy quá', color: '#B84A2E', render: (s) => <IconFlame size={s} /> },
  { id: 'heart', label: 'Thả tim', color: '#B84A2E', render: (s) => <IconHeartHand size={s} /> },
  { id: 'spark', label: 'Trầm trồ', color: '#294C42', render: (s) => <IconSpark size={s} /> },
];

const VOICE_MODES: Array<{ id: VoiceMode; title: string; desc: string }> = [
  { id: 'open', title: 'Luôn bật mic', desc: 'Nói chuyện trực tiếp tự do' },
  { id: 'ptt', title: 'Giữ để nói', desc: 'Giữ nút (hoặc phím Space) khi nói' },
  { id: 'listen', title: 'Chỉ nghe', desc: 'Tắt mic của bạn, vẫn nghe cả hội' },
  { id: 'deaf', title: 'Không nghe', desc: 'Tắt toàn bộ mic và âm thanh voice' },
];

interface RoomSocialDockProps {
  socket: Socket;
  snapshot: ClientRoomSnapshot;
  onLeaveRoom?: () => void;
  onEndGame?: () => void;
}

/**
 * Thanh tiện ích gắn gọn ở ĐỈNH PHÒNG (sticky top) — KHÔNG BAO GIỜ che các nút chơi game bên dưới!
 * Tích hợp Chat, 6 biểu cảm vẽ tay, Voice 4 chế độ và Bộ chỉnh 4 mức âm lượng chi tiết.
 */
export const RoomSocialDock: React.FC<RoomSocialDockProps> = ({
  socket,
  snapshot,
  onLeaveRoom,
  onEndGame,
}) => {
  const [openTab, setOpenTab] = useState<'chat' | 'voice' | 'audio' | 'room' | null>(null);
  const [confirmAction, setConfirmAction] = useState<'leave' | 'end_game' | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [unreadCount, setUnreadCount] = useState(0);
  const [bursts, setBursts] = useState<ReactionBurst[]>([]);

  const [voiceMode, setVoiceMode] = useState<VoiceMode>('deaf');
  const [voicePeers, setVoicePeers] = useState<Record<string, VoicePeerState>>({});
  const [peerConnStatuses, setPeerConnStatuses] = useState<Record<string, PeerConnStatus>>({});
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [pttHolding, setPttHolding] = useState(false);

  const [audioPrefs, setAudioPrefs] = useState<AudioPrefs>(() => audioEngine.getPrefs());
  const [musicRuntime, setMusicRuntime] = useState<MusicRuntimeState>(() =>
    audioEngine.getRuntimeState()
  );
  const [musicControlBusy, setMusicControlBusy] = useState(false);

  useEffect(() => {
    return audioEngine.subscribe((next) => setMusicRuntime(next));
  }, []);

  const setTableMusicController = (targetPlayerId: string | null) => {
    setMusicControlBusy(true);
    socket.emit('room:music_controller', { targetPlayerId }, () => {
      setMusicControlBusy(false);
    });
  };

  const voiceMgrRef = useRef<VoiceManager | null>(null);
  const openTabRef = useRef(openTab);
  openTabRef.current = openTab;
  const voicePeersRef = useRef(voicePeers);
  voicePeersRef.current = voicePeers;
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Tách Voice & Chat người đã bị loại trong Đêm Ở Hội (Ma Sói)
  const maSoiPub =
    snapshot.game &&
    String(snapshot.game.public.gameId ?? '') === 'dem-o-hoi' &&
    snapshot.game.public.phase !== 'GAME_OVER'
      ? (snapshot.game.public as unknown as { aliveIds?: string[] })
      : null;

  const isMaSoiDead =
    Boolean(maSoiPub) && !(maSoiPub?.aliveIds ?? []).includes(snapshot.me.playerId);

  useEffect(() => {
    const mgr = voiceMgrRef.current;
    if (!mgr) return;
    if (!maSoiPub || !maSoiPub.aliveIds) {
      mgr.setProximityFilter(null, null);
      return;
    }
    const aliveSet = new Set(maSoiPub.aliveIds);
    const audible = new Set<string>();
    const sendable = new Set<string>();
    for (const p of snapshot.players) {
      if (p.id === snapshot.me.playerId) continue;
      const peerAlive = aliveSet.has(p.id);
      // Người sống chỉ nghe người sống; người đã bị loại/khán giả nghe được tất cả
      if (!isMaSoiDead ? peerAlive : true) {
        audible.add(p.id);
      }
      // Người sống nói -> cả bàn nghe; người đã bị loại nói -> CHỈ người đã bị loại/khán giả nghe!
      if (!isMaSoiDead || !peerAlive) {
        sendable.add(p.id);
      }
    }
    mgr.setProximityFilter(audible, sendable);
  }, [maSoiPub, isMaSoiDead, snapshot.me.playerId, snapshot.players]);

  const toRemoteTargets = (peers: Record<string, VoicePeerState>): RemoteVoicePeerTarget[] =>
    Object.entries(peers)
      .filter(([, st]) => st.mode !== 'deaf')
      .map(([playerId, st]) => ({
        playerId,
        voiceSessionId: st.voiceSessionId ?? playerId,
      }));

  // Khởi tạo VoiceManager & áp dụng âm lượng Voice vào / ra đã lưu
  useEffect(() => {
    const storageKey = `hoi_voice_mode_${snapshot.room.code}`;
    const mgr = new VoiceManager(
      socket,
      snapshot.me.playerId,
      (msg) => setVoiceError(msg),
      (statuses, blocked) => {
        setPeerConnStatuses(statuses);
        setAudioBlocked(blocked);
      }
    );
    const savedAudio = audioEngine.getPrefs();
    mgr.setInputGain(savedAudio.voiceInputGain);
    mgr.setOutputVolume(savedAudio.voiceOutputVolume);
    voiceMgrRef.current = mgr;

    try {
      const savedMode = sessionStorage.getItem(storageKey) as VoiceMode | null;
      if (savedMode && savedMode !== 'deaf') {
        void mgr.setMode(savedMode, toRemoteTargets(voicePeersRef.current)).then((applied) => {
          setVoiceMode(applied);
        });
      }
    } catch {
      // ignore
    }

    const onSocketReconnect = () => {
      mgr.reannounceState();
      mgr.unlockRemoteAudio();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        mgr.unlockRemoteAudio();
      }
    };
    socket.on('connect', onSocketReconnect);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      socket.off('connect', onSocketReconnect);
      document.removeEventListener('visibilitychange', onVisible);
      mgr.dispose();
      voiceMgrRef.current = null;
    };
  }, [socket, snapshot.me.playerId, snapshot.room.code]);

  // Lắng nghe Chat, Biểu cảm & Voice từ server
  useEffect(() => {
    const onHistory = (data: { messages?: ChatMessage[] }) => {
      if (Array.isArray(data.messages)) setMessages(data.messages);
    };
    const onChatMsg = (msg: ChatMessage) => {
      setMessages((prev) => [...prev.slice(-59), msg]);
      if (msg.playerId !== snapshot.me.playerId) {
        audioEngine.playSfx('chat');
        if (openTabRef.current !== 'chat') setUnreadCount((c) => c + 1);
      }
    };
    const onReaction = (burst: { id: string; playerName: string; reaction: ReactionId }) => {
      audioEngine.playSfx('reaction');
      setBursts((prev) => [
        ...prev.slice(-4),
        { id: burst.id, playerName: burst.playerName, reaction: burst.reaction },
      ]);
      window.setTimeout(() => {
        setBursts((prev) => prev.filter((b) => b.id !== burst.id));
      }, 2400);
    };
    const onVoicePeers = (data: { peers?: Record<string, VoicePeerState> }) => {
      const peers = data.peers ?? {};
      setVoicePeers(peers);
      voiceMgrRef.current?.syncPeers(toRemoteTargets(peers));
    };
    const onVoiceSignal = (payload: { fromPlayerId: string; data: Record<string, unknown> }) => {
      void voiceMgrRef.current?.handleSignal(payload.fromPlayerId, payload.data);
    };
    const onVoiceRelayPcm = (payload: {
      fromPlayerId: string;
      sampleRate: number;
      pcm: ArrayBuffer | Uint8Array;
    }) => {
      voiceMgrRef.current?.handleRelayPcm(payload.fromPlayerId, payload.sampleRate, payload.pcm);
    };

    socket.on('room:chat_history', onHistory);
    socket.on('room:chat_message', onChatMsg);
    socket.on('room:reaction_burst', onReaction);
    socket.on('voice:peers', onVoicePeers);
    socket.on('voice:signal', onVoiceSignal);
    socket.on('voice:relay_pcm', onVoiceRelayPcm);
    return () => {
      socket.off('room:chat_history', onHistory);
      socket.off('room:chat_message', onChatMsg);
      socket.off('room:reaction_burst', onReaction);
      socket.off('voice:peers', onVoicePeers);
      socket.off('voice:signal', onVoiceSignal);
      socket.off('voice:relay_pcm', onVoiceRelayPcm);
    };
  }, [socket, snapshot.me.playerId]);

  useEffect(() => {
    if (openTab === 'chat') {
      setUnreadCount(0);
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [openTab, messages.length]);

  useEffect(() => {
    if (voiceMode !== 'ptt') return;
    const isTyping = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || target.isContentEditable;
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat && !isTyping(e.target)) {
        e.preventDefault();
        setPttHolding(true);
        voiceMgrRef.current?.setPttPressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !isTyping(e.target)) {
        setPttHolding(false);
        voiceMgrRef.current?.setPttPressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [voiceMode]);

  const handleSelectVoiceMode = async (next: VoiceMode) => {
    audioEngine.unlock();
    const applied = await voiceMgrRef.current?.setMode(next, toRemoteTargets(voicePeersRef.current));
    const finalMode = applied ?? next;
    setVoiceMode(finalMode);
    setPttHolding(false);
    try {
      sessionStorage.setItem(`hoi_voice_mode_${snapshot.room.code}`, finalMode);
    } catch {
      // ignore
    }
  };

  const handleAudioPatch = (patch: Partial<AudioPrefs>) => {
    const next = audioEngine.updatePrefs(patch);
    setAudioPrefs(next);
    if (patch.voiceInputGain !== undefined) {
      voiceMgrRef.current?.setInputGain(next.voiceInputGain);
    }
    if (patch.voiceOutputVolume !== undefined) {
      voiceMgrRef.current?.setOutputVolume(next.voiceOutputVolume);
    }
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    audioEngine.unlock();
    socket.emit('room:chat', { text }, (res?: { ok?: boolean }) => {
      if (res?.ok) setChatInput('');
    });
  };

  const handleSendReaction = (reaction: ReactionId) => {
    audioEngine.unlock();
    socket.emit('room:reaction', { reaction });
  };

  const activeVoiceCount = Object.values(voicePeers).filter((v) => v.mode !== 'deaf').length;
  const someoneSpeaking = Object.values(voicePeers).some((v) => v.speaking);
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const onlineCount = snapshot.players.filter((p) => p.connected).length;

  return (
    <>
      {/* Thanh tiện ích gắn đỉnh phòng (không bao giờ che các nút chơi ở dưới!) */}
      <div className="hoi-room-bar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <span className="hoi-live-dot" style={{ backgroundColor: '#D6AD54' }} />
          <span style={{ fontSize: 12.5, fontWeight: 700, letterSpacing: '0.06em', color: '#F5E9CC', whiteSpace: 'nowrap' }}>
            {snapshot.room.code}
          </span>
          <span style={{ fontSize: 11.5, color: 'rgba(250, 245, 236, 0.72)', whiteSpace: 'nowrap' }}>
            • {onlineCount} người
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {/* Nút giữ để nói gọn ngay trên thanh đỉnh khi chọn chế độ Giữ nói */}
          {voiceMode === 'ptt' && (
            <button
              type="button"
              className={`hoi-bar-pill ${pttHolding ? 'active-warn' : 'active-gold'}`}
              onPointerDown={() => {
                setPttHolding(true);
                voiceMgrRef.current?.setPttPressed(true);
              }}
              onPointerUp={() => {
                setPttHolding(false);
                voiceMgrRef.current?.setPttPressed(false);
              }}
              onPointerLeave={() => {
                if (pttHolding) {
                  setPttHolding(false);
                  voiceMgrRef.current?.setPttPressed(false);
                }
              }}
              style={{ userSelect: 'none', touchAction: 'none' }}
            >
              <IconMic size={14} />
              <span>{pttHolding ? 'Đang nói' : 'Giữ nói'}</span>
            </button>
          )}

          <button
            type="button"
            className={`hoi-bar-pill ${openTab === 'chat' ? 'active-gold' : ''}`}
            aria-label="Mở Chat và Biểu cảm"
            onClick={() => {
              audioEngine.unlock();
              setOpenTab((t) => (t === 'chat' ? null : 'chat'));
            }}
          >
            <IconChat size={14} />
            <span>Chat</span>
            {unreadCount > 0 && (
              <span className="hoi-bar-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`hoi-bar-pill ${
              openTab === 'voice'
                ? 'active-gold'
                : voiceMode === 'open' || pttHolding
                  ? 'active-live'
                  : ''
            }`}
            aria-label="Mở cài đặt Voice trực tiếp"
            onClick={() => {
              audioEngine.unlock();
              setOpenTab((t) => (t === 'voice' ? null : 'voice'));
            }}
          >
            <IconMic size={14} muted={voiceMode === 'deaf' || voiceMode === 'listen'} />
            <span>
              {voiceMode === 'open'
                ? 'Mic mở'
                : voiceMode === 'ptt'
                  ? 'Giữ nói'
                  : voiceMode === 'listen'
                    ? 'Chỉ nghe'
                    : 'Voice'}
            </span>
            {someoneSpeaking && <span className="hoi-live-dot" style={{ backgroundColor: '#D6AD54' }} />}
          </button>

          <button
            type="button"
            className={`hoi-bar-pill ${openTab === 'audio' ? 'active-gold' : ''}`}
            aria-label="Cài đặt nhạc nền và âm lượng"
            onClick={() => {
              audioEngine.unlock();
              setConfirmAction(null);
              setOpenTab((t) => (t === 'audio' ? null : 'audio'));
            }}
            style={{ padding: '0 9px' }}
          >
            <IconSound size={15} off={!audioPrefs.bgmEnabled && !audioPrefs.sfxEnabled} />
          </button>

          {(onLeaveRoom || onEndGame) && (
            <button
              type="button"
              className={`hoi-bar-pill ${openTab === 'room' ? 'active-gold' : ''}`}
              aria-label="Tùy chọn rời bàn hoặc kết thúc ván"
              onClick={() => {
                setConfirmAction(null);
                setOpenTab((t) => (t === 'room' ? null : 'room'));
              }}
              style={{ padding: '0 10px' }}
            >
              <span>Thoát</span>
            </button>
          )}
        </div>
      </div>

      {/* Menu Thoát / Kết thúc ván luôn mở được ở mọi màn hình & mọi pha (kể cả khi đang chờ người mất mạng) */}
      {openTab === 'room' && (
        <div
          role="dialog"
          aria-label="Tùy chọn thoát bàn"
          style={{
            position: 'fixed',
            top: 54,
            right: 12,
            zIndex: 95,
            width: 'min(300px, calc(100vw - 24px))',
            backgroundColor: '#FAF7F0',
            border: '1.5px solid #203B32',
            borderRadius: 16,
            padding: 14,
            boxShadow: '0 12px 28px rgba(20, 38, 32, 0.28)',
            display: 'grid',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong style={{ fontSize: 14.5, color: '#203B32' }}>
              Bàn {snapshot.room.code}
            </strong>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              style={{ width: 32, height: 32, minWidth: 32, minHeight: 32 }}
              onClick={() => {
                setConfirmAction(null);
                setOpenTab(null);
              }}
            >
              <IconClose size={16} />
            </button>
          </div>

          {confirmAction === 'end_game' && onEndGame ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ fontSize: 13, color: '#203B32', lineHeight: 1.45 }}>
                Kết thúc ván hiện tại và đưa cả bàn về sảnh chọn trò?
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 40 }}
                  onClick={() => setConfirmAction(null)}
                >
                  Hủy
                </button>
                <button
                  type="button"
                  className="btn btn-coral btn-sm"
                  style={{ minHeight: 40 }}
                  onClick={() => {
                    setConfirmAction(null);
                    setOpenTab(null);
                    onEndGame();
                  }}
                >
                  Kết thúc ván
                </button>
              </div>
            </div>
          ) : confirmAction === 'leave' && onLeaveRoom ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <p style={{ fontSize: 13, color: '#203B32', lineHeight: 1.45 }}>
                Bạn chắc chắn muốn rời bàn <strong>{snapshot.room.code}</strong> và quay về trang chủ?
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ minHeight: 40 }}
                  onClick={() => setConfirmAction(null)}
                >
                  Ở lại
                </button>
                <button
                  type="button"
                  className="btn btn-coral btn-sm"
                  style={{ minHeight: 40 }}
                  onClick={() => {
                    setConfirmAction(null);
                    setOpenTab(null);
                    onLeaveRoom();
                  }}
                >
                  Rời bàn
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {onEndGame && (
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  style={{ minHeight: 44 }}
                  onClick={() => setConfirmAction('end_game')}
                >
                  Kết thúc ván về sảnh
                </button>
              )}
              {onLeaveRoom && (
                <button
                  type="button"
                  className="btn btn-ghost btn-block"
                  style={{ minHeight: 44, color: '#AF3442' }}
                  onClick={() => setConfirmAction('leave')}
                >
                  Rời bàn
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bong bóng biểu cảm vẽ tay nổi phía trên bên phải (không che nút dưới) */}
      {bursts.length > 0 && (
        <div
          aria-live="polite"
          style={{
            position: 'fixed',
            right: 16,
            top: 62,
            zIndex: 85,
            display: 'grid',
            gap: 7,
            pointerEvents: 'none',
          }}
        >
          {bursts.map((b) => {
            const def = REACTIONS.find((r) => r.id === b.reaction) ?? REACTIONS[0];
            return (
              <div
                key={b.id}
                className="hoi-reaction-float"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 7,
                  padding: '6px 12px',
                  borderRadius: 999,
                  backgroundColor: 'var(--bg-card)',
                  border: '1.5px solid var(--border-ink-strong)',
                  boxShadow: '0 4px 12px rgba(41, 37, 31, 0.16)',
                  color: def.color,
                  fontSize: 13,
                  fontWeight: 700,
                }}
              >
                {def.render(16)}
                <span style={{ color: 'var(--ink-primary)' }}>{b.playerName}</span>
                <span style={{ fontSize: 12, opacity: 0.85 }}>• {def.label}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Nền mờ bấm ngoài để đóng nhanh bảng Chat / Voice / Âm thanh */}
      {openTab && (
        <div
          onClick={() => setOpenTab(null)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 88,
            backgroundColor: 'rgba(41, 37, 31, 0.28)',
          }}
        />
      )}

      {/* Bảng trượt gọn ngay dưới thanh đỉnh */}
      {openTab && (
        <aside
          aria-label="Khung giao tiếp & cài đặt âm lượng"
          className="hoi-social-sheet"
        >
          {/* Thanh tab đầu khung */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 12px',
              backgroundColor: '#294C42',
              color: '#FAF5EC',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', gap: 6 }}>
              {([
                { id: 'chat', label: 'Chat & Icon' },
                { id: 'voice', label: `Voice (${activeVoiceCount})` },
                { id: 'audio', label: 'Âm lượng' },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setOpenTab(tab.id)}
                  style={{
                    padding: '5px 11px',
                    borderRadius: 999,
                    fontSize: 12.5,
                    fontWeight: 700,
                    backgroundColor: openTab === tab.id ? '#D6AD54' : 'rgba(250, 245, 236, 0.14)',
                    color: openTab === tab.id ? '#29251F' : '#FAF5EC',
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setOpenTab(null)}
              aria-label="Đóng khung trò chuyện"
              style={{
                width: 30,
                height: 30,
                borderRadius: 999,
                display: 'grid',
                placeItems: 'center',
                color: '#FAF5EC',
                backgroundColor: 'rgba(250, 245, 236, 0.14)',
              }}
            >
              <IconClose size={16} />
            </button>
          </div>

          {/* TAB 1: CHAT & BIỂU CẢM ICON */}
          {openTab === 'chat' && (
            <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
              {isMaSoiDead && (
                <div
                  style={{
                    padding: '7px 12px',
                    fontSize: 12,
                    fontWeight: 700,
                    background: '#FFF3D1',
                    color: '#8F3420',
                    borderBottom: '1px solid var(--border-ink)',
                  }}
                >
                  Kênh người đã bị loại — người còn sống không thấy tin nhắn của bạn
                </div>
              )}
              <div
                style={{
                  padding: '6px 10px 8px',
                  borderBottom: '1px solid var(--border-ink)',
                  backgroundColor: 'var(--bg-card)',
                  display: 'grid',
                  gap: 6,
                }}
              >
                <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-muted)' }}>
                  Cảm xúc phòng chat (bay trên màn hình cả bàn)
                </div>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(6, 1fr)',
                    gap: 6,
                  }}
                >
                  {REACTIONS.map((rx) => (
                    <button
                      key={rx.id}
                      type="button"
                      title={rx.label}
                      onClick={() => handleSendReaction(rx.id)}
                    style={{
                      display: 'grid',
                      justifyItems: 'center',
                      gap: 2,
                      padding: '6px 2px',
                      borderRadius: 10,
                      border: '1px solid var(--border-ink)',
                      backgroundColor: 'var(--bg-paper)',
                      color: rx.color,
                    }}
                  >
                    {rx.render(16)}
                    <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                      {rx.label.split(' ')[0]}
                    </span>
                  </button>
                ))}
                </div>
              </div>

              <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px', display: 'grid', gap: 8, alignContent: 'start', minHeight: 190 }}>
                {messages.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--ink-muted)', textAlign: 'center', padding: '24px 8px' }}>
                    Chưa có tin nhắn nào. Gửi lời chào hoặc thả biểu cảm khuấy động bàn chơi nhé!
                  </p>
                ) : (
                  messages.map((m) => {
                    const isMine = m.playerId === snapshot.me.playerId;
                    return (
                      <div
                        key={m.id}
                        style={{
                          display: 'flex',
                          flexDirection: isMine ? 'row-reverse' : 'row',
                          alignItems: 'flex-start',
                          gap: 8,
                        }}
                      >
                        <PlayerAvatar avatarId={(m.avatar as AvatarId) || 'fox'} size={26} />
                        <div
                          style={{
                            maxWidth: '78%',
                            padding: '7px 10px',
                            borderRadius: 12,
                            backgroundColor: isMine ? '#294C42' : 'var(--bg-card)',
                            color: isMine ? '#FAF5EC' : 'var(--ink-primary)',
                            border: '1px solid var(--border-ink-mid)',
                          }}
                        >
                          <div style={{ fontSize: 11, fontWeight: 700, opacity: 0.8, marginBottom: 2 }}>
                            {m.playerName}
                            {m.deadChannel ? ' · Đã bị loại' : ''} {m.isSpectator && '• Đang xem'}
                          </div>
                          <div style={{ fontSize: 13.5, lineHeight: 1.4, wordBreak: 'break-word' }}>
                            {m.text}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={chatEndRef} />
              </div>

              <form
                onSubmit={handleSendChat}
                style={{
                  padding: '8px 10px',
                  borderTop: '1px solid var(--border-ink)',
                  backgroundColor: 'var(--bg-card)',
                  display: 'flex',
                  gap: 8,
                }}
              >
                <input
                  className="input-paper"
                  style={{ minHeight: 38, padding: '6px 10px', fontSize: 14 }}
                  value={chatInput}
                  onChange={(e) => setChatInput(e.target.value)}
                  placeholder="Nhắn gì đó cho cả hội…"
                  maxLength={240}
                />
                <button type="submit" className="btn btn-pine btn-sm" style={{ flexShrink: 0 }}>
                  Gửi
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: VOICE TRỰC TIẾP */}
          {openTab === 'voice' && (
            <div style={{ padding: 12, overflowY: 'auto', display: 'grid', gap: 10 }}>
              {isMaSoiDead && (
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    fontSize: 12,
                    fontWeight: 700,
                    background: '#FFF3D1',
                    color: '#8F3420',
                  }}
                >
                  Voice người đã bị loại — tiếng của bạn không truyền tới người còn sống
                </div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {VOICE_MODES.map((m) => {
                  const active = voiceMode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => void handleSelectVoiceMode(m.id)}
                      style={{
                        textAlign: 'left',
                        padding: '9px 10px',
                        borderRadius: 12,
                        border: active
                          ? '1.75px solid var(--border-ink-strong)'
                          : '1px solid var(--border-ink-mid)',
                        backgroundColor: active ? 'var(--mustard-tint)' : 'var(--bg-card)',
                      }}
                    >
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{m.title}</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {m.desc}
                      </div>
                    </button>
                  );
                })}
              </div>

              {voiceMode === 'ptt' && (
                <button
                  type="button"
                  className={`btn btn-block ${pttHolding ? 'btn-terracotta' : 'btn-pine'}`}
                  onPointerDown={() => {
                    setPttHolding(true);
                    voiceMgrRef.current?.setPttPressed(true);
                  }}
                  onPointerUp={() => {
                    setPttHolding(false);
                    voiceMgrRef.current?.setPttPressed(false);
                  }}
                  onPointerLeave={() => {
                    if (pttHolding) {
                      setPttHolding(false);
                      voiceMgrRef.current?.setPttPressed(false);
                    }
                  }}
                  style={{ userSelect: 'none', touchAction: 'none' }}
                >
                  <IconMic size={17} />
                  {pttHolding ? 'Đang nói… (thả tay để ngắt)' : 'Giữ nút này để nói'}
                </button>
              )}

              {audioBlocked && voiceMode !== 'deaf' && (
                <button
                  type="button"
                  className="btn btn-terracotta btn-sm btn-block"
                  onClick={() => voiceMgrRef.current?.unlockRemoteAudio()}
                >
                  Trình duyệt đang chặn loa — Chạm để bật tiếng nghe bạn bè
                </button>
              )}

              {voiceError && (
                <p style={{ fontSize: 12.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                  {voiceError}
                </p>
              )}

              <div style={{ borderTop: '1px dashed var(--border-ink-mid)', paddingTop: 8 }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)', marginBottom: 6 }}>
                  TRONG KÊNH VOICE ({activeVoiceCount})
                </div>
                {activeVoiceCount === 0 ? (
                  <p style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                    Chưa có ai mở Voice. Chọn một chế độ phía trên để vào kênh thoại trực tiếp.
                  </p>
                ) : (
                  <div style={{ display: 'grid', gap: 6 }}>
                    {Object.entries(voicePeers)
                      .filter(([, st]) => st.mode !== 'deaf')
                      .map(([pid, st]) => {
                        const p = playerMap.get(pid);
                        if (!p) return null;
                        return (
                          <div
                            key={pid}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              padding: '6px 8px',
                              borderRadius: 10,
                              backgroundColor: st.speaking ? 'var(--pine-tint)' : 'var(--bg-card)',
                              border: '1px solid var(--border-ink)',
                              fontSize: 13,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <PlayerAvatar avatarId={p.avatar} size={24} />
                              <span style={{ fontWeight: 600 }}>{p.name}</span>
                            </div>
                            <span style={{ fontSize: 11.5, fontWeight: 700, color: st.speaking ? 'var(--pine)' : 'var(--ink-muted)' }}>
                              {pid !== snapshot.me.playerId && peerConnStatuses[pid] === 'connecting'
                                ? 'Đang nối âm thanh…'
                                : st.speaking
                                  ? peerConnStatuses[pid] === 'relay'
                                    ? 'Đang nói (ổn định)…'
                                    : 'Đang nói…'
                                  : st.mode === 'listen'
                                    ? 'Chỉ nghe'
                                    : peerConnStatuses[pid] === 'relay'
                                      ? 'Đã nối (ổn định)'
                                      : 'Đã kết nối'}
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: NHẠC NỀN BÀN CHƠI (1 MÁY PHÁT/PHÒNG) & BỘ CHỈNH ÂM LƯỢNG */}
          {openTab === 'audio' && (() => {
            const musicControllerId = snapshot.room.musicControllerId ?? null;
            const musicController = musicControllerId
              ? snapshot.players.find((p) => p.id === musicControllerId) ?? null
              : null;
            const isMusicController = musicControllerId === snapshot.me.playerId;
            const targetMeta = musicRuntime.targetCategory
              ? MUSIC_CATALOG[musicRuntime.targetCategory]
              : null;
            const statusText = (() => {
              if (!isMusicController) {
                return musicController
                  ? `Máy của ${musicController.name} đang phụ trách nhạc cho cả bàn.`
                  : 'Chưa có máy nào phụ trách nhạc của bàn.';
              }
              if (!audioPrefs.bgmEnabled) return 'Bạn đang giữ quyền phát nhạc — bấm Bật nhạc khi muốn nghe.';
              switch (musicRuntime.status) {
                case 'playing':
                  return targetMeta
                    ? `♪ Đang phát: ${targetMeta.title} · ${Math.round(audioPrefs.bgmVolume * 100)}%`
                    : '♪ Đang phát nhạc nền';
                case 'muted_by_phase':
                  return 'Tự tạm tắt nhạc ở pha này để cả bàn nghe rõ nhau.';
                case 'missing_file':
                  return targetMeta
                    ? `Chưa có file âm thanh (${targetMeta.title}) — trò chơi vẫn chạy bình thường.`
                    : 'Chưa có file nhạc cho mục này — trò chơi vẫn chạy bình thường.';
                case 'blocked_autoplay':
                  return 'Trình duyệt cần bạn chạm 1 lần để mở tiếng.';
                case 'paused_hidden':
                  return 'Đã tạm dừng khi ẩn màn hình.';
                default:
                  return 'Đang tắt nhạc nền.';
              }
            })();

            return (
              <div style={{ padding: 13, overflowY: 'auto', display: 'grid', gap: 11 }}>
                {/* Quyền phụ trách nhạc cho bàn (chỉ 1 thiết bị phát / phòng) */}
                <div className="hoi-volume-card">
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>Nhạc nền của bàn (1 máy phát)</div>
                      <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                        {statusText}
                      </div>
                    </div>
                    {isMusicController && (
                      <button
                        type="button"
                        className={audioPrefs.bgmEnabled ? 'btn btn-pine btn-sm' : 'btn btn-coral btn-sm'}
                        style={{ minHeight: 34, padding: '0 12px', fontSize: 12.5, flexShrink: 0 }}
                        onClick={() => {
                          audioEngine.unlock();
                          handleAudioPatch({ bgmEnabled: !audioPrefs.bgmEnabled });
                        }}
                      >
                        {audioPrefs.bgmEnabled ? 'Tắt nhạc' : 'Bật nhạc'}
                      </button>
                    )}
                  </div>

                  {isMusicController && musicRuntime.status === 'blocked_autoplay' && (
                    <button
                      type="button"
                      className="btn btn-coral btn-sm"
                      style={{ minHeight: 36, fontSize: 12.5 }}
                      onClick={() => audioEngine.unlock()}
                    >
                      Chạm để mở tiếng trên thiết bị này
                    </button>
                  )}

                  {isMusicController && (
                    <>
                      <input
                        type="range"
                        aria-label="Âm lượng nhạc nền"
                        min={0}
                        max={100}
                        value={Math.round(audioPrefs.bgmVolume * 100)}
                        disabled={!audioPrefs.bgmEnabled}
                        onChange={(e) => handleAudioPatch({ bgmVolume: Number(e.target.value) / 100 })}
                        className="hoi-slider"
                      />
                      <label
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          fontSize: 12,
                          color: 'var(--ink-primary)',
                        }}
                      >
                        <span>Bật nhạc rất nhẹ cho trò tâm sự (Chuyện Ở Hiên Nhà)</span>
                        <input
                          type="checkbox"
                          checked={audioPrefs.allowHeartMusic}
                          onChange={(e) => handleAudioPatch({ allowHeartMusic: e.target.checked })}
                          style={{ width: 17, height: 17, accentColor: '#285847' }}
                        />
                      </label>
                    </>
                  )}

                  {/* Nút nhận / nhường / chuyển quyền phát nhạc rõ ràng */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
                    {!isMusicController && (musicControllerId === null || snapshot.me.isHost) && (
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        style={{ minHeight: 34, fontSize: 12 }}
                        disabled={musicControlBusy}
                        onClick={() => setTableMusicController(snapshot.me.playerId)}
                      >
                        Nhận quyền phát nhạc
                      </button>
                    )}
                    {isMusicController && (
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        style={{ minHeight: 34, fontSize: 12 }}
                        disabled={musicControlBusy}
                        onClick={() => setTableMusicController(null)}
                      >
                        Nhường quyền phát nhạc
                      </button>
                    )}
                  </div>

                  {/* Chủ phòng chỉ định người phụ trách nhạc */}
                  {snapshot.me.isHost && snapshot.players.length > 1 && (
                    <div style={{ display: 'grid', gap: 4, marginTop: 4 }}>
                      <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                        Chủ phòng chỉ định máy phát nhạc:
                      </span>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {snapshot.players.map((p) => {
                          const assigned = p.id === musicControllerId;
                          return (
                            <button
                              key={p.id}
                              type="button"
                              disabled={musicControlBusy}
                              onClick={() => setTableMusicController(assigned ? null : p.id)}
                              style={{
                                minHeight: 30,
                                padding: '3px 9px',
                                borderRadius: 999,
                                fontSize: 11.5,
                                fontWeight: 600,
                                cursor: 'pointer',
                                border: assigned ? '1.5px solid #285847' : '1px solid #DEDCD3',
                                background: assigned ? '#EAF2EC' : '#FAF7F0',
                                color: '#203B32',
                              }}
                            >
                              {assigned ? '♪ ' : ''}
                              {p.name}
                              {p.id === snapshot.me.playerId ? ' (Bạn)' : ''}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Danh mục 5 nhóm nhạc Việt Nam theo từng nhịp chơi */}
                  <div style={{ display: 'grid', gap: 5, marginTop: 6 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-secondary)' }}>
                      Danh mục nhạc tự động theo nhịp bàn:
                    </span>
                    {MUSIC_CATEGORIES.map((cat) => {
                      const isTarget = musicRuntime.targetCategory === cat.id;
                      const isPlaying = isTarget && musicRuntime.status === 'playing';
                      return (
                        <div
                          key={cat.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '6px 9px',
                            borderRadius: 10,
                            border: isTarget ? '1.5px solid #285847' : '1px solid #E8E3D8',
                            background: isTarget ? '#EAF2EC' : '#FAF7F0',
                          }}
                        >
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: 12, fontWeight: 700, color: '#203B32' }}>
                              {isPlaying ? '♪ ' : ''}
                              {cat.title}
                            </div>
                            <div style={{ fontSize: 10.5, color: '#68736C' }}>{cat.subtitle}</div>
                          </div>
                          <span
                            style={{
                              fontSize: 10,
                              fontWeight: 700,
                              padding: '2px 7px',
                              borderRadius: 999,
                              background: isPlaying ? '#285847' : '#EAE5DA',
                              color: isPlaying ? '#FAF7F0' : '#203B32',
                              flexShrink: 0,
                            }}
                          >
                            {isPlaying ? 'Đang phát' : cat.id}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

              {/* Hiệu ứng âm thanh game */}
              <div className="hoi-volume-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 13.5, fontWeight: 700 }}>Hiệu ứng âm thanh game</div>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-secondary)' }}>
                      {audioPrefs.sfxEnabled ? `${Math.round(audioPrefs.sfxVolume * 100)}%` : 'Đang tắt'}
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    aria-label="Bật tắt hiệu ứng game"
                    checked={audioPrefs.sfxEnabled}
                    onChange={(e) => {
                      handleAudioPatch({ sfxEnabled: e.target.checked });
                      if (e.target.checked) audioEngine.playSfx('lantern_chime');
                    }}
                    style={{ width: 19, height: 19, accentColor: '#294C42' }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Âm lượng hiệu ứng game"
                  min={0}
                  max={100}
                  value={Math.round(audioPrefs.sfxVolume * 100)}
                  disabled={!audioPrefs.sfxEnabled}
                  onChange={(e) => handleAudioPatch({ sfxVolume: Number(e.target.value) / 100 })}
                  className="hoi-slider"
                />
              </div>

              {/* Voice vào (Mic Gain) */}
              <div className="hoi-volume-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>Voice vào (Âm lượng Mic)</div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--pine)' }}>
                    {Math.round(audioPrefs.voiceInputGain * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Âm lượng mic đầu vào"
                  min={0}
                  max={200}
                  value={Math.round(audioPrefs.voiceInputGain * 100)}
                  onChange={(e) => handleAudioPatch({ voiceInputGain: Number(e.target.value) / 100 })}
                  className="hoi-slider"
                />
              </div>

              {/* Voice ra (Loa bạn bè) */}
              <div className="hoi-volume-card">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>Voice ra (Âm lượng Loa)</div>
                  <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--pine)' }}>
                    {Math.round(audioPrefs.voiceOutputVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Âm lượng loa đầu ra"
                  min={0}
                  max={150}
                  value={Math.round(audioPrefs.voiceOutputVolume * 100)}
                  onChange={(e) => handleAudioPatch({ voiceOutputVolume: Number(e.target.value) / 100 })}
                  className="hoi-slider"
                />
              </div>

              <button
                type="button"
                className="btn btn-paper btn-sm"
                onClick={() => audioEngine.playSfx('card_play')}
              >
                Nghe thử hiệu ứng âm thanh
              </button>
            </div>
            );
          })()}
        </aside>
      )}
    </>
  );
};
