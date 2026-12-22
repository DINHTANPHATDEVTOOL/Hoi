import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type UaVeMode = 'quick' | 'full';
export type UaVeStepKind = 'prompt' | 'draw' | 'guess';
export type UaVeReactionKey = 'dinh' | 'hieu_sao' | 'cuu';

export interface DrawStroke {
  tool: 'pen' | 'eraser';
  color: string;
  size: 'sm' | 'md' | 'lg';
  /** Tọa độ chuẩn hóa [0..1, 0..1] theo khung vẽ tỷ lệ 4:3 để mọi thiết bị hiển thị đồng nhất */
  points: Array<[number, number]>;
}

export interface UaVeEntry {
  stepIndex: number;
  kind: UaVeStepKind;
  authorId: string;
  authorName: string;
  text: string | null;
  strokes: DrawStroke[];
  submitted: boolean;
  /** Ghi chú trung tính khi hết giờ, bỏ trống hoặc người chơi rời phòng */
  statusNote: string | null;
  isEmptyDraw: boolean;
  isFallbackText: boolean;
  reactions: Record<UaVeReactionKey, number>;
  reactedBy: Record<string, UaVeReactionKey[]>;
}

export interface UaVeChain {
  chainIndex: number;
  ownerId: string;
  ownerName: string;
  entries: UaVeEntry[];
}

export interface UaVeData {
  matchId: string;
  mode: UaVeMode;
  roundNumber: number;
  /** Thứ tự vòng truyền cố định suốt ván — tuyệt đối không xáo lại hay dồn mảng khi có người rời */
  order: string[];
  leftIds: string[];
  totalSteps: number;
  stepIndex: number;
  stepKind: UaVeStepKind;
  chains: UaVeChain[];
  /** Bản nháp tạm thời của từng người ở bước hiện tại (để khôi phục khi reload / tự nộp khi hết giờ) */
  draftTexts: Record<string, string>;
  draftStrokes: Record<string, DrawStroke[]>;
  /** Bộ 3 gợi ý riêng cho từng người ở bước viết câu đầu */
  suggestionsByPlayer: Record<string, string[]>;
  /** Trạng thái màn khui đồng bộ */
  revealChainIndex: number;
  revealStepIndex: number;
  lastActionNote: string;
}

const VALID_COLORS = new Set([
  '#203B32',
  '#B9462E',
  '#285847',
  '#D6AD54',
  '#3B76A8',
  '#7A4E8C',
  '#C9735B',
  '#68736C',
]);
const VALID_SIZES = new Set(['sm', 'md', 'lg']);
const VALID_REACTIONS = new Set<UaVeReactionKey>(['dinh', 'hieu_sao', 'cuu']);

const STEP_DURATIONS_MS: Record<UaVeStepKind, number> = {
  prompt: 45_000,
  draw: 75_000,
  guess: 35_000,
};

export const UA_VE_SUGGESTIONS: string[] = [
  'Một chú vịt đang xin nghỉ phép.',
  'Đi săn mây nhưng ngủ quên.',
  'Con mèo giữ quỹ chuyến đi.',
  'Một con mèo đang săn mây ở Đà Lạt.',
  'Chú chó đội nón lá đi uống cà phê.',
  'Capybara đang họp online dưới suối.',
  'Bánh mì biết chạy trốn khỏi chảo.',
  'Con ếch làm hướng dẫn viên du lịch.',
  'Gấu trúc đi cắm trại nhưng quên lều.',
  'Tách trà sữa đang đọc bản đồ.',
  'Hội bạn đẩy xe lên dốc giữa trời mưa.',
  'Con cáo nướng khoai lang bị khét.',
  'Rái cá đang chia tiền ăn tối.',
  'Khủng long nhỏ đi lạc vào quán cà phê.',
  'Chim cánh cụt đi tắm biển mùa hè.',
  'Chú thỏ xách vali nặng gấp đôi người.',
  'Cả nhóm chụp ảnh nhưng ai cũng nhắm mắt.',
  'Con gà gọi báo thức lúc hai giờ sáng.',
  'Bóng ma sợ tiếng nồi lẩu sôi.',
  'Chú gấu đang cố luồn chỉ vào kim.',
  'Một chiếc ghế trống biết kể chuyện.',
  'Đôi dép tổ ong đi leo núi.',
  'Con mèo tập yoga trên bàn cà phê.',
  'Người ngoài hành tinh lần đầu ăn bún bò.',
  'Chú chó làm thu ngân quán trà sữa.',
  'Con ếch đội mũ bảo hiểm chạy xe ôm.',
  'Gấu trúc đi cắt tóc mái bị lẹm.',
  'Capybara đang nướng xiên bẩn ven đường.',
  'Bóng ma sợ tiếng chuông báo thức sáng thứ Hai.',
  'Chú vịt ôm phao đi bơi trong ly cà phê.',
  'Con mèo đang tính tiền chia bill cho cả hội.',
  'Khủng long nhỏ không với tới nút bấm thang máy.',
  'Chim cánh cụt đi ăn lẩu Thái chảy mồ hôi.',
  'Con cáo quên mật khẩu Wi-Fi quán quen.',
  'Chú thỏ đi săn sale lúc nửa đêm.',
  'Ông già Noel đi giao hàng bằng xe máy.',
  'Hai con mèo đang oẳn tù tì giành miếng bánh.',
  'Tách cà phê đang cõng một người buồn ngủ.',
  'Chiếc vali cố nuốt thêm đôi giày cuối cùng.',
  'Con gà đứng hát karaoke trước quạt máy.',
  'Nàng tiên cá đi lạc vào hồ Xuân Hương.',
  'Chú gấu đi cắm trại nhưng mang nhầm cái chảo.',
  'Người tuyết đang ngồi phơi nắng ở bãi biển.',
  'Con rái cá đang chụp ảnh sống ảo dưới mưa.',
  'Siêu nhân dừng lại mua ổ bánh mì pate.',
];

