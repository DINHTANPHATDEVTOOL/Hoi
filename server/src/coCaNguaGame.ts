import crypto from 'node:crypto';
import type { GenericGameInternalState, RoomInternal } from './types.js';
import {
  DEFAULT_CA_NGUA_PRESET,
  HORSE_COLORS,
  TRACK_LENGTH,
  defaultColorsForPlayerCount,
  getPhysicalTile,
  summarizeCaNguaPreset,
  type CaNguaRulePreset,
  type HorseColor,
  type HorsePiece,
  type HorsePosition,
  type LegalMove,
} from './data/coCaNguaRules.js';

/**
 * 🐎 #30 CỜ CÁ NGỰA — NGỰA VỀ HỘI
 * - 2–4 người ngồi bàn (tối đa 12 người vào xem).
 * - Đường vòng 56 ô + 4 dãy chuồng 1–6; khóa đích 6 → 5 → 4 → 3.
 * - Xuất quân bằng 1/6 (dùng hết lượt tung, không nhảy qua quân, không đứng chồng, đá đúng khoảng cách).
 * - Đến đúng cửa (progress = 55), từ cửa ra n vào bậc n nếu đường trống; trong chuồng ra đúng k+1 mới lên bậc tiếp.
 * - Mọi nước đi được server sinh sẵn qua getLegalMoves và đối chiếu bằng matchId + turnId + rollId + legalMoveId.
 */

export type CaNguaPhase = 'AWAIT_ROLL' | 'AWAIT_MOVE' | 'GAME_OVER';

export interface CaNguaPlayerStats {
  rolls: number;
  kicks: number;
  kicked: number;
  finishRank: number | null;
  finishedAt: number | null;
}

export interface CaNguaSeat {
  playerId: string;
  color: HorseColor;
}

export interface CaNguaData {
  matchId: string;
  turnId: string;
  rollId: string | null;
  preset: CaNguaRulePreset;
  seats: CaNguaSeat[]; // Theo thứ tự lượt quanh bàn
  horses: HorsePiece[];
  activeSeatIndex: number;
  currentRoll: number | null;
  legalMoves: LegalMove[];
  finishOrder: string[]; // playerIds đã hoàn thành đủ 4 ngựa (6-5-4-3)
  stats: Record<string, CaNguaPlayerStats>;
  disconnectedPlayerIds: string[];
  lastActionNote: string;
  lastMoveAnimation: {
    moveId: string;
    horseId: string;
    from: HorsePosition;
    to: HorsePosition;
    capturedHorseId: string | null;
    roll: number;
    at: number;
  } | null;
  processedActionIds: string[];
}

const MAX_ACTION_IDS = 180;

function recordActionId(d: CaNguaData, actionId?: string): boolean {
  if (!actionId || typeof actionId !== 'string') return true;
  if (d.processedActionIds.includes(actionId)) return false;
  d.processedActionIds.push(actionId);
  if (d.processedActionIds.length > MAX_ACTION_IDS) {
    d.processedActionIds.splice(0, d.processedActionIds.length - MAX_ACTION_IDS);
  }
  return true;
}

function nameOf(room: RoomInternal, playerId: string): string {
  return room.players.find((p) => p.id === playerId)?.name ?? 'Người chơi';
}

function getFinishedCount(horses: HorsePiece[], playerId: string): number {
  return horses.filter((h) => h.ownerId === playerId && h.pos.zone === 'finished').length;
}

/** Bậc mục tiêu kế tiếp cần khóa: 6 -> 5 -> 4 -> 3 */
export function getTargetHomeRank(horses: HorsePiece[], playerId: string): 3 | 4 | 5 | 6 {
  const finished = getFinishedCount(horses, playerId);
  const rank = Math.max(3, 6 - finished);
  return rank as 3 | 4 | 5 | 6;
}

function findTrackOccupant(horses: HorsePiece[], physicalTile: number): HorsePiece | null {
  for (const h of horses) {
    if (h.pos.zone === 'track') {
      if (getPhysicalTile(h.color, h.pos.progress) === physicalTile) {
        return h;
      }
    }
  }
  return null;
}

function findHomeOccupant(
  horses: HorsePiece[],
  ownerId: string,
  rank: number
): HorsePiece | null {
  for (const h of horses) {
    if (h.ownerId === ownerId && (h.pos.zone === 'home' || h.pos.zone === 'finished')) {
      if (h.pos.rank === rank) return h;
    }
  }
  return null;
}

