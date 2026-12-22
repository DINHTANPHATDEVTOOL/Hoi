import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export const NOI_LIEN_COI_PROMPTS: Array<{ id: string; text: string; topic: string }> = [
  // --- Đi chơi & Du lịch (18 câu) ---
  { id: 'nl-01', text: 'Kể 3 thứ luôn có trong túi của một đứa đi du lịch!', topic: 'Du lịch' },
  { id: 'nl-02', text: 'Kể 3 lý do hay dùng nhất để bùng một kèo đi chơi!', topic: 'Du lịch' },
  { id: 'nl-03', text: 'Kể 3 món đồ dễ bị bỏ quên ở homestay nhất!', topic: 'Du lịch' },
  { id: 'nl-04', text: 'Kể 3 địa điểm du lịch nổi tiếng ở Việt Nam!', topic: 'Du lịch' },
  { id: 'nl-05', text: 'Kể 3 thứ nhất định phải mang khi đi biển!', topic: 'Du lịch' },
  { id: 'nl-06', text: 'Kể 3 việc cả nhóm hay làm vào buổi tối ở Đà Lạt!', topic: 'Du lịch' },
  { id: 'nl-07', text: 'Kể 3 kiểu người luôn xuất hiện trong mọi chuyến đi nhóm!', topic: 'Du lịch' },
  { id: 'nl-08', text: 'Kể 3 món quà đặc sản hay mua về làm quà!', topic: 'Du lịch' },
  { id: 'nl-09', text: 'Kể 3 điều làm bạn khó chịu khi đi máy bay hoặc xe khách!', topic: 'Du lịch' },
  { id: 'nl-10', text: 'Kể 3 thứ bạn làm đầu tiên khi nhận phòng khách sạn!', topic: 'Du lịch' },
  { id: 'nl-11', text: 'Kể 3 hoạt động hay có khi đi cắm trại qua đêm!', topic: 'Du lịch' },
  { id: 'nl-12', text: 'Kể 3 câu nói quen thuộc của đứa luôn đi trễ!', topic: 'Du lịch' },
  { id: 'nl-13', text: 'Kể 3 thứ sẽ làm hỏng ngay một chuyến dã ngoại!', topic: 'Du lịch' },
  { id: 'nl-14', text: 'Kể 3 phương tiện di chuyển bạn từng đi du lịch!', topic: 'Du lịch' },
  { id: 'nl-15', text: 'Kể 3 việc bạn làm khi bị lạc đường!', topic: 'Du lịch' },
  { id: 'nl-16', text: 'Kể 3 chỗ chụp hình sống ảo kinh điển!', topic: 'Du lịch' },
  { id: 'nl-17', text: 'Kể 3 món đồ không thể thiếu trong balo đi phượt!', topic: 'Du lịch' },
  { id: 'nl-18', text: 'Kể 3 câu hỏi cả hội hay hỏi nhau trước ngày khởi hành!', topic: 'Du lịch' },

  // --- Ẩm thực & Quán cà phê (18 câu) ---
  { id: 'nl-19', text: 'Kể 3 món nước quen thuộc ở quán cà phê Việt Nam!', topic: 'Ẩm thực' },
  { id: 'nl-20', text: 'Kể 3 loại topping phổ biến trong ly trà sữa!', topic: 'Ẩm thực' },
  { id: 'nl-21', text: 'Kể 3 món ăn vặt cổng trường huyền thoại!', topic: 'Ẩm thực' },
  { id: 'nl-22', text: 'Kể 3 món ăn sáng quốc dân của người Việt!', topic: 'Ẩm thực' },
  { id: 'nl-23', text: 'Kể 3 món nước có bún hoặc phở!', topic: 'Ẩm thực' },
  { id: 'nl-24', text: 'Kể 3 thứ thường có trên bàn quán nhậu vỉa hè!', topic: 'Ẩm thực' },
  { id: 'nl-25', text: 'Kể 3 loại trái cây miền nhiệt đới ăn cực đã mùa hè!', topic: 'Ẩm thực' },
  { id: 'nl-26', text: 'Kể 3 món ăn siêu hợp vào ngày trời mưa lạnh!', topic: 'Ẩm thực' },
  { id: 'nl-27', text: 'Kể 3 gia vị không thể thiếu trong bếp nhà Việt!', topic: 'Ẩm thực' },
  { id: 'nl-28', text: 'Kể 3 món ăn khiến bạn ăn xong phải… đi đánh răng liền!', topic: 'Ẩm thực' },
  { id: 'nl-29', text: 'Kể 3 loại bánh truyền thống Việt Nam!', topic: 'Ẩm thực' },
  { id: 'nl-30', text: 'Kể 3 món đồ ăn bạn hay gọi lúc 12 giờ đêm!', topic: 'Ẩm thực' },
  { id: 'nl-31', text: 'Kể 3 loại chè nổi tiếng!', topic: 'Ẩm thực' },
  { id: 'nl-32', text: 'Kể 3 món hải sản hay nướng BBQ!', topic: 'Ẩm thực' },
  { id: 'nl-33', text: 'Kể 3 điều bạn thích ở một quán cà phê đẹp!', topic: 'Ẩm thực' },
  { id: 'nl-34', text: 'Kể 3 món ăn có chữ “Bánh” ở đầu!', topic: 'Ẩm thực' },
  { id: 'nl-35', text: 'Kể 3 loại rau ăn kèm bún đậu hoặc bánh xèo!', topic: 'Ẩm thực' },
  { id: 'nl-36', text: 'Kể 3 câu nói kinh điển khi cả bàn không biết ăn gì!', topic: 'Ẩm thực' },

  // --- Tình bạn, Hẹn hò & Tâm lý (18 câu) ---
  { id: 'nl-37', text: 'Kể 3 lý do để từ chối một cuộc hẹn!', topic: 'Tình bạn' },
  { id: 'nl-38', text: 'Kể 3 dấu hiệu nhận biết một đứa đang thích thầm ai đó!', topic: 'Tình bạn' },
  { id: 'nl-39', text: 'Kể 3 món quà tuyệt đối không nên tặng người yêu mới quen!', topic: 'Tình bạn' },
  { id: 'nl-40', text: 'Kể 3 việc bạn hay làm khi đang buồn chán ở nhà!', topic: 'Tình bạn' },
  { id: 'nl-41', text: 'Kể 3 câu nói dối vô hại mà ai cũng từng nói!', topic: 'Tình bạn' },
  { id: 'nl-42', text: 'Kể 3 thói quen kỳ lạ của con người lúc mới ngủ dậy!', topic: 'Tình bạn' },
  { id: 'nl-43', text: 'Kể 3 điều làm một đứa bạn thân trở nên cực kỳ đáng quý!', topic: 'Tình bạn' },
  { id: 'nl-44', text: 'Kể 3 chủ đề hội bạn có thể tám suốt 3 tiếng không chán!', topic: 'Tình bạn' },
  { id: 'nl-45', text: 'Kể 3 thứ bạn sẽ làm nếu bất ngờ trúng số 10 tỷ!', topic: 'Tình bạn' },
  { id: 'nl-46', text: 'Kể 3 câu hỏi họ hàng hay hỏi nhất dịp Tết!', topic: 'Tình bạn' },
  { id: 'nl-47', text: 'Kể 3 việc không nên làm trong buổi hẹn hò đầu tiên!', topic: 'Tình bạn' },
  { id: 'nl-48', text: 'Kể 3 cách dỗ một đứa bạn đang dỗi!', topic: 'Tình bạn' },
  { id: 'nl-49', text: 'Kể 3 ứng dụng bạn mở nhiều nhất trên điện thoại!', topic: 'Tình bạn' },
  { id: 'nl-50', text: 'Kể 3 việc bạn từng hứa “ngày mai làm” nhưng mãi chưa làm!', topic: 'Tình bạn' },
  { id: 'nl-51', text: 'Kể 3 thứ dễ làm bạn mất ngủ ban đêm!', topic: 'Tình bạn' },
  { id: 'nl-52', text: 'Kể 3 bộ phim hoặc bài hát bạn nghe/xem đi xem lại không chán!', topic: 'Tình bạn' },
  { id: 'nl-53', text: 'Kể 3 lý do khiến bạn hết sạch tiền trước cuối tháng!', topic: 'Tình bạn' },
  { id: 'nl-54', text: 'Kể 3 điểm cộng lớn nhất của chính bạn!', topic: 'Tình bạn' },

  // --- Đời thường siêu nhanh (16 câu) ---
  { id: 'nl-55', text: 'Kể 3 thứ có màu đỏ trong tầm mắt hoặc quen thuộc quanh bạn!', topic: 'Đời thường' },
  { id: 'nl-56', text: 'Kể 3 con vật biết bay!', topic: 'Đời thường' },
  { id: 'nl-57', text: 'Kể 3 vật dụng luôn có trên bàn làm việc hoặc bàn học!', topic: 'Đời thường' },
  { id: 'nl-58', text: 'Kể 3 môn thể thao dùng bóng!', topic: 'Đời thường' },
  { id: 'nl-59', text: 'Kể 3 thứ bạn thấy ngay khi bước vào phòng tắm!', topic: 'Đời thường' },
  { id: 'nl-60', text: 'Kể 3 thứ kêu rất to!', topic: 'Đời thường' },
  { id: 'nl-61', text: 'Kể 3 nghề nghiệp mặc đồng phục!', topic: 'Đời thường' },
  { id: 'nl-62', text: 'Kể 3 thứ có thể tan chảy khi gặp nóng!', topic: 'Đời thường' },
  { id: 'nl-63', text: 'Kể 3 con vật có bốn chân dễ thương!', topic: 'Đời thường' },
  { id: 'nl-64', text: 'Kể 3 thứ dùng để che mưa hoặc che nắng!', topic: 'Đời thường' },
  { id: 'nl-65', text: 'Kể 3 thứ bạn luôn kiểm tra trước khi ra khỏi nhà!', topic: 'Đời thường' },
  { id: 'nl-66', text: 'Kể 3 trò chơi tuổi thơ Việt Nam!', topic: 'Đời thường' },
  { id: 'nl-67', text: 'Kể 3 lý do xin nghỉ học hoặc nghỉ làm kinh điển!', topic: 'Đời thường' },
  { id: 'nl-68', text: 'Kể 3 thứ có mùi rất thơm!', topic: 'Đời thường' },
  { id: 'nl-69', text: 'Kể 3 món đồ điện tử trong nhà!', topic: 'Đời thường' },
  { id: 'nl-70', text: 'Kể 3 việc bạn thích làm nhất vào ngày Chủ nhật!', topic: 'Đời thường' },
];

