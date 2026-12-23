import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type MaSoiRole =
  | 'wolf'
  | 'villager'
  | 'seer'
  | 'guard'
  | 'witch'
  | 'hunter'
  | 'cupid'
  | 'medium'
  | 'elder'
  | 'jester';

export type MaSoiPhase =
  | 'ROLE_REVEAL'
  | 'NIGHT_GUARD'
  | 'NIGHT_WOLF'
  | 'NIGHT_SEER'
  | 'NIGHT_WITCH'
  | 'MORNING_REVEAL'
  | 'HUNTER_SHOT'
  | 'DAY_DISCUSS'
  | 'DAY_VOTE'
  | 'DAY_REVOTE'
  | 'GAME_OVER';

export interface MaSoiTimelineEvent {
  cycle: number;
  period: 'night' | 'day';
  text: string;
}

export interface MaSoiData {
  seatedIds: string[];
  roles: Record<string, MaSoiRole>; // BÍ MẬT TUYỆT ĐỐI: chỉ gửi vai của chính viewer, mở hết khi GAME_OVER
  aliveIds: string[];
  eliminatedInfo: Record<string, { role: MaSoiRole; cycle: number; causeLabel: string }>;
  ackedRoleIds: string[];
  cycle: number; // Đêm 1 / Ngày 1, Đêm 2 / Ngày 2...

  // Tài nguyên & lịch sử kỹ năng (BÍ MẬT)
  lastProtectedId: string | null;
  witchHealLeft: number;
  witchPoisonLeft: number;
  elderShieldLeft: number; // Già Làng có 1 lớp khiên chống Sói cắn lần đầu
  lovers: [string, string] | null; // Cặp đôi do Thần Tình Yêu ghép đêm 1
  cupidDone: boolean;
  nightMediumTarget: string | null;
  nightMediumDone: boolean;
  mediumResult: { targetId: string; isWolf: boolean; cycle: number } | null;

  // Hành động trong đêm hiện tại (BÍ MẬT)
  nightGuardTarget: string | null;
  nightGuardDone: boolean;
  nightWolfVotes: Record<string, string>; // wolfId -> targetId
  nightWolfTarget: string | null; // Chốt mục tiêu Sói cắn sau pha NIGHT_WOLF
  nightSeerTarget: string | null;
  nightSeerDone: boolean;
  seerResult: { targetId: string; isWolf: boolean; cycle: number } | null;
  nightWitchAction: 'none' | 'heal' | 'poison' | 'skip';
  nightWitchPoisonTarget: string | null;
  nightWitchDone: boolean;

  // Thợ săn bắn (khi bị Sói cắn hoặc bị bỏ phiếu loại; KHÔNG kích hoạt nếu chết do độc!)
  pendingHunterId: string | null;
  hunterNextPhaseAfterShot: 'DAY_DISCUSS' | 'NIGHT_GUARD';

  // Công bố sáng & Bỏ phiếu ban ngày
  morningHeadline: string;
  morningEliminatedIds: string[];
  dayVotes: Record<string, string>; // voterId -> targetId | 'none'
  revoteCandidates: string[];
  lastVoteSummary: {
    tally: Record<string, number>;
    eliminatedId: string | null;
    note: string;
  } | null;

  // Kết quả trận & Dòng thời gian bí mật (chỉ mở khi GAME_OVER)
  winnerTeam: 'villagers' | 'wolves' | 'lovers' | 'jester' | 'draw' | null;
  timeline: MaSoiTimelineEvent[];
  lastActionNote: string;
}

export const PHASE_DURATION_MS: Record<MaSoiPhase, number> = {
  ROLE_REVEAL: 45_000,
  NIGHT_GUARD: 20_000,
  NIGHT_WOLF: 25_000,
  NIGHT_SEER: 20_000,
  NIGHT_WITCH: 25_000,
  MORNING_REVEAL: 10_000,
  HUNTER_SHOT: 25_000,
  DAY_DISCUSS: 120_000,
  DAY_VOTE: 45_000,
  DAY_REVOTE: 35_000,
  GAME_OVER: 0,
};

