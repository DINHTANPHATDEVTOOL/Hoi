import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type MeoQuayCardKind =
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

export interface MeoQuayCard {
  id: string;
  kind: MeoQuayCardKind;
  name: string;
}

export const MEO_QUAY_CARD_META: Record<
  MeoQuayCardKind,
  { name: string; shortDesc: string; isCat?: boolean }
> = {
  boom: {
    name: 'Mèo Quậy BÙM!',
    shortDesc: 'Rút trúng mà không có Cá Nướng Gỡ Bom là bay khỏi bàn ngay!',
  },
  defuse: {
    name: 'Cá Nướng Gỡ Bom',
    shortDesc: 'Tự cứu bạn khi rút trúng Mèo Quậy và cho phép nhét kín bom lại vào chồng rút.',
  },
  skip: {
    name: 'Chuồn Êm',
    shortDesc: 'Kết thúc ngay 1 lượt của bạn mà không cần rút bài.',
  },
  attack: {
    name: 'Đẩy Kèo ×2',
    shortDesc: 'Không cần rút bài, đẩy lượt cho người kế tiếp phải đi +2 lượt liên tiếp!',
  },
  targeted_attack: {
    name: 'Chỉ Điểm ×2',
    shortDesc: 'Không cần rút bài, chỉ định BẤT KỲ AI trên bàn phải đi +2 lượt liên tiếp!',
  },
  reverse: {
    name: 'Đổi Chiều Quán',
    shortDesc: 'Đảo ngược chiều chơi của cả bàn và kết thúc ngay 1 lượt không cần rút bài!',
  },
  draw_bottom: {
    name: 'Rút Đáy Bàn',
    shortDesc: 'Kết thúc lượt bằng cách rút lá dưới đáy chồng rút (né bom trên đỉnh!).',
  },
  see_future: {
    name: 'Liếc Kín 3 Lá',
    shortDesc: 'Chỉ mình bạn được xem kín 3 lá trên cùng của chồng rút.',
  },
  alter_future: {
    name: 'Tráo 3 Lá Đỉnh',
    shortDesc: 'Xem kín VÀ tự sắp xếp lại thứ tự 3 lá trên cùng của chồng rút theo ý bạn!',
  },
  shuffle: {
    name: 'Xáo Tung Bàn',
    shortDesc: 'Xáo trộn ngẫu nhiên toàn bộ chồng rút ngay lập tức.',
  },
  favor: {
    name: 'Xin Nhẹ 1 Lá',
    shortDesc: 'Chọn 1 người chơi khác phải tự chọn 1 lá trên tay đưa kín cho bạn.',
  },
  swap_hand: {
    name: 'Tráo Nguyên Tay',
    shortDesc: 'Chọn 1 người chơi khác và đổi toàn bộ bài trên tay của bạn với họ!',
  },
  nope: {
    name: 'Chặn Đứng!',
    shortDesc: 'Hủy bỏ ngay lá hành động người khác vừa đánh (có thể Chặn chồng Chặn!).',
  },
  cat_coffee: {
    name: 'Mèo Pha Chế',
    shortDesc: 'Đánh 2 lá giống nhau để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG 1 loại bài!',
    isCat: true,
  },
  cat_bread: {
    name: 'Mèo Bánh Mì',
    shortDesc: 'Đánh 2 lá giống nhau để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG 1 loại bài!',
    isCat: true,
  },
  cat_sleep: {
    name: 'Mèo Ngủ Gật',
    shortDesc: 'Đánh 2 lá giống nhau để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG 1 loại bài!',
    isCat: true,
  },
  cat_tea: {
    name: 'Mèo Trà Sữa',
    shortDesc: 'Đánh 2 lá giống nhau để rút kín 1 lá; đánh 3 lá để ĐÒI ĐÚNG 1 loại bài!',
    isCat: true,
  },
  cat_wild: {
    name: 'Mèo Biến Hình',
    shortDesc: 'Lá Mèo đa năng! Ghép với BẤT KỲ lá Mèo nào để đánh Đôi hoặc Bộ 3!',
    isCat: true,
  },
};