export interface NoiLienCoiData {
  roundNumber: number;
  totalRounds: number;
  timerSeconds: number;
  playerOrder: string[];
  turnIndex: number;
  /** Người phải trả lời 3 ý trong 5 giây */
  activePlayerId: string;
  /** Người đọc đề & bấm bắt đầu đồng hồ cho công bằng */
  readerId: string;
  deck: Array<{ id: string; text: string; topic: string }>;
  currentPrompt: { id: string; text: string; topic: string };
  scores: Record<string, number>;
  lastResult: { passed: boolean; note: string } | null;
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
  return room.players.find((p) => p.id === pid)?.name ?? 'Bạn chơi';
}

function pickReader(order: string[], turnIndex: number): string {
  if (order.length <= 1) return order[0] ?? '';
  return order[(turnIndex + 1) % order.length];
}

function drawPrompt(d: NoiLienCoiData): { id: string; text: string; topic: string } {
  if (d.deck.length === 0) d.deck = shuffle(NOI_LIEN_COI_PROMPTS);
  return d.deck.pop()!;
}

export function initNoiLienCoiGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 2 ? connected : room.players;
  const playerOrder = shuffle(participants.map((p) => p.id));

  const gs = room.gameSettings ?? {};
  const totalRounds = Math.max(4, Math.min(20, Number(gs.roundCount) || 10));
  const timerSeconds = Math.max(5, Math.min(15, Number(gs.turnSeconds) || 5));

  const deck = shuffle(NOI_LIEN_COI_PROMPTS);
  const firstPrompt = deck.pop()!;
  const scores: Record<string, number> = {};
  for (const pid of playerOrder) scores[pid] = 0;

  const activePlayerId = playerOrder[0];
  const readerId = pickReader(playerOrder, 0);

  const data: NoiLienCoiData = {
    roundNumber: 1,
    totalRounds,
    timerSeconds,
    playerOrder,
    turnIndex: 0,
    activePlayerId,
    readerId,
    deck,
    currentPrompt: firstPrompt,
    scores,
    lastResult: null,
    lastActionNote: `${nameOf(room, readerId)} đọc to đề bài rồi bấm Bắt đầu ${timerSeconds} giây cho ${nameOf(room, activePlayerId)}!`,
  };

  return {
    gameId: 'noi-lien-coi',
    phase: 'READING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function nextNoiLienRound(room: RoomInternal, game: GenericGameInternalState, d: NoiLienCoiData): void {
  for (const p of room.players) {
    if (p.connected && !d.playerOrder.includes(p.id)) {
      d.playerOrder.push(p.id);
      if (d.scores[p.id] === undefined) d.scores[p.id] = 0;
    }
  }
  if (d.roundNumber >= d.totalRounds || d.playerOrder.length === 0) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.lastActionNote = 'Hết bộ câu hỏi rồi — xem ai là Thánh Phản Xạ 5 Giây của hội nha!';
    return;
  }
  d.roundNumber += 1;
  d.turnIndex = (d.turnIndex + 1) % d.playerOrder.length;
  d.activePlayerId = d.playerOrder[d.turnIndex];
  d.readerId = pickReader(d.playerOrder, d.turnIndex);
  d.currentPrompt = drawPrompt(d);
  d.lastResult = null;
  game.phase = 'READING';
  game.endsAt = null;
  d.lastActionNote = `Vòng ${d.roundNumber}/${d.totalRounds} · ${nameOf(room, d.readerId)} đọc đề xong bấm bắt đầu cho ${nameOf(room, d.activePlayerId)}!`;
}

