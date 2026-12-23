import crypto from 'node:crypto';
import type { GenericGameInternalState, RoomInternal } from './types.js';

/**
 * 🎤 GIÀNH MIC ĐI! — Trò giành mic hát trực tiếp tại bàn cho hội 4–12 người.
 * - 120 từ/cụm từ tiếng Việt chia 3 mức độ (Dễ / Vừa / Khó).
 * - Server khóa mic nguyên tử cho người bấm hợp lệ đầu tiên; 12 người bấm cùng lúc chỉ 1 người nhận mic.
 * - Mỗi đề tối đa 2 lượt thử; 1 người không được thử 2 lần trong cùng đề.
 * - Biểu quyết xác nhận theo quorum >= ceil(người nghe / 2), đúng đề > 50% phiếu; thiếu phiếu gia hạn 1 lần.
 * - Người vào muộn tự động nhập cuộc từ đề kế tiếp.
 */

export type MicDifficulty = 'easy' | 'medium' | 'hard';

export interface MicWordCard {
  id: string;
  word: string;
  difficulty: MicDifficulty;
  acceptRule: string;
}

const RULE_EXACT = 'Hát một đoạn bài hát có thật chứa đúng từ hoặc cụm từ này.';
const RULE_PHRASE = 'Hát một đoạn bài hát có thật chứa trọn cụm từ này (không cần đúng cao độ).';

const EASY_WORDS = [
  'yêu', 'anh', 'em', 'mưa', 'đêm', 'nhớ', 'buồn', 'vui', 'tim', 'mắt',
  'tay', 'gió', 'nắng', 'mây', 'trời', 'sao', 'trăng', 'hoa', 'biển', 'phố',
  'nhà', 'đi', 'về', 'xa', 'gần', 'chờ', 'đợi', 'mơ', 'say', 'khóc',
  'cười', 'hát', 'đau', 'thương', 'quên', 'người', 'bạn', 'đời', 'tình', 'xuân',
];

const MEDIUM_WORDS = [
  'con đường', 'mùa đông', 'nụ cười', 'quê hương', 'kỷ niệm', 'thanh xuân', 'người yêu', 'bầu trời',
  'ánh đèn', 'mùa thu', 'cơn gió', 'giấc mơ', 'lời hứa', 'hạnh phúc', 'cô đơn', 'nước mắt',
  'bàn tay', 'ánh mắt', 'mùa hạ', 'dòng sông', 'góc phố', 'cà phê', 'ngày mai', 'hôm qua',
  'phút giây', 'trái tim', 'đôi môi', 'bình yên', 'lặng im', 'xa nhau', 'trở về', 'chuyến xe',
  'chiều tà', 'đêm nay', 'tháng năm', 'tình đầu', 'người cũ', 'phai phôi', 'mộng mơ', 'rời xa',
];

const HARD_WORDS = [
  'sân ga', 'bức thư', 'hoàng hôn', 'bình minh', 'phố cổ', 'đồi thông', 'cánh chim', 'dấu chân',
  'hương hoa', 'làn khói', 'tiếng đàn', 'đêm thâu', 'ngọn đèn', 'sương rơi', 'mảnh trăng', 'vết xước',
  'lạc lối', 'chênh vênh', 'bão giông', 'ngược chiều', 'khoảng lặng', 'một mình', 'đường dài', 'hành trang',
  'đà lạt', 'sài gòn', 'hà nội', 'mùa mưa', 'cửa sổ', 'ban công', 'ly trà', 'khúc ca',
  'mảnh ghép', 'vội vàng', 'đánh mất', 'níu giữ', 'chạm mặt', 'thức trắng', 'chuyến tàu', 'bến đỗ',
];

export const GIANH_MIC_WORDS: MicWordCard[] = [
  ...EASY_WORDS.map((w, i) => ({
    id: `gm-e-${i + 1}`,
    word: w,
    difficulty: 'easy' as const,
    acceptRule: RULE_EXACT,
  })),
  ...MEDIUM_WORDS.map((w, i) => ({
    id: `gm-m-${i + 1}`,
    word: w,
    difficulty: 'medium' as const,
    acceptRule: RULE_PHRASE,
  })),
  ...HARD_WORDS.map((w, i) => ({
    id: `gm-h-${i + 1}`,
    word: w,
    difficulty: 'hard' as const,
    acceptRule: RULE_PHRASE,
  })),
];

