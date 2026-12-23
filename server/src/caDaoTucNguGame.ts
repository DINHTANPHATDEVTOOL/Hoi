import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export interface ProverbCard {
  id: string;
  text: string;
  hint: string;
  topic: 'Đời sống' | 'Tình cảm' | 'Học hỏi' | 'Kinh nghiệm';
}

export const CA_DAO_DECK: ProverbCard[] = [
  // --- Đời sống (20 câu ngắn gọn) ---
  { id: 'cd-01', text: 'Gần mực thì đen, gần đèn thì rạng', hint: 'Ảnh hưởng của bạn bè và môi trường sống', topic: 'Đời sống' },
  { id: 'cd-02', text: 'Ăn quả nhớ kẻ trồng cây', hint: 'Lòng biết ơn người đi trước', topic: 'Đời sống' },
  { id: 'cd-03', text: 'Uống nước nhớ nguồn', hint: 'Nhớ về cội nguồn, ơn nghĩa', topic: 'Đời sống' },
  { id: 'cd-04', text: 'Lá lành đùm lá rách', hint: 'Giúp đỡ người gặp khó khăn', topic: 'Đời sống' },
  { id: 'cd-05', text: 'Đói cho sạch, rách cho thơm', hint: 'Giữ gìn phẩm giá dù nghèo khó', topic: 'Đời sống' },
  { id: 'cd-06', text: 'Ở hiền gặp lành', hint: 'Sống tử tế sẽ nhận điều tốt đẹp', topic: 'Đời sống' },
  { id: 'cd-07', text: 'Tốt gỗ hơn tốt nước sơn', hint: 'Coi trọng phẩm chất bên trong hơn vẻ ngoài', topic: 'Đời sống' },
  { id: 'cd-08', text: 'Lời nói chẳng mất tiền mua', hint: 'Nên nói lời dễ nghe, lịch sự với nhau', topic: 'Đời sống' },
  { id: 'cd-09', text: 'Một con ngựa đau cả tàu bỏ cỏ', hint: 'Tinh thần đoàn kết, sẻ chia nỗi đau', topic: 'Đời sống' },
  { id: 'cd-10', text: 'Đèn nhà ai nấy rạng', hint: 'Ai lo việc nhà người nấy', topic: 'Đời sống' },
  { id: 'cd-11', text: 'Ăn trông nồi, ngồi trông hướng', hint: 'Ý tứ, lịch sự trong giao tiếp và ăn uống', topic: 'Đời sống' },
  { id: 'cd-12', text: 'Giấy rách phải giữ lấy lề', hint: 'Dù khó khăn vẫn giữ nề nếp, danh dự', topic: 'Đời sống' },
  { id: 'cd-13', text: 'Bầu ơi thương lấy bí cùng', hint: 'Đồng bào cùng một nước yêu thương nhau', topic: 'Đời sống' },
  { id: 'cd-14', text: 'Một miếng khi đói bằng một gói khi no', hint: 'Giúp đỡ đúng lúc khó khăn mới quý', topic: 'Đời sống' },
  { id: 'cd-15', text: 'Thương người như thể thương thân', hint: 'Yêu thương người khác như chính mình', topic: 'Đời sống' },
  { id: 'cd-16', text: 'Cây ngay không sợ chết đứng', hint: 'Sống ngay thẳng thì chẳng sợ gièm pha', topic: 'Đời sống' },
  { id: 'cd-17', text: 'Chết vinh còn hơn sống nhục', hint: 'Đề cao khí phách và lòng tự trọng', topic: 'Đời sống' },
  { id: 'cd-18', text: 'Đêm dài lắm mộng', hint: 'Để lâu dễ sinh chuyện rắc rối', topic: 'Đời sống' },
  { id: 'cd-19', text: 'Của bền tại người', hint: 'Đồ dùng lâu hỏng hay không là do cách giữ', topic: 'Đời sống' },
  { id: 'cd-20', text: 'An cư lạc nghiệp', hint: 'Ổn định chỗ ở rồi mới yên tâm làm ăn', topic: 'Đời sống' },

  // --- Học hỏi & Rèn luyện (18 câu ngắn gọn) ---
  { id: 'cd-21', text: 'Có công mài sắt, có ngày nên kim', hint: 'Kiên trì nỗ lực nhất định thành công', topic: 'Học hỏi' },
  { id: 'cd-22', text: 'Đi một ngày đàng, học một sàng khôn', hint: 'Đi nhiều nơi sẽ mở mang hiểu biết', topic: 'Học hỏi' },
  { id: 'cd-23', text: 'Học ăn, học nói, học gói, học mở', hint: 'Cách ứng xử khéo léo trong đời thường', topic: 'Học hỏi' },
  { id: 'cd-24', text: 'Không thầy đố mày làm nên', hint: 'Vai trò quan trọng của người thầy', topic: 'Học hỏi' },
  { id: 'cd-25', text: 'Học thầy không tày học bạn', hint: 'Học hỏi từ bạn bè xung quanh rất hữu ích', topic: 'Học hỏi' },
  { id: 'cd-26', text: 'Kiến tha lâu cũng đầy tổ', hint: 'Tích tiểu thành đại, kiên nhẫn sẽ có thành quả', topic: 'Học hỏi' },
  { id: 'cd-27', text: 'Nước chảy đá mòn', hint: 'Làm bền bỉ lâu ngày việc khó cũng xong', topic: 'Học hỏi' },
  { id: 'cd-28', text: 'Muốn biết phải hỏi, muốn giỏi phải học', hint: 'Chủ động tìm tòi để tiến bộ', topic: 'Học hỏi' },
  { id: 'cd-29', text: 'Văn ôn võ luyện', hint: 'Thường xuyên thực hành mới thành thạo', topic: 'Học hỏi' },
  { id: 'cd-30', text: 'Thất bại là mẹ thành công', hint: 'Rút kinh nghiệm từ lần vấp ngã để thắng', topic: 'Học hỏi' },
  { id: 'cd-31', text: 'Chớ thấy sóng cả mà ngã tay chèo', hint: 'Không nản lòng trước khó khăn lớn', topic: 'Học hỏi' },
  { id: 'cd-32', text: 'Có chí thì nên', hint: 'Có quyết tâm sẽ làm được việc lớn', topic: 'Học hỏi' },
  { id: 'cd-33', text: 'Lửa thử vàng, gian nan thử sức', hint: 'Khó khăn mới kiểm chứng được bản lĩnh', topic: 'Học hỏi' },
  { id: 'cd-34', text: 'Trăm hay không bằng tay quen', hint: 'Thực hành nhiều sẽ giỏi hơn lý thuyết suông', topic: 'Học hỏi' },
  { id: 'cd-35', text: 'Biết người biết ta, trăm trận trăm thắng', hint: 'Hiểu rõ mình và đối thủ trước khi hành động', topic: 'Học hỏi' },
  { id: 'cd-36', text: 'Học một biết mười', hint: 'Thông minh, suy luận rất nhanh nhạy', topic: 'Học hỏi' },
  { id: 'cd-37', text: 'Cái khó ló cái khôn', hint: 'Trong hoàn cảnh khó khăn thường nảy ra sáng kiến', topic: 'Học hỏi' },
  { id: 'cd-38', text: 'Có thực mới vực được đạo', hint: 'Ăn uống đầy đủ mới có sức làm việc', topic: 'Học hỏi' },

  // --- Tình cảm & Gia đình (16 câu ngắn gọn) ---
  { id: 'cd-39', text: 'Một cây làm chẳng nên non', hint: 'Sức mạnh của sự đoàn kết tập thể', topic: 'Tình cảm' },
  { id: 'cd-40', text: 'Anh em như thể tay chân', hint: 'Tình cảm ruột thịt gắn bó keo sơn', topic: 'Tình cảm' },
  { id: 'cd-41', text: 'Chị ngã em nâng', hint: 'Anh chị em trong nhà đùm bọc lẫn nhau', topic: 'Tình cảm' },
  { id: 'cd-42', text: 'Thuận vợ thuận chồng tát biển Đông cũng cạn', hint: 'Vợ chồng đồng lòng việc gì cũng làm được', topic: 'Tình cảm' },
  { id: 'cd-43', text: 'Con hơn cha là nhà có phúc', hint: 'Con cái giỏi giang hơn thế hệ trước', topic: 'Tình cảm' },
  { id: 'cd-44', text: 'Bán anh em xa, mua láng giềng gần', hint: 'Trân trọng tình cảm hàng xóm láng giềng', topic: 'Tình cảm' },
  { id: 'cd-45', text: 'Cá không ăn muối cá ươn', hint: 'Nhắc nhở con cái nghe lời khuyên cha mẹ', topic: 'Tình cảm' },
  { id: 'cd-46', text: 'Một giọt máu đào hơn ao nước lã', hint: 'Tình thân ruột thịt quý hơn người ngoài', topic: 'Tình cảm' },
  { id: 'cd-47', text: 'Yêu nhau mấy núi cũng trèo', hint: 'Tình yêu chân thành vượt qua mọi cách trở', topic: 'Tình cảm' },
  { id: 'cd-48', text: 'Trầu này trầu tính trầu tình', hint: 'Miếng trầu mở đầu câu chuyện duyên phận', topic: 'Tình cảm' },
  { id: 'cd-49', text: 'Xa mặt cách lòng', hint: 'Ít gặp nhau lâu ngày tình cảm dễ phai nhạt', topic: 'Tình cảm' },
  { id: 'cd-50', text: 'Lửa gần rơm lâu ngày cũng bén', hint: 'Ở gần nhau lâu ngày dễ nảy sinh tình cảm', topic: 'Tình cảm' },
  { id: 'cd-51', text: 'Công cha như núi Thái Sơn', hint: 'Ơn sinh thành to lớn của người cha', topic: 'Tình cảm' },
  { id: 'cd-52', text: 'Nghĩa mẹ như nước trong nguồn chảy ra', hint: 'Tình thương bao la vô tận của mẹ', topic: 'Tình cảm' },
  { id: 'cd-53', text: 'Chọn bạn mà chơi, chọn nơi mà ở', hint: 'Cẩn trọng khi kết giao bạn bè', topic: 'Tình cảm' },
  { id: 'cd-54', text: 'Góp gió thành bão', hint: 'Nhiều đóng góp nhỏ tạo thành sức mạnh lớn', topic: 'Tình cảm' },

  // --- Kinh nghiệm & Trào phúng (18 câu ngắn gọn) ---
  { id: 'cd-55', text: 'Đứng núi này trông núi nọ', hint: 'Không bằng lòng với hiện tại, hay so sánh', topic: 'Kinh nghiệm' },
  { id: 'cd-56', text: 'Chậm mà chắc', hint: 'Làm từ tốn cẩn thận còn hơn vội vàng dễ sai', topic: 'Kinh nghiệm' },
  { id: 'cd-57', text: 'Trăm nghe không bằng một thấy', hint: 'Tận mắt chứng kiến mới đáng tin nhất', topic: 'Kinh nghiệm' },
  { id: 'cd-58', text: 'Mất bò mới lo làm chuồng', hint: 'Xảy ra sự cố rồi mới chịu phòng ngừa', topic: 'Kinh nghiệm' },
  { id: 'cd-59', text: 'Nước đến chân mới nhảy', hint: 'Sát hạn chót mới cuống cuồng bắt tay làm', topic: 'Kinh nghiệm' },
  { id: 'cd-60', text: 'Cẩn tắc vô áy náy', hint: 'Cẩn thận trước thì không phải lo lắng về sau', topic: 'Kinh nghiệm' },
  { id: 'cd-61', text: 'Dục tốc bất đạt', hint: 'Nóng vội quá thì khó thành công', topic: 'Kinh nghiệm' },
  { id: 'cd-62', text: 'Nhất cự ly, nhì tốc độ', hint: 'Lợi thế của sự gần gũi và nhanh tay', topic: 'Kinh nghiệm' },
  { id: 'cd-63', text: 'Ăn kỹ no lâu, cày sâu tốt lúa', hint: 'Làm việc kỹ lưỡng sẽ mang lại hiệu quả cao', topic: 'Kinh nghiệm' },
  { id: 'cd-64', text: 'Đêm tháng năm chưa nằm đã sáng', hint: 'Kinh nghiệm thời tiết ngày dài đêm ngắn mùa hè', topic: 'Kinh nghiệm' },
  { id: 'cd-65', text: 'Chuồn chuồn bay thấp thì mưa', hint: 'Quan sát thiên nhiên dự báo thời tiết', topic: 'Kinh nghiệm' },
  { id: 'cd-66', text: 'Vỏ quýt dày có móng tay nhọn', hint: 'Kẻ ranh mãnh sẽ gặp người cao tay hơn', topic: 'Kinh nghiệm' },
  { id: 'cd-67', text: 'Gieo gió gặt bão', hint: 'Làm điều xấu sẽ chuốc lấy hậu quả nặng nề', topic: 'Kinh nghiệm' },
  { id: 'cd-68', text: 'Cháy nhà ra mặt chuột', hint: 'Khi gặp sự cố mới lộ rõ bản chất thật', topic: 'Kinh nghiệm' },
  { id: 'cd-69', text: 'Nhập gia tùy tục', hint: 'Đến nơi nào thì tôn trọng phong tục nơi đó', topic: 'Kinh nghiệm' },
  { id: 'cd-70', text: 'Đầu xuôi đuôi lọt', hint: 'Khởi đầu thuận lợi thì phần sau sẽ suôn sẻ', topic: 'Kinh nghiệm' },
  { id: 'cd-71', text: 'Tai vách mạch rừng', hint: 'Cẩn thận lời nói vì dễ có người nghe lén', topic: 'Kinh nghiệm' },
  { id: 'cd-72', text: 'Tiền nào của nấy', hint: 'Giá cả thường đi đôi với chất lượng', topic: 'Kinh nghiệm' },
];