export function handleNoiLienCoiAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as NoiLienCoiData;
  const isHost = player.id === room.hostId;
  const isReader = player.id === d.readerId;
  const now = Date.now();

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới bắt đầu ván mới được.' };
    if (game.phase !== 'GAME_OVER') return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initNoiLienCoiGame(room);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  // 1. Người đọc đề (hoặc Chủ phòng) đọc xong đề -> Bấm BẮT ĐẦU 5 GIÂY!
  if (type === 'start_timer') {
    if (game.phase !== 'READING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Đồng hồ đang chạy rồi.' };
    }
    if (!isReader && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người đọc đề đọc xong rồi bấm bắt đầu cho công bằng nha!' };
    }
    game.phase = 'COUNTDOWN';
    game.endsAt = now + d.timerSeconds * 1000;
    d.lastActionNote = `BẮT ĐẦU! ${nameOf(room, d.activePlayerId)} kể liền 3 ý trong ${d.timerSeconds} giây!`;
    return { ok: true, data: { room } };
  }

  // 2. Dừng đồng hồ sớm (khi người chơi kể xong 3 ý trước khi hết 5s) -> sang JUDGING
  if (type === 'stop_early') {
    if (game.phase !== 'COUNTDOWN') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không đang đếm ngược.' };
    }
    if (!isReader && !isHost && player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người đọc đề hoặc người đang trả lời dừng đồng hồ.' };
    }
    game.phase = 'JUDGING';
    game.endsAt = null;
    d.lastActionNote = `Hết lượt kể! Cả hội xác nhận ${nameOf(room, d.activePlayerId)} có kể đủ 3 ý hợp lệ không?`;
    return { ok: true, data: { room } };
  }

  // 3. Cả nhóm đang tham gia (trừ người vừa kể) hoặc Chủ phòng chấm Đạt / Hụt (khán giả vào muộn không được chấm!)
  if (type === 'judge_turn') {
    if (game.phase !== 'JUDGING' && game.phase !== 'COUNTDOWN') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới bước xác nhận kết quả.' };
    }
    if (!d.playerOrder.includes(player.id) && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn đang xem vòng này — vòng sau mới tham gia chấm điểm nha!' };
    }
    if (player.id === d.activePlayerId && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Để hội chấm cho công bằng nha, không tự chấm đâu!' };
    }
    const passed = payload?.verdict === 'pass';
    game.endsAt = null;
    if (passed) {
      d.scores[d.activePlayerId] = (d.scores[d.activePlayerId] ?? 0) + 1;
      d.lastResult = {
        passed: true,
        note: `Quá nhanh! ${nameOf(room, d.activePlayerId)} kể đủ 3 ý trong ${d.timerSeconds} giây (+1 điểm)!`,
      };
    } else {
      d.lastResult = {
        passed: false,
        note: `Đứng hình mất rồi! ${nameOf(room, d.activePlayerId)} chưa kịp kể đủ 3 ý!`,
      };
    }
    d.lastActionNote = d.lastResult.note;
    game.phase = 'REVEAL';
    return { ok: true, data: { room } };
  }

  // 4. Sang vòng tiếp theo
  if (type === 'next_round') {
    if (game.phase !== 'REVEAL') return { ok: false, code: 'INVALID_PHASE', message: 'Chưa chấm điểm vòng này.' };
    if (!isReader && !isHost && player.id !== d.activePlayerId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người đọc đề hoặc chủ phòng chuyển vòng.' };
    }
    nextNoiLienRound(room, game, d);
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Nói Liền Coi!.' };
}

