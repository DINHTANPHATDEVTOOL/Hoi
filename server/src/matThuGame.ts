import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type MatThuRank = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

export interface MatThuCard {
  id: string;
  rank: MatThuRank;
  name: string;
}

/**
 * Bộ 21 lá chuẩn 2–6 người cho Mật Thư Quán Nhỏ (theo cấu trúc Love Letter 21 lá):
 * 0 (×2), 1 (×6), 2 (×2), 3 (×2), 4 (×2), 5 (×2), 6 (×2), 7 (×1), 8 (×1), 9 (×1) = 21 lá.
 */
export const MAT_THU_ROLES: Record<
  MatThuRank,
  { name: string; count: number; summary: string }
> = {
  0: {
    name: 'Khách Ẩn Danh',
    count: 2,
    summary: 'Không tác dụng ngay. Cuối vòng, nếu chỉ mình bạn còn sống từng bỏ lá 0 thì nhận +1 dấu sáp thưởng!',
  },
  1: { name: 'Phục Vụ Tò Mò', count: 6, summary: 'Đoán bài 1 người khác (từ 0 hoặc 2–9, trừ lá 1). Trúng là loại!' },
  2: { name: 'Bạn Ngồi Cạnh', count: 2, summary: 'Xem kín lá bài trên tay 1 người khác.' },
  3: { name: 'Khách So Kè', count: 2, summary: 'So điểm kín với 1 người khác: điểm thấp hơn bị loại.' },
  4: { name: 'Tách Trà Bình Yên', count: 2, summary: 'Bảo vệ bản thân tới đầu lượt sau của bạn.' },
  5: { name: 'Shipper Nhanh Tay', count: 2, summary: 'Chọn 1 người (hoặc mình) bỏ bài và rút lá mới.' },
  6: {
    name: 'Cố Vấn Quán Nhỏ',
    count: 2,
    summary: 'Rút thêm tối đa 2 lá, chọn giữ 1 lá trên tay và trả các lá còn lại xuống đáy chồng rút.',
  },
  7: { name: 'Quản Lý Đổi Bàn', count: 1, summary: 'Tráo đổi lá đang cầm với 1 người chơi khác.' },
  8: { name: 'Nhân Viên Kín Miệng', count: 1, summary: 'Bắt buộc đánh ra nếu đang cầm cùng lá 5 hoặc lá 7.' },
  9: { name: 'Chủ Quán Bí Ẩn', count: 1, summary: 'Điểm cao nhất (9). Đánh hoặc bị ép bỏ là bị loại ngay!' },
};

const ALL_RANKS: MatThuRank[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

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
  spyBonusPlayerId: string | null;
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
  for (const rank of ALL_RANKS) {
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
  const firstDraw = deck.pop();
  if (firstDraw) hands[activePlayerId].push(firstDraw);

  const note = `Vòng ${roundNumber} (bộ 21 lá) bắt đầu! Tới lượt ${nameOf(room, activePlayerId)} chọn đánh 1 trong 2 lá.`;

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
    spyBonusPlayerId: null,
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
    // Bản 21 lá: những người còn sống hòa lá cao nhất cùng thắng vòng (không so tổng bài đã bỏ)
    let bestRank = -1;
    for (const pid of alive) {
      const cardRank = d.hands[pid]?.[0]?.rank ?? -1;
      if (cardRank > bestRank) {
        bestRank = cardRank;
        winners = [pid];
      } else if (cardRank === bestRank) {
        winners.push(pid);
      }
    }
  }

  // Thưởng Khách Ẩn Danh (0): nếu đúng 1 người còn sống từng chơi/bỏ lá 0 trong vòng -> +1 dấu sáp thưởng
  const spyAlive = alive.filter((pid) => (d.discards[pid] ?? []).some((c) => c.rank === 0));
  let spyBonusPlayerId: string | null = null;
  if (spyAlive.length === 1) {
    spyBonusPlayerId = spyAlive[0];
    d.scores[spyBonusPlayerId] = (d.scores[spyBonusPlayerId] ?? 0) + 1;
  }
  d.spyBonusPlayerId = spyBonusPlayerId;

  d.roundWinnerIds = winners;
  for (const wid of winners) {
    d.scores[wid] = (d.scores[wid] ?? 0) + 1;
  }

  const matchWinners = d.playerOrder.filter((pid) => (d.scores[pid] ?? 0) >= d.targetScore);
  const winnerNames = winners.map((id) => nameOf(room, id)).join(', ');
  const spyText = spyBonusPlayerId
    ? ` (+1 dấu sáp Khách Ẩn Danh cho ${nameOf(room, spyBonusPlayerId)}!)`
    : '';

  if (matchWinners.length > 0) {
    d.matchWinnerIds = matchWinners;
    game.phase = 'GAME_OVER';
    const note = `${matchWinners.map((id) => nameOf(room, id)).join(', ')} đạt ${d.targetScore} dấu sáp — Thắng trọn ván Mật Thư Quán Nhỏ!${spyText}`;
    d.lastActionNote = note;
    pushLog(d, note);
  } else {
    game.phase = 'ROUND_END';
    const note =
      winners.length > 0
        ? `Hết vòng ${d.roundNumber}! ${winnerNames} giữ mật thư cao nhất (+1 dấu sáp).${spyText}`
        : `Hết vòng ${d.roundNumber}! Không ai còn lại trên bàn.`;
    d.lastActionNote = note;
    pushLog(d, note);
  }
}