export function getRecommendedRoles(count: number): MaSoiRole[] {
  const n = Math.max(6, Math.min(12, count));
  const roles: MaSoiRole[] = [];
  const wolves = n >= 9 ? 3 : 2;
  for (let i = 0; i < wolves; i += 1) roles.push('wolf');
  roles.push('seer', 'guard');
  if (n >= 7) roles.push('witch');
  if (n >= 8) roles.push('hunter');
  if (n >= 8) roles.push('cupid');
  if (n >= 9) roles.push('jester');
  if (n >= 10) roles.push('medium');
  if (n >= 11) roles.push('elder');
  while (roles.length < n) roles.push('villager');
  return roles;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function nameOf(room: RoomInternal, pid: string): string {
  return room.players.find((p) => p.id === pid)?.name ?? 'Người chơi';
}

function roleLabel(role: MaSoiRole): string {
  switch (role) {
    case 'wolf':
      return 'Sói';
    case 'villager':
      return 'Dân làng';
    case 'seer':
      return 'Tiên tri';
    case 'guard':
      return 'Bảo vệ';
    case 'witch':
      return 'Phù thủy';
    case 'hunter':
      return 'Thợ săn';
    case 'cupid':
      return 'Thần Tình Yêu';
    case 'medium':
      return 'Thầy Đồng';
    case 'elder':
      return 'Già Làng';
    case 'jester':
      return 'Kẻ Ngốc';
  }
}

function setPhase(game: GenericGameInternalState, phase: MaSoiPhase, now = Date.now()): void {
  game.phase = phase;
  const dur = PHASE_DURATION_MS[phase];
  game.endsAt = dur > 0 ? now + dur : null;
  game.pausedRemainingMs = null;
}

function isAlive(d: MaSoiData, pid: string): boolean {
  return d.aliveIds.includes(pid);
}

function aliveByRole(d: MaSoiData, role: MaSoiRole): string[] {
  return d.aliveIds.filter((pid) => d.roles[pid] === role);
}

/**
 * Xét điều kiện thắng:
 * - Chỉ xét sau khi giải quyết xong toàn bộ tác động & lượt Thợ săn bắn!
 * - Phe Cặp Đôi (nếu 1 Sói + 1 không phải Sói): thắng riêng khi chỉ còn đúng 2 người yêu nhau sống sót!
 * - Dân thắng: không còn Sói sống (aliveWolves === 0 && aliveVillagers > 0)
 * - Sói thắng: số Sói sống >= số phe còn lại (aliveWolves >= aliveNonWolves && aliveWolves > 0)
 * - Hòa: không còn ai sống (aliveIds.length === 0)
 */
function checkWinCondition(game: GenericGameInternalState, d: MaSoiData): boolean {
  if (d.pendingHunterId) return false;

  // Kiểm tra thắng riêng cho Cặp Đôi khác phe (1 Sói + 1 không phải Sói)
  if (
    d.lovers &&
    d.aliveIds.length === 2 &&
    d.aliveIds.includes(d.lovers[0]) &&
    d.aliveIds.includes(d.lovers[1])
  ) {
    const isMixedCouple = (d.roles[d.lovers[0]] === 'wolf') !== (d.roles[d.lovers[1]] === 'wolf');
    if (isMixedCouple) {
      d.winnerTeam = 'lovers';
      d.lastActionNote = 'Cặp Đôi khác phe là 2 người cuối cùng sống sót — PHE CẶP ĐÔI CHIẾN THẮNG!';
      setPhase(game, 'GAME_OVER');
      return true;
    }
  }

  const aliveWolves = d.aliveIds.filter((id) => d.roles[id] === 'wolf').length;
  const aliveVillagers = d.aliveIds.length - aliveWolves;

  if (d.aliveIds.length === 0) {
    d.winnerTeam = 'draw';
    d.lastActionNote = 'Không còn ai sống sót sau đêm cuối cùng — Kết quả HÒA!';
    setPhase(game, 'GAME_OVER');
    return true;
  }
  if (aliveWolves === 0) {
    d.winnerTeam = 'villagers';
    d.lastActionNote = 'Tất cả Sói đã bị phát hiện — Phe Dân làng CHIẾN THẮNG!';
    setPhase(game, 'GAME_OVER');
    return true;
  }
  if (aliveWolves >= aliveVillagers) {
    d.winnerTeam = 'wolves';
    d.lastActionNote = 'Phe Sói đã áp đảo căn nhà trên đồi — Phe Sói CHIẾN THẮNG!';
    setPhase(game, 'GAME_OVER');
    return true;
  }
  return false;
}

/**
 * Khi 1 người bị loại, nếu họ thuộc Cặp Đôi và người kia còn sống thì người kia cũng đi theo vì thất tình!
 * Trả về id người đi theo (nếu có).
 */
function cascadeLoverDeath(room: RoomInternal, d: MaSoiData, deadId: string): string | null {
  if (!d.lovers) return null;
  const [a, b] = d.lovers;
  const partnerId = deadId === a ? b : deadId === b ? a : null;
  if (!partnerId || !isAlive(d, partnerId)) return null;
  d.aliveIds = d.aliveIds.filter((id) => id !== partnerId);
  d.eliminatedInfo[partnerId] = {
    role: d.roles[partnerId],
    cycle: Math.max(1, d.cycle),
    causeLabel: 'Đi theo người thương 💔',
  };
  d.timeline.push({
    cycle: Math.max(1, d.cycle),
    period: 'day',
    text: `${nameOf(room, partnerId)} (${roleLabel(d.roles[partnerId])}) đi theo người thương 💔`,
  });
  return partnerId;
}

function startNightCycle(game: GenericGameInternalState, d: MaSoiData, now = Date.now()): void {
  d.cycle += 1;
  d.nightGuardTarget = null;
  d.nightGuardDone = false;
  d.nightWolfVotes = {};
  d.nightWolfTarget = null;
  d.nightSeerTarget = null;
  d.nightSeerDone = false;
  d.nightMediumTarget = null;
  d.nightMediumDone = false;
  d.nightWitchAction = 'none';
  d.nightWitchPoisonTarget = null;
  d.nightWitchDone = false;
  d.morningEliminatedIds = [];
  d.dayVotes = {};
  d.revoteCandidates = [];
  d.lastActionNote = `Đêm ${d.cycle} buông xuống. Ai cũng giữ máy, thao tác kín nha.`;
  setPhase(game, 'NIGHT_GUARD', now);
}

function finalizeWolfTarget(d: MaSoiData): string | null {
  const counts = new Map<string, number>();
  for (const [wolfId, targetId] of Object.entries(d.nightWolfVotes)) {
    if (!isAlive(d, wolfId) || d.roles[wolfId] !== 'wolf') continue;
    if (!isAlive(d, targetId) || d.roles[targetId] === 'wolf') continue;
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  }
  if (counts.size === 0) return null;
  let bestTarget: string | null = null;
  let bestCount = 0;
  let tied = false;
  for (const [tid, c] of counts.entries()) {
    if (c > bestCount) {
      bestCount = c;
      bestTarget = tid;
      tied = false;
    } else if (c === bestCount) {
      tied = true;
    }
  }
  // Hòa hoặc không có phiếu -> Sói không tấn công đêm nay
  return tied ? null : bestTarget;
}

function resolveNight(room: RoomInternal, game: GenericGameInternalState, d: MaSoiData, now = Date.now()): void {
  const guardedId = d.nightGuardTarget;
  d.lastProtectedId = guardedId;

  const wolfTarget = d.nightWolfTarget;
  const healed = d.nightWitchAction === 'heal' && d.witchHealLeft > 0 && wolfTarget !== null;
  if (healed) {
    d.witchHealLeft = Math.max(0, d.witchHealLeft - 1);
  }

  const poisonTarget =
    d.nightWitchAction === 'poison' && d.witchPoisonLeft > 0 && d.nightWitchPoisonTarget
      ? d.nightWitchPoisonTarget
      : null;
  if (poisonTarget) {
    d.witchPoisonLeft = Math.max(0, d.witchPoisonLeft - 1);
  }

  // Ghi dòng thời gian bí mật (chỉ lộ khi GAME_OVER)
  const nightNotes: string[] = [];
  if (guardedId) nightNotes.push(`Bảo vệ che chở ${nameOf(room, guardedId)}`);
  if (wolfTarget) nightNotes.push(`Sói nhắm ${nameOf(room, wolfTarget)}`);
  else nightNotes.push('Sói không thống nhất mục tiêu');
  if (d.nightSeerTarget) nightNotes.push(`Tiên tri soi ${nameOf(room, d.nightSeerTarget)}`);
  if (healed && wolfTarget) nightNotes.push(`Phù thủy dùng bình cứu ${nameOf(room, wolfTarget)}`);
  if (poisonTarget) nightNotes.push(`Phù thủy dùng bình độc lên ${nameOf(room, poisonTarget)}`);
  d.timeline.push({ cycle: d.cycle, period: 'night', text: nightNotes.join(' · ') });

  // Xác định ai bị loại đêm nay (1 người chỉ bị loại tối đa 1 lần!)
  // Già Làng có 1 lớp khiên đỡ đòn Sói cắn lần đầu!
  let killedByWolf: string | null = null;
  if (wolfTarget && wolfTarget !== guardedId && !healed) {
    if (d.roles[wolfTarget] === 'elder' && d.elderShieldLeft > 0) {
      d.elderShieldLeft = 0;
      d.timeline.push({
        cycle: d.cycle,
        period: 'night',
        text: `Già Làng ${nameOf(room, wolfTarget)} dùng khiên thoát nanh Sói lần đầu!`,
      });
    } else {
      killedByWolf = wolfTarget;
    }
  }
  const killedByPoison = poisonTarget && isAlive(d, poisonTarget) ? poisonTarget : null;

  const deadSet = new Set<string>();
  if (killedByWolf && isAlive(d, killedByWolf)) deadSet.add(killedByWolf);
  if (killedByPoison && isAlive(d, killedByPoison)) deadSet.add(killedByPoison);

  const deadList = Array.from(deadSet);
  let hunterTriggeredId: string | null = null;

  for (const pid of deadList) {
    d.aliveIds = d.aliveIds.filter((id) => id !== pid);
    const poisoned = pid === killedByPoison;
    d.eliminatedInfo[pid] = {
      role: d.roles[pid],
      cycle: d.cycle,
      causeLabel: 'Bị loại trong đêm',
    };
    // Thợ săn chỉ được bắn khi bị Sói cắn — KHÔNG được bắn khi chết do bình độc!
    if (d.roles[pid] === 'hunter' && pid === killedByWolf && !poisoned) {
      hunterTriggeredId = pid;
    }
    const chained = cascadeLoverDeath(room, d, pid);
    if (chained && !deadList.includes(chained)) {
      deadList.push(chained);
      if (d.roles[chained] === 'hunter' && !hunterTriggeredId) {
        hunterTriggeredId = chained;
      }
    }
  }

  d.morningEliminatedIds = deadList;
  if (deadList.length === 0) {
    d.morningHeadline = 'Sáng rồi. Đêm qua hội vẫn đủ người.';
  } else {
    const names = deadList.map((id) => nameOf(room, id)).join(' và ');
    d.morningHeadline = `Đêm qua, ${names} đã bị loại.`;
  }
  d.lastActionNote = d.morningHeadline;

  if (hunterTriggeredId) {
    d.pendingHunterId = hunterTriggeredId;
    d.hunterNextPhaseAfterShot = 'DAY_DISCUSS';
    setPhase(game, 'HUNTER_SHOT', now);
    return;
  }

  if (checkWinCondition(game, d)) return;
  setPhase(game, 'MORNING_REVEAL', now);
}

function advanceNightSubPhase(room: RoomInternal, game: GenericGameInternalState, d: MaSoiData, now = Date.now()): void {
  const phase = game.phase as MaSoiPhase;
  if (phase === 'ROLE_REVEAL') {
    startNightCycle(game, d, now);
    return;
  }
  if (phase === 'NIGHT_GUARD') {
    setPhase(game, 'NIGHT_WOLF', now);
    return;
  }
  if (phase === 'NIGHT_WOLF') {
    d.nightWolfTarget = finalizeWolfTarget(d);
    setPhase(game, 'NIGHT_SEER', now);
    return;
  }
  if (phase === 'NIGHT_SEER') {
    setPhase(game, 'NIGHT_WITCH', now);
    return;
  }
  if (phase === 'NIGHT_WITCH') {
    resolveNight(room, game, d, now);
    return;
  }
  if (phase === 'MORNING_REVEAL') {
    if (checkWinCondition(game, d)) return;
    d.lastActionNote = 'Ai có gì đáng nghi thì nói coi.';
    setPhase(game, 'DAY_DISCUSS', now);
    return;
  }
  if (phase === 'HUNTER_SHOT') {
    // Hết giờ bắn -> coi như Thợ săn không bắn
    d.pendingHunterId = null;
    if (checkWinCondition(game, d)) return;
    if (d.hunterNextPhaseAfterShot === 'NIGHT_GUARD') {
      startNightCycle(game, d, now);
    } else {
      d.lastActionNote = 'Ai có gì đáng nghi thì nói coi.';
      setPhase(game, 'DAY_DISCUSS', now);
    }
    return;
  }
  if (phase === 'DAY_DISCUSS') {
    d.dayVotes = {};
    d.revoteCandidates = [];
    d.lastVoteSummary = null;
    d.lastActionNote = 'Bỏ phiếu kín: chọn người nghi nhất hoặc Không loại ai.';
    setPhase(game, 'DAY_VOTE', now);
    return;
  }
  if (phase === 'DAY_VOTE' || phase === 'DAY_REVOTE') {
    resolveDayVote(room, game, d, phase === 'DAY_REVOTE', now);
  }
}

function resolveDayVote(
  room: RoomInternal,
  game: GenericGameInternalState,
  d: MaSoiData,
  isRevote: boolean,
  now = Date.now()
): void {
  const tally: Record<string, number> = {};
  for (const [voterId, choice] of Object.entries(d.dayVotes)) {
    if (!isAlive(d, voterId)) continue;
    if (choice !== 'none' && !isAlive(d, choice)) continue;
    if (isRevote && choice !== 'none' && !d.revoteCandidates.includes(choice)) continue;
    tally[choice] = (tally[choice] ?? 0) + 1;
  }

  const entries = Object.entries(tally);
  if (entries.length === 0) {
    const note = 'Không ai bỏ phiếu — hôm nay hội không loại ai.';
    d.lastVoteSummary = { tally, eliminatedId: null, note };
    d.timeline.push({ cycle: d.cycle, period: 'day', text: note });
    d.lastActionNote = note;
    startNightCycle(game, d, now);
    return;
  }

  let maxVotes = 0;
  for (const [, c] of entries) {
    if (c > maxVotes) maxVotes = c;
  }
  const topChoices = entries.filter(([, c]) => c === maxVotes).map(([id]) => id);

  // Nếu hòa ở vị trí cao nhất (giữa >= 2 lựa chọn)
  if (topChoices.length > 1) {
    const tiedPlayers = topChoices.filter((id) => id !== 'none');
    if (!isRevote && tiedPlayers.length >= 2) {
      d.revoteCandidates = tiedPlayers;
      d.dayVotes = {};
      const names = tiedPlayers.map((id) => nameOf(room, id)).join(' và ');
      const note = `Phiếu hòa giữa ${names} — bỏ phiếu lại một lần nữa!`;
      d.lastVoteSummary = { tally, eliminatedId: null, note };
      d.lastActionNote = note;
      setPhase(game, 'DAY_REVOTE', now);
      return;
    }
    const note = 'Phiếu vẫn hòa — hôm nay không ai bị loại.';
    d.lastVoteSummary = { tally, eliminatedId: null, note };
    d.timeline.push({ cycle: d.cycle, period: 'day', text: note });
    d.lastActionNote = note;
    startNightCycle(game, d, now);
    return;
  }

  const winnerChoice = topChoices[0];
  if (winnerChoice === 'none') {
    const note = 'Đa số chọn Không loại ai — cả hội bước vào đêm tiếp theo.';
    d.lastVoteSummary = { tally, eliminatedId: null, note };
    d.timeline.push({ cycle: d.cycle, period: 'day', text: note });
    d.lastActionNote = note;
    startNightCycle(game, d, now);
    return;
  }

  // Loại người bị bầu nhiều phiếu nhất!
  d.aliveIds = d.aliveIds.filter((id) => id !== winnerChoice);
  d.eliminatedInfo[winnerChoice] = {
    role: d.roles[winnerChoice],
    cycle: d.cycle,
    causeLabel: 'Bị bỏ phiếu loại',
  };
  const elimNote = `${nameOf(room, winnerChoice)} (${roleLabel(d.roles[winnerChoice])}) đã bị bỏ phiếu loại!`;
  d.lastVoteSummary = { tally, eliminatedId: winnerChoice, note: elimNote };
  d.timeline.push({ cycle: d.cycle, period: 'day', text: elimNote });
  d.lastActionNote = elimNote;

  // Kẻ Ngốc (Jester) bị cả làng treo cổ ban ngày -> THẮNG RIÊNG NGAY LẬP TỨC!
  if (d.roles[winnerChoice] === 'jester') {
    d.winnerTeam = 'jester';
    d.lastActionNote = `🃏 ${nameOf(room, winnerChoice)} là Kẻ Ngốc — cả hội đã mắc bẫy! KẺ NGỐC CHIẾN THẮNG!`;
    setPhase(game, 'GAME_OVER', now);
    return;
  }

  // Kéo theo người thương nếu thuộc Cặp Đôi
  const chainedPartner = cascadeLoverDeath(room, d, winnerChoice);

  // Nếu người bị bầu loại (hoặc người yêu kéo theo) là Thợ săn -> kích hoạt lượt bắn TRƯỚC KHI xét thắng!
  const hunterToFire =
    d.roles[winnerChoice] === 'hunter'
      ? winnerChoice
      : chainedPartner && d.roles[chainedPartner] === 'hunter'
      ? chainedPartner
      : null;
  if (hunterToFire) {
    d.pendingHunterId = hunterToFire;
    d.hunterNextPhaseAfterShot = 'NIGHT_GUARD';
    setPhase(game, 'HUNTER_SHOT', now);
    return;
  }

  if (checkWinCondition(game, d)) return;
  startNightCycle(game, d, now);
}

export function initMaSoiGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 6 ? connected : room.players).slice(0, 12);
  const seatedIds = seated.map((p) => p.id);
  const deck = shuffle(getRecommendedRoles(seatedIds.length));

  const roles: Record<string, MaSoiRole> = {};
  seatedIds.forEach((pid, idx) => {
    roles[pid] = deck[idx];
  });

  const data: MaSoiData = {
    seatedIds,
    roles,
    aliveIds: [...seatedIds],
    eliminatedInfo: {},
    ackedRoleIds: [],
    cycle: 0,
    lastProtectedId: null,
    witchHealLeft: 1,
    witchPoisonLeft: 1,
    elderShieldLeft: 1,
    lovers: null,
    cupidDone: false,
    nightMediumTarget: null,
    nightMediumDone: false,
    mediumResult: null,
    nightGuardTarget: null,
    nightGuardDone: false,
    nightWolfVotes: {},
    nightWolfTarget: null,
    nightSeerTarget: null,
    nightSeerDone: false,
    seerResult: null,
    nightWitchAction: 'none',
    nightWitchPoisonTarget: null,
    nightWitchDone: false,
    pendingHunterId: null,
    hunterNextPhaseAfterShot: 'DAY_DISCUSS',
    morningHeadline: '',
    morningEliminatedIds: [],
    dayVotes: {},
    revoteCandidates: [],
    lastVoteSummary: null,
    winnerTeam: null,
    timeline: [],
    lastActionNote: 'Vai của bạn ở đây. Xem kín rồi bấm “Đã hiểu vai” nha.',
  };

  const game: GenericGameInternalState = {
    gameId: 'dem-o-hoi',
    phase: 'ROLE_REVEAL',
    paused: false,
    endsAt: Date.now() + PHASE_DURATION_MS.ROLE_REVEAL,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
  return game;
}

