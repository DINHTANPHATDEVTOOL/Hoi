import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { CardHandFan } from '../components/CardHandFan';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

type MeoQuayCardKind =
  | 'boom'
  | 'defuse'
  | 'skip'
  | 'attack'
  | 'see_future'
  | 'shuffle'
  | 'favor'
  | 'nope'
  | 'cat_coffee'
  | 'cat_bread'
  | 'cat_sleep'
  | 'cat_tea';

interface MeoQuayCard {
  id: string;
  kind: MeoQuayCardKind;
  name: string;
}

interface MeoQuayScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const CARD_STYLE: Record<
  MeoQuayCardKind,
  { accent: string; badge: string; short: string; art?: string; isCat?: boolean }
> = {
  boom: {
    accent: '#B9462E',
    badge: 'BÙM',
    short: 'Mèo Quậy',
    art: '/art/cards/meo-quay/boom.jpg',
  },
  defuse: {
    accent: '#285847',
    badge: 'GỠ',
    short: 'Cá Nướng',
    art: '/art/cards/meo-quay/defuse.jpg',
  },
  skip: {
    accent: '#3B76A8',
    badge: 'CHUỒN',
    short: 'Chuồn Êm',
    art: '/art/cards/meo-quay/skip.jpg',
  },
  attack: {
    accent: '#C76B47',
    badge: '×2',
    short: 'Đẩy Kèo',
    art: '/art/cards/meo-quay/attack.jpg',
  },
  see_future: {
    accent: '#7A4E8C',
    badge: 'SOI 3',
    short: 'Liếc Kín',
    art: '/art/cards/meo-quay/see_future.jpg',
  },
  shuffle: {
    accent: '#C89B2D',
    badge: 'XÁO',
    short: 'Xáo Bàn',
    art: '/art/cards/doi-sac/action-reverse.jpg',
  },
  favor: {
    accent: '#5B8FB9',
    badge: 'XIN 1',
    short: 'Xin Nhẹ',
    art: '/art/cards/doi-sac/action-plus2.jpg',
  },
  nope: {
    accent: '#AF3442',
    badge: 'CHẶN',
    short: 'Chặn Đứng',
    art: '/art/cards/meo-quay/nope.jpg',
  },
  cat_coffee: {
    accent: '#6F4E37',
    badge: 'ĐÔI',
    short: 'Mèo Cà Phê',
    art: '/art/cards/clue/sus-meo.jpg',
    isCat: true,
  },
  cat_bread: {
    accent: '#B87B3A',
    badge: 'ĐÔI',
    short: 'Mèo Bánh Mì',
    art: '/art/cards/poker/court-j.jpg',
    isCat: true,
  },
  cat_sleep: {
    accent: '#4F6D7A',
    badge: 'ĐÔI',
    short: 'Mèo Ngủ Gật',
    art: '/art/cards/clue/sus-gau.jpg',
    isCat: true,
  },
  cat_tea: {
    accent: '#3F8F64',
    badge: 'ĐÔI',
    short: 'Mèo Trà Sữa',
    art: '/art/cards/poker/court-q.jpg',
    isCat: true,
  },
};