export function tickNoiLienCoiTimer(room: RoomInternal, now = Date.now()): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'noi-lien-coi' || game.paused || game.endsAt === null) return null;
  if (game.phase !== 'COUNTDOWN' || now < game.endsAt) return null;
  const d = game.data as unknown as NoiLienCoiData;
  game.phase = 'JUDGING';
  game.endsAt = null;
  d.lastActionNote = `HẾT ${d.timerSeconds} GIÂY! Cả hội xác nhận ${nameOf(room, d.activePlayerId)} có kể kịp 3 ý không?`;
  return null;
}

export function handleNoiLienCoiPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'noi-lien-coi' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as NoiLienCoiData;
  const idx = d.playerOrder.indexOf(leftPlayerId);
  if (idx === -1) return false;
  d.playerOrder.splice(idx, 1);
  if (idx < d.turnIndex) d.turnIndex -= 1;
  if (d.playerOrder.length < 2) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.lastActionNote = 'Còn dưới 2 người — khép lại ván Nói Liền Coi!';
    return false;
  }
  if (d.activePlayerId === leftPlayerId || d.readerId === leftPlayerId) {
    d.turnIndex = d.turnIndex % d.playerOrder.length;
    d.activePlayerId = d.playerOrder[d.turnIndex];
    d.readerId = pickReader(d.playerOrder, d.turnIndex);
    game.phase = 'READING';
    game.endsAt = null;
  }
  return false;
}