export interface CaDaoPair {
  id: string;
  name: string;
  memberIds: string[];
  score: number;
}

export interface CaDaoData {
  puzzleNumber: number;
  totalPuzzles: number;
  turnSeconds: number;
  maxAttempts: number;
  pairs: CaDaoPair[];
  /** Cặp mở đầu cho câu đố hiện tại */
  starterPairIndex: number;
  /** Cặp đang giữ lượt hiện tại */
  activePairIndex: number;
  /** Đã thử mấy lượt cho câu đố hiện tại (0..maxAttempts) */
  attemptsUsed: number;
  /** Khóa ngẫu nhiên người mô tả/người đoán cho từng cặp trong SUỐT câu đố hiện tại (hết câu mới random lại!) */
  lockedRolesByPair: Record<string, { describerId: string; guesserId: string }>;
  activeDescriberId: string;
  activeGuesserId: string;
  deck: ProverbCard[];
  currentProverb: ProverbCard;
  /** Danh sách người chơi đã nhìn thấy đáp án câu hiện tại (khi làm người mô tả) — cấm giao vai đoán cho họ */
  seenAnswerPlayerIds: string[];
  hintShown: boolean;
  lastGuessText: string | null;
  lastOutcome: {
    status: 'solved' | 'draw';
    winnerPairId: string | null;
    reasonText: string;
  } | null;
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

function normalizeProverb(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function nameOf(room: RoomInternal, pid: string): string {
  return room.players.find((p) => p.id === pid)?.name ?? 'Bạn chơi';
}

function buildPairs(playerIds: string[]): CaDaoPair[] {
  const shuffled = shuffle(playerIds);
  const pairs: CaDaoPair[] = [];
  for (let i = 0; i < shuffled.length; i += 2) {
    const chunk = shuffled.slice(i, i + 2);
    // Nếu số người lẻ >= 3 -> ghép người lẻ cuối vào cặp cuối thành nhóm 3 để ai cũng có đồng đội
    if (chunk.length === 1 && pairs.length > 0) {
      pairs[pairs.length - 1].memberIds.push(chunk[0]);
    } else {
      pairs.push({
        id: `pair-${pairs.length + 1}`,
        name: `Cặp ${pairs.length + 1}`,
        memberIds: chunk,
        score: 0,
      });
    }
  }
  return pairs;
}

function getOrLockRolesForPair(
  d: CaDaoData,
  pair: CaDaoPair
): { describerId: string; guesserId: string } {
  const existing = d.lockedRolesByPair[pair.id];
  if (
    existing &&
    pair.memberIds.includes(existing.describerId) &&
    pair.memberIds.includes(existing.guesserId)
  ) {
    return existing;
  }
  const members = shuffle(pair.memberIds);
  const describerId = members[0];
  const guesserId = members[1] ?? members[0];
  const locked = { describerId, guesserId };
  d.lockedRolesByPair[pair.id] = locked;
  return locked;
}

function drawProverb(d: CaDaoData): ProverbCard {
  if (d.deck.length === 0) {
    d.deck = shuffle(CA_DAO_DECK);
  }
  return d.deck.pop()!;
}

export function initCaDaoGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 4 ? connected : room.players;
  const pairs = buildPairs(participants.map((p) => p.id));

  const s = room.gameSettings ?? {};
  const totalPuzzles = Math.max(4, Math.min(20, Math.round(Number(s.roundCount) || 8)));
  const turnSeconds = Math.max(15, Math.min(120, Math.round(Number(s.turnSeconds) || 45)));
  const maxAttempts = Math.max(2, Math.min(5, Math.round(Number(s.maxAttempts) || 3)));

  const deck = shuffle(CA_DAO_DECK);
  const firstProverb = deck.pop()!;

  const data: CaDaoData = {
    puzzleNumber: 1,
    totalPuzzles,
    turnSeconds,
    maxAttempts,
    pairs,
    starterPairIndex: 0,
    activePairIndex: 0,
    attemptsUsed: 0,
    lockedRolesByPair: {},
    activeDescriberId: '',
    activeGuesserId: '',
    deck,
    currentProverb: firstProverb,
    seenAnswerPlayerIds: [],
    hintShown: false,
    lastGuessText: null,
    lastOutcome: null,
    lastActionNote: '',
  };

  const roles = getOrLockRolesForPair(data, pairs[0]);
  data.activeDescriberId = roles.describerId;
  data.activeGuesserId = roles.guesserId;
  data.lastActionNote = `Câu 1/${totalPuzzles} · ${pairs[0].name}: ${nameOf(room, roles.describerId)} mô tả — ${nameOf(room, roles.guesserId)} đoán!`;

  return {
    gameId: 'ca-dao-tuc-ngu',
    phase: 'READY',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function handleAttemptMissed(
  room: RoomInternal,
  game: GenericGameInternalState,
  d: CaDaoData,
  reasonPrefix: string
): void {
  d.attemptsUsed += 1;
  game.endsAt = null;

  if (d.attemptsUsed >= d.maxAttempts) {
    game.phase = 'REVEAL';
    const note = `${reasonPrefix} Sau ${d.maxAttempts} lượt chưa cặp nào giải ra — Hòa nhau câu này!`;
    d.lastOutcome = {
      status: 'draw',
      winnerPairId: null,
      reasonText: note,
    };
    d.lastActionNote = note;
    return;
  }

  // Chuyển câu đố hiện tại sang cặp kế tiếp (giữ nguyên câu đố & khóa role đã random!)
  d.activePairIndex = (d.activePairIndex + 1) % d.pairs.length;
  const nextPair = d.pairs[d.activePairIndex];
  const roles = getOrLockRolesForPair(d, nextPair);
  d.activeDescriberId = roles.describerId;
  d.activeGuesserId = roles.guesserId;
  game.phase = 'READY';
  d.lastActionNote = `${reasonPrefix} Chuyển câu đố sang ${nextPair.name} (Lượt ${d.attemptsUsed + 1}/${d.maxAttempts}): ${nameOf(room, roles.describerId)} mô tả — ${nameOf(room, roles.guesserId)} đoán!`;
}

function advanceToNextPuzzle(
  room: RoomInternal,
  game: GenericGameInternalState,
  d: CaDaoData
): void {
  if (d.puzzleNumber >= d.totalPuzzles || d.pairs.length === 0) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.lastActionNote = 'Hết bộ câu ca dao tục ngữ rồi — xem cặp nào dẫn đầu nha!';
    return;
  }

  d.puzzleNumber += 1;
  d.starterPairIndex = (d.starterPairIndex + 1) % d.pairs.length;
  d.activePairIndex = d.starterPairIndex;
  d.attemptsUsed = 0;
  // Chơi xong câu cũ rồi mới được phép random lại người mô tả / người đoán cho câu mới!
  d.lockedRolesByPair = {};
  d.currentProverb = drawProverb(d);
  d.seenAnswerPlayerIds = [];
  d.hintShown = false;
  d.lastGuessText = null;
  d.lastOutcome = null;

  const pair = d.pairs[d.activePairIndex];
  const roles = getOrLockRolesForPair(d, pair);
  d.activeDescriberId = roles.describerId;
  d.activeGuesserId = roles.guesserId;
  game.phase = 'READY';
  game.endsAt = null;
  d.lastActionNote = `Câu ${d.puzzleNumber}/${d.totalPuzzles} · ${pair.name}: ${nameOf(room, roles.describerId)} mô tả — ${nameOf(room, roles.guesserId)} đoán!`;
}

export function handleCaDaoAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as CaDaoData;
  const isHost = player.id === room.hostId;
  const now = Date.now();

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (!isHost) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới bắt đầu ván mới được.' };
    }
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initCaDaoGame(room);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.pausedRemainingMs = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  const activePair = d.pairs[d.activePairIndex];
  const isActivePairMember = Boolean(activePair?.memberIds.includes(player.id));

