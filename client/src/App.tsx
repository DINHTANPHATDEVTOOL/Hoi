import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { HomeScreen } from './screens/HomeScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { RoomSocialDock } from './components/RoomSocialDock';
import { audioEngine } from './lib/audioEngine';
import type { AvatarId } from './components/illustrations/Avatars';
import type { GameId } from './data/games';

// Tách gói tải (Code-Splitting) cho từng màn trò chơi để trang chủ & sảnh tải siêu nhanh trên 4G
const TruthOrDareScreen = lazy(() =>
  import('./screens/TruthOrDareScreen').then((m) => ({ default: m.TruthOrDareScreen }))
);
const PartyGamesScreen = lazy(() =>
  import('./screens/PartyGamesScreen').then((m) => ({ default: m.PartyGamesScreen }))
);
const SecretAndHeartGamesScreen = lazy(() =>
  import('./screens/SecretAndHeartGamesScreen').then((m) => ({ default: m.SecretAndHeartGamesScreen }))
);
const CardGamesScreen = lazy(() =>
  import('./screens/CardGamesScreen').then((m) => ({ default: m.CardGamesScreen }))
);
const DoiSacScreen = lazy(() =>
  import('./screens/DoiSacScreen').then((m) => ({ default: m.DoiSacScreen }))
);
const TinHayXaoScreen = lazy(() =>
  import('./screens/TinHayXaoScreen').then((m) => ({ default: m.TinHayXaoScreen }))
);
const AiLaThuPhamScreen = lazy(() =>
  import('./screens/AiLaThuPhamScreen').then((m) => ({ default: m.AiLaThuPhamScreen }))
);
const MatThuScreen = lazy(() =>
  import('./screens/MatThuScreen').then((m) => ({ default: m.MatThuScreen }))
);
const MaSoiScreen = lazy(() =>
  import('./screens/MaSoiScreen').then((m) => ({ default: m.MaSoiScreen }))
);
const UaVeGiVayScreen = lazy(() =>
  import('./screens/UaVeGiVayScreen').then((m) => ({ default: m.UaVeGiVayScreen }))
);
const MeoQuayScreen = lazy(() =>
  import('./screens/MeoQuayScreen').then((m) => ({ default: m.MeoQuayScreen }))
);
const LuNgonTuScreen = lazy(() =>
  import('./screens/LuNgonTuScreen').then((m) => ({ default: m.LuNgonTuScreen }))
);
const CaDaoTucNguScreen = lazy(() =>
  import('./screens/CaDaoTucNguScreen').then((m) => ({ default: m.CaDaoTucNguScreen }))
);
const PartyVoiceGamesScreen = lazy(() =>
  import('./screens/PartyVoiceGamesScreen').then((m) => ({ default: m.PartyVoiceGamesScreen }))
);
const NoiLienCoiScreen = lazy(() =>
  import('./screens/NoiLienCoiScreen').then((m) => ({ default: m.NoiLienCoiScreen }))
);
const ChotDonScreen = lazy(() =>
  import('./screens/ChotDonScreen').then((m) => ({ default: m.ChotDonScreen }))
);
const GianhMicScreen = lazy(() =>
  import('./screens/GianhMicScreen').then((m) => ({ default: m.GianhMicScreen }))
);
const NhiemVuTrongBanScreen = lazy(() =>
  import('./screens/NhiemVuTrongBanScreen').then((m) => ({ default: m.NhiemVuTrongBanScreen }))
);
const CoTyPhuScreen = lazy(() =>
  import('./screens/CoTyPhuScreen').then((m) => ({ default: m.CoTyPhuScreen }))
);
const CoCaNguaScreen = lazy(() =>
  import('./screens/CoCaNguaScreen').then((m) => ({ default: m.CoCaNguaScreen }))
);
const DesignSystemScreen = lazy(() =>
  import('./screens/DesignSystemScreen').then((m) => ({ default: m.DesignSystemScreen }))
);
const BoardPrototypePreview = lazy(() =>
  import('./screens/BoardPrototypePreview').then((m) => ({ default: m.BoardPrototypePreview }))
);
const CaNguaGameArtPrototype = lazy(() =>
  import('./screens/CaNguaGameArtPrototype').then((m) => ({ default: m.CaNguaGameArtPrototype }))
);
const LegalScreen = lazy(() =>
  import('./screens/LegalScreen').then((m) => ({ default: m.LegalScreen }))
);
import type { LegalTab } from './screens/LegalScreen';
import {
  clearSession,
  createActionId,
  emitWithTimeout,
  extractRoomCodeFromUrl,
  getSocket,
  loadSession,
  saveSession,
} from './lib/socket';
import { loadProfile, saveProfile, type PlayerProfile } from './lib/profile';
import type { ClientRoomSnapshot, GameRoomSettings, TodConfig } from './lib/types';

