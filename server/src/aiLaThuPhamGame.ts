import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type ClueCategory = 'suspect' | 'location' | 'item';
export type ClueMapId = 'quan-ca-phe' | 'nha-tren-doi' | 'chuyen-tau-dem';

export interface ClueCard {
  id: string;
  category: ClueCategory;
  name: string;
  hint: string;
}

export interface BoardRoomZone {
  id: string;
  name: string;
  hint: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  doorTiles: Array<{ x: number; y: number }>;
  secretPassageTo: string | null;
  tint: string;
}

export interface ClueMapConfig {
  id: ClueMapId;
  name: string;
  mysteryTitle: string;
  gridCols: number;
  gridRows: number;
  rooms: BoardRoomZone[];
  extraLocationFor6Players: ClueCard;
  startTiles: Array<{ x: number; y: number }>;
}

// 7 Nhân vật (đủ cho 3–6 người chơi theo công thức N + 1)
export const CLUE_SUSPECTS: ClueCard[] = [
  { id: 'sus-meo', category: 'suspect', name: 'Bạn Mèo', hint: 'Hay ngủ gật nhưng rất nhanh tay' },
  { id: 'sus-cho', category: 'suspect', name: 'Bạn Chó', hint: 'Đeo khăn đỏ, chạy khắp nơi' },
  { id: 'sus-ech', category: 'suspect', name: 'Bạn Ếch', hint: 'Ôm ly trà sữa suốt cả buổi' },
  { id: 'sus-cao', category: 'suspect', name: 'Bạn Cáo', hint: 'Ánh mắt lúc nào cũng tò mò' },
  { id: 'sus-vit', category: 'suspect', name: 'Bạn Vịt', hint: 'Mặt tỉnh bơ không biến sắc' },
  { id: 'sus-gau', category: 'suspect', name: 'Bạn Gấu', hint: 'Ngơ ngác nhưng sức mạnh rất lớn' },
  { id: 'sus-tho', category: 'suspect', name: 'Bạn Thỏ', hint: 'Lanh lợi, luôn có mặt đúng lúc' },
];

// 7 Hung khí gây án trực quan, dễ hình dung (đủ cho 3–6 người chơi theo công thức N + 1)
export const CLUE_ITEMS: ClueCard[] = [
  { id: 'itm-muong-vang', category: 'item', name: 'Chân nến đồng', hint: 'Nặng tay, còn hơi ấm sáp nến' },
  { id: 'itm-khan-giay', category: 'item', name: 'Dây thừng gai', hint: 'Thắt nút vội vàng, còn sờn sợi' },
  { id: 'itm-nia-go', category: 'item', name: 'Dao gọt trái cây', hint: 'Lưỡi sắc gọn, giấu sau khay gỗ' },
  { id: 'itm-nap-hop', category: 'item', name: 'Cờ lê sắt', hint: 'Nặng trịch, bỏ quên cạnh cửa sổ' },
  { id: 'itm-vien-dau', category: 'item', name: 'Lọ thuốc ngủ', hint: 'Nắp mở hé, còn vài giọt đọng lại' },
  { id: 'itm-hoa-don', category: 'item', name: 'Tượng đá nặng', hint: 'Đế đá sứt nhẹ một góc' },
  { id: 'itm-chan-nen', category: 'item', name: 'Gậy đánh golf', hint: 'Cán dài, hơi trầy ở đầu gậy' },
];

function makeStandardRooms(defs: Array<{ id: string; name: string; hint: string; tint: string }>): BoardRoomZone[] {
  return [
    { ...defs[0], x1: 0, y1: 0, x2: 1, y2: 1, doorTiles: [{ x: 1, y: 2 }, { x: 2, y: 1 }], secretPassageTo: defs[5].id },
    { ...defs[1], x1: 3, y1: 0, x2: 5, y2: 1, doorTiles: [{ x: 4, y: 2 }], secretPassageTo: null },
    { ...defs[2], x1: 7, y1: 0, x2: 8, y2: 1, doorTiles: [{ x: 7, y: 2 }, { x: 6, y: 1 }], secretPassageTo: defs[3].id },
    { ...defs[3], x1: 0, y1: 5, x2: 1, y2: 6, doorTiles: [{ x: 1, y: 4 }, { x: 2, y: 5 }], secretPassageTo: defs[2].id },
    { ...defs[4], x1: 3, y1: 5, x2: 5, y2: 6, doorTiles: [{ x: 4, y: 4 }], secretPassageTo: null },
    { ...defs[5], x1: 7, y1: 5, x2: 8, y2: 6, doorTiles: [{ x: 7, y: 4 }, { x: 6, y: 5 }], secretPassageTo: defs[0].id },
  ];
}

const STANDARD_STARTS: Array<{ x: number; y: number }> = [
  { x: 2, y: 2 },
  { x: 6, y: 2 },
  { x: 4, y: 3 },
  { x: 2, y: 4 },
  { x: 6, y: 4 },
  { x: 0, y: 3 },
];