export type GianhMicPhase =
  | 'READY'
  | 'OPEN'
  | 'START_SING'
  | 'SINGING'
  | 'VERIFY'
  | 'RESULT'
  | 'GAME_OVER';

export interface GianhMicRoundRecord {
  round: number;
  word: string;
  difficulty: MicDifficulty;
  winnerId: string | null;
  outcome: 'scored' | 'skipped' | 'failed' | 'no_quorum';
  attemptsUsed: number;
}

export interface GianhMicData {
  matchId: string;
  roundId: string;
  roundIndex: number;
  totalRounds: number;
  currentCard: MicWordCard;
  usedWordIds: string[];
  attempt: number; // 1 hoặc 2
  attemptId: string | null;
  attemptedPlayerIds: string[];
  micHolderId: string | null;
  votes: Record<string, boolean>; // true = Đúng đề, false = Chưa đúng
  verifyExtended: boolean;
  scores: Record<string, number>;
  history: GianhMicRoundRecord[];
  lastResult: {
    outcome: 'scored' | 'skipped' | 'failed' | 'no_quorum';
    singerId: string | null;
    word: string;
    yesCount: number;
    noCount: number;
    message: string;
  } | null;
  lastNotice: string | null;
  processedActionIds: string[];
}

const READY_MS = 3_000;
const OPEN_MS = 12_000;
const START_SING_MS = 5_000;
const SINGING_MS = 15_000;
const VERIFY_MS = 10_000;
const RESULT_MS = 3_000;
const MAX_ACTION_IDS = 150;

function drawUniqueWord(usedIds: string[], roundIndex: number): MicWordCard {
  // Pha trộn độ khó tự nhiên: đầu ván ưu tiên dễ/vừa, sau tăng dần
  const preferredDiff: MicDifficulty =
    roundIndex < 3 ? 'easy' : roundIndex < 7 ? 'medium' : 'hard';
  let pool = GIANH_MIC_WORDS.filter(
    (c) => c.difficulty === preferredDiff && !usedIds.includes(c.id)
  );
  if (pool.length === 0) {
    pool = GIANH_MIC_WORDS.filter((c) => !usedIds.includes(c.id));
  }
  if (pool.length === 0) {
    usedIds.length = 0;
    pool = GIANH_MIC_WORDS;
  }
  const picked = pool[Math.floor(Math.random() * pool.length)];
  usedIds.push(picked.id);
  return picked;
}

function recordActionId(d: GianhMicData, actionId?: string): boolean {
  if (!actionId || typeof actionId !== 'string') return true;
  if (d.processedActionIds.includes(actionId)) return false;
  d.processedActionIds.push(actionId);
  if (d.processedActionIds.length > MAX_ACTION_IDS) {
    d.processedActionIds.splice(0, d.processedActionIds.length - MAX_ACTION_IDS);
  }
  return true;
}

function getEligibleListeners(room: RoomInternal, d: GianhMicData): string[] {
  return room.players
    .filter((p) => p.connected && p.participating && p.id !== d.micHolderId)
    .map((p) => p.id);
}

function startWordRound(
  room: RoomInternal,
  d: GianhMicData,
  game: GenericGameInternalState,
  roundIndex: number,
  now: number
): void {
  // Người vào muộn nhập cuộc từ đề mới!
  for (const p of room.players) {
    if (p.connected && !p.participating) {
      p.participating = true;
      if (d.scores[p.id] === undefined) d.scores[p.id] = 0;
    }
  }

  d.roundIndex = roundIndex;
  d.roundId = `${d.matchId}:r${roundIndex}`;
  d.currentCard = drawUniqueWord(d.usedWordIds, roundIndex);
  d.attempt = 1;
  d.attemptId = null;
  d.attemptedPlayerIds = [];
  d.micHolderId = null;
  d.attemptId = null;
  d.votes = {};
  d.verifyExtended = false;
  d.lastResult = null;
  d.lastNotice = null;

  game.phase = 'READY';
  game.endsAt = now + READY_MS;
}

