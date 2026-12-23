import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export interface BluffCard {
  id: string;
  rank: number; // 1 (A), 2..10, 11 (J), 12 (Q), 13 (K)
  suit: number; // 0: ♠, 1: ♣, 2: ♦, 3: ♥
}

const RANK_LABELS: Record<number, string> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

const SUIT_CODES = ['S', 'C', 'D', 'H'];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function createStandardDeck(): BluffCard[] {
  const deck: BluffCard[] = [];
  for (let rank = 1; rank <= 13; rank++) {
    for (let suit = 0; suit < 4; suit++) {
      deck.push({
        id: `${RANK_LABELS[rank]}${SUIT_CODES[suit]}`,
        rank,
        suit,
      });
    }
  }
  return shuffle(deck);
}

function sortBluffHand(hand: BluffCard[]): BluffCard[] {
  return [...hand].sort((a, b) => (a.rank !== b.rank ? a.rank - b.rank : a.suit - b.suit));
}

function nextSeated(seatedIds: string[], currentId: string): string {
  if (seatedIds.length === 0) return currentId;
  const idx = seatedIds.indexOf(currentId);
  return seatedIds[((idx >= 0 ? idx : 0) + 1) % seatedIds.length];
}

function nextRank(rank: number): number {
  return rank >= 13 ? 1 : rank + 1;
}

export function initTinHayXaoGame(room: RoomInternal, roundNumber = 1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = connected.slice(0, 8);
  const seatedIds = seated.map((p) => p.id);

  room.players.forEach((p) => {
    p.participating = seatedIds.includes(p.id);
  });

  const deck = createStandardDeck();
  const hands: Record<string, BluffCard[]> = {};
  for (const pid of seatedIds) hands[pid] = [];

  deck.forEach((card, idx) => {
    const pid = seatedIds[idx % seatedIds.length];
    hands[pid].push(card);
  });
  for (const pid of seatedIds) {
    hands[pid] = sortBluffHand(hands[pid]);
  }

  const firstPlayer = seated[0];
  return {
    gameId: 'tin-hay-xao',
    phase: 'PLAYING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: {
      roundNumber,
      seatedIds,
      hands,
      pile: [] as BluffCard[],
      expectedRank: 1, // Bắt đầu từ lá A
      activePlayerId: seatedIds[0],
      challengerId: null as string | null,
      // Bí mật: không bao giờ gửi lastPlay.cards xuống client khi còn ở pha CHALLENGE
      lastPlay: null as null | {
        playerId: string;
        claimedRank: number;
        cards: BluffCard[];
      },
      // Công khai sau khi có người bấm "Xạo nha!"
      revealedChallenge: null as null | {
        accuserId: string;
        targetId: string;
        claimedRank: number;
        cards: BluffCard[];
        wasBluff: boolean;
        loserId: string;
        pileSize: number;
        nextTurnId: string;
      },
      winnerId: null as string | null,
      lastActionNote: `Mở bàn! ${firstPlayer?.name ?? ''} đánh trước và tuyên bố lá A.`,
    },
  };
}