  // 1. Bắt đầu đồng hồ lượt đoán của cặp hiện tại (READY -> PLAYING)
  if (type === 'start_turn') {
    if (game.phase !== 'READY') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Lượt đoán đang diễn ra rồi.' };
    }
    if (!isActivePairMember && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ cặp giữ lượt hoặc chủ phòng bấm bắt đầu.' };
    }
    game.phase = 'PLAYING';
    game.endsAt = now + d.turnSeconds * 1000;
    if (!Array.isArray(d.seenAnswerPlayerIds)) d.seenAnswerPlayerIds = [];
    if (!d.seenAnswerPlayerIds.includes(d.activeDescriberId)) {
      d.seenAnswerPlayerIds.push(d.activeDescriberId);
    }
    d.lastGuessText = null;
    d.lastActionNote = `${activePair.name} có ${d.turnSeconds} giây! ${nameOf(room, d.activeDescriberId)} mô tả để ${nameOf(room, d.activeGuesserId)} nhập đáp án!`;
    return { ok: true, data: { room } };
  }

  // 2. Mở gợi ý chủ đề (PLAYING)
  if (type === 'reveal_hint') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ mở gợi ý khi đang trong lượt đoán.' };
    }
    if (!isActivePairMember && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ cặp đang chơi hoặc chủ phòng mở gợi ý.' };
    }
    d.hintShown = true;
    return { ok: true, data: { room } };
  }

  // 3. Người đoán nhập đáp án (PLAYING) -> Đúng: thắng câu; Sai: chuyển qua cặp kế tiếp (hoặc hòa sau 3 lượt)!
  if (type === 'submit_guess') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới lúc nhập đáp án.' };
    }
    if (game.endsAt !== null && now >= game.endsAt) {
      handleAttemptMissed(room, game, d, `${activePair.name} hết ${d.turnSeconds} giây!`);
      return { ok: true, data: { room } };
    }
    if (player.id !== d.activeGuesserId && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người đoán của cặp hiện tại mới được nhập đáp án.' };
    }
    const rawGuess = typeof payload?.guess === 'string' ? payload.guess.trim() : '';
    if (!rawGuess) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy nhập câu ca dao, tục ngữ bạn đoán.' };
    }
    d.lastGuessText = rawGuess;

    if (normalizeProverb(rawGuess) === normalizeProverb(d.currentProverb.text)) {
      activePair.score += 1;
      game.phase = 'REVEAL';
      game.endsAt = null;
      const note = `Chuẩn xác! ${activePair.name} (${nameOf(room, d.activeDescriberId)} & ${nameOf(room, d.activeGuesserId)}) giải đúng và nhận +1 điểm!`;
      d.lastOutcome = {
        status: 'solved',
        winnerPairId: activePair.id,
        reasonText: note,
      };
      d.lastActionNote = note;
      return { ok: true, data: { room } };
    }

    // Nhập sai -> chuyển quyền sang đội còn lại (hoặc hòa sau 3 lượt)
    handleAttemptMissed(
      room,
      game,
      d,
      `${activePair.name} đoán “${rawGuess}” chưa đúng!`
    );
    return { ok: true, data: { room } };
  }

  // 4. Bỏ lượt sớm (chuyển câu sang cặp kế tiếp)
  if (type === 'pass_turn') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở pha đoán.' };
    }
    if (!isActivePairMember && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ cặp đang chơi hoặc chủ phòng mới bỏ lượt.' };
    }
    handleAttemptMissed(room, game, d, `${activePair.name} xin bỏ lượt!`);
    return { ok: true, data: { room } };
  }

  // 5. Sang câu đố tiếp theo (REVEAL -> READY hoặc GAME_OVER)
  if (type === 'next_puzzle') {
    if (game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa mở đáp án câu hiện tại.' };
    }
    if (!isActivePairMember && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ cặp giữ lượt hoặc chủ phòng chuyển câu tiếp.' };
    }
    advanceToNextPuzzle(room, game, d);
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Đoán Ca Dao Tục Ngữ.' };
}

