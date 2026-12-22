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
  | 'targeted_attack'
  | 'reverse'
  | 'draw_bottom'
  | 'see_future'
  | 'alter_future'
  | 'shuffle'
  | 'favor'
  | 'swap_hand'
  | 'nope'
  | 'cat_coffee'
  | 'cat_bread'
  | 'cat_sleep'
  | 'cat_tea'
  | 'cat_wild';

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
  { accent: string; badge: string; short: string; desc: string; art?: string; isCat?: boolean }
> = {
  boom: {
    accent: '#B9462E',
    badge: 'BÙM',
    short: 'Mèo Quậy',
    desc: 'Rút trúng mà hết Cá Nướng Gỡ Bom là bay khỏi bàn ngay!',
    art: '/art/cards/meo-quay/boom.jpg',
  },
  defuse: {
    accent: '#285847',
    badge: 'GỠ',
    short: 'Cá Nướng',
    desc: 'Tự cứu bạn khi rút trúng Mèo Quậy và nhét kín bom lại vào chồng rút.',
    art: '/art/cards/meo-quay/defuse.jpg',
  },
  skip: {
    accent: '#3B76A8',
    badge: 'CHUỒN',
    short: 'Chuồn Êm',
    desc: 'Kết thúc ngay 1 lượt của bạn mà không cần rút bài.',
    art: '/art/cards/meo-quay/skip.jpg',
  },
  attack: {
    accent: '#C76B47',
    badge: '×2',
    short: 'Đẩy Kèo',
    desc: 'Không cần rút bài, đẩy lượt cho người kế tiếp phải đi +2 lượt!',
    art: '/art/cards/meo-quay/attack.jpg',
  },
  targeted_attack: {
    accent: '#C74B3A',
    badge: 'NHẮM ×2',
    short: 'Chỉ Điểm',
    desc: 'Chỉ định BẤT KỲ AI trên bàn phải đi ngay +2 lượt liên tiếp!',
    art: '/art/cards/meo-quay/targeted_attack.jpg',
  },
  reverse: {
    accent: '#2E7D6B',
    badge: 'ĐẢO',
    short: 'Đổi Chiều',
    desc: 'Đảo ngược chiều chơi của cả bàn & bỏ qua rút bài 1 lượt!',
    art: '/art/cards/meo-quay/reverse.jpg',
  },
  draw_bottom: {
    accent: '#8C5A3C',
    badge: 'ĐÁY',
    short: 'Rút Đáy',
    desc: 'Kết thúc lượt bằng cách rút lá dưới đáy chồng rút (né bom trên đỉnh!).',
    art: '/art/cards/meo-quay/draw_bottom.jpg',
  },
  see_future: {
    accent: '#7A4E8C',
    badge: 'SOI 3',
    short: 'Liếc Kín',
    desc: 'Chỉ mình bạn được xem kín 3 lá trên cùng của chồng rút.',
    art: '/art/cards/meo-quay/see_future.jpg',
  },
  alter_future: {
    accent: '#5E4B8B',
    badge: 'TRÁO 3',
    short: 'Tráo Đỉnh',
    desc: 'Xem kín VÀ tự sắp xếp lại thứ tự 3 lá trên cùng chồng rút!',
    art: '/art/cards/meo-quay/alter_future.jpg',
  },
  shuffle: {
    accent: '#C89B2D',
    badge: 'XÁO',
    short: 'Xáo Bàn',
    desc: 'Xáo trộn ngẫu nhiên toàn bộ chồng rút ngay lập tức.',
    art: '/art/cards/doi-sac/action-reverse.jpg',
  },
  favor: {
    accent: '#5B8FB9',
    badge: 'XIN 1',
    short: 'Xin Nhẹ',
    desc: 'Chọn 1 người chơi khác phải tự chọn 1 lá trên tay đưa kín cho bạn.',
    art: '/art/cards/doi-sac/action-plus2.jpg',
  },
  swap_hand: {
    accent: '#B87A24',
    badge: 'TRÁO TAY',
    short: 'Tráo Tay',
    desc: 'Chọn 1 người chơi khác và đổi toàn bộ bài trên tay của bạn với họ!',
    art: '/art/cards/meo-quay/swap_hand.jpg',
  },
  nope: {
    accent: '#AF3442',
    badge: 'CHẶN',
    short: 'Chặn Đứng',
    desc: 'Dùng trong cửa sổ 4.5s để hủy bỏ lá hành động đối thủ (chặn chồng chặn được!).',
    art: '/art/cards/meo-quay/nope.jpg',
  },
  cat_coffee: {
    accent: '#6F4E37',
    badge: 'MÈO',
    short: 'Mèo Cà Phê',
    desc: 'Đánh 2 lá cùng loại (hoặc ghép Mèo Biến Hình) để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG loại bài!',
    art: '/art/cards/clue/sus-meo.jpg',
    isCat: true,
  },
  cat_bread: {
    accent: '#B87B3A',
    badge: 'MÈO',
    short: 'Mèo Bánh Mì',
    desc: 'Đánh 2 lá cùng loại (hoặc ghép Mèo Biến Hình) để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG loại bài!',
    art: '/art/cards/poker/court-j.jpg',
    isCat: true,
  },
  cat_sleep: {
    accent: '#4F6D7A',
    badge: 'MÈO',
    short: 'Mèo Ngủ Gật',
    desc: 'Đánh 2 lá cùng loại (hoặc ghép Mèo Biến Hình) để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG loại bài!',
    art: '/art/cards/clue/sus-gau.jpg',
    isCat: true,
  },
  cat_tea: {
    accent: '#3F8F64',
    badge: 'MÈO',
    short: 'Mèo Trà Sữa',
    desc: 'Đánh 2 lá cùng loại (hoặc ghép Mèo Biến Hình) để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG loại bài!',
    art: '/art/cards/poker/court-q.jpg',
    isCat: true,
  },
  cat_wild: {
    accent: '#3F8F64',
    badge: 'ĐA NĂNG',
    short: 'Biến Hình',
    desc: 'Lá Mèo đa năng! Ghép với bất kỳ lá Mèo nào để đánh Đôi (rút kín) hoặc Bộ 3 (đòi đúng bài)!',
    art: '/art/cards/meo-quay/cat_wild.jpg',
    isCat: true,
  },
};

