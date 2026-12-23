import crypto from 'node:crypto';
import type { ActionResult, GenericGameInternalState, RoomInternal, RoomPlayerInternal } from './types.js';

export type CardSuit = 'S' | 'C' | 'D' | 'H'; // ♠ < ♣ < ♦ < ♥
export type CardRank = '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A' | '2';

export interface PlayingCard {
  id: string; // vd: '3S', '2H', 'AD'
  rank: CardRank;
  suit: CardSuit;
}

const SUITS: CardSuit[] = ['S', 'C', 'D', 'H'];
const TL_RANKS: CardRank[] = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];

function createShuffledDeck52(): PlayingCard[] {
  const deck: PlayingCard[] = [];
  for (const rank of TL_RANKS) {
    for (const suit of SUITS) {
      deck.push({ id: `${rank}${suit}`, rank, suit });
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

function tlRankIndex(rank: CardRank): number {
  return TL_RANKS.indexOf(rank);
}

function tlSuitIndex(suit: CardSuit): number {
  return SUITS.indexOf(suit);
}

export function tlCardPower(card: PlayingCard): number {
  return tlRankIndex(card.rank) * 4 + tlSuitIndex(card.suit);
}

function sortTienLenHand(cards: PlayingCard[]): PlayingCard[] {
  return [...cards].sort((a, b) => tlCardPower(a) - tlCardPower(b));
}

export type TienLenComboType =
  | 'single'
  | 'pair'
  | 'triple'
  | 'straight'
  | 'quad'
  | 'pair_straight';

export interface TienLenCombo {
  type: TienLenComboType;
  length: number;
  highPower: number;
  cards: PlayingCard[];
  label: string;
}

export function evaluateTienLenCombo(rawCards: PlayingCard[]): TienLenCombo | null {
  if (rawCards.length === 0) return null;
  const cards = sortTienLenHand(rawCards);
  const n = cards.length;
  const highPower = tlCardPower(cards[n - 1]);

  if (n === 1) {
    return { type: 'single', length: 1, highPower, cards, label: 'Lá lẻ' };
  }

  const allSameRank = cards.every((c) => c.rank === cards[0].rank);
  if (allSameRank) {
    if (n === 2) return { type: 'pair', length: 2, highPower, cards, label: `Đôi ${cards[0].rank}` };
    if (n === 3) return { type: 'triple', length: 3, highPower, cards, label: `Sám cô ${cards[0].rank}` };
    if (n === 4) return { type: 'quad', length: 4, highPower, cards, label: `Tứ quý ${cards[0].rank}` };
    return null;
  }

  // Sảnh (từ 3 lá liên tiếp trở lên, KHÔNG chứa 2)
  if (n >= 3 && !cards.some((c) => c.rank === '2')) {
    let isStraight = true;
    for (let i = 1; i < n; i++) {
      if (tlRankIndex(cards[i].rank) !== tlRankIndex(cards[i - 1].rank) + 1) {
        isStraight = false;
        break;
      }
    }
    if (isStraight) {
      return { type: 'straight', length: n, highPower, cards, label: `Sảnh ${n} lá` };
    }
  }

  // Đôi thông (3 hoặc 4 đôi liên tiếp, KHÔNG chứa 2)
  if (n >= 6 && n % 2 === 0 && !cards.some((c) => c.rank === '2')) {
    const pairCount = n / 2;
    let isPairStraight = true;
    for (let i = 0; i < pairCount; i++) {
      const c1 = cards[i * 2];
      const c2 = cards[i * 2 + 1];
      if (c1.rank !== c2.rank) {
        isPairStraight = false;
        break;
      }
      if (i > 0) {
        const prevRank = cards[(i - 1) * 2].rank;
        if (tlRankIndex(c1.rank) !== tlRankIndex(prevRank) + 1) {
          isPairStraight = false;
          break;
        }
      }
    }
    if (isPairStraight) {
      return {
        type: 'pair_straight',
        length: pairCount,
        highPower,
        cards,
        label: `${pairCount} đôi thông`,
      };
    }
  }

  return null;
}

export function canBeatTienLen(prev: TienLenCombo, next: TienLenCombo): boolean {
  // Chặt Heo (2) đơn: 3 đôi thông, Tứ quý, 4 đôi thông
  const prevIsSingleTwo = prev.type === 'single' && prev.cards[0].rank === '2';
  const prevIsPairTwo = prev.type === 'pair' && prev.cards[0].rank === '2';

  if (prevIsSingleTwo) {
    if (next.type === 'quad') return true;
    if (next.type === 'pair_straight' && next.length >= 3) return true;
  }

  // Chặt Đôi Heo (2-2): Tứ quý hoặc 4 đôi thông
  if (prevIsPairTwo) {
    if (next.type === 'quad') return true;
    if (next.type === 'pair_straight' && next.length >= 4) return true;
  }

  // Tứ quý chặt 3 đôi thông; 4 đôi thông chặt Tứ quý & 3 đôi thông
  if (prev.type === 'pair_straight' && prev.length === 3) {
    if (next.type === 'quad') return true;
    if (next.type === 'pair_straight' && next.length >= 4) return true;
  }
  if (prev.type === 'quad') {
    if (next.type === 'pair_straight' && next.length >= 4) return true;
  }

  // Cùng loại & cùng độ dài -> so lá cao nhất
  if (prev.type === next.type && prev.length === next.length) {
    return next.highPower > prev.highPower;
  }

  return false;
}

/* ============================================================
   XÌ DÁCH — TÍNH ĐIỂM & XẾP HẠNG TAY BÀI CHUẨN VIỆT NAM
   ============================================================ */

export interface XiDachEval {
  score: number;
  category: 'xi_bang' | 'xi_dach' | 'ngu_linh' | 'normal' | 'bust';
  label: string;
}

export function evaluateXiDachHand(cards: PlayingCard[]): XiDachEval {
  const n = cards.length;
  if (n === 2) {
    const aces = cards.filter((c) => c.rank === 'A').length;
    if (aces === 2) {
      return { score: 21, category: 'xi_bang', label: 'Xì Bàng' };
    }
    const hasTenVal = cards.some((c) => ['10', 'J', 'Q', 'K'].includes(c.rank));
    if (aces === 1 && hasTenVal) {
      return { score: 21, category: 'xi_dach', label: 'Xì Dách' };
    }
  }

  let baseSum = 0;
  let aceCount = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aceCount += 1;
    } else if (['J', 'Q', 'K'].includes(c.rank)) {
      baseSum += 10;
    } else {
      baseSum += Number(c.rank);
    }
  }

  // Thử các tổ hợp giá trị cho Át: khi 2 lá Át có thể là 11 hoặc 10 hoặc 1; khi 3+ lá Át có thể là 11, 10 hoặc 1
  let possibleSums = [baseSum];
  const aceValues = n === 2 ? [11, 10, 1] : [11, 10, 1];
  for (let i = 0; i < aceCount; i++) {
    const next: number[] = [];
    for (const s of possibleSums) {
      for (const v of aceValues) {
        next.push(s + v);
      }
    }
    possibleSums = Array.from(new Set(next));
  }

  const valid = possibleSums.filter((s) => s <= 21);
  const bestScore = valid.length > 0 ? Math.max(...valid) : Math.min(...possibleSums);

  if (bestScore > 21) {
    return { score: bestScore, category: 'bust', label: `Quắc (${bestScore})` };
  }
  if (n >= 5 && bestScore <= 21) {
    return { score: bestScore, category: 'ngu_linh', label: `Ngũ Linh (${bestScore})` };
  }
  return { score: bestScore, category: 'normal', label: `${bestScore} điểm` };
}

function compareXiDach(dealer: XiDachEval, player: XiDachEval): 'player_win' | 'dealer_win' | 'draw' {
  const rankOrder = { xi_bang: 4, xi_dach: 3, ngu_linh: 2, normal: 1, bust: 0 };
  const dRank = rankOrder[dealer.category];
  const pRank = rankOrder[player.category];

  // Cả 2 cùng Quắc -> Hòa
  if (dealer.category === 'bust' && player.category === 'bust') return 'draw';
  // Nhà con chưa đủ 16 điểm / Nhà cái chưa đủ 15 điểm (nếu không phải đặc biệt)
  const playerUnderAge = player.category === 'normal' && player.score < 16;
  const dealerUnderAge = dealer.category === 'normal' && dealer.score < 15;
  if (playerUnderAge && dealerUnderAge) return 'draw';
  if (playerUnderAge && dealer.category !== 'bust') return 'dealer_win';
  if (dealerUnderAge && player.category !== 'bust') return 'player_win';

  if (pRank !== dRank) {
    return pRank > dRank ? 'player_win' : 'dealer_win';
  }
  if (dealer.category === 'ngu_linh' && player.category === 'ngu_linh') {
    // Ngũ Linh điểm nhỏ hơn mạnh hơn trong luật Việt Nam phổ biến (hoặc hòa nếu bằng)
    if (player.score === dealer.score) return 'draw';
    return player.score < dealer.score ? 'player_win' : 'dealer_win';
  }
  if (player.score === dealer.score) return 'draw';
  return player.score > dealer.score ? 'player_win' : 'dealer_win';
}

/* ============================================================
   KHỞI TẠO & XỬ LÝ HÀNH ĐỘNG CHO TIẾN LÊN & XÌ DÁCH
   ============================================================ */

export function initCardGame(
  gameId: 'tien-len' | 'xi-dach',
  room: RoomInternal,
  options?: { preferredStarterId?: string | null }
): GenericGameInternalState {
  const connectedIds = room.players.filter((p) => p.connected).map((p) => p.id);

  if (gameId === 'tien-len') {
    const seatedIds = connectedIds.slice(0, 4);
    const deck = createShuffledDeck52();
    const hands: Record<string, PlayingCard[]> = {};
    seatedIds.forEach((pid, idx) => {
      hands[pid] = sortTienLenHand(deck.slice(idx * 13, (idx + 1) * 13));
    });

    // Từ ván 2 trở đi: người tới Nhất ván trước (nếu vẫn còn ngồi bàn) được đánh đầu tiên!
    // Ván 1 (hoặc người tới Nhất đã rời phòng): người cầm 3♠ (hoặc lá nhỏ nhất) đi trước.
    let starterId = seatedIds[0];
    let starterFromPrevWin = false;
    if (options?.preferredStarterId && seatedIds.includes(options.preferredStarterId)) {
      starterId = options.preferredStarterId;
      starterFromPrevWin = true;
    } else {
      let lowestPower = 999;
      for (const pid of seatedIds) {
        const firstCard = hands[pid][0];
        if (firstCard && tlCardPower(firstCard) < lowestPower) {
          lowestPower = tlCardPower(firstCard);
          starterId = pid;
        }
      }
    }

    const starterName = room.players.find((p) => p.id === starterId)?.name ?? 'Người tới Nhất';

    return {
      gameId: 'tien-len',
      phase: 'PLAYING',
      paused: false,
      endsAt: null,
      pausedRemainingMs: null,
      data: {
        roundNumber: 1,
        seatedIds,
        hands,
        activePlayerId: starterId,
        lastPlay: null as { playerId: string; combo: TienLenCombo } | null,
        passedIds: [] as string[],
        finishOrder: [] as string[],
        lastActionNote: starterFromPrevWin
          ? `Ván mới đã chia xong — ${starterName} tới Nhất ván trước được đánh đầu tiên!`
          : 'Ván mới đã chia xong — người cầm lá nhỏ nhất đi trước.',
      },
    };
  }

  // XÌ DÁCH (2–8 người: Chủ phòng làm Nhà Cái)
  const seatedIds = connectedIds.slice(0, 8);
  const dealerId = seatedIds.includes(room.hostId) ? room.hostId : seatedIds[0];
  const playerIds = seatedIds.filter((id) => id !== dealerId);
  const deck = createShuffledDeck52();
  let cursor = 0;

  const hands: Record<string, PlayingCard[]> = {};
  for (const pid of [dealerId, ...playerIds]) {
    hands[pid] = [deck[cursor++], deck[cursor++]];
  }

  const dealerEval = evaluateXiDachHand(hands[dealerId]);
  const playerStatuses: Record<string, 'waiting' | 'playing' | 'stood' | 'bust' | 'instant' | 'settled'> = {};
  const results: Record<string, 'player_win' | 'dealer_win' | 'draw'> = {};
  const scores: Record<string, number> = Object.fromEntries(seatedIds.map((id) => [id, 0]));

  // Kiểm tra Xì Bàng / Xì Dách ngay lúc chia
  const dealerInstant = dealerEval.category === 'xi_bang' || dealerEval.category === 'xi_dach';
  for (const pid of playerIds) {
    const pEval = evaluateXiDachHand(hands[pid]);
    if (pEval.category === 'xi_bang' || pEval.category === 'xi_dach') {
      playerStatuses[pid] = 'instant';
    } else {
      playerStatuses[pid] = 'waiting';
    }
  }

  let phase = 'PLAYERS_TURN';
  let activeTurnIndex = playerIds.findIndex((id) => playerStatuses[id] === 'waiting');

  if (dealerInstant) {
    // Nhà cái có Xì Bàng / Xì Dách -> xét toàn bàn ngay
    phase = 'SETTLEMENT';
    for (const pid of playerIds) {
      const res = compareXiDach(dealerEval, evaluateXiDachHand(hands[pid]));
      results[pid] = res;
      playerStatuses[pid] = 'settled';
      if (res === 'player_win') {
        scores[pid] += 1;
        scores[dealerId] -= 1;
      } else if (res === 'dealer_win') {
        scores[pid] -= 1;
        scores[dealerId] += 1;
      }
    }
  } else if (activeTurnIndex === -1) {
    phase = 'DEALER_TURN';
  } else {
    playerStatuses[playerIds[activeTurnIndex]] = 'playing';
  }

  return {
    gameId: 'xi-dach',
    phase,
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: {
      roundNumber: 1,
      dealerId,
      playerIds,
      deck,
      deckCursor: cursor,
      hands,
      playerStatuses,
      activeTurnIndex,
      revealedIds: dealerInstant ? [...seatedIds] : ([] as string[]),
      results,
      scores,
      lastActionNote: dealerInstant
        ? `Nhà Cái có ${dealerEval.label}! Xét bài toàn bàn ngay.`
        : 'Đã chia mỗi nhà 2 lá — lượt các Nhà Con rút hoặc dằn bài.',
    },
  };
}

export function handleCardGameAction(
  room: RoomInternal,
  player: RoomPlayerInternal,
  type: string,
  payload: Record<string, unknown> = {}
): ActionResult<{ room: RoomInternal }> {
  const game = room.game;
  if (!game || (game.gameId !== 'tien-len' && game.gameId !== 'xi-dach')) {
    return { ok: false, code: 'INVALID_PHASE', message: 'Trò chơi không khớp.' };
  }
  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  const isHost = room.hostId === player.id;
  const d = game.data as Record<string, any>;

  /* ================= TIẾN LÊN MIỀN NAM ================= */
  if (game.gameId === 'tien-len') {
    if (type === 'new_round' && isHost && game.phase === 'GAME_OVER') {
      const connectedCount = room.players.filter((p) => p.connected).length;
      if (connectedCount < 2) {
        return {
          ok: false,
          code: 'NOT_ENOUGH_PLAYERS',
          message: 'Cần ít nhất 2 người đang trực tuyến để chia ván mới.',
        };
      }
      const nextRoundNum = (d.roundNumber ?? 1) + 1;
      const prevWinnerId = Array.isArray(d.finishOrder) && d.finishOrder.length > 0
        ? String(d.finishOrder[0])
        : null;
      const fresh = initCardGame('tien-len', room, { preferredStarterId: prevWinnerId });
      (fresh.data as any).roundNumber = nextRoundNum;
      room.game = fresh;
      return { ok: true, data: { room } };
    }

    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván bài đã kết thúc.' };
    }
    if (d.activePlayerId !== player.id) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt đánh của bạn.' };
    }

    const myHand: PlayingCard[] = d.hands[player.id] ?? [];

    if (type === 'pass_turn') {
      if (!d.lastPlay) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bạn đang mở vòng mới, hãy đánh ít nhất 1 lá.' };
      }
      if (!d.passedIds.includes(player.id)) {
        d.passedIds.push(player.id);
      }
      d.lastActionNote = `${player.name} bỏ lượt.`;
      advanceTienLenTurn(room, d);
      return { ok: true, data: { room } };
    }

    if (type === 'play_cards') {
      const rawIds = Array.isArray(payload.cardIds) ? payload.cardIds.map(String) : [];
      if (rawIds.length === 0) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn lá bài muốn đánh.' };
      }
      const uniqueIds = Array.from(new Set(rawIds));
      const chosenCards = uniqueIds
        .map((cid) => myHand.find((c) => c.id === cid))
        .filter((c): c is PlayingCard => Boolean(c));
      if (chosenCards.length !== uniqueIds.length) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lá bài chọn không có trên tay bạn.' };
      }

      const combo = evaluateTienLenCombo(chosenCards);
      if (!combo) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: 'Bộ bài không hợp lệ (chỉ đánh lá lẻ, đôi, sám cô, sảnh, tứ quý hoặc đôi thông).',
        };
      }

      if (d.lastPlay && !canBeatTienLen(d.lastPlay.combo, combo)) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: 'Bộ bài của bạn chưa chặn được bài trên bàn.',
        };
      }

      // Hợp lệ -> trừ bài trên tay & đặt lên bàn
      d.hands[player.id] = myHand.filter((c) => !uniqueIds.includes(c.id));
      d.lastPlay = { playerId: player.id, combo };
      d.lastActionNote = `${player.name} đánh ${combo.label}.`;

      if (d.hands[player.id].length === 0) {
        d.finishOrder.push(player.id);
        const remainingPlayers = (d.seatedIds as string[]).filter(
          (pid) => !d.finishOrder.includes(pid)
        );
        if (remainingPlayers.length <= 1) {
          if (remainingPlayers.length === 1) {
            d.finishOrder.push(remainingPlayers[0]);
          }
          game.phase = 'GAME_OVER';
          d.lastActionNote = `${player.name} vừa hết bài — kết thúc ván!`;
          return { ok: true, data: { room } };
        }
      }

      advanceTienLenTurn(room, d);
      return { ok: true, data: { room } };
    }

    return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ.' };
  }

  /* ================= XÌ DÁCH ================= */
  if (type === 'new_round' && isHost && game.phase === 'SETTLEMENT') {
    const connectedCount = room.players.filter((p) => p.connected).length;
    if (connectedCount < 2) {
      return {
        ok: false,
        code: 'NOT_ENOUGH_PLAYERS',
        message: 'Cần ít nhất 2 người đang trực tuyến để chia ván mới.',
      };
    }
    const prevScores = { ...(d.scores as Record<string, number>) };
    const nextRoundNum = (d.roundNumber ?? 1) + 1;
    const fresh = initCardGame('xi-dach', room);
    const fd = fresh.data as any;
    fd.roundNumber = nextRoundNum;
    for (const [pid, sc] of Object.entries(prevScores)) {
      if (pid in fd.scores) fd.scores[pid] += sc;
    }
    room.game = fresh;
    return { ok: true, data: { room } };
  }

  if (game.phase === 'PLAYERS_TURN') {
    const activePid = d.playerIds[d.activeTurnIndex];
    if (player.id !== activePid) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt rút bài của bạn.' };
    }
    const hand: PlayingCard[] = d.hands[player.id];

    if (type === 'hit') {
      if (hand.length >= 5) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Đã đủ tối đa 5 lá bài.' };
      }
      if (d.deckCursor >= d.deck.length) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bộ bài đã hết lá để rút.' };
      }
      hand.push(d.deck[d.deckCursor++]);
      const ev = evaluateXiDachHand(hand);
      d.lastActionNote = `${player.name} vừa rút thêm 1 lá (${hand.length} lá).`;
      if (ev.category === 'bust') {
        d.playerStatuses[player.id] = 'bust';
        d.lastActionNote = `${player.name} rút lên ${hand.length} lá.`;
        advanceXiDachPlayerTurn(d, game);
      } else if (ev.category === 'ngu_linh') {
        d.playerStatuses[player.id] = 'stood';
        advanceXiDachPlayerTurn(d, game);
      }
      return { ok: true, data: { room } };
    }

    if (type === 'stand') {
      const ev = evaluateXiDachHand(hand);
      if (ev.category === 'normal' && ev.score < 16) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: `Bạn mới ${ev.score} điểm — Nhà Con cần đủ 16 điểm mới được dằn bài!`,
        };
      }
      d.playerStatuses[player.id] = 'stood';
      d.lastActionNote = `${player.name} đã dằn bài.`;
      advanceXiDachPlayerTurn(d, game);
      return { ok: true, data: { room } };
    }

    return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ.' };
  }

  if (game.phase === 'DEALER_TURN') {
    if (player.id !== d.dealerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Đang là lượt Nhà Cái rút hoặc xét bài.' };
    }
    const dealerHand: PlayingCard[] = d.hands[d.dealerId];
    const dealerEval = evaluateXiDachHand(dealerHand);

    if (type === 'hit') {
      if (dealerHand.length >= 5 || dealerEval.category === 'bust') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Nhà Cái không thể rút thêm.' };
      }
      if (d.deckCursor >= d.deck.length) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bộ bài đã hết lá để rút.' };
      }
      dealerHand.push(d.deck[d.deckCursor++]);
      d.lastActionNote = `Nhà Cái vừa rút thêm 1 lá (${dealerHand.length} lá).`;
      return { ok: true, data: { room } };
    }

    if (type === 'settle_all') {
      if (dealerEval.category === 'normal' && dealerEval.score < 15) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: `Nhà Cái mới ${dealerEval.score} điểm — cần đủ 15 điểm mới được xét bài!`,
        };
      }
      settleXiDachAll(d, game, `Nhà Cái mở bài (${evaluateXiDachHand(dealerHand).label}) — đã xét xong toàn bàn!`);
      return { ok: true, data: { room } };
    }

    return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ.' };
  }

  return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ ở pha này.' };
}

