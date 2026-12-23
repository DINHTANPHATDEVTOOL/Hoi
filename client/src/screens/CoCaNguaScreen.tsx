import React, { useEffect, useState } from 'react';
import {
  CaNguaBoard,
  type HorsePieceView,
  type LegalMoveView,
} from '../components/CaNguaBoard';
import { GameGuideButton } from '../components/GameGuideModal';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { PostGameActions } from '../components/PostGameActions';
import { GameDialog, ResultPanel } from '../components/ui/HoiGameUI';
import { createActionId } from '../lib/socket';
import type { ClientRoomSnapshot, PublicPlayer } from '../lib/types';

interface Props {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, any>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'return_lobby') => void;
}

interface SeatInfo {
  playerId: string;
  color: string;
  meta: { label: string; symbol: string; hex: string; softHex: string };
  finishedCount: number;
}

const SeatCornerPod: React.FC<{
  seat: SeatInfo;
  player: PublicPlayer | undefined;
  isMe: boolean;
  isActive: boolean;
  dieValue: number | null;
  waitingRoll: boolean;
  align: 'left' | 'right';
}> = ({ seat, player, isMe, isActive, dieValue, waitingRoll, align }) => (
  <div
    style={{
      position: 'relative',
      display: 'flex',
      flexDirection: align === 'left' ? 'row' : 'row-reverse',
      alignItems: 'center',
      gap: 5,
      padding: '3px 6px',
      height: 44,
      boxSizing: 'border-box',
      borderRadius: 12,
      background: isActive
        ? 'linear-gradient(180deg, #FFFBF0 0%, #FBE7B8 100%)'
        : 'rgba(253, 248, 238, 0.92)',
      border: isActive ? `2px solid ${seat.meta.hex}` : '1.5px solid rgba(140, 108, 68, 0.45)',
      boxShadow: isActive
        ? '0 2px 0 #8E6205, 0 0 8px rgba(242, 203, 105, 0.6)'
        : '0 2px 0 rgba(78, 54, 28, 0.32)',
      minWidth: 0,
    }}
  >
    {isActive && waitingRoll && (
      <span
        style={{
          position: 'absolute',
          top: -12,
          [align === 'left' ? 'right' : 'left']: 10,
          fontSize: 13,
          lineHeight: 1,
          color: '#F2CB69',
          textShadow: '0 1.5px 2px rgba(42,24,10,0.75)',
        }}
      >
        ▼
      </span>
    )}

    <div style={{ position: 'relative', flexShrink: 0 }}>
      {player && <PlayerAvatar avatarId={player.avatar} size={28} />}
      <span
        style={{
          position: 'absolute',
          right: -2,
          bottom: -2,
          width: 12,
          height: 12,
          borderRadius: '50%',
          background: seat.meta.hex,
          color: '#FFFDF8',
          fontSize: 7.5,
          fontWeight: 900,
          border: '1px solid #FFFDF8',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        {seat.meta.symbol}
      </span>
    </div>

    <div
      style={{
        minWidth: 0,
        flex: 1,
        textAlign: align === 'left' ? 'left' : 'right',
        lineHeight: 1.15,
      }}
    >
      <div
        style={{
          fontSize: 11.5,
          fontWeight: 800,
          color: '#203B32',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {player?.name ?? '—'}
        {isMe ? ' (Bạn)' : ''}
      </div>
      <div style={{ fontSize: 10, fontWeight: 700, color: '#685038' }}>
        Về đích {seat.finishedCount}/4
      </div>
    </div>

    <div
      style={{
        width: 30,
        height: 30,
        borderRadius: 8,
        background: isActive ? '#FFFDF8' : 'rgba(224, 212, 188, 0.55)',
        border: isActive ? '1.5px solid #C48A12' : '1px solid rgba(158, 130, 92, 0.4)',
        boxShadow: 'inset 0 1.5px 3px rgba(45, 34, 18, 0.14)',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      {isActive && dieValue != null ? (
        <img
          src={`/art/pieces/die-${Math.min(6, Math.max(1, dieValue))}.webp`}
          alt={`Xúc xắc ${dieValue}`}
          style={{ width: 24, height: 24, objectFit: 'contain' }}
        />
      ) : isActive ? (
        <img
          src="/art/pieces/die-1.webp"
          alt="Chờ tung"
          style={{ width: 20, height: 20, objectFit: 'contain', opacity: 0.45 }}
        />
      ) : (
        <span style={{ fontSize: 11, color: seat.meta.hex, opacity: 0.6 }}>{seat.meta.symbol}</span>
      )}
    </div>
  </div>
);

export const CoCaNguaScreen: React.FC<Props> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const pub = snapshot.game?.public as Record<string, any>;
  const priv = snapshot.game?.private as Record<string, any>;
  const me = snapshot.me;

  const [selectedMoveId, setSelectedMoveId] = useState<string | null>(null);
  const [oneTapMove, setOneTapMove] = useState(false);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const rollId = pub?.rollId ?? null;
  const legalMoves = (pub?.legalMoves ?? []) as LegalMoveView[];

  useEffect(() => {
    if (legalMoves.length === 1) {
      setSelectedMoveId(legalMoves[0].id);
    } else {
      setSelectedMoveId(null);
    }
  }, [rollId, legalMoves.length]);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const playerNames: Record<string, string> = {};
  snapshot.players.forEach((p) => {
    playerNames[p.id] = p.name;
  });

  const phase = String(pub.phase ?? '');
  const activePlayer = pub.activePlayerId ? playersById.get(pub.activePlayerId) : null;
  const horses = (pub.horses ?? []) as HorsePieceView[];
  const selectedMove = legalMoves.find((m) => m.id === selectedMoveId) ?? null;
  const capturedHorse = selectedMove?.capturedHorseId
    ? horses.find((h) => h.id === selectedMove.capturedHorseId) ?? null
    : null;
  const kickOwnerName = capturedHorse ? playerNames[capturedHorse.ownerId] ?? 'đối thủ' : null;

  const send = (type: string, extra?: Record<string, any>) => {
    onAction(type, {
      matchId: pub.matchId,
      turnId: pub.turnId,
      rollId: pub.rollId ?? undefined,
      actionId: createActionId(),
      ...extra,
    });
  };

  const handleSelectHorse = (horseId: string) => {
    const move = legalMoves.find((m) => m.horseId === horseId);
    if (!move) return;
    if (oneTapMove && priv.canMove && !busy) {
      send('choose_move', { legalMoveId: move.id });
    } else {
      setSelectedMoveId(move.id);
    }
  };

  if (phase === 'GAME_OVER') {
    const finishOrder = (pub.finishOrder ?? []) as string[];
    const rows = finishOrder.map((pid, idx) => {
      const p = playersById.get(pid);
      const st = pub.stats?.[pid];
      return {
        id: pid,
        name: p?.name ?? 'Người chơi',
        avatar: p?.avatar ?? 'fox',
        rank: idx + 1,
        highlight: idx === 0,
        detail: st ? `Tung: ${st.rolls} · Đá: ${st.kicks} · Bị đá: ${st.kicked}` : undefined,
        score: `#${idx + 1}`,
      };
    });

    return (
      <div
        className="screen-enter"
        style={{
          minHeight: 'calc(100dvh - 48px)',
          backgroundImage: "url('/art/boards/wood-table-bg.jpg')",
          backgroundSize: 'cover',
          padding: '16px 14px 92px',
          display: 'grid',
          alignContent: 'start',
        }}
      >
        <div style={{ maxWidth: 520, width: '100%', margin: '0 auto', display: 'grid', gap: 14 }}>
          <ResultPanel
            title="Tổng kết Cờ Cá Ngựa — Ngựa Về Hội"
            subtitle="Chúc mừng các tay đua đã đưa ngựa về đích!"
            rows={rows}
            actions={
              me.isHost ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 50 }}
                  disabled={busy}
                  onClick={() => send('new_round')}
                >
                  Chơi tiếp ván mới
                </button>
              ) : undefined
            }
          />
          <PostGameActions
            snapshot={snapshot}
            currentGameId="co-ca-ngua"
            onBackToLobby={() => onHostControl('end_game')}
          />
        </div>
      </div>
    );
  }

  const seats = (pub.seats ?? []) as SeatInfo[];
  const topSeats = seats.slice(0, 2);
  const bottomSeats = seats.slice(2, 4);

  const statusLine = !priv.seated
    ? 'Bạn đang xem bàn Cờ Cá Ngựa (tối đa 4 người chơi).'
    : priv.canRoll
    ? 'Tới bạn tung'
    : priv.canMove && kickOwnerName
    ? `Đá ngựa của ${kickOwnerName}`
    : priv.canMove
    ? 'Chọn ngựa để đi'
    : `Đợi ${activePlayer?.name ?? 'bạn chơi'} hoàn tất lượt…`;

  return (
    <div
      className="screen-enter"
      style={{
        minHeight: 'calc(100dvh - 48px)',
        position: 'relative',
        backgroundColor: '#5B4027',
        backgroundImage: "url('/art/boards/wood-table-bg.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
      }}
    >
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(246, 236, 218, 0.24)',
          pointerEvents: 'none',
        }}
      />

      <div className="hoi-board-layout" style={{ position: 'relative', zIndex: 2 }}>
        {/* Cột trái (hoặc trung tâm trên mobile): Bàn cờ Cá Ngựa 56 ô */}
        <div className="hoi-board-stage">
          <CaNguaBoard
            horses={horses}
            legalMoves={legalMoves}
            selectedMoveId={selectedMoveId}
            canInteract={Boolean(priv.canMove)}
            onSelectHorse={handleSelectHorse}
            playerNames={playerNames}
            lastMoveAnimation={pub.lastMoveAnimation ?? null}
          />
        </div>

        {/* Cột phải (hoặc trên/dưới ở màn dọc): Thẻ người chơi gọn + 1 dòng trạng thái + nút hành động */}
        <div className="hoi-board-sidebar">
          {/* Thanh tiêu đề + lượt hiện tại thống nhất với Cờ Tỷ Phú */}
          <div
            className="hoi-game-panel"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '8px 12px',
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: '#203B32' }}>
                🐴 Ngựa Về Hội · Lượt {activePlayer?.name ?? '—'}
                {pub.activePlayerId === me.playerId ? ' (Bạn)' : ''}
              </div>
              <div style={{ fontSize: 11.5, color: '#68736C' }}>
                Đưa đủ 4 ngựa vào chuồng bậc 6–5–4–3 để thắng
              </div>
            </div>
            <GameGuideButton gameId="co-ca-ngua" />
          </div>

          {errorMessage && (
            <div className="alert-banner alert-error" role="alert">
              {errorMessage}
            </div>
          )}

          {/* Ghế người chơi gọn (Về đích X/4 + khay xúc xắc WebP ngay trên thẻ) */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {[...topSeats, ...bottomSeats].map((s, idx) => (
              <SeatCornerPod
                key={s.playerId}
                seat={s}
                player={playersById.get(s.playerId)}
                isMe={s.playerId === me.playerId}
                isActive={s.playerId === pub.activePlayerId}
                dieValue={pub.currentRoll ?? null}
                waitingRoll={phase === 'AWAIT_ROLL'}
                align={idx % 2 === 0 ? 'left' : 'right'}
              />
            ))}
          </div>

          {/* 1 dòng trạng thái ngắn + nút hành động cao 50px */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div
              style={{
                textAlign: 'center',
                fontSize: 13.5,
                fontWeight: 800,
                color: '#FFFDF8',
                textShadow: '0 1.5px 3px rgba(24, 15, 6, 0.78)',
              }}
            >
              {statusLine}
            </div>

            {priv.canRoll && (
              <button
                type="button"
                className="btn btn-coral btn-block"
                style={{ minHeight: 50, fontSize: 15.5, fontWeight: 800 }}
                disabled={busy}
                onClick={() => send('roll_dice')}
              >
                🎲 Tung xúc xắc
              </button>
            )}

            {priv.canMove && (
              <div style={{ display: 'grid', gap: 6 }}>
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 50, fontSize: 15, fontWeight: 800 }}
                  disabled={busy || !selectedMove}
                  onClick={() =>
                    selectedMove && send('choose_move', { legalMoveId: selectedMove.id })
                  }
                >
                  {selectedMove
                    ? kickOwnerName
                      ? `💥 Xác nhận đá (${kickOwnerName})`
                      : `Xác nhận: ${selectedMove.label}`
                    : 'Chạm ngựa đang sáng để chọn'}
                </button>
              </div>
            )}
          </div>

          {/* Tùy chọn đi 1 chạm & điều khiển chủ phòng (vùng chạm >= 38px) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '6px 10px',
              borderRadius: 12,
              background: 'rgba(253, 248, 238, 0.92)',
              fontSize: 12.5,
              fontWeight: 600,
              color: '#203B32',
            }}
          >
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', minHeight: 38 }}>
              <input
                type="checkbox"
                checked={oneTapMove}
                onChange={(e) => setOneTapMove(e.target.checked)}
              />
              <span>Đi 1 chạm</span>
            </label>

            {me.isHost && (
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="hoi-3d-chip-btn"
                  style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => onHostControl(pub.paused ? 'resume' : 'pause')}
                >
                  {pub.paused ? 'Tiếp tục' : 'Tạm dừng'}
                </button>
                <button
                  type="button"
                  className="hoi-3d-chip-btn"
                  style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                  disabled={busy}
                  onClick={() => setConfirmEndOpen(true)}
                >
                  Về sảnh
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Hộp thoại xác nhận trước khi kết thúc ván cho cả bàn */}
      <GameDialog
        open={confirmEndOpen}
        title="Kết thúc ván cho cả bàn?"
        onClose={() => setConfirmEndOpen(false)}
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <p style={{ fontSize: 14, color: '#203B32', lineHeight: 1.5 }}>
            Ván Cờ Cá Ngựa đang chơi sẽ dừng lại và đưa cả nhóm về sảnh chọn trò. Bạn chắc chắn muốn thoát?
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 46 }}
              onClick={() => setConfirmEndOpen(false)}
            >
              Giữ ván đang chơi
            </button>
            <button
              type="button"
              className="btn btn-coral"
              style={{ minHeight: 46 }}
              disabled={busy}
              onClick={() => {
                setConfirmEndOpen(false);
                onHostControl('end_game');
              }}
            >
              Kết thúc &amp; về sảnh
            </button>
          </div>
        </div>
      </GameDialog>
    </div>
  );
};