const UA_VE_FALLBACK_PROMPTS: string[] = [
  'Một nhân vật bí ẩn đang vội đi đâu đó.',
  'Cả hội ngồi uống nước mà quên mang ví.',
  'Một chú mèo đang nhìn chằm chằm vào ly trà.',
  'Chuyến đi dã ngoại gặp một cơn gió lớn.',
  'Ai đó đang giấu một chiếc bánh sau lưng.',
  'Một con vịt đang tập đi xe đạp.',
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickRandomSuggestions(count = 3, exclude: string[] = []): string[] {
  const pool = UA_VE_SUGGESTIONS.filter((s) => !exclude.includes(s));
  const picked = shuffle(pool.length >= count ? pool : UA_VE_SUGGESTIONS).slice(0, count);
  return picked;
}

function pickFallbackPrompt(): string {
  return UA_VE_FALLBACK_PROMPTS[crypto.randomInt(0, UA_VE_FALLBACK_PROMPTS.length)];
}

function stepKindFor(stepIndex: number): UaVeStepKind {
  if (stepIndex === 0) return 'prompt';
  return stepIndex % 2 === 1 ? 'draw' : 'guess';
}

function sanitizeText(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\s+/g, ' ').trim().slice(0, 100);
}

/** Rút gọn đều số điểm trong 1 nét vẽ để giữ nguyên trọn vẹn hình dáng từ đầu đến cuối (không cắt cụt đuôi nét!) */
function downsamplePoints(pts: Array<[number, number]>, maxPts: number): Array<[number, number]> {
  if (pts.length <= maxPts) return pts;
  const res: Array<[number, number]> = [pts[0]];
  const step = (pts.length - 1) / (maxPts - 1);
  for (let i = 1; i < maxPts - 1; i += 1) {
    res.push(pts[Math.round(i * step)]);
  }
  res.push(pts[pts.length - 1]);
  return res;
}

export function sanitizeStrokes(raw: unknown): DrawStroke[] {
  if (!Array.isArray(raw)) return [];
  const out: DrawStroke[] = [];
  const maxStrokes = 220;
  const maxPts = 320;
  for (let i = 0; i < Math.min(raw.length, maxStrokes); i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const s = item as Record<string, unknown>;
    const tool = s.tool === 'eraser' ? 'eraser' : 'pen';
    const color =
      typeof s.color === 'string' && VALID_COLORS.has(s.color) ? s.color : '#203B32';
    const size =
      typeof s.size === 'string' && VALID_SIZES.has(s.size)
        ? (s.size as 'sm' | 'md' | 'lg')
        : 'md';
    if (!Array.isArray(s.points) || s.points.length === 0) continue;
    const rawPts: Array<[number, number]> = [];
    for (let j = 0; j < Math.min(s.points.length, 4000); j += 1) {
      const pt = s.points[j];
      if (!Array.isArray(pt) || pt.length < 2) continue;
      const x = Number(pt[0]);
      const y = Number(pt[1]);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      const cx = Math.round(Math.max(0, Math.min(1, x)) * 10000) / 10000;
      const cy = Math.round(Math.max(0, Math.min(1, y)) * 10000) / 10000;
      rawPts.push([cx, cy]);
    }
    if (rawPts.length > 0) {
      out.push({ tool, color, size, points: downsamplePoints(rawPts, maxPts) });
    }
  }
  return out;
}