const MeoQuayCardView: React.FC<{
  card: MeoQuayCard;
  size?: 'md' | 'lg';
  selected?: boolean;
  disabled?: boolean;
  playAnim?: boolean;
  onClick?: () => void;
}> = ({ card, size = 'md', selected = false, disabled = false, playAnim = false, onClick }) => {
  const meta = CARD_STYLE[card.kind];
  const w = size === 'lg' ? 104 : 78;
  const h = size === 'lg' ? 148 : 114;

  const inner = (
    <div
      className={[
        onClick ? `hoi-card-3d-selectable ${selected ? 'is-selected' : ''}` : '',
        playAnim ? 'hoi-card-play-land' : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined}
      style={{
        width: w,
        height: h,
        borderRadius: size === 'lg' ? 16 : 13,
        backgroundColor: '#FAF7F0',
        border: selected ? '2.5px solid #B9462E' : '2px solid #203B32',
        boxShadow: selected
          ? '0 14px 24px rgba(32, 59, 50, 0.34), 0 0 0 2.5px #F2CB69'
          : '0 4px 10px rgba(32, 59, 50, 0.16)',
        padding: size === 'lg' ? 5 : 4,
        display: 'flex',
        flexDirection: 'column',
        position: 'relative',
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          flex: 1,
          borderRadius: size === 'lg' ? 10 : 8,
          border: `2px solid ${meta.accent}`,
          backgroundColor: '#FAF7F0',
          padding: size === 'lg' ? '4px 5px' : '3px 4px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            fontSize: size === 'lg' ? 10.5 : 8.5,
            fontWeight: 700,
            color: meta.accent,
            lineHeight: 1,
          }}
        >
          <span>{meta.badge}</span>
          {meta.isCat && <span style={{ opacity: 0.75 }}>×2</span>}
        </div>

        <div
          style={{
            flex: 1,
            display: 'grid',
            placeItems: 'center',
            margin: '2px -1px',
          }}
        >
          {meta.art && (
            <img
              src={meta.art}
              alt={card.name}
              loading="lazy"
              style={{
                width: '100%',
                height: size === 'lg' ? 84 : 60,
                objectFit: 'contain',
                mixBlendMode: 'multiply',
                display: 'block',
                pointerEvents: 'none',
              }}
            />
          )}
        </div>

        <div
          style={{
            fontSize: size === 'lg' ? 10.5 : 8.5,
            fontWeight: 700,
            color: '#203B32',
            textAlign: 'center',
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {meta.short}
        </div>
      </div>
    </div>
  );

  if (!onClick) return inner;
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={card.name}
      aria-pressed={selected}
      style={{ padding: 0, border: 'none', background: 'transparent', cursor: disabled ? 'default' : 'pointer' }}
    >
      {inner}
    </button>
  );
};

export const MeoQuayScreen: React.FC<MeoQuayScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const targetDialogRef = useRef<HTMLDialogElement>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingCardIds, setPendingCardIds] = useState<string[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);

  useEffect(() => {
    clockOffsetRef.current = snapshot.serverTime - Date.now();
  }, [snapshot.version, snapshot.serverTime]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(t);
  }, []);

  const pub = (snapshot.game?.public ?? {}) as {
    phase: 'PLAYING' | 'ACTION_WINDOW' | 'DEFUSE_INSERT' | 'FAVOR_PICK' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    roundNumber: number;
    seatedIds: string[];
    aliveIds: string[];
    eliminatedIds: string[];
    activePlayerId: string;
    turnsRemaining: number;
    deckCount: number;
    boomsLeft: number;
    topDiscard: MeoQuayCard | null;
    cardCounts: Record<string, number>;
    pendingAction: {
      actorId: string;
      cardNames: string;
      targetId: string | null;
      nopeCount: number;
      lastNopeBy: string | null;
      passedCount: number;
    } | null;
    pendingDefusePlayerId: string | null;
    pendingFavor: { requesterId: string; targetId: string } | null;
    winnerId: string | null;
    lastActionNote: string;
    publicLogs: Array<{ id: string; text: string }>;
  };

  const priv = (snapshot.game?.private ?? {}) as {
    isSeated: boolean;
    isAlive: boolean;
    waitingNextRound: boolean;
    myHand: MeoQuayCard[];
    isMyTurn: boolean;
    canNope: boolean;
    hasPassedNope: boolean;
    isMyDefuse: boolean;
    isMyFavorGive: boolean;
    futurePeek: MeoQuayCard[] | null;
  };

  const isHost = snapshot.me.isHost;
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );
  const playerName = (pid?: string | null) => (pid ? playerMap.get(pid)?.name ?? 'Bạn' : 'Bạn');

  const myHand = priv.myHand ?? [];
  const validSelected = useMemo(
    () => selectedIds.filter((id) => myHand.some((c) => c.id === id)),
    [selectedIds, myHand]
  );
  const selectedCards = validSelected
    .map((id) => myHand.find((c) => c.id === id))
    .filter((c): c is MeoQuayCard => Boolean(c));

  const otherAliveTargets = (pub.aliveIds ?? []).filter(
    (id) => id !== snapshot.me.playerId && (pub.cardCounts?.[id] ?? 0) > 0
  );

  const canPlaySelected = useMemo(() => {
    if (!priv.isMyTurn || selectedCards.length === 0) return false;
    if (selectedCards.length === 1) {
      const k = selectedCards[0].kind;
      return k === 'skip' || k === 'attack' || k === 'see_future' || k === 'shuffle' || k === 'favor';
    }
    if (selectedCards.length === 2) {
      return (
        selectedCards[0].kind === selectedCards[1].kind &&
        Boolean(CARD_STYLE[selectedCards[0].kind].isCat)
      );
    }
    return false;
  }, [priv.isMyTurn, selectedCards]);

  const toggleCard = (card: MeoQuayCard) => {
    if (priv.isMyFavorGive) {
      onAction('give_favor_card', { cardId: card.id });
      return;
    }
    if (!priv.isMyTurn || busy || pub.paused) return;
    setSelectedIds((prev) => {
      if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
      if (CARD_STYLE[card.kind].isCat) {
        const sameKindPrev = prev.filter((id) => myHand.find((c) => c.id === id)?.kind === card.kind);
        return [...sameKindPrev.slice(0, 1), card.id];
      }
      return [card.id];
    });
  };

  const handlePlaySelected = () => {
    if (!canPlaySelected) return;
    const needsTarget =
      selectedCards.length === 2 || (selectedCards.length === 1 && selectedCards[0].kind === 'favor');
    if (needsTarget) {
      if (otherAliveTargets.length === 0) return;
      if (otherAliveTargets.length === 1) {
        onAction('play_cards', { cardIds: validSelected, targetPlayerId: otherAliveTargets[0] });
        setSelectedIds([]);
        return;
      }
      setPendingCardIds(validSelected);
      targetDialogRef.current?.showModal();
      return;
    }
    onAction('play_cards', { cardIds: validSelected });
    setSelectedIds([]);
  };

  const windowSec = useMemo(() => {
    if (pub.phase !== 'ACTION_WINDOW' || !pub.endsAt || pub.paused) return null;
    const serverNow = nowMs + clockOffsetRef.current;
    return Math.max(0, Math.ceil((pub.endsAt - serverNow) / 1000));
  }, [pub.phase, pub.endsAt, pub.paused, nowMs]);

  const badges: TablePlayerBadge[] = (pub.seatedIds ?? [])
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      const dead = (pub.eliminatedIds ?? []).includes(pl.id);
      const active = pub.phase !== 'GAME_OVER' && pub.activePlayerId === pl.id;
      return {
        player: pl,
        isActive: active,
        subLabel: dead
          ? 'Đã BÙM!'
          : active && pub.turnsRemaining > 1
            ? `${pub.cardCounts?.[pl.id] ?? 0} lá · ×${pub.turnsRemaining}`
            : `${pub.cardCounts?.[pl.id] ?? 0} lá`,
      };
    });

  const winnerPlayer = pub.winnerId ? playerMap.get(pub.winnerId) : null;

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId="meo-quay"
        title="BÙM! Mèo Quậy"
        roundLabel={`Ván ${pub.roundNumber} · Còn ${pub.boomsLeft} bom`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
        bottomTray={
          pub.phase !== 'GAME_OVER' && priv.isAlive ? (
            <div style={{ display: 'grid', gap: 8 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    fontSize: 13.5,
                    fontWeight: 700,
                    color: priv.isMyFavorGive
                      ? '#B9462E'
                      : priv.isMyTurn
                        ? '#B9462E'
                        : '#68736C',
                  }}
                >
                  {priv.isMyFavorGive
                    ? `${playerName(pub.pendingFavor?.requesterId)} xin 1 lá — chạm 1 lá bất kỳ để đưa!`
                    : priv.isMyDefuse
                      ? 'Chọn vị trí giấu kín Mèo Quậy ở phía trên!'
                      : priv.isMyTurn
                        ? `Tới lượt bạn${pub.turnsRemaining > 1 ? ` (còn ${pub.turnsRemaining} lượt)` : ''} — đánh bài hoặc rút 1 lá`
                        : `Đang chờ ${playerName(pub.activePlayerId)}…`}
                </span>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {priv.isMyTurn && canPlaySelected && (
                    <button
                      type="button"
                      className="btn btn-pine btn-sm"
                      disabled={busy || pub.paused}
                      onClick={handlePlaySelected}
                    >
                      <IconCheck size={15} />
                      Đánh ({selectedCards.length})
                    </button>
                  )}
                  {priv.isMyTurn && (
                    <button
                      type="button"
                      className="btn btn-coral btn-sm"
                      disabled={busy || pub.paused}
                      onClick={() => {
                        setSelectedIds([]);
                        onAction('draw_card');
                      }}
                    >
                      Rút 1 lá ({pub.deckCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Quạt xòe bài thông minh 1–2 tầng: nhìn trọn tay bài không cần vuốt ngang */}
              <CardHandFan
                items={myHand}
                getKey={(c) => c.id}
                isSelected={(c) => validSelected.includes(c.id)}
                cardWidth={78}
                cardHeight={114}
                minStep={32}
                renderCard={(c) => (
                  <MeoQuayCardView
                    card={c}
                    selected={validSelected.includes(c.id)}
                    disabled={!priv.isMyTurn && !priv.isMyFavorGive}
                    onClick={() => toggleCard(c)}
                  />
                )}
              />
            </div>
          ) : undefined
        }
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Kính soi kín 3 lá trên cùng (CHỈ hiển thị trên máy người vừa đánh Liếc Kín 3 Lá) */}
          {priv.futurePeek && priv.futurePeek.length > 0 && (
            <div
              style={{
                background: '#FEF7E7',
                border: '1.5px solid #F2CB69',
                borderRadius: 18,
                padding: '12px 14px',
                display: 'grid',
                gap: 10,
                textAlign: 'center',
              }}
            >
              <div style={{ fontSize: 12.5, fontWeight: 700, color: '#203B32' }}>
                CHỈ BẠN THẤY · 3 lá trên cùng chồng rút (trái → phải là đỉnh → dưới)
              </div>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
                {priv.futurePeek.map((c, idx) => (
                  <div key={`${c.id}-${idx}`} style={{ display: 'grid', gap: 4, justifyItems: 'center' }}>
                    <span style={{ fontSize: 11, fontWeight: 700, color: '#68736C' }}>#{idx + 1}</span>
                    <MeoQuayCardView card={c} size="md" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cửa sổ phản ứng Chặn Đứng! (4.5 giây) */}
          {pub.phase === 'ACTION_WINDOW' && pub.pendingAction && (
            <div
              role="alert"
              style={{
                background: '#FFF2EE',
                border: '2px solid #B9462E',
                borderRadius: 20,
                padding: '16px 14px',
                display: 'grid',
                gap: 12,
                textAlign: 'center',
              }}
            >
              <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                Cửa sổ Chặn Đứng {windowSec !== null ? `· ${windowSec}s` : ''}
              </span>
              <h2 style={{ fontSize: 18, fontWeight: 700, color: '#203B32', lineHeight: 1.35 }}>
                {pub.pendingAction.nopeCount % 2 === 1
                  ? `${playerName(pub.pendingAction.lastNopeBy)} vừa CHẶN ĐỨNG ${pub.pendingAction.cardNames}!`
                  : `${playerName(pub.pendingAction.actorId)} vừa đánh ${pub.pendingAction.cardNames}${pub.pendingAction.targetId ? ` lên ${playerName(pub.pendingAction.targetId)}` : ''}!`}
              </h2>
              {priv.isAlive && (
                <div style={{ display: 'grid', gridTemplateColumns: priv.canNope ? '1.3fr 1fr' : '1fr', gap: 10 }}>
                  {priv.canNope && (
                    <button
                      type="button"
                      className="btn btn-coral"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('play_nope')}
                    >
                      {pub.pendingAction.nopeCount % 2 === 1 ? 'Chặn lại (KHÔNG!)' : 'Tung Chặn Đứng!'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-paper"
                    disabled={busy || pub.paused || priv.hasPassedNope}
                    onClick={() => onAction('pass_nope')}
                  >
                    {priv.hasPassedNope ? 'Đã cho qua…' : 'Cho qua'}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Pha gỡ bom & chọn vị trí giấu kín Mèo Quậy */}
          {pub.phase === 'DEFUSE_INSERT' && (
            <div
              style={{
                background: '#EAF2EC',
                border: '2px solid #285847',
                borderRadius: 20,
                padding: '16px 14px',
                display: 'grid',
                gap: 12,
                textAlign: 'center',
              }}
            >
              <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                Cá Nướng Gỡ Bom thành công!
              </span>
              {priv.isMyDefuse ? (
                <>
                  <h2 style={{ fontSize: 18, fontWeight: 700, color: '#203B32' }}>
                    Giấu kín Mèo Quậy vào đâu trong chồng rút ({pub.deckCount} lá)?
                  </h2>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {(
                      [
                        ['top', 'Ngay trên đỉnh (gài người sau!)'],
                        ['second', 'Vị trí thứ 2 từ trên'],
                        ['third', 'Vị trí thứ 3 từ trên'],
                        ['middle', 'Giữa chồng rút'],
                        ['bottom', 'Dưới đáy chồng rút'],
                        ['random', 'Nhét ngẫu nhiên'],
                      ] as const
                    ).map(([pos, label]) => (
                      <button
                        key={pos}
                        type="button"
                        className="btn btn-paper btn-sm"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('insert_boom', { position: pos })}
                        style={{ minHeight: 42, fontSize: 12.5 }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ fontSize: 14.5, fontWeight: 600, color: '#203B32' }}>
                  {playerName(pub.pendingDefusePlayerId)} đang bí mật giấu Mèo Quậy lại vào chồng rút…
                </p>
              )}
            </div>
          )}

          {/* Mặt bàn giữa: Chồng rút 3D + Lá vừa đánh */}
          {pub.phase !== 'GAME_OVER' && (
            <div style={{ display: 'grid', gap: 14, justifyItems: 'center', padding: '6px 0' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
                <button
                  type="button"
                  disabled={!priv.isMyTurn || busy || pub.paused}
                  onClick={() => {
                    setSelectedIds([]);
                    onAction('draw_card');
                  }}
                  aria-label="Rút 1 lá từ chồng bài"
                  style={{
                    padding: 0,
                    border: 'none',
                    background: 'transparent',
                    cursor: priv.isMyTurn ? 'pointer' : 'default',
                  }}
                >
                  <HoiCardBack
                    width={96}
                    height={140}
                    radius={16}
                    stacked
                    badgeText={`${pub.deckCount} lá · ${pub.boomsLeft} bom`}
                  />
                </button>

                {pub.topDiscard ? (
                  <MeoQuayCardView
                    key={`top-${pub.topDiscard.id}`}
                    card={pub.topDiscard}
                    size="lg"
                    playAnim
                  />
                ) : (
                  <div
                    style={{
                      width: 104,
                      height: 148,
                      borderRadius: 16,
                      border: '1.5px dashed #DEDCD3',
                      display: 'grid',
                      placeItems: 'center',
                      fontSize: 12.5,
                      color: '#68736C',
                      textAlign: 'center',
                      padding: 10,
                    }}
                  >
                    Chồng bài đã đánh
                  </div>
                )}
              </div>

              {pub.lastActionNote && (
                <p
                  role="status"
                  style={{
                    fontSize: 14.5,
                    color: 'var(--ink-secondary)',
                    textAlign: 'center',
                    maxWidth: 460,
                    fontWeight: 600,
                  }}
                >
                  {pub.lastActionNote}
                </p>
              )}
            </div>
          )}

          {/* Kết thúc ván (GAME_OVER) */}
          {pub.phase === 'GAME_OVER' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Ván này vui đó.
              </span>
              <h2 style={{ fontSize: 23, fontWeight: 700, color: '#203B32' }}>
                {winnerPlayer ? `${winnerPlayer.name} sống sót cuối cùng — Thắng!` : 'Khép lại ván BÙM! Mèo Quậy'}
              </h2>
              {pub.lastActionNote && (
                <p style={{ fontSize: 14, color: '#68736C' }}>{pub.lastActionNote}</p>
              )}
              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy}
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  Chơi tiếp ván BÙM! Mèo Quậy mới
                </button>
              )}
              <div style={{ textAlign: 'left' }}>
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="meo-quay"
                  awards={
                    winnerPlayer ? [{ label: 'Thánh né bom Mèo Quậy', playerName: winnerPlayer.name }] : []
                  }
                  onBackToLobby={() => onHostControl('end_game')}
                />
              </div>
            </div>
          )}
        </div>
      </BoardTableShell>

      {/* Dialog chọn mục tiêu khi Xin Nhẹ 1 Lá hoặc đánh bộ đôi Mèo */}
      <dialog ref={targetDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 14 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 19, fontWeight: 700 }}>Chọn người bạn muốn rút bài</h2>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              onClick={() => targetDialogRef.current?.close()}
            >
              <IconClose size={20} />
            </button>
          </div>
          <div style={{ display: 'grid', gap: 8 }}>
            {otherAliveTargets.map((tid) => (
              <button
                key={tid}
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onAction('play_cards', { cardIds: pendingCardIds, targetPlayerId: tid });
                  setSelectedIds([]);
                  setPendingCardIds([]);
                  targetDialogRef.current?.close();
                }}
              >
                {playerName(tid)} ({pub.cardCounts?.[tid] ?? 0} lá)
              </button>
            ))}
          </div>
        </div>
      </dialog>

      {/* Menu điều khiển Chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Điều khiển ván chơi</h2>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              onClick={() => hostMenuRef.current?.close()}
            >
              <IconClose size={20} />
            </button>
          </div>
          {pub.phase !== 'GAME_OVER' && (
            <>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onHostControl(pub.paused ? 'resume' : 'pause');
                  hostMenuRef.current?.close();
                }}
              >
                <IconPause size={17} />
                {pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng'}
              </button>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onHostControl('skip_turn');
                  hostMenuRef.current?.close();
                }}
              >
                Bỏ qua lượt hiện tại (khi có người mất mạng)
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-coral btn-block"
            onClick={() => {
              onHostControl('end_game');
              hostMenuRef.current?.close();
            }}
          >
            Kết thúc ván, về sảnh
          </button>
        </div>
      </dialog>
    </div>
  );
};
