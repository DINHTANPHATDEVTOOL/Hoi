import React, { useEffect, useState } from 'react';
import {
  CaNguaBoard,
  type HorsePieceView,
  type LegalMoveView,
} from '../components/CaNguaBoard';
import { Dice3D } from '../components/Dice3D';
import { GameGuideButton } from '../components/GameGuideModal';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { PostGameActions } from '../components/PostGameActions';
import { createActionId } from '../lib/socket';
import type { ClientRoomSnapshot, PublicPlayer } from '../lib/types';

interface Props {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, any>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'return_lobby') => void;
}

const _UNUSED_DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
void _UNUSED_DIE_FACES;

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

  const rollId = pub?.rollId ?? null;
  const legalMoves = (pub?.legalMoves ?? []) as LegalMoveView[];

  // Tự chọn sẵn nếu chỉ có 1 nước đi hợp lệ
  useEffect(() => {
    if (legalMoves.length === 1) {
      setSelectedMoveId(legalMoves[0].id);
    } else {
      setSelectedMoveId(null);
    }
  }, [rollId, legalMoves.length]);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const phase = String(pub.phase ?? '');
  const activePlayer = pub.activePlayerId ? playersById.get(pub.activePlayerId) : null;
  const selectedMove = legalMoves.find((m) => m.id === selectedMoveId) ?? null;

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
    return (
      <div
        className="screen-enter"
        style={{
          maxWidth: 680,
          margin: '0 auto',
          padding: '14px 14px 96px',
          display: 'grid',
          gap: 16,
        }}
      >
        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #DEDCD3',
            borderRadius: 20,
            padding: '20px 16px',
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 32 }}>🐎🏆</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32', marginTop: 4 }}>
              Tổng kết Cờ Cá Ngựa — Ngựa Về Hội
            </h2>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            {finishOrder.map((pid, idx) => {
              const p = playersById.get(pid);
              const st = pub.stats?.[pid];
              return (
                <div
                  key={pid}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: idx === 0 ? '#FFF7E0' : '#FAF7F0',
                    border: idx === 0 ? '1.5px solid #F2CB69' : '1px solid #DEDCD3',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ fontWeight: 800, color: '#B9462E', minWidth: 26 }}>
                      #{idx + 1}
                    </span>
                    {p && <PlayerAvatar avatarId={p.avatar} size={36} />}
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p?.name ?? 'Người chơi'}</div>
                      {st && (
                        <div style={{ fontSize: 12, color: '#68736C' }}>
                          Tung: {st.rolls} · Đá: {st.kicks} · Bị đá: {st.kicked}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {me.isHost && (
          <button
            type="button"
            className="btn btn-coral btn-block"
            style={{ minHeight: 52 }}
            disabled={busy}
            onClick={() => send('new_round')}
          >
            Chơi tiếp ván mới
          </button>
        )}
        <PostGameActions
          snapshot={snapshot}
          currentGameId="co-ca-ngua"
          onBackToLobby={() => onHostControl('return_lobby')}
        />
      </div>
    );
  }

  return (
    <div className="screen-enter hoi-board-layout">
      {/* Cột trái (hoặc trên ở màn dọc): Bàn Cờ Cá Ngựa 56 ô */}
      <div className="hoi-board-stage">
        <CaNguaBoard
          horses={(pub.horses ?? []) as HorsePieceView[]}
          legalMoves={legalMoves}
          selectedMoveId={selectedMoveId}
          canInteract={Boolean(priv.canMove)}
          onSelectHorse={handleSelectHorse}
          currentRoll={pub.currentRoll ?? null}
          rollId={pub.rollId ?? null}
        />
      </div>

      {/* Cột phải (hoặc dưới ở màn dọc): Bảng điều khiển, xúc xắc, thứ hạng */}
      <div className="hoi-board-sidebar">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            background: '#FAF7F0',
            border: '1.5px solid #285847',
            borderRadius: 14,
            padding: '8px 12px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: '#285847' }}>
              🐎 Cờ Cá Ngựa · Lượt {activePlayer?.name ?? '—'}
              {priv.isMyTurn ? ' (Bạn)' : ''}
            </div>
            <div style={{ fontSize: 11.5, color: '#68736C' }}>{pub.presetSummary}</div>
          </div>
          <GameGuideButton gameId="co-ca-ngua" />
        </div>

        {errorMessage && (
          <div className="alert-banner alert-error" role="alert">
            {errorMessage}
          </div>
        )}

        {/* Nhật ký nước đi ngắn */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #DEDCD3',
            borderRadius: 14,
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ fontSize: 13.5, color: '#203B32', lineHeight: 1.4 }}>
            {pub.lastActionNote}
          </div>
          {pub.currentRoll !== null && (
            <div style={{ flexShrink: 0 }} aria-label={`Xúc xắc ra ${pub.currentRoll}`}>
              <Dice3D values={[Number(pub.currentRoll)]} rollKey={pub.rollId} size={36} compact />
            </div>
          )}
        </div>

        {/* Ghế 4 màu */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {(pub.seats ?? []).map(
            (s: {
              playerId: string;
              color: string;
              meta: { label: string; symbol: string; hex: string; softHex: string };
              finishedCount: number;
            }) => {
              const p = playersById.get(s.playerId);
              const active = s.playerId === pub.activePlayerId;
              return (
                <div
                  key={s.playerId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '7px 10px',
                    borderRadius: 12,
                    background: active ? s.meta.softHex : '#FFFFFF',
                    border: active ? `2px solid ${s.meta.hex}` : '1px solid #DEDCD3',
                  }}
                >
                  {p && <PlayerAvatar avatarId={p.avatar} size={28} />}
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13,
                        fontWeight: 700,
                        color: '#203B32',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      <span style={{ color: s.meta.hex }}>{s.meta.symbol}</span> {p?.name ?? '—'}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#68736C' }}>
                      Khóa: {s.finishedCount}/4 ngựa
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>

        {/* Nút thao tác chính */}
        <div style={{ display: 'grid', gap: 8 }}>
          {!priv.seated ? (
            <div style={{ textAlign: 'center', fontSize: 13.5, color: '#68736C', padding: 8 }}>
              Bạn đang ngồi xem bàn Cờ Cá Ngựa (tối đa 4 người trực tiếp chơi).
            </div>
          ) : priv.canRoll ? (
            <button
              type="button"
              className="btn btn-coral btn-block"
              style={{ minHeight: 54, fontSize: 17, fontWeight: 800 }}
              disabled={busy}
              onClick={() => send('roll_dice')}
            >
              🎲 Tung xúc xắc
            </button>
          ) : priv.canMove ? (
            <>
              <div style={{ display: 'grid', gap: 6 }}>
                {legalMoves.map((m) => {
                  const active = m.id === selectedMoveId;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        oneTapMove
                          ? send('choose_move', { legalMoveId: m.id })
                          : setSelectedMoveId(m.id)
                      }
                      style={{
                        minHeight: 46,
                        padding: '8px 12px',
                        borderRadius: 12,
                        border: active ? '2px solid #B9462E' : '1px solid #DEDCD3',
                        background: active ? '#FFF3EE' : '#FFFFFF',
                        color: '#203B32',
                        fontWeight: 700,
                        fontSize: 14,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>
              {!oneTapMove && (
                <button
                  type="button"
                  className="btn btn-pine btn-block"
                  style={{ minHeight: 52, fontSize: 16, fontWeight: 800 }}
                  disabled={busy || !selectedMove}
                  onClick={() =>
                    selectedMove && send('choose_move', { legalMoveId: selectedMove.id })
                  }
                >
                  {selectedMove ? `Xác nhận: ${selectedMove.label}` : 'Chạm chọn 1 ngựa sáng'}
                </button>
              )}
            </>
          ) : (
            <div
              style={{
                textAlign: 'center',
                fontSize: 14,
                color: '#68736C',
                background: '#FAF7F0',
                padding: 12,
                borderRadius: 12,
              }}
            >
              Đang chờ <strong>{activePlayer?.name ?? 'người chơi'}</strong> thực hiện lượt…
            </div>
          )}

          {priv.seated && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
                color: '#68736C',
                padding: '4px 2px',
              }}
            >
              <span>Đi quân một chạm (bỏ bước xác nhận)</span>
              <input
                type="checkbox"
                checked={oneTapMove}
                onChange={(e) => setOneTapMove(e.target.checked)}
                style={{ width: 17, height: 17, accentColor: '#285847' }}
              />
            </label>
          )}
        </div>
      </div>
    </div>
  );
};