export function settleXiDachAll(
  d: Record<string, any>,
  game: GenericGameInternalState,
  note?: string
): void {
  const dealerHand: PlayingCard[] = d.hands[d.dealerId] ?? [];
  const dEv = evaluateXiDachHand(dealerHand);
  for (const pid of d.playerIds as string[]) {
    if (d.playerStatuses[pid] !== 'settled') {
      const res = compareXiDach(dEv, evaluateXiDachHand(d.hands[pid] ?? []));
      d.results[pid] = res;
      d.playerStatuses[pid] = 'settled';
      if (res === 'player_win') {
        d.scores[pid] = (d.scores[pid] ?? 0) + 1;
        d.scores[d.dealerId] = (d.scores[d.dealerId] ?? 0) - 1;
      } else if (res === 'dealer_win') {
        d.scores[pid] = (d.scores[pid] ?? 0) - 1;
        d.scores[d.dealerId] = (d.scores[d.dealerId] ?? 0) + 1;
      }
    }
  }
  d.revealedIds = [d.dealerId, ...(d.playerIds as string[])];
  game.phase = 'SETTLEMENT';
  d.lastActionNote = note ?? `Nhà Cái mở bài (${dEv.label}) — đã xét xong toàn bàn!`;
}

/**
 * Xử lý dọn dẹp khi người chơi rời phòng giữa ván Tiến Lên hoặc Xì Dách
 * để tránh kẹt lượt, kẹt Nhà Cái hoặc lệch chỉ số người chơi.
 * Trả về true nếu phòng phải quay về sảnh vì không đủ người tiếp tục.
 */
