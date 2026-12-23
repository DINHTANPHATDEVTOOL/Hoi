import crypto from 'node:crypto';
import type {
  ActionResult,
  GameId,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';
import {
  ANONYMOUS_BOX_SUGGESTIONS,
  HOW_WELL_QUESTIONS,
  MOST_LIKELY_PROMPTS,
  ODD_ONE_OUT_PAIRS,
  PICK_DONT_DODGE_ITEMS,
  TEAM_CIPHER_WORDS,
  TRIP_MISSIONS_DECK,
  UNTOLD_CARDS,
} from './data/gameDecks.js';
import {
  buildCardGameView,
  handleCardGameAction,
  handleCardGamePlayerLeft,
  initCardGame,
  settleXiDachAll,
} from './cardGames.js';
import {
  buildDoiSacView,
  handleDoiSacAction,
  handleDoiSacPlayerLeft,
  initDoiSacGame,
  skipDoiSacStuckTurn,
} from './doiSacGame.js';
import {
  buildTinHayXaoView,
  handleTinHayXaoAction,
  handleTinHayXaoPlayerLeft,
  initTinHayXaoGame,
  skipTinHayXaoStuckTurn,
} from './tinHayXaoGame.js';
import {
  buildAiLaThuPhamView,
  handleAiLaThuPhamAction,
  handleAiLaThuPhamPlayerLeft,
  initAiLaThuPhamGame,
  skipAiLaThuPhamStuckTurn,
} from './aiLaThuPhamGame.js';
import {
  buildMatThuView,
  handleMatThuAction,
  handleMatThuPlayerLeft,
  initMatThuGame,
  skipMatThuStuckTurn,
} from './matThuGame.js';
import {
  buildMaSoiView,
  handleMaSoiAction,
  handleMaSoiPlayerLeft,
  initMaSoiGame,
  skipMaSoiStuckTurn,
} from './maSoiGame.js';
import {
  buildUaVeView,
  handleUaVeAction,
  handleUaVePlayerLeft,
  initUaVeGame,
  skipUaVeStuckTurn,
} from './uaVeGiVayGame.js';
import {
  buildMeoQuayView,
  handleMeoQuayAction,
  handleMeoQuayPlayerLeft,
  initMeoQuayGame,
  skipMeoQuayStuckTurn,
} from './meoQuayGame.js';
import {
  buildLuNgonTuView,
  handleLuNgonTuAction,
  handleLuNgonTuPlayerLeft,
  initLuNgonTuGame,
  skipLuNgonTuStuckTurn,
} from './luNgonTuGame.js';
import {
  buildCaDaoView,
  handleCaDaoAction,
  handleCaDaoPlayerLeft,
  initCaDaoGame,
  skipCaDaoStuckTurn,
} from './caDaoTucNguGame.js';
import {
  buildCungTaoView,
  buildDienToiBenView,
  buildKhongPhaiView,
  handleCungTaoAction,
  handleDienToiBenAction,
  handleKhongPhaiAction,
  handlePartyVoicePlayerLeft,
  initCungTaoGame,
  initDienToiBenGame,
  initKhongPhaiGame,
  skipPartyVoiceStuckTurn,
} from './partyVoiceGames.js';
import {
  buildNoiLienCoiView,
  handleNoiLienCoiAction,
  handleNoiLienCoiPlayerLeft,
  initNoiLienCoiGame,
  skipNoiLienCoiStuckTurn,
} from './noiLienCoiGame.js';
import {
  buildChotDonView,
  createChotDonState,
  handleChotDonAction,
  handleChotDonPlayerLeft,
  skipChotDonStuckTurn,
} from './chotDonGame.js';
import {
  buildGianhMicView,
  createGianhMicState,
  handleGianhMicAction,
  handleGianhMicPlayerLeft,
  skipGianhMicStuckTurn,
} from './gianhMicGame.js';
import {
  buildNhiemVuTrongBanView,
  createNhiemVuTrongBanState,
  handleNhiemVuTrongBanAction,
  handleNhiemVuTrongBanPlayerLeft,
} from './nhiemVuTrongBanGame.js';
import {
  buildCaNguaView,
  createCaNguaState,
  handleCaNguaAction,
  handleCaNguaPlayerLeft,
} from './coCaNguaGame.js';
import {
  buildTyPhuView,
  createTyPhuState,
  handleTyPhuAction,
  handleTyPhuPlayerLeft,
} from './coTyPhuGame.js';

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function activeParticipatingIds(room: RoomInternal): string[] {
  return room.players.filter((p) => p.connected && p.participating).map((p) => p.id);
}

function admitLateJoiners(room: RoomInternal, queue?: string[]) {
  room.players.forEach((p) => {
    if (p.connected && !p.participating) {
      p.participating = true;
      if (queue && !queue.includes(p.id)) {
        queue.push(p.id);
      }
    }
  });
}

export function initExtraGame(
  gameId: Exclude<GameId, 'truth-or-dare'>,
  room: RoomInternal
): GenericGameInternalState {
  const playerIds = room.players.filter((p) => p.connected).map((p) => p.id);

  switch (gameId) {
    case 'tien-len':
    case 'xi-dach': {
      return initCardGame(gameId, room);
    }

    case 'doi-sac': {
      return initDoiSacGame(room);
    }

    case 'tin-hay-xao': {
      return initTinHayXaoGame(room);
    }

    case 'ai-la-thu-pham': {
      return initAiLaThuPhamGame(room);
    }

    case 'mat-thu-quan-nho': {
      return initMatThuGame(room);
    }

    case 'dem-o-hoi': {
      return initMaSoiGame(room);
    }

    case 'ua-ve-gi-vay': {
      return initUaVeGame(room);
    }

    case 'meo-quay': {
      return initMeoQuayGame(room);
    }

    case 'lu-ngon-tu': {
      return initLuNgonTuGame(room);
    }

    case 'ca-dao-tuc-ngu': {
      return initCaDaoGame(room);
    }

    case 'khong-phai-tai-tao': {
      return initKhongPhaiGame(room);
    }

    case 'dien-toi-ben': {
      return initDienToiBenGame(room);
    }

    case 'cung-tao-khong': {
      return initCungTaoGame(room);
    }

    case 'noi-lien-coi': {
      return initNoiLienCoiGame(room);
    }

    case 'chot-don-cai-nay': {
      return createChotDonState(room);
    }

    case 'gianh-mic-di': {
      return createGianhMicState(room);
    }

    case 'nhiem-vu-trong-ban': {
      return createNhiemVuTrongBanState(room);
    }

    case 'co-ca-ngua': {
      return createCaNguaState(room);
    }

    case 'co-ty-phu': {
      return createTyPhuState(room);
    }

    case 'most-likely': {
      const cnt = Math.max(4, Math.min(20, Number(room.gameSettings?.roundCount) || 8));
      const prompts = shuffle(MOST_LIKELY_PROMPTS).slice(0, cnt);
      return {
        gameId,
        phase: 'VOTING',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          round: 1,
          totalRounds: prompts.length,
          prompts,
          votes: {} as Record<string, string>,
          receivedCounts: {} as Record<string, number>,
          majorityHits: {} as Record<string, number>,
        },
      };
    }

    case 'how-well': {
      const questions = shuffle(HOW_WELL_QUESTIONS);
      // Số vòng PHẢI là bội số của số người chơi để mọi người có đúng số lượt làm nhân vật chính bằng nhau (công bằng điểm số 100%)
      const mult = playerIds.length <= 3 ? 2 : 1;
      const totalRounds = Math.min(questions.length, Math.max(playerIds.length, playerIds.length * mult));
      return {
        gameId,
        phase: 'ANSWERING',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          matchId: `hw-${crypto.randomBytes(4).toString('hex')}`,
          round: 1,
          totalRounds,
          questions: questions.slice(0, totalRounds),
          turnQueue: [...playerIds],
          spotlightIndex: 0,
          answers: {} as Record<string, number>,
          scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
        },
      };
    }

    case 'two-truths': {
      return {
        gameId,
        phase: 'WRITING',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          round: 1,
          totalRounds: playerIds.length,
          turnQueue: [...playerIds],
          turnIndex: 0,
          shuffledStatements: [] as string[],
          shuffledLieIndex: -1,
          votes: {} as Record<string, number>,
          scores: Object.fromEntries(playerIds.map((id) => [id, 0])),
        },
      };
    }

    case 'anonymous-box': {
      return {
        gameId,
        phase: 'COMPOSING',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          notes: [] as Array<{
            id: string;
            authorId: string;
            targetName: string | null;
            content: string;
          }>,
          readingOrder: [] as string[],
          currentIndex: 0,
          openedCount: 0,
          suggestions: ANONYMOUS_BOX_SUGGESTIONS,
        },
      };
    }

    case 'untold-stories': {
      const deck = [...UNTOLD_CARDS];
      return {
        gameId,
        phase: 'STORY_TURN',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          layer: 1 as 1 | 2 | 3,
          turnQueue: [...playerIds],
          turnIndex: 0,
          usedCardIds: [deck[0].id],
          currentCard: deck[0],
          turnsShared: 0,
        },
      };
    }

    case 'team-cipher': {
      const shuffledIds = shuffle(playerIds);
      const teamA: string[] = [];
      const teamB: string[] = [];
      shuffledIds.forEach((id, i) => (i % 2 === 0 ? teamA.push(id) : teamB.push(id)));
      return {
        gameId,
        phase: 'TEAM_SETUP',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          teamA,
          teamB,
          scores: { A: 0, B: 0 },
          activeTeam: 'A' as 'A' | 'B',
          describerIdxA: 0,
          describerIdxB: 0,
          turnNumber: 1,
          totalTurns: 4,
          mode: 'verbal' as 'verbal' | 'gesture',
          wordPool: shuffle(TEAM_CIPHER_WORDS),
          wordCursor: 0,
          currentWord: null as { word: string; forbidden: [string, string, string] } | null,
          skipsLeft: 2,
          turnResults: [] as Array<{ word: string; status: 'correct' | 'skipped' }>,
        },
      };
    }

    case 'odd-one-out': {
      const pair = ODD_ONE_OUT_PAIRS[crypto.randomInt(0, ODD_ONE_OUT_PAIRS.length)];
      const impostorCount = playerIds.length >= 7 ? 2 : 1;
      const impostorIds = shuffle(playerIds).slice(0, impostorCount);
      return {
        gameId,
        phase: 'ROLE_REVEAL',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          pair,
          impostorIds,
          aliveIds: [...playerIds],
          ackedIds: [] as string[],
          describeOrder: shuffle(playerIds),
          describeIndex: 0,
          speakCycleCount: 0,
          voteCallVotes: {} as Record<string, 'yes' | 'no'>,
          voteCallProposerId: null as string | null,
          lastConsensusNote: null as string | null,
          votes: {} as Record<string, string>,
          lastVoteSummary: null as {
            eliminatedId: string | null;
            skipCount: number;
            maxPlayerVotes: number;
            reason: 'eliminated' | 'skip_wins_or_tie' | 'player_tie' | 'no_votes';
            tally: Record<string, number>;
          } | null,
          lastEliminatedId: null as string | null,
          winner: null as 'civilians' | 'impostors' | null,
          roundNumber: 1,
        },
      };
    }

    case 'pick-dont-dodge': {
      const cnt = Math.max(4, Math.min(20, Number(room.gameSettings?.roundCount) || 6));
      const items = shuffle(PICK_DONT_DODGE_ITEMS).slice(0, cnt);
      return {
        gameId,
        phase: 'CHOOSING',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          round: 1,
          totalRounds: items.length,
          items,
          choices: {} as Record<string, 'A' | 'B'>,
          minorityCounts: {} as Record<string, number>,
        },
      };
    }

    case 'trip-missions': {
      const deck = shuffle(TRIP_MISSIONS_DECK);
      let cursor = 0;
      const missionsByPlayer: Record<
        string,
        Array<{ id: string; text: string; done: boolean; verified: boolean }>
      > = {};
      const rerollsLeft: Record<string, number> = {};
      playerIds.forEach((id) => {
        missionsByPlayer[id] = [0, 1].map((k) => {
          const text = deck[cursor % deck.length];
          cursor += 1;
          return { id: `M_${id}_${k}`, text, done: false, verified: false };
        });
        rerollsLeft[id] = 1;
      });
      return {
        gameId,
        phase: 'ACTIVE_TRIP',
        paused: false,
        endsAt: null,
        pausedRemainingMs: null,
        data: {
          missionsByPlayer,
          rerollsLeft,
          deck,
          deckCursor: cursor,
          revealOrder: [...playerIds],
          revealIndex: 0,
          verifiedBy: {} as Record<string, string[]>,
        },
      };
    }
  }
}

