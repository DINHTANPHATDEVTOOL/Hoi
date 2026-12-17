import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type ClueCategory = 'suspect' | 'location' | 'item';

export interface ClueCard {
  id: string;
  category: ClueCategory;
  name: string;
  hint: string;
}

export const CLUE_CARDS: ClueCard[] = [
  // 6 Nghi phạm
  { id: 'sus-meo', category: 'suspect', name: 'Bạn Mèo', hint: 'Hay ngủ gật cạnh quầy bánh' },
  { id: 'sus-cho', category: 'suspect', name: 'Bạn Chó', hint: 'Đeo khăn đỏ, chạy khắp quán' },
  { id: 'sus-ech', category: 'suspect', name: 'Bạn Ếch', hint: 'Ôm ly trà sữa suốt cả buổi' },
  { id: 'sus-cao', category: 'suspect', name: 'Bạn Cáo', hint: 'Ánh mắt lúc nào cũng tò mò' },
  { id: 'sus-vit', category: 'suspect', name: 'Bạn Vịt', hint: 'Mặt tỉnh bơ không biến sắc' },
  { id: 'sus-gau', category: 'suspect', name: 'Bạn Gấu', hint: 'Ngơ ngác nhưng ăn siêu nhanh' },

  // 6 Địa điểm trong quán
  { id: 'loc-ban-cong', category: 'location', name: 'Ngoài ban công', hint: 'Gió mát, ít ai để ý' },
  { id: 'loc-quay-pha', category: 'location', name: 'Quầy pha chế', hint: 'Ngay sát tủ bánh kem' },
  { id: 'loc-goc-sach', category: 'location', name: 'Góc kệ sách', hint: 'Kín đáo sau giá gỗ' },
  { id: 'loc-ban-cua-so', category: 'location', name: 'Bàn cạnh cửa sổ', hint: 'Nắng chiếu rõ từng vụn bánh' },
  { id: 'loc-san-vuon', category: 'location', name: 'Sân vườn sau', hint: 'Có tiếng chim và chậu cây' },
  { id: 'loc-gac-xep', category: 'location', name: 'Gác xép gỗ', hint: 'Lên xuống hơi cót két' },

  // 6 Vật chứng
  { id: 'itm-muong-vang', category: 'item', name: 'Chiếc muỗng vàng', hint: 'Còn vương chút kem bơ' },
  { id: 'itm-khan-giay', category: 'item', name: 'Khăn giấy dính kem', hint: 'Vo tròn vội vàng' },
  { id: 'itm-nia-go', category: 'item', name: 'Chiếc nĩa gỗ', hint: 'Gãy mất một răng nhỏ' },
  { id: 'itm-nap-hop', category: 'item', name: 'Nắp hộp bánh rỗng', hint: 'Mở hé một bên góc' },
  { id: 'itm-vien-dau', category: 'item', name: 'Miếng dâu tây sót', hint: 'Rơi ngay cạnh chân ghế' },
  { id: 'itm-hoa-don', category: 'item', name: 'Tờ hóa đơn nhàu', hint: 'Ghi đúng 1 phần bánh cuối' },
];

export const CLUE_CARD_MAP = new Map<string, ClueCard>(CLUE_CARDS.map((c) => [c.id, c]));

export interface ClueSuggestion {
  askerId: string;
  suspectId: string;
  locationId: string;
  itemId: string;
  passedPlayerIds: string[];
  refuterId: string | null;
  refutedCardId: string | null; // Bí mật: chỉ gửi cho askerId & refuterId
}

export interface ClueLogEntry {
  id: string;
  text: string;
  turnNumber: number;
}