/** Màn hình phục hồi khi chunk React.lazy tải lỗi (mất mạng tạm thời hoặc vừa deploy bản mới) */
class LazyErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; retryKey: number }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, retryKey: 0 };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '65dvh',
            display: 'grid',
            placeItems: 'center',
            padding: 24,
            textAlign: 'center',
          }}
        >
          <div
            style={{
              maxWidth: 340,
              background: '#FFFFFF',
              border: '1px solid #DEDCD3',
              borderRadius: 20,
              padding: '22px 20px',
              display: 'grid',
              gap: 12,
            }}
          >
            <h2 style={{ fontSize: 19, fontWeight: 700, color: '#203B32' }}>
              Chưa tải được bàn chơi
            </h2>
            <p style={{ fontSize: 14, color: '#68736C', lineHeight: 1.5 }}>
              Có thể mạng vừa chập chờn hoặc HỘI vừa cập nhật bản mới. Bấm thử lại để vào tiếp ngay nha.
            </p>
            <div style={{ display: 'grid', gap: 8 }}>
              <button
                type="button"
                className="btn btn-coral btn-block"
                onClick={() =>
                  this.setState((s) => ({ hasError: false, retryKey: s.retryKey + 1 }))
                }
              >
                Thử lại
              </button>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => window.location.reload()}
              >
                Tải lại trang
              </button>
            </div>
          </div>
        </div>
      );
    }
    return <React.Fragment key={this.state.retryKey}>{this.props.children}</React.Fragment>;
  }
}