export function handleTinHayXaoAction(
  room: RoomInternal,
  player: RoomPlayerInternal,
  type: string,
  payload: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const game = room.game;
  if (!game || game.gameId !== 'tin-hay-xao') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Không ở trong ván Tin Hay Xạo?.' };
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
    if (room.players.filter((p) => p.connected).length < 3) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 3 người để chơi Tin Hay Xạo?.' };
    }
    room.game = initTinHayXaoGame(room, (d.roundNumber ?? 1) + 1);
    return { ok: true, data: { room } };
  }

  if (!isSeated && type !== 'continue_after_reveal') {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang xem ván này, ván sau nhập cuộc nha!' };
  }

  // 1. Pha PLAYING: người giữ lượt úp 1–4 lá và tuyên bố theo expectedRank
  if (type === 'play_bluff') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hiện không phải pha úp bài.' };
    }
    if (d.activePlayerId !== player.id) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const rawIds = Array.isArray(payload.cardIds) ? payload.cardIds : [];
    const cardIds = [...new Set(rawIds.filter((id): id is string => typeof id === 'string'))];
    if (cardIds.length < 1 || cardIds.length > 4) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Chọn từ 1 đến 4 lá để úp xuống bàn.' };
    }

    const myHand = d.hands[player.id] as BluffCard[];
    const chosen: BluffCard[] = [];
    for (const cid of cardIds) {
      const card = myHand.find((c) => c.id === cid);
      if (!card) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Có lá bài không nằm trên tay bạn.' };
      }
      chosen.push(card);
    }

    const chosenSet = new Set(cardIds);
    d.hands[player.id] = myHand.filter((c) => !chosenSet.has(c.id));
    (d.pile as BluffCard[]).push(...chosen);
    d.lastPlay = {
      playerId: player.id,
      claimedRank: d.expectedRank,
      cards: chosen,
    };
    d.revealedChallenge = null;

    const challengerId = nextSeated(seatedIds, player.id);
    d.challengerId = challengerId;
    d.trustedIds = [];
    game.phase = 'CHALLENGE';
    const emptyNote = d.hands[player.id].length === 0 ? ' (đã đánh hết bài trên tay!)' : '';
    d.lastActionNote = `${player.name} úp ${chosen.length} lá và nói là ${chosen.length} lá ${RANK_LABELS[d.expectedRank]}${emptyNote} — cả bàn tin hay hô “Xạo nha!”?`;
    return { ok: true, data: { room } };
  }

  // 2. Pha CHALLENGE: CẢ BÀN (trừ người vừa đánh) đều có quyền bấm "Tin" hoặc hô "Xạo nha!" (ai hô trước server nhận trước)
  if (type === 'trust' || type === 'call_bluff') {
    if (game.phase !== 'CHALLENGE') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Đã qua pha bắt xạo rồi.' };
    }
    const lastPlay = d.lastPlay as { playerId: string; claimedRank: number; cards: BluffCard[] } | null;
    if (!lastPlay) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không có lượt bài nào để kiểm tra.' };
    }
    if (player.id === lastPlay.playerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn vừa úp bài, hãy chờ cả bàn quyết định Tin hay Xạo!' };
    }

    const targetHand = (d.hands[lastPlay.playerId] as BluffCard[]) ?? [];
    const targetName = room.players.find((p) => p.id === lastPlay.playerId)?.name ?? 'Người đánh';
    const nextInOrder = nextSeated(seatedIds, lastPlay.playerId);

    if (type === 'trust') {
      if (!Array.isArray(d.trustedIds)) d.trustedIds = [];
      if (!d.trustedIds.includes(player.id)) {
        d.trustedIds.push(player.id);
      }
      const eligibleOthers = seatedIds.filter(
        (id) => id !== lastPlay.playerId && room.players.some((p) => p.id === id && p.connected)
      );
      const everyoneTrusted =
        eligibleOthers.length === 0 || eligibleOthers.every((id) => d.trustedIds.includes(id));

      if (!everyoneTrusted) {
        d.lastActionNote = `${player.name} chọn Tin (${d.trustedIds.length}/${eligibleOthers.length}) — các bạn khác vẫn có thể hô “Xạo nha!”`;
        return { ok: true, data: { room } };
      }

      // Cả bàn đều Tin: nếu người đánh đã hết sạch bài -> thắng ngay!
      if (targetHand.length === 0) {
        game.phase = 'GAME_OVER';
        d.winnerId = lastPlay.playerId;
        d.trustedIds = [];
        d.lastActionNote = `Cả bàn chọn Tin — ${targetName} hết sạch bài và thắng ván!`;
        return { ok: true, data: { room } };
      }

      d.expectedRank = nextRank(d.expectedRank);
      d.activePlayerId = nextInOrder;
      d.challengerId = null;
      d.trustedIds = [];
      game.phase = 'PLAYING';
      const nextName = room.players.find((p) => p.id === nextInOrder)?.name ?? '';
      d.lastActionNote = `Cả bàn chọn Tin! Tới lượt ${nextName} tuyên bố lá ${RANK_LABELS[d.expectedRank]}.`;
      return { ok: true, data: { room } };
    }

    // Ai bấm "Xạo nha!" đầu tiên -> mở mặt các lá vừa úp ngay lập tức!
    const wasBluff = lastPlay.cards.some((c) => c.rank !== lastPlay.claimedRank);
    const pileCards = d.pile as BluffCard[];
    const pileSize = pileCards.length;
    const loserId = wasBluff ? lastPlay.playerId : player.id;
    d.hands[loserId] = sortBluffHand([...(d.hands[loserId] as BluffCard[]), ...pileCards]);
    d.pile = [];
    d.lastPlay = null;
    d.challengerId = null;
    d.trustedIds = [];

    // Nếu người đánh nói THẬT (wasBluff === false) và đã hết bài -> THẮNG NGAY!
    if (!wasBluff && (d.hands[lastPlay.playerId] as BluffCard[]).length === 0) {
      d.revealedChallenge = {
        accuserId: player.id,
        targetId: lastPlay.playerId,
        claimedRank: lastPlay.claimedRank,
        cards: lastPlay.cards,
        wasBluff: false,
        loserId: player.id,
        pileSize,
        nextTurnId: nextInOrder,
      };
      game.phase = 'GAME_OVER';
      d.winnerId = lastPlay.playerId;
      d.lastActionNote = `${targetName} nói THẬT! ${player.name} bắt sai ôm ${pileSize} lá — ${targetName} thắng ván!`;
      return { ok: true, data: { room } };
    }

    const nextTurnId = nextInOrder;
    d.revealedChallenge = {
      accuserId: player.id,
      targetId: lastPlay.playerId,
      claimedRank: lastPlay.claimedRank,
      cards: lastPlay.cards,
      wasBluff,
      loserId,
      pileSize,
      nextTurnId,
    };
    game.phase = 'REVEAL';
    d.lastActionNote = wasBluff
      ? `Bắt trúng phóc! ${targetName} nói XẠO nên ôm trọn ${pileSize} lá giữa bàn!`
      : `Ôi không! ${targetName} nói THẬT — ${player.name} bắt sai phải ôm ${pileSize} lá!`;
    return { ok: true, data: { room } };
  }

  // 3. Pha REVEAL -> chuyển sang lượt mới
  if (type === 'continue_after_reveal') {
    if (game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở pha mở bài.' };
    }
    const rev = d.revealedChallenge;
    const allowed =
      player.id === room.hostId ||
      player.id === rev?.nextTurnId ||
      player.id === rev?.accuserId;
    if (!allowed) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người giữ lượt hoặc chủ bàn bấm tiếp tục.' };
    }
    d.activePlayerId = seatedIds.includes(rev?.nextTurnId) ? rev.nextTurnId : seatedIds[0];
    d.expectedRank = nextRank(d.expectedRank);
    d.revealedChallenge = null;
    game.phase = 'PLAYING';
    const nextName = room.players.find((p) => p.id === d.activePlayerId)?.name ?? '';
    d.lastActionNote = `Vòng mới! Tới lượt ${nextName} tuyên bố lá ${RANK_LABELS[d.expectedRank]}.`;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Tin Hay Xạo?.' };
}