export function handleExtraGameAction(
  room: RoomInternal,
  player: RoomPlayerInternal,
  type: string,
  payload: Record<string, unknown> = {}
): ActionResult<{ room: RoomInternal }> {
  const game = room.game;
  if (!game || game.gameId === 'truth-or-dare') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Trò chơi không khớp.' };
  }
  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (game.gameId === 'tien-len' || game.gameId === 'xi-dach') {
    return handleCardGameAction(room, player, type, payload);
  }
  if (game.gameId === 'doi-sac') {
    return handleDoiSacAction(room, player, type, payload);
  }
  if (game.gameId === 'tin-hay-xao') {
    return handleTinHayXaoAction(room, player, type, payload);
  }
  if (game.gameId === 'ai-la-thu-pham') {
    return handleAiLaThuPhamAction(room, game, player, type, payload);
  }
  if (game.gameId === 'mat-thu-quan-nho') {
    return handleMatThuAction(room, game, player, type, payload);
  }
  if (game.gameId === 'dem-o-hoi') {
    return handleMaSoiAction(room, game, player, type, payload);
  }
  if (game.gameId === 'ua-ve-gi-vay') {
    return handleUaVeAction(room, game, player, type, payload);
  }
  if (game.gameId === 'meo-quay') {
    return handleMeoQuayAction(room, game, player, type, payload);
  }
  if (game.gameId === 'lu-ngon-tu') {
    return handleLuNgonTuAction(room, game, player, type, payload);
  }
  if (game.gameId === 'ca-dao-tuc-ngu') {
    return handleCaDaoAction(room, game, player, type, payload);
  }
  if (game.gameId === 'khong-phai-tai-tao') {
    return handleKhongPhaiAction(room, game, player, type, payload);
  }
  if (game.gameId === 'dien-toi-ben') {
    return handleDienToiBenAction(room, game, player, type, payload);
  }
  if (game.gameId === 'cung-tao-khong') {
    return handleCungTaoAction(room, game, player, type, payload);
  }
  if (game.gameId === 'noi-lien-coi') {
    return handleNoiLienCoiAction(room, game, player, type, payload);
  }
  if (
    game.gameId === 'chot-don-cai-nay' ||
    game.gameId === 'gianh-mic-di' ||
    game.gameId === 'nhiem-vu-trong-ban' ||
    game.gameId === 'co-ca-ngua' ||
    game.gameId === 'co-ty-phu'
  ) {
    const res =
      game.gameId === 'chot-don-cai-nay'
        ? handleChotDonAction(room, player.id, type, payload)
        : game.gameId === 'gianh-mic-di'
        ? handleGianhMicAction(room, player.id, type, payload)
        : game.gameId === 'nhiem-vu-trong-ban'
        ? handleNhiemVuTrongBanAction(room, player.id, type, payload)
        : game.gameId === 'co-ca-ngua'
        ? handleCaNguaAction(room, player.id, type, payload)
        : handleTyPhuAction(room, player.id, type, payload);
    if (res.ok) {
      return { ok: true, data: { room } };
    }
    const mappedCode =
      res.code === 'WRONG_PHASE'
        ? 'INVALID_PHASE'
        : res.code === 'FORBIDDEN'
        ? 'NOT_YOUR_TURN'
        : 'INVALID_INPUT';
    return { ok: false, code: mappedCode, message: res.message };
  }

  const isHost = room.hostId === player.id;
  const d = game.data as Record<string, any>;

  switch (game.gameId) {
    /* 02. AI CÓ KHẢ NĂNG NHẤT? */
    case 'most-likely': {
      if (type === 'vote') {
        if (game.phase !== 'VOTING') return { ok: false, code: 'INVALID_PHASE', message: 'Đã hết thời gian bầu.' };
        if (!player.participating) return { ok: false, code: 'INVALID_INPUT', message: 'Bạn sẽ tham gia từ vòng tiếp theo.' };
        const targetId = String(payload.targetId ?? '');
        if (!room.players.some((p) => p.id === targetId)) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Người được chọn không hợp lệ.' };
        }
        d.votes[player.id] = targetId;
        const participants = activeParticipatingIds(room);
        if (participants.every((id) => Boolean(d.votes[id]))) {
          finalizeMostLikelyRound(d, game);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'reveal_now' && isHost && game.phase === 'VOTING') {
        finalizeMostLikelyRound(d, game);
        return { ok: true, data: { room } };
      }
      if (type === 'next_round' && isHost && game.phase === 'REVEAL') {
        admitLateJoiners(room);
        if (d.round >= d.totalRounds) {
          game.phase = 'GAME_OVER';
        } else {
          d.round += 1;
          d.votes = {};
          game.phase = 'VOTING';
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ ở pha này.' };
    }

    /* 03. BẠN HIỂU TÔI BAO NHIÊU? */
    case 'how-well': {
      const spotlightId = d.turnQueue[d.spotlightIndex % d.turnQueue.length];
      if (type === 'submit_answer') {
        if (game.phase !== 'ANSWERING') return { ok: false, code: 'INVALID_PHASE', message: 'Đã mở đáp án.' };
        if (!player.participating) return { ok: false, code: 'INVALID_INPUT', message: 'Bạn đang xem ván này, tham gia đầy đủ từ ván sau nha.' };
        // Bắt buộc matchId và round đúng câu hiện tại (chống gói câu cũ lọt sang câu mới!)
        if (typeof payload.matchId !== 'string' || payload.matchId !== d.matchId) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Thiếu hoặc sai mã ván hiện tại.' };
        }
        if (Number(payload.round) !== d.round) {
          return { ok: false, code: 'INVALID_PHASE', message: 'Đáp án thuộc câu hỏi trước, đã bỏ qua.' };
        }
        const optionIndex = Number(payload.optionIndex);
        if (!Number.isInteger(optionIndex) || optionIndex < 0 || optionIndex > 3) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn không hợp lệ.' };
        }
        d.answers[player.id] = optionIndex;
        const participants = activeParticipatingIds(room);
        if (d.answers[spotlightId] !== undefined && participants.every((id) => d.answers[id] !== undefined)) {
          finalizeHowWellRound(d, game, spotlightId);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'reveal_now' && isHost && game.phase === 'ANSWERING') {
        if (d.answers[spotlightId] === undefined) {
          return { ok: false, code: 'INVALID_PHASE', message: 'Nhân vật chính chưa chọn đáp án.' };
        }
        finalizeHowWellRound(d, game, spotlightId);
        return { ok: true, data: { room } };
      }
      if (type === 'next_round' && isHost && game.phase === 'REVEAL') {
        // Không nhận người vào muộn giữa ván để giữ đúng bội số lượt làm nhân vật chính (công bằng điểm số)
        if (d.round >= d.totalRounds) {
          game.phase = 'GAME_OVER';
        } else {
          d.round += 1;
          d.spotlightIndex += 1;
          d.answers = {};
          game.phase = 'ANSWERING';
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 04. HAI THẬT, MỘT GIẢ */
    case 'two-truths': {
      const storytellerId = d.turnQueue[d.turnIndex % d.turnQueue.length];
      if (type === 'submit_statements') {
        if (game.phase !== 'WRITING' || player.id !== storytellerId) {
          return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người kể lượt này mới được nhập 3 câu.' };
        }
        const raw = Array.isArray(payload.statements) ? payload.statements.map((s) => String(s).trim()) : [];
        const lieIdx = Number(payload.lieIndex);
        if (raw.length !== 3 || raw.some((s) => !s) || !Number.isInteger(lieIdx) || lieIdx < 0 || lieIdx > 2) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Cần nhập đủ 3 câu ngắn và đánh dấu đúng 1 câu giả (0–2).' };
        }
        const tagged = raw.map((text, idx) => ({ text, isLie: idx === lieIdx }));
        const mixed = shuffle(tagged);
        d.shuffledStatements = mixed.map((m) => m.text);
        d.shuffledLieIndex = mixed.findIndex((m) => m.isLie);
        d.votes = {};
        game.phase = 'GUESSING';
        return { ok: true, data: { room } };
      }
      if (type === 'guess_lie') {
        if (game.phase !== 'GUESSING') return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lúc đoán.' };
        if (player.id === storytellerId || !player.participating) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không thể bỏ phiếu ở lượt này.' };
        }
        const guessIndex = Number(payload.guessIndex);
        if (!Number.isInteger(guessIndex) || guessIndex < 0 || guessIndex > 2) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn không hợp lệ.' };
        }
        d.votes[player.id] = guessIndex;
        const guessers = activeParticipatingIds(room).filter((id) => id !== storytellerId);
        if (guessers.length > 0 && guessers.every((id) => d.votes[id] !== undefined)) {
          finalizeTwoTruthsRound(d, game, storytellerId);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'reveal_now' && (isHost || player.id === storytellerId) && game.phase === 'GUESSING') {
        finalizeTwoTruthsRound(d, game, storytellerId);
        return { ok: true, data: { room } };
      }
      if (type === 'next_round' && (isHost || player.id === storytellerId) && game.phase === 'REVEAL') {
        admitLateJoiners(room, d.turnQueue);
        if (d.round >= d.totalRounds) {
          game.phase = 'GAME_OVER';
        } else {
          d.round += 1;
          d.turnIndex += 1;
          d.shuffledStatements = [];
          d.shuffledLieIndex = -1;
          d.votes = {};
          game.phase = 'WRITING';
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 05. HỘP THƯ GIẤU TÊN (Tâm sự — Không bảng xếp hạng, có bỏ qua) */
    case 'anonymous-box': {
      if (type === 'submit_note') {
        if (game.phase !== 'COMPOSING') return { ok: false, code: 'INVALID_PHASE', message: 'Hòm thư đã đóng.' };
        const content = String(payload.content ?? '').trim().slice(0, 280);
        const targetName = payload.targetName ? String(payload.targetName).trim().slice(0, 30) : null;
        if (!content) return { ok: false, code: 'INVALID_INPUT', message: 'Hãy viết nội dung lá thư.' };
        const myCount = d.notes.filter((n: any) => n.authorId === player.id).length;
        if (myCount >= 3) return { ok: false, code: 'INVALID_INPUT', message: 'Mỗi người gửi tối đa 3 lá thư.' };
        d.notes.push({
          id: `N_${crypto.randomBytes(4).toString('hex')}`,
          authorId: player.id,
          targetName: targetName || null,
          content,
        });
        return { ok: true, data: { room } };
      }
      if (type === 'close_box' && isHost && game.phase === 'COMPOSING') {
        if (d.notes.length === 0) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Cần ít nhất 1 lá thư trong hòm để mở.' };
        }
        d.readingOrder = shuffle(d.notes.map((n: any) => n.id));
        d.currentIndex = 0;
        d.openedCount = 1;
        game.phase = 'READING';
        return { ok: true, data: { room } };
      }
      if (type === 'next_note' && game.phase === 'READING') {
        if (!isHost) {
          return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới được chuyển sang lá thư tiếp theo.' };
        }
        if (d.currentIndex + 1 >= d.readingOrder.length) {
          game.phase = 'CLOSING';
        } else {
          d.currentIndex += 1;
          d.openedCount += 1;
        }
        return { ok: true, data: { room } };
      }
      if (type === 'skip_note' && game.phase === 'READING') {
        const curNoteId = d.readingOrder[d.currentIndex];
        const curNote = d.notes.find((n: any) => n.id === curNoteId);
        const isRecipient =
          curNote?.targetName &&
          String(curNote.targetName).trim().toLowerCase() === player.name.trim().toLowerCase();
        if (!isHost && !isRecipient) {
          return {
            ok: false,
            code: 'NOT_YOUR_TURN',
            message: 'Chỉ chủ phòng hoặc người nhận lá thư này mới được bỏ qua.',
          };
        }
        if (d.currentIndex + 1 >= d.readingOrder.length) {
          game.phase = 'CLOSING';
        } else {
          d.currentIndex += 1;
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 06. CHUYỆN CHƯA TỪNG KỂ (Tâm sự — Không bảng xếp hạng, không đồng hồ, có bỏ qua) */
    case 'untold-stories': {
      const activeId = d.turnQueue[d.turnIndex % d.turnQueue.length];
      if (type === 'set_layer' && isHost && game.phase === 'STORY_TURN') {
        const layer = Number(payload.layer);
        if (layer !== 1 && layer !== 2 && layer !== 3) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Tầng câu hỏi không hợp lệ.' };
        }
        d.layer = layer;
        const pool = UNTOLD_CARDS.filter((c) => c.layer === layer && !d.usedCardIds.includes(c.id));
        const nextCard = pool[0] ?? UNTOLD_CARDS.find((c) => c.layer === layer)!;
        d.usedCardIds.push(nextCard.id);
        d.currentCard = nextCard;
        return { ok: true, data: { room } };
      }
      if ((type === 'skip_card' || type === 'finish_turn') && (isHost || player.id === activeId) && game.phase === 'STORY_TURN') {
        admitLateJoiners(room, d.turnQueue);
        if (type === 'finish_turn') {
          d.turnsShared += 1;
          d.turnIndex = (d.turnIndex + 1) % d.turnQueue.length;
        }
        // Luôn giữ đúng tầng câu hỏi đang chọn, không tự nhảy sang tầng khác
        const sameLayerAll = UNTOLD_CARDS.filter((c) => c.layer === d.layer);
        let pool = sameLayerAll.filter((c) => !d.usedCardIds.includes(c.id));
        if (pool.length === 0) {
          const curId = d.currentCard?.id;
          d.usedCardIds = d.usedCardIds.filter((id: string) => !sameLayerAll.some((c) => c.id === id));
          pool = sameLayerAll.filter((c) => c.id !== curId);
          if (pool.length === 0) pool = sameLayerAll;
        }
        const pick = pool[0];
        d.usedCardIds.push(pick.id);
        d.currentCard = pick;
        return { ok: true, data: { room } };
      }
      if (type === 'close_session' && isHost && game.phase === 'STORY_TURN') {
        game.phase = 'CLOSING';
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 07. MẬT MÃ ĐỒNG ĐỘI (Diễn tả bằng lời / động tác — từ bí mật CHỈ gửi cho người diễn tả) */
    case 'team-cipher': {
      const currentTeamIds: string[] = d.activeTeam === 'A' ? d.teamA : d.teamB;
      const idxKey = d.activeTeam === 'A' ? 'describerIdxA' : 'describerIdxB';
      const describerId = currentTeamIds[d[idxKey] % Math.max(1, currentTeamIds.length)];

      if (type === 'switch_team' && game.phase === 'TEAM_SETUP') {
        const inA = d.teamA.includes(player.id);
        if (inA && d.teamA.length > 2) {
          d.teamA = d.teamA.filter((id: string) => id !== player.id);
          d.teamB.push(player.id);
        } else if (!inA && d.teamB.length > 2) {
          d.teamB = d.teamB.filter((id: string) => id !== player.id);
          d.teamA.push(player.id);
        } else {
          return { ok: false, code: 'INVALID_INPUT', message: 'Mỗi đội cần giữ ít nhất 2 thành viên.' };
        }
        return { ok: true, data: { room } };
      }
      if (type === 'begin_turns' && isHost && game.phase === 'TEAM_SETUP') {
        if (d.teamA.length < 2 || d.teamB.length < 2) {
          return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Mỗi đội cần tối thiểu 2 người.' };
        }
        game.phase = 'TURN_READY';
        return { ok: true, data: { room } };
      }
      if (type === 'start_turn' && (player.id === describerId || isHost) && game.phase === 'TURN_READY') {
        d.turnResults = [];
        d.skipsLeft = 2;
        d.currentWord = d.wordPool[d.wordCursor % d.wordPool.length];
        d.wordCursor += 1;
        game.phase = 'DESCRIBING';
        const turnSec = Math.max(20, Math.min(180, Number(room.gameSettings?.turnSeconds) || 60));
        game.endsAt = Date.now() + turnSec * 1000;
        return { ok: true, data: { room } };
      }
      if ((type === 'word_correct' || type === 'word_skip') && player.id === describerId && game.phase === 'DESCRIBING') {
        // Kiểm tra hết giờ ngay trên server trước khi chấp nhận điểm
        if (game.endsAt !== null && Date.now() >= game.endsAt) {
          d.currentWord = null;
          game.endsAt = null;
          game.phase = 'TURN_SUMMARY';
          return { ok: false, code: 'PHASE_CHANGED', message: 'Đã hết giờ lượt diễn tả.' };
        }
        if (type === 'word_skip' && d.skipsLeft <= 0) {
          return { ok: false, code: 'NO_REROLLS_LEFT', message: 'Đã hết lượt bỏ qua trong lượt này.' };
        }
        if (d.currentWord) {
          d.turnResults.push({
            word: d.currentWord.word,
            status: type === 'word_correct' ? 'correct' : 'skipped',
          });
          if (type === 'word_correct') {
            d.scores[d.activeTeam] += 1;
          } else {
            d.skipsLeft -= 1;
          }
        }
        d.currentWord = d.wordPool[d.wordCursor % d.wordPool.length];
        d.wordCursor += 1;
        return { ok: true, data: { room } };
      }
      if (type === 'end_turn' && (player.id === describerId || isHost) && game.phase === 'DESCRIBING') {
        d.currentWord = null;
        game.endsAt = null;
        game.phase = 'TURN_SUMMARY';
        return { ok: true, data: { room } };
      }
      if (type === 'next_team_turn' && isHost && game.phase === 'TURN_SUMMARY') {
        if (d.turnNumber >= d.totalTurns) {
          game.phase = 'GAME_OVER';
        } else {
          d[idxKey] += 1;
          d.activeTeam = d.activeTeam === 'A' ? 'B' : 'A';
          d.turnNumber += 1;
          d.mode = d.turnNumber > 2 ? 'gesture' : 'verbal';
          game.phase = 'TURN_READY';
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 08. KẺ LẠC QUẺ (Giữ thẻ từ xuyên suốt ván · Nói theo vòng · Biểu quyết vào phòng Vote · Có phiếu Không vote) */
    case 'odd-one-out': {
      if (type === 'ack_word' && game.phase === 'ROLE_REVEAL') {
        if (!d.ackedIds.includes(player.id)) d.ackedIds.push(player.id);
        const connectedAlive = d.aliveIds.filter((id: string) =>
          room.players.some((p) => p.id === id && p.connected)
        );
        if (connectedAlive.length > 0 && connectedAlive.every((id: string) => d.ackedIds.includes(id))) {
          game.phase = 'DESCRIBING';
          d.describeIndex = 0;
        }
        return { ok: true, data: { room } };
      }
      if (type === 'finish_describe' && game.phase === 'DESCRIBING') {
        const currentSpeaker = d.describeOrder[d.describeIndex];
        if (player.id !== currentSpeaker && !isHost) {
          return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt mô tả của bạn.' };
        }
        d.lastConsensusNote = null;
        // Nói hết 1 vòng tự động quay lại người đầu vòng tiếp theo — không ép nhảy vào Vote!
        if (d.describeIndex + 1 >= d.describeOrder.length) {
          d.describeIndex = 0;
          d.speakCycleCount = (d.speakCycleCount ?? 0) + 1;
        } else {
          d.describeIndex += 1;
        }
        return { ok: true, data: { room } };
      }
      if (type === 'propose_vote' && game.phase === 'DESCRIBING') {
        if (!d.aliveIds.includes(player.id) && !isHost) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Chỉ người còn đang chơi hoặc chủ phòng mới đề xuất vào phòng Vote.' };
        }
        d.voteCallVotes = {};
        if (d.aliveIds.includes(player.id)) {
          d.voteCallVotes[player.id] = 'yes';
        }
        d.voteCallProposerId = player.id;
        d.lastConsensusNote = null;
        game.phase = 'VOTE_CONSENSUS';
        return { ok: true, data: { room } };
      }
      if (type === 'vote_consensus' && game.phase === 'VOTE_CONSENSUS') {
        if (!d.aliveIds.includes(player.id)) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không còn trong vòng biểu quyết.' };
        }
        if (typeof payload.agree !== 'boolean') {
          return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn Đồng ý vào Vote hoặc Chưa, nói tiếp.' };
        }
        d.voteCallVotes[player.id] = payload.agree ? 'yes' : 'no';
        const connectedAlive = d.aliveIds.filter((id: string) =>
          room.players.some((p) => p.id === id && p.connected)
        );
        if (connectedAlive.length > 0 && connectedAlive.every((id: string) => Boolean(d.voteCallVotes[id]))) {
          finalizeOddOneOutConsensus(d, game);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'finalize_consensus' && isHost && game.phase === 'VOTE_CONSENSUS') {
        finalizeOddOneOutConsensus(d, game);
        return { ok: true, data: { room } };
      }
      if (type === 'vote_suspect' && game.phase === 'VOTING') {
        if (!d.aliveIds.includes(player.id)) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không còn trong vòng bỏ phiếu.' };
        }
        const targetId = String(payload.targetId ?? '');
        if (targetId !== 'skip' && (!d.aliveIds.includes(targetId) || targetId === player.id)) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người khác còn đang chơi hoặc chọn Không vote ai.' };
        }
        d.votes[player.id] = targetId;
        const connectedAlive = d.aliveIds.filter((id: string) =>
          room.players.some((p) => p.id === id && p.connected)
        );
        if (connectedAlive.length > 0 && connectedAlive.every((id: string) => Boolean(d.votes[id]))) {
          finalizeOddOneOutVote(d, game);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'reveal_vote' && isHost && game.phase === 'VOTING') {
        finalizeOddOneOutVote(d, game);
        return { ok: true, data: { room } };
      }
      if (type === 'next_cycle' && isHost && game.phase === 'ELIMINATION') {
        d.roundNumber += 1;
        d.describeOrder = shuffle(d.aliveIds);
        d.describeIndex = 0;
        d.speakCycleCount = 0;
        d.votes = {};
        d.voteCallVotes = {};
        d.voteCallProposerId = null;
        d.lastConsensusNote = null;
        game.phase = 'DESCRIBING';
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 09. CHỌN ĐI, ĐỪNG NÉ! */
    case 'pick-dont-dodge': {
      if (type === 'choose_ab' && game.phase === 'CHOOSING') {
        if (!player.participating) return { ok: false, code: 'INVALID_INPUT', message: 'Chờ vòng tiếp theo.' };
        const side = payload.side;
        if (side !== 'A' && side !== 'B') {
          return { ok: false, code: 'INVALID_INPUT', message: 'Chọn A hoặc B.' };
        }
        d.choices[player.id] = side;
        const participants = activeParticipatingIds(room);
        if (participants.every((id) => Boolean(d.choices[id]))) {
          finalizePickDontDodgeRound(d, game);
        }
        return { ok: true, data: { room } };
      }
      if (type === 'reveal_now' && isHost && game.phase === 'CHOOSING') {
        finalizePickDontDodgeRound(d, game);
        return { ok: true, data: { room } };
      }
      if (type === 'next_round' && isHost && game.phase === 'DEBATE_REVEAL') {
        admitLateJoiners(room);
        if (d.round >= d.totalRounds) {
          game.phase = 'GAME_OVER';
        } else {
          d.round += 1;
          d.choices = {};
          game.phase = 'CHOOSING';
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }

    /* 10. NHIỆM VỤ CHUYẾN ĐI (Nhiệm vụ cá nhân bí mật — không lộ trước khi tổng kết) */
    case 'trip-missions': {
      if (type === 'mark_mission_done' && game.phase === 'ACTIVE_TRIP') {
        const list = d.missionsByPlayer[player.id];
        const mId = String(payload.missionId ?? '');
        const item = list?.find((m: any) => m.id === mId);
        if (!item) return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy nhiệm vụ.' };
        item.done = !item.done;
        return { ok: true, data: { room } };
      }
      if (type === 'reroll_mission' && game.phase === 'ACTIVE_TRIP') {
        if ((d.rerollsLeft[player.id] ?? 0) <= 0) {
          return { ok: false, code: 'NO_REROLLS_LEFT', message: 'Bạn đã hết lượt đổi nhiệm vụ.' };
        }
        const list = d.missionsByPlayer[player.id];
        const mId = String(payload.missionId ?? '');
        const item = list?.find((m: any) => m.id === mId);
        if (!item) return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy nhiệm vụ.' };
        item.text = d.deck[d.deckCursor % d.deck.length];
        item.done = false;
        d.deckCursor += 1;
        d.rerollsLeft[player.id] -= 1;
        return { ok: true, data: { room } };
      }
      if (type === 'start_reveal' && isHost && game.phase === 'ACTIVE_TRIP') {
        d.revealIndex = 0;
        game.phase = 'REVEAL_AND_VERIFY';
        return { ok: true, data: { room } };
      }
      if (type === 'verify_player' && game.phase === 'REVEAL_AND_VERIFY') {
        const targetId = d.revealOrder[d.revealIndex];
        if (player.id === targetId) {
          return { ok: false, code: 'INVALID_INPUT', message: 'Chờ bạn bè xác nhận nhiệm vụ của bạn.' };
        }
        const arr: string[] = d.verifiedBy[targetId] ?? [];
        if (!arr.includes(player.id)) {
          arr.push(player.id);
          d.verifiedBy[targetId] = arr;
        }
        return { ok: true, data: { room } };
      }
      if (type === 'next_reveal' && isHost && game.phase === 'REVEAL_AND_VERIFY') {
        if (d.revealIndex + 1 >= d.revealOrder.length) {
          game.phase = 'GAME_OVER';
        } else {
          d.revealIndex += 1;
        }
        return { ok: true, data: { room } };
      }
      return { ok: false, code: 'INVALID_PHASE', message: 'Hành động không hợp lệ.' };
    }
  }
}

function finalizeMostLikelyRound(d: Record<string, any>, game: GenericGameInternalState) {
  const tally: Record<string, number> = {};
  Object.values(d.votes as Record<string, string>).forEach((targetId) => {
    tally[targetId] = (tally[targetId] ?? 0) + 1;
    d.receivedCounts[targetId] = (d.receivedCounts[targetId] ?? 0) + 1;
  });
  const maxVotes = Math.max(0, ...Object.values(tally));
  const winners = Object.entries(tally)
    .filter(([, c]) => c === maxVotes && c > 0)
    .map(([id]) => id);
  Object.entries(d.votes as Record<string, string>).forEach(([voterId, targetId]) => {
    if (winners.includes(targetId)) {
      d.majorityHits[voterId] = (d.majorityHits[voterId] ?? 0) + 1;
    }
  });
  game.phase = 'REVEAL';
}

function finalizeHowWellRound(
  d: Record<string, any>,
  game: GenericGameInternalState,
  spotlightId: string
) {
  const truth = d.answers[spotlightId];
  Object.entries(d.answers as Record<string, number>).forEach(([pid, ans]) => {
    if (pid !== spotlightId && ans === truth) {
      d.scores[pid] = (d.scores[pid] ?? 0) + 100;
    }
  });
  game.phase = 'REVEAL';
}

function finalizeTwoTruthsRound(
  d: Record<string, any>,
  game: GenericGameInternalState,
  storytellerId: string
) {
  let fooled = 0;
  Object.entries(d.votes as Record<string, number>).forEach(([pid, guess]) => {
    if (guess === d.shuffledLieIndex) {
      d.scores[pid] = (d.scores[pid] ?? 0) + 1;
    } else {
      fooled += 1;
    }
  });
  d.scores[storytellerId] = (d.scores[storytellerId] ?? 0) + fooled;
  game.phase = 'REVEAL';
}

function finalizeOddOneOutConsensus(d: Record<string, any>, game: GenericGameInternalState) {
  const entries = Object.values((d.voteCallVotes ?? {}) as Record<string, 'yes' | 'no'>);
  const yesCount = entries.filter((v) => v === 'yes').length;
  const noCount = entries.filter((v) => v === 'no').length;
  d.voteCallVotes = {};
  d.voteCallProposerId = null;

  if (yesCount > noCount && yesCount > 0) {
    d.votes = {};
    d.lastConsensusNote = null;
    game.phase = 'VOTING';
  } else {
    d.lastConsensusNote = `Biểu quyết chưa đạt (${yesCount} đồng ý · ${noCount} muốn nói tiếp) — cả hội tiếp tục vòng nói!`;
    game.phase = 'DESCRIBING';
  }
}

function finalizeOddOneOutVote(d: Record<string, any>, game: GenericGameInternalState) {
  const tally: Record<string, number> = {};
  let skipCount = 0;
  Object.values(d.votes as Record<string, string>).forEach((tid) => {
    if (tid === 'skip') {
      skipCount += 1;
    } else {
      tally[tid] = (tally[tid] ?? 0) + 1;
    }
  });
  const sorted = Object.entries(tally).sort((a, b) => b[1] - a[1]);
  const top = sorted[0];
  const maxPlayerVotes = top ? top[1] : 0;
  const tie = sorted.length > 1 && sorted[1][1] === maxPlayerVotes;

  let reason: 'eliminated' | 'skip_wins_or_tie' | 'player_tie' | 'no_votes';
  if (maxPlayerVotes === 0) {
    reason = skipCount > 0 ? 'skip_wins_or_tie' : 'no_votes';
    d.lastEliminatedId = null;
  } else if (skipCount >= maxPlayerVotes) {
    // Phiếu Không vote lớn hơn HOẶC BẰNG phiếu vote cao nhất -> không ai bị loại, chơi tiếp!
    reason = 'skip_wins_or_tie';
    d.lastEliminatedId = null;
  } else if (tie) {
    reason = 'player_tie';
    d.lastEliminatedId = null;
  } else {
    reason = 'eliminated';
    d.lastEliminatedId = top[0];
    d.aliveIds = d.aliveIds.filter((id: string) => id !== top[0]);
  }

  d.lastVoteSummary = {
    eliminatedId: d.lastEliminatedId,
    skipCount,
    maxPlayerVotes,
    reason,
    tally,
  };

  const aliveImpostors = d.aliveIds.filter((id: string) => d.impostorIds.includes(id));
  const aliveCivilians = d.aliveIds.filter((id: string) => !d.impostorIds.includes(id));

  if (aliveImpostors.length === 0) {
    d.winner = 'civilians';
    game.phase = 'GAME_OVER';
  } else if (aliveImpostors.length >= aliveCivilians.length) {
    d.winner = 'impostors';
    game.phase = 'GAME_OVER';
  } else {
    game.phase = 'ELIMINATION';
  }
}

function finalizePickDontDodgeRound(d: Record<string, any>, game: GenericGameInternalState) {
  const entries = Object.entries(d.choices as Record<string, 'A' | 'B'>);
  const countA = entries.filter(([, s]) => s === 'A').length;
  const countB = entries.filter(([, s]) => s === 'B').length;
  if (countA > 0 && countB > 0 && countA !== countB) {
    const minoritySide = countA < countB ? 'A' : 'B';
    entries.forEach(([pid, s]) => {
      if (s === minoritySide) {
        d.minorityCounts[pid] = (d.minorityCounts[pid] ?? 0) + 1;
      }
    });
  }
  game.phase = 'DEBATE_REVEAL';
}

/**
 * Tách biệt chặt chẽ publicState và privateState cho từng playerId trên server.
 * Dữ liệu bí mật KHÔNG BAO GIỜ lọt xuống máy người không có quyền xem.
 */
export function buildExtraGameView(
  room: RoomInternal,
  game: GenericGameInternalState,
  playerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  if (game.gameId === 'tien-len' || game.gameId === 'xi-dach') {
    return buildCardGameView(room, game, playerId);
  }
  if (game.gameId === 'doi-sac') {
    return buildDoiSacView(room, game, playerId);
  }
  if (game.gameId === 'tin-hay-xao') {
    return buildTinHayXaoView(room, game, playerId);
  }
  if (game.gameId === 'ai-la-thu-pham') {
    return buildAiLaThuPhamView(room, game, playerId);
  }
  if (game.gameId === 'mat-thu-quan-nho') {
    return buildMatThuView(room, game, playerId);
  }
  if (game.gameId === 'dem-o-hoi') {
    return buildMaSoiView(room, game, playerId);
  }
  if (game.gameId === 'ua-ve-gi-vay') {
    return buildUaVeView(room, game, playerId);
  }
  if (game.gameId === 'meo-quay') {
    return buildMeoQuayView(room, game, playerId);
  }
  if (game.gameId === 'lu-ngon-tu') {
    return buildLuNgonTuView(room, game, playerId);
  }
  if (game.gameId === 'ca-dao-tuc-ngu') {
    return buildCaDaoView(room, game, playerId);
  }
  if (game.gameId === 'khong-phai-tai-tao') {
    return buildKhongPhaiView(room, game, playerId);
  }
  if (game.gameId === 'dien-toi-ben') {
    return buildDienToiBenView(room, game, playerId);
  }
  if (game.gameId === 'cung-tao-khong') {
    return buildCungTaoView(room, game, playerId);
  }
  if (game.gameId === 'noi-lien-coi') {
    return buildNoiLienCoiView(room, game, playerId);
  }
  if (game.gameId === 'chot-don-cai-nay') {
    return buildChotDonView(room, game, playerId);
  }
  if (game.gameId === 'gianh-mic-di') {
    return buildGianhMicView(room, game, playerId);
  }
  if (game.gameId === 'nhiem-vu-trong-ban') {
    return buildNhiemVuTrongBanView(room, game, playerId);
  }
  if (game.gameId === 'co-ca-ngua') {
    return buildCaNguaView(room, game, playerId);
  }
  if (game.gameId === 'co-ty-phu') {
    return buildTyPhuView(room, game, playerId);
  }

  const player = room.players.find((p) => p.id === playerId);
  const waitingNextRound = !(player?.participating ?? false);
  const d = game.data as Record<string, any>;

  const basePublic = {
    gameId: game.gameId,
    phase: game.phase,
    paused: game.paused,
    endsAt: game.endsAt,
    pausedRemainingMs: game.pausedRemainingMs,
  };

  switch (game.gameId) {
    case 'most-likely': {
      const tally: Record<string, number> = {};
      if (game.phase === 'REVEAL') {
        Object.values(d.votes as Record<string, string>).forEach((tid) => {
          tally[tid] = (tally[tid] ?? 0) + 1;
        });
      }
      return {
        public: {
          ...basePublic,
          matchId: d.matchId,
          round: d.round,
          totalRounds: d.totalRounds,
          prompt: d.prompts[d.round - 1],
          votedPlayerIds: Object.keys(d.votes),
          tally: game.phase === 'REVEAL' ? tally : null,
          receivedCounts: game.phase === 'GAME_OVER' ? d.receivedCounts : null,
          majorityHits: game.phase === 'GAME_OVER' ? d.majorityHits : null,
        },
        private: {
          myVoteTargetId: d.votes[playerId] ?? null,
          waitingNextRound,
        },
      };
    }

    case 'how-well': {
      const spotlightId = d.turnQueue[d.spotlightIndex % d.turnQueue.length];
      const q = d.questions[d.round - 1];
      return {
        public: {
          ...basePublic,
          matchId: d.matchId,
          round: d.round,
          totalRounds: d.totalRounds,
          spotlightId,
          question: q,
          answeredPlayerIds: Object.keys(d.answers),
          revealedSpotlightAnswer: game.phase === 'REVEAL' ? d.answers[spotlightId] : null,
          revealedAnswers: game.phase === 'REVEAL' ? d.answers : null,
          scores: d.scores,
        },
        private: {
          myAnswer: d.answers[playerId] ?? null,
          isSpotlight: playerId === spotlightId,
          waitingNextRound,
        },
      };
    }

    case 'two-truths': {
      const storytellerId = d.turnQueue[d.turnIndex % d.turnQueue.length];
      return {
        public: {
          ...basePublic,
          matchId: d.matchId,
          round: d.round,
          totalRounds: d.totalRounds,
          storytellerId,
          statements: game.phase === 'WRITING' ? [] : d.shuffledStatements,
          votedPlayerIds: Object.keys(d.votes),
          // CHỈ công khai vị trí câu giả ở pha REVEAL
          revealedLieIndex: game.phase === 'REVEAL' ? d.shuffledLieIndex : null,
          revealedVotes: game.phase === 'REVEAL' ? d.votes : null,
          scores: d.scores,
        },
        private: {
          isStoryteller: playerId === storytellerId,
          myGuess: d.votes[playerId] ?? null,
          waitingNextRound,
        },
      };
    }

    case 'anonymous-box': {
      const currentNoteId = d.readingOrder[d.currentIndex];
      const currentNoteObj = d.notes.find((n: any) => n.id === currentNoteId);
      const myNotesCount = d.notes.filter((n: any) => n.authorId === playerId).length;
      return {
        public: {
          ...basePublic,
          totalNotes: d.notes.length,
          currentIndex: d.currentIndex,
          openedCount: d.openedCount,
          suggestions: d.suggestions,
          // TUYỆT ĐỐI không gửi authorId xuống client
          currentNote:
            game.phase === 'READING' && currentNoteObj
              ? {
                  id: currentNoteObj.id,
                  targetName: currentNoteObj.targetName,
                  content: currentNoteObj.content,
                }
              : null,
        },
        private: {
          myNotesCount,
          waitingNextRound: false,
        },
      };
    }

    case 'untold-stories': {
      const activePlayerId = d.turnQueue[d.turnIndex % d.turnQueue.length];
      return {
        public: {
          ...basePublic,
          layer: d.layer,
          activePlayerId,
          currentCard: d.currentCard,
          turnsShared: d.turnsShared,
        },
        private: {
          isMyTurn: activePlayerId === playerId,
          waitingNextRound,
        },
      };
    }

    case 'team-cipher': {
      const currentTeamIds: string[] = d.activeTeam === 'A' ? d.teamA : d.teamB;
      const idxKey = d.activeTeam === 'A' ? 'describerIdxA' : 'describerIdxB';
      const describerId = currentTeamIds[d[idxKey] % Math.max(1, currentTeamIds.length)];
      const isDescriber = playerId === describerId;

      return {
        public: {
          ...basePublic,
          teamA: d.teamA,
          teamB: d.teamB,
          scores: d.scores,
          activeTeam: d.activeTeam,
          describerId,
          turnNumber: d.turnNumber,
          totalTurns: d.totalTurns,
          mode: d.mode,
          correctInTurn: d.turnResults.filter((r: any) => r.status === 'correct').length,
          // Danh sách từ chỉ công khai sau khi hết lượt
          turnResults: game.phase === 'TURN_SUMMARY' ? d.turnResults : [],
        },
        private: {
          myTeam: d.teamA.includes(playerId) ? 'A' : 'B',
          isDescriber,
          // CHỈ người diễn tả nhận được từ khóa bí mật và từ cấm
          currentWord: game.phase === 'DESCRIBING' && isDescriber ? d.currentWord : null,
          skipsLeft: isDescriber ? d.skipsLeft : 0,
          waitingNextRound,
        },
      };
    }

    case 'odd-one-out': {
      const isImpostor = d.impostorIds.includes(playerId);
      const isAlive = d.aliveIds.includes(playerId);
      const consensusVotes = (d.voteCallVotes ?? {}) as Record<string, 'yes' | 'no'>;
      const consensusYes = Object.values(consensusVotes).filter((v) => v === 'yes').length;
      const consensusNo = Object.values(consensusVotes).filter((v) => v === 'no').length;
      return {
        public: {
          ...basePublic,
          category: d.pair.category,
          roundNumber: d.roundNumber,
          speakCycleCount: d.speakCycleCount ?? 0,
          aliveIds: d.aliveIds,
          ackedIds: d.ackedIds,
          currentSpeakerId:
            game.phase === 'DESCRIBING' ? d.describeOrder[d.describeIndex] : null,
          voteCallProposerId: d.voteCallProposerId ?? null,
          consensusVotedIds: Object.keys(consensusVotes),
          consensusYes,
          consensusNo,
          lastConsensusNote: d.lastConsensusNote ?? null,
          votedPlayerIds: Object.keys(d.votes),
          lastVoteSummary:
            game.phase === 'ELIMINATION' || game.phase === 'GAME_OVER'
              ? d.lastVoteSummary ?? null
              : null,
          lastEliminatedId: d.lastEliminatedId,
          lastEliminatedWasImpostor:
            d.lastEliminatedId && (game.phase === 'ELIMINATION' || game.phase === 'GAME_OVER')
              ? d.impostorIds.includes(d.lastEliminatedId)
              : null,
          winner: game.phase === 'GAME_OVER' ? d.winner : null,
          revealedPair: game.phase === 'GAME_OVER' ? d.pair : null,
          revealedImpostorIds: game.phase === 'GAME_OVER' ? d.impostorIds : null,
        },
        private: {
          // Cầm thẻ từ xuyên suốt ván chơi để không bị quên từ; vẫn tuyệt đối không lộ cờ isImpostor!
          secretWord: isAlive ? (isImpostor ? d.pair.impostor : d.pair.civilian) : null,
          isAlive,
          hasAcked: d.ackedIds.includes(playerId),
          myConsensusVote: consensusVotes[playerId] ?? null,
          myVoteTargetId: d.votes[playerId] ?? null,
          waitingNextRound,
        },
      };
    }

    case 'pick-dont-dodge': {
      const item = d.items[d.round - 1];
      const sideAIds =
        game.phase === 'DEBATE_REVEAL'
          ? Object.entries(d.choices)
              .filter(([, s]) => s === 'A')
              .map(([id]) => id)
          : [];
      const sideBIds =
        game.phase === 'DEBATE_REVEAL'
          ? Object.entries(d.choices)
              .filter(([, s]) => s === 'B')
              .map(([id]) => id)
          : [];
      return {
        public: {
          ...basePublic,
          matchId: d.matchId,
          round: d.round,
          totalRounds: d.totalRounds,
          item,
          chosenPlayerIds: Object.keys(d.choices),
          sideAIds,
          sideBIds,
          minorityCounts: game.phase === 'GAME_OVER' ? d.minorityCounts : null,
        },
        private: {
          myChoice: d.choices[playerId] ?? null,
          waitingNextRound,
        },
      };
    }

    case 'trip-missions': {
      const allMissions = Object.values(d.missionsByPlayer).flat() as Array<{ done: boolean }>;
      const doneCount = allMissions.filter((m) => m.done).length;
      const currentRevealPlayerId =
        game.phase === 'REVEAL_AND_VERIFY' ? d.revealOrder[d.revealIndex] : null;
      return {
        public: {
          ...basePublic,
          totalMissions: allMissions.length,
          reportedDoneCount: doneCount,
          currentRevealPlayerId,
          currentRevealMissions:
            currentRevealPlayerId ? d.missionsByPlayer[currentRevealPlayerId] : null,
          currentRevealVerifiers:
            currentRevealPlayerId ? (d.verifiedBy[currentRevealPlayerId] ?? []) : [],
          finalSummary:
            game.phase === 'GAME_OVER'
              ? d.revealOrder.map((pid: string) => ({
                  playerId: pid,
                  missions: d.missionsByPlayer[pid],
                  verifiersCount: (d.verifiedBy[pid] ?? []).length,
                }))
              : null,
        },
        private: {
          // CHỈ gửi nhiệm vụ bí mật của riêng playerId này
          myMissions: d.missionsByPlayer[playerId] ?? [],
          rerollsLeft: d.rerollsLeft[playerId] ?? 0,
          hasVerifiedCurrent:
            currentRevealPlayerId
              ? (d.verifiedBy[currentRevealPlayerId] ?? []).includes(playerId)
              : false,
          waitingNextRound,
        },
      };
    }
  }
}

/**
 * Xử lý an toàn khi một người chơi rời phòng giữa ván (các trò 02–10)
 * để tránh kẹt lượt hoặc hiển thị tên rỗng.
 */
export function handlePlayerLeftExtraGame(room: RoomInternal, playerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId === 'truth-or-dare') return false;
  const d = game.data as Record<string, any>;

  const minNeeded =
    game.gameId === 'team-cipher'
      ? 4
      : ['most-likely', 'two-truths', 'anonymous-box', 'odd-one-out', 'trip-missions'].includes(
            game.gameId
          )
        ? 3
        : 2;

  if (room.players.length < minNeeded) {
    room.game = null;
    room.status = 'lobby';
    return true;
  }

  if (game.gameId === 'tien-len' || game.gameId === 'xi-dach') {
    return handleCardGamePlayerLeft(room, playerId);
  }
  if (game.gameId === 'doi-sac') {
    return handleDoiSacPlayerLeft(room, playerId);
  }
  if (game.gameId === 'tin-hay-xao') {
    return handleTinHayXaoPlayerLeft(room, playerId);
  }
  if (game.gameId === 'ai-la-thu-pham') {
    return handleAiLaThuPhamPlayerLeft(room, playerId);
  }
  if (game.gameId === 'mat-thu-quan-nho') {
    return handleMatThuPlayerLeft(room, playerId);
  }
  if (game.gameId === 'dem-o-hoi') {
    return handleMaSoiPlayerLeft(room, playerId);
  }
  if (game.gameId === 'ua-ve-gi-vay') {
    return handleUaVePlayerLeft(room, playerId);
  }
  if (game.gameId === 'meo-quay') {
    return handleMeoQuayPlayerLeft(room, playerId);
  }
  if (game.gameId === 'lu-ngon-tu') {
    return handleLuNgonTuPlayerLeft(room, playerId);
  }
  if (game.gameId === 'ca-dao-tuc-ngu') {
    return handleCaDaoPlayerLeft(room, playerId);
  }
  if (
    game.gameId === 'khong-phai-tai-tao' ||
    game.gameId === 'dien-toi-ben' ||
    game.gameId === 'cung-tao-khong'
  ) {
    return handlePartyVoicePlayerLeft(room, playerId);
  }
  if (game.gameId === 'noi-lien-coi') {
    return handleNoiLienCoiPlayerLeft(room, playerId);
  }
  if (game.gameId === 'chot-don-cai-nay') {
    return handleChotDonPlayerLeft(room, playerId);
  }
  if (game.gameId === 'gianh-mic-di') {
    return handleGianhMicPlayerLeft(room, playerId);
  }
  if (game.gameId === 'nhiem-vu-trong-ban') {
    return handleNhiemVuTrongBanPlayerLeft(room, playerId);
  }
  if (game.gameId === 'co-ca-ngua') {
    return handleCaNguaPlayerLeft(room, playerId);
  }
  if (game.gameId === 'co-ty-phu') {
    return handleTyPhuPlayerLeft(room, playerId);
  }

  if (game.gameId === 'most-likely') {
    delete d.votes[playerId];
    // Hủy cả những lá phiếu đã bầu cho người vừa rời phòng để không làm sai tổng tỷ lệ & vương miện
    for (const [voterId, targetId] of Object.entries(d.votes as Record<string, string>)) {
      if (targetId === playerId) {
        delete d.votes[voterId];
      }
    }
    if (game.phase === 'VOTING') {
      const participants = activeParticipatingIds(room);
      if (participants.length > 0 && participants.every((id) => Boolean(d.votes[id]))) {
        finalizeMostLikelyRound(d, game);
      }
    }
    return false;
  }

  if (game.gameId === 'how-well') {
    const prevSpotlightId = d.turnQueue[d.spotlightIndex % d.turnQueue.length];
    d.turnQueue = (d.turnQueue as string[]).filter((id) => id !== playerId);
    delete d.answers[playerId];
    if (d.turnQueue.length < 2) {
      room.game = null;
      room.status = 'lobby';
      return true;
    }
    if (prevSpotlightId === playerId && game.phase === 'ANSWERING') {
      // Nhân vật chính rời phòng -> đổi sang nhân vật chính kế tiếp và làm mới câu trả lời vòng này
      d.spotlightIndex = d.spotlightIndex % d.turnQueue.length;
      d.answers = {};
    } else {
      // Giữ nguyên nhân vật chính cũ nếu người đứng trước họ rời phòng
      const newIdx = d.turnQueue.indexOf(prevSpotlightId);
      d.spotlightIndex = newIdx >= 0 ? newIdx : 0;
      if (game.phase === 'ANSWERING') {
        const curSpotlightId = d.turnQueue[d.spotlightIndex];
        const participants = activeParticipatingIds(room);
        if (d.answers[curSpotlightId] !== undefined && participants.every((id) => d.answers[id] !== undefined)) {
          finalizeHowWellRound(d, game, curSpotlightId);
        }
      }
    }
    return false;
  }

  if (game.gameId === 'two-truths') {
    const prevStorytellerId = d.turnQueue[d.turnIndex % d.turnQueue.length];
    d.turnQueue = (d.turnQueue as string[]).filter((id) => id !== playerId);
    delete d.votes[playerId];
    if (d.turnQueue.length < 3) {
      room.game = null;
      room.status = 'lobby';
      return true;
    }
    if (prevStorytellerId === playerId && (game.phase === 'WRITING' || game.phase === 'GUESSING')) {
      d.turnIndex = d.turnIndex % d.turnQueue.length;
      d.shuffledStatements = [];
      d.shuffledLieIndex = -1;
      d.votes = {};
      game.phase = 'WRITING';
    } else {
      // Giữ nguyên người kể chuyện cũ nếu người đứng trước họ rời phòng
      const newIdx = d.turnQueue.indexOf(prevStorytellerId);
      d.turnIndex = newIdx >= 0 ? newIdx : 0;
      if (game.phase === 'GUESSING') {
        const curStorytellerId = d.turnQueue[d.turnIndex];
        const guessers = activeParticipatingIds(room).filter((id) => id !== curStorytellerId);
        if (guessers.length > 0 && guessers.every((id) => d.votes[id] !== undefined)) {
          finalizeTwoTruthsRound(d, game, curStorytellerId);
        }
      }
    }
    return false;
  }

  if (game.gameId === 'untold-stories') {
    const prevActiveId = d.turnQueue[d.turnIndex % d.turnQueue.length];
    d.turnQueue = (d.turnQueue as string[]).filter((id) => id !== playerId);
    if (d.turnQueue.length === 0) {
      room.game = null;
      room.status = 'lobby';
      return true;
    }
    const newIdx = d.turnQueue.indexOf(prevActiveId);
    d.turnIndex = newIdx >= 0 ? newIdx : d.turnIndex % d.turnQueue.length;
    return false;
  }

  if (game.gameId === 'team-cipher') {
    const prevDescriberA = d.teamA[d.describerIdxA % Math.max(1, d.teamA.length)];
    const prevDescriberB = d.teamB[d.describerIdxB % Math.max(1, d.teamB.length)];
    const activeDescriberId = d.activeTeam === 'A' ? prevDescriberA : prevDescriberB;

    d.teamA = (d.teamA as string[]).filter((id) => id !== playerId);
    d.teamB = (d.teamB as string[]).filter((id) => id !== playerId);
    if (d.teamA.length < 2 || d.teamB.length < 2) {
      room.game = null;
      room.status = 'lobby';
      return true;
    }

    // Giữ nguyên người diễn tả theo ID nếu đồng đội đứng trước họ rời phòng
    const newIdxA = d.teamA.indexOf(prevDescriberA);
    d.describerIdxA = newIdxA >= 0 ? newIdxA : d.describerIdxA % d.teamA.length;
    const newIdxB = d.teamB.indexOf(prevDescriberB);
    d.describerIdxB = newIdxB >= 0 ? newIdxB : d.describerIdxB % d.teamB.length;

    if (activeDescriberId === playerId && game.phase === 'DESCRIBING') {
      d.currentWord = null;
      game.endsAt = null;
      game.phase = 'TURN_SUMMARY';
    }
    return false;
  }

  if (game.gameId === 'odd-one-out') {
    const prevSpeakerId = d.describeOrder[d.describeIndex];
    d.aliveIds = (d.aliveIds as string[]).filter((id) => id !== playerId);
    d.describeOrder = (d.describeOrder as string[]).filter((id) => id !== playerId);
    d.ackedIds = (d.ackedIds as string[]).filter((id) => id !== playerId);
    delete d.votes[playerId];
    // Hủy cả phiếu người khác đã bầu cho người vừa rời phòng để không lệch kết quả
    for (const [voterId, targetId] of Object.entries(d.votes as Record<string, string>)) {
      if (targetId === playerId) delete d.votes[voterId];
    }
    if (d.voteCallVotes) delete d.voteCallVotes[playerId];

    const newSpeakerIdx = d.describeOrder.indexOf(prevSpeakerId);
    d.describeIndex =
      newSpeakerIdx >= 0
        ? newSpeakerIdx
        : d.describeIndex >= d.describeOrder.length
          ? 0
          : d.describeIndex;
    const aliveImpostors = (d.aliveIds as string[]).filter((id) => d.impostorIds.includes(id));
    const aliveCivilians = (d.aliveIds as string[]).filter((id) => !d.impostorIds.includes(id));
    if (aliveImpostors.length === 0) {
      d.winner = 'civilians';
      game.phase = 'GAME_OVER';
    } else if (aliveImpostors.length >= aliveCivilians.length) {
      d.winner = 'impostors';
      game.phase = 'GAME_OVER';
    } else if (game.phase === 'VOTE_CONSENSUS') {
      const connectedAlive = d.aliveIds.filter((id: string) =>
        room.players.some((p) => p.id === id && p.connected)
      );
      if (connectedAlive.length > 0 && connectedAlive.every((id: string) => Boolean(d.voteCallVotes?.[id]))) {
        finalizeOddOneOutConsensus(d, game);
      }
    } else if (game.phase === 'VOTING') {
      const connectedAlive = d.aliveIds.filter((id: string) =>
        room.players.some((p) => p.id === id && p.connected)
      );
      if (connectedAlive.length > 0 && connectedAlive.every((id: string) => Boolean(d.votes[id]))) {
        finalizeOddOneOutVote(d, game);
      }
    }
    return false;
  }

  if (game.gameId === 'pick-dont-dodge') {
    delete d.choices[playerId];
    if (game.phase === 'CHOOSING') {
      const participants = activeParticipatingIds(room);
      if (participants.length > 0 && participants.every((id) => Boolean(d.choices[id]))) {
        finalizePickDontDodgeRound(d, game);
      }
    }
    return false;
  }

  if (game.gameId === 'trip-missions' && Array.isArray(d.revealOrder)) {
    const prevRevealId = d.revealOrder[d.revealIndex];
    d.revealOrder = d.revealOrder.filter((id: string) => id !== playerId);
    const newIdx = d.revealOrder.indexOf(prevRevealId);
    if (newIdx >= 0) {
      d.revealIndex = newIdx;
    } else if (d.revealIndex >= d.revealOrder.length && game.phase === 'REVEAL_AND_VERIFY') {
      game.phase = 'GAME_OVER';
    }
  }

  return false;
}

/**
 * Cho phép chủ phòng bỏ qua lượt bị kẹt khi người giữ lượt mất mạng trong các trò 02–10.
 */
export function skipStuckTurnExtraGame(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId === 'truth-or-dare') return;
  // Chặn tuyệt đối lệnh bỏ lượt khi ván đã kết thúc (không bao giờ mở lại ván từ GAME_OVER / CLOSING / SETTLEMENT!)
  if (game.phase === 'GAME_OVER' || game.phase === 'CLOSING' || game.phase === 'SETTLEMENT') {
    return;
  }
  const d = game.data as Record<string, any>;

  const findNextConnectedIndex = (queue: string[], currentIndex: number): number => {
    for (let step = 1; step <= queue.length; step++) {
      const idx = (currentIndex + step) % queue.length;
      if (room.players.some((p) => p.id === queue[idx] && p.connected)) {
        return idx;
      }
    }
    return (currentIndex + 1) % Math.max(1, queue.length);
  };

  switch (game.gameId) {
    case 'doi-sac': {
      skipDoiSacStuckTurn(room);
      break;
    }
    case 'tin-hay-xao': {
      skipTinHayXaoStuckTurn(room);
      break;
    }
    case 'ai-la-thu-pham': {
      skipAiLaThuPhamStuckTurn(room);
      break;
    }
    case 'mat-thu-quan-nho': {
      skipMatThuStuckTurn(room);
      break;
    }
    case 'dem-o-hoi': {
      skipMaSoiStuckTurn(room);
      break;
    }
    case 'ua-ve-gi-vay': {
      skipUaVeStuckTurn(room);
      break;
    }
    case 'meo-quay': {
      skipMeoQuayStuckTurn(room);
      break;
    }
    case 'lu-ngon-tu': {
      skipLuNgonTuStuckTurn(room);
      break;
    }
    case 'ca-dao-tuc-ngu': {
      skipCaDaoStuckTurn(room);
      break;
    }
    case 'khong-phai-tai-tao':
    case 'dien-toi-ben':
    case 'cung-tao-khong': {
      skipPartyVoiceStuckTurn(room);
      break;
    }
    case 'noi-lien-coi': {
      skipNoiLienCoiStuckTurn(room);
      break;
    }
    case 'chot-don-cai-nay': {
      skipChotDonStuckTurn(room);
      break;
    }
    case 'gianh-mic-di': {
      skipGianhMicStuckTurn(room);
      break;
    }
    case 'tien-len': {
      if (game.phase === 'PLAYING') {
        const seated: string[] = d.seatedIds;
        const curIdx = seated.indexOf(d.activePlayerId);
        d.lastPlay = null;
        d.passedIds = [];
        for (let step = 1; step <= seated.length; step++) {
          const cand = seated[(curIdx + step) % seated.length];
          if (!d.finishOrder.includes(cand) && room.players.some((p) => p.id === cand && p.connected)) {
            d.activePlayerId = cand;
            break;
          }
        }
      }
      break;
    }
    case 'xi-dach': {
      if (game.phase === 'PLAYERS_TURN') {
        const activePid = d.playerIds[d.activeTurnIndex];
        if (activePid) d.playerStatuses[activePid] = 'stood';
        const nextIdx = (d.playerIds as string[]).findIndex((id) => d.playerStatuses[id] === 'waiting');
        if (nextIdx === -1) {
          d.activeTurnIndex = -1;
          game.phase = 'DEALER_TURN';
        } else {
          d.activeTurnIndex = nextIdx;
          d.playerStatuses[d.playerIds[nextIdx]] = 'playing';
        }
      } else if (game.phase === 'DEALER_TURN') {
        settleXiDachAll(d, game, 'Chủ phòng mở xét bài để tiếp tục ván.');
      }
      break;
    }
    case 'two-truths': {
      d.turnIndex = findNextConnectedIndex(d.turnQueue, d.turnIndex);
      d.shuffledStatements = [];
      d.shuffledLieIndex = -1;
      d.votes = {};
      game.phase = 'WRITING';
      break;
    }
    case 'how-well': {
      d.spotlightIndex = findNextConnectedIndex(d.turnQueue, d.spotlightIndex);
      d.answers = {};
      game.phase = 'ANSWERING';
      break;
    }
    case 'untold-stories': {
      d.turnIndex = findNextConnectedIndex(d.turnQueue, d.turnIndex);
      break;
    }
    case 'team-cipher': {
      d.currentWord = null;
      game.endsAt = null;
      game.phase = 'TURN_SUMMARY';
      break;
    }
    case 'odd-one-out': {
      if (game.phase === 'ROLE_REVEAL') {
        game.phase = 'DESCRIBING';
        d.describeIndex = 0;
      } else if (game.phase === 'DESCRIBING') {
        if (d.describeIndex + 1 >= d.describeOrder.length) {
          d.describeIndex = 0;
          d.speakCycleCount = (d.speakCycleCount ?? 0) + 1;
        } else {
          d.describeIndex += 1;
        }
      } else if (game.phase === 'VOTE_CONSENSUS') {
        finalizeOddOneOutConsensus(d, game);
      } else if (game.phase === 'VOTING') {
        finalizeOddOneOutVote(d, game);
      }
      break;
    }
    case 'most-likely': {
      if (game.phase === 'VOTING') finalizeMostLikelyRound(d, game);
      break;
    }
    case 'pick-dont-dodge': {
      if (game.phase === 'CHOOSING') finalizePickDontDodgeRound(d, game);
      break;
    }
    case 'anonymous-box': {
      if (game.phase === 'READING') {
        if (d.currentIndex + 1 >= d.readingOrder.length) game.phase = 'CLOSING';
        else d.currentIndex += 1;
      }
      break;
    }
    case 'trip-missions': {
      if (game.phase === 'REVEAL_AND_VERIFY') {
        if (d.revealIndex + 1 >= d.revealOrder.length) game.phase = 'GAME_OVER';
        else d.revealIndex += 1;
      }
      break;
    }
  }
}

/**
 * Cấp ngay 2 nhiệm vụ bí mật chưa dùng cho người vào muộn khi Nhiệm vụ chuyến đi đang ở pha ACTIVE_TRIP.
 */
export function admitLateJoinerTripMissions(room: RoomInternal, player: RoomPlayerInternal): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'trip-missions' || game.phase !== 'ACTIVE_TRIP') {
    return false;
  }
  const d = game.data as Record<string, any>;
  if (!d.missionsByPlayer[player.id]) {
    d.missionsByPlayer[player.id] = [0, 1].map((k) => {
      const text = d.deck[d.deckCursor % d.deck.length];
      d.deckCursor += 1;
      return { id: `M_${player.id}_${k}`, text, done: false, verified: false };
    });
    d.rerollsLeft[player.id] = 1;
    if (!d.revealOrder.includes(player.id)) {
      d.revealOrder.push(player.id);
    }
  }
  player.participating = true;
  return true;
}