function hasVisibleInk(strokes: DrawStroke[]): boolean {
  return strokes.some((s) => s.tool === 'pen' && s.points.length > 0);
}

function nameOf(room: RoomInternal, playerId: string): string {
  return room.players.find((p) => p.id === playerId)?.name ?? 'Bạn chơi';
}

/** Với danh sách order cố định dài N, tại bước s, người đứng vị trí pIdx làm chuỗi nào? */
export function chainIndexForPlayer(playerOrderIdx: number, stepIndex: number, n: number): number {
  return (((playerOrderIdx - (stepIndex % n)) % n) + n) % n;
}

/** Tại bước s, chuỗi chainIdx được giao cho người chơi nào? */
export function authorIdForChainStep(order: string[], chainIdx: number, stepIndex: number): string {
  return order[(chainIdx + stepIndex) % order.length];
}

function createEmptyEntry(
  room: RoomInternal,
  order: string[],
  chainIdx: number,
  stepIndex: number
): UaVeEntry {
  const authorId = authorIdForChainStep(order, chainIdx, stepIndex);
  return {
    stepIndex,
    kind: stepKindFor(stepIndex),
    authorId,
    authorName: nameOf(room, authorId),
    text: null,
    strokes: [],
    submitted: false,
    statusNote: null,
    isEmptyDraw: false,
    isFallbackText: false,
    reactions: { dinh: 0, hieu_sao: 0, cuu: 0 },
    reactedBy: {},
  };
}

function phaseForStepKind(kind: UaVeStepKind): string {
  if (kind === 'prompt') return 'STEP_PROMPT';
  if (kind === 'draw') return 'STEP_DRAW';
  return 'STEP_GUESS';
}

function initStepEntries(room: RoomInternal, game: GenericGameInternalState, d: UaVeData, stepIndex: number, now = Date.now()) {
  const kind = stepKindFor(stepIndex);
  d.stepIndex = stepIndex;
  d.stepKind = kind;
  d.draftTexts = {};
  d.draftStrokes = {};

  for (let c = 0; c < d.chains.length; c += 1) {
    const entry = createEmptyEntry(room, d.order, c, stepIndex);
    // Nếu vị trí này đã rời phòng từ trước -> tự điền trạng thái bỏ trống ngay để không ai phải chờ
    if (d.leftIds.includes(entry.authorId)) {
      finalizeEntryAsAuto(entry, true);
    }
    d.chains[c].entries.push(entry);
  }

  game.phase = phaseForStepKind(kind);
  game.endsAt = now + STEP_DURATIONS_MS[kind];
  game.pausedRemainingMs = null;

  if (kind === 'prompt') {
    d.lastActionNote = 'Bước 1: Mỗi người viết một câu ngắn để cả hội vẽ!';
  } else if (kind === 'draw') {
    d.lastActionNote = `Bước ${stepIndex + 1}/${d.totalSteps}: Vẽ lại câu bạn vừa nhận được!`;
  } else {
    d.lastActionNote = `Bước ${stepIndex + 1}/${d.totalSteps}: Nhìn tranh và đoán xem chuyện gì đang xảy ra!`;
  }
}