export function handleTinHayXaoPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'tin-hay-xao') return false;
  const d = game.data as Record<string, any>;
  const seatedIds = d.seatedIds as string[];
  if (!seatedIds.includes(playerId)) return false;

  const nextAfterLeft = nextSeated(seatedIds, playerId);
  delete d.hands[playerId];
  d.seatedIds = seatedIds.filter((id) => id !== playerId);

  if (d.seatedIds.length < 2) {
    if (game.phase !== 'GAME_OVER' && d.seatedIds.length === 1) {
      game.phase = 'GAME_OVER';
      d.winnerId = d.seatedIds[0];
      d.lastActionNote = 'Không đủ người tiếp tục — ván Tin Hay Xạo? kết thúc.';
      return false;
    }
    room.game = null;
    room.status = 'lobby';
    return true;
  }

  if (game.phase === 'CHALLENGE') {
    d.trustedIds = Array.isArray(d.trustedIds)
      ? (d.trustedIds as string[]).filter((id) => id !== playerId)
      : [];
    if (d.lastPlay?.playerId === playerId) {
      // Người vừa úp bài rời phòng -> dọn pha CHALLENGE sang lượt người kế tiếp
      d.lastPlay = null;
      d.challengerId = null;
      d.trustedIds = [];
      d.activePlayerId = d.seatedIds.includes(nextAfterLeft) ? nextAfterLeft : d.seatedIds[0];
      game.phase = 'PLAYING';
    } else {
      if (d.challengerId === playerId) {
        d.challengerId = d.seatedIds.includes(nextAfterLeft) ? nextAfterLeft : d.seatedIds[0];
        if (d.challengerId === d.lastPlay?.playerId) {
          d.challengerId = nextSeated(d.seatedIds, d.lastPlay.playerId);
        }
      }
      // Tính lại danh sách những người còn lại cần xác nhận Tin; nếu tất cả đã Tin thì tự giải quyết ngay!
      const lastPlayerId = d.lastPlay?.playerId as string | undefined;
      if (lastPlayerId) {
        const remainingCheckers = (d.seatedIds as string[]).filter((id) => id !== lastPlayerId);
        const allRemainingTrusted =
          remainingCheckers.length > 0 &&
          remainingCheckers.every((id) => (d.trustedIds as string[]).includes(id));
        if (allRemainingTrusted) {
          if (((d.hands[lastPlayerId] as BluffCard[])?.length ?? 1) === 0) {
            game.phase = 'GAME_OVER';
            d.winnerId = lastPlayerId;
            d.challengerId = null;
            d.trustedIds = [];
            d.lastActionNote = 'Tất cả người còn lại đã chọn Tin — người vừa xả hết bài chiến thắng!';
          } else {
            const nextInOrder = nextSeated(d.seatedIds as string[], lastPlayerId);
            d.expectedRank = nextRank(d.expectedRank);
            d.activePlayerId = nextInOrder;
            d.challengerId = null;
            d.trustedIds = [];
            game.phase = 'PLAYING';
            const nextName = room.players.find((p) => p.id === nextInOrder)?.name ?? '';
            d.lastActionNote = `Tất cả người còn lại đã chọn Tin! Tới lượt ${nextName} tuyên bố lá ${RANK_LABELS[d.expectedRank as keyof typeof RANK_LABELS]}.`;
          }
        }
      }
    }
  } else if (game.phase === 'PLAYING' && d.activePlayerId === playerId) {
    d.activePlayerId = d.seatedIds.includes(nextAfterLeft) ? nextAfterLeft : d.seatedIds[0];
  } else if (game.phase === 'REVEAL' && d.revealedChallenge?.nextTurnId === playerId) {
    d.revealedChallenge.nextTurnId = d.seatedIds.includes(nextAfterLeft) ? nextAfterLeft : d.seatedIds[0];
  }

  return false;
}

