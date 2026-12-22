import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type DoiSacColor = 'pine' | 'coral' | 'mustard' | 'sky';
export type DoiSacKind =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | 'skip'
  | 'reverse'
  | 'draw2'
  | 'wild'
  | 'wild4';

export interface DoiSacCard {
  id: string;
  color: DoiSacColor | 'wild';
  kind: DoiSacKind;
}

const COLORS: DoiSacColor[] = ['pine', 'coral', 'mustard', 'sky'];
const COLOR_LABELS: Record<DoiSacColor, string> = {
  pine: 'Xanh Thông',
  coral: 'Cam San Hô',
  mustard: 'Vàng Mù Tạt',
  sky: 'Lam Mây',
};

const VALID_COLORS = new Set<string>(COLORS);

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createDoiSacDeck(): DoiSacCard[] {
  const deck: DoiSacCard[] = [];
  let seq = 1;
  for (const color of COLORS) {
    deck.push({ id: `ds_${seq++}`, color, kind: '0' });
    const doubled: DoiSacKind[] = [
      '1', '2', '3', '4', '5', '6', '7', '8', '9',
      'skip', 'reverse', 'draw2',
    ];
    for (const kind of doubled) {
      deck.push({ id: `ds_${seq++}`, color, kind });
      deck.push({ id: `ds_${seq++}`, color, kind });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: `ds_${seq++}`, color: 'wild', kind: 'wild' });
    deck.push({ id: `ds_${seq++}`, color: 'wild', kind: 'wild4' });
  }
  return shuffle(deck);
}

export function canPlayDoiSacCard(
  card: DoiSacCard,
  topCard: DoiSacCard,
  activeColor: DoiSacColor
): boolean {
  if (card.color === 'wild') return true;
  if (card.color === activeColor) return true;
  if (card.kind === topCard.kind) return true;
  return false;
}

function drawFromPile(d: Record<string, any>, count: number): DoiSacCard[] {
  const drawn: DoiSacCard[] = [];
  for (let i = 0; i < count; i++) {
    if ((d.drawPile as DoiSacCard[]).length === 0) {
      const discard = d.discardPile as DoiSacCard[];
      if (discard.length <= 1) break;
      const top = discard[discard.length - 1];
      const recycled = shuffle(discard.slice(0, -1));
      d.drawPile = recycled;
      d.discardPile = [top];
    }
    const card = (d.drawPile as DoiSacCard[]).pop();
    if (card) drawn.push(card);
  }
  return drawn;
}

function nextSeatedPlayer(
  seatedIds: string[],
  currentId: string,
  direction: 1 | -1,
  steps = 1
): string {
  const len = seatedIds.length;
  if (len === 0) return currentId;
  const idx = seatedIds.indexOf(currentId);
  const base = idx >= 0 ? idx : 0;
  const nextIdx = (((base + direction * steps) % len) + len) % len;
  return seatedIds[nextIdx];
}

export function initDoiSacGame(room: RoomInternal, roundNumber = 1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = connected.slice(0, 8);
  const seatedIds = seated.map((p) => p.id);

  room.players.forEach((p) => {
    p.participating = seatedIds.includes(p.id);
  });

  const deck = createDoiSacDeck();
  const hands: Record<string, DoiSacCard[]> = {};
  for (const pid of seatedIds) {
    hands[pid] = [];
  }
  for (let c = 0; c < 7; c++) {
    for (const pid of seatedIds) {
      const card = deck.pop();
      if (card) hands[pid].push(card);
    }
  }

  // Lật 1 lá số (0-9) để mở bàn công bằng
  let starterIdx = deck.findIndex(
    (c) => c.color !== 'wild' && c.kind >= '0' && c.kind <= '9'
  );
  if (starterIdx === -1) starterIdx = deck.length - 1;
  const [starterCard] = deck.splice(starterIdx, 1);
  const activeColor: DoiSacColor =
    starterCard.color === 'wild' ? 'pine' : starterCard.color;

  const firstPlayer = seated[0];

  return {
    gameId: 'doi-sac',
    phase: 'PLAYING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: {
      roundNumber,
      seatedIds,
      hands,
      drawPile: deck,
      discardPile: [starterCard],
      activeColor,
      direction: 1 as 1 | -1,
      activePlayerId: seatedIds[0],
      unoCalledIds: [] as string[],
      unoVulnerableId: null as string | null,
      winnerId: null as string | null,
      lastDirectionFlipAt: 0,
      lastActionNote: `Mở bàn với lá ${COLOR_LABELS[activeColor]} ${starterCard.kind}. Tới lượt ${firstPlayer?.name ?? ''}!`,
    },
  };
}