export function handleCardGamePlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game;
  if (!game || (game.gameId !== 'tien-len' && game.gameId !== 'xi-dach')) return false;
  const d = game.data as Record<string, any>;

  if (game.gameId === 'tien-len') {
    const seated: string[] = d.seatedIds;
    const oldIdx = seated.indexOf(playerId);
    if (oldIdx === -1) return false;

    const wasActive = d.activePlayerId === playerId;
    d.seatedIds = seated.filter((id) => id !== playerId);
    d.passedIds = (d.passedIds as string[]).filter((id) => id !== playerId);
    d.finishOrder = (d.finishOrder as string[]).filter((id) => id !== playerId);
    delete d.hands[playerId];

    if (d.lastPlay?.playerId === playerId) {
      d.lastPlay = null;
      d.passedIds = [];
    }

    if (d.seatedIds.length < 2) {
      room.game = null;
      room.status = 'lobby';
      return true;
    }

    if (game.phase === 'PLAYING') {
      const activeRemaining = (d.seatedIds as string[]).filter(
        (pid) => !d.finishOrder.includes(pid)
      );
      if (activeRemaining.length <= 1) {
        if (activeRemaining.length === 1) d.finishOrder.push(activeRemaining[0]);
        game.phase = 'GAME_OVER';
        d.lastActionNote = 'Một người chơi đã rời bàn — ván Tiến Lên kết thúc.';
        return false;
      }

      if (wasActive) {
        const eligible = activeRemaining.filter((pid) => !d.passedIds.includes(pid));
        const lastPlayerStillActive = d.lastPlay
          ? activeRemaining.includes(d.lastPlay.playerId)
          : false;
        const shouldClearTable =
          Boolean(d.lastPlay) &&
          (lastPlayerStillActive ? eligible.length <= 1 : eligible.length === 0);

        if (shouldClearTable) {
          const prevOwnerIdx = d.lastPlay ? d.seatedIds.indexOf(d.lastPlay.playerId) : -1;
          d.lastPlay = null;
          d.passedIds = [];
          if (lastPlayerStillActive && eligible[0]) {
            d.activePlayerId = eligible[0];
          } else if (prevOwnerIdx >= 0) {
            let nextLeader = activeRemaining[0];
            for (let step = 1; step <= d.seatedIds.length; step++) {
              const cand = d.seatedIds[(prevOwnerIdx + step) % d.seatedIds.length];
              if (!d.finishOrder.includes(cand)) {
                nextLeader = cand;
                break;
              }
            }
            d.activePlayerId = nextLeader;
          } else {
            d.activePlayerId = activeRemaining[0];
          }
        } else {
          // Chọn đúng người kế tiếp tại vị trí oldIdx trong danh sách mới
          for (let step = 0; step < d.seatedIds.length; step++) {
            const cand = d.seatedIds[(oldIdx + step) % d.seatedIds.length];
            if (!d.finishOrder.includes(cand) && !d.passedIds.includes(cand)) {
              if (d.lastPlay && cand === d.lastPlay.playerId) {
                d.lastPlay = null;
                d.passedIds = [];
              }
              d.activePlayerId = cand;
              break;
            }
          }
        }
        d.lastActionNote = 'Người giữ lượt vừa rời bàn — chuyển lượt cho người kế tiếp.';
      }
    }
    return false;
  }

  // XÌ DÁCH
  if (playerId === d.dealerId) {
    if (game.phase === 'SETTLEMENT') {
      return false;
    }
    // Nhà Cái rời phòng giữa ván -> quay về sảnh để chọn Nhà Cái mới sạch sẽ
    room.game = null;
    room.status = 'lobby';
    return true;
  }

  const pIdx = (d.playerIds as string[]).indexOf(playerId);
  if (pIdx === -1) return false;

  const prevActivePid =
    game.phase === 'PLAYERS_TURN' && d.activeTurnIndex >= 0
      ? d.playerIds[d.activeTurnIndex]
      : null;

  d.playerIds = (d.playerIds as string[]).filter((id) => id !== playerId);
  delete d.hands[playerId];
  delete d.playerStatuses[playerId];
  delete d.results[playerId];
  d.revealedIds = (d.revealedIds as string[]).filter((id) => id !== playerId);

  if (d.playerIds.length === 0) {
    room.game = null;
    room.status = 'lobby';
    return true;
  }

  if (game.phase === 'PLAYERS_TURN') {
    if (prevActivePid === playerId) {
      const nextIdx = (d.playerIds as string[]).findIndex(
        (id) => d.playerStatuses[id] === 'waiting'
      );
      if (nextIdx === -1) {
        d.activeTurnIndex = -1;
        game.phase = 'DEALER_TURN';
        d.lastActionNote = 'Nhà Con vừa rời bàn — chuyển sang lượt Nhà Cái.';
      } else {
        d.activeTurnIndex = nextIdx;
        d.playerStatuses[d.playerIds[nextIdx]] = 'playing';
        d.lastActionNote = 'Nhà Con vừa rời bàn — chuyển lượt cho nhà kế tiếp.';
      }
    } else if (prevActivePid) {
      // Giữ đúng người đang rút bài nếu người đứng trước họ rời phòng
      const newIdx = (d.playerIds as string[]).indexOf(prevActivePid);
      d.activeTurnIndex = newIdx >= 0 ? newIdx : 0;
    }
  }

  return false;
}