export function tickCaDaoTimer(room: RoomInternal, now = Date.now()): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'ca-dao-tuc-ngu' || game.paused || game.endsAt === null) {
    return null;
  }
  if (game.phase !== 'PLAYING' || now < game.endsAt) return null;
  const d = game.data as unknown as CaDaoData;
  const activePair = d.pairs[d.activePairIndex];
  handleAttemptMissed(
    room,
    game,
    d,
    `${activePair?.name ?? 'Cặp hiện tại'} hết ${d.turnSeconds} giây!`
  );
  return null;
}

export function handleCaDaoPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'ca-dao-tuc-ngu' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as CaDaoData;
  for (const pair of d.pairs) {
    pair.memberIds = pair.memberIds.filter((id) => id !== leftPlayerId);
  }
  // Không bao giờ để tồn tại cặp chỉ còn 1 người (tránh 1 người vừa mô tả vừa tự đoán!)
  const soloPairs = d.pairs.filter((p) => p.memberIds.length === 1);
  const fullPairs = d.pairs.filter((p) => p.memberIds.length >= 2);
  if (soloPairs.length >= 2) {
    // Ghép 2 người lẻ thành 1 cặp mới
    const combined: string[] = [];
    for (const sp of soloPairs) combined.push(...sp.memberIds);
    fullPairs.push({
      id: soloPairs[0].id,
      name: soloPairs[0].name,
      memberIds: combined,
      score: soloPairs[0].score,
    });
  } else if (soloPairs.length === 1 && fullPairs.length >= 1) {
    // Ghép người lẻ vào cặp ít thành viên nhất để xoay vòng 3 người
    fullPairs.sort((a, b) => a.memberIds.length - b.memberIds.length);
    fullPairs[0].memberIds.push(soloPairs[0].memberIds[0]);
  }
  d.pairs = fullPairs;

  // Cần ít nhất 1 cặp >= 2 người (và tổng >= 2 người) mới chơi tiếp công bằng được
  if (d.pairs.length === 0) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.lastActionNote = 'Không đủ người chia cặp — kết thúc ván Đoán Ca Dao Tục Ngữ!';
    return false;
  }
  d.activePairIndex = d.activePairIndex % d.pairs.length;
  d.starterPairIndex = d.starterPairIndex % d.pairs.length;
  const activePair = d.pairs[d.activePairIndex];
  if (
    d.activeDescriberId === leftPlayerId ||
    d.activeGuesserId === leftPlayerId ||
    !activePair.memberIds.includes(d.activeDescriberId) ||
    !activePair.memberIds.includes(d.activeGuesserId)
  ) {
    delete d.lockedRolesByPair[activePair.id];
    const seen = new Set(Array.isArray(d.seenAnswerPlayerIds) ? d.seenAnswerPlayerIds : []);
    // Không bao giờ giao vai đoán cho người đã từng nhìn đáp án của câu hiện tại!
    const validGuessers = activePair.memberIds.filter((id) => !seen.has(id));
    if (validGuessers.length === 0 || activePair.memberIds.length < 2) {
      // Không thể bố trí vai đoán chưa thấy đáp án -> hủy câu hiện tại và rút câu mới!
      d.lockedRolesByPair = {};
      d.seenAnswerPlayerIds = [];
      d.attemptsUsed = 0;
      d.hintShown = false;
      d.lastGuessText = null;
      d.currentProverb = drawProverb(d);
      const freshRoles = getOrLockRolesForPair(d, activePair);
      d.activeDescriberId = freshRoles.describerId;
      d.activeGuesserId = freshRoles.guesserId;
      game.phase = 'READY';
      game.endsAt = null;
      d.lastActionNote = 'Thành viên rời bàn khiến vai đoán trùng người đã xem đáp án — tự động đổi sang câu ca dao mới!';
    } else {
      const guesserId = validGuessers[0];
      const describerId =
        activePair.memberIds.find((id) => id !== guesserId && seen.has(id)) ??
        activePair.memberIds.find((id) => id !== guesserId) ??
        activePair.memberIds[0];
      d.lockedRolesByPair[activePair.id] = { describerId, guesserId };
      d.activeDescriberId = describerId;
      d.activeGuesserId = guesserId;
      if (game.phase === 'PLAYING') {
        game.phase = 'READY';
        game.endsAt = null;
        d.lastActionNote = 'Có thành viên rời bàn — sắp xếp lại cặp & lượt hiện tại (giữ kín đáp án cho người đoán).';
      }
    }
  }
  return false;
}