export interface AiLaThuPhamData {
  playerOrder: string[];
  activePlayerId: string;
  turnNumber: number;
  // Hồ sơ bí mật (tuyệt đối không gửi xuống client cho tới khi GAME_OVER)
  solution: {
    suspectId: string;
    locationId: string;
    itemId: string;
  };
  // Tay bài bí mật từng người chơi
  hands: Record<string, string[]>;
  // Lá bằng chứng chung (lá dư khi chia đều + lá của người rời phòng)
  publicCards: string[];
  // Người chơi đã kết luận sai (mất quyền đi lượt/kết luận, nhưng vẫn bác bỏ)
  eliminatedAccusers: string[];
  // Nghi vấn hiện tại trong lượt
  currentSuggestion: ClueSuggestion | null;
  // Lịch sử công khai (không lộ lá bác bỏ)
  publicLogs: ClueLogEntry[];
  // Lịch sử bằng chứng riêng đã nhận của từng người (chỉ gửi cho chính người đó)
  privateReceipts: Record<string, Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>>;
  winnerId: string | null;
  lastActionNote: string;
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

function cardName(cardId: string): string {
  return CLUE_CARD_MAP.get(cardId)?.name ?? cardId;
}

function findNextActivePlayer(d: AiLaThuPhamData, afterId: string): string | null {
  if (d.playerOrder.length === 0) return null;
  const idx = d.playerOrder.indexOf(afterId);
  const start = idx === -1 ? 0 : idx;
  for (let step = 1; step <= d.playerOrder.length; step += 1) {
    const candidate = d.playerOrder[(start + step) % d.playerOrder.length];
    if (!d.eliminatedAccusers.includes(candidate)) {
      return candidate;
    }
  }
  return null;
}

function pushLog(d: AiLaThuPhamData, text: string): void {
  d.publicLogs.unshift({
    id: `log-${d.turnNumber}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text,
    turnNumber: d.turnNumber,
  });
  if (d.publicLogs.length > 24) {
    d.publicLogs.length = 24;
  }
}

export function initAiLaThuPhamGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const seated = (connected.length >= 3 ? connected : room.players).slice(0, 6);
  const playerOrder = seated.map((p) => p.id);

  const suspects = shuffle(CLUE_CARDS.filter((c) => c.category === 'suspect'));
  const locations = shuffle(CLUE_CARDS.filter((c) => c.category === 'location'));
  const items = shuffle(CLUE_CARDS.filter((c) => c.category === 'item'));

  const solution = {
    suspectId: suspects[0].id,
    locationId: locations[0].id,
    itemId: items[0].id,
  };

  const remaining = shuffle([
    ...suspects.slice(1).map((c) => c.id),
    ...locations.slice(1).map((c) => c.id),
    ...items.slice(1).map((c) => c.id),
  ]);

  const hands: Record<string, string[]> = {};
  const privateReceipts: Record<string, Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>> = {};
  for (const pid of playerOrder) {
    hands[pid] = [];
    privateReceipts[pid] = [];
  }

  const perPlayer = Math.floor(remaining.length / playerOrder.length);
  let cursor = 0;
  for (let r = 0; r < perPlayer; r += 1) {
    for (const pid of playerOrder) {
      hands[pid].push(remaining[cursor]);
      cursor += 1;
    }
  }
  const publicCards = remaining.slice(cursor);

  const activePlayerId = playerOrder[0];
  const note = `Vụ án mở màn! Ai đã ăn mất miếng bánh cuối? Tới lượt ${nameOf(room, activePlayerId)} đặt nghi vấn.`;

  const data: AiLaThuPhamData = {
    playerOrder,
    activePlayerId,
    turnNumber: 1,
    solution,
    hands,
    publicCards,
    eliminatedAccusers: [],
    currentSuggestion: null,
    publicLogs: [{ id: 'log-init', text: note, turnNumber: 1 }],
    privateReceipts,
    winnerId: null,
    lastActionNote: note,
  };

  return {
    gameId: 'ai-la-thu-pham',
    phase: 'TURN_CHOICE',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function validateTriple(
  suspectId: unknown,
  locationId: unknown,
  itemId: unknown
): { ok: true; suspectId: string; locationId: string; itemId: string } | { ok: false; message: string } {
  if (typeof suspectId !== 'string' || typeof locationId !== 'string' || typeof itemId !== 'string') {
    return { ok: false, message: 'Hãy chọn đủ Nghi phạm, Địa điểm và Vật chứng.' };
  }
  const s = CLUE_CARD_MAP.get(suspectId);
  const l = CLUE_CARD_MAP.get(locationId);
  const i = CLUE_CARD_MAP.get(itemId);
  if (!s || s.category !== 'suspect' || !l || l.category !== 'location' || !i || i.category !== 'item') {
    return { ok: false, message: 'Bộ bằng chứng không hợp lệ.' };
  }
  return { ok: true, suspectId, locationId, itemId };
}

export function handleAiLaThuPhamAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as AiLaThuPhamData;

  if (game.paused) {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  // Đặt nghi vấn (suggest)
  if (type === 'suggest') {
    if (game.phase !== 'TURN_CHOICE') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới bước đặt nghi vấn.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn đâu.' };
    }
    const check = validateTriple(payload?.suspectId, payload?.locationId, payload?.itemId);
    if (!check.ok) {
      return { ok: false, code: 'INVALID_INPUT', message: check.message };
    }

    const asked = [check.suspectId, check.locationId, check.itemId];
    const startIdx = d.playerOrder.indexOf(player.id);
    const passedPlayerIds: string[] = [];
    let refuterId: string | null = null;

    for (let step = 1; step < d.playerOrder.length; step += 1) {
      const candidateId = d.playerOrder[(startIdx + step) % d.playerOrder.length];
      const hand = d.hands[candidateId] ?? [];
      if (hand.some((cid) => asked.includes(cid))) {
        refuterId = candidateId;
        break;
      }
      passedPlayerIds.push(candidateId);
    }

    d.currentSuggestion = {
      askerId: player.id,
      suspectId: check.suspectId,
      locationId: check.locationId,
      itemId: check.itemId,
      passedPlayerIds,
      refuterId,
      refutedCardId: null,
    };

    const sugText = `${player.name} nghi vấn: ${cardName(check.suspectId)} · ${cardName(check.locationId)} · ${cardName(check.itemId)}.`;
    pushLog(d, sugText);

    if (refuterId) {
      game.phase = 'REFUTING';
      d.lastActionNote = `${sugText} Đang chờ ${nameOf(room, refuterId)} đưa bằng chứng kín.`;
    } else {
      game.phase = 'TURN_END';
      const noRefuteNote = 'Không ai trên bàn có lá nào để bác bỏ nghi vấn này!';
      pushLog(d, noRefuteNote);
      d.lastActionNote = `${sugText} ${noRefuteNote}`;
    }
    return { ok: true, data: { room } };
  }

  // Bác bỏ kín (refute)
  if (type === 'refute') {
    if (game.phase !== 'REFUTING' || !d.currentSuggestion) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không có nghi vấn nào cần bác bỏ.' };
    }
    if (player.id !== d.currentSuggestion.refuterId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chưa tới lượt bạn bác bỏ.' };
    }
    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const asked = [
      d.currentSuggestion.suspectId,
      d.currentSuggestion.locationId,
      d.currentSuggestion.itemId,
    ];
    if (!hand.includes(cardId) || !asked.includes(cardId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 lá trên tay khớp với nghi vấn.' };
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
    const note = `${player.name} đã đưa kín 1 bằng chứng cho ${nameOf(room, askerId)}.`;
    pushLog(d, note);
    d.lastActionNote = note;
    return { ok: true, data: { room } };
  }

  // Kết thúc lượt (end_turn)
  if (type === 'end_turn') {
    if (game.phase !== 'TURN_END') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa thể kết thúc lượt lúc này.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người giữ lượt mới kết thúc lượt được.' };
    }
    const nextId = findNextActivePlayer(d, player.id);
    if (!nextId) {
      game.phase = 'GAME_OVER';
      d.lastActionNote = 'Không còn ai có quyền điều tra. Hồ sơ bí mật được mở!';
      return { ok: true, data: { room } };
    }
    d.activePlayerId = nextId;
    d.turnNumber += 1;
    d.currentSuggestion = null;
    game.phase = 'TURN_CHOICE';
    d.lastActionNote = `Tới lượt ${nameOf(room, nextId)} đặt nghi vấn hoặc chốt thủ phạm.`;
    return { ok: true, data: { room } };
  }

  // Chốt thủ phạm cuối cùng (accuse)
  if (type === 'accuse') {
    if (game.phase !== 'TURN_CHOICE' && game.phase !== 'TURN_END') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa thể chốt thủ phạm lúc này.' };
    }
    if (player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người đang giữ lượt mới được chốt thủ phạm.' };
    }
    const check = validateTriple(payload?.suspectId, payload?.locationId, payload?.itemId);
    if (!check.ok) {
      return { ok: false, code: 'INVALID_INPUT', message: check.message };
    }

    const isCorrect =
      check.suspectId === d.solution.suspectId &&
      check.locationId === d.solution.locationId &&
      check.itemId === d.solution.itemId;

    if (isCorrect) {
      d.winnerId = player.id;
      game.phase = 'GAME_OVER';
      const winNote = `${player.name} đã phá án chính xác! Thủ phạm là ${cardName(d.solution.suspectId)} tại ${cardName(d.solution.locationId)} với ${cardName(d.solution.itemId)}.`;
      pushLog(d, winNote);
      d.lastActionNote = winNote;
      return { ok: true, data: { room } };
    }

    // Kết luận sai -> mất quyền kết luận nhưng vẫn ở lại bàn để bác bỏ
    if (!d.eliminatedAccusers.includes(player.id)) {
      d.eliminatedAccusers.push(player.id);
    }
    const failNote = `${player.name} chốt nhầm mất rồi! Mất quyền phá án nhưng vẫn giữ bài để bác bỏ giúp hội.`;
    pushLog(d, failNote);

    const nextId = findNextActivePlayer(d, player.id);
    if (!nextId) {
      game.phase = 'GAME_OVER';
      d.winnerId = null;
      d.lastActionNote = `Cả hội đều đoán trượt! Thủ phạm là ${cardName(d.solution.suspectId)} tại ${cardName(d.solution.locationId)} với ${cardName(d.solution.itemId)}.`;
      return { ok: true, data: { room } };
    }

    d.activePlayerId = nextId;
    d.turnNumber += 1;
    d.currentSuggestion = null;
    game.phase = 'TURN_CHOICE';
    d.lastActionNote = `${failNote} Tới lượt ${nameOf(room, nextId)}.`;
    return { ok: true, data: { room } };
  }

  // Chơi ván mới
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
    const fresh = initAiLaThuPhamGame(room);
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

  // Công khai bài của người rời phòng để cả bàn không bị mất manh mối
  const leftHand = d.hands[leftPlayerId] ?? [];
  for (const cid of leftHand) {
    if (!d.publicCards.includes(cid)) {
      d.publicCards.push(cid);
    }
  }
  delete d.hands[leftPlayerId];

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
    const note = 'Người bác bỏ vừa rời phòng nên bài của họ được lật công khai lên bàn.';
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
    d.currentSuggestion = null;
    game.phase = 'TURN_CHOICE';
    d.lastActionNote = `Người giữ lượt vừa rời phòng, bài của họ đã lật lên bàn. Tới lượt ${nameOf(room, nextId)}.`;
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
    d.lastActionNote = `Chủ phòng đã hỗ trợ qua bước bác bỏ của ${nameOf(room, refId)}.`;
    return;
  }

  const nextId = findNextActivePlayer(d, d.activePlayerId);
  if (!nextId) return;
  d.activePlayerId = nextId;
  d.turnNumber += 1;
  d.currentSuggestion = null;
  game.phase = 'TURN_CHOICE';
  d.lastActionNote = `Chủ phòng đã chuyển lượt sang ${nameOf(room, nextId)}.`;
}

export function buildAiLaThuPhamView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as AiLaThuPhamData;

  const handCounts: Record<string, number> = {};
  for (const pid of d.playerOrder) {
    handCounts[pid] = (d.hands[pid] ?? []).length;
  }

  // Công khai nghi vấn nhưng KHÔNG lộ refutedCardId
  const publicSuggestion = d.currentSuggestion
    ? {
        askerId: d.currentSuggestion.askerId,
        suspectId: d.currentSuggestion.suspectId,
        locationId: d.currentSuggestion.locationId,
        itemId: d.currentSuggestion.itemId,
        passedPlayerIds: d.currentSuggestion.passedPlayerIds,
        refuterId: d.currentSuggestion.refuterId,
        hasRefuted: d.currentSuggestion.refutedCardId !== null,
      }
    : null;

  const publicView: Record<string, unknown> = {
    gameId: 'ai-la-thu-pham',
    phase: game.phase,
    paused: game.paused,
    playerOrder: d.playerOrder,
    activePlayerId: d.activePlayerId,
    turnNumber: d.turnNumber,
    handCounts,
    publicCards: d.publicCards,
    eliminatedAccusers: d.eliminatedAccusers,
    currentSuggestion: publicSuggestion,
    publicLogs: d.publicLogs,
    winnerId: d.winnerId,
    lastActionNote: d.lastActionNote,
    // Chỉ công khai Hồ sơ bí mật khi đã GAME_OVER
    solution: game.phase === 'GAME_OVER' ? d.solution : null,
  };

  const myHand = d.hands[viewerId] ?? [];
  const isSeated = d.playerOrder.includes(viewerId);

  // Bằng chứng kín chỉ gửi cho đúng người hỏi (askerId) và người bác bỏ (refuterId)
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

  const privateView: Record<string, unknown> = {
    isSeated,
    waitingNextRound: !isSeated,
    myHand,
    latestPrivateClue,
    myReceipts: d.privateReceipts[viewerId] ?? [],
    matchingCardsToRefute,
    canAccuse: isSeated && !d.eliminatedAccusers.includes(viewerId),
  };

  // Tham chiếu room để tránh unused warning
  void room;

  return { public: publicView, private: privateView };
}