export function skipNoiLienCoiStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'noi-lien-coi' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as NoiLienCoiData;
  nextNoiLienRound(room, game, d);
}

export function buildNoiLienCoiView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as NoiLienCoiData;
  const isHost = viewerId === room.hostId;
  const isReader = viewerId === d.readerId;
  const isActive = viewerId === d.activePlayerId;
  const scoreboard = d.playerOrder
    .map((pid) => ({ playerId: pid, score: d.scores[pid] ?? 0 }))
    .sort((a, b) => b.score - a.score);

  const isParticipant = d.playerOrder.includes(viewerId);
  return {
    public: {
      gameId: 'noi-lien-coi',
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      roundNumber: d.roundNumber,
      totalRounds: d.totalRounds,
      timerSeconds: d.timerSeconds,
      playerOrder: d.playerOrder,
      activePlayerId: d.activePlayerId,
      readerId: d.readerId,
      prompt: d.currentPrompt,
      scores: d.scores,
      scoreboard,
      lastResult: d.lastResult,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isActive,
      isReader,
      isParticipant,
      canStartTimer: game.phase === 'READING' && (isReader || isHost),
      canJudge: (game.phase === 'JUDGING' || game.phase === 'COUNTDOWN') && ((isParticipant && !isActive) || isHost),
      canNext: game.phase === 'REVEAL' && (isReader || isHost || isActive),
    },
  };
}