export function skipTinHayXaoStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'tin-hay-xao') return;
  const d = game.data as Record<string, any>;
  if (game.phase === 'PLAYING') {
    const curId = d.activePlayerId as string;
    const hand = (d.hands[curId] as BluffCard[]) ?? [];
    if (hand.length > 0) {
      const [first, ...rest] = hand;
      d.hands[curId] = rest;
      (d.pile as BluffCard[]).push(first);
      d.lastPlay = { playerId: curId, claimedRank: d.expectedRank, cards: [first] };
      d.challengerId = nextSeated(d.seatedIds, curId);
      game.phase = 'CHALLENGE';
      d.lastActionNote = 'Chủ bàn bỏ qua lượt bị kẹt (tự úp 1 lá).';
    }
  } else if (game.phase === 'CHALLENGE') {
    const targetId = d.lastPlay?.playerId;
    if (targetId && ((d.hands[targetId] as BluffCard[])?.length ?? 1) === 0) {
      game.phase = 'GAME_OVER';
      d.winnerId = targetId;
    } else {
      d.expectedRank = nextRank(d.expectedRank);
      d.activePlayerId = d.challengerId ?? d.seatedIds[0];
      d.challengerId = null;
      game.phase = 'PLAYING';
    }
    d.lastActionNote = 'Chủ bàn bỏ qua lượt kiểm tra (mặc định Tin).';
  } else if (game.phase === 'REVEAL') {
    d.activePlayerId = d.seatedIds.includes(d.revealedChallenge?.nextTurnId)
      ? d.revealedChallenge.nextTurnId
      : d.seatedIds[0];
    d.expectedRank = nextRank(d.expectedRank);
    d.revealedChallenge = null;
    game.phase = 'PLAYING';
  }
}

export function buildTinHayXaoView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  playerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as Record<string, any>;
  const seatedIds = d.seatedIds as string[];
  const cardCounts: Record<string, number> = {};
  for (const pid of seatedIds) {
    cardCounts[pid] = ((d.hands[pid] as BluffCard[]) ?? []).length;
  }

  const isSeated = seatedIds.includes(playerId);
  const myHand: BluffCard[] = isSeated ? ((d.hands[playerId] as BluffCard[]) ?? []) : [];

  // Chỉ công bố thông tin tuyên bố (KHÔNG bao giờ lộ mặt bài của lastPlay!)
  const publicClaim = d.lastPlay
    ? {
        playerId: d.lastPlay.playerId,
        claimedRank: d.lastPlay.claimedRank,
        claimedRankLabel: RANK_LABELS[d.lastPlay.claimedRank],
        count: (d.lastPlay.cards as BluffCard[]).length,
      }
    : null;

  return {
    public: {
      gameId: 'tin-hay-xao',
      phase: game.phase,
      paused: game.paused,
      roundNumber: d.roundNumber,
      seatedIds,
      cardCounts,
      pileCount: (d.pile as BluffCard[]).length,
      expectedRank: d.expectedRank,
      expectedRankLabel: RANK_LABELS[d.expectedRank],
      activePlayerId: d.activePlayerId,
      challengerId: d.challengerId,
      trustedIds: Array.isArray(d.trustedIds) ? d.trustedIds : [],
      publicClaim,
      revealedChallenge: d.revealedChallenge,
      winnerId: d.winnerId,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isSeated,
      myHand,
      isMyTurn: game.phase === 'PLAYING' && d.activePlayerId === playerId,
      isMyChallenge:
        game.phase === 'CHALLENGE' &&
        isSeated &&
        Boolean(d.lastPlay) &&
        d.lastPlay.playerId !== playerId,
      hasTrusted: Array.isArray(d.trustedIds) && d.trustedIds.includes(playerId),
      waitingNextRound: !isSeated,
    },
  };
}