export const CLUE_MAPS: Record<ClueMapId, ClueMapConfig> = {
  'quan-ca-phe': {
    id: 'quan-ca-phe',
    name: 'Quán Cà Phê Nhỏ',
    mysteryTitle: 'Ai bị hạ gục, ở đâu và bằng hung khí gì?',
    gridCols: 9,
    gridRows: 7,
    startTiles: STANDARD_STARTS,
    extraLocationFor6Players: {
      id: 'loc-sanh-giua',
      category: 'location',
      name: 'Sảnh trung tâm',
      hint: 'Ngay giao lộ hành lang quán',
    },
    rooms: makeStandardRooms([
      { id: 'loc-ban-cong', name: 'Ngoài ban công', hint: 'Gió mát, ít ai để ý', tint: '#E6F0EC' },
      { id: 'loc-quay-pha', name: 'Quầy pha chế', hint: 'Ngay sát tủ bánh kem', tint: '#FBF1DB' },
      { id: 'loc-goc-sach', name: 'Góc kệ sách', hint: 'Kín đáo sau giá gỗ', tint: '#EFEAF6' },
      { id: 'loc-ban-cua-so', name: 'Bàn cửa sổ', hint: 'Nắng chiếu rõ từng dấu vết', tint: '#FCECE8' },
      { id: 'loc-san-vuon', name: 'Sân vườn sau', hint: 'Có chậu cây xanh mát', tint: '#E7F3E8' },
      { id: 'loc-gac-xep', name: 'Gác xép gỗ', hint: 'Lên xuống hơi cót két', tint: '#F5EDE0' },
    ]),
  },
  'nha-tren-doi': {
    id: 'nha-tren-doi',
    name: 'Căn Nhà Trên Đồi',
    mysteryTitle: 'Vụ án đêm sương mù — Ai, ở đâu và hung khí nào?',
    gridCols: 9,
    gridRows: 7,
    startTiles: STANDARD_STARTS,
    extraLocationFor6Players: {
      id: 'hill-sanh-go',
      category: 'location',
      name: 'Hành lang gỗ lớn',
      hint: 'Nối giữa các căn phòng trên đồi',
    },
    rooms: makeStandardRooms([
      { id: 'hill-hien', name: 'Hiên đón gió', hint: 'Nhìn thẳng xuống thung lũng', tint: '#E6F0EC' },
      { id: 'hill-bep', name: 'Bếp lò sưởi', hint: 'Ấm áp mùi trà gừng', tint: '#FCECE8' },
      { id: 'hill-sach', name: 'Phòng đọc sách', hint: 'Yên tĩnh cạnh đèn vàng', tint: '#EFEAF6' },
      { id: 'hill-gac-mai', name: 'Gác mái gỗ', hint: 'Chứa nhiều rương kỷ niệm', tint: '#F5EDE0' },
      { id: 'hill-bbq', name: 'Sân nướng BBQ', hint: 'Còn thoảng mùi khói bếp', tint: '#FBF1DB' },
      { id: 'hill-tra', name: 'Phòng trà tối', hint: 'Yên ắng dưới ánh đèn vàng', tint: '#E7F3E8' },
    ]),
  },
  'chuyen-tau-dem': {
    id: 'chuyen-tau-dem',
    name: 'Chuyến Tàu Đêm',
    mysteryTitle: 'Bí ẩn trên toa tàu tốc hành — Ai, ở đâu, hung khí gì?',
    gridCols: 9,
    gridRows: 7,
    startTiles: STANDARD_STARTS,
    extraLocationFor6Players: {
      id: 'train-hanh-lang',
      category: 'location',
      name: 'Hành lang nối toa',
      hint: 'Gió lùa mạnh khi tàu chạy đêm',
    },
    rooms: makeStandardRooms([
      { id: 'train-dau-may', name: 'Toa đầu máy', hint: 'Tiếng còi tàu vang đều', tint: '#F5EDE0' },
      { id: 'train-nha-an', name: 'Toa nhà ăn', hint: 'Bàn trải khăn kem tinh tươm', tint: '#FBF1DB' },
      { id: 'train-vip', name: 'Khoang ngủ VIP', hint: 'Rèm kéo kín mít cả đêm', tint: '#EFEAF6' },
      { id: 'train-ngam-canh', name: 'Toa ngắm cảnh', hint: 'Cửa kính lớn thấy sao đêm', tint: '#E6F0EC' },
      { id: 'train-bar', name: 'Quầy bar nhỏ', hint: 'Đèn dịu, vài ly đá còn tan', tint: '#FCECE8' },
      { id: 'train-hanh-ly', name: 'Toa hành lý', hint: 'Ngổn ngang vali các loại', tint: '#E7F3E8' },
    ]),
  },
};

export const PAWN_COLORS = ['#B9462E', '#285847', '#3B76A8', '#C89B2D', '#8B6FA8', '#C76B47'];

export interface PawnPosition {
  x: number;
  y: number;
  roomId: string | null;
}

export interface ClueSuggestion {
  askerId: string;
  targetPlayerId: string;
  roomIdWhereAsked: string;
  suspectId: string;
  locationId: string;
  itemId: string;
  // Công khai chỉ cho biết ĐÚNG (có ít nhất 1 lá khớp) hay SAI (0 lá khớp) — tuyệt đối KHÔNG lộ số lượng lá khớp!
  matched: boolean;
  refuterId: string | null;
  refutedCardId: string | null; // Bí mật: chỉ gửi cho askerId & refuterId
}

export interface ClueLogEntry {
  id: string;
  text: string;
  turnNumber: number;
}

export interface AiLaThuPhamData {
  mapId: ClueMapId;
  playerOrder: string[];
  activePlayerId: string;
  turnNumber: number;
  // Danh sách thẻ đang tham gia ván này (mỗi loại đúng N + 1 thẻ!) — công khai từ đầu ván để mọi người loại trừ
  activeSuspectIds: string[];
  activeLocationIds: string[];
  activeItemIds: string[];
  pawnColors: Record<string, string>;
  positions: Record<string, PawnPosition>;
  dice: [number, number] | null;
  stepsRemaining: number;
  // True nếu người giữ lượt vừa bước vào phòng ở lượt này (ai vào sau có quyền hỏi!)
  enteredRoomThisTurn: boolean;
  solution: {
    suspectId: string;
    locationId: string;
    itemId: string;
  };
  // Mỗi người chơi cầm ĐÚNG 3 lá: 1 Nhân vật + 1 Phòng + 1 Hung khí
  hands: Record<string, string[]>;
  publicCards: string[];
  eliminatedAccusers: string[];
  currentSuggestion: ClueSuggestion | null;
  publicLogs: ClueLogEntry[];
  privateReceipts: Record<string, Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>>;
  winnerId: string | null;
  lastActionNote: string;
}