function finishRoundResult(
  d: GianhMicData,
  game: GenericGameInternalState,
  outcome: 'scored' | 'skipped' | 'failed' | 'no_quorum',
  singerId: string | null,
  yesCount: number,
  noCount: number,
  message: string,
  now: number
): void {
  d.lastResult = {
    outcome,
    singerId,
    word: d.currentCard.word,
    yesCount,
    noCount,
    message,
  };
  d.history.push({
    round: d.roundIndex + 1,
    word: d.currentCard.word,
    difficulty: d.currentCard.difficulty,
    winnerId: outcome === 'scored' ? singerId : null,
    outcome,
    attemptsUsed: d.attempt,
  });
  d.micHolderId = null;
  d.attemptId = null;
  d.votes = {};
  game.phase = 'RESULT';
  game.endsAt = now + RESULT_MS;
}

function openSecondChanceOrFail(
  d: GianhMicData,
  game: GenericGameInternalState,
  message: string,
  now: number,
  failOutcome: 'failed' | 'no_quorum' = 'failed'
): void {
  if (d.attempt < 2) {
    d.attempt = 2;
    d.attemptId = null;
    d.micHolderId = null;
    d.votes = {};
    d.verifyExtended = false;
    d.lastNotice = `${message} Mở cơ hội thứ hai!`;
    game.phase = 'OPEN';
    game.endsAt = now + OPEN_MS;
  } else {
    finishRoundResult(d, game, failOutcome, null, 0, 0, message, now);
  }
}

function resolveVerification(
  room: RoomInternal,
  d: GianhMicData,
  game: GenericGameInternalState,
  now: number,
  timedOut: boolean
): string | null {
  const listeners = getEligibleListeners(room, d);
  const quorum = Math.max(1, Math.ceil(listeners.length / 2));
  const entries = Object.values(d.votes);
  const totalVotes = entries.length;
  const yesCount = entries.filter(Boolean).length;
  const noCount = totalVotes - yesCount;

  if (timedOut && totalVotes < quorum) {
    if (!d.verifyExtended) {
      d.verifyExtended = true;
      d.lastNotice = `Chưa đủ người xác nhận (${totalVotes}/${quorum}) — gia hạn thêm 10 giây!`;
      game.endsAt = now + VERIFY_MS;
      return d.lastNotice;
    }
    // Gia hạn rồi vẫn thiếu -> hủy lần thử, không tính hát sai
    openSecondChanceOrFail(
      d,
      game,
      'Chưa đủ người xác nhận nên hủy lần thử này (không tính hát sai).',
      now,
      'no_quorum'
    );
    return 'Hủy lần thử do chưa đủ phiếu xác nhận.';
  }

  // Đủ phiếu hoặc hết giờ đã đạt quorum -> Đúng đề phải > 50% tổng phiếu đã gửi
  const approved = totalVotes >= quorum && yesCount > totalVotes / 2;
  const singer = room.players.find((p) => p.id === d.micHolderId);
  const singerName = singer?.name ?? 'Người hát';

  if (approved && d.micHolderId) {
    d.scores[d.micHolderId] = (d.scores[d.micHolderId] ?? 0) + 1;
    finishRoundResult(
      d,
      game,
      'scored',
      d.micHolderId,
      yesCount,
      noCount,
      `Chuẩn bài! +1 điểm cho ${singerName}!`,
      now
    );
    return `+1 điểm cho ${singerName}!`;
  }

  openSecondChanceOrFail(
    d,
    game,
    `${singerName} hát chưa đúng đề (${yesCount}/${totalVotes} phiếu đồng ý).`,
    now,
    'failed'
  );
  return 'Chưa đúng đề!';
}

export function createGianhMicState(room: RoomInternal): GenericGameInternalState {
  const settings = room.gameSettingsByGame?.['gianh-mic-di'] ?? {};
  const totalRounds =
    settings.roundCount && settings.roundCount >= 4 && settings.roundCount <= 20
      ? settings.roundCount
      : 10;
  const matchId = `gm-${crypto.randomBytes(4).toString('hex')}`;
  const scores: Record<string, number> = {};
  for (const p of room.players) {
    if (p.participating) scores[p.id] = 0;
  }

  const data: GianhMicData = {
    matchId,
    roundId: `${matchId}:r0`,
    roundIndex: 0,
    totalRounds,
    currentCard: GIANH_MIC_WORDS[0],
    usedWordIds: [],
    attempt: 1,
    attemptId: null,
    attemptedPlayerIds: [],
    micHolderId: null,
    votes: {},
    verifyExtended: false,
    scores,
    history: [],
    lastResult: null,
    lastNotice: null,
    processedActionIds: [],
  };

  const game: GenericGameInternalState = {
    gameId: 'gianh-mic-di',
    phase: 'READY',
    endsAt: null,
    paused: false,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, any>,
  };

  startWordRound(room, data, game, 0, Date.now());
  return game;
}