export function handleMaSoiAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as MaSoiData;
  const phase = game.phase as MaSoiPhase;

  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  // Chủ phòng điều khiển thời gian / tiến trình (KHÔNG bao giờ xem bí mật hay chọn thay vai!)
  if (type === 'extend_discuss') {
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới thêm thời gian thảo luận được.' };
    }
    if (phase !== 'DAY_DISCUSS') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ thêm thời gian trong lúc thảo luận.' };
    }
    game.endsAt = (game.endsAt ?? Date.now()) + 30_000;
    return { ok: true, data: { room } };
  }

  if (type === 'advance_phase') {
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới chuyển bước tiếp theo được.' };
    }
    if (phase === 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván đã kết thúc.' };
    }
    advanceNightSubPhase(room, game, d);
    return { ok: true, data: { room } };
  }

  // Chơi ván mới
  if (type === 'new_round') {
    if (phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới mở ván mới được.' };
    }
    const connected = room.players.filter((p) => p.connected);
    if (connected.length < 6) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 6 người để chơi Đêm Ở Hội.' };
    }
    const fresh = initMaSoiGame(room);
    game.phase = fresh.phase;
    game.endsAt = fresh.endsAt;
    game.paused = false;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  if (!d.seatedIds.includes(player.id)) {
    return { ok: false, code: 'INVALID_INPUT', message: 'Bạn đang xem ván này, ván sau sẽ tham gia nhé!' };
  }

  // 1. Xác nhận đã hiểu vai (ROLE_REVEAL)
  if (type === 'ack_role') {
    if (phase !== 'ROLE_REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Đã qua bước xem vai.' };
    }
    if (!d.ackedRoleIds.includes(player.id)) {
      d.ackedRoleIds.push(player.id);
    }
    if (d.ackedRoleIds.length >= d.seatedIds.length) {
      startNightCycle(game, d);
    }
    return { ok: true, data: { room } };
  }

  // Ngoại lệ duy nhất cho người đã bị loại: Thợ săn bắn!
  if (type === 'hunter_shoot') {
    if (phase !== 'HUNTER_SHOT' || d.pendingHunterId !== player.id) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bắn của Thợ săn.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : 'skip';

    if (targetId !== 'skip') {
      if (!isAlive(d, targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người còn sống để bắn.' };
      }
      d.pendingHunterId = null;
      d.aliveIds = d.aliveIds.filter((id) => id !== targetId);
      d.eliminatedInfo[targetId] = {
        role: d.roles[targetId],
        cycle: d.cycle,
        causeLabel: 'Bị Thợ săn bắn theo',
      };
      const shotNote = `Thợ săn ${player.name} đã kéo theo ${nameOf(room, targetId)} (${roleLabel(d.roles[targetId])})!`;
      d.timeline.push({ cycle: d.cycle, period: 'day', text: shotNote });
      d.lastActionNote = shotNote;
      cascadeLoverDeath(room, d, targetId);
    } else {
      d.pendingHunterId = null;
      d.lastActionNote = `Thợ săn ${player.name} chọn không bắn ai.`;
    }

    if (checkWinCondition(game, d)) return { ok: true, data: { room } };

    if (d.hunterNextPhaseAfterShot === 'NIGHT_GUARD') {
      startNightCycle(game, d);
    } else {
      d.lastActionNote = 'Ai có gì đáng nghi thì nói coi.';
      setPhase(game, 'DAY_DISCUSS');
    }
    return { ok: true, data: { room } };
  }

  // Mọi hành động khác đều yêu cầu người chơi CÒN SỐNG
  if (!isAlive(d, player.id)) {
    return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đã bị loại nên không thể thao tác nữa.' };
  }

  const myRole = d.roles[player.id];

  // 2. Bảo vệ chọn người (NIGHT_GUARD)
  if (type === 'guard_protect') {
    if (phase !== 'NIGHT_GUARD') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt Bảo vệ.' };
    }
    if (myRole !== 'guard') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không phải Bảo vệ.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : 'skip';
    if (targetId === 'skip') {
      d.nightGuardTarget = null;
      d.nightGuardDone = true;
      return { ok: true, data: { room } };
    }
    if (!isAlive(d, targetId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Người này không còn sống.' };
    }
    if (d.lastProtectedId === targetId) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Không được bảo vệ cùng một người hai đêm liên tiếp!',
      };
    }
    d.nightGuardTarget = targetId;
    d.nightGuardDone = true;
    return { ok: true, data: { room } };
  }

  // 2b. Thần Tình Yêu ghép đôi (song song trong Đêm 1 pha NIGHT_GUARD)
  if (type === 'cupid_pair') {
    if (phase !== 'NIGHT_GUARD' || d.cycle !== 1) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Thần Tình Yêu chỉ ghép đôi trong Đêm 1.' };
    }
    if (myRole !== 'cupid') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không phải Thần Tình Yêu.' };
    }
    if (d.cupidDone) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Bạn đã ghép đôi xong rồi.' };
    }
    const targetA = typeof payload?.targetA === 'string' ? payload.targetA : '';
    const targetB = typeof payload?.targetB === 'string' ? payload.targetB : '';
    if (!isAlive(d, targetA) || !isAlive(d, targetB) || targetA === targetB) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 2 người còn sống khác nhau để ghép đôi.' };
    }
    d.lovers = [targetA, targetB];
    d.cupidDone = true;
    d.timeline.push({
      cycle: d.cycle,
      period: 'night',
      text: `Thần Tình Yêu ghép đôi ${nameOf(room, targetA)} & ${nameOf(room, targetB)} 💘`,
    });
    return { ok: true, data: { room } };
  }

  // 4b. Thầy Đồng soi người đã bị loại (song song trong pha NIGHT_SEER từ Đêm 2+)
  if (type === 'medium_inspect') {
    if (phase !== 'NIGHT_SEER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt Thầy Đồng.' };
    }
    if (myRole !== 'medium') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không phải Thầy Đồng.' };
    }
    if (d.nightMediumDone) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Đêm nay bạn đã cầu hồn xong rồi.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
    if (!d.eliminatedInfo[targetId]) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người đã bị loại để xem phe.' };
    }
    d.nightMediumTarget = targetId;
    d.nightMediumDone = true;
    d.mediumResult = {
      targetId,
      isWolf: d.roles[targetId] === 'wolf',
      cycle: d.cycle,
    };
    return { ok: true, data: { room } };
  }

  // 3. Sói chọn mục tiêu (NIGHT_WOLF)
  if (type === 'wolf_vote') {
    if (phase !== 'NIGHT_WOLF') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt Sói.' };
    }
    if (myRole !== 'wolf') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không thuộc phe Sói.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
    if (!isAlive(d, targetId) || d.roles[targetId] === 'wolf') {
      return { ok: false, code: 'INVALID_INPUT', message: 'Sói chỉ được chọn mục tiêu còn sống ngoài phe Sói.' };
    }
    d.nightWolfVotes[player.id] = targetId;
    return { ok: true, data: { room } };
  }

  // 4. Tiên tri soi (NIGHT_SEER)
  if (type === 'seer_inspect') {
    if (phase !== 'NIGHT_SEER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt Tiên tri.' };
    }
    if (myRole !== 'seer') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không phải Tiên tri.' };
    }
    if (d.nightSeerDone) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Đêm nay bạn đã soi xong rồi.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
    if (!isAlive(d, targetId) || targetId === player.id) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người còn sống khác để soi.' };
    }
    d.nightSeerTarget = targetId;
    d.nightSeerDone = true;
    d.seerResult = {
      targetId,
      isWolf: d.roles[targetId] === 'wolf',
      cycle: d.cycle,
    };
    return { ok: true, data: { room } };
  }

  // 5. Phù thủy dùng bình (NIGHT_WITCH)
  if (type === 'witch_act') {
    if (phase !== 'NIGHT_WITCH') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lượt Phù thủy.' };
    }
    if (myRole !== 'witch') {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không phải Phù thủy.' };
    }
    if (d.nightWitchDone) {
      return { ok: false, code: 'DUPLICATE_ACTION', message: 'Mỗi đêm Phù thủy chỉ dùng tối đa một bình.' };
    }
    const mode = payload?.mode;
    if (mode === 'skip') {
      d.nightWitchAction = 'skip';
      d.nightWitchDone = true;
      return { ok: true, data: { room } };
    }
    if (mode === 'heal') {
      if (d.witchHealLeft <= 0) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bạn đã dùng hết bình cứu rồi.' };
      }
      if (!d.nightWolfTarget) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Đêm nay không có ai bị Sói cắn để cứu.' };
      }
      d.nightWitchAction = 'heal';
      d.nightWitchDone = true;
      return { ok: true, data: { room } };
    }
    if (mode === 'poison') {
      if (d.witchPoisonLeft <= 0) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Bạn đã dùng hết bình độc rồi.' };
      }
      const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
      if (!isAlive(d, targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người còn sống để dùng bình độc.' };
      }
      d.nightWitchAction = 'poison';
      d.nightWitchPoisonTarget = targetId;
      d.nightWitchDone = true;
      return { ok: true, data: { room } };
    }
    return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn của Phù thủy không hợp lệ.' };
  }

  // 6. Bỏ phiếu ban ngày (DAY_VOTE / DAY_REVOTE)
  if (type === 'day_vote') {
    if (phase !== 'DAY_VOTE' && phase !== 'DAY_REVOTE') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lúc bỏ phiếu.' };
    }
    const targetId = typeof payload?.targetId === 'string' ? payload.targetId : '';
    if (targetId !== 'none') {
      if (!isAlive(d, targetId) || targetId === player.id) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 người còn sống khác hoặc Không loại ai.' };
      }
      if (phase === 'DAY_REVOTE' && !d.revoteCandidates.includes(targetId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lượt bỏ phiếu lại chỉ được chọn trong các ứng viên hòa.' };
      }
    }
    d.dayVotes[player.id] = targetId;

    // Nếu tất cả người còn sống đã gửi phiếu -> giải quyết kết quả ngay!
    if (d.aliveIds.every((id) => d.dayVotes[id] !== undefined)) {
      resolveDayVote(room, game, d, phase === 'DAY_REVOTE');
    }
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Thao tác không hợp lệ.' };
}