const PLAYABLE_SINGLE_SET = new Set<MeoQuayCardKind>([
  'skip',
  'attack',
  'targeted_attack',
  'reverse',
  'draw_bottom',
  'see_future',
  'alter_future',
  'shuffle',
  'favor',
  'swap_hand',
]);

const DEMAND_OPTIONS: Array<{ kind: MeoQuayCardKind; label: string }> = [
  { kind: 'defuse', label: 'Cá Nướng Gỡ Bom' },
  { kind: 'nope', label: 'Chặn Đứng!' },
  { kind: 'swap_hand', label: 'Tráo Nguyên Tay' },
  { kind: 'targeted_attack', label: 'Chỉ Điểm ×2' },
  { kind: 'attack', label: 'Đẩy Kèo ×2' },
  { kind: 'alter_future', label: 'Tráo 3 Lá Đỉnh' },
  { kind: 'reverse', label: 'Đổi Chiều Quán' },
  { kind: 'draw_bottom', label: 'Rút Đáy Bàn' },
  { kind: 'skip', label: 'Chuồn Êm' },
  { kind: 'see_future', label: 'Liếc Kín 3 Lá' },
  { kind: 'shuffle', label: 'Xáo Tung Bàn' },
  { kind: 'favor', label: 'Xin Nhẹ 1 Lá' },
  { kind: 'cat_wild', label: 'Mèo Biến Hình' },
];

function isValidCatComboClient(cards: MeoQuayCard[]): boolean {
  if (cards.length !== 2 && cards.length !== 3) return false;
  if (!cards.every((c) => Boolean(CARD_STYLE[c.kind]?.isCat))) return false;
  const nonWild = cards.filter((c) => c.kind !== 'cat_wild').map((c) => c.kind);
  return new Set(nonWild).size <= 1;
}