export function handleGianhMicAction(
  room: RoomInternal,
  playerId: string,
  actionType: string,
  payload?: Record<string, any>
): { ok: true; toast?: string } | { ok: false; code: string; message: string } {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'gianh-mic-di') {
    return { ok: false, code: 'NO_GAME', message: 'Chưa vào trò Giành Mic Đi!.' };
  }
  const d = game.data as unknown as GianhMicData;
  const isHost = room.hostId === playerId;
  const now = Date.now();

  // Bắt buộc có matchId hợp lệ cho mọi thao tác
  if (typeof payload?.matchId !== 'string' || payload.matchId !== d.matchId) {
    return { ok: false, code: 'STALE_MATCH', message: 'Thiếu hoặc sai mã ván hiện tại.' };
  }
  // Bắt buộc có roundId hợp lệ cho mọi thao tác trong đề (trừ new_round)
  if (actionType !== 'new_round') {
    if (typeof payload?.roundId !== 'string' || payload.roundId !== d.roundId) {
      return { ok: false, code: 'STALE_ROUND', message: 'Thiếu hoặc sai mã đề hiện tại.' };
    }
  }
  if (!recordActionId(d, payload?.actionId)) {
    return { ok: true };
  }

  const player = room.players.find((p) => p.id === playerId);

  switch (actionType) {
    case 'grab_mic': {
      if (game.phase !== 'OPEN') {
        return { ok: false, code: 'MIC_LOCKED', message: 'Hiện không thể giành mic.' };
      }
      if (game.endsAt !== null && now > game.endsAt) {
        return { ok: false, code: 'TIMEOUT', message: 'Đã hết giờ giành mic cho đề này.' };
      }
      if (!player || !player.participating) {
        return { ok: false, code: 'SPECTATOR', message: 'Bạn vào giữa đề này — đề sau vào giành mic liền nha!' };
      }
      if (d.micHolderId !== null) {
        return { ok: false, code: 'MIC_TAKEN', message: 'Có người giành mic nhanh hơn rồi!' };
      }
      if (d.attemptedPlayerIds.includes(playerId)) {
        return { ok: false, code: 'ALREADY_TRIED', message: 'Bạn đã thử đề này rồi, nhường cơ hội cho hội nha.' };
      }

      // Khóa mic nguyên tử trên server & cấp attemptId riêng cho lần hát này
      d.micHolderId = playerId;
      d.attemptId = `${d.roundId}:a${d.attempt}:${crypto.randomBytes(3).toString('hex')}`;
      d.attemptedPlayerIds.push(playerId);
      d.votes = {};
      d.verifyExtended = false;
      d.lastNotice = null;
      game.phase = 'START_SING';
      game.endsAt = now + START_SING_MS;
      return { ok: true, toast: `🎤 Mic của ${player.name}!` };
    }

    case 'start_singing': {
      if (game.phase !== 'START_SING') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở bước chuẩn bị hát.' };
      }
      if (!d.attemptId || payload?.attemptId !== d.attemptId) {
        return { ok: false, code: 'STALE_ATTEMPT', message: 'Thao tác thuộc lần hát trước.' };
      }
      if (playerId !== d.micHolderId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người giữ mic mới bắt đầu hát.' };
      }
      game.phase = 'SINGING';
      game.endsAt = now + SINGING_MS;
      return { ok: true };
    }

    case 'give_up': {
      if (game.phase !== 'START_SING' && game.phase !== 'SINGING') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở lượt hát.' };
      }
      if (!d.attemptId || payload?.attemptId !== d.attemptId) {
        return { ok: false, code: 'STALE_ATTEMPT', message: 'Thao tác thuộc lần hát trước.' };
      }
      if (playerId !== d.micHolderId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người giữ mic mới bấm Bí rồi.' };
      }
      openSecondChanceOrFail(
        d,
        game,
        `${player?.name ?? 'Người giữ mic'} bấm Bí rồi!`,
        now,
        'failed'
      );
      return { ok: true, toast: 'Đã trả mic!' };
    }

    case 'finish_singing': {
      if (game.phase !== 'SINGING' && game.phase !== 'START_SING') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở lượt hát.' };
      }
      if (!d.attemptId || payload?.attemptId !== d.attemptId) {
        return { ok: false, code: 'STALE_ATTEMPT', message: 'Thao tác thuộc lần hát trước.' };
      }
      if (playerId !== d.micHolderId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người giữ mic mới bấm Xong rồi.' };
      }
      d.votes = {};
      d.verifyExtended = false;
      game.phase = 'VERIFY';
      game.endsAt = now + VERIFY_MS;
      return { ok: true, toast: 'Hát xong! Mời cả hội xác nhận Đúng đề / Chưa đúng.' };
    }

    case 'verify_vote': {
      if (game.phase !== 'VERIFY') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Chưa mở bước xác nhận.' };
      }
      if (!d.attemptId || payload?.attemptId !== d.attemptId) {
        return { ok: false, code: 'STALE_ATTEMPT', message: 'Phiếu xác nhận thuộc lần hát trước, đã bỏ qua.' };
      }
      if (game.endsAt !== null && now > game.endsAt) {
        return { ok: false, code: 'TIMEOUT', message: 'Đã hết giờ xác nhận.' };
      }
      if (playerId === d.micHolderId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Người hát không được tự xác nhận cho mình.' };
      }
      if (!player || !player.participating) {
        return { ok: false, code: 'SPECTATOR', message: 'Bạn sẽ tham gia xác nhận từ đề tiếp theo nha.' };
      }
      if (d.votes[playerId] !== undefined) {
        return { ok: false, code: 'ALREADY_VOTED', message: 'Bạn đã gửi xác nhận cho lượt hát này rồi.' };
      }
      if (typeof payload?.valid !== 'boolean') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn xác nhận không hợp lệ.' };
      }

      d.votes[playerId] = payload.valid;
      const listeners = getEligibleListeners(room, d);
      if (listeners.length > 0 && listeners.every((id) => d.votes[id] !== undefined)) {
        const msg = resolveVerification(room, d, game, now, false);
        return { ok: true, toast: msg ?? undefined };
      }
      return { ok: true };
    }

    case 'new_round': {
      if (game.phase !== 'GAME_OVER') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
      }
      if (!isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới bắt đầu ván mới.' };
      }
      for (const p of room.players) {
        if (p.connected) p.participating = true;
      }
      room.game = createGianhMicState(room);
      return { ok: true, toast: 'Bắt đầu ván Giành Mic Đi! mới!' };
    }

    default:
      return { ok: false, code: 'UNKNOWN_ACTION', message: 'Hành động không hỗ trợ.' };
  }
}