function advanceTienLenTurn(room: RoomInternal, d: Record<string, any>) {
  const seated: string[] = d.seatedIds;
  const activeRemaining = seated.filter((pid) => !d.finishOrder.includes(pid));
  if (activeRemaining.length <= 1) {
    if (activeRemaining.length === 1) d.finishOrder.push(activeRemaining[0]);
    room.game!.phase = 'GAME_OVER';
    return;
  }

  const curIdx = seated.indexOf(d.activePlayerId);
  const eligibleInRound = activeRemaining.filter((pid) => !d.passedIds.includes(pid));
  const lastPlayerStillActive = d.lastPlay
    ? activeRemaining.includes(d.lastPlay.playerId)
    : false;

  // Phân biệt người đánh bộ cuối vẫn còn bài với người đã hết bài:
  // - Nếu người đánh cuối còn bài: dọn bàn khi chỉ còn 1 người chưa bỏ lượt (chính họ).
  // - Nếu người đánh cuối ĐÃ hết bài: chỉ dọn bàn khi TẤT CẢ người còn bài đều đã bỏ lượt (eligible === 0),
  //   để người chưa phản hồi (VD: C sau khi B bỏ lượt) vẫn có quyền chặn hoặc bỏ lượt!
  if (d.lastPlay && (lastPlayerStillActive ? eligibleInRound.length <= 1 : eligibleInRound.length === 0)) {
    let winnerId: string;
    if (lastPlayerStillActive) {
      winnerId = eligibleInRound[0] ?? d.lastPlay.playerId;
    } else {
      // Người hưởng sái: người còn bài đứng kế tiếp sau người vừa hết bài theo vòng đánh
      const finishedIdx = seated.indexOf(d.lastPlay.playerId);
      winnerId = activeRemaining[0];
      if (finishedIdx >= 0) {
        for (let step = 1; step <= seated.length; step++) {
          const cand = seated[(finishedIdx + step) % seated.length];
          if (!d.finishOrder.includes(cand)) {
            winnerId = cand;
            break;
          }
        }
      }
    }
    d.lastPlay = null;
    d.passedIds = [];
    d.activePlayerId = winnerId;
    return;
  }

  for (let step = 1; step <= seated.length; step++) {
    const cand = seated[(curIdx + step) % seated.length];
    if (!d.finishOrder.includes(cand) && !d.passedIds.includes(cand)) {
      if (d.lastPlay && cand === d.lastPlay.playerId) {
        // Quay lại đúng người đánh cuối -> dọn bàn mở vòng mới
        d.lastPlay = null;
        d.passedIds = [];
      }
      d.activePlayerId = cand;
      return;
    }
  }
}