function finalizeEntryAsAuto(entry: UaVeEntry, playerLeft = false, draftText?: string, draftStrokes?: DrawStroke[]) {
  if (entry.submitted) return;
  entry.submitted = true;

  if (entry.kind === 'prompt') {
    const clean = sanitizeText(draftText ?? '');
    if (clean) {
      entry.text = clean;
      entry.statusNote = playerLeft ? 'Đã tự nộp bản nháp trước khi rời bàn' : 'Tự nộp khi hết giờ';
    } else {
      entry.text = UA_VE_SUGGESTIONS[crypto.randomInt(0, UA_VE_SUGGESTIONS.length)];
      entry.isFallbackText = true;
      entry.statusNote = playerLeft
        ? 'Người chơi đã rời bàn — hệ thống chọn sẵn 1 câu gợi ý'
        : 'Hết giờ chưa kịp viết — hệ thống chọn sẵn 1 câu gợi ý';
    }
    return;
  }

  if (entry.kind === 'draw') {
    const strokes = draftStrokes ?? [];
    entry.strokes = strokes;
    if (hasVisibleInk(strokes)) {
      entry.isEmptyDraw = false;
      entry.statusNote = playerLeft ? 'Đã tự nộp bản nháp trước khi rời bàn' : 'Hết giờ — tự nộp bản vẽ gần nhất';
    } else {
      entry.isEmptyDraw = true;
      entry.statusNote = playerLeft ? 'Người chơi đã rời bàn (trang trống)' : 'Hết giờ — trang vẽ chưa có nét';
    }
    return;
  }

  // kind === 'guess'
  const clean = sanitizeText(draftText ?? '');
  if (clean) {
    entry.text = clean;
    entry.statusNote = playerLeft ? 'Đã tự nộp bản nháp trước khi rời bàn' : 'Tự nộp khi hết giờ';
  } else {
    entry.text = pickFallbackPrompt();
    entry.isFallbackText = true;
    entry.statusNote = playerLeft
      ? 'Người chơi đã rời bàn — dùng câu dự phòng để nối tiếp chuỗi'
      : 'Hết giờ chưa kịp đoán — dùng câu dự phòng để nối tiếp chuỗi';
  }
}

function enterRevealPhase(game: GenericGameInternalState, d: UaVeData) {
  game.phase = 'REVEAL';
  game.endsAt = null;
  game.pausedRemainingMs = null;
  d.revealChainIndex = 0;
  d.revealStepIndex = 0;
  d.lastActionNote = 'Tới lúc xem chuyện gì đã xảy ra.';
}

function maybeAdvanceStep(room: RoomInternal, game: GenericGameInternalState, d: UaVeData, now = Date.now()): boolean {
  if (game.phase !== 'STEP_PROMPT' && game.phase !== 'STEP_DRAW' && game.phase !== 'STEP_GUESS') {
    return false;
  }
  const allSubmitted = d.chains.every((chain) => {
    const cur = chain.entries[d.stepIndex];
    return Boolean(cur && cur.submitted);
  });
  if (!allSubmitted) return false;

  if (d.stepIndex + 1 >= d.totalSteps) {
    enterRevealPhase(game, d);
  } else {
    initStepEntries(room, game, d, d.stepIndex + 1, now);
    // Nếu toàn bộ người chơi đều đã rời (hiếm), vào thẳng khui
    if (d.chains.every((c) => c.entries[d.stepIndex]?.submitted)) {
      enterRevealPhase(game, d);
    }
  }
  return true;
}