export function handleDoiSacAction(
  room: RoomInternal,
  player: RoomPlayerInternal,
  type: string,
  payload: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const game = room.game;
  if (!game || game.gameId !== 'doi-sac') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Không ở trong ván Đổi Sắc.' };
  }
  const d = game.data as Record<string, any>;
  const seatedIds = d.seatedIds as string[];
  const isSeated = seatedIds.includes(player.id);

  if (type === 'new_round') {
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ bàn mới chia ván mới được.' };
    }
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (room.players.filter((p) => p.connected).length < 2) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 2 người để chơi Đổi Sắc.' };
    }
    room.game = initDoiSacGame(room, (d.roundNumber ?? 1) + 1);
    return { ok: true, data: { room } };
  }

  if (game.phase !== 'PLAYING') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Ván Đổi Sắc đã kết thúc.' };
  }
  if (!isSeated) {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang xem ván này, ván sau nhập cuộc nha!' };
  }

  if (type === 'call_uno') {
    const myHand = (d.hands[player.id] as DoiSacCard[]) ?? [];
    if (myHand.length > 2 || myHand.length === 0) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Chỉ báo “Còn một lá!” khi bạn còn 1 hoặc 2 lá.' };
    }
    if (!d.unoCalledIds.includes(player.id)) {
      d.unoCalledIds.push(player.id);
    }
    if (d.unoVulnerableId === player.id) {
      d.unoVulnerableId = null;
    }
    d.lastActionNote = `${player.name} vừa hô “Còn một lá!”`;
    return { ok: true, data: { room } };
  }

  if (type === 'catch_uno') {
    const targetId = d.unoVulnerableId as string | null;
    if (!targetId || targetId === player.id) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hiện không có ai quên báo “Còn một lá!”.' };
    }
    const penalty = drawFromPile(d, 2);
    (d.hands[targetId] as DoiSacCard[]).push(...penalty);
    d.unoVulnerableId = null;
    d.unoCalledIds = (d.unoCalledIds as string[]).filter((id) => id !== targetId);
    const targetName = room.players.find((p) => p.id === targetId)?.name ?? 'Bạn chơi';
    d.lastActionNote = `${player.name} bắt lỗi thành công! ${targetName} quên báo nên rút phạt +2 lá.`;
    return { ok: true, data: { room } };
  }

  if (d.activePlayerId !== player.id) {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
  }

  if (type === 'draw_card') {
    if (d.drawnCardId) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Bạn đã rút 1 lá lượt này rồi — hãy đánh lá vừa rút hoặc bấm Giữ & Qua lượt.',
      };
    }
    const drawn = drawFromPile(d, 1);
    const myHand = d.hands[player.id] as DoiSacCard[];
    myHand.push(...drawn);
    d.unoCalledIds = (d.unoCalledIds as string[]).filter((id) => id !== player.id);
    d.unoVulnerableId = null;

    const drawnCard = drawn[0];
    const discardPile = d.discardPile as DoiSacCard[];
    const topCard = discardPile[discardPile.length - 1];
    const hasMatchColor = myHand.some((c) => c.id !== drawnCard?.id && c.color === d.activeColor);
    const canPlayDrawn =
      Boolean(drawnCard && topCard) &&
      canPlayDoiSacCard(drawnCard, topCard, d.activeColor) &&
      !(drawnCard.kind === 'wild4' && hasMatchColor);

    if (canPlayDrawn) {
      d.drawnCardId = drawnCard.id;
      d.lastActionNote = `${player.name} rút 1 lá — có thể đánh ngay lá vừa rút hoặc giữ lại!`;
      return { ok: true, data: { room } };
    }

    d.drawnCardId = null;
    d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
    const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
    d.lastActionNote = `${player.name} rút 1 lá. Tới lượt ${nextName}.`;
    return { ok: true, data: { room } };
  }

  if (type === 'keep_drawn') {
    if (!d.drawnCardId) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Bạn chưa rút lá chờ đánh.' };
    }
    d.drawnCardId = null;
    d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
    const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
    d.lastActionNote = `${player.name} giữ lá vừa rút và qua lượt. Tới lượt ${nextName}.`;
    return { ok: true, data: { room } };
  }

  if (type === 'play_card') {
    const cardId = typeof payload.cardId === 'string' ? payload.cardId : '';
    if (d.drawnCardId && cardId !== d.drawnCardId) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Sau khi rút bài, bạn chỉ được đánh lá vừa rút hoặc bấm Giữ & Qua lượt.',
      };
    }
    const myHand = d.hands[player.id] as DoiSacCard[];
    const cardIdx = myHand.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Lá bài này không có trên tay bạn.' };
    }

    const card = myHand[cardIdx];
    const discardPile = d.discardPile as DoiSacCard[];
    const topCard = discardPile[discardPile.length - 1];
    if (!canPlayDoiSacCard(card, topCard, d.activeColor)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Lá này chưa hợp màu hoặc số với lá giữa bàn.' };
    }

    // Luật +4 của Đổi Sắc: chỉ được đánh +4 khi trên tay không còn lá nào cùng màu đang chơi
    if (card.kind === 'wild4') {
      const hasMatchingColor = myHand.some((c) => c.id !== card.id && c.color === d.activeColor);
      if (hasMatchingColor) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: `Bạn vẫn còn lá màu ${COLOR_LABELS[d.activeColor as DoiSacColor]} — chỉ được đánh +4 khi hết màu đang chơi!`,
        };
      }
    }

    let nextColor: DoiSacColor = d.activeColor;
    if (card.color === 'wild') {
      const chosen = typeof payload.chosenColor === 'string' ? payload.chosenColor : '';
      if (!VALID_COLORS.has(chosen)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 trong 4 màu muốn đổi.' };
      }
      nextColor = chosen as DoiSacColor;
    } else {
      nextColor = card.color;
    }

    // Rời tay bài -> đặt lên chồng bỏ
    myHand.splice(cardIdx, 1);
    discardPile.push(card);
    d.activeColor = nextColor;
    d.drawnCardId = null;
    d.unoVulnerableId = null;

    // Kiểm tra thắng ván khi đánh hết lá cuối (nếu lá cuối là +2/+4 vẫn phát đủ lá phạt cho người kế tiếp)
    if (myHand.length === 0) {
      let penaltyText = '';
      if (card.kind === 'draw2' || card.kind === 'wild4') {
        const penaltyCount = card.kind === 'draw2' ? 2 : 4;
        const victimId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
        const victimHand = d.hands[victimId] as DoiSacCard[];
        if (victimHand) victimHand.push(...drawFromPile(d, penaltyCount));
        const victimName = room.players.find((p) => p.id === victimId)?.name ?? '';
        penaltyText = ` (${victimName} vẫn rút phạt +${penaltyCount} lá!)`;
      }
      game.phase = 'GAME_OVER';
      d.winnerId = player.id;
      d.unoCalledIds = [];
      d.lastActionNote = `${player.name} đánh hết bài và thắng ván Đổi Sắc!${penaltyText}`;
      return { ok: true, data: { room } };
    }

    // Kiểm tra trạng thái "Còn 1 lá!"
    if (myHand.length === 1) {
      if (!d.unoCalledIds.includes(player.id)) {
        d.unoVulnerableId = player.id;
      }
    } else {
      d.unoCalledIds = (d.unoCalledIds as string[]).filter((id) => id !== player.id);
    }

    // Xử lý tác dụng từng lá chức năng
    if (card.kind === 'reverse') {
      if (seatedIds.length === 2) {
        // Ngoại lệ 2 người: Đổi chiều hoạt động như Chặn lượt -> người đánh đi tiếp ngay
        d.lastDirectionFlipAt = Date.now();
        d.lastActionNote = `${player.name} đánh Đổi chiều — 2 người nên đi tiếp luôn!`;
      } else {
        d.direction = d.direction === 1 ? -1 : 1;
        d.lastDirectionFlipAt = Date.now();
        d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
        const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
        d.lastActionNote = `${player.name} Đổi chiều vòng đánh! Tới lượt ${nextName}.`;
      }
      return { ok: true, data: { room } };
    }

    if (card.kind === 'skip') {
      const skippedId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
      const skippedName = room.players.find((p) => p.id === skippedId)?.name ?? '';
      d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 2);
      const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
      d.lastActionNote = `${player.name} chặn lượt ${skippedName}! Tới lượt ${nextName}.`;
      return { ok: true, data: { room } };
    }

    if (card.kind === 'draw2' || card.kind === 'wild4') {
      const penaltyCount = card.kind === 'draw2' ? 2 : 4;
      const victimId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
      const victimHand = d.hands[victimId] as DoiSacCard[];
      victimHand.push(...drawFromPile(d, penaltyCount));
      d.unoCalledIds = (d.unoCalledIds as string[]).filter((id) => id !== victimId);
      const victimName = room.players.find((p) => p.id === victimId)?.name ?? '';
      d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 2);
      const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
      const colorNote = card.kind === 'wild4' ? ` đổi sang ${COLOR_LABELS[nextColor]} và` : '';
      d.lastActionNote = `${player.name}${colorNote} phạt ${victimName} rút +${penaltyCount} lá! Tới lượt ${nextName}.`;
      return { ok: true, data: { room } };
    }

    // Lá số thường hoặc lá Đổi màu thường
    d.activePlayerId = nextSeatedPlayer(seatedIds, player.id, d.direction, 1);
    const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
    d.lastActionNote =
      card.kind === 'wild'
        ? `${player.name} đổi màu bàn sang ${COLOR_LABELS[nextColor]}! Tới lượt ${nextName}.`
        : `${player.name} đánh ${COLOR_LABELS[nextColor]} ${card.kind}. Tới lượt ${nextName}.`;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Đổi Sắc.' };
}