const PLAYABLE_SINGLE_KINDS = new Set<MeoQuayCardKind>([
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

const DEMANDABLE_KINDS = new Set<MeoQuayCardKind>(
  (Object.keys(MEO_QUAY_CARD_META) as MeoQuayCardKind[]).filter((k) => k !== 'boom')
);

export type PendingActionKind =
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
  | 'combo_pair'
  | 'combo_triple';

export interface PendingActionWindow {
  actorId: string;
  actionKind: PendingActionKind;
  cardNames: string;
  targetId: string | null;
  demandKind: MeoQuayCardKind | null;
  nopeCount: number;
  lastNopeBy: string | null;
  passedIds: string[];
}

export interface MeoQuayData {
  roundNumber: number;
  seatedIds: string[];
  aliveIds: string[];
  eliminatedIds: string[];
  direction: 1 | -1;
  activePlayerId: string;
  /** Số lượt người hiện tại còn phải rút bài (bình thường 1; bị Đẩy Kèo thì >= 2) */
  turnsRemaining: number;
  deck: MeoQuayCard[];
  discardPile: MeoQuayCard[];
  hands: Record<string, MeoQuayCard[]>;
  pendingAction: PendingActionWindow | null;
  /** Khi rút trúng Mèo Quậy và đã dùng Cá Nướng -> chờ chọn vị trí nhét kín lại vào chồng rút */
  pendingDefuse: { playerId: string; boomCard: MeoQuayCard } | null;
  /** Khi Xin Nhẹ 1 Lá được thông qua -> chờ target chọn 1 lá đưa cho requester */
  pendingFavor: { requesterId: string; targetId: string } | null;
  /** Khi Tráo 3 Lá Đỉnh được thông qua -> chờ người đánh sắp xếp lại thứ tự 3 lá đầu */
  pendingAlterFuture: { playerId: string; cards: MeoQuayCard[] } | null;
  /** Xem kín 3 lá trên cùng (CHỈ gửi cho đúng viewerId) */
  futurePeek: { playerId: string; cards: MeoQuayCard[] } | null;
  winnerId: string | null;
  lastActionNote: string;
  publicLogs: Array<{ id: string; text: string }>;
}

const ACTION_WINDOW_MS = 4500;

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeCard(kind: MeoQuayCardKind, seq: number): MeoQuayCard {
  return { id: `mq-${kind}-${seq}`, kind, name: MEO_QUAY_CARD_META[kind].name };
}

function nameOf(room: RoomInternal, pid: string): string {
  return room.players.find((p) => p.id === pid)?.name ?? 'Bạn chơi';
}

function pushLog(d: MeoQuayData, text: string): void {
  d.publicLogs.unshift({
    id: `mqlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  });
  if (d.publicLogs.length > 20) d.publicLogs.length = 20;
}

function nextAlivePlayer(d: MeoQuayData, fromId: string): string {
  const order = d.seatedIds;
  const idx = order.indexOf(fromId);
  const len = order.length;
  for (let step = 1; step <= len; step += 1) {
    const cand = order[(idx + step * d.direction + len * 2) % len];
    if (d.aliveIds.includes(cand)) return cand;
  }
  return d.aliveIds[0] ?? fromId;
}

function isValidCatCombo(chosen: MeoQuayCard[]): boolean {
  if (chosen.length !== 2 && chosen.length !== 3) return false;
  if (!chosen.every((c) => Boolean(MEO_QUAY_CARD_META[c.kind].isCat))) return false;
  const nonWild = chosen.filter((c) => c.kind !== 'cat_wild').map((c) => c.kind);
  return new Set(nonWild).size <= 1;
}

function checkWinner(room: RoomInternal, game: GenericGameInternalState, d: MeoQuayData): boolean {
  if (d.aliveIds.length <= 1) {
    d.winnerId = d.aliveIds[0] ?? null;
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.pendingAction = null;
    d.pendingDefuse = null;
    d.pendingFavor = null;
    d.pendingAlterFuture = null;
    const wName = d.winnerId ? nameOf(room, d.winnerId) : 'Không ai';
    const note = `${wName} là người sống sót cuối cùng — Thắng ván BÙM! Mèo Quậy!`;
    d.lastActionNote = note;
    pushLog(d, note);
    return true;
  }
  return false;
}

function endOneTurn(room: RoomInternal, game: GenericGameInternalState, d: MeoQuayData): void {
  d.futurePeek = null;
  if (d.turnsRemaining > 1) {
    d.turnsRemaining -= 1;
    game.phase = 'PLAYING';
    game.endsAt = null;
    const note = `${nameOf(room, d.activePlayerId)} còn ${d.turnsRemaining} lượt nữa!`;
    d.lastActionNote = note;
    return;
  }
  d.activePlayerId = nextAlivePlayer(d, d.activePlayerId);
  d.turnsRemaining = 1;
  game.phase = 'PLAYING';
  game.endsAt = null;
  d.lastActionNote = `Tới lượt ${nameOf(room, d.activePlayerId)}! Đánh bài hoặc rút 1 lá để kết thúc lượt.`;
}

function drawFromDeck(
  room: RoomInternal,
  game: GenericGameInternalState,
  d: MeoQuayData,
  actorId: string,
  fromBottom: boolean
): void {
  const actorName = nameOf(room, actorId);
  const drawn = fromBottom ? d.deck.shift() : d.deck.pop();
  if (!drawn) {
    endOneTurn(room, game, d);
    return;
  }

  if (drawn.kind === 'boom') {
    const hand = d.hands[actorId] ?? [];
    const defuseIdx = hand.findIndex((c) => c.kind === 'defuse');
    if (defuseIdx !== -1) {
      const [defuseCard] = hand.splice(defuseIdx, 1);
      d.discardPile.push(defuseCard);
      d.pendingDefuse = { playerId: actorId, boomCard: drawn };
      d.futurePeek = null;
      game.phase = 'DEFUSE_INSERT';
      const note = `${actorName} rút ${fromBottom ? 'đáy bàn ' : ''}trúng MÈO QUẬY BÙM nhưng đã kịp dùng Cá Nướng Gỡ Bom! Đang giấu lại bom…`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    // Không có Cá Nướng -> NỔ BÙM! Loại khỏi ván!
    d.discardPile.push(drawn, ...hand);
    d.hands[actorId] = [];
    d.aliveIds = d.aliveIds.filter((id) => id !== actorId);
    if (!d.eliminatedIds.includes(actorId)) d.eliminatedIds.push(actorId);
    d.futurePeek = null;
    const boomNote = `BÙM!! ${actorName} rút ${fromBottom ? 'đáy bàn ' : ''}trúng Mèo Quậy mà hết Cá Nướng — bay khỏi bàn!`;
    d.lastActionNote = boomNote;
    pushLog(d, boomNote);

    if (checkWinner(room, game, d)) return;
    d.activePlayerId = nextAlivePlayer(d, actorId);
    d.turnsRemaining = 1;
    game.phase = 'PLAYING';
    return;
  }

  // Rút lá an toàn -> thêm vào tay & kết thúc 1 lượt
  d.hands[actorId].push(drawn);
  pushLog(d, `${actorName} rút 1 lá ${fromBottom ? 'từ đáy bàn ' : ''}an toàn.`);
  endOneTurn(room, game, d);
}

export function initMeoQuayGame(room: RoomInternal, roundNumber = 1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 2 ? connected : room.players).slice(0, 6);
  const seatedIds = seated.map((p) => p.id);
  const n = seatedIds.length;

  let seq = 1;
  const baseDeck: MeoQuayCard[] = [];
  const counts: Array<[MeoQuayCardKind, number]> = [
    ['skip', 3],
    ['attack', 3],
    ['targeted_attack', 3],
    ['reverse', 4],
    ['draw_bottom', 4],
    ['see_future', 4],
    ['alter_future', 4],
    ['shuffle', 3],
    ['favor', 3],
    ['swap_hand', 2],
    ['nope', 5],
    ['cat_coffee', 4],
    ['cat_bread', 4],
    ['cat_sleep', 4],
    ['cat_tea', 4],
    ['cat_wild', 4],
  ];
  for (const [kind, cnt] of counts) {
    for (let i = 0; i < cnt; i += 1) {
      baseDeck.push(makeCard(kind, seq++));
    }
  }
  const shuffledBase = shuffle(baseDeck);

  // Mỗi người nhận 1 Cá Nướng Gỡ Bom + 5 lá ngẫu nhiên = 6 lá
  const hands: Record<string, MeoQuayCard[]> = {};
  for (const pid of seatedIds) {
    const hand: MeoQuayCard[] = [makeCard('defuse', seq++)];
    for (let i = 0; i < 5; i += 1) {
      const c = shuffledBase.pop();
      if (c) hand.push(c);
    }
    hands[pid] = hand;
  }

  // Trộn thêm (N - 1) lá Mèo Quậy BÙM! và 1-2 lá Cá Nướng Gỡ Bom dư vào chồng rút
  const extraDefuse = n <= 3 ? 1 : 2;
  for (let i = 0; i < extraDefuse; i += 1) {
    shuffledBase.push(makeCard('defuse', seq++));
  }
  for (let i = 0; i < Math.max(1, n - 1); i += 1) {
    shuffledBase.push(makeCard('boom', seq++));
  }
  const finalDeck = shuffle(shuffledBase);
  const starterId = seatedIds[crypto.randomInt(0, seatedIds.length)];
  const initNote = `Ván ${roundNumber} bắt đầu! Có ${Math.max(1, n - 1)} lá Mèo Quậy BÙM trong chồng rút — tới lượt ${nameOf(room, starterId)}!`;

  const data: MeoQuayData = {
    roundNumber,
    seatedIds,
    aliveIds: [...seatedIds],
    eliminatedIds: [],
    direction: 1,
    activePlayerId: starterId,
    turnsRemaining: 1,
    deck: finalDeck,
    discardPile: [],
    hands,
    pendingAction: null,
    pendingDefuse: null,
    pendingFavor: null,
    pendingAlterFuture: null,
    futurePeek: null,
    winnerId: null,
    lastActionNote: initNote,
    publicLogs: [{ id: `init-${roundNumber}`, text: initNote }],
  };

  return {
    gameId: 'meo-quay',
    phase: 'PLAYING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function resolvePendingAction(room: RoomInternal, game: GenericGameInternalState, d: MeoQuayData): void {
  const pa = d.pendingAction;
  if (!pa) return;
  d.pendingAction = null;
  game.endsAt = null;

  const actorName = nameOf(room, pa.actorId);
  // Số lần Chặn lẻ -> lá hành động bị VÔ HIỆU HÓA!
  if (pa.nopeCount % 2 === 1) {
    game.phase = 'PLAYING';
    const note = `Bị Chặn Đứng! Lá ${pa.cardNames} của ${actorName} đã bị vô hiệu hóa — vẫn là lượt của ${actorName}!`;
    d.lastActionNote = note;
    pushLog(d, note);
    return;
  }

  switch (pa.actionKind) {
    case 'skip': {
      const note = `${actorName} dùng Chuồn Êm — bỏ qua rút bài!`;
      pushLog(d, note);
      endOneTurn(room, game, d);
      return;
    }

    case 'reverse': {
      d.direction = d.direction === 1 ? -1 : 1;
      const dirLabel = d.direction === 1 ? 'thuận chiều' : 'ngược chiều';
      const note = `${actorName} tung Đổi Chiều Quán (${dirLabel}) và bỏ qua rút bài!`;
      pushLog(d, note);
      endOneTurn(room, game, d);
      return;
    }

    case 'draw_bottom': {
      drawFromDeck(room, game, d, pa.actorId, true);
      return;
    }

    case 'attack': {
      const nextId = nextAlivePlayer(d, pa.actorId);
      const added = d.turnsRemaining > 1 ? d.turnsRemaining + 2 : 2;
      d.activePlayerId = nextId;
      d.turnsRemaining = added;
      d.futurePeek = null;
      game.phase = 'PLAYING';
      const note = `${actorName} Đẩy Kèo! ${nameOf(room, nextId)} phải đi ${added} lượt liên tiếp!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'targeted_attack': {
      const targetId =
        pa.targetId && d.aliveIds.includes(pa.targetId) && pa.targetId !== pa.actorId
          ? pa.targetId
          : nextAlivePlayer(d, pa.actorId);
      const added = d.turnsRemaining > 1 ? d.turnsRemaining + 2 : 2;
      d.activePlayerId = targetId;
      d.turnsRemaining = added;
      d.futurePeek = null;
      game.phase = 'PLAYING';
      const note = `${actorName} tung Chỉ Điểm ×2! ${nameOf(room, targetId)} bị gọi tên đi ${added} lượt liên tiếp!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'see_future': {
      // Đỉnh chồng rút là cuối mảng deck -> lấy 3 lá trên cùng theo thứ tự từ trên xuống
      const top3 = d.deck.slice(-3).reverse();
      d.futurePeek = { playerId: pa.actorId, cards: top3 };
      game.phase = 'PLAYING';
      const note = `${actorName} vừa Liếc Kín ${top3.length} lá trên cùng của chồng rút!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'alter_future': {
      const top3 = d.deck.slice(-3).reverse();
      if (top3.length <= 1) {
        d.futurePeek = { playerId: pa.actorId, cards: top3 };
        game.phase = 'PLAYING';
        const note = `${actorName} xem lá cuối cùng trong chồng rút!`;
        d.lastActionNote = note;
        pushLog(d, note);
        return;
      }
      d.pendingAlterFuture = { playerId: pa.actorId, cards: top3 };
      d.futurePeek = null;
      game.phase = 'ALTER_FUTURE';
      const note = `${actorName} đang bí mật Tráo ${top3.length} Lá Đỉnh của chồng rút…`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'shuffle': {
      d.deck = shuffle(d.deck);
      d.futurePeek = null;
      game.phase = 'PLAYING';
      const note = `${actorName} vừa Xáo Tung Bàn toàn bộ chồng rút!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'favor': {
      const targetId = pa.targetId;
      const targetHand = targetId ? d.hands[targetId] ?? [] : [];
      if (!targetId || !d.aliveIds.includes(targetId) || targetHand.length === 0) {
        game.phase = 'PLAYING';
        const note = `${actorName} Xin Nhẹ 1 Lá nhưng đối phương không còn lá nào.`;
        d.lastActionNote = note;
        pushLog(d, note);
        return;
      }
      d.pendingFavor = { requesterId: pa.actorId, targetId };
      game.phase = 'FAVOR_PICK';
      const note = `${actorName} dùng Xin Nhẹ 1 Lá — chờ ${nameOf(room, targetId)} chọn 1 lá đưa cho!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'swap_hand': {
      const targetId = pa.targetId;
      if (!targetId || !d.aliveIds.includes(targetId) || targetId === pa.actorId) {
        game.phase = 'PLAYING';
        const note = `${actorName} dùng Tráo Nguyên Tay nhưng mục tiêu đã rời bàn.`;
        d.lastActionNote = note;
        pushLog(d, note);
        return;
      }
      const actorHand = d.hands[pa.actorId] ?? [];
      const targetHand = d.hands[targetId] ?? [];
      d.hands[pa.actorId] = targetHand;
      d.hands[targetId] = actorHand;
      d.futurePeek = null;
      game.phase = 'PLAYING';
      const note = `${actorName} tung Tráo Nguyên Tay — đổi sạch bài trên tay với ${nameOf(room, targetId)}!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'combo_pair': {
      const targetId = pa.targetId;
      const targetHand = targetId ? d.hands[targetId] ?? [] : [];
      if (!targetId || !d.aliveIds.includes(targetId) || targetHand.length === 0) {
        game.phase = 'PLAYING';
        const note = `${actorName} đánh bộ đôi Mèo nhưng đối phương không còn bài để rút.`;
        d.lastActionNote = note;
        pushLog(d, note);
        return;
      }
      const randIdx = crypto.randomInt(0, targetHand.length);
      const [stolen] = targetHand.splice(randIdx, 1);
      d.hands[pa.actorId].push(stolen);
      game.phase = 'PLAYING';
      const note = `${actorName} tung bộ đôi Mèo và rút gọn 1 lá kín từ tay ${nameOf(room, targetId)}!`;
      d.lastActionNote = note;
      pushLog(d, note);
      return;
    }

    case 'combo_triple': {
      const targetId = pa.targetId;
      const demandKind = pa.demandKind;
      const targetHand = targetId ? d.hands[targetId] ?? [] : [];
      if (!targetId || !d.aliveIds.includes(targetId) || !demandKind) {
        game.phase = 'PLAYING';
        const note = `${actorName} đánh bộ 3 Mèo nhưng mục tiêu không còn trên bàn.`;
        d.lastActionNote = note;
        pushLog(d, note);
        return;
      }
      const demandName = MEO_QUAY_CARD_META[demandKind].name;
      const matchIdx = targetHand.findIndex((c) => c.kind === demandKind);
      game.phase = 'PLAYING';
      if (matchIdx !== -1) {
        const [taken] = targetHand.splice(matchIdx, 1);
        d.hands[pa.actorId].push(taken);
        const note = `${actorName} tung BỘ 3 MÈO đòi đúng lá ${demandName} của ${nameOf(room, targetId)} — TRÚNG PHÓC!`;
        d.lastActionNote = note;
        pushLog(d, note);
      } else {
        const note = `${actorName} tung BỘ 3 MÈO đòi ${demandName} của ${nameOf(room, targetId)} nhưng đối phương không có!`;
        d.lastActionNote = note;
        pushLog(d, note);
      }
      return;
    }
  }
}

export function handleMeoQuayAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as MeoQuayData;
  const now = Date.now();

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới chia ván mới được.' };
    }
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (room.players.filter((p) => p.connected).length < 2) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 2 người để chơi BÙM! Mèo Quậy.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initMeoQuayGame(room, d.roundNumber + 1);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.pausedRemainingMs = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  if (!d.aliveIds.includes(player.id)) {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang theo dõi ván này (hoặc đã bị loại).' };
  }

  // 1. Cửa sổ phản ứng Chặn Đứng! (ACTION_WINDOW)
  if (type === 'play_nope') {
    if (game.phase !== 'ACTION_WINDOW' || !d.pendingAction) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không có hành động nào đang chờ để Chặn Đứng.' };
    }
    // Kiểm tra hạn phản ứng endsAt ngay lập tức trước khi trừ lá hoặc đổi kết quả
    if (game.endsAt !== null && now >= game.endsAt) {
      resolvePendingAction(room, game, d);
      return { ok: false, code: 'PHASE_CHANGED', message: 'Đã hết thời gian phản ứng Chặn Đứng!' };
    }
    if (d.pendingAction.nopeCount === 0 && d.pendingAction.actorId === player.id) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không thể tự Chặn Đứng lá mình vừa đánh!' };
    }
    if (d.pendingAction.lastNopeBy === player.id) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bạn vừa tung Chặn Đứng rồi.' };
    }
    const hand = d.hands[player.id] ?? [];
    const nopeIdx = hand.findIndex((c) => c.kind === 'nope');
    if (nopeIdx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không có lá Chặn Đứng! trên tay.' };
    }
    const [nopeCard] = hand.splice(nopeIdx, 1);
    d.discardPile.push(nopeCard);
    d.pendingAction.nopeCount += 1;
    d.pendingAction.lastNopeBy = player.id;
    d.pendingAction.passedIds = [player.id];
    game.endsAt = now + ACTION_WINDOW_MS;
    const isCancel = d.pendingAction.nopeCount % 2 === 1;
    const note = isCancel
      ? `${player.name} tung CHẶN ĐỨNG! Hủy bỏ ${d.pendingAction.cardNames}!`
      : `${player.name} tung CHẶN CHỒNG CHẶN! ${d.pendingAction.cardNames} lại có hiệu lực!`;
    d.lastActionNote = note;
    pushLog(d, note);
    return { ok: true, data: { room } };
  }

  if (type === 'pass_nope') {
    if (game.phase !== 'ACTION_WINDOW' || !d.pendingAction) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở cửa sổ Chặn Đứng.' };
    }
    if (!d.pendingAction.passedIds.includes(player.id)) {
      d.pendingAction.passedIds.push(player.id);
    }
    const connectedAlive = d.aliveIds.filter((id) =>
      room.players.some((p) => p.id === id && p.connected)
    );
    if (connectedAlive.every((id) => d.pendingAction!.passedIds.includes(id))) {
      resolvePendingAction(room, game, d);
    }
    return { ok: true, data: { room } };
  }

  // 2. Chọn 1 lá đưa cho người Xin Nhẹ 1 Lá (FAVOR_PICK)
  if (type === 'give_favor_card') {
    if (game.phase !== 'FAVOR_PICK' || !d.pendingFavor || d.pendingFavor.targetId !== player.id) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đưa bài.' };
    }
    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const idx = hand.findIndex((c) => c.id === cardId);
    if (idx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Lá bài không có trên tay bạn.' };
    }
    const [given] = hand.splice(idx, 1);
    const reqId = d.pendingFavor.requesterId;
    d.hands[reqId].push(given);
    d.pendingFavor = null;
    game.phase = 'PLAYING';
    const note = `${player.name} đã đưa kín 1 lá bài cho ${nameOf(room, reqId)}!`;
    d.lastActionNote = note;
    pushLog(d, note);
    return { ok: true, data: { room } };
  }

  // 3. Chốt thứ tự 3 lá đỉnh (ALTER_FUTURE)
  if (type === 'confirm_alter_future') {
    if (
      game.phase !== 'ALTER_FUTURE' ||
      !d.pendingAlterFuture ||
      d.pendingAlterFuture.playerId !== player.id
    ) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không đang tráo 3 lá đỉnh.' };
    }
    const expected = d.pendingAlterFuture.cards;
    const rawOrder = Array.isArray(payload?.orderedIds) ? payload!.orderedIds : [];
    const orderedIds = rawOrder.filter((x): x is string => typeof x === 'string');
    const uniqueIds = new Set(orderedIds);
    if (
      orderedIds.length !== expected.length ||
      uniqueIds.size !== expected.length ||
      !expected.every((c) => uniqueIds.has(c.id))
    ) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Thứ tự 3 lá bài không hợp lệ.' };
    }
    const cardById = new Map(expected.map((c) => [c.id, c]));
    // orderedIds[0] là lá TRÊN CÙNG -> đảo ngược khi push vào cuối mảng d.deck
    const reorderedTopFirst = orderedIds.map((id) => cardById.get(id)!);
    d.deck.splice(-expected.length, expected.length);
    d.deck.push(...[...reorderedTopFirst].reverse());
    d.pendingAlterFuture = null;
    d.futurePeek = { playerId: player.id, cards: reorderedTopFirst };
    game.phase = 'PLAYING';
    const note = `${player.name} đã âm thầm sắp xếp lại ${expected.length} lá trên cùng chồng rút!`;
    d.lastActionNote = note;
    pushLog(d, note);
    return { ok: true, data: { room } };
  }

  // 4. Nhét kín Mèo Quậy trở lại chồng rút sau khi gỡ bằng Cá Nướng (DEFUSE_INSERT)
  if (type === 'insert_boom') {
    if (game.phase !== 'DEFUSE_INSERT' || !d.pendingDefuse || d.pendingDefuse.playerId !== player.id) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không đang gỡ bom Mèo Quậy.' };
    }
    const pos = typeof payload?.position === 'string' ? payload.position : 'random';
    const deckLen = d.deck.length;
    // Cuối mảng deck là ĐỈNH chồng rút (pop() rút từ cuối)
    let insertIdx = deckLen;
    if (pos === 'top') {
      insertIdx = deckLen;
    } else if (pos === 'second') {
      insertIdx = Math.max(0, deckLen - 1);
    } else if (pos === 'third') {
      insertIdx = Math.max(0, deckLen - 2);
    } else if (pos === 'middle') {
      insertIdx = Math.floor(deckLen / 2);
    } else if (pos === 'bottom') {
      insertIdx = 0;
    } else {
      insertIdx = crypto.randomInt(0, deckLen + 1);
    }
    d.deck.splice(insertIdx, 0, d.pendingDefuse.boomCard);
    d.pendingDefuse = null;
    const note = `${player.name} đã gỡ bom bằng Cá Nướng và giấu kín Mèo Quậy lại vào chồng rút!`;
    pushLog(d, note);
    endOneTurn(room, game, d);
    return { ok: true, data: { room } };
  }

  // Từ đây trở xuống chỉ dành cho người đang giữ lượt ở pha PLAYING
  if (game.phase !== 'PLAYING') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Đang xử lý pha khác, chờ chút nhé.' };
  }
  if (d.activePlayerId !== player.id) {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
  }

  // 5. Đánh 1 lá hành động hoặc Bộ 2 / Bộ 3 lá Mèo
  if (type === 'play_cards') {
    const rawIds = Array.isArray(payload?.cardIds) ? payload!.cardIds : [];
    const cardIds = [...new Set(rawIds.filter((x): x is string => typeof x === 'string'))];
    const hand = d.hands[player.id] ?? [];
    if (cardIds.length < 1 || cardIds.length > 3) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Hãy chọn 1 lá hành động, 2 lá Mèo (rút kín) hoặc 3 lá Mèo (đòi đúng tên bài).',
      };
    }
    const chosen = cardIds
      .map((id) => hand.find((c) => c.id === id))
      .filter((c): c is MeoQuayCard => Boolean(c));
    if (chosen.length !== cardIds.length) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Có lá bài không nằm trên tay bạn.' };
    }

    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : null;
    const rawDemand = typeof payload?.demandKind === 'string' ? (payload.demandKind as MeoQuayCardKind) : null;
    let actionKind: PendingActionKind;
    let cardNames = chosen[0].name;
    let demandKind: MeoQuayCardKind | null = null;

    if (chosen.length === 2 || chosen.length === 3) {
      if (!isValidCatCombo(chosen)) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: 'Combo Mèo phải cùng loại (hoặc ghép với Mèo Biến Hình)!',
        };
      }
      if (!targetId || targetId === player.id || !d.aliveIds.includes(targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người chơi khác để nhắm tới!' };
      }
      const primaryCat = chosen.find((c) => c.kind !== 'cat_wild') ?? chosen[0];
      if (chosen.length === 2) {
        actionKind = 'combo_pair';
        cardNames = `Bộ đôi ${primaryCat.name}`;
      } else {
        if (!rawDemand || !DEMANDABLE_KINDS.has(rawDemand)) {
          return {
            ok: false,
            code: 'INVALID_INPUT',
            message: 'Đánh Bộ 3 Mèo phải chọn loại bài muốn đòi từ đối thủ!',
          };
        }
        actionKind = 'combo_triple';
        demandKind = rawDemand;
        cardNames = `Bộ 3 ${primaryCat.name} (đòi ${MEO_QUAY_CARD_META[rawDemand].name})`;
      }
    } else {
      const k = chosen[0].kind;
      if (!PLAYABLE_SINGLE_KINDS.has(k)) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: MEO_QUAY_CARD_META[k].isCat
            ? 'Lá Mèo cần đánh theo bộ 2 lá (rút kín) hoặc 3 lá (đòi đúng tên bài)!'
            : 'Lá này chỉ kích hoạt tự động hoặc dùng trong cửa sổ Chặn Đứng!',
        };
      }
      if (k === 'favor' || k === 'targeted_attack' || k === 'swap_hand') {
        if (!targetId || targetId === player.id || !d.aliveIds.includes(targetId)) {
          return { ok: false, code: 'INVALID_INPUT', message: `Hãy chọn 1 người chơi khác cho lá ${chosen[0].name}!` };
        }
      }
      actionKind = k as PendingActionKind;
    }

    // Bỏ lá khỏi tay -> đưa lên chồng bỏ
    const idSet = new Set(cardIds);
    d.hands[player.id] = hand.filter((c) => !idSet.has(c.id));
    d.discardPile.push(...chosen);

    // Giữ cửa sổ 4.5s (hoặc mọi người bấm Cho qua) để KHÔNG LỘ ai đang cầm lá Chặn Đứng!
    d.pendingAction = {
      actorId: player.id,
      actionKind,
      cardNames,
      targetId,
      demandKind,
      nopeCount: 0,
      lastNopeBy: null,
      passedIds: [player.id],
    };
    game.phase = 'ACTION_WINDOW';
    game.endsAt = now + ACTION_WINDOW_MS;
    d.lastActionNote = `${player.name} đánh ${cardNames}${targetId ? ` lên ${nameOf(room, targetId)}` : ''}! Ai muốn Chặn Đứng không?`;
    return { ok: true, data: { room } };
  }

  // 6. Rút 1 lá đỉnh để kết thúc lượt
  if (type === 'draw_card') {
    drawFromDeck(room, game, d, player.id, false);
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong BÙM! Mèo Quậy.' };
}

export function tickMeoQuayTimer(room: RoomInternal, now = Date.now()): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'meo-quay' || game.paused || game.endsAt === null) {
    return null;
  }
  if (game.phase !== 'ACTION_WINDOW' || now < game.endsAt) return null;
  const d = game.data as unknown as MeoQuayData;
  resolvePendingAction(room, game, d);
  return null;
}

export function handleMeoQuayPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'meo-quay' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as MeoQuayData;
  if (!d.aliveIds.includes(leftPlayerId)) return false;

  const wasActive = d.activePlayerId === leftPlayerId;
  const nextId = nextAlivePlayer(d, leftPlayerId);

  d.aliveIds = d.aliveIds.filter((id) => id !== leftPlayerId);
  if (!d.eliminatedIds.includes(leftPlayerId)) d.eliminatedIds.push(leftPlayerId);
  d.hands[leftPlayerId] = [];

  if (d.pendingDefuse?.playerId === leftPlayerId) {
    d.deck.splice(crypto.randomInt(0, d.deck.length + 1), 0, d.pendingDefuse.boomCard);
    d.pendingDefuse = null;
    game.phase = 'PLAYING';
  }
  if (d.pendingFavor && (d.pendingFavor.targetId === leftPlayerId || d.pendingFavor.requesterId === leftPlayerId)) {
    d.pendingFavor = null;
    game.phase = 'PLAYING';
  }
  if (d.pendingAlterFuture?.playerId === leftPlayerId) {
    d.pendingAlterFuture = null;
    game.phase = 'PLAYING';
  }
  if (d.pendingAction && d.pendingAction.actorId === leftPlayerId) {
    d.pendingAction = null;
    game.endsAt = null;
    game.phase = 'PLAYING';
  }

  if (checkWinner(room, game, d)) return false;

  if (wasActive) {
    d.activePlayerId = d.aliveIds.includes(nextId) ? nextId : d.aliveIds[0];
    d.turnsRemaining = 1;
    d.lastActionNote = 'Người giữ lượt vừa rời bàn — chuyển lượt cho người kế tiếp.';
  }
  return false;
}

export function skipMeoQuayStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'meo-quay' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as MeoQuayData;

  if (game.phase === 'ACTION_WINDOW') {
    resolvePendingAction(room, game, d);
    return;
  }
  if (game.phase === 'DEFUSE_INSERT' && d.pendingDefuse) {
    d.deck.splice(crypto.randomInt(0, d.deck.length + 1), 0, d.pendingDefuse.boomCard);
    d.pendingDefuse = null;
    endOneTurn(room, game, d);
    return;
  }
  if (game.phase === 'FAVOR_PICK' && d.pendingFavor) {
    const hand = d.hands[d.pendingFavor.targetId] ?? [];
    if (hand.length > 0) {
      const [c] = hand.splice(0, 1);
      d.hands[d.pendingFavor.requesterId].push(c);
    }
    d.pendingFavor = null;
    game.phase = 'PLAYING';
    return;
  }
  if (game.phase === 'ALTER_FUTURE' && d.pendingAlterFuture) {
    d.pendingAlterFuture = null;
    game.phase = 'PLAYING';
    return;
  }
  if (game.phase === 'PLAYING') {
    const curPlayer = room.players.find((p) => p.id === d.activePlayerId);
    if (curPlayer) {
      handleMeoQuayAction(room, game, curPlayer, 'draw_card');
    }
  }
}

export function buildMeoQuayView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as MeoQuayData;
  const isSeated = d.seatedIds.includes(viewerId);
  const isAlive = d.aliveIds.includes(viewerId);
  const cardCounts: Record<string, number> = {};
  for (const pid of d.seatedIds) {
    cardCounts[pid] = (d.hands[pid] ?? []).length;
  }
  const boomsLeft = d.deck.filter((c) => c.kind === 'boom').length;
  const myHand = isAlive ? d.hands[viewerId] ?? [] : [];
  const hasNope = isAlive && myHand.some((c) => c.kind === 'nope');

  return {
    public: {
      gameId: 'meo-quay',
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      roundNumber: d.roundNumber,
      seatedIds: d.seatedIds,
      aliveIds: d.aliveIds,
      eliminatedIds: d.eliminatedIds,
      direction: d.direction,
      activePlayerId: d.activePlayerId,
      turnsRemaining: d.turnsRemaining,
      deckCount: d.deck.length,
      boomsLeft,
      topDiscard: d.discardPile[d.discardPile.length - 1] ?? null,
      cardCounts,
      pendingAction: d.pendingAction
        ? {
            actorId: d.pendingAction.actorId,
            cardNames: d.pendingAction.cardNames,
            targetId: d.pendingAction.targetId,
            nopeCount: d.pendingAction.nopeCount,
            lastNopeBy: d.pendingAction.lastNopeBy,
            passedCount: d.pendingAction.passedIds.length,
          }
        : null,
      pendingDefusePlayerId: d.pendingDefuse?.playerId ?? null,
      pendingFavor: d.pendingFavor,
      pendingAlterFuturePlayerId: d.pendingAlterFuture?.playerId ?? null,
      winnerId: d.winnerId,
      lastActionNote: d.lastActionNote,
      publicLogs: d.publicLogs.slice(0, 10),
    },
    private: {
      isSeated,
      isAlive,
      waitingNextRound: !isSeated && room.players.some((p) => p.id === viewerId),
      myHand,
      isMyTurn: isAlive && game.phase === 'PLAYING' && d.activePlayerId === viewerId,
      canNope:
        game.phase === 'ACTION_WINDOW' &&
        isAlive &&
        hasNope &&
        d.pendingAction?.lastNopeBy !== viewerId &&
        !(d.pendingAction?.nopeCount === 0 && d.pendingAction?.actorId === viewerId),
      hasPassedNope:
        game.phase === 'ACTION_WINDOW' &&
        Boolean(d.pendingAction?.passedIds.includes(viewerId)),
      isMyDefuse: game.phase === 'DEFUSE_INSERT' && d.pendingDefuse?.playerId === viewerId,
      isMyFavorGive: game.phase === 'FAVOR_PICK' && d.pendingFavor?.targetId === viewerId,
      isMyAlterFuture: game.phase === 'ALTER_FUTURE' && d.pendingAlterFuture?.playerId === viewerId,
      alterFutureCards:
        game.phase === 'ALTER_FUTURE' && d.pendingAlterFuture?.playerId === viewerId
          ? d.pendingAlterFuture.cards
          : null,
      // CHỈ người vừa đánh Liếc Kín 3 Lá (hoặc vừa Tráo 3 Lá Đỉnh) mới thấy được 3 lá trên cùng!
      futurePeek: d.futurePeek?.playerId === viewerId ? d.futurePeek.cards : null,
    },
  };
}