export const App: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<ClientRoomSnapshot | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(() => loadProfile());
  const [initialInviteCode, setInitialInviteCode] = useState<string | null>(() => extractRoomCodeFromUrl());
  const [inviteConflict, setInviteConflict] = useState<{ oldRoomCode: string; newRoomCode: string } | null>(() => {
    const saved = loadSession();
    const urlCode = extractRoomCodeFromUrl();
    if (saved && urlCode && saved.roomCode.toUpperCase() !== urlCode.toUpperCase()) {
      return { oldRoomCode: saved.roomCode.toUpperCase(), newRoomCode: urlCode.toUpperCase() };
    }
    return null;
  });
  const [reconnecting, setReconnecting] = useState<boolean>(() => {
    const saved = loadSession();
    const urlCode = extractRoomCodeFromUrl();
    if (saved && urlCode && saved.roomCode.toUpperCase() !== urlCode.toUpperCase()) return false;
    return Boolean(saved);
  });
  const [reconnectTimedOut, setReconnectTimedOut] = useState(false);
  const [showDesignSystem, setShowDesignSystem] = useState<boolean>(
    () => typeof window !== 'undefined' && window.location.pathname === '/design-system'
  );
  const [legalTab, setLegalTab] = useState<LegalTab | null>(() => {
    if (typeof window === 'undefined') return null;
    if (window.location.pathname === '/terms') return 'terms';
    if (window.location.pathname === '/privacy') return 'privacy';
    return null;
  });
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [lastEventMessage, setLastEventMessage] = useState<string | null>(null);

  const inviteConflictRef = useRef(inviteConflict);
  inviteConflictRef.current = inviteConflict;
  const toastTimerRef = useRef<number | null>(null);
  const retryTimerRef = useRef<number | null>(null);
  const retryCountRef = useRef<number>(0);
  const prevAudioSnapRef = useRef<{
    status?: string;
    gameId?: string;
    phase?: string;
    version?: number;
    playerCount?: number;
  }>({});

  // Đồng bộ nút Back/Forward của trình duyệt cho trang Điều khoản & Bảo mật
  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname;
      if (p === '/terms') setLegalTab('terms');
      else if (p === '/privacy') setLegalTab('privacy');
      else setLegalTab(null);
      setShowDesignSystem(p === '/design-system');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const openLegal = (tab: LegalTab) => {
    setLegalTab(tab);
    const targetPath = tab === 'terms' ? '/terms' : '/privacy';
    if (window.location.pathname !== targetPath) {
      window.history.pushState(null, '', targetPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeLegal = () => {
    setLegalTab(null);
    if (window.location.pathname === '/terms' || window.location.pathname === '/privacy') {
      window.history.pushState(null, '', '/');
    }
  };

  // Mở khóa & tự khôi phục Web Audio mỗi khi quay lại tab / ứng dụng (tránh mất tiếng trên iOS/Android)
  useEffect(() => {
    const resumeAudio = () => audioEngine.unlock();
    const onVis = () => {
      if (document.visibilityState === 'visible') audioEngine.unlock();
    };
    window.addEventListener('pointerdown', resumeAudio, { passive: true });
    window.addEventListener('keydown', resumeAudio, { passive: true });
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pointerdown', resumeAudio);
      window.removeEventListener('keydown', resumeAudio);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // Đồng bộ nhạc nền tập trung (1 máy phát/phòng, ánh xạ theo phase) & SFX theo từng trò
  useEffect(() => {
    if (!snapshot) {
      prevAudioSnapRef.current = {};
      audioEngine.syncRoomState({ inRoom: false, hasPermission: false });
      return;
    }
    const prev = prevAudioSnapRef.current;
    const status = snapshot.room.status;
    const gameId = String(snapshot.game?.public?.gameId ?? '');
    const phase = String(snapshot.game?.public?.phase ?? '');
    const playerCount = snapshot.players.length;
    const hasMusicPermission =
      snapshot.room.musicControllerId !== null &&
      snapshot.room.musicControllerId === snapshot.me.playerId;

    audioEngine.syncRoomState({
      inRoom: true,
      hasPermission: hasMusicPermission,
      roomStatus: status,
      gameId: status === 'playing' ? gameId : undefined,
      phase: status === 'playing' ? phase : undefined,
    });

    if (prev.playerCount !== undefined && playerCount > prev.playerCount) {
      audioEngine.playSfx('join');
    } else if (prev.status === 'lobby' && status === 'playing') {
      if (gameId === 'tien-len' || gameId === 'xi-dach') {
        audioEngine.playSfx('card_deal');
      } else if (gameId === 'anonymous-box' || gameId === 'untold-stories') {
        audioEngine.playSfx('lantern_chime');
      } else if (gameId === 'team-cipher' || gameId === 'odd-one-out' || gameId === 'trip-missions') {
        audioEngine.playSfx('secret_ping');
      } else {
        audioEngine.playSfx('card_flip');
      }
    } else if (prev.phase && phase && prev.phase !== phase) {
      if (phase === 'GAME_OVER' || phase === 'SETTLEMENT') {
        audioEngine.playSfx('win');
      } else if (phase.includes('REVEAL') || phase.includes('RESULT') || phase.includes('SUMMARY')) {
        audioEngine.playSfx('vote_reveal');
      } else if (gameId === 'anonymous-box' || gameId === 'untold-stories') {
        audioEngine.playSfx('lantern_chime');
      } else {
        audioEngine.playSfx('card_flip');
      }
    } else if (
      prev.version !== undefined &&
      snapshot.version > prev.version &&
      (gameId === 'tien-len' || gameId === 'xi-dach') &&
      status === 'playing'
    ) {
      audioEngine.playSfx('card_play');
    }

    prevAudioSnapRef.current = { status, gameId, phase, version: snapshot.version, playerCount };
  }, [snapshot]);

  const showToast = (message: string) => {
    setToast(message);
    setLastEventMessage(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  };

  const handleSaveProfile = (next: PlayerProfile) => {
    saveProfile(next);
    setProfile(next);
  };

  const attemptReconnect = (resetRetries = false, ignoreInviteConflict = false) => {
    if (!ignoreInviteConflict && inviteConflictRef.current) {
      setReconnecting(false);
      setReconnectTimedOut(false);
      return;
    }
    const saved = loadSession();
    if (!saved) {
      setReconnecting(false);
      setReconnectTimedOut(false);
      return;
    }
    if (resetRetries) retryCountRef.current = 0;
    if (retryTimerRef.current) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }

    setReconnecting(true);
    setReconnectTimedOut(false);
    emitWithTimeout<{ snapshot: ClientRoomSnapshot }>('room:reconnect', {
      roomCode: saved.roomCode,
      sessionToken: saved.sessionToken,
    }).then((res) => {
      if (res.ok && res.data?.snapshot) {
        retryCountRef.current = 0;
        setReconnecting(false);
        setReconnectTimedOut(false);
        setSnapshot(res.data.snapshot);
      } else if (res.code === 'ROOM_NOT_FOUND' || res.code === 'INVALID_SESSION') {
        retryCountRef.current = 0;
        setReconnecting(false);
        setReconnectTimedOut(false);
        clearSession();
        setSnapshot(null);
        window.history.replaceState(null, '', '/');
      } else if (retryCountRef.current < 3) {
        // Tự động thử lại tối đa 3 lần (cách nhau 2.5 giây) khi gặp timeout tạm thời
        retryCountRef.current += 1;
        retryTimerRef.current = window.setTimeout(() => {
          attemptReconnect(false);
        }, 2500);
      } else {
        setReconnecting(false);
        setReconnectTimedOut(true);
      }
    });
  };

  useEffect(() => {
    const socket = getSocket();

    const onConnect = () => {
      setConnected(true);
      attemptReconnect(true);
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onRoomState = (next: ClientRoomSnapshot) => {
      setSnapshot(next);
      setErrorMessage(null);
      setReconnectTimedOut(false);
    };

    const onRoomToast = (payload: { message: string }) => {
      if (payload?.message) showToast(payload.message);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('room:toast', onRoomToast);

    if (socket.connected) {
      setConnected(true);
      attemptReconnect(true);
    }

    return () => {
      if (retryTimerRef.current) window.clearTimeout(retryTimerRef.current);
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('room:toast', onRoomToast);
    };
  }, []);

  const handleCreateRoom = async (params: {
    name: string;
    avatar: AvatarId;
    password?: string;
  }): Promise<boolean> => {
    setBusy(true);
    setErrorMessage(null);
    const res = await emitWithTimeout<{
      roomCode: string;
      playerId: string;
      sessionToken: string;
      snapshot: ClientRoomSnapshot;
    }>('room:create', params);
    setBusy(false);
    if (res.ok && res.data) {
      handleSaveProfile({ name: params.name, avatar: params.avatar });
      saveSession({
        roomCode: res.data.roomCode,
        playerId: res.data.playerId,
        sessionToken: res.data.sessionToken,
      });
      setSnapshot(res.data.snapshot);
      window.history.replaceState(null, '', `/r/${res.data.roomCode}`);
      return true;
    }
    setErrorMessage(res.message ?? 'Không thể tạo phòng.');
    return false;
  };

  const handleJoinRoom = async (params: {
    roomCode: string;
    name: string;
    avatar: AvatarId;
    password?: string;
  }): Promise<boolean> => {
    setBusy(true);
    setErrorMessage(null);
    const res = await emitWithTimeout<{
      roomCode: string;
      playerId: string;
      sessionToken: string;
      snapshot: ClientRoomSnapshot;
    }>('room:join', params);
    setBusy(false);
    if (res.ok && res.data) {
      handleSaveProfile({ name: params.name, avatar: params.avatar });
      saveSession({
        roomCode: res.data.roomCode,
        playerId: res.data.playerId,
        sessionToken: res.data.sessionToken,
      });
      setSnapshot(res.data.snapshot);
      window.history.replaceState(null, '', `/r/${res.data.roomCode}`);
      return true;
    }
    setErrorMessage(res.message ?? 'Không thể vào phòng.');
    return false;
  };

  const handleLeaveRoom = async () => {
    await emitWithTimeout('room:leave', undefined, 3000);
    clearSession();
    setSnapshot(null);
    setErrorMessage(null);
    window.history.replaceState(null, '', '/');
  };

  const emitWithFeedback = async (event: string, payload?: unknown): Promise<boolean> => {
    setBusy(true);
    setErrorMessage(null);
    const res = await emitWithTimeout(event, payload);
    setBusy(false);
    if (!res.ok && res.message) {
      setErrorMessage(res.message);
    }
    return Boolean(res.ok);
  };

  const sendGameAction = (type: string, payload?: Record<string, unknown>): Promise<boolean> => {
    if (type === 'roll_dice') {
      audioEngine.playSfx('dice_roll');
      audioEngine.haptic([16, 28, 18]);
    } else if (type === 'play_card' || type === 'play_bluff' || type === 'play') {
      audioEngine.playSfx('card_play');
      audioEngine.haptic(14);
    } else if (type === 'call_bluff' || type === 'call_uno' || type === 'catch_uno') {
      audioEngine.playSfx('bluff_call');
      audioEngine.haptic([24, 30, 24]);
    } else if (type === 'ack_role' || type === 'draw_card' || type === 'hit') {
      audioEngine.playSfx('card_flip');
      audioEngine.haptic(10);
    }
    return emitWithFeedback('game:action', {
      type,
      payload,
      actionId: createActionId(),
    });
  };

  return (
    <div className="hoi-app-shell">
      <div className={`hoi-app-column ${showDesignSystem ? 'wide' : ''}`}>
        {/* Banner mất kết nối mạng */}
        {!connected && snapshot && (
          <div
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 60,
              backgroundColor: 'var(--ink-primary)',
              color: '#FAF5EC',
              padding: '8px 14px',
              fontSize: 13,
              textAlign: 'center',
              fontWeight: 600,
            }}
          >
            Đang mất kết nối… hệ thống sẽ tự khôi phục đúng phòng và lượt của bạn.
          </div>
        )}

        {/* Thanh tiện ích phòng (Chat, Voice, Âm lượng, Rời bàn / Kết thúc ván) cố định ở ĐỈNH — luôn mở được ở mọi trạng thái */}
        {snapshot && (
          <RoomSocialDock
            socket={getSocket()}
            snapshot={snapshot}
            onLeaveRoom={handleLeaveRoom}
            onEndGame={
              snapshot.me.isHost && snapshot.room.status === 'playing'
                ? () => emitWithFeedback('room:control', { command: 'end_game' })
                : undefined
            }
          />
        )}

        {/* Thanh báo rõ trạng thái Khán giả khi vào giữa ván đấu */}
        {snapshot && snapshot.room.status === 'playing' && !snapshot.me.participating && (
          <div
            role="status"
            style={{
              backgroundColor: '#294C42',
              color: '#FAF5EC',
              padding: '9px 14px',
              fontSize: 13,
              fontWeight: 600,
              textAlign: 'center',
              borderBottom: '1.5px solid #D6AD54',
            }}
          >
            Bạn đang ngồi đợi &amp; xem trực tiếp ván đấu — vẫn có thể trò chuyện Voice, Chat và thả biểu cảm cùng cả hội!
          </div>
        )}

        {/* Toast thông báo ngắn (đặt gọn ngay dưới thanh đỉnh, không bao giờ che nút chơi hay lá bài) */}
        {toast && (
          <div
            role="status"
            style={{
              position: 'fixed',
              top: 56,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 82,
              backgroundColor: 'var(--ink-primary)',
              color: '#FAF5EC',
              padding: '8px 16px',
              borderRadius: 999,
              fontSize: 13,
              fontWeight: 600,
              boxShadow: '0 4px 14px rgba(41, 37, 31, 0.24)',
              maxWidth: '90vw',
              textAlign: 'center',
              pointerEvents: 'none',
            }}
          >
            {toast}
          </div>
        )}

        {snapshot && !connected && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              top: 52,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 85,
              backgroundColor: '#203B32',
              color: '#FAF7F0',
              border: '1.5px solid #F2CB69',
              padding: '8px 14px',
              borderRadius: 999,
              fontSize: 12.5,
              fontWeight: 700,
              boxShadow: '0 6px 18px rgba(32, 59, 50, 0.28)',
              maxWidth: '92vw',
              textAlign: 'center',
            }}
          >
            Đang nối lại… Bài và bản nháp của bạn vẫn được giữ nguyên.
          </div>
        )}

        {inviteConflict && !snapshot ? (
          <div
            style={{
              minHeight: '100dvh',
              display: 'grid',
              placeItems: 'center',
              padding: 24,
              textAlign: 'center',
            }}
          >
            <div
              style={{
                maxWidth: 360,
                width: '100%',
                background: '#FFFFFF',
                border: '1.5px solid #DEDCD3',
                borderRadius: 20,
                padding: '24px 20px',
                display: 'grid',
                gap: 14,
                boxShadow: '0 8px 24px rgba(32, 59, 50, 0.08)',
              }}
            >
              <h1 style={{ fontSize: 22, fontWeight: 800, color: '#203B32' }}>
                Chuyển sang bàn mới?
              </h1>
              <p style={{ fontSize: 14.5, color: '#68736C', lineHeight: 1.55 }}>
                Bạn vừa mở link mời bàn <strong style={{ color: '#203B32' }}>{inviteConflict.newRoomCode}</strong>, trong khi thiết bị vẫn đang lưu phiên ở bàn cũ{' '}
                <strong style={{ color: '#203B32' }}>{inviteConflict.oldRoomCode}</strong>.
              </p>
              <div style={{ display: 'grid', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 48 }}
                  onClick={() => {
                    const targetCode = inviteConflict.newRoomCode;
                    clearSession();
                    setInviteConflict(null);
                    setInitialInviteCode(targetCode);
                    setReconnectTimedOut(false);
                    setReconnecting(false);
                  }}
                >
                  Chuyển sang bàn {inviteConflict.newRoomCode}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-block"
                  style={{ minHeight: 46 }}
                  onClick={() => {
                    const oldCode = inviteConflict.oldRoomCode;
                    setInviteConflict(null);
                    window.history.replaceState(null, '', `/r/${oldCode}`);
                    attemptReconnect(true, true);
                  }}
                >
                  Quay lại bàn cũ {inviteConflict.oldRoomCode}
                </button>
              </div>
            </div>
          </div>
        ) : (reconnecting || reconnectTimedOut) && !snapshot ? (
          <div
            style={{
              minHeight: '100dvh',
              display: 'grid',
              placeItems: 'center',
              padding: 24,
              textAlign: 'center',
            }}
          >
            <div style={{ display: 'grid', gap: 12, maxWidth: 320 }}>
              <h1 style={{ fontSize: 30 }}>HỘI</h1>
              <p style={{ fontSize: 15, color: 'var(--ink-secondary)' }}>
                {reconnectTimedOut
                  ? 'Kết nối lại phòng cũ đang phản hồi chậm. Phiên của bạn vẫn được giữ nguyên.'
                  : 'Đang khôi phục phiên chơi của bạn…'}
              </p>
              {reconnectTimedOut && (
                <div style={{ display: 'grid', gap: 8, marginTop: 4 }}>
                  <button
                    type="button"
                    className="btn btn-pine btn-block"
                    onClick={() => attemptReconnect(true)}
                  >
                    Thử kết nối lại ngay
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-block"
                    onClick={() => {
                      clearSession();
                      setReconnectTimedOut(false);
                      window.history.replaceState(null, '', '/');
                    }}
                  >
                    Bỏ phòng cũ &amp; về trang chủ
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : legalTab && !snapshot ? (
          <LazyErrorBoundary>
            <Suspense
              fallback={
                <div style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>
                  Đang mở thông tin…
                </div>
              }
            >
              <LegalScreen
                tab={legalTab}
                onChangeTab={(nextTab) => openLegal(nextTab)}
                onBack={closeLegal}
              />
            </Suspense>
          </LazyErrorBoundary>
        ) : typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('preview') === 'cangua-art' ? (
          <LazyErrorBoundary>
            <Suspense fallback={<div style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>Đang mở màn mẫu…</div>}>
              <CaNguaGameArtPrototype />
            </Suspense>
          </LazyErrorBoundary>
        ) : typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('preview') === 'boards' ? (
          <LazyErrorBoundary>
            <Suspense fallback={<div style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>Đang mở màn mẫu…</div>}>
              <BoardPrototypePreview />
            </Suspense>
          </LazyErrorBoundary>
        ) : showDesignSystem && !snapshot ? (
          <LazyErrorBoundary>
            <Suspense fallback={<div style={{ padding: 32, textAlign: 'center', color: 'var(--ink-muted)' }}>Đang mở bàn chơi…</div>}>
              <div>
                <div style={{ padding: '14px 18px 0' }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setShowDesignSystem(false);
                      if (window.location.pathname === '/design-system') {
                        window.history.replaceState(null, '', '/');
                      }
                    }}
                  >
                    ← Quay lại Trang chủ
                  </button>
                </div>
                <DesignSystemScreen />
              </div>
            </Suspense>
          </LazyErrorBoundary>
        ) : !snapshot ? (
          <HomeScreen
            profile={profile}
            onSaveProfile={handleSaveProfile}
            initialInviteCode={initialInviteCode}
            connected={connected}
            busy={busy}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onOpenDesignSystem={() => setShowDesignSystem(true)}
            onOpenLegal={(tab) => openLegal(tab)}
          />
        ) : snapshot.room.status === 'lobby' ? (
          <LobbyScreen
            snapshot={snapshot}
            busy={busy}
            errorMessage={errorMessage}
            lastEventMessage={lastEventMessage}
            onLeaveRoom={handleLeaveRoom}
            onToggleReady={(ready) => emitWithFeedback('room:ready', { ready })}
            onSelectGame={(
              gameId: GameId,
              todConfig?: Partial<TodConfig>,
              gameSettings?: Partial<GameRoomSettings>
            ) => emitWithFeedback('room:select_game', { gameId, todConfig, gameSettings })}
            onTransferHost={(targetPlayerId) =>
              emitWithFeedback('room:transfer_host', { targetPlayerId })
            }
            onStartGame={() => emitWithFeedback('room:start')}
          />
        ) : (
          <LazyErrorBoundary>
            <Suspense
              fallback={
                <div
                  style={{
                    minHeight: '70dvh',
                    display: 'grid',
                    placeItems: 'center',
                    padding: 24,
                    color: 'var(--ink-secondary)',
                    fontWeight: 600,
                  }}
                >
                  Đang chuẩn bị bàn chơi…
                </div>
              }
            >
            {snapshot.game?.public.gameId === 'truth-or-dare' ? (
              <TruthOrDareScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onChooseMode={(mode) => sendGameAction('choose_mode', { mode })}
                onReroll={() => sendGameAction('reroll_card')}
                onCompleteTurn={() => sendGameAction('complete_turn')}
                onSkipTurn={() => sendGameAction('skip_turn')}
                onConfirmOther={() => sendGameAction('confirm_other')}
                onReact={(reaction) => sendGameAction('react', { reaction })}
                onNextTurn={() => sendGameAction('next_turn')}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : ['most-likely', 'how-well', 'two-truths', 'pick-dont-dodge'].includes(
                String(snapshot.game?.public.gameId ?? '')
              ) ? (
              <PartyGamesScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : ['tien-len', 'xi-dach'].includes(String(snapshot.game?.public.gameId ?? '')) ? (
              <CardGamesScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'doi-sac' ? (
              <DoiSacScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'tin-hay-xao' ? (
              <TinHayXaoScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'ai-la-thu-pham' ? (
              <AiLaThuPhamScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'mat-thu-quan-nho' ? (
              <MatThuScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'dem-o-hoi' ? (
              <MaSoiScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'ua-ve-gi-vay' ? (
              <UaVeGiVayScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'meo-quay' ? (
              <MeoQuayScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'lu-ngon-tu' ? (
              <LuNgonTuScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'ca-dao-tuc-ngu' ? (
              <CaDaoTucNguScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : ['khong-phai-tai-tao', 'dien-toi-ben', 'cung-tao-khong'].includes(
                String(snapshot.game?.public.gameId ?? '')
              ) ? (
              <PartyVoiceGamesScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'noi-lien-coi' ? (
              <NoiLienCoiScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'chot-don-cai-nay' ? (
              <ChotDonScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'gianh-mic-di' ? (
              <GianhMicScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'nhiem-vu-trong-ban' ? (
              <NhiemVuTrongBanScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'co-ty-phu' ? (
              <CoTyPhuScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : String(snapshot.game?.public.gameId ?? '') === 'co-ca-ngua' ? (
              <CoCaNguaScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            ) : (
              <SecretAndHeartGamesScreen
                snapshot={snapshot}
                busy={busy}
                errorMessage={errorMessage}
                onAction={(type, payload) => sendGameAction(type, payload)}
                onHostControl={(command) => emitWithFeedback('room:control', { command })}
              />
            )}
            </Suspense>
          </LazyErrorBoundary>
        )}
      </div>
    </div>
  );
};

export default App;