const MeoQuayCardView: React.FC<{
  card: MeoQuayCard;
  size?: 'md' | 'lg';
  selected?: boolean;
  disabled?: boolean;
  playAnim?: boolean;
  onClick?: () => void;
}> = ({ card, size = 'md', selected = false, disabled = false, playAnim = false, onClick }) => {
  const meta = CARD_STYLE[card.kind] ?? CARD_STYLE.skip;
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
            fontSize: size === 'lg' ? 10 : 8,
            fontWeight: 700,
            color: meta.accent,
            lineHeight: 1,
          }}
        >
          <span>{meta.badge}</span>
          {meta.isCat && <span style={{ opacity: 0.75 }}>{card.kind === 'cat_wild' ? '★' : '×2/3'}</span>}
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
  const [pendingMode, setPendingMode] = useState<'target_only' | 'triple_demand'>('target_only');
  const [pickedTargetId, setPickedTargetId] = useState<string | null>(null);
  const [alterOrder, setAlterOrder] = useState<MeoQuayCard[]>([]);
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
    phase: 'PLAYING' | 'ACTION_WINDOW' | 'DEFUSE_INSERT' | 'FAVOR_PICK' | 'ALTER_FUTURE' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    roundNumber: number;
    seatedIds: string[];
    aliveIds: string[];
    eliminatedIds: string[];
    direction: 1 | -1;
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
    pendingAlterFuturePlayerId: string | null;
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
    isMyAlterFuture: boolean;
    alterFutureCards: MeoQuayCard[] | null;
    futurePeek: MeoQuayCard[] | null;
  };

  // Sync local reorder buffer when entering ALTER_FUTURE
  const alterKey = (priv.alterFutureCards ?? []).map((c) => c.id).join(',');
  useEffect(() => {
    if (priv.isMyAlterFuture && priv.alterFutureCards && priv.alterFutureCards.length > 0) {
      setAlterOrder(priv.alterFutureCards);
    }
  }, [priv.isMyAlterFuture, alterKey]);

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

  const otherAliveAll = (pub.aliveIds ?? []).filter((id) => id !== snapshot.me.playerId);
  const otherAliveWithCards = otherAliveAll.filter((id) => (pub.cardCounts?.[id] ?? 0) > 0);

  const needsCardsTarget =
    selectedCards.length === 2 ||
    selectedCards.length === 3 ||
    (selectedCards.length === 1 && selectedCards[0].kind === 'favor');
  const needsAnyTarget =
    selectedCards.length === 1 &&
    (selectedCards[0].kind === 'targeted_attack' || selectedCards[0].kind === 'swap_hand');

  const availableTargets = needsCardsTarget ? otherAliveWithCards : otherAliveAll;

  const canPlaySelected = useMemo(() => {
    if (!priv.isMyTurn || selectedCards.length === 0) return false;
    if (selectedCards.length === 1) {
      const k = selectedCards[0].kind;
      if (!PLAYABLE_SINGLE_SET.has(k)) return false;
      if (k === 'favor') return otherAliveWithCards.length > 0;
      if (k === 'targeted_attack' || k === 'swap_hand') return otherAliveAll.length > 0;
      return true;
    }
    if (selectedCards.length === 2 || selectedCards.length === 3) {
      return isValidCatComboClient(selectedCards) && otherAliveWithCards.length > 0;
    }
    return false;
  }, [priv.isMyTurn, selectedCards, otherAliveAll.length, otherAliveWithCards.length]);

  const selectedHint = useMemo(() => {
    if (selectedCards.length === 0) return null;
    if (selectedCards.length === 3 && isValidCatComboClient(selectedCards)) {
      return 'Combo Bộ 3 Mèo: Chọn 1 người chơi và ĐÒI ĐÚNG loại bài bạn muốn!';
    }
    if (selectedCards.length === 2 && isValidCatComboClient(selectedCards)) {
      return 'Combo Bộ Đôi Mèo: Rút ngẫu nhiên 1 lá kín từ đối thủ (chọn thêm lá thứ 3 để đòi đúng tên bài!).';
    }
    const c = selectedCards[0];
    return `${c.name}: ${CARD_STYLE[c.kind]?.desc ?? ''}`;
  }, [selectedCards]);

  const toggleCard = (card: MeoQuayCard) => {
    if (priv.isMyFavorGive) {
      onAction('give_favor_card', { cardId: card.id });
      return;
    }
    if (!priv.isMyTurn || busy || pub.paused) return;
    setSelectedIds((prev) => {
      if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
      if (CARD_STYLE[card.kind]?.isCat) {
        const prevCards = prev
          .map((id) => myHand.find((c) => c.id === id))
          .filter((c): c is MeoQuayCard => Boolean(c));
        const candidate = [...prevCards, card];
        if (candidate.length <= 3 && candidate.every((c) => CARD_STYLE[c.kind]?.isCat)) {
          const nonWild = candidate.filter((c) => c.kind !== 'cat_wild').map((c) => c.kind);
          if (new Set(nonWild).size <= 1) {
            return [...prev, card.id];
          }
        }
        return [card.id];
      }
      return [card.id];
    });
  };

  const handlePlaySelected = () => {
    if (!canPlaySelected) return;
    if (selectedCards.length === 3) {
      setPendingCardIds(validSelected);
      setPendingMode('triple_demand');
      setPickedTargetId(otherAliveWithCards.length === 1 ? otherAliveWithCards[0] : null);
      targetDialogRef.current?.showModal();
      return;
    }
    if (needsCardsTarget || needsAnyTarget) {
      if (availableTargets.length === 0) return;
      if (availableTargets.length === 1) {
        onAction('play_cards', { cardIds: validSelected, targetPlayerId: availableTargets[0] });
        setSelectedIds([]);
        return;
      }
      setPendingCardIds(validSelected);
      setPendingMode('target_only');
      setPickedTargetId(null);
      targetDialogRef.current?.showModal();
      return;
    }
    onAction('play_cards', { cardIds: validSelected });
    setSelectedIds([]);
  };

  const swapAlterPos = (idxA: number, idxB: number) => {
    setAlterOrder((prev) => {
      if (idxA < 0 || idxB < 0 || idxA >= prev.length || idxB >= prev.length) return prev;
      const copy = [...prev];
      [copy[idxA], copy[idxB]] = [copy[idxB], copy[idxA]];
      return copy;
    });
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
  const dirText = pub.direction === -1 ? 'Ngược chiều' : 'Thuận chiều';

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId="meo-quay"
        title="BÙM! Mèo Quậy"
        roundLabel={`Ván ${pub.roundNumber} · ${pub.boomsLeft} bom · ${dirText}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
        bottomTray={
          pub.phase !== 'GAME_OVER' && priv.isAlive ? (
            <div style={{ display: 'grid', gap: 6 }}>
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
                    color: priv.isMyFavorGive || priv.isMyTurn ? '#B9462E' : '#68736C',
                  }}
                >
                  {priv.isMyFavorGive
                    ? `${playerName(pub.pendingFavor?.requesterId)} xin 1 lá — chạm 1 lá bất kỳ để đưa!`
                    : priv.isMyDefuse
                      ? 'Chọn vị trí giấu kín Mèo Quậy ở phía trên!'
                      : priv.isMyAlterFuture
                        ? 'Sắp xếp thứ tự 3 lá đỉnh ở phía trên rồi bấm Chốt!'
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
                      {selectedCards.length === 3
                        ? 'Đòi bài (3)'
                        : selectedCards.length === 2
                          ? 'Đánh đôi (2)'
                          : 'Đánh bài'}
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

              {selectedHint && (
                <div
                  style={{
                    fontSize: 12,
                    color: '#203B32',
                    background: '#EAF2EC',
                    borderRadius: 10,
                    padding: '5px 10px',
                    lineHeight: 1.35,
                  }}
                >
                  {selectedHint}
                </div>
              )}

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
          {/* Kính soi kín 3 lá trên cùng (CHỈ hiển thị trên máy người vừa đánh Liếc Kín / Tráo Đỉnh) */}
          {priv.futurePeek && priv.futurePeek.length > 0 && pub.phase !== 'ALTER_FUTURE' && (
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

          {/* Pha Tráo 3 Lá Đỉnh (ALTER_FUTURE) */}
          {pub.phase === 'ALTER_FUTURE' && (
            <div
              style={{
                background: '#F4EFFA',
                border: '2px solid #5E4B8B',
                borderRadius: 20,
                padding: '16px 14px',
                display: 'grid',
                gap: 12,
                textAlign: 'center',
              }}
            >
              <span className="stamp" style={{ margin: '0 auto', background: '#5E4B8B', color: '#FAF7F0' }}>
                Tráo 3 Lá Đỉnh
              </span>
              {priv.isMyAlterFuture && alterOrder.length > 0 ? (
                <>
                  <h2 style={{ fontSize: 17, fontWeight: 700, color: '#203B32' }}>
                    Sắp xếp lại thứ tự (#1 là lá rút kế tiếp!)
                  </h2>
                  <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                    {alterOrder.map((c, idx) => (
                      <div key={c.id} style={{ display: 'grid', gap: 6, justifyItems: 'center' }}>
                        <span style={{ fontSize: 11.5, fontWeight: 700, color: '#5E4B8B' }}>
                          {idx === 0 ? '#1 Đỉnh' : `#${idx + 1}`}
                        </span>
                        <MeoQuayCardView card={c} size="md" />
                        <div style={{ display: 'flex', gap: 4 }}>
                          <button
                            type="button"
                            className="btn btn-paper btn-sm"
                            disabled={idx === 0}
                            onClick={() => swapAlterPos(idx, idx - 1)}
                            aria-label="Đẩy lên trước"
                            style={{ minWidth: 34, padding: '4px 8px' }}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            className="btn btn-paper btn-sm"
                            disabled={idx === alterOrder.length - 1}
                            onClick={() => swapAlterPos(idx, idx + 1)}
                            aria-label="Đẩy xuống sau"
                            style={{ minWidth: 34, padding: '4px 8px' }}
                          >
                            →
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="btn btn-pine btn-block"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('confirm_alter_future', { orderedIds: alterOrder.map((c) => c.id) })}
                  >
                    <IconCheck size={17} />
                    Chốt thứ tự 3 lá đỉnh
                  </button>
                </>
              ) : (
                <p style={{ fontSize: 14.5, fontWeight: 600, color: '#203B32' }}>
                  {playerName(pub.pendingAlterFuturePlayerId)} đang bí mật tráo 3 lá trên cùng chồng rút…
                </p>
              )}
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

      {/* Dialog chọn mục tiêu (và chọn loại bài muốn đòi khi đánh Bộ 3 Mèo) */}
      <dialog ref={targetDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 14 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 19, fontWeight: 700 }}>
              {pendingMode === 'triple_demand' && pickedTargetId
                ? `Đòi lá gì từ ${playerName(pickedTargetId)}?`
                : 'Chọn người bạn muốn nhắm tới'}
            </h2>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              onClick={() => {
                setPickedTargetId(null);
                targetDialogRef.current?.close();
              }}
            >
              <IconClose size={20} />
            </button>
          </div>

          {pendingMode === 'triple_demand' && pickedTargetId ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, maxHeight: '55dvh', overflowY: 'auto' }}>
              {DEMAND_OPTIONS.map((opt) => (
                <button
                  key={opt.kind}
                  type="button"
                  className="btn btn-paper btn-sm"
                  onClick={() => {
                    onAction('play_cards', {
                      cardIds: pendingCardIds,
                      targetPlayerId: pickedTargetId,
                      demandKind: opt.kind,
                    });
                    setSelectedIds([]);
                    setPendingCardIds([]);
                    setPickedTargetId(null);
                    targetDialogRef.current?.close();
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              {(pendingMode === 'triple_demand' ? otherAliveWithCards : availableTargets).map((tid) => (
                <button
                  key={tid}
                  type="button"
                  className="btn btn-paper btn-block"
                  onClick={() => {
                    if (pendingMode === 'triple_demand') {
                      setPickedTargetId(tid);
                      return;
                    }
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
          )}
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