function advanceTurn(
  room: RoomInternal,
  game: GenericGameInternalState,
  d: MatThuData,
  explicitNextId?: string
): void {
  const alive = getAliveIds(d);
  if (alive.length <= 1 || d.deck.length === 0) {
    resolveRoundEnd(room, game, d);
    return;
  }

  let nextId: string | null = null;
  if (explicitNextId && d.playerOrder.includes(explicitNextId) && !d.eliminatedIds.includes(explicitNextId)) {
    nextId = explicitNextId;
  } else {
    const curIdx = d.playerOrder.indexOf(d.activePlayerId);
    for (let step = 1; step <= d.playerOrder.length; step += 1) {
      const cand = d.playerOrder[(curIdx + step) % d.playerOrder.length];
      if (!d.eliminatedIds.includes(cand)) {
        nextId = cand;
        break;
      }
    }
  }
  if (!nextId) {
    resolveRoundEnd(room, game, d);
    return;
  }

  game.phase = 'PLAYING';
  d.activePlayerId = nextId;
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

  // Hoàn tất bước chọn giữ 1 lá của Cố Vấn Quán Nhỏ (6)
  if (type === 'chancellor_keep') {
    if (game.phase !== 'CHANCELLOR_PICK') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở bước chọn giữ bài của Cố Vấn.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn chọn giữ bài.' };
    }
    const keepCardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const keepIdx = hand.findIndex((c) => c.id === keepCardId);
    if (keepIdx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 lá bài hợp lệ để giữ lại.' };
    }
    const [kept] = hand.splice(keepIdx, 1);
    // Đặt các lá còn lại xuống đáy chồng rút (đầu mảng deck, vì pop() rút từ cuối mảng)
    for (const ret of hand) {
      d.deck.unshift(ret);
    }
    d.hands[player.id] = [kept];
    const note = `${player.name} đã giữ lại 1 mật thư và trả ${hand.length} lá xuống đáy chồng rút.`;
    d.lastActionNote = note;
    pushLog(d, note);
    advanceTurn(room, game, d);
    return { ok: true, data: { room } };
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

    // Luật bắt buộc lá 8 (Nhân Viên Kín Miệng): bắt buộc đánh nếu cầm cùng lá 5 hoặc lá 7
    const has8 = hand.some((c) => c.rank === 8);
    const has5or7 = hand.some((c) => c.rank === 5 || c.rank === 7);
    if (has8 && has5or7 && played.rank !== 8) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Đang cầm Nhân Viên Kín Miệng (8) cùng lá 5 hoặc 7 — bắt buộc phải đánh lá 8!',
      };
    }

    const validOthers = getValidOtherTargets(d, player.id);
    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
    const guessRank = typeof payload?.guessRank === 'number' ? payload.guessRank : -1;

    // Validate target cho các lá cần chọn mục tiêu (1, 2, 3, 7)
    if ([1, 2, 3, 7].includes(played.rank) && validOthers.length > 0) {
      if (!validOthers.includes(targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người chơi hợp lệ (chưa được bảo vệ).' };
      }
      if (played.rank === 1) {
        if (!Number.isInteger(guessRank) || guessRank < 0 || guessRank > 9 || guessRank === 1) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Hãy đoán nhân vật 0 hoặc từ 2 đến 9 (trừ lá 1).' };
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
      case 0: {
        note = `${player.name} đánh Khách Ẩn Danh (0) — ghi nhớ để tính điểm thưởng cuối vòng!`;
        break;
      }

      case 1: {
        if (validOthers.length === 0) {
          note = `${player.name} đánh Phục Vụ Tò Mò (1) nhưng mọi người khác đều đang được bảo vệ.`;
        } else {
          const targetCard = d.hands[targetId]?.[0];
          const guessedName = MAT_THU_ROLES[guessRank as MatThuRank].name;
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
        if (!d.protectedIds.includes(player.id)) d.protectedIds.push(player.id);
        note = `${player.name} nhâm nhi Tách Trà Bình Yên (4) — được bảo vệ tới lượt sau!`;
        break;
      }

      case 5: {
        const dropped = d.hands[targetId]?.pop();
        if (dropped) {
          d.discards[targetId].push(dropped);
          if (dropped.rank === 9) {
            eliminatePlayer(d, targetId);
            note = `${player.name} gọi Shipper ép ${nameOf(room, targetId)} bỏ trúng Chủ Quán Bí Ẩn (9) — bị loại ngay lập tức!`;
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
        // Cố Vấn Quán Nhỏ: rút thêm tối đa 2 lá rồi chọn giữ 1 lá (nếu chồng rút trống thì qua lượt luôn)
        const drawnExtra: MatThuCard[] = [];
        for (let i = 0; i < 2; i += 1) {
          const c = d.deck.pop();
          if (c) drawnExtra.push(c);
        }
        if (drawnExtra.length > 0) {
          d.hands[player.id].push(...drawnExtra);
          game.phase = 'CHANCELLOR_PICK';
          note = `${player.name} đánh Cố Vấn Quán Nhỏ (6) và rút kín ${drawnExtra.length} lá để chọn giữ lại 1 lá…`;
          d.lastActionNote = note;
          pushLog(d, note);
          return { ok: true, data: { room } };
        }
        note = `${player.name} đánh Cố Vấn Quán Nhỏ (6) nhưng chồng rút đã hết.`;
        break;
      }

      case 7: {
        if (validOthers.length === 0) {
          note = `${player.name} đánh Quản Lý Đổi Bàn (7) nhưng không có ai để đổi bài.`;
        } else {
          const myCard = d.hands[player.id]?.pop();
          const theirCard = d.hands[targetId]?.pop();
          if (theirCard) d.hands[player.id].push(theirCard);
          if (myCard) d.hands[targetId].push(myCard);
          note = `${player.name} và ${nameOf(room, targetId)} đã tráo đổi mật thư cho nhau!`;
        }
        break;
      }

      case 8: {
        note = `${player.name} đánh Nhân Viên Kín Miệng (8) — không tiết lộ gì thêm.`;
        break;
      }

      case 9: {
        eliminatePlayer(d, player.id);
        note = `${player.name} đánh Chủ Quán Bí Ẩn (9) — tự loại mình khỏi vòng!`;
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

  const oldIdx = d.playerOrder.indexOf(leftPlayerId);
  if (oldIdx === -1) return false;

  const wasActive = d.activePlayerId === leftPlayerId;
  // Tính chính xác người kế tiếp TRƯỚC khi xóa leftPlayerId khỏi playerOrder
  let nextAliveId: string | undefined;
  for (let step = 1; step < d.playerOrder.length; step += 1) {
    const cand = d.playerOrder[(oldIdx + step) % d.playerOrder.length];
    if (!d.eliminatedIds.includes(cand)) {
      nextAliveId = cand;
      break;
    }
  }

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

  if (game.phase === 'PLAYING' || game.phase === 'CHANCELLOR_PICK') {
    const alive = getAliveIds(d);
    if (alive.length <= 1) {
      resolveRoundEnd(room, game, d);
    } else if (wasActive) {
      advanceTurn(room, game, d, nextAliveId);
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

  if (game.phase === 'CHANCELLOR_PICK') {
    const curId = d.activePlayerId;
    const hand = d.hands[curId] ?? [];
    if (hand.length > 1) {
      hand.sort((a, b) => b.rank - a.rank);
      const kept = hand.shift()!;
      for (const ret of hand) d.deck.unshift(ret);
      d.hands[curId] = [kept];
    }
    d.lastActionNote = `Chủ phòng đã hỗ trợ qua bước chọn bài Cố Vấn của ${nameOf(room, curId)}.`;
    pushLog(d, d.lastActionNote);
    advanceTurn(room, game, d);
    return;
  }

  if (game.phase !== 'PLAYING') return;
  const curId = d.activePlayerId;
  const hand = d.hands[curId] ?? [];
  if (hand.length === 0) return;

  // Chọn lá an toàn (ưu tiên 8 nếu bắt buộc, tránh 9 nếu có lá khác) và dùng chung handleMatThuAction để KHÔNG bỏ qua năng lực lá bài (VD: Tách Trà 4 bảo vệ)!
  const has8 = hand.some((c) => c.rank === 8);
  const has5or7 = hand.some((c) => c.rank === 5 || c.rank === 7);
  let chosen = hand.find((c) => c.rank !== 9) ?? hand[0];
  if (has8 && has5or7) {
    chosen = hand.find((c) => c.rank === 8) ?? chosen;
  }

  const activePlayer = room.players.find((p) => p.id === curId);
  if (activePlayer) {
    const aliveOthers = getAliveIds(d).filter((id) => id !== curId && !d.protectedIds.includes(id));
    const targetId =
      chosen.rank === 5
        ? aliveOthers[0] ?? curId
        : chosen.rank === 1 || chosen.rank === 2 || chosen.rank === 3 || chosen.rank === 7
          ? aliveOthers[0]
          : undefined;
    const res = handleMatThuAction(room, game, activePlayer, 'play_card', {
      cardId: chosen.id,
      ...(targetId ? { targetPlayerId: targetId } : {}),
      ...(chosen.rank === 1 ? { guessRank: 2 } : {}),
    });
    if (res.ok) {
      // Nếu đánh Cố Vấn (6) thì tự hoàn tất bước giữ lá cao nhất để không bị kẹt ở CHANCELLOR_PICK
      if ((game.phase as string) === 'CHANCELLOR_PICK') {
        skipMatThuStuckTurn(room);
      }
      return;
    }
    // Nếu còn lá hợp lệ khác trên tay, thử đánh lá đó qua đúng handleMatThuAction (không bao giờ âm thầm bỏ qua năng lực!)
    const alt = hand.find((c) => c.id !== chosen.id && c.rank !== 9);
    if (alt) {
      const altTarget =
        alt.rank === 5
          ? aliveOthers[0] ?? curId
          : alt.rank === 1 || alt.rank === 2 || alt.rank === 3 || alt.rank === 7
            ? aliveOthers[0]
            : undefined;
      const altRes = handleMatThuAction(room, game, activePlayer, 'play_card', {
        cardId: alt.id,
        ...(altTarget ? { targetPlayerId: altTarget } : {}),
        ...(alt.rank === 1 ? { guessRank: 2 } : {}),
      });
      if (altRes.ok) {
        if ((game.phase as string) === 'CHANCELLOR_PICK') {
          skipMatThuStuckTurn(room);
        }
        return;
      }
    }
  }

  const idx = hand.findIndex((c) => c.id === chosen.id);
  hand.splice(idx, 1);
  d.discards[curId].push(chosen);
  if (chosen.rank === 9) eliminatePlayer(d, curId);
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
    spyBonusPlayerId: d.spyBonusPlayerId,
    matchWinnerIds: d.matchWinnerIds,
    revealedHands,
    lastActionNote: d.lastActionNote,
    publicLogs: d.publicLogs.slice(0, 12),
  };

  const myHand = isSeated ? d.hands[viewerId] ?? [] : [];
  const isMyTurn =
    isSeated &&
    (game.phase === 'PLAYING' || game.phase === 'CHANCELLOR_PICK') &&
    d.activePlayerId === viewerId;
  const mustPlayEight =
    isMyTurn &&
    game.phase === 'PLAYING' &&
    myHand.some((c) => c.rank === 8) &&
    myHand.some((c) => c.rank === 5 || c.rank === 7);

  const privateView: Record<string, unknown> = {
    isSeated,
    waitingNextRound: !isSeated && room.players.some((p) => p.id === viewerId),
    myHand,
    isMyTurn,
    validOtherTargets: isMyTurn && game.phase === 'PLAYING' ? getValidOtherTargets(d, viewerId) : [],
    mustPlayEight,
    privateNotice: isSeated ? d.privateNotices[viewerId] ?? null : null,
  };

  return { public: publicView, private: privateView };
}
