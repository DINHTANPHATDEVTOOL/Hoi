import { GAME_PLAYER_LIMITS, type AvatarId, type GameId, type TodConfig } from './types.js';

const VALID_AVATARS = new Set<AvatarId>([
  'fox',
  'owl',
  'lantern',
  'teapot',
  'tent',
  'pine',
  'compass',
  'notebook',
  'beret',
  'glasses',
  'buns',
  'scarf',
]);

const VALID_GAMES = new Set<GameId>(Object.keys(GAME_PLAYER_LIMITS) as GameId[]);
const VALID_LEVELS = new Set(['nhe-nhang', 'sau-sac', 'lay-loi']);
const VALID_TIMERS = new Set([0, 60, 90]);
const VALID_ROUNDS = new Set([6, 8, 12, 16]);

export function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

export function asString(v: unknown, maxLen = 200): string | null {
  if (typeof v !== 'string') return null;
  const trimmed = v.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, maxLen);
}

export function asOptionalString(v: unknown, maxLen = 200): string | undefined | null {
  if (v === undefined || v === null || v === '') return undefined;
  if (typeof v !== 'string') return null; // sai kiểu dữ liệu
  return v.trim().slice(0, maxLen);
}

export function isValidAvatar(v: unknown): v is AvatarId {
  return typeof v === 'string' && VALID_AVATARS.has(v as AvatarId);
}

export function isValidGameId(v: unknown): v is GameId {
  return typeof v === 'string' && VALID_GAMES.has(v as GameId);
}

export function validatePartialTodConfig(
  raw: unknown
): { ok: true; value: Partial<TodConfig> } | { ok: false; message: string } {
  if (raw === undefined) return { ok: true, value: {} };
  if (!isPlainObject(raw)) {
    return { ok: false, message: 'Cấu hình trò chơi không hợp lệ.' };
  }

  const out: Partial<TodConfig> = {};
  if (raw.level !== undefined) {
    if (typeof raw.level !== 'string' || !VALID_LEVELS.has(raw.level)) {
      return { ok: false, message: 'Mức độ câu hỏi không hợp lệ.' };
    }
    out.level = raw.level as TodConfig['level'];
  }
  if (raw.timerSeconds !== undefined) {
    if (typeof raw.timerSeconds !== 'number' || !VALID_TIMERS.has(raw.timerSeconds)) {
      return { ok: false, message: 'Thời lượng đồng hồ không hợp lệ.' };
    }
    out.timerSeconds = raw.timerSeconds as TodConfig['timerSeconds'];
  }
  if (raw.totalRounds !== undefined) {
    if (typeof raw.totalRounds !== 'number' || !VALID_ROUNDS.has(raw.totalRounds)) {
      return { ok: false, message: 'Số vòng chơi không hợp lệ.' };
    }
    out.totalRounds = raw.totalRounds as TodConfig['totalRounds'];
  }
  if (raw.rerollsPerPlayer !== undefined) {
    if (
      typeof raw.rerollsPerPlayer !== 'number' ||
      !Number.isInteger(raw.rerollsPerPlayer) ||
      raw.rerollsPerPlayer < 0 ||
      raw.rerollsPerPlayer > 3
    ) {
      return { ok: false, message: 'Số lượt đổi bài phải từ 0 đến 3.' };
    }
    out.rerollsPerPlayer = raw.rerollsPerPlayer;
  }

  return { ok: true, value: out };
}