export function tickGianhMicTimer(room: RoomInternal, now: number): string | null {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'gianh-mic-di' || game.paused || game.endsAt === null) return null;
  if (now < game.endsAt) return null;

  const d = game.data as unknown as GianhMicData;

  switch (game.phase as GianhMicPhase) {
    case 'READY':
      game.phase = 'OPEN';
      game.endsAt = now + OPEN_MS;
      return `Mở đề: “${d.currentCard.word}” — Giành mic đi!`;

    case 'OPEN':
      finishRoundResult(
        d,
        game,
        'skipped',
        null,
        0,
        0,
        `Hết giờ giành mic cho từ “${d.currentCard.word}” — bỏ qua đề này.`,
        now
      );
      return 'Hết giờ giành mic — chuyển đề tiếp theo.';

    case 'START_SING':
      game.phase = 'SINGING';
      game.endsAt = now + SINGING_MS;
      return null;

    case 'SINGING':
      d.votes = {};
      d.verifyExtended = false;
      game.phase = 'VERIFY';
      game.endsAt = now + VERIFY_MS;
      return 'Hết 15 giây hát — mời cả hội xác nhận!';

    case 'VERIFY':
      return resolveVerification(room, d, game, now, true);

    case 'RESULT': {
      const nextIndex = d.roundIndex + 1;
      if (nextIndex >= d.totalRounds) {
        game.phase = 'GAME_OVER';
        game.endsAt = null;
        return 'Hết đề! Mở bảng tổng kết Giành Mic Đi!';
      }
      startWordRound(room, d, game, nextIndex, now);
      return null;
    }

    default:
      return null;
  }
}

