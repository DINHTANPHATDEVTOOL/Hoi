import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export interface MatThuCard {
  id: string;
  rank: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  name: string;
}

export const MAT_THU_ROLES: Record<
  1 | 2 | 3 | 4 | 5 | 6 | 7 | 8,
  { name: string; count: number; summary: string }
> = {
  1: { name: 'Phục Vụ Tò Mò', count: 5, summary: 'Đoán bài 1 người khác (trừ lá 1). Trúng là loại!' },
  2: { name: 'Bạn Ngồi Cạnh', count: 2, summary: 'Xem kín lá bài trên tay 1 người khác.' },
  3: { name: 'Khách So Kè', count: 2, summary: 'So điểm kín với 1 người khác: điểm thấp hơn bị loại.' },
  4: { name: 'Tách Trà Bình Yên', count: 2, summary: 'Bảo vệ bản thân tới đầu lượt sau của bạn.' },
  5: { name: 'Shipper Nhanh Tay', count: 2, summary: 'Chọn 1 người (hoặc mình) bỏ bài và rút lá mới.' },
  6: { name: 'Quản Lý Đổi Bàn', count: 1, summary: 'Tráo đổi lá đang cầm với 1 người chơi khác.' },
  7: { name: 'Nhân Viên Kín Miệng', count: 1, summary: 'Bắt buộc đánh ra nếu cầm cùng lá 5 hoặc lá 6.' },
  8: { name: 'Chủ Quán Bí Ẩn', count: 1, summary: 'Điểm cao nhất (8). Đánh hoặc bị ép bỏ là bị loại ngay!' },
};