function getAllMapCards(mapId: ClueMapId): ClueCard[] {
  const map = CLUE_MAPS[mapId];
  const locCards: ClueCard[] = [
    ...map.rooms.map((r) => ({ id: r.id, category: 'location' as const, name: r.name, hint: r.hint })),
    map.extraLocationFor6Players,
  ];
  return [...CLUE_SUSPECTS, ...locCards, ...CLUE_ITEMS];
}

function cardNameForMap(mapId: ClueMapId, cardId: string): string {
  return getAllMapCards(mapId).find((c) => c.id === cardId)?.name ?? cardId;
}

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = crypto.randomInt(0, i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function nameOf(room: RoomInternal, pid: string): string {
  return room.players.find((p) => p.id === pid)?.name ?? 'Người chơi';
}

function pushLog(d: AiLaThuPhamData, text: string): void {
  d.publicLogs.unshift({
    id: `log-${d.turnNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    turnNumber: d.turnNumber,
  });
  if (d.publicLogs.length > 24) d.publicLogs.length = 24;
}

function isRoomInterior(map: ClueMapConfig, x: number, y: number): BoardRoomZone | null {
  for (const r of map.rooms) {
    if (x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2) return r;
  }
  return null;
}

function isValidHallwayTile(map: ClueMapConfig, x: number, y: number): boolean {
  if (x < 0 || x >= map.gridCols || y < 0 || y >= map.gridRows) return false;
  return isRoomInterior(map, x, y) === null;
}

function countOccupantsInRoom(d: AiLaThuPhamData, roomId: string, excludePlayerId?: string): number {
  let count = 0;
  for (const pid of d.playerOrder) {
    if (pid === excludePlayerId) continue;
    if (d.positions[pid]?.roomId === roomId) count += 1;
  }
  return count;
}

/**
 * Tính các ô hành lang và phòng đi tới được theo ĐÚNG số bước xúc xắc:
 * - Ô hành lang: bắt buộc đi đúng `steps` bước (khoảng cách ngắn nhất dist <= steps và cùng tính chẵn lẻ (steps - dist) % 2 === 0).
 * - Phòng: chỉ vào được nếu phòng chưa đủ 2 người (< 2 người khác) và có cửa phòng đi tới được trong tầm bước.
 */
export function computeReachable(
  map: ClueMapConfig,
  d: AiLaThuPhamData,
  actorId: string,
  steps: number
): { tiles: Array<{ x: number; y: number }>; roomIds: string[] } {
  const pos = d.positions[actorId];
  if (!pos || steps <= 0) return { tiles: [], roomIds: [] };

  const visited = new Map<string, number>();
  const queue: Array<{ x: number; y: number; dist: number }> = [];
  const reachableRoomIds = new Set<string>();

  if (pos.roomId) {
    const curRoom = map.rooms.find((r) => r.id === pos.roomId);
    if (curRoom) {
      for (const door of curRoom.doorTiles) {
        const key = `${door.x},${door.y}`;
        if (!visited.has(key)) {
          visited.set(key, 1);
          queue.push({ x: door.x, y: door.y, dist: 1 });
        }
      }
    }
  } else {
    const startKey = `${pos.x},${pos.y}`;
    visited.set(startKey, 0);
    queue.push({ x: pos.x, y: pos.y, dist: 0 });
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const cur = queue.shift()!;

    // Kiểm tra vào phòng nếu ô hiện tại là cửa phòng và còn ít nhất 1 bước để bước qua cửa
    if (cur.dist < steps) {
      for (const r of map.rooms) {
        if (r.id === pos.roomId && cur.dist === 1) continue;
        if (!r.doorTiles.some((dt) => dt.x === cur.x && dt.y === cur.y)) continue;
        // Luật: tối đa 2 người trong 1 phòng -> nếu đã có 2 người khác thì CẤM vào!
        if (countOccupantsInRoom(d, r.id, actorId) >= 2) continue;
        reachableRoomIds.add(r.id);
      }
    }

    if (cur.dist >= steps) continue;

    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isValidHallwayTile(map, nx, ny)) continue;
      const key = `${nx},${ny}`;
      const prev = visited.get(key);
      if (prev === undefined || cur.dist + 1 < prev) {
        visited.set(key, cur.dist + 1);
        queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
      }
    }
  }

  // Hành lang: BẮT BUỘC đi đủ đúng số ô tung được -> chỉ giữ các ô có (steps - dist) % 2 === 0 và dist > 0!
  const tiles: Array<{ x: number; y: number }> = [];
  for (const [key, dist] of visited.entries()) {
    if (dist === 0) continue;
    if ((steps - dist) % 2 !== 0) continue;
    const [xs, ys] = key.split(',');
    tiles.push({ x: Number(xs), y: Number(ys) });
  }

  return { tiles, roomIds: Array.from(reachableRoomIds) };
}

function getCoOccupantsInRoom(d: AiLaThuPhamData, actorId: string): string[] {
  const myPos = d.positions[actorId];
  if (!myPos || !myPos.roomId) return [];
  return d.playerOrder.filter(
    (pid) => pid !== actorId && d.positions[pid]?.roomId === myPos.roomId
  );
}

function findNextActivePlayer(d: AiLaThuPhamData, afterId: string): string | null {
  if (d.playerOrder.length === 0) return null;
  const idx = d.playerOrder.indexOf(afterId);
  const start = idx === -1 ? 0 : idx;
  for (let step = 1; step <= d.playerOrder.length; step += 1) {
    const cand = d.playerOrder[(start + step) % d.playerOrder.length];
    if (!d.eliminatedAccusers.includes(cand)) return cand;
  }
  return null;
}

export function initAiLaThuPhamGame(
  room: RoomInternal,
  requestedMapId?: ClueMapId
): GenericGameInternalState {
  const mapId: ClueMapId =
    requestedMapId && CLUE_MAPS[requestedMapId] ? requestedMapId : 'quan-ca-phe';
  const map = CLUE_MAPS[mapId];

  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 3 ? connected : room.players).slice(0, 6);
  const playerOrder = seated.map((p) => p.id);
  const n = playerOrder.length;
  const deckSizePerGroup = n + 1; // Đúng chuẩn N + 1 thẻ mỗi nhóm!

  const allLocs: ClueCard[] = [
    ...map.rooms.map((r) => ({ id: r.id, category: 'location' as const, name: r.name, hint: r.hint })),
    ...(deckSizePerGroup > 6 ? [map.extraLocationFor6Players] : []),
  ];

  const pickedSuspects = shuffle(CLUE_SUSPECTS).slice(0, deckSizePerGroup);
  const pickedLocations = shuffle(allLocs).slice(0, deckSizePerGroup);
  const pickedItems = shuffle(CLUE_ITEMS).slice(0, deckSizePerGroup);

  // 1 lá mỗi loại vào Hồ sơ bí mật
  const solution = {
    suspectId: pickedSuspects[0].id,
    locationId: pickedLocations[0].id,
    itemId: pickedItems[0].id,
  };

  // Công khai danh sách N + 1 thẻ mỗi loại (đã xáo thứ tự để không lộ vị trí đáp án!)
  const activeSuspectIds = shuffle(pickedSuspects.map((c) => c.id));
  const activeLocationIds = shuffle(pickedLocations.map((c) => c.id));
  const activeItemIds = shuffle(pickedItems.map((c) => c.id));

  // Chia cho mỗi người chơi ĐÚNG 3 lá: 1 Nhân vật + 1 Phòng + 1 Hung khí!
  const remainingSuspects = shuffle(pickedSuspects.slice(1).map((c) => c.id));
  const remainingLocations = shuffle(pickedLocations.slice(1).map((c) => c.id));
  const remainingItems = shuffle(pickedItems.slice(1).map((c) => c.id));

  const hands: Record<string, string[]> = {};
  const privateReceipts: Record<string, Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>> = {};
  const pawnColors: Record<string, string> = {};
  const positions: Record<string, PawnPosition> = {};

  playerOrder.forEach((pid, idx) => {
    hands[pid] = [remainingSuspects[idx], remainingLocations[idx], remainingItems[idx]];
    privateReceipts[pid] = [];
    pawnColors[pid] = PAWN_COLORS[idx % PAWN_COLORS.length];
    const start = map.startTiles[idx % map.startTiles.length];
    positions[pid] = { x: start.x, y: start.y, roomId: null };
  });

  const activePlayerId = playerOrder[0];
  const note = `Vụ án ${map.name} (${n} người · ${deckSizePerGroup} thẻ mỗi loại). Mỗi người nhận 3 lá (Nhân vật, Phòng, Hung khí). Tới lượt ${nameOf(room, activePlayerId)} tung xúc xắc!`;

  const data: AiLaThuPhamData = {
    mapId,
    playerOrder,
    activePlayerId,
    turnNumber: 1,
    activeSuspectIds,
    activeLocationIds,
    activeItemIds,
    pawnColors,
    positions,
    dice: null,
    stepsRemaining: 0,
    enteredRoomThisTurn: false,
    solution,
    hands,
    publicCards: [],
    eliminatedAccusers: [],
    currentSuggestion: null,
    publicLogs: [{ id: 'log-init', text: note, turnNumber: 1 }],
    privateReceipts,
    winnerId: null,
    lastActionNote: note,
  };

  return {
    gameId: 'ai-la-thu-pham',
    phase: 'ROLL_DICE',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

export function handleAiLaThuPhamAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as AiLaThuPhamData;
  const map = CLUE_MAPS[d.mapId];

  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  // Chủ phòng đổi bản đồ (giữa ván bắt buộc xác nhận confirmReset để tránh lỡ tay chia lại bài)
  if (type === 'switch_map') {
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới đổi bản đồ được.' };
    }
    const targetMap = payload?.mapId as ClueMapId;
    if (!targetMap || !CLUE_MAPS[targetMap]) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bản đồ không hợp lệ.' };
    }
    if (targetMap === d.mapId) {
      return { ok: true, data: { room } };
    }
    const isFreshStart = game.phase === 'ROLL_DICE' && d.turnNumber <= 1 && d.dice === null;
    const isMidGame = game.phase !== 'GAME_OVER' && !isFreshStart;
    if (isMidGame && payload?.confirmReset !== true) {
      return {
        ok: false,
        code: 'INVALID_PHASE',
        message: 'Đổi bản đồ giữa ván sẽ bắt đầu ván mới. Hãy xác nhận trước khi đổi.',
      };
    }
    const fresh = initAiLaThuPhamGame(room, targetMap);
    game.phase = fresh.phase;
    game.paused = false;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  // 1. Tung 2 xúc xắc
  if (type === 'roll_dice') {
    if (game.phase !== 'ROLL_DICE') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới bước tung xúc xắc.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const d1 = crypto.randomInt(1, 7);
    const d2 = crypto.randomInt(1, 7);
    d.dice = [d1, d2];
    d.stepsRemaining = d1 + d2;
    d.enteredRoomThisTurn = false;
    game.phase = 'MOVING';
    const note = `${player.name} tung xúc xắc được ${d1} + ${d2} = ${d1 + d2} bước! Bắt buộc đi đúng số ô hoặc bước vào phòng sáng.`;
    d.lastActionNote = note;
    pushLog(d, note);
    return { ok: true, data: { room } };
  }

  // 1b. Đi lối bí mật góc chéo (kiểm tra giới hạn tối đa 2 người/phòng!)
  if (type === 'use_passage') {
    if (game.phase !== 'ROLL_DICE') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ dùng lối đi bí mật ngay đầu lượt.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const myPos = d.positions[player.id];
    const curRoom = myPos?.roomId ? map.rooms.find((r) => r.id === myPos.roomId) : null;
    if (!curRoom || !curRoom.secretPassageTo) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Phòng hiện tại không có lối đi bí mật.' };
    }
    const destRoom = map.rooms.find((r) => r.id === curRoom.secretPassageTo);
    if (!destRoom) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không tìm thấy phòng đích.' };
    }
    if (countOccupantsInRoom(d, destRoom.id, player.id) >= 2) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: `Phòng ${destRoom.name} đã đủ 2 người, phải đợi 1 người ra mới vào được!`,
      };
    }

    d.positions[player.id] = { x: destRoom.x1, y: destRoom.y1, roomId: destRoom.id };
    d.dice = null;
    d.stepsRemaining = 0;
    d.enteredRoomThisTurn = true;
    game.phase = 'TURN_ACTION';
    const co = getCoOccupantsInRoom(d, player.id);
    const note =
      co.length > 0
        ? `${player.name} đi lối bí mật sang ${destRoom.name} gặp ${nameOf(room, co[0])} — bạn vào sau nên có quyền hỏi nghi vấn!`
        : `${player.name} đi lối bí mật sang ${destRoom.name}.`;
    d.lastActionNote = note;
    pushLog(d, note);
    return { ok: true, data: { room } };
  }

  // 2. Di chuyển quân cờ (đúng số ô hành lang hoặc vào phòng < 2 người)
  if (type === 'move_to') {
    if (game.phase !== 'MOVING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hãy tung xúc xắc trước khi di chuyển.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const reach = computeReachable(map, d, player.id, d.stepsRemaining);

    if (typeof payload?.roomId === 'string') {
      const targetRoomId = payload.roomId;
      if (countOccupantsInRoom(d, targetRoomId, player.id) >= 2) {
        return {
          ok: false,
          code: 'INVALID_INPUT',
          message: 'Phòng này đã đủ 2 người rồi! Phải đợi 1 người ra mới vào được.',
        };
      }
      if (!reach.roomIds.includes(targetRoomId)) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Số bước xúc xắc chưa đủ để vào phòng này.' };
      }
      const destRoom = map.rooms.find((r) => r.id === targetRoomId)!;
      d.positions[player.id] = { x: destRoom.x1, y: destRoom.y1, roomId: destRoom.id };
      d.stepsRemaining = 0;
      d.enteredRoomThisTurn = true;
      game.phase = 'TURN_ACTION';
      const co = getCoOccupantsInRoom(d, player.id);
      const note =
        co.length > 0
          ? `${player.name} vừa vào ${destRoom.name} chung phòng với ${nameOf(room, co[0])} — người vào sau có quyền đặt nghi vấn!`
          : `${player.name} bước vào ${destRoom.name} (chờ bạn khác vào chung phòng).`;
      d.lastActionNote = note;
      pushLog(d, note);
      return { ok: true, data: { room } };
    }

    const tx = typeof payload?.x === 'number' ? payload.x : -1;
    const ty = typeof payload?.y === 'number' ? payload.y : -1;
    if (!reach.tiles.some((t) => t.x === tx && t.y === ty)) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Bắt buộc phải đi đúng số ô xúc xắc đã tung được!',
      };
    }
    d.positions[player.id] = { x: tx, y: ty, roomId: null };
    d.stepsRemaining = 0;
    d.enteredRoomThisTurn = false;
    game.phase = 'TURN_ACTION';
    d.lastActionNote = `${player.name} di chuyển đủ ${d.dice ? d.dice[0] + d.dice[1] : ''} bước ra hành lang.`;
    return { ok: true, data: { room } };
  }

  // 3. Đặt nghi vấn (CHỈ người vừa vào sau chung phòng với 1 người khác mới được hỏi!)
  // Được đoán tự do: Nhân vật A + Phòng gây án B + Hung khí C thuộc danh sách N + 1 thẻ của ván!
  if (type === 'suggest') {
    if (game.phase !== 'TURN_ACTION') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hãy di chuyển xong trước khi đặt nghi vấn.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const myPos = d.positions[player.id];
    if (!myPos?.roomId || !d.enteredRoomThisTurn) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Chỉ người vừa bước vào phòng gặp bạn khác (người vào sau) mới có quyền hỏi!',
      };
    }
    const coOccupants = getCoOccupantsInRoom(d, player.id);
    if (coOccupants.length === 0) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Phòng này chưa có bạn nào khác đứng chung để hỏi!',
      };
    }

    const targetPlayerId = coOccupants[0];
    const suspectId = typeof payload?.suspectId === 'string' ? payload.suspectId : '';
    const locationId = typeof payload?.locationId === 'string' ? payload.locationId : '';
    const itemId = typeof payload?.itemId === 'string' ? payload.itemId : '';

    if (
      !d.activeSuspectIds.includes(suspectId) ||
      !d.activeLocationIds.includes(locationId) ||
      !d.activeItemIds.includes(itemId)
    ) {
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Hãy chọn đủ 1 Nhân vật, 1 Phòng gây án và 1 Hung khí trong danh sách vụ án.',
      };
    }

    const asked = [suspectId, locationId, itemId];
    const targetHand = d.hands[targetPlayerId] ?? [];
    const matchedCards = targetHand.filter((cid) => asked.includes(cid));
    const matched = matchedCards.length > 0;

    d.currentSuggestion = {
      askerId: player.id,
      targetPlayerId,
      roomIdWhereAsked: myPos.roomId,
      suspectId,
      locationId,
      itemId,
      matched,
      refuterId: matched ? targetPlayerId : null,
      refutedCardId: null,
    };

    // Công khai cho cả bàn: CHỈ hiện câu nghi vấn (A, B, C) và kết quả ĐÚNG hay SAI — KHÔNG BAO GIỜ hiện trúng mấy lá!
    const sugLabel = `${player.name} hỏi ${nameOf(room, targetPlayerId)}: “${cardNameForMap(d.mapId, suspectId)} · tại ${cardNameForMap(d.mapId, locationId)} · bằng ${cardNameForMap(d.mapId, itemId)}”`;
    if (matched) {
      game.phase = 'REFUTING';
      const pubText = `${sugLabel} → Kết quả: ĐÚNG (có lá khớp)! Đang chờ ${nameOf(room, targetPlayerId)} đưa kín 1 lá.`;
      pushLog(d, pubText);
      d.lastActionNote = pubText;
    } else {
      game.phase = 'TURN_END';
      const pubText = `${sugLabel} → Kết quả: SAI (không có lá nào khớp)!`;
      pushLog(d, pubText);
      d.lastActionNote = pubText;
    }
    return { ok: true, data: { room } };
  }

  // 4. Người bị hỏi chọn 1 lá bất kỳ trong các lá trùng (1, 2 hoặc 3 lá) để đưa kín cho người hỏi
  if (type === 'refute') {
    if (game.phase !== 'REFUTING' || !d.currentSuggestion) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không có nghi vấn nào cần trả lời.' };
    }
    if (player.id !== d.currentSuggestion.refuterId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đưa bằng chứng.' };
    }
    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const asked = [
      d.currentSuggestion.suspectId,
      d.currentSuggestion.locationId,
      d.currentSuggestion.itemId,
    ];
    if (!hand.includes(cardId) || !asked.includes(cardId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 lá trên tay khớp với câu nghi vấn.' };
    }

    d.currentSuggestion.refutedCardId = cardId;
    const askerId = d.currentSuggestion.askerId;
    if (!d.privateReceipts[askerId]) d.privateReceipts[askerId] = [];
    d.privateReceipts[askerId].push({
      fromPlayerId: player.id,
      cardId,
      turnNumber: d.turnNumber,
    });

    game.phase = 'TURN_END';
    const note = `${player.name} đã đưa kín 1 lá khớp cho ${nameOf(room, askerId)} xem.`;
    pushLog(d, note);
    d.lastActionNote = note;
    return { ok: true, data: { room } };
  }

  // 5. Kết thúc lượt (chỉ người giữ lượt hoặc Chủ phòng mới được xác nhận xong lượt)
  if (type === 'end_turn') {
    if (game.phase !== 'TURN_ACTION' && game.phase !== 'TURN_END') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hãy di chuyển xong trước khi kết thúc lượt.' };
    }
    if (player.id !== d.activePlayerId && player.id !== room.hostId) {
      return {
        ok: false,
        code: 'NOT_YOUR_TURN',
        message: 'Chỉ người giữ lượt hoặc chủ phòng mới xác nhận xong lượt được.',
      };
    }
    const nextId = findNextActivePlayer(d, d.activePlayerId);
    if (!nextId) {
      game.phase = 'GAME_OVER';
      d.lastActionNote = 'Không còn ai có quyền điều tra. Hồ sơ bí mật được mở!';
      return { ok: true, data: { room } };
    }
    d.activePlayerId = nextId;
    d.turnNumber += 1;
    d.dice = null;
    d.stepsRemaining = 0;
    d.enteredRoomThisTurn = false;
    d.currentSuggestion = null;
    game.phase = 'ROLL_DICE';
    d.lastActionNote = `Tới lượt ${nameOf(room, nextId)} tung xúc xắc!`;
    return { ok: true, data: { room } };
  }

  // 6. Chốt kết luận vụ án (accuse)
  if (type === 'accuse') {
    if (game.phase !== 'ROLL_DICE' && game.phase !== 'TURN_ACTION' && game.phase !== 'TURN_END') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa thể chốt vụ án lúc này.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người đang giữ lượt mới được chốt vụ án.' };
    }
    const suspectId = typeof payload?.suspectId === 'string' ? payload.suspectId : '';
    const locationId = typeof payload?.locationId === 'string' ? payload.locationId : '';
    const itemId = typeof payload?.itemId === 'string' ? payload.itemId : '';
    if (
      !d.activeSuspectIds.includes(suspectId) ||
      !d.activeLocationIds.includes(locationId) ||
      !d.activeItemIds.includes(itemId)
    ) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn đủ Nhân vật, Phòng gây án và Hung khí trong danh sách.' };
    }

    const isCorrect =
      suspectId === d.solution.suspectId &&
      locationId === d.solution.locationId &&
      itemId === d.solution.itemId;

    if (isCorrect) {
      d.winnerId = player.id;
      game.phase = 'GAME_OVER';
      const winNote = `${player.name} phá án chính xác! Hồ sơ: ${cardNameForMap(d.mapId, d.solution.suspectId)} · tại ${cardNameForMap(d.mapId, d.solution.locationId)} · hung khí ${cardNameForMap(d.mapId, d.solution.itemId)}.`;
      pushLog(d, winNote);
      d.lastActionNote = winNote;
      return { ok: true, data: { room } };
    }

    if (!d.eliminatedAccusers.includes(player.id)) {
      d.eliminatedAccusers.push(player.id);
    }
    const failNote = `${player.name} chốt nhầm mất rồi! Mất quyền phá án nhưng vẫn ở lại bàn để trả lời khi bị hỏi.`;
    pushLog(d, failNote);

    const nextId = findNextActivePlayer(d, player.id);
    if (!nextId) {
      game.phase = 'GAME_OVER';
      d.winnerId = null;
      d.lastActionNote = `Cả hội đều đoán trượt! Hồ sơ: ${cardNameForMap(d.mapId, d.solution.suspectId)} · tại ${cardNameForMap(d.mapId, d.solution.locationId)} · hung khí ${cardNameForMap(d.mapId, d.solution.itemId)}.`;
      return { ok: true, data: { room } };
    }

    d.activePlayerId = nextId;
    d.turnNumber += 1;
    d.dice = null;
    d.stepsRemaining = 0;
    d.enteredRoomThisTurn = false;
    d.currentSuggestion = null;
    game.phase = 'ROLL_DICE';
    d.lastActionNote = `${failNote} Tới lượt ${nameOf(room, nextId)} tung xúc xắc.`;
    return { ok: true, data: { room } };
  }

  // 7. Mở ván mới
  if (type === 'new_round') {
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    if (player.id !== room.hostId) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới mở ván mới được.' };
    }
    const connected = room.players.filter((p) => p.connected);
    if (connected.length < 3) {
      return { ok: false, code: 'NOT_ENOUGH_PLAYERS', message: 'Cần ít nhất 3 người trong phòng để chơi tiếp.' };
    }
    const nextMap = (payload?.mapId as ClueMapId) || d.mapId;
    const fresh = initAiLaThuPhamGame(room, nextMap);
    game.phase = fresh.phase;
    game.paused = false;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Thao tác không hợp lệ.' };
}

export function handleAiLaThuPhamPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'ai-la-thu-pham') return false;
  const d = game.data as unknown as AiLaThuPhamData;

  if (game.phase === 'GAME_OVER') return false;
  if (!d.playerOrder.includes(leftPlayerId)) return false;

  const leftHand = d.hands[leftPlayerId] ?? [];
  for (const cid of leftHand) {
    if (!d.publicCards.includes(cid)) d.publicCards.push(cid);
  }
  delete d.hands[leftPlayerId];
  delete d.positions[leftPlayerId];

  const wasActive = d.activePlayerId === leftPlayerId;
  const wasRefuter = game.phase === 'REFUTING' && d.currentSuggestion?.refuterId === leftPlayerId;
  const oldIdx = d.playerOrder.indexOf(leftPlayerId);

  d.playerOrder = d.playerOrder.filter((id) => id !== leftPlayerId);
  d.eliminatedAccusers = d.eliminatedAccusers.filter((id) => id !== leftPlayerId);

  const activeCount = d.playerOrder.filter((id) => !d.eliminatedAccusers.includes(id)).length;
  if (d.playerOrder.length < 2 || activeCount === 0) {
    game.phase = 'GAME_OVER';
    d.lastActionNote = 'Không đủ người tiếp tục điều tra. Mở hồ sơ bí mật!';
    return false;
  }

  if (wasRefuter && d.currentSuggestion) {
    d.currentSuggestion.refuterId = null;
    game.phase = 'TURN_END';
    const note = 'Người bị hỏi vừa rời phòng nên 3 lá của họ được lật công khai lên bàn.';
    pushLog(d, note);
    d.lastActionNote = note;
  }

  if (wasActive) {
    const nextIdx = oldIdx % d.playerOrder.length;
    let nextId = d.playerOrder[nextIdx];
    if (d.eliminatedAccusers.includes(nextId)) {
      nextId = findNextActivePlayer(d, nextId) ?? d.playerOrder[0];
    }
    d.activePlayerId = nextId;
    d.dice = null;
    d.stepsRemaining = 0;
    d.enteredRoomThisTurn = false;
    d.currentSuggestion = null;
    game.phase = 'ROLL_DICE';
    d.lastActionNote = `Người giữ lượt vừa rời phòng, bài đã lật lên bàn. Tới lượt ${nameOf(room, nextId)} tung xúc xắc.`;
  }

  return false;
}

export function skipAiLaThuPhamStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'ai-la-thu-pham' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as AiLaThuPhamData;

  if (game.phase === 'REFUTING' && d.currentSuggestion?.refuterId) {
    const refId = d.currentSuggestion.refuterId;
    const hand = d.hands[refId] ?? [];
    const asked = [
      d.currentSuggestion.suspectId,
      d.currentSuggestion.locationId,
      d.currentSuggestion.itemId,
    ];
    const match = hand.find((cid) => asked.includes(cid));
    if (match) {
      d.currentSuggestion.refutedCardId = match;
      const askerId = d.currentSuggestion.askerId;
      if (!d.privateReceipts[askerId]) d.privateReceipts[askerId] = [];
      d.privateReceipts[askerId].push({
        fromPlayerId: refId,
        cardId: match,
        turnNumber: d.turnNumber,
      });
    }
    game.phase = 'TURN_END';
    d.lastActionNote = `Chủ phòng đã hỗ trợ qua bước trả lời của ${nameOf(room, refId)}.`;
    return;
  }

  const nextId = findNextActivePlayer(d, d.activePlayerId);
  if (!nextId) return;
  d.activePlayerId = nextId;
  d.turnNumber += 1;
  d.dice = null;
  d.stepsRemaining = 0;
  d.enteredRoomThisTurn = false;
  d.currentSuggestion = null;
  game.phase = 'ROLL_DICE';
  d.lastActionNote = `Chủ phòng đã chuyển lượt sang ${nameOf(room, nextId)}.`;
}

export function buildAiLaThuPhamView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as AiLaThuPhamData;
  const map = CLUE_MAPS[d.mapId];

  const handCounts: Record<string, number> = {};
  for (const pid of d.playerOrder) {
    handCounts[pid] = (d.hands[pid] ?? []).length;
  }

  // Công khai nghi vấn: CHỈ hiện câu nghi vấn (A, B, C) và kết quả ĐÚNG/SAI — TUYỆT ĐỐI KHÔNG gửi số lá khớp hay lá nào!
  const publicSuggestion = d.currentSuggestion
    ? {
        askerId: d.currentSuggestion.askerId,
        targetPlayerId: d.currentSuggestion.targetPlayerId,
        roomIdWhereAsked: d.currentSuggestion.roomIdWhereAsked,
        suspectId: d.currentSuggestion.suspectId,
        locationId: d.currentSuggestion.locationId,
        itemId: d.currentSuggestion.itemId,
        matched: d.currentSuggestion.matched,
        refuterId: d.currentSuggestion.refuterId,
        hasRefuted: d.currentSuggestion.refutedCardId !== null,
      }
    : null;

  const reachable =
    game.phase === 'MOVING'
      ? computeReachable(map, d, d.activePlayerId, d.stepsRemaining)
      : { tiles: [], roomIds: [] };

  const allCards = getAllMapCards(d.mapId);
  const toCardList = (ids: string[]) =>
    ids.map((id) => allCards.find((c) => c.id === id)).filter((c): c is ClueCard => Boolean(c));

  const publicView: Record<string, unknown> = {
    gameId: 'ai-la-thu-pham',
    phase: game.phase,
    paused: game.paused,
    mapId: d.mapId,
    mapConfig: map,
    availableMaps: Object.values(CLUE_MAPS).map((m) => ({
      id: m.id,
      name: m.name,
      mysteryTitle: m.mysteryTitle,
    })),
    // Danh sách N + 1 thẻ mỗi loại đang tham gia ván này để mọi người theo dõi & loại trừ
    activeSuspects: toCardList(d.activeSuspectIds),
    activeLocations: toCardList(d.activeLocationIds),
    activeItems: toCardList(d.activeItemIds),
    playerOrder: d.playerOrder,
    activePlayerId: d.activePlayerId,
    turnNumber: d.turnNumber,
    pawnColors: d.pawnColors,
    positions: d.positions,
    dice: d.dice,
    stepsRemaining: d.stepsRemaining,
    reachableTiles: reachable.tiles,
    reachableRoomIds: reachable.roomIds,
    handCounts,
    publicCards: d.publicCards,
    eliminatedAccusers: d.eliminatedAccusers,
    currentSuggestion: publicSuggestion,
    publicLogs: d.publicLogs,
    winnerId: d.winnerId,
    lastActionNote: d.lastActionNote,
    solution: game.phase === 'GAME_OVER' ? d.solution : null,
  };

  const myHand = d.hands[viewerId] ?? [];
  const isSeated = d.playerOrder.includes(viewerId);
  const coOccupants = isSeated ? getCoOccupantsInRoom(d, viewerId) : [];

  const myPos = d.positions[viewerId];
  const curRoom = myPos?.roomId ? map.rooms.find((r) => r.id === myPos.roomId) : null;
  const secretPassageRoomId =
    game.phase === 'ROLL_DICE' &&
    viewerId === d.activePlayerId &&
    curRoom?.secretPassageTo &&
    countOccupantsInRoom(d, curRoom.secretPassageTo, viewerId) < 2
      ? curRoom.secretPassageTo
      : null;

  let latestPrivateClue: { fromPlayerId: string; cardId: string } | null = null;
  if (
    d.currentSuggestion &&
    d.currentSuggestion.refutedCardId &&
    (viewerId === d.currentSuggestion.askerId || viewerId === d.currentSuggestion.refuterId)
  ) {
    latestPrivateClue = {
      fromPlayerId: d.currentSuggestion.refuterId!,
      cardId: d.currentSuggestion.refutedCardId,
    };
  }

  // CHỈ người bị hỏi (refuterId) mới biết mình trùng 1, 2 hay 3 lá để chọn đưa kín 1 lá!
  let matchingCardsToRefute: string[] = [];
  if (
    game.phase === 'REFUTING' &&
    d.currentSuggestion &&
    d.currentSuggestion.refuterId === viewerId
  ) {
    const asked = [
      d.currentSuggestion.suspectId,
      d.currentSuggestion.locationId,
      d.currentSuggestion.itemId,
    ];
    matchingCardsToRefute = myHand.filter((cid) => asked.includes(cid));
  }

  const canAskNow =
    game.phase === 'TURN_ACTION' &&
    viewerId === d.activePlayerId &&
    d.enteredRoomThisTurn &&
    Boolean(myPos?.roomId) &&
    coOccupants.length > 0;

  const privateView: Record<string, unknown> = {
    isSeated,
    waitingNextRound: !isSeated,
    myHand,
    coOccupants,
    currentRoomId: myPos?.roomId ?? null,
    secretPassageRoomId,
    canAskNow,
    latestPrivateClue,
    myReceipts: d.privateReceipts[viewerId] ?? [],
    matchingCardsToRefute,
    canAccuse: isSeated && !d.eliminatedAccusers.includes(viewerId),
  };

  void room;
  return { public: publicView, private: privateView };
}