export function handleDoiSacPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'doi-sac') return false;
  const d = game.data as Record<string, any>;
  const seatedIds = d.seatedIds as string[];
  const idx = seatedIds.indexOf(playerId);
  if (idx === -1) return false;

  const wasActive = d.activePlayerId === playerId;
  const nextIfActive = wasActive ? nextSeatedPlayer(seatedIds, playerId, d.direction, 1) : null;

  // Trả bài trên tay người rời về chồng rút và xáo lại
  const leftHand = (d.hands[playerId] as DoiSacCard[]) ?? [];
  if (leftHand.length > 0) {
    d.drawPile = shuffle([...(d.drawPile as DoiSacCard[]), ...leftHand]);
  }
  delete d.hands[playerId];
  d.seatedIds = seatedIds.filter((id) => id !== playerId);
  d.unoCalledIds = (d.unoCalledIds as string[]).filter((id) => id !== playerId);
  if (d.unoVulnerableId === playerId) d.unoVulnerableId = null;

  if (d.seatedIds.length < 2) {
    if (game.phase === 'PLAYING' && d.seatedIds.length === 1) {
      game.phase = 'GAME_OVER';
      d.winnerId = d.seatedIds[0];
      d.lastActionNote = 'Người chơi kia đã rời bàn — ván Đổi Sắc kết thúc.';
      return false;
    }
    room.game = null;
    room.status = 'lobby';
    return true;
  }

  if (game.phase === 'PLAYING' && wasActive && nextIfActive) {
    d.drawnCardId = null;
    d.activePlayerId = d.seatedIds.includes(nextIfActive) ? nextIfActive : d.seatedIds[0];
    d.lastActionNote = 'Người giữ lượt vừa rời bàn — chuyển sang người kế tiếp.';
  }
  return false;
}