function advanceXiDachPlayerTurn(d: Record<string, any>, game: GenericGameInternalState) {
  const nextIdx = (d.playerIds as string[]).findIndex(
    (id, i) => i > d.activeTurnIndex && d.playerStatuses[id] === 'waiting'
  );
  if (nextIdx === -1) {
    d.activeTurnIndex = -1;
    game.phase = 'DEALER_TURN';
    d.lastActionNote = 'Các Nhà Con đã xong — tới lượt Nhà Cái rút hoặc xét bài!';
  } else {
    d.activeTurnIndex = nextIdx;
    d.playerStatuses[d.playerIds[nextIdx]] = 'playing';
  }
}

export function buildCardGameView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  playerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as Record<string, any>;
  const basePublic = {
    gameId: game.gameId,
    phase: game.phase,
    paused: game.paused,
    roundNumber: d.roundNumber,
    lastActionNote: d.lastActionNote,
  };

  if (game.gameId === 'tien-len') {
    const cardCounts: Record<string, number> = {};
    for (const pid of d.seatedIds as string[]) {
      cardCounts[pid] = (d.hands[pid] as PlayingCard[])?.length ?? 0;
    }
    const isSeated = (d.seatedIds as string[]).includes(playerId);
    return {
      public: {
        ...basePublic,
        seatedIds: d.seatedIds,
        cardCounts,
        activePlayerId: d.activePlayerId,
        lastPlay: d.lastPlay,
        passedIds: d.passedIds,
        finishOrder: d.finishOrder,
      },
      private: {
        myHand: isSeated ? (d.hands[playerId] ?? []) : [],
        isMyTurn: game.phase === 'PLAYING' && d.activePlayerId === playerId,
        isSeated,
        waitingNextRound: !isSeated,
      },
    };
  }

  // XÌ DÁCH — bài úp của các nhà khác tuyệt đối KHÔNG gửi xuống client trước SETTLEMENT
  const allSeated = [d.dealerId, ...(d.playerIds as string[])];
  const cardCounts: Record<string, number> = {};
  const revealedHands: Record<string, { cards: PlayingCard[]; eval: XiDachEval }> = {};

  for (const pid of allSeated) {
    const h = (d.hands[pid] as PlayingCard[]) ?? [];
    cardCounts[pid] = h.length;
    if ((d.revealedIds as string[]).includes(pid)) {
      revealedHands[pid] = { cards: h, eval: evaluateXiDachHand(h) };
    }
  }

  const isSeated = allSeated.includes(playerId);
  const myHand: PlayingCard[] = isSeated ? (d.hands[playerId] ?? []) : [];
  const myEval = myHand.length > 0 ? evaluateXiDachHand(myHand) : null;
  const activePlayerId =
    game.phase === 'PLAYERS_TURN'
      ? d.playerIds[d.activeTurnIndex]
      : game.phase === 'DEALER_TURN'
        ? d.dealerId
        : null;

  return {
    public: {
      ...basePublic,
      dealerId: d.dealerId,
      playerIds: d.playerIds,
      cardCounts,
      playerStatuses: d.playerStatuses,
      activePlayerId,
      revealedHands,
      results: game.phase === 'SETTLEMENT' ? d.results : {},
      scores: d.scores,
    },
    private: {
      myHand,
      myEval,
      isDealer: playerId === d.dealerId,
      isMyTurn: activePlayerId === playerId,
      isSeated,
      waitingNextRound: !isSeated,
    },
  };
}