export function initUaVeGame(room: RoomInternal, mode: UaVeMode = 'quick', roundNumber = 1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 4 ? connected : room.players).slice(0, 12);
  const order = shuffle(seated.map((p) => p.id));
  const totalSteps = mode === 'quick' ? Math.min(6, order.length) : order.length;

  const chains: UaVeChain[] = order.map((pid, idx) => ({
    chainIndex: idx,
    ownerId: pid,
    ownerName: nameOf(room, pid),
    entries: [],
  }));

  const suggestionsByPlayer: Record<string, string[]> = {};
  for (const pid of order) {
    suggestionsByPlayer[pid] = pickRandomSuggestions(3);
  }

  const data: UaVeData = {
    matchId: `uave-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    mode,
    roundNumber,
    order,
    leftIds: [],
    totalSteps,
    stepIndex: 0,
    stepKind: 'prompt',
    chains,
    draftTexts: {},
    draftStrokes: {},
    suggestionsByPlayer,
    revealChainIndex: 0,
    revealStepIndex: 0,
    lastActionNote: 'Bước 1: Mỗi người viết một câu ngắn để cả hội vẽ!',
  };

  const game: GenericGameInternalState = {
    gameId: 'ua-ve-gi-vay',
    phase: 'STEP_PROMPT',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };

  initStepEntries(room, game, data, 0, Date.now());
  return game;
}

export function handleUaVeAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as UaVeData;
  const isHost = player.id === room.hostId;
  const now = Date.now();

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  // Kiểm tra hết giờ ngay trước khi nhận thao tác bước hiện tại
  if (
    (game.phase === 'STEP_PROMPT' || game.phase === 'STEP_DRAW' || game.phase === 'STEP_GUESS') &&
    game.endsAt !== null &&
    now >= game.endsAt &&
    (type === 'save_draft' || type === 'submit_step')
  ) {
    tickUaVeTimer(room, now);
    return { ok: false, code: 'PHASE_CHANGED', message: 'Đã hết giờ cho bước này — bài đã được tự nộp!' };
  }

  // Chủ phòng đổi chế độ nhanh/đầy đủ ngay trong bước 0 trước khi qua bước 1
  if (type === 'set_mode') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới đổi chế độ được.' };
    if (d.stepIndex !== 0 || game.phase !== 'STEP_PROMPT') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ đổi chế độ ở bước viết câu đầu.' };
    }
    const mode = payload?.mode === 'full' ? 'full' : 'quick';
    d.mode = mode;
    d.totalSteps = mode === 'quick' ? Math.min(6, d.order.length) : d.order.length;
    return { ok: true, data: { room } };
  }

  // Đổi 3 gợi ý câu đầu
  if (type === 'refresh_suggestions') {
    if (game.phase !== 'STEP_PROMPT') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ đổi gợi ý ở bước viết câu đầu.' };
    }
    const prev = d.suggestionsByPlayer[player.id] ?? [];
    d.suggestionsByPlayer[player.id] = pickRandomSuggestions(3, prev);
    return { ok: true, data: { room } };
  }

  // Lưu bản nháp (chữ hoặc nét vẽ) để khôi phục khi reload / hết giờ
  if (type === 'save_draft') {
    if (game.phase !== 'STEP_PROMPT' && game.phase !== 'STEP_DRAW' && game.phase !== 'STEP_GUESS') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Đã qua bước nhập bài.' };
    }
    if (
      !payload ||
      typeof payload.matchId !== 'string' ||
      payload.matchId !== d.matchId ||
      typeof payload.stepIndex !== 'number' ||
      !Number.isInteger(payload.stepIndex) ||
      payload.stepIndex !== d.stepIndex
    ) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Bản nháp thiếu hoặc sai mã ván / số bước hiện tại.' };
    }
    if (d.stepKind === 'draw' && 'text' in payload && !('strokes' in payload)) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Bản nháp chữ của bước trước không áp dụng cho bước vẽ.' };
    }
    if (d.stepKind !== 'draw' && 'strokes' in payload && !('text' in payload)) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Bản nháp tranh của bước trước không áp dụng cho bước viết.' };
    }
    const pIdx = d.order.indexOf(player.id);
    if (pIdx === -1) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang xem ván này, ván sau tham gia nhé!' };
    }
    const chainIdx = chainIndexForPlayer(pIdx, d.stepIndex, d.order.length);
    const entry = d.chains[chainIdx]?.entries[d.stepIndex];
    if (!entry || entry.submitted) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Bạn đã chốt bài cho bước này rồi.' };
    }
    if (d.stepKind === 'draw') {
      d.draftStrokes[player.id] = sanitizeStrokes(payload.strokes);
    } else {
      d.draftTexts[player.id] = sanitizeText(payload.text);
    }
    return { ok: true, data: { room } };
  }

  // Chốt nộp bước hiện tại (sau khi chốt server từ chối sửa lại!)
  if (type === 'submit_step') {
    if (game.phase !== 'STEP_PROMPT' && game.phase !== 'STEP_DRAW' && game.phase !== 'STEP_GUESS') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở bước nộp bài.' };
    }
    if (
      !payload ||
      typeof payload.matchId !== 'string' ||
      payload.matchId !== d.matchId ||
      typeof payload.stepIndex !== 'number' ||
      !Number.isInteger(payload.stepIndex) ||
      payload.stepIndex !== d.stepIndex
    ) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Gói nộp thiếu hoặc sai mã ván / số bước hiện tại.' };
    }
    if (d.stepKind === 'draw' && 'text' in payload && !('strokes' in payload)) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Gói nộp chữ của bước trước không hợp lệ cho bước vẽ.' };
    }
    if (d.stepKind !== 'draw' && 'strokes' in payload && !('text' in payload)) {
      return { ok: false, code: 'PHASE_CHANGED', message: 'Gói nộp tranh của bước trước không hợp lệ cho bước viết.' };
    }
    const pIdx = d.order.indexOf(player.id);
    if (pIdx === -1) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang xem ván này, ván sau tham gia nhé!' };
    }
    const chainIdx = chainIndexForPlayer(pIdx, d.stepIndex, d.order.length);
    const entry = d.chains[chainIdx]?.entries[d.stepIndex];
    if (!entry) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không tìm thấy nhiệm vụ bước này.' };
    }
    if (entry.submitted) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Bạn đã nộp bước này rồi, không thể sửa lại.' };
    }

    if (d.stepKind === 'draw') {
      const strokes =
        payload && 'strokes' in payload
          ? sanitizeStrokes(payload.strokes)
          : d.draftStrokes[player.id] ?? [];
      entry.strokes = strokes;
      entry.isEmptyDraw = !hasVisibleInk(strokes);
      entry.statusNote = entry.isEmptyDraw ? 'Trang vẽ không có nét' : null;
      entry.submitted = true;
      d.draftStrokes[player.id] = strokes;
    } else {
      const rawText = payload && 'text' in payload ? payload.text : d.draftTexts[player.id];
      const text = sanitizeText(rawText);
      if (!text) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy viết một câu ngắn (hoặc chọn gợi ý) trước khi gửi!' };
      }
      entry.text = text;
      entry.submitted = true;
      d.draftTexts[player.id] = text;
    }

    maybeAdvanceStep(room, game, d, now);
    return { ok: true, data: { room } };
  }

  // Chủ phòng kết thúc sớm để khui phần đã có (khi nhóm bị rụng nhiều người)
  if (type === 'start_reveal_early') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới mở khui sớm được.' };
    if (game.phase !== 'STEP_PROMPT' && game.phase !== 'STEP_DRAW' && game.phase !== 'STEP_GUESS') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không thể mở khui sớm lúc này.' };
    }
    for (const chain of d.chains) {
      const cur = chain.entries[d.stepIndex];
      if (cur && !cur.submitted) {
        finalizeEntryAsAuto(cur, false, d.draftTexts[cur.authorId], d.draftStrokes[cur.authorId]);
      }
    }
    enterRevealPhase(game, d);
    return { ok: true, data: { room } };
  }

  // Màn khui: Chủ phòng bấm "Rồi sao nữa?" -> mở bước tiếp theo trong cuốn hiện tại
  if (type === 'reveal_next_step') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng điều khiển tốc độ khui sổ.' };
    if (game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới màn khui kết quả.' };
    }
    const curChain = d.chains[d.revealChainIndex];
    if (!curChain) {
      game.phase = 'GAME_OVER';
      return { ok: true, data: { room } };
    }
    if (d.revealStepIndex + 1 < curChain.entries.length) {
      d.revealStepIndex += 1;
    } else if (d.revealChainIndex + 1 < d.chains.length) {
      d.revealChainIndex += 1;
      d.revealStepIndex = 0;
    } else {
      game.phase = 'GAME_OVER';
      d.lastActionNote = 'Đã khui hết tất cả các cuốn sổ! Ván này cười mệt luôn.';
    }
    return { ok: true, data: { room } };
  }

  // Màn khui: Chủ phòng bấm "Sang cuốn tiếp"
  if (type === 'reveal_next_chain') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới chuyển cuốn tiếp được.' };
    if (game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới màn khui kết quả.' };
    }
    if (d.revealChainIndex + 1 < d.chains.length) {
      d.revealChainIndex += 1;
      d.revealStepIndex = 0;
    } else {
      game.phase = 'GAME_OVER';
      d.lastActionNote = 'Đã khui hết tất cả các cuốn sổ! Ván này cười mệt luôn.';
    }
    return { ok: true, data: { room } };
  }

  // Thả 1 trong 3 phản ứng nhanh dưới từng bước đã khui ("Đỉnh vậy" / "Hiểu sao ra vậy?" / "Cứu")
  if (type === 'reveal_react') {
    if (game.phase !== 'REVEAL' && game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ thả phản ứng khi đang khui sổ.' };
    }
    const chainIdx = Number(payload?.chainIndex);
    const stepIdx = Number(payload?.stepIndex);
    const reaction = String(payload?.reaction ?? '') as UaVeReactionKey;
    if (!VALID_REACTIONS.has(reaction)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Phản ứng không hợp lệ.' };
    }
    const chain = d.chains[chainIdx];
    const entry = chain?.entries[stepIdx];
    if (!entry) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy bước để thả phản ứng.' };
    }
    // Không cho thả phản ứng vào bước chưa được khui
    if (
      game.phase === 'REVEAL' &&
      (chainIdx > d.revealChainIndex ||
        (chainIdx === d.revealChainIndex && stepIdx > d.revealStepIndex))
    ) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Bước này chưa được khui.' };
    }
    const mine = entry.reactedBy[player.id] ?? [];
    if (!mine.includes(reaction)) {
      mine.push(reaction);
      entry.reactedBy[player.id] = mine;
      entry.reactions[reaction] = (entry.reactions[reaction] ?? 0) + 1;
    }
    return { ok: true, data: { room } };
  }

  // Chơi thêm ván (nhận cả người vào muộn!)
  if (type === 'new_round') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới mở ván mới được.' };
    if (game.phase !== 'GAME_OVER' && game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    const connectedCount = room.players.filter((p) => p.connected).length;
    if (connectedCount < 4) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 4 người để chơi Ủa, vẽ gì vậy?.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initUaVeGame(room, d.mode, d.roundNumber + 1);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = fresh.endsAt;
    game.pausedRemainingMs = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Thao tác không hợp lệ.' };
}

export function tickUaVeTimer(room: RoomInternal, now = Date.now()): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'ua-ve-gi-vay' || game.paused || game.endsAt === null) {
    return null;
  }
  if (game.phase !== 'STEP_PROMPT' && game.phase !== 'STEP_DRAW' && game.phase !== 'STEP_GUESS') {
    return null;
  }
  if (now < game.endsAt) return null;

  const d = game.data as unknown as UaVeData;
  for (const chain of d.chains) {
    const cur = chain.entries[d.stepIndex];
    if (cur && !cur.submitted) {
      finalizeEntryAsAuto(cur, false, d.draftTexts[cur.authorId], d.draftStrokes[cur.authorId]);
    }
  }
  maybeAdvanceStep(room, game, d, now);
  return 'Hết giờ — hệ thống đã tự nộp các bài còn lại và chuyển bước!';
}

export function handleUaVePlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'ua-ve-gi-vay') return false;
  const d = game.data as unknown as UaVeData;

  if (!d.order.includes(leftPlayerId)) return false;
  if (!d.leftIds.includes(leftPlayerId)) {
    d.leftIds.push(leftPlayerId);
  }

  // Tuyệt đối giữ nguyên d.order; chỉ tự nộp vị trí của người rời ở bước hiện tại
  if (game.phase === 'STEP_PROMPT' || game.phase === 'STEP_DRAW' || game.phase === 'STEP_GUESS') {
    const pIdx = d.order.indexOf(leftPlayerId);
    const chainIdx = chainIndexForPlayer(pIdx, d.stepIndex, d.order.length);
    const cur = d.chains[chainIdx]?.entries[d.stepIndex];
    if (cur && !cur.submitted) {
      finalizeEntryAsAuto(cur, true, d.draftTexts[leftPlayerId], d.draftStrokes[leftPlayerId]);
    }
    maybeAdvanceStep(room, game, d, Date.now());
  }
  return false;
}

export function skipUaVeStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'ua-ve-gi-vay') return;
  const d = game.data as unknown as UaVeData;

  if (game.phase === 'STEP_PROMPT' || game.phase === 'STEP_DRAW' || game.phase === 'STEP_GUESS') {
    for (const chain of d.chains) {
      const cur = chain.entries[d.stepIndex];
      if (cur && !cur.submitted) {
        finalizeEntryAsAuto(cur, false, d.draftTexts[cur.authorId], d.draftStrokes[cur.authorId]);
      }
    }
    maybeAdvanceStep(room, game, d, Date.now());
  } else if (game.phase === 'REVEAL') {
    const curChain = d.chains[d.revealChainIndex];
    if (curChain && d.revealStepIndex + 1 < curChain.entries.length) {
      d.revealStepIndex += 1;
    } else if (d.revealChainIndex + 1 < d.chains.length) {
      d.revealChainIndex += 1;
      d.revealStepIndex = 0;
    } else {
      game.phase = 'GAME_OVER';
    }
  }
}

export function buildUaVeView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as UaVeData;
  const isSeated = d.order.includes(viewerId);
  const inWorkingPhase =
    game.phase === 'STEP_PROMPT' || game.phase === 'STEP_DRAW' || game.phase === 'STEP_GUESS';

  const submittedIds: string[] = [];
  if (inWorkingPhase) {
    for (const chain of d.chains) {
      const cur = chain.entries[d.stepIndex];
      if (cur?.submitted && !d.leftIds.includes(cur.authorId)) {
        submittedIds.push(cur.authorId);
      }
    }
  }
  const activeCount = d.order.filter((id) => !d.leftIds.includes(id)).length;

  // Chỉ lộ dữ liệu chuỗi khi đang ở REVEAL hoặc GAME_OVER — tuyệt đối không lộ trong lúc chơi!
  let revealPayload: Record<string, unknown> | null = null;
  if (game.phase === 'REVEAL') {
    const curChain = d.chains[d.revealChainIndex];
    if (curChain) {
      const visibleEntries = curChain.entries.slice(0, d.revealStepIndex + 1).map((e) => ({
        stepIndex: e.stepIndex,
        kind: e.kind,
        authorId: e.authorId,
        authorName: e.authorName,
        text: e.text,
        strokes: e.strokes,
        statusNote: e.statusNote,
        isEmptyDraw: e.isEmptyDraw,
        isFallbackText: e.isFallbackText,
        reactions: e.reactions,
        myReactions: e.reactedBy[viewerId] ?? [],
      }));
      revealPayload = {
        chainIndex: d.revealChainIndex,
        totalChains: d.chains.length,
        ownerId: curChain.ownerId,
        ownerName: curChain.ownerName,
        stepIndex: d.revealStepIndex,
        totalEntriesInChain: curChain.entries.length,
        isChainComplete: d.revealStepIndex + 1 >= curChain.entries.length,
        isLastChain: d.revealChainIndex + 1 >= d.chains.length,
        entries: visibleEntries,
      };
    }
  } else if (game.phase === 'GAME_OVER') {
    revealPayload = {
      totalChains: d.chains.length,
      allChains: d.chains.map((ch) => ({
        chainIndex: ch.chainIndex,
        ownerId: ch.ownerId,
        ownerName: ch.ownerName,
        entries: ch.entries.map((e) => ({
          stepIndex: e.stepIndex,
          kind: e.kind,
          authorId: e.authorId,
          authorName: e.authorName,
          text: e.text,
          strokes: e.strokes,
          statusNote: e.statusNote,
          isEmptyDraw: e.isEmptyDraw,
          isFallbackText: e.isFallbackText,
          reactions: e.reactions,
          myReactions: e.reactedBy[viewerId] ?? [],
        })),
      })),
    };
  }

  // Nhiệm vụ riêng tư CHỈ gồm nội dung ngay trước bước của mình — KHÔNG có tên tác giả hay lịch sử chuỗi!
  let myTask: Record<string, unknown> | null = null;
  if (inWorkingPhase && isSeated) {
    const pIdx = d.order.indexOf(viewerId);
    const chainIdx = chainIndexForPlayer(pIdx, d.stepIndex, d.order.length);
    const chain = d.chains[chainIdx];
    const cur = chain?.entries[d.stepIndex];
    const prev = d.stepIndex > 0 ? chain?.entries[d.stepIndex - 1] : null;

    if (cur) {
      myTask = {
        stepIndex: d.stepIndex,
        kind: d.stepKind,
        submitted: cur.submitted,
        previousPrompt: d.stepKind === 'draw' ? prev?.text ?? null : null,
        previousStrokes: d.stepKind === 'guess' ? prev?.strokes ?? [] : null,
        previousEmptyDraw: d.stepKind === 'guess' ? Boolean(prev?.isEmptyDraw) : false,
        myDraftText: d.stepKind !== 'draw' ? d.draftTexts[viewerId] ?? '' : null,
        myDraftStrokes: d.stepKind === 'draw' ? d.draftStrokes[viewerId] ?? [] : null,
        mySubmittedText: cur.submitted && d.stepKind !== 'draw' ? cur.text : null,
        mySubmittedStrokes: cur.submitted && d.stepKind === 'draw' ? cur.strokes : null,
        suggestions: d.stepKind === 'prompt' ? d.suggestionsByPlayer[viewerId] ?? [] : [],
      };
    }
  }

  return {
    public: {
      gameId: 'ua-ve-gi-vay',
      matchId: d.matchId,
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      mode: d.mode,
      roundNumber: d.roundNumber,
      order: d.order,
      leftIds: d.leftIds,
      stepIndex: d.stepIndex,
      totalSteps: d.totalSteps,
      stepKind: d.stepKind,
      submittedIds,
      activeCount,
      totalChains: d.chains.length,
      reveal: revealPayload,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isSeated,
      waitingNextRound: !isSeated && room.players.some((p) => p.id === viewerId),
      myTask,
    },
  };
}
