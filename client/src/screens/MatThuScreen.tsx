import React, { useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface MatThuScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

type MatThuRank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

interface MatThuCard {
  id: string;
  rank: MatThuRank;
  name: string;
}

const ROLE_INFO: Record<
  MatThuRank,
  { name: string; count: number; color: string; desc: string }
> = {
  0: { name: 'Khách Ẩn Danh', count: 2, color: '#594A82', desc: 'Cuối vòng, nếu chỉ mình bạn còn sống từng bỏ lá 0 thì nhận +1 dấu sáp thưởng!' },
  1: { name: 'Phục Vụ Tò Mò', count: 6, color: '#5B8FB9', desc: 'Đoán bài 1 người khác (0 hoặc 2–9, trừ 1). Trúng là loại!' },
  2: { name: 'Bạn Ngồi Cạnh', count: 2, color: '#3F8F64', desc: 'Xem kín lá bài trên tay 1 người khác.' },
  3: { name: 'Khách So Kè', count: 2, color: '#C76B47', desc: 'So điểm kín với 1 người khác: điểm thấp hơn bị loại.' },
  4: { name: 'Tách Trà Bình Yên', count: 2, color: '#285847', desc: 'Bảo vệ bản thân tới đầu lượt sau của bạn.' },
  5: { name: 'Shipper Nhanh Tay', count: 2, color: '#C89B2D', desc: 'Chọn 1 người (hoặc mình) bỏ bài và rút lá mới.' },
  6: { name: 'Cố Vấn Quán Nhỏ', count: 2, color: '#3B76A8', desc: 'Rút thêm tối đa 2 lá, giữ lại 1 lá và trả các lá còn lại xuống đáy chồng rút.' },
  7: { name: 'Quản Lý Đổi Bàn', count: 1, color: '#8B6FA8', desc: 'Tráo đổi lá đang cầm với 1 người chơi khác.' },
  8: { name: 'Nhân Viên Kín Miệng', count: 1, color: '#A33E3E', desc: 'Bắt buộc đánh ra nếu cầm cùng lá 5 hoặc lá 7.' },
  9: { name: 'Chủ Quán Bí Ẩn', count: 1, color: '#B9462E', desc: 'Điểm cao nhất (9). Đánh hoặc bị ép bỏ là bị loại ngay!' },
};

const ROLE_ART_SRC: Record<MatThuRank, string> = {
  0: '/art/cards/mat-thu/role-2.jpg',
  1: '/art/cards/mat-thu/role-1.jpg',
  2: '/art/cards/mat-thu/role-2.jpg',
  3: '/art/cards/mat-thu/role-3.jpg',
  4: '/art/cards/mat-thu/role-4.jpg',
  5: '/art/cards/mat-thu/role-5.jpg',
  6: '/art/cards/mat-thu/role-6.jpg',
  7: '/art/cards/mat-thu/role-6.jpg',
  8: '/art/cards/mat-thu/role-7.jpg',
  9: '/art/cards/mat-thu/role-8.jpg',
};

export const MatThuScreen: React.FC<MatThuScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const actionSheetRef = useRef<HTMLDialogElement>(null);
  const rolesRef = useRef<HTMLDialogElement>(null);

  const [pendingCard, setPendingCard] = useState<MatThuCard | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [selectedGuess, setSelectedGuess] = useState<number>(2);

  if (!snapshot.game) return null;

  const pub = snapshot.game.public as unknown as {
    phase: 'PLAYING' | 'CHANCELLOR_PICK' | 'ROUND_END' | 'GAME_OVER';
    paused: boolean;
    roundNumber: number;
    targetScore: number;
    playerOrder: string[];
    activePlayerId: string;
    deckCount: number;
    faceUpRemoved: MatThuCard[];
    discards: Record<string, MatThuCard[]>;
    eliminatedIds: string[];
    protectedIds: string[];
    scores: Record<string, number>;
    roundWinnerIds: string[];
    spyBonusPlayerId?: string | null;
    matchWinnerIds: string[];
    revealedHands: Record<string, MatThuCard[]> | null;
    lastActionNote: string;
    publicLogs: Array<{ id: string; text: string }>;
  };

  const priv = snapshot.game.private as unknown as {
    isSeated: boolean;
    waitingNextRound: boolean;
    myHand: MatThuCard[];
    isMyTurn: boolean;
    validOtherTargets: string[];
    mustPlayEight: boolean;
    privateNotice: string | null;
  };

  const isHost = snapshot.me.isHost;
  const activePlayer = snapshot.players.find((p) => p.id === pub.activePlayerId);
  const playerName = (pid: string) => snapshot.players.find((p) => p.id === pid)?.name ?? 'Bạn';

  const badges: TablePlayerBadge[] = pub.playerOrder
    .map((pid) => snapshot.players.find((x) => x.id === pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      const elim = pub.eliminatedIds.includes(pl.id);
      const prot = pub.protectedIds.includes(pl.id);
      const sc = pub.scores[pl.id] ?? 0;
      return {
        player: pl,
        isActive: (pub.phase === 'PLAYING' || pub.phase === 'CHANCELLOR_PICK') && pub.activePlayerId === pl.id,
        subLabel: elim
          ? `Loại · ${sc}/${pub.targetScore}`
          : prot
          ? `Bảo vệ · ${sc}/${pub.targetScore}`
          : `${sc}/${pub.targetScore} dấu`,
      };
    });

  const selectedHandCard =
    priv.myHand.find(
      (c) => c.id === selectedCardId && !(priv.mustPlayEight && c.rank !== 8)
    ) ?? null;

  const playSelectedHandCard = (card: MatThuCard) => {
    if (!priv.isMyTurn || busy || pub.paused) return;
    if (pub.phase === 'CHANCELLOR_PICK') {
      setSelectedCardId(null);
      onAction('chancellor_keep', { cardId: card.id });
      return;
    }
    if (priv.mustPlayEight && card.rank !== 8) return;
    setSelectedCardId(null);

    const needsOtherTarget = [1, 2, 3, 7].includes(card.rank) && priv.validOtherTargets.length > 0;
    const needsAnyTarget = card.rank === 5;

    if (!needsOtherTarget && !needsAnyTarget) {
      onAction('play_card', { cardId: card.id });
      return;
    }

    const targets = card.rank === 5 ? [...priv.validOtherTargets, snapshot.me.playerId] : priv.validOtherTargets;
    setPendingCard(card);
    setSelectedTarget(targets[0] ?? '');
    setSelectedGuess(2);
    actionSheetRef.current?.showModal();
  };

  const handleCardClick = (card: MatThuCard) => {
    if (!priv.isMyTurn || busy || pub.paused) return;
    if (pub.phase === 'CHANCELLOR_PICK') {
      onAction('chancellor_keep', { cardId: card.id });
      return;
    }
    if (priv.mustPlayEight && card.rank !== 8) return;
    if (selectedCardId === card.id) {
      playSelectedHandCard(card);
    } else {
      setSelectedCardId(card.id);
    }
  };

  const confirmPlayPending = async () => {
    if (!pendingCard) return;
    const payload: Record<string, unknown> = { cardId: pendingCard.id };
    if (selectedTarget) payload.targetPlayerId = selectedTarget;
    if (pendingCard.rank === 1) payload.guessRank = selectedGuess;
    const ok = await onAction('play_card', payload);
    if (ok !== false) {
      actionSheetRef.current?.close();
      setPendingCard(null);
    }
  };

  const matchWinnerNames = pub.matchWinnerIds.map(playerName).join(', ');
  const roundWinnerNames = pub.roundWinnerIds.map(playerName).join(', ');

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="secret"
        gameId="mat-thu-quan-nho"
        title="Mật Thư Quán Nhỏ"
        roundLabel={`Vòng ${pub.roundNumber} · Chồng rút ${pub.deckCount}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        <div style={{ display: 'grid', gap: 16 }}>
          {/* Thông báo bí mật (chỉ người xem bài / so bài thấy) */}
          {priv.privateNotice && (
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 16,
                background: '#EAF2EC',
                border: '1.5px solid #285847',
                color: '#203B32',
                fontSize: 14,
                fontWeight: 700,
              }}
            >
              {priv.privateNotice}
            </div>
          )}

          {/* Thẻ diễn biến trung tâm */}
          {(pub.phase === 'PLAYING' || pub.phase === 'CHANCELLOR_PICK') && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="stamp stamp-mustard">
                  {pub.phase === 'CHANCELLOR_PICK'
                    ? priv.isMyTurn
                      ? 'Cố Vấn: Chọn giữ 1 lá'
                      : `${activePlayer?.name ?? 'Cố Vấn'} đang chọn giữ 1 lá…`
                    : priv.isMyTurn
                      ? 'Tới lượt bạn'
                      : `Lượt của ${activePlayer?.name ?? 'bạn cùng bàn'}`}
                </span>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: 36, padding: '4px 10px', fontSize: 13 }}
                  onClick={() => rolesRef.current?.showModal()}
                >
                  Bảng 10 nhân vật
                </button>
              </div>

              <p style={{ fontSize: 15, fontWeight: 600, color: '#203B32', lineHeight: 1.5 }}>
                {pub.lastActionNote}
              </p>

              {pub.faceUpRemoved.length > 0 && (
                <div style={{ fontSize: 12, color: '#68736C' }}>
                  Lá bỏ công khai (bàn 2 người):{' '}
                  <strong>{pub.faceUpRemoved.map((c) => `${c.name} (${c.rank})`).join(' · ')}</strong>
                </div>
              )}
            </div>
          )}

          {/* Kết thúc vòng (ROUND_END) */}
          {pub.phase === 'ROUND_END' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-pine" style={{ justifySelf: 'center' }}>
                Hết vòng {pub.roundNumber}
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                {roundWinnerNames ? `${roundWinnerNames} giữ mật thư (+1 dấu sáp)` : 'Vòng đấu khép lại'}
              </h2>
              <p style={{ fontSize: 14, color: '#68736C' }}>{pub.lastActionNote}</p>

              {pub.revealedHands && (
                <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
                  {pub.playerOrder
                    .filter((pid) => !pub.eliminatedIds.includes(pid))
                    .map((pid) => {
                      const card = pub.revealedHands?.[pid]?.[0];
                      return (
                        <div
                          key={pid}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '10px 12px',
                            borderRadius: 12,
                            background: pub.roundWinnerIds.includes(pid) ? '#EAF2EC' : '#FAF7F0',
                          }}
                        >
                          <span style={{ fontWeight: 700, color: '#203B32' }}>{playerName(pid)}</span>
                          <span style={{ fontSize: 14, fontWeight: 600, color: '#285847' }}>
                            {card ? `${card.name} (${card.rank})` : 'Hết bài'}
                          </span>
                        </div>
                      );
                    })}
                </div>
              )}

              {(isHost || pub.roundWinnerIds.includes(snapshot.me.playerId)) && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('next_round')}
                >
                  Chia vòng tiếp theo
                </button>
              )}
            </div>
          )}

          {/* Kết thúc trận (GAME_OVER) */}
          {pub.phase === 'GAME_OVER' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ justifySelf: 'center' }}>
                Ván này vui đó.
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                {matchWinnerNames ? `${matchWinnerNames} thắng Mật Thư Quán Nhỏ!` : 'Khép lại ván Mật Thư!'}
              </h2>
              <p style={{ fontSize: 14, color: '#68736C' }}>{pub.lastActionNote}</p>

              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy}
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  <span>Chơi tiếp trận mới</span>
                </button>
              )}

              <PostGameActions
                snapshot={snapshot}
                currentGameId="mat-thu-quan-nho"
                awards={
                  matchWinnerNames
                    ? [{ label: 'Bậc thầy Mật Thư', playerName: matchWinnerNames }]
                    : []
                }
                onBackToLobby={() => onHostControl('end_game')}
              />
            </div>
          )}

          {/* Tay bài của mình (1, 2 hoặc 3 lá khi Cố Vấn chọn giữ) */}
          {(pub.phase === 'PLAYING' || pub.phase === 'CHANCELLOR_PICK') && priv.isSeated && (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                  {pub.eliminatedIds.includes(snapshot.me.playerId)
                    ? 'Bạn đã bị loại khỏi vòng này — chờ vòng kế tiếp nha!'
                    : pub.phase === 'CHANCELLOR_PICK' && priv.isMyTurn
                    ? 'Cố Vấn Quán Nhỏ: Chạm lá bạn muốn GIỮ LẠI (các lá khác trả xuống đáy chồng rút):'
                    : priv.isMyTurn
                    ? priv.mustPlayEight
                      ? 'Đang cầm lá 8 + (5 hoặc 7) — bắt buộc đánh Nhân Viên Kín Miệng (8)!'
                      : 'Chạm 1 trong 2 lá để đánh:'
                    : 'Mật thư trên tay bạn (chỉ bạn thấy)'}
                </span>
              </div>

              {priv.myHand.length > 0 && (
                <div
                  className="hoi-card-3d-stage"
                  style={{
                    display: 'grid',
                    gridTemplateColumns:
                      priv.myHand.length >= 3 ? 'repeat(3, 1fr)' : priv.myHand.length > 1 ? '1fr 1fr' : '1fr',
                    gap: 10,
                    paddingTop: 10,
                  }}
                >
                  {priv.myHand.map((card) => {
                    const info = ROLE_INFO[card.rank];
                    const blockedByEight = pub.phase === 'PLAYING' && priv.mustPlayEight && card.rank !== 8;
                    const clickable = priv.isMyTurn && !busy && !pub.paused && !blockedByEight;
                    const isSelected = selectedHandCard?.id === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={!clickable}
                        onClick={() => handleCardClick(card)}
                        className={clickable ? `hoi-card-3d-selectable ${isSelected ? 'is-selected' : ''}` : undefined}
                        style={{
                          padding: 0,
                          borderRadius: 18,
                          overflow: 'hidden',
                          textAlign: 'left',
                          cursor: clickable ? 'pointer' : 'default',
                          background: '#FFFFFF',
                          border: isSelected
                            ? '2.5px solid #B9462E'
                            : clickable
                            ? `2px solid ${info.color}`
                            : '1px solid #DEDCD3',
                          boxShadow: clickable ? '0 8px 18px rgba(32, 59, 50, 0.12)' : '0 2px 6px rgba(32, 59, 50, 0.06)',
                          opacity: blockedByEight ? 0.55 : 1,
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <div style={{ position: 'relative', width: '100%', aspectRatio: '1 / 1', background: '#FAF7F0' }}>
                          <img
                            src={ROLE_ART_SRC[card.rank]}
                            alt={card.name}
                            loading="lazy"
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                          />
                          <span
                            style={{
                              position: 'absolute',
                              top: 8,
                              left: 8,
                              width: 30,
                              height: 30,
                              borderRadius: 10,
                              background: info.color,
                              color: '#FFFFFF',
                              fontSize: 16,
                              fontWeight: 700,
                              display: 'grid',
                              placeItems: 'center',
                              border: '2px solid #FFFFFF',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.28)',
                            }}
                          >
                            {card.rank}
                          </span>
                          {isSelected && (
                            <span
                              style={{
                                position: 'absolute',
                                top: 8,
                                right: 8,
                                fontSize: 11,
                                fontWeight: 700,
                                color: '#FFFFFF',
                                background: '#B9462E',
                                padding: '3px 8px',
                                borderRadius: 999,
                                boxShadow: '0 2px 5px rgba(0,0,0,0.2)',
                              }}
                            >
                              Đã chọn
                            </span>
                          )}
                        </div>
                        <div style={{ padding: '10px 12px 12px', display: 'grid', gap: 4 }}>
                          <div style={{ fontSize: 15, fontWeight: 700, color: '#203B32', lineHeight: 1.25 }}>
                            {card.name}
                          </div>
                          <div style={{ fontSize: 12.5, color: '#68736C', lineHeight: 1.4 }}>{info.desc}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {priv.isMyTurn && selectedHandCard && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => playSelectedHandCard(selectedHandCard)}
                >
                  Đánh lá {selectedHandCard.name} ({selectedHandCard.rank})
                </button>
              )}
            </div>
          )}

          {/* Các lá đã đánh trên bàn (úp mặt sau Logo HỘI kèm lịch sử gọn) */}
          {pub.phase === 'PLAYING' && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                Bài đã đánh trên bàn (úp mặt sau HỘI)
              </div>
              <div style={{ display: 'grid', gap: 6 }}>
                {pub.playerOrder.map((pid) => {
                  const list = pub.discards[pid] ?? [];
                  return (
                    <div
                      key={pid}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 10,
                        padding: '8px 12px',
                        borderRadius: 12,
                        background: '#FFFFFF',
                        border: '1px solid #EBE8DF',
                        fontSize: 13,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {list.length > 0 && (
                          <HoiCardBack
                            key={`${pid}-disc-${list.length}`}
                            width={28}
                            height={40}
                            radius={6}
                            compact
                            stacked={list.length > 1}
                            className="hoi-card-flip-to-back"
                          />
                        )}
                        <span style={{ fontWeight: 700, color: '#203B32', whiteSpace: 'nowrap' }}>
                          {playerName(pid)}
                        </span>
                      </div>
                      <span style={{ color: '#68736C', textAlign: 'right' }}>
                        {list.length === 0
                          ? 'Chưa đánh lá nào'
                          : list.map((c) => `${c.name} (${c.rank})`).join(' · ')}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </BoardTableShell>

      {/* Sheet chọn mục tiêu & đoán bài */}
      <dialog ref={actionSheetRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">
            {pendingCard ? `${pendingCard.name} (${pendingCard.rank})` : 'Chọn mục tiêu'}
          </h3>
          <button
            type="button"
            className="btn-icon"
            aria-label="Đóng"
            onClick={() => actionSheetRef.current?.close()}
          >
            <IconClose size={20} />
          </button>
        </div>

        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 14 }}>
          {pendingCard && (
            <p style={{ fontSize: 14, color: '#68736C' }}>{ROLE_INFO[pendingCard.rank].desc}</p>
          )}

          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#203B32' }}>Chọn người chơi mục tiêu:</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {(pendingCard?.rank === 5
                ? [...priv.validOtherTargets, snapshot.me.playerId]
                : priv.validOtherTargets
              ).map((pid) => {
                const selected = selectedTarget === pid;
                return (
                  <button
                    key={pid}
                    type="button"
                    onClick={() => setSelectedTarget(pid)}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 12,
                      fontSize: 14,
                      fontWeight: 600,
                      cursor: 'pointer',
                      background: selected ? '#EAF2EC' : '#FFFFFF',
                      color: '#203B32',
                      border: selected ? '2px solid #285847' : '1px solid #DEDCD3',
                    }}
                  >
                    {pid === snapshot.me.playerId ? `${playerName(pid)} (Bạn)` : playerName(pid)}
                  </button>
                );
              })}
            </div>
          </div>

          {pendingCard?.rank === 1 && (
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#203B32' }}>
                Đoán họ đang cầm nhân vật nào? (trừ lá 1)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {([0, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((r) => {
                  const selected = selectedGuess === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedGuess(r)}
                      style={{
                        padding: '10px 10px',
                        borderRadius: 12,
                        fontSize: 13,
                        fontWeight: 600,
                        textAlign: 'left',
                        cursor: 'pointer',
                        background: selected ? '#FFF2EE' : '#FFFFFF',
                        color: '#203B32',
                        border: selected ? '2px solid #B9462E' : '1px solid #DEDCD3',
                      }}
                    >
                      {r} · {ROLE_INFO[r].name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="hoi-dialog-footer">
          <button
            type="button"
            className="btn btn-coral btn-block"
            disabled={busy || pub.paused || !selectedTarget}
            onClick={confirmPlayPending}
          >
            Xác nhận đánh lá này
          </button>
        </div>
      </dialog>

      {/* Bảng tra 10 nhân vật (bộ 21 lá chuẩn 2–6 người) */}
      <dialog ref={rolesRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">Bộ 10 nhân vật (21 lá)</h3>
          <button
            type="button"
            className="btn-icon"
            aria-label="Đóng"
            onClick={() => rolesRef.current?.close()}
          >
            <IconClose size={20} />
          </button>
        </div>
        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 8 }}>
          {([0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((r) => {
            const info = ROLE_INFO[r];
            return (
              <div
                key={r}
                style={{
                  display: 'flex',
                  gap: 10,
                  alignItems: 'flex-start',
                  padding: '8px 10px',
                  borderRadius: 12,
                  background: '#FAF7F0',
                }}
              >
                <div style={{ position: 'relative', width: 42, height: 42, flexShrink: 0 }}>
                  <img
                    src={ROLE_ART_SRC[r]}
                    alt={info.name}
                    loading="lazy"
                    style={{
                      width: 42,
                      height: 42,
                      borderRadius: 10,
                      objectFit: 'cover',
                      display: 'block',
                      border: `1.5px solid ${info.color}`,
                    }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      top: -4,
                      left: -4,
                      width: 18,
                      height: 18,
                      borderRadius: 6,
                      background: info.color,
                      color: '#FFFFFF',
                      fontSize: 11,
                      fontWeight: 700,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {r}
                  </span>
                </div>
                <div style={{ fontSize: 13 }}>
                  <div style={{ fontWeight: 700, color: '#203B32' }}>
                    {info.name} <span style={{ color: '#68736C', fontWeight: 400 }}>×{info.count}</span>
                  </div>
                  <div style={{ color: '#68736C', lineHeight: 1.4 }}>{info.desc}</div>
                </div>
              </div>
            );
          })}
        </div>
      </dialog>

      {/* Menu chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">Điều khiển bàn chơi</h3>
          <button
            type="button"
            className="btn-icon"
            aria-label="Đóng"
            onClick={() => hostMenuRef.current?.close()}
          >
            <IconClose size={20} />
          </button>
        </div>
        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              onHostControl(pub.paused ? 'resume' : 'pause');
              hostMenuRef.current?.close();
            }}
          >
            <IconPause size={18} />
            <span>{pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng ván chơi'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              onHostControl('skip_turn');
              hostMenuRef.current?.close();
            }}
          >
            Bỏ qua lượt đang bị kẹt
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ color: '#AF3442' }}
            onClick={() => {
              onHostControl('end_game');
              hostMenuRef.current?.close();
            }}
          >
            Kết thúc ván về sảnh
          </button>
        </div>
      </dialog>
    </div>
  );
};