export function tickMaSoiTimer(room: RoomInternal, now: number): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'dem-o-hoi' || game.paused || game.endsAt === null) {
    return null;
  }
  if (now < game.endsAt) return null;
  const d = game.data as unknown as MaSoiData;
  advanceNightSubPhase(room, game, d, now);
  return null;
}

export function handleMaSoiPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'dem-o-hoi' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as MaSoiData;
  if (!d.seatedIds.includes(leftPlayerId)) return false;

  // Rời phòng chủ động: loại khỏi danh sách sống & công khai vai (mất mạng tạm thời thì KHÔNG gọi hàm này!)
  if (isAlive(d, leftPlayerId)) {
    d.aliveIds = d.aliveIds.filter((id) => id !== leftPlayerId);
    d.eliminatedInfo[leftPlayerId] = {
      role: d.roles[leftPlayerId],
      cycle: Math.max(1, d.cycle),
      causeLabel: 'Đã rời phòng',
    };
  }
  if (d.pendingHunterId === leftPlayerId) {
    d.pendingHunterId = null;
    if (!checkWinCondition(game, d)) {
      if (d.hunterNextPhaseAfterShot === 'NIGHT_GUARD') {
        startNightCycle(game, d);
      } else {
        d.lastActionNote = 'Ai có gì đáng nghi thì nói coi.';
        setPhase(game, 'DAY_DISCUSS');
      }
    }
    return false;
  }
  checkWinCondition(game, d);
  return false;
}

