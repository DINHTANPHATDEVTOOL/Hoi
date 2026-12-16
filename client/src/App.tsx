import React, { useEffect, useRef, useState } from 'react';
import { HomeScreen } from './screens/HomeScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { TruthOrDareScreen } from './screens/TruthOrDareScreen';
import { PartyGamesScreen } from './screens/PartyGamesScreen';
import { SecretAndHeartGamesScreen } from './screens/SecretAndHeartGamesScreen';
import { DesignSystemScreen } from './screens/DesignSystemScreen';
import type { AvatarId } from './components/illustrations/Avatars';
import type { GameId } from './data/games';
import {
  clearSession,
  createActionId,
  extractRoomCodeFromUrl,
  getSocket,
  loadSession,
  saveSession,
} from './lib/socket';
import type { AckResponse, ClientRoomSnapshot, TodConfig } from './lib/types';

export const App: React.FC = () => {
  const [connected, setConnected] = useState(false);
  const [snapshot, setSnapshot] = useState<ClientRoomSnapshot | null>(null);
  const [reconnecting, setReconnecting] = useState<boolean>(() => Boolean(loadSession()));
  const [showDesignSystem, setShowDesignSystem] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [initialInviteCode] = useState<string | null>(() => extractRoomCodeFromUrl());

  const toastTimerRef = useRef<number | null>(null);

  const showToast = (message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  };

  useEffect(() => {
    const socket = getSocket();

    const tryReconnect = () => {
      const saved = loadSession();
      if (!saved) {
        setReconnecting(false);
        return;
      }
      setReconnecting(true);
      socket.emit(
        'room:reconnect',
        { roomCode: saved.roomCode, sessionToken: saved.sessionToken },
        (res: AckResponse<{ snapshot: ClientRoomSnapshot }>) => {
          setReconnecting(false);
          if (res.ok && res.data?.snapshot) {
            setSnapshot(res.data.snapshot);
          } else {
            clearSession();
          }
        }
      );
    };

    const onConnect = () => {
      setConnected(true);
      tryReconnect();
    };

    const onDisconnect = () => {
      setConnected(false);
    };

    const onRoomState = (next: ClientRoomSnapshot) => {
      setSnapshot(next);
      setErrorMessage(null);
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
      tryReconnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('room:toast', onRoomToast);
    };
  }, []);

  const handleCreateRoom = (params: {
    name: string;
    avatar: AvatarId;
    password?: string;
  }): Promise<boolean> => {
    return new Promise((resolve) => {
      setBusy(true);
      setErrorMessage(null);
      getSocket().emit(
        'room:create',
        params,
        (
          res: AckResponse<{
            roomCode: string;
            playerId: string;
            sessionToken: string;
            snapshot: ClientRoomSnapshot;
          }>
        ) => {
          setBusy(false);
          if (res.ok && res.data) {
            saveSession({
              roomCode: res.data.roomCode,
              playerId: res.data.playerId,
              sessionToken: res.data.sessionToken,
            });
            setSnapshot(res.data.snapshot);
            window.history.replaceState(null, '', `/r/${res.data.roomCode}`);
            resolve(true);
          } else {
            setErrorMessage(res.message ?? 'Không thể tạo phòng.');
            resolve(false);
          }
        }
      );
    });
  };

  const handleJoinRoom = (params: {
    roomCode: string;
    name: string;
    avatar: AvatarId;
    password?: string;
  }): Promise<boolean> => {
    return new Promise((resolve) => {
      setBusy(true);
      setErrorMessage(null);
      getSocket().emit(
        'room:join',
        params,
        (
          res: AckResponse<{
            roomCode: string;
            playerId: string;
            sessionToken: string;
            snapshot: ClientRoomSnapshot;
          }>
        ) => {
          setBusy(false);
          if (res.ok && res.data) {
            saveSession({
              roomCode: res.data.roomCode,
              playerId: res.data.playerId,
              sessionToken: res.data.sessionToken,
            });
            setSnapshot(res.data.snapshot);
            window.history.replaceState(null, '', `/r/${res.data.roomCode}`);
            resolve(true);
          } else {
            setErrorMessage(res.message ?? 'Không thể vào phòng.');
            resolve(false);
          }
        }
      );
    });
  };

  const handleLeaveRoom = () => {
    getSocket().emit('room:leave', () => {
      clearSession();
      setSnapshot(null);
      setErrorMessage(null);
      window.history.replaceState(null, '', '/');
    });
  };

  const emitWithFeedback = (event: string, payload?: unknown) => {
    setBusy(true);
    setErrorMessage(null);
    const cb = (res: AckResponse) => {
      setBusy(false);
      if (!res.ok && res.message) {
        setErrorMessage(res.message);
      }
    };
    if (payload === undefined) {
      getSocket().emit(event, cb);
    } else {
      getSocket().emit(event, payload, cb);
    }
  };

  const sendGameAction = (type: string, payload?: Record<string, unknown>) => {
    emitWithFeedback('game:action', {
      type,
      payload,
      actionId: createActionId(),
    });
  };

  return (
    <div
      style={{
        minHeight: '100dvh',
        backgroundColor: 'var(--bg-paper)',
        display: 'flex',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: showDesignSystem ? 760 : 460,
          minHeight: '100dvh',
          backgroundColor: 'var(--bg-paper)',
          position: 'relative',
        }}
      >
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

        {/* Toast thông báo ngắn */}
        {toast && (
          <div
            role="status"
            style={{
              position: 'fixed',
              top: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 80,
              backgroundColor: 'var(--ink-primary)',
              color: '#FAF5EC',
              padding: '8px 16px',
              borderRadius: 999,
              fontSize: 13.5,
              fontWeight: 600,
              boxShadow: '0 4px 14px rgba(41, 37, 31, 0.24)',
              maxWidth: '90vw',
              textAlign: 'center',
            }}
          >
            {toast}
          </div>
        )}

        {reconnecting && !snapshot ? (
          <div
            style={{
              minHeight: '100dvh',
              display: 'grid',
              placeItems: 'center',
              padding: 24,
              textAlign: 'center',
            }}
          >
            <div>
              <h1 style={{ fontSize: 30, marginBottom: 8 }}>HỘI</h1>
              <p style={{ fontSize: 15, color: 'var(--ink-secondary)' }}>
                Đang khôi phục phiên chơi của bạn…
              </p>
            </div>
          </div>
        ) : showDesignSystem && !snapshot ? (
          <div>
            <div style={{ padding: '14px 18px 0' }}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setShowDesignSystem(false)}
              >
                ← Quay lại Trang chủ
              </button>
            </div>
            <DesignSystemScreen />
          </div>
        ) : !snapshot ? (
          <HomeScreen
            initialInviteCode={initialInviteCode}
            connected={connected}
            busy={busy}
            errorMessage={errorMessage}
            onClearError={() => setErrorMessage(null)}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onOpenDesignSystem={() => setShowDesignSystem(true)}
          />
        ) : snapshot.room.status === 'lobby' ? (
          <LobbyScreen
            snapshot={snapshot}
            busy={busy}
            errorMessage={errorMessage}
            onLeaveRoom={handleLeaveRoom}
            onToggleReady={(ready) => emitWithFeedback('room:ready', { ready })}
            onSelectGame={(gameId: GameId, todConfig?: Partial<TodConfig>) =>
              emitWithFeedback('room:select_game', { gameId, todConfig })
            }
            onTransferHost={(targetPlayerId) =>
              emitWithFeedback('room:transfer_host', { targetPlayerId })
            }
            onStartGame={() => emitWithFeedback('room:start')}
          />
        ) : snapshot.game?.public.gameId === 'truth-or-dare' ? (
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
        ) : (
          <SecretAndHeartGamesScreen
            snapshot={snapshot}
            busy={busy}
            errorMessage={errorMessage}
            onAction={(type, payload) => sendGameAction(type, payload)}
            onHostControl={(command) => emitWithFeedback('room:control', { command })}
          />
        )}
      </div>
    </div>
  );
};

export default App;