export function skipCaDaoStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'ca-dao-tuc-ngu' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as CaDaoData;
  if (game.phase === 'READY' || game.phase === 'PLAYING') {
    const activePair = d.pairs[d.activePairIndex];
    handleAttemptMissed(room, game, d, `Chủ phòng bỏ qua lượt ${activePair?.name ?? ''}!`);
  } else if (game.phase === 'REVEAL') {
    advanceToNextPuzzle(room, game, d);
  }
}

export function buildCaDaoView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as CaDaoData;
  const isHost = viewerId === room.hostId;
  const activePair = d.pairs[d.activePairIndex];
  const myPair = d.pairs.find((p) => p.memberIds.includes(viewerId)) ?? null;
  const isDescriber = game.phase === 'PLAYING' && viewerId === d.activeDescriberId;
  const isGuesser = game.phase === 'PLAYING' && viewerId === d.activeGuesserId;
  const isActivePairMember = Boolean(activePair?.memberIds.includes(viewerId));

  const rankedPairs = [...d.pairs].sort((a, b) => b.score - a.score);

  return {
    public: {
      gameId: 'ca-dao-tuc-ngu',
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      puzzleNumber: d.puzzleNumber,
      totalPuzzles: d.totalPuzzles,
      turnSeconds: d.turnSeconds,
      maxAttempts: d.maxAttempts,
      attemptsUsed: d.attemptsUsed,
      pairs: d.pairs,
      rankedPairs,
      activePairId: activePair?.id ?? null,
      activeDescriberId: d.activeDescriberId,
      activeGuesserId: d.activeGuesserId,
      proverbTopic: d.currentProverb.topic,
      wordCount: d.currentProverb.text.split(/\s+/).length,
      hint: d.hintShown || game.phase === 'REVEAL' ? d.currentProverb.hint : null,
      revealedProverb: game.phase === 'REVEAL' ? d.currentProverb.text : null,
      lastGuessText: d.lastGuessText,
      lastOutcome: d.lastOutcome,
      lastActionNote: d.lastActionNote,
    },
    private: {
      myPairId: myPair?.id ?? null,
      isDescriber,
      isGuesser,
      canStartTurn: game.phase === 'READY' && (isActivePairMember || isHost),
      canNextPuzzle: game.phase === 'REVEAL' && (isActivePairMember || isHost),
      // CHỈ người mô tả của cặp đang chơi mới thấy câu ca dao bí mật ở pha PLAYING!
      secretProverb: isDescriber ? d.currentProverb.text : null,
      secretHint: isDescriber ? d.currentProverb.hint : null,
    },
  };
}