export function handleGianhMicPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'gianh-mic-di' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as GianhMicData;
  const now = Date.now();

  const activeCount = room.players.filter((p) => p.participating).length;
  if (activeCount < 2) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    return false;
  }

  // Người giữ mic rời phòng -> trả mic và mở cơ hội cho người khác
  if (d.micHolderId === playerId && (game.phase === 'START_SING' || game.phase === 'SINGING')) {
    d.micHolderId = null;
    d.attemptId = null;
    d.votes = {};
    d.verifyExtended = false;
    d.lastNotice = 'Người giữ mic vừa rời phòng — trả lại mic cho cả hội!';
    game.phase = 'OPEN';
    game.endsAt = now + OPEN_MS;
    return false;
  }

  // Người nghe rời phòng trong lúc VERIFY -> xóa phiếu & kiểm tra xem số còn lại đã đủ hết chưa
  if (game.phase === 'VERIFY') {
    delete d.votes[playerId];
    const listeners = getEligibleListeners(room, d);
    if (listeners.length > 0 && listeners.every((id) => d.votes[id] !== undefined)) {
      resolveVerification(room, d, game, now, false);
    }
  }

  return false;
}

export function skipGianhMicStuckTurn(room: RoomInternal): void {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'gianh-mic-di' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as GianhMicData;
  const now = Date.now();
  const nextIndex = d.roundIndex + 1;
  if (nextIndex >= d.totalRounds) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
  } else {
    startWordRound(room, d, game, nextIndex, now);
  }
}

export function buildGianhMicView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, any>; private: Record<string, any> } {
  const d = game.data as unknown as GianhMicData;
  const viewer = room.players.find((p) => p.id === viewerId);
  const listeners = getEligibleListeners(room, d);
  const quorum = Math.max(1, Math.ceil(listeners.length / 2));

  // Xếp hạng có đồng hạng
  const sorted = Object.entries(d.scores)
    .map(([playerId, score]) => ({ playerId, score }))
    .sort((a, b) => b.score - a.score);
  const leaderboard: Array<{ playerId: string; score: number; rank: number }> = [];
  let prev: number | null = null;
  let rank = 0;
  sorted.forEach((e, idx) => {
    if (prev === null || e.score < prev) {
      rank = idx + 1;
      prev = e.score;
    }
    leaderboard.push({ ...e, rank });
  });

  // Không lộ từ khi đang READY!
  const revealWord = game.phase !== 'READY';

  return {
    public: {
      gameId: 'gianh-mic-di',
      matchId: d.matchId,
      roundId: d.roundId,
      phase: game.phase,
      round: d.roundIndex + 1,
      totalRounds: d.totalRounds,
      endsAt: game.endsAt,
      serverNow: Date.now(),
      paused: game.paused,
      word: revealWord ? d.currentCard.word : null,
      difficulty: revealWord ? d.currentCard.difficulty : null,
      acceptRule: revealWord ? d.currentCard.acceptRule : null,
      attempt: d.attempt,
      attemptId: d.attemptId,
      attemptedPlayerIds: d.attemptedPlayerIds,
      micHolderId: d.micHolderId,
      votedCount: Object.keys(d.votes).length,
      eligibleListenerCount: listeners.length,
      quorumNeeded: quorum,
      verifyExtended: d.verifyExtended,
      scores: d.scores,
      leaderboard,
      lastResult: d.lastResult,
      lastNotice: d.lastNotice,
      history: d.history,
    },
    private: {
      participating: Boolean(viewer?.participating),
      isMicHolder: d.micHolderId === viewerId,
      alreadyTried: d.attemptedPlayerIds.includes(viewerId),
      canGrabMic:
        game.phase === 'OPEN' &&
        d.micHolderId === null &&
        Boolean(viewer?.participating) &&
        !d.attemptedPlayerIds.includes(viewerId),
      canVerify:
        game.phase === 'VERIFY' &&
        d.micHolderId !== viewerId &&
        Boolean(viewer?.participating) &&
        d.votes[viewerId] === undefined,
      myVote: d.votes[viewerId] ?? null,
    },
  };
}