export function skipDoiSacStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'doi-sac' || game.phase !== 'PLAYING') return;
  const d = game.data as Record<string, any>;
  const curId = d.activePlayerId as string;
  const hand = d.hands[curId] as DoiSacCard[] | undefined;
  if (hand && !d.drawnCardId) {
    hand.push(...drawFromPile(d, 1));
  }
  d.drawnCardId = null;
  d.unoVulnerableId = null;
  d.activePlayerId = nextSeatedPlayer(d.seatedIds, curId, d.direction, 1);
  d.lastActionNote = 'Chủ bàn đã bỏ qua lượt bị kẹt (tự rút 1 lá).';
}

export function buildDoiSacView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  playerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as Record<string, any>;
  const seatedIds = d.seatedIds as string[];
  const discardPile = d.discardPile as DoiSacCard[];
  const topCard = discardPile[discardPile.length - 1];
  const cardCounts: Record<string, number> = {};
  for (const pid of seatedIds) {
    cardCounts[pid] = ((d.hands[pid] as DoiSacCard[]) ?? []).length;
  }

  const isSeated = seatedIds.includes(playerId);
  const myHand: DoiSacCard[] = isSeated ? ((d.hands[playerId] as DoiSacCard[]) ?? []) : [];
  const isMyTurn = game.phase === 'PLAYING' && d.activePlayerId === playerId;
  const drawnCardId = isMyTurn && typeof d.drawnCardId === 'string' ? d.drawnCardId : null;
  const hasMatchingColor = myHand.some((c) => c.color === d.activeColor);
  const playableCardIds =
    isMyTurn && topCard
      ? myHand
          .filter((c) => {
            if (drawnCardId && c.id !== drawnCardId) return false;
            if (!canPlayDoiSacCard(c, topCard, d.activeColor)) return false;
            if (c.kind === 'wild4' && hasMatchingColor) return false;
            return true;
          })
          .map((c) => c.id)
      : [];

  return {
    public: {
      gameId: 'doi-sac',
      phase: game.phase,
      paused: game.paused,
      roundNumber: d.roundNumber,
      seatedIds,
      cardCounts,
      topCard,
      activeColor: d.activeColor,
      direction: d.direction,
      drawPileCount: (d.drawPile as DoiSacCard[]).length,
      activePlayerId: d.activePlayerId,
      unoCalledIds: d.unoCalledIds,
      unoVulnerableId: d.unoVulnerableId,
      winnerId: d.winnerId,
      lastDirectionFlipAt: d.lastDirectionFlipAt,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isSeated,
      myHand,
      isMyTurn,
      drawnCardId,
      playableCardIds,
      canCallUno:
        game.phase === 'PLAYING' &&
        isSeated &&
        myHand.length > 0 &&
        myHand.length <= 2 &&
        !(d.unoCalledIds as string[]).includes(playerId),
      canCatchUno:
        game.phase === 'PLAYING' &&
        isSeated &&
        Boolean(d.unoVulnerableId) &&
        d.unoVulnerableId !== playerId,
      waitingNextRound: !isSeated,
    },
  };
}