export function skipMaSoiStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'dem-o-hoi' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as MaSoiData;
  advanceNightSubPhase(room, game, d);
}

export function buildMaSoiView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as MaSoiData;
  const phase = game.phase as MaSoiPhase;
  const isSeated = d.seatedIds.includes(viewerId);
  const viewerAlive = isSeated && isAlive(d, viewerId);
  const myRole = isSeated ? d.roles[viewerId] : null;
  const isGameOver = phase === 'GAME_OVER';

  // Đếm cấu hình vai công khai (chỉ số lượng, không gắn vào ai!)
  const roleDistribution: Record<MaSoiRole, number> = {
    wolf: 0,
    villager: 0,
    seer: 0,
    guard: 0,
    witch: 0,
    hunter: 0,
    cupid: 0,
    medium: 0,
    elder: 0,
    jester: 0,
  };
  for (const r of Object.values(d.roles)) roleDistribution[r] += 1;

  // Tuyệt đối không lộ ai đã thao tác đêm! Chỉ lộ số người đã xác nhận vai / đã gửi phiếu ngày
  const publicView: Record<string, unknown> = {
    gameId: 'dem-o-hoi',
    phase,
    paused: game.paused,
    endsAt: game.endsAt,
    cycle: d.cycle,
    seatedIds: d.seatedIds,
    aliveIds: d.aliveIds,
    eliminatedInfo: d.eliminatedInfo, // Chỉ chứa người ĐÃ BỊ LOẠI (công khai vai theo luật)
    roleDistribution,
    ackedCount: d.ackedRoleIds.length,
    dayVotedCount: Object.keys(d.dayVotes).length,
    revoteCandidates: d.revoteCandidates,
    morningHeadline: d.morningHeadline,
    morningEliminatedIds: d.morningEliminatedIds,
    pendingHunterId: phase === 'HUNTER_SHOT' ? d.pendingHunterId : null,
    lastVoteSummary: d.lastVoteSummary,
    winnerTeam: d.winnerTeam,
    lastActionNote: d.lastActionNote,
    // CHỈ mở toàn bộ vai và dòng thời gian bí mật khi ván ĐÃ KẾT THÚC!
    revealedRoles: isGameOver ? d.roles : null,
    timeline: isGameOver ? d.timeline : null,
  };

  // Dữ liệu RIÊNG cho từng người chơi (không bao giờ rò rỉ vai người khác!)
  const wolfTeammates =
    myRole === 'wolf' && viewerAlive
      ? aliveByRole(d, 'wolf').filter((id) => id !== viewerId)
      : [];

  const wolfVotesForWolves =
    myRole === 'wolf' && viewerAlive && phase === 'NIGHT_WOLF' ? d.nightWolfVotes : null;

  // Phù thủy chỉ được biết người bị Sói nhắm tới khi CÒN BÌNH CỨU và đang ở pha NIGHT_WITCH
  const witchSeesBittenId =
    myRole === 'witch' && viewerAlive && phase === 'NIGHT_WITCH' && d.witchHealLeft > 0
      ? d.nightWolfTarget
      : null;

  const privateView: Record<string, unknown> = {
    isSeated,
    waitingNextRound: !isSeated,
    isAlive: viewerAlive,
    myRole,
    hasAckedRole: d.ackedRoleIds.includes(viewerId),
    wolfTeammates,
    wolfVotes: wolfVotesForWolves,
    guardLastProtectedId: myRole === 'guard' ? d.lastProtectedId : null,
    guardTargetChosen: myRole === 'guard' && phase === 'NIGHT_GUARD' ? d.nightGuardTarget : null,
    guardDone: myRole === 'guard' && phase === 'NIGHT_GUARD' ? d.nightGuardDone : false,
    seerResult: myRole === 'seer' ? d.seerResult : null,
    seerDone: myRole === 'seer' && phase === 'NIGHT_SEER' ? d.nightSeerDone : false,
    witchHealLeft: myRole === 'witch' ? d.witchHealLeft : null,
    witchPoisonLeft: myRole === 'witch' ? d.witchPoisonLeft : null,
    witchSeesBittenId,
    witchDone: myRole === 'witch' && phase === 'NIGHT_WITCH' ? d.nightWitchDone : false,
    myDayVote:
      (phase === 'DAY_VOTE' || phase === 'DAY_REVOTE') ? (d.dayVotes[viewerId] ?? null) : null,
    isMyHunterShot: phase === 'HUNTER_SHOT' && d.pendingHunterId === viewerId,
    // Dữ liệu riêng cho 4 vai mới
    cupidCanPair: myRole === 'cupid' && viewerAlive && phase === 'NIGHT_GUARD' && d.cycle === 1 && !d.cupidDone,
    cupidDone: myRole === 'cupid' ? d.cupidDone : false,
    loverPartnerId:
      d.lovers && d.lovers.includes(viewerId)
        ? d.lovers[0] === viewerId
          ? d.lovers[1]
          : d.lovers[0]
        : null,
    mediumResult: myRole === 'medium' ? d.mediumResult : null,
    mediumDone: myRole === 'medium' && phase === 'NIGHT_SEER' ? d.nightMediumDone : false,
    elderShieldLeft: myRole === 'elder' ? d.elderShieldLeft : null,
  };

  void room;
  return { public: publicView, private: privateView };
}