/**
 * Hàm cốt lõi sinh danh sách nước đi hợp lệ cho 1 người chơi với kết quả xúc xắc `roll`.
 * Đảm bảo đúng 100% luật:
 * - Xuất quân bằng 1/6 (dùng hết lần tung, cấm đứng chồng quân mình, đá quân đối thủ tại ô xuất phát).
 * - Đường chạy 56 ô: không nhảy qua bất kỳ quân nào ở ô trung gian, không đứng chồng quân mình, đá đối thủ đúng khoảng cách, không vượt cửa chuồng (progress = 55).
 * - Vào chuồng: từ cửa (progress = 55) ra n -> vào bậc n nếu không bị cản ở 1..n (không vượt hoặc đứng chồng quân trong chuồng).
 * - Lên chuồng: từ bậc k -> chỉ khi ra đúng k+1 mới lên bậc k+1 (nếu trống).
 * - Khóa đích theo thứ tự 6 -> 5 -> 4 -> 3.
 */
export function getLegalMoves(
  d: CaNguaData,
  playerId: string,
  roll: number,
  room?: RoomInternal
): LegalMove[] {
  const myHorses = d.horses.filter((h) => h.ownerId === playerId);
  const targetRank = getTargetHomeRank(d.horses, playerId);
  const rawMoves: LegalMove[] = [];

  for (const h of myHorses) {
    if (h.pos.zone === 'finished') continue;

    // 1. Từ bãi chờ -> Xuất quân
    if (h.pos.zone === 'yard') {
      if (!d.preset.deployRolls.includes(roll)) continue;
      const startTile = getPhysicalTile(h.color, 0);
      const occupant = findTrackOccupant(d.horses, startTile);
      if (occupant && occupant.ownerId === playerId) continue; // Không đứng chồng quân mình

      const capturedId = occupant && occupant.ownerId !== playerId ? occupant.id : null;
      const victimName =
        capturedId && occupant && room ? nameOf(room, occupant.ownerId) : 'đối thủ';
      rawMoves.push({
        id: `m-${h.id}-deploy`,
        horseId: h.id,
        kind: 'deploy',
        destination: { zone: 'track', progress: 0 },
        capturedHorseId: capturedId,
        willFinish: false,
        label: capturedId
          ? `Xuất ngựa ${h.number} & đá ngựa của ${victimName}`
          : `Xuất ngựa ${h.number}`,
      });
      continue;
    }

    // 2. Đang trên đường chạy (progress 0..55)
    if (h.pos.zone === 'track') {
      const curProg = h.pos.progress;

      // 2a. Đang đứng đúng cửa chuồng (progress === 55) -> vào bậc chuồng = roll!
      if (curProg === TRACK_LENGTH - 1) {
        const destRank = roll as 1 | 2 | 3 | 4 | 5 | 6;
        if (destRank < 1 || destRank > 6) continue;
        // Không vượt quân đã có ở bậc 1..destRank và không đứng chồng tại destRank
        let blocked = false;
        for (let r = 1; r <= destRank; r++) {
          if (findHomeOccupant(d.horses, playerId, r)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;
        // Không cho vào bậc lớn hơn targetRank (vì bậc trên đã bị khóa, đã được chặn ở vòng for trên; kiểm tra thêm cho chặt)
        if (destRank > targetRank) continue;

        const willFinish = destRank === targetRank;
        const destination: HorsePosition = willFinish
          ? { zone: 'finished', rank: destRank as 3 | 4 | 5 | 6 }
          : { zone: 'home', rank: destRank };
        rawMoves.push({
          id: `m-${h.id}-enter-${destRank}`,
          horseId: h.id,
          kind: 'enter_home',
          destination,
          capturedHorseId: null,
          willFinish,
          label: willFinish
            ? `Vào chuồng số ${destRank} & khóa đích!`
            : `Vào chuồng số ${destRank}`,
        });
        continue;
      }

      // 2b. Tiến trên đường chạy: KHÔNG vượt cửa chuồng (progress tối đa 55)
      const nextProg = curProg + roll;
      if (nextProg >= TRACK_LENGTH) continue; // Quá cửa chuồng -> không đi được

      // Kiểm tra từng ô trung gian (curProg + 1 .. nextProg - 1): có bất kỳ quân nào là bị cản!
      let blocked = false;
      for (let step = curProg + 1; step < nextProg; step++) {
        const midTile = getPhysicalTile(h.color, step);
        if (findTrackOccupant(d.horses, midTile)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      // Kiểm tra ô đích
      const destTile = getPhysicalTile(h.color, nextProg);
      const destOcc = findTrackOccupant(d.horses, destTile);
      if (destOcc && destOcc.ownerId === playerId) continue; // Không đứng chồng quân mình

      const capturedId = destOcc && destOcc.ownerId !== playerId ? destOcc.id : null;
      const victimName =
        capturedId && destOcc && room ? nameOf(room, destOcc.ownerId) : 'đối thủ';
      rawMoves.push({
        id: `m-${h.id}-adv-${nextProg}`,
        horseId: h.id,
        kind: 'advance',
        destination: { zone: 'track', progress: nextProg },
        capturedHorseId: capturedId,
        willFinish: false,
        label: capturedId
          ? `Đá ngựa của ${victimName} (đi ${roll} bước)`
          : nextProg === TRACK_LENGTH - 1
          ? `Đi ${roll} bước tới cửa chuồng`
          : `Đi ${roll} bước`,
      });
      continue;
    }

    // 3. Đang trong chuồng (home rank k = 1..5): CHỈ ra đúng k+1 mới lên bậc tiếp theo!
    if (h.pos.zone === 'home') {
      const nextRank = h.pos.rank + 1;
      if (roll !== nextRank || nextRank > targetRank || nextRank > 6) continue;
      if (findHomeOccupant(d.horses, playerId, nextRank)) continue;

      const willFinish = nextRank === targetRank;
      const destination: HorsePosition = willFinish
        ? { zone: 'finished', rank: nextRank as 3 | 4 | 5 | 6 }
        : { zone: 'home', rank: nextRank as 1 | 2 | 3 | 4 | 5 | 6 };
      rawMoves.push({
        id: `m-${h.id}-climb-${nextRank}`,
        horseId: h.id,
        kind: 'climb_home',
        destination,
        capturedHorseId: null,
        willFinish,
        label: willFinish
          ? `Lên chuồng số ${nextRank} & khóa đích!`
          : `Lên chuồng số ${nextRank}`,
      });
    }
  }

  // Nếu bật giao kèo "Bắt buộc đá" và có ít nhất 1 nước đá -> chỉ giữ nhóm nước đá
  if (d.preset.mandatoryKick) {
    const kicks = rawMoves.filter((m) => m.capturedHorseId !== null);
    if (kicks.length > 0) return kicks;
  }

  return rawMoves;
}

function advanceTurn(_room: RoomInternal, d: CaNguaData, game: GenericGameInternalState): void {
  const n = d.seats.length;
  const unfinished = d.seats.filter((s) => !d.finishOrder.includes(s.playerId));

  // Kiểm tra điều kiện kết thúc ván
  if (
    (!d.preset.playForRanking && d.finishOrder.length >= 1) ||
    unfinished.length <= 1
  ) {
    // Ghi hạng cuối cho người còn lại duy nhất (nếu có)
    if (unfinished.length === 1) {
      const lastId = unfinished[0].playerId;
      d.finishOrder.push(lastId);
      if (d.stats[lastId]) {
        d.stats[lastId].finishRank = d.finishOrder.length;
        d.stats[lastId].finishedAt = Date.now();
      }
    }
    game.phase = 'GAME_OVER';
    d.currentRoll = null;
    d.rollId = null;
    d.legalMoves = [];
    d.lastActionNote = 'Ván Cờ Cá Ngựa đã kết thúc! Xem bảng xếp hạng bên dưới.';
    return;
  }

  // Tìm người tiếp theo quanh bàn chưa hoàn thành
  for (let step = 1; step <= n; step++) {
    const candIdx = (d.activeSeatIndex + step) % n;
    const seat = d.seats[candIdx];
    if (!d.finishOrder.includes(seat.playerId)) {
      d.activeSeatIndex = candIdx;
      break;
    }
  }

  d.turnId = `${d.matchId}:t${crypto.randomBytes(3).toString('hex')}`;
  d.rollId = null;
  d.currentRoll = null;
  d.legalMoves = [];
  game.phase = 'AWAIT_ROLL';
}

export function createCaNguaState(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.participating && p.connected);
  // Tối đa 4 người ngồi bàn, người còn lại ngồi xem
  const seatedPlayers = connected.slice(0, 4);
  const seatedIdSet = new Set(seatedPlayers.map((p) => p.id));
  for (const p of room.players) {
    p.participating = seatedIdSet.has(p.id);
  }

  const colors = defaultColorsForPlayerCount(seatedPlayers.length);
  const seats: CaNguaSeat[] = seatedPlayers.map((p, idx) => ({
    playerId: p.id,
    color: colors[idx],
  }));

  // Xác định người đi đầu công bằng bằng tung xúc xắc (giữ thứ tự quanh bàn)
  const firstIdx = crypto.randomInt(0, seats.length);
  const horses: HorsePiece[] = [];
  const stats: Record<string, CaNguaPlayerStats> = {};

  for (const seat of seats) {
    stats[seat.playerId] = {
      rolls: 0,
      kicks: 0,
      kicked: 0,
      finishRank: null,
      finishedAt: null,
    };
    for (const num of [1, 2, 3, 4] as const) {
      horses.push({
        id: `${seat.color}-${num}`,
        ownerId: seat.playerId,
        color: seat.color,
        number: num,
        pos: { zone: 'yard' },
      });
    }
  }

  const matchId = `cn-${crypto.randomBytes(4).toString('hex')}`;
  const gs = room.gameSettingsByGame?.['co-ca-ngua'] ?? {};
  const preset: CaNguaRulePreset = {
    ...DEFAULT_CA_NGUA_PRESET,
    playForRanking: gs.caNguaPlayForRanking !== undefined ? Boolean(gs.caNguaPlayForRanking) : true,
    mandatoryKick: Boolean(gs.caNguaMandatoryKick),
  };

  const data: CaNguaData = {
    matchId,
    turnId: `${matchId}:t0`,
    rollId: null,
    preset,
    seats,
    horses,
    activeSeatIndex: firstIdx,
    currentRoll: null,
    legalMoves: [],
    finishOrder: [],
    stats,
    disconnectedPlayerIds: [],
    lastActionNote: `${nameOf(room, seats[firstIdx].playerId)} đi đầu tiên! (${summarizeCaNguaPreset(preset)})`,
    lastMoveAnimation: null,
    processedActionIds: [],
  };

  return {
    gameId: 'co-ca-ngua',
    phase: 'AWAIT_ROLL',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

export function handleCaNguaAction(
  room: RoomInternal,
  playerId: string,
  actionType: string,
  payload?: Record<string, any>
): { ok: true; toast?: string } | { ok: false; code: string; message: string } {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ca-ngua') {
    return { ok: false, code: 'NO_GAME', message: 'Chưa vào trò Cờ Cá Ngựa.' };
  }
  const d = game.data as unknown as CaNguaData;
  const isHost = room.hostId === playerId;

  if (typeof payload?.matchId !== 'string' || payload.matchId !== d.matchId) {
    return { ok: false, code: 'STALE_MATCH', message: 'Thiếu hoặc sai mã ván hiện tại.' };
  }
  if (!recordActionId(d, payload?.actionId)) {
    return { ok: true };
  }

  if (actionType === 'new_round') {
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (!isHost) {
      return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới bắt đầu ván mới.' };
    }
    for (const p of room.players) {
      if (p.connected) p.participating = true;
    }
    room.game = createCaNguaState(room);
    return { ok: true, toast: 'Bắt đầu ván Cờ Cá Ngựa mới!' };
  }

  if (game.paused) {
    return { ok: false, code: 'PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (typeof payload?.turnId !== 'string' || payload.turnId !== d.turnId) {
    return { ok: false, code: 'STALE_TURN', message: 'Thiếu hoặc sai mã lượt hiện tại.' };
  }

  const activeSeat = d.seats[d.activeSeatIndex];
  if (!activeSeat || activeSeat.playerId !== playerId) {
    return { ok: false, code: 'FORBIDDEN', message: 'Chưa tới lượt của bạn.' };
  }

  // 1. Tung xúc xắc (AWAIT_ROLL)
  if (actionType === 'roll_dice') {
    if (game.phase !== 'AWAIT_ROLL') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Bạn đã tung xúc xắc rồi, hãy chọn quân đi.' };
    }
    // Hỗ trợ test deterministic chỉ khi env TEST_ALLOW_RIGGED_ROLL='1' (không mở trên production!)
    const roll =
      process.env.TEST_ALLOW_RIGGED_ROLL === '1' &&
      typeof payload?.testRoll === 'number' &&
      Number.isInteger(payload.testRoll) &&
      payload.testRoll >= 1 &&
      payload.testRoll <= 6
        ? payload.testRoll
        : crypto.randomInt(1, 7);

    d.currentRoll = roll;
    d.rollId = `${d.turnId}:r${crypto.randomBytes(3).toString('hex')}`;
    if (d.stats[playerId]) d.stats[playerId].rolls += 1;

    const moves = getLegalMoves(d, playerId, roll, room);
    d.legalMoves = moves;
    const pName = nameOf(room, playerId);

    if (moves.length === 0) {
      // Không có nước đi hợp lệ
      const isBonus = d.preset.bonusRolls.includes(roll);
      if (isBonus) {
        d.lastActionNote = `${pName} tung ra ${roll} — không có quân đi được, nhưng được tung tiếp!`;
        d.turnId = `${d.matchId}:t${crypto.randomBytes(3).toString('hex')}`;
        d.rollId = null;
        d.legalMoves = [];
        game.phase = 'AWAIT_ROLL';
      } else {
        d.lastActionNote = `${pName} tung ra ${roll} — không có quân đi được, chuyển lượt!`;
        advanceTurn(room, d, game);
      }
      return { ok: true };
    }

    game.phase = 'AWAIT_MOVE';
    d.lastActionNote = `${pName} tung ra ${roll}! Chọn một quân sáng để đi.`;
    return { ok: true };
  }

  // 2. Chọn nước đi hợp lệ (AWAIT_MOVE)
  if (actionType === 'choose_move') {
    if (game.phase !== 'AWAIT_MOVE') {
      return { ok: false, code: 'WRONG_PHASE', message: 'Hãy tung xúc xắc trước khi đi quân.' };
    }
    if (typeof payload?.rollId !== 'string' || payload.rollId !== d.rollId) {
      return { ok: false, code: 'STALE_ROLL', message: 'Nước đi thuộc lần tung trước, đã bỏ qua.' };
    }
    const moveId = typeof payload?.legalMoveId === 'string' ? payload.legalMoveId : '';
    const move = d.legalMoves.find((m) => m.id === moveId);
    if (!move) {
      return { ok: false, code: 'INVALID_MOVE', message: 'Nước đi không hợp lệ.' };
    }

    const horse = d.horses.find((h) => h.id === move.horseId && h.ownerId === playerId);
    if (!horse) {
      return { ok: false, code: 'INVALID_MOVE', message: 'Không tìm thấy quân ngựa.' };
    }

    const fromPos = { ...horse.pos };
    const roll = d.currentRoll ?? 1;

    // Xử lý đá quân đối thủ về bãi chờ
    if (move.capturedHorseId) {
      const victim = d.horses.find((h) => h.id === move.capturedHorseId);
      if (victim) {
        victim.pos = { zone: 'yard' };
        if (d.stats[playerId]) d.stats[playerId].kicks += 1;
        if (d.stats[victim.ownerId]) d.stats[victim.ownerId].kicked += 1;
      }
    }

    horse.pos = move.destination;
    d.lastMoveAnimation = {
      moveId: move.id,
      horseId: horse.id,
      from: fromPos,
      to: move.destination,
      capturedHorseId: move.capturedHorseId,
      roll,
      at: Date.now(),
    };

    const pName = nameOf(room, playerId);
    let playerJustFinished = false;

    if (move.willFinish) {
      const finishedCount = getFinishedCount(d.horses, playerId);
      if (finishedCount >= 4 && !d.finishOrder.includes(playerId)) {
        d.finishOrder.push(playerId);
        if (d.stats[playerId]) {
          d.stats[playerId].finishRank = d.finishOrder.length;
          d.stats[playerId].finishedAt = Date.now();
        }
        playerJustFinished = true;
      }
    }

    const isBonus = d.preset.bonusRolls.includes(roll);

    if (playerJustFinished) {
      d.lastActionNote = `🎉 ${pName} đã đưa đủ 4 ngựa về chuồng 6–5–4–3 (Hạng #${d.finishOrder.length})!`;
      advanceTurn(room, d, game);
    } else if (isBonus) {
      d.lastActionNote = `${pName}: ${move.label} — ra ${roll} được tung tiếp!`;
      d.turnId = `${d.matchId}:t${crypto.randomBytes(3).toString('hex')}`;
      d.rollId = null;
      d.legalMoves = [];
      game.phase = 'AWAIT_ROLL';
    } else {
      d.lastActionNote = `${pName}: ${move.label}.`;
      advanceTurn(room, d, game);
    }

    return { ok: true };
  }

  return { ok: false, code: 'UNKNOWN_ACTION', message: 'Hành động không hỗ trợ trong Cờ Cá Ngựa.' };
}

export function handleCaNguaPlayerDisconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ca-ngua' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as CaNguaData;
  if (!d.seats.some((s) => s.playerId === playerId)) return false;
  if (!d.disconnectedPlayerIds.includes(playerId)) {
    d.disconnectedPlayerIds.push(playerId);
  }
  return true;
}

export function handleCaNguaPlayerReconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ca-ngua') return false;
  const d = game.data as unknown as CaNguaData;
  if (!d.disconnectedPlayerIds.includes(playerId)) return false;
  d.disconnectedPlayerIds = d.disconnectedPlayerIds.filter((id) => id !== playerId);
  return true;
}

export function handleCaNguaPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'co-ca-ngua' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as CaNguaData;
  d.disconnectedPlayerIds = d.disconnectedPlayerIds.filter((id) => id !== playerId);

  const seatIdx = d.seats.findIndex((s) => s.playerId === playerId);
  if (seatIdx === -1) return false;

  const wasActive = seatIdx === d.activeSeatIndex;
  // Loại ghế & quân của người rời hẳn khỏi bàn
  d.seats.splice(seatIdx, 1);
  d.horses = d.horses.filter((h) => h.ownerId !== playerId);
  d.finishOrder = d.finishOrder.filter((id) => id !== playerId);

  if (d.seats.length < 2) {
    if (d.seats.length === 1 && !d.finishOrder.includes(d.seats[0].playerId)) {
      d.finishOrder.push(d.seats[0].playerId);
      if (d.stats[d.seats[0].playerId]) {
        d.stats[d.seats[0].playerId].finishRank = d.finishOrder.length;
      }
    }
    game.phase = 'GAME_OVER';
    d.legalMoves = [];
    d.lastActionNote = 'Không đủ người tiếp tục — kết thúc ván Cờ Cá Ngựa!';
    return false;
  }

  if (seatIdx < d.activeSeatIndex) {
    d.activeSeatIndex -= 1;
  }
  d.activeSeatIndex = d.activeSeatIndex % d.seats.length;

  if (wasActive) {
    // Nếu người đang giữ lượt rời hẳn, chuyển sang người kế tiếp chưa hoàn thành
    const curSeat = d.seats[d.activeSeatIndex];
    if (d.finishOrder.includes(curSeat.playerId)) {
      advanceTurn(room, d, game);
    } else {
      d.turnId = `${d.matchId}:t${crypto.randomBytes(3).toString('hex')}`;
      d.rollId = null;
      d.currentRoll = null;
      d.legalMoves = [];
      game.phase = 'AWAIT_ROLL';
    }
  }

  return false;
}

export function buildCaNguaView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, any>; private: Record<string, any> } {
  const d = game.data as unknown as CaNguaData;
  const activeSeat = d.seats[d.activeSeatIndex] ?? null;
  const mySeat = d.seats.find((s) => s.playerId === viewerId) ?? null;
  const isMyTurn = Boolean(activeSeat && activeSeat.playerId === viewerId);

  return {
    public: {
      gameId: 'co-ca-ngua',
      matchId: d.matchId,
      turnId: d.turnId,
      rollId: d.rollId,
      phase: game.phase,
      paused: game.paused,
      preset: d.preset,
      presetSummary: summarizeCaNguaPreset(d.preset),
      seats: d.seats.map((s) => ({
        ...s,
        meta: HORSE_COLORS[s.color],
        finishedCount: getFinishedCount(d.horses, s.playerId),
        targetHomeRank: getTargetHomeRank(d.horses, s.playerId),
      })),
      horses: d.horses,
      activePlayerId: activeSeat?.playerId ?? null,
      activeColor: activeSeat?.color ?? null,
      currentRoll: d.currentRoll,
      legalMoves: d.legalMoves,
      finishOrder: d.finishOrder,
      stats: d.stats,
      disconnectedPlayerIds: d.disconnectedPlayerIds,
      lastActionNote: d.lastActionNote,
      lastMoveAnimation: d.lastMoveAnimation,
    },
    private: {
      seated: Boolean(mySeat),
      myColor: mySeat?.color ?? null,
      isMyTurn,
      canRoll: isMyTurn && game.phase === 'AWAIT_ROLL' && !game.paused,
      canMove: isMyTurn && game.phase === 'AWAIT_MOVE' && !game.paused,
    },
  };
}