export interface MatThuData {
  roundNumber: number;
  targetScore: number;
  playerOrder: string[];
  activePlayerId: string;
  deck: MatThuCard[];
  burnedCard: MatThuCard | null;
  faceUpRemoved: MatThuCard[];
  hands: Record<string, MatThuCard[]>;
  discards: Record<string, MatThuCard[]>;
  eliminatedIds: string[];
  protectedIds: string[];
  scores: Record<string, number>;
  roundWinnerIds: string[];
  matchWinnerIds: string[];
  lastActionNote: string;
  publicLogs: Array<{ id: string; text: string }>;
  privateNotices: Record<string, string | null>;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createDeck(): MatThuCard[] {
  const deck: MatThuCard[] = [];
  let seq = 1;
  for (const rank of [1, 2, 3, 4, 5, 6, 7, 8] as const) {
    const info = MAT_THU_ROLES[rank];
    for (let i = 0; i < info.count; i += 1) {
      deck.push({ id: `mt-${rank}-${seq}`, rank, name: info.name });
      seq += 1;
    }
  }
  return shuffle(deck);
}

function nameOf(room: RoomInternal, pid: string): string {
  return room.players.find((p) => p.id === pid)?.name ?? 'Bạn';
}

function pushLog(d: MatThuData, text: string): void {
  d.publicLogs.unshift({
    id: `mtlog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
  });
  if (d.publicLogs.length > 20) d.publicLogs.length = 20;
}

function getAliveIds(d: MatThuData): string[] {
  return d.playerOrder.filter((id) => !d.eliminatedIds.includes(id));
}

function getValidOtherTargets(d: MatThuData, actorId: string): string[] {
  return getAliveIds(d).filter((id) => id !== actorId && !d.protectedIds.includes(id));
}

function setupRound(
  room: RoomInternal,
  playerOrder: string[],
  scores: Record<string, number>,
  roundNumber: number,
  starterId: string,
  targetScore: number
): MatThuData {
  const deck = createDeck();
  const burnedCard = deck.pop() ?? null;
  const faceUpRemoved: MatThuCard[] = [];
  if (playerOrder.length === 2) {
    for (let i = 0; i < 3; i += 1) {
      const c = deck.pop();
      if (c) faceUpRemoved.push(c);
    }
  }

  const hands: Record<string, MatThuCard[]> = {};
  const discards: Record<string, MatThuCard[]> = {};
  const privateNotices: Record<string, string | null> = {};

  for (const pid of playerOrder) {
    const dealt = deck.pop();
    hands[pid] = dealt ? [dealt] : [];
    discards[pid] = [];
    privateNotices[pid] = null;
  }

  const activePlayerId = playerOrder.includes(starterId) ? starterId : playerOrder[0];
  // Người đi đầu rút ngay lá thứ 2
  const firstDraw = deck.pop();
  if (firstDraw) hands[activePlayerId].push(firstDraw);

  const note = `Vòng ${roundNumber} bắt đầu! Tới lượt ${nameOf(room, activePlayerId)} chọn đánh 1 trong 2 lá.`;

  return {
    roundNumber,
    targetScore,
    playerOrder,
    activePlayerId,
    deck,
    burnedCard,
    faceUpRemoved,
    hands,
    discards,
    eliminatedIds: [],
    protectedIds: [],
    scores,
    roundWinnerIds: [],
    matchWinnerIds: [],
    lastActionNote: note,
    publicLogs: [{ id: `init-${roundNumber}`, text: note }],
    privateNotices,
  };
}

export function initMatThuGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 2 ? connected : room.players).slice(0, 6);
  const playerOrder = seated.map((p) => p.id);
  const scores: Record<string, number> = {};
  for (const pid of playerOrder) scores[pid] = 0;
  const targetScore = playerOrder.length === 2 ? 4 : 3;

  const data = setupRound(room, playerOrder, scores, 1, playerOrder[0], targetScore);

  return {
    gameId: 'mat-thu-quan-nho',
    phase: 'PLAYING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function eliminatePlayer(d: MatThuData, pid: string): void {
  if (!d.eliminatedIds.includes(pid)) {
    d.eliminatedIds.push(pid);
  }
  d.protectedIds = d.protectedIds.filter((id) => id !== pid);
  const remaining = d.hands[pid] ?? [];
  while (remaining.length > 0) {
    const c = remaining.pop()!;
    d.discards[pid].push(c);
  }
}

function resolveRoundEnd(room: RoomInternal, game: GenericGameInternalState, d: MatThuData): void {
  const alive = getAliveIds(d);
  let winners: string[] = [];

  if (alive.length === 1) {
    winners = [alive[0]];
  } else if (alive.length > 1) {
    // So điểm lá trên tay; hòa thì so tổng điểm các lá đã bỏ
    let bestRank = -1;
    let bestDiscardSum = -1;
    for (const pid of alive) {
      const cardRank = d.hands[pid]?.[0]?.rank ?? 0;
      const discardSum = (d.discards[pid] ?? []).reduce((acc, c) => acc + c.rank, 0);
      if (cardRank > bestRank || (cardRank === bestRank && discardSum > bestDiscardSum)) {
        bestRank = cardRank;
        bestDiscardSum = discardSum;
        winners = [pid];
      } else if (cardRank === bestRank && discardSum === bestDiscardSum) {
        winners.push(pid);
      }
    }
  }

  d.roundWinnerIds = winners;
  for (const wid of winners) {
    d.scores[wid] = (d.scores[wid] ?? 0) + 1;
  }

  const matchWinners = d.playerOrder.filter((pid) => (d.scores[pid] ?? 0) >= d.targetScore);
  const winnerNames = winners.map((id) => nameOf(room, id)).join(', ');

  if (matchWinners.length > 0) {
    d.matchWinnerIds = matchWinners;
    game.phase = 'GAME_OVER';
    const note = `${matchWinners.map((id) => nameOf(room, id)).join(', ')} đạt ${d.targetScore} dấu sáp — Thắng trọn ván Mật Thư Quán Nhỏ!`;
    d.lastActionNote = note;
    pushLog(d, note);
  } else {
    game.phase = 'ROUND_END';
    const note =
      winners.length > 0
        ? `Hết vòng ${d.roundNumber}! ${winnerNames} giữ mật thư cuối cùng (+1 dấu sáp).`
        : `Hết vòng ${d.roundNumber}! Không ai còn lại trên bàn.`;
    d.lastActionNote = note;
    pushLog(d, note);
  }
}

function advanceTurn(room: RoomInternal, game: GenericGameInternalState, d: MatThuData): void {
  const alive = getAliveIds(d);
  if (alive.length <= 1 || d.deck.length === 0) {
    resolveRoundEnd(room, game, d);
    return;
  }

  const curIdx = d.playerOrder.indexOf(d.activePlayerId);
  let nextId: string | null = null;
  for (let step = 1; step <= d.playerOrder.length; step += 1) {
    const cand = d.playerOrder[(curIdx + step) % d.playerOrder.length];
    if (!d.eliminatedIds.includes(cand)) {
      nextId = cand;
      break;
    }
  }
  if (!nextId) {
    resolveRoundEnd(room, game, d);
    return;
  }

  d.activePlayerId = nextId;
  // Hết hiệu lực bảo vệ Tách Trà khi tới đầu lượt mới của chính họ
  d.protectedIds = d.protectedIds.filter((id) => id !== nextId);

  const drawn = d.deck.pop();
  if (drawn) {
    d.hands[nextId].push(drawn);
  }
}

export function handleMatThuAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as MatThuData;

  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'play_card') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt đánh bài.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }

    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const cardIdx = hand.findIndex((c) => c.id === cardId);
    if (cardIdx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Lá bài không có trên tay bạn.' };
    }

    const played = hand[cardIdx];

    // Kiểm tra luật bắt buộc lá 7 (Nhân Viên Kín Miệng)
    const has7 = hand.some((c) => c.rank === 7);
    const has5or6 = hand.some((c) => c.rank === 5 || c.rank === 6);
    if (has7 && has5or6 && played.rank !== 7) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Đang cầm Nhân Viên Kín Miệng (7) cùng lá 5 hoặc 6 — bắt buộc phải đánh lá 7!',
      };
    }

    const validOthers = getValidOtherTargets(d, player.id);
    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
    const guessRank = typeof payload?.guessRank === 'number' ? payload.guessRank : 0;

    // Validate target cho các lá cần chọn mục tiêu
    if ([1, 2, 3, 6].includes(played.rank) && validOthers.length > 0) {
      if (!validOthers.includes(targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người chơi hợp lệ (chưa được bảo vệ).' };
      }
      if (played.rank === 1) {
        if (!Number.isInteger(guessRank) || guessRank < 2 || guessRank > 8) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Hãy đoán một nhân vật từ điểm 2 đến 8.' };
        }
      }
    }

    if (played.rank === 5) {
      const validFor5 = [...validOthers, player.id];
      if (!validFor5.includes(targetId)) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: 'Hãy chọn 1 người chơi hợp lệ (hoặc chính bạn) để bỏ bài và rút lại.',
        };
      }
    }

    // Xóa thông báo riêng cũ trước khi áp dụng hiệu ứng mới
    for (const pid of d.playerOrder) d.privateNotices[pid] = null;

    // Bỏ lá vừa đánh ra chồng bỏ
    hand.splice(cardIdx, 1);
    d.discards[player.id].push(played);

    let note = `${player.name} đánh ${played.name} (${played.rank}).`;

    switch (played.rank) {
      case 1: {
        // Phục Vụ Tò Mò
        if (validOthers.length === 0) {
          note = `${player.name} đánh Phục Vụ Tò Mò (1) nhưng mọi người khác đều đang được bảo vệ.`;
        } else {
          const targetCard = d.hands[targetId]?.[0];
          const guessedName = MAT_THU_ROLES[guessRank as 2 | 3 | 4 | 5 | 6 | 7 | 8].name;
          if (targetCard && targetCard.rank === guessRank) {
            eliminatePlayer(d, targetId);
            note = `${player.name} đoán chuẩn xác ${nameOf(room, targetId)} cầm ${guessedName} (${guessRank}) — ${nameOf(room, targetId)} bị loại khỏi vòng!`;
          } else {
            note = `${player.name} đoán ${nameOf(room, targetId)} cầm ${guessedName} (${guessRank}) nhưng không trúng.`;
          }
        }
        break;
      }

      case 2: {
        // Bạn Ngồi Cạnh — xem kín
        if (validOthers.length === 0) {
          note = `${player.name} đánh Bạn Ngồi Cạnh (2) nhưng không có ai để xem bài.`;
        } else {
          const targetCard = d.hands[targetId]?.[0];
          if (targetCard) {
            d.privateNotices[player.id] = `Chỉ bạn thấy: ${nameOf(room, targetId)} đang giữ ${targetCard.name} (${targetCard.rank}).`;
          }
          note = `${player.name} dùng Bạn Ngồi Cạnh (2) liếc kín lá bài của ${nameOf(room, targetId)}.`;
        }
        break;
      }

      case 3: {
        // Khách So Kè — so điểm kín
        if (validOthers.length === 0) {
          note = `${player.name} đánh Khách So Kè (3) nhưng không có ai để so bài.`;
        } else {
          const myCard = d.hands[player.id]?.[0];
          const theirCard = d.hands[targetId]?.[0];
          if (myCard && theirCard) {
            d.privateNotices[player.id] = `So bài với ${nameOf(room, targetId)}: bạn cầm ${myCard.name} (${myCard.rank}), họ cầm ${theirCard.name} (${theirCard.rank}).`;
            d.privateNotices[targetId] = `So bài với ${player.name}: bạn cầm ${theirCard.name} (${theirCard.rank}), họ cầm ${myCard.name} (${myCard.rank}).`;
            if (myCard.rank > theirCard.rank) {
              eliminatePlayer(d, targetId);
              note = `${player.name} so bài thắng ${nameOf(room, targetId)} — ${nameOf(room, targetId)} bị loại khỏi vòng!`;
            } else if (myCard.rank < theirCard.rank) {
              eliminatePlayer(d, player.id);
              note = `${player.name} so bài thua ${nameOf(room, targetId)} — ${player.name} bị loại khỏi vòng!`;
            } else {
              note = `${player.name} và ${nameOf(room, targetId)} so bài hòa điểm — cả hai cùng ở lại!`;
            }
          }
        }
        break;
      }

      case 4: {
        // Tách Trà Bình Yên
        if (!d.protectedIds.includes(player.id)) d.protectedIds.push(player.id);
        note = `${player.name} nhâm nhi Tách Trà Bình Yên (4) — được bảo vệ tới lượt sau!`;
        break;
      }

      case 5: {
        // Shipper Nhanh Tay
        const dropped = d.hands[targetId]?.pop();
        if (dropped) {
          d.discards[targetId].push(dropped);
          if (dropped.rank === 8) {
            eliminatePlayer(d, targetId);
            note = `${player.name} gọi Shipper ép ${nameOf(room, targetId)} bỏ trúng Chủ Quán Bí Ẩn (8) — bị loại ngay lập tức!`;
          } else {
            const replacement = d.deck.pop() ?? d.burnedCard;
            if (replacement === d.burnedCard) d.burnedCard = null;
            if (replacement) d.hands[targetId].push(replacement);
            note = `${player.name} dùng Shipper (5) buộc ${nameOf(room, targetId)} bỏ ${dropped.name} (${dropped.rank}) và rút lá mới.`;
          }
        }
        break;
      }

      case 6: {
        // Quản Lý Đổi Bàn
        if (validOthers.length === 0) {
          note = `${player.name} đánh Quản Lý Đổi Bàn (6) nhưng không có ai để đổi bài.`;
        } else {
          const myCard = d.hands[player.id]?.pop();
          const theirCard = d.hands[targetId]?.pop();
          if (theirCard) d.hands[player.id].push(theirCard);
          if (myCard) d.hands[targetId].push(myCard);
          note = `${player.name} và ${nameOf(room, targetId)} đã tráo đổi mật thư cho nhau!`;
        }
        break;
      }

      case 7: {
        note = `${player.name} đánh Nhân Viên Kín Miệng (7) — không tiết lộ gì thêm.`;
        break;
      }

      case 8: {
        eliminatePlayer(d, player.id);
        note = `${player.name} đánh Chủ Quán Bí Ẩn (8) — tự loại mình khỏi vòng!`;
        break;
      }
    }

    d.lastActionNote = note;
    pushLog(d, note);
    advanceTurn(room, game, d);
    return { ok: true, data: { room } };
  }

  // Bắt đầu vòng tiếp theo (sau ROUND_END)
  if (type === 'next_round') {
    if (game.phase !== 'ROUND_END') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Vòng hiện tại chưa kết thúc.' };
    }
    if (player.id !== room.hostId && !d.roundWinnerIds.includes(player.id)) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng hoặc người thắng vòng mới mở vòng mới được.' };
    }
    const starterId = d.roundWinnerIds[0] ?? d.playerOrder[0];
    const fresh = setupRound(room, d.playerOrder, d.scores, d.roundNumber + 1, starterId, d.targetScore);
    game.phase = 'PLAYING';
    game.data = fresh as unknown as Record<string, unknown>;
    return { ok: true, data: { room } };
  }

  // Chơi trận mới (sau GAME_OVER)
  if (type === 'new_round') {
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Trận hiện tại chưa kết thúc.' };
    }
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới mở ván mới được.' };
    }
    const connected = room.players.filter((p) => p.connected);
    if (connected.length < 2) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 2 người trong phòng để chơi tiếp.' };
    }
    const fresh = initMatThuGame(room);
    game.phase = fresh.phase;
    game.paused = false;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Thao tác không hợp lệ.' };
}

export function handleMatThuPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'mat-thu-quan-nho') return false;
  const d = game.data as unknown as MatThuData;

  if (!d.playerOrder.includes(leftPlayerId)) return false;

  const wasActive = d.activePlayerId === leftPlayerId;
  eliminatePlayer(d, leftPlayerId);
  d.playerOrder = d.playerOrder.filter((id) => id !== leftPlayerId);
  delete d.hands[leftPlayerId];
  delete d.privateNotices[leftPlayerId];

  if (d.playerOrder.length < 2) {
    game.phase = 'GAME_OVER';
    d.matchWinnerIds = d.playerOrder.slice(0, 1);
    d.lastActionNote = 'Không đủ người tiếp tục — ván Mật Thư Quán Nhỏ khép lại.';
    return false;
  }

  if (game.phase === 'PLAYING') {
    const alive = getAliveIds(d);
    if (alive.length <= 1) {
      resolveRoundEnd(room, game, d);
    } else if (wasActive) {
      advanceTurn(room, game, d);
    }
  }
  return false;
}

export function skipMatThuStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'mat-thu-quan-nho') return;
  const d = game.data as unknown as MatThuData;

  if (game.phase === 'ROUND_END') {
    const starterId = d.roundWinnerIds[0] ?? d.playerOrder[0];
    const fresh = setupRound(room, d.playerOrder, d.scores, d.roundNumber + 1, starterId, d.targetScore);
    game.phase = 'PLAYING';
    game.data = fresh as unknown as Record<string, unknown>;
    return;
  }

  if (game.phase !== 'PLAYING') return;
  const curId = d.activePlayerId;
  const hand = d.hands[curId] ?? [];
  if (hand.length === 0) return;

  // Chọn lá an toàn (ưu tiên 7 nếu bắt buộc, tránh 8 nếu có lá khác)
  const has7 = hand.some((c) => c.rank === 7);
  const has5or6 = hand.some((c) => c.rank === 5 || c.rank === 6);
  let chosen = hand.find((c) => c.rank !== 8) ?? hand[0];
  if (has7 && has5or6) {
    chosen = hand.find((c) => c.rank === 7) ?? chosen;
  }

  const idx = hand.findIndex((c) => c.id === chosen.id);
  hand.splice(idx, 1);
  d.discards[curId].push(chosen);
  if (chosen.rank === 8) eliminatePlayer(d, curId);
  d.lastActionNote = `Chủ phòng đã hỗ trợ qua lượt bị kẹt của ${nameOf(room, curId)} (bỏ ${chosen.name}).`;
  pushLog(d, d.lastActionNote);
  advanceTurn(room, game, d);
}

export function buildMatThuView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as MatThuData;
  const isSeated = d.playerOrder.includes(viewerId);

  // Chỉ lộ tay bài của các người chơi còn sống khi ROUND_END hoặc GAME_OVER
  const revealedHands: Record<string, MatThuCard[]> | null =
    game.phase === 'ROUND_END' || game.phase === 'GAME_OVER' ? d.hands : null;

  const publicView: Record<string, unknown> = {
    gameId: 'mat-thu-quan-nho',
    phase: game.phase,
    paused: game.paused,
    roundNumber: d.roundNumber,
    targetScore: d.targetScore,
    playerOrder: d.playerOrder,
    activePlayerId: d.activePlayerId,
    deckCount: d.deck.length,
    faceUpRemoved: d.faceUpRemoved,
    discards: d.discards,
    eliminatedIds: d.eliminatedIds,
    protectedIds: d.protectedIds,
    scores: d.scores,
    roundWinnerIds: d.roundWinnerIds,
    matchWinnerIds: d.matchWinnerIds,
    revealedHands,
    lastActionNote: d.lastActionNote,
    publicLogs: d.publicLogs,
  };

  const myHand = isSeated ? d.hands[viewerId] ?? [] : [];
  const validOtherTargets =
    game.phase === 'PLAYING' && d.activePlayerId === viewerId
      ? getValidOtherTargets(d, viewerId)
      : [];

  const mustPlaySeven =
    myHand.some((c) => c.rank === 7) && myHand.some((c) => c.rank === 5 || c.rank === 6);

  const privateView: Record<string, unknown> = {
    isSeated,
    waitingNextRound: !isSeated,
    myHand,
    isMyTurn: game.phase === 'PLAYING' && d.activePlayerId === viewerId,
    validOtherTargets,
    mustPlaySeven,
    privateNotice: d.privateNotices[viewerId] ?? null,
  };

  void room;
  return { public: publicView, private: privateView };
}
