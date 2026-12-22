import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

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

// ============================================================================
// TRÒ #22 — KHÔNG PHẢI TẠI TAO! (4–12 người · Đổ thừa & chen tình tiết)
// ============================================================================

export const KHONG_PHAI_MISHAPS: string[] = [
  'Cả hội lên tới Đà Lạt rồi nhưng không đứa nào đặt phòng homestay. Vì sao?',
  'Chiều nay cả hội hẹn 5 giờ đi ăn lẩu, 7 giờ mới thấy mặt nhau và quán đóng cửa. Ai gây ra?',
  'Chìa khóa xe máy của cả nhóm biến mất giữa rừng thông lúc trời sắp mưa. Chuyện gì đã xảy ra?',
  'Hóa đơn quán cà phê tự dưng đội lên gấp đôi mà không ai nhận mình gọi thêm. Giải thích coi!',
  'Chiếc bánh sinh nhật cả nhóm mua tặng bạn thân bị bẹp dí ngay trước giờ thổi nến. Tại ai?',
  'Cả hội đi biển nhưng quên mang toàn bộ đồ bơi và kem chống nắng ở nhà. Ai lo phần hành lý?',
  'Quỹ chuyến đi vừa góp sáng nay tự dưng hụt mất 500 nghìn. Tiền bay đi đâu rồi?',
  'Bếp nướng BBQ ở homestay bốc khói mù mịt khiến cô chủ nhà chạy sang hỏi thăm. Ai đứng bếp?',
  'Cả nhóm lên nhầm chuyến xe khách đi ngược hướng tới tận 30 cây số. Ai coi vé?',
  'Tấm ảnh kỷ niệm duy nhất chụp đủ cả hội bị xóa sạch khỏi máy. Đứa nào lỡ tay?',
  'Quán cà phê vừa ra món trà sữa trân châu thì cả khay nước đổ ụp xuống bàn. Tại sao?',
  'Sáng hôm sau dậy trễ hết giờ trả phòng homestay, bị phụ thu thêm nửa ngày. Ai tắt báo thức?',
  'Chiếc loa bluetooth mang đi cắm trại hết sạch pin ngay lúc chuẩn bị hát hò. Ai nhận sạc?',
  'Nồi lẩu thái cả hội nấu ở homestay mặn chát như nước biển. Đứa nào nêm nếm?',
  'Cả nhóm đứng đợi ngoài sân bay 2 tiếng mới phát hiện đặt nhầm ngày bay. Ai bấm chốt vé?',
  'Con chó nhà chủ homestay tha mất chiếc dép bên phải của trưởng đoàn. Sao lại để lọt vào?',
  'Đang đi phượt thì xe hết sạch xăng giữa đèo vắng. Ai bảo “vẫn còn chạy được xa lắm”?',
  'Bức ảnh dìm hàng xấu nhất lịch sử của nhóm tự dưng xuất hiện trên story công khai. Ai đăng?',
  'Cả hội đặt 10 ly trà sữa nhưng shipper giao tới 10 tô bún bò không hành. Ai bấm đặt đơn?',
  'Hộp bài board game mới mua về đã thiếu đúng lá quan trọng nhất. Đứa nào cất bài?',
  'Tối qua cả nhóm chơi ồn tới mức hàng xóm gõ cửa nhắc nhở. Ai bày trò đầu tiên?',
  'Chiếc ô duy nhất của nhóm bị bỏ quên ở quán ăn trưa lúc trời đang đổ mưa to. Ai cầm cuối cùng?',
  'Đèn pin cắm trại, bật lửa và muỗng đũa đều nằm gọn ở nhà. Ai phụ trách danh sách đồ?',
  'Đi ăn buffet nhưng chưa kịp ăn món chính thì cả bàn đã no căng vì gọi quá nhiều khai vị. Tại ai?',
  'Xe thuê tự lái xuất hiện một vết xước bí ẩn ở gương chiếu hậu. Đứa nào vừa lùi xe?',
  'Kế hoạch đi săn mây 4 giờ sáng biến thành ngủ nướng tới 11 giờ trưa. Ai rủ thức khuya?',
  'Cả hội bị lạc trong chợ đêm 1 tiếng đồng hồ dù bản đồ ngay trên tay. Ai dẫn đường?',
  'Ly cà phê muối đặc sản vừa mua chưa kịp uống ngụm nào đã biến mất không dấu vết. Ai uống nhầm?',
  'Bộ quần áo đồng phục nhóm đặt in sai hẳn tên hội thành chữ khó hiểu. Ai duyệt mẫu?',
  'Cả nhóm đang ngồi yên ổn thì chuông báo cháy homestay kêu inh ỏi. Đứa nào vừa nướng bánh mì?',
];

export const KHONG_PHAI_EXCUSES: string[] = [
  'Con mèo hàng xóm',
  'Mất điện đột xuất',
  'Người yêu cũ nhắn tin',
  'Điện thoại sập nguồn 1%',
  'Shipper gọi nhầm số',
  'Quên đeo kính cận',
  'Sếp réo deadline gấp',
  'Bị kẹt thang máy',
  'Mắc cơn mưa rào bất chợt',
  'Gặp thần tượng ngoài đường',
  'Wifi quán yếu quay đều',
  'Ngủ quên mất tiêu',
  'Đau bụng đột xuất',
  'Tưởng đứa kia làm rồi',
  'Bị Google Maps lừa',
  'Nhầm sang tuần sau',
  'Đang bận pha cà phê',
  'Chó nhà bên sủa dữ quá',
  'Tờ giấy ghi chú bay mất',
  'Bấm nhầm nút hủy',
  'Hết tiền trong tài khoản',
  'Bị tắc đường kẹt xe',
  'Đang mải chụp hình sống ảo',
  'Nghe nhầm lời trưởng đoàn',
  'Rơi mất chìa khóa xuống cỏ',
  'Bị ong rượt chạy tán loạn',
  'Tin nhắn bị trôi trong group chat',
  'Bận an ủi đứa thất tình',
  'Mải săn sale khung giờ vàng',
  'Tưởng đây là trò đùa cá tháng Tư',
  'Đang livestream cho fan xem',
  'Quên mất mật khẩu ngân hàng',
  'Đọc ngược hướng dẫn',
  'Tay trơn vì vừa ăn gà rán',
  'Mải tranh luận ăn gì tối nay',
  'Bị gió thổi bay mất tiêu',
  'Nhìn nhầm số 6 thành số 9',
  'Đang dở ván game rank',
  'Thấy quán trà sữa giảm giá',
  'Hỏi bói bài Tarot bảo khoan làm',
];

export const KHONG_PHAI_INTERRUPTS: string[] = [
  'Nhưng lúc đó mày đang livestream cơ mà!',
  'Khoan! Nhân chứng thấy mày đang ngồi uống trà sữa!',
  'Đừng xạo! Tin nhắn trong nhóm vẫn còn lưu kìa!',
  'Nhưng 5 phút trước mày còn vỗ ngực bảo “để tao lo”!',
  'Thực ra lúc đó mày đang nhắn tin với crush đúng không?',
  'Lạ nha, camera quán cà phê quay rõ mặt mày luôn!',
  'Khoan đã, mày vừa nói ngược hoàn toàn với câu trước!',
  'Thế tại sao trong túi mày lại có hóa đơn món đó?',
  'Nhưng lúc ấy trời nắng chang chang, mưa đâu mà mưa!',
  'Đứa ngồi cạnh vừa khai thấy mày cười rất gian!',
  'Mày nói dối! Lúc đó mày đang ngủ ngáy o o!',
  'Khoan, mày lấy đâu ra lý do đó khi mày không hề có mặt?',
  'Nhưng chính mày là người rủ cả hội làm vậy đầu tiên!',
  'Nhìn mắt mày kìa — chớp liên tục là biết đang bịa!',
  'Có người vừa gửi ảnh chụp mày ở tận đầu phố kia kìa!',
  'Mày quên là nãy mày vừa khoe làm xong rồi à?',
  'Khoan! Thế cái vật chứng đang nằm trên bàn là của ai?',
  'Nghe vô lý lắm nha — kể chi tiết hơn coi!',
  'Nhưng lúc đó điện thoại mày vẫn hiện đang online mà!',
  'Đừng đổ thừa nữa, chính mày vừa lỡ miệng thừa nhận kìa!',
];

export interface ExcuseCard {
  id: string;
  kind: 'excuse' | 'interrupt';
  text: string;
}

export interface KhongPhaiData {
  roundNumber: number;
  playerOrder: string[];
  bossIndex: number;
  bossId: string;
  mishap: string;
  accusedId: string | null;
  strikes: Record<string, number>;
  maxStrikes: number;
  hands: Record<string, ExcuseCard[]>;
  excuseDeck: string[];
  interruptDeck: string[];
  storyFeed: Array<{ id: string; actorId: string; kind: 'excuse' | 'interrupt' | 'pass' | 'strike'; text: string }>;
  loserId: string | null;
  lastActionNote: string;
}

function drawExcuseCards(d: KhongPhaiData, kind: 'excuse' | 'interrupt', count: number): ExcuseCard[] {
  const out: ExcuseCard[] = [];
  for (let i = 0; i < count; i += 1) {
    const pool = kind === 'excuse' ? d.excuseDeck : d.interruptDeck;
    if (pool.length === 0) {
      pool.push(...shuffle(kind === 'excuse' ? KHONG_PHAI_EXCUSES : KHONG_PHAI_INTERRUPTS));
    }
    const text = pool.pop()!;
    out.push({
      id: `kp-${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-${i}`,
      kind,
      text,
    });
  }
  return out;
}

export function initKhongPhaiGame(room: RoomInternal, roundNumber = 1, prevBossIndex = -1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 4 ? connected : room.players;
  const playerOrder = participants.map((p) => p.id);
  const bossIndex = prevBossIndex >= 0 ? (prevBossIndex + 1) % playerOrder.length : crypto.randomInt(0, playerOrder.length);
  const bossId = playerOrder[bossIndex];
  const mishap = KHONG_PHAI_MISHAPS[crypto.randomInt(0, KHONG_PHAI_MISHAPS.length)];

  const data: KhongPhaiData = {
    roundNumber,
    playerOrder,
    bossIndex,
    bossId,
    mishap,
    accusedId: null,
    strikes: {},
    maxStrikes: 2,
    hands: {},
    excuseDeck: shuffle(KHONG_PHAI_EXCUSES),
    interruptDeck: shuffle(KHONG_PHAI_INTERRUPTS),
    storyFeed: [],
    loserId: null,
    lastActionNote: `${nameOf(room, bossId)} làm Người Hỏi Tội! Hãy chọn 1 đứa để tra hỏi đầu tiên.`,
  };

  for (const pid of playerOrder) {
    data.strikes[pid] = 0;
    if (pid !== bossId) {
      data.hands[pid] = [
        ...drawExcuseCards(data, 'excuse', 3),
        ...drawExcuseCards(data, 'interrupt', 2),
      ];
    } else {
      data.hands[pid] = [];
    }
  }

  return {
    gameId: 'khong-phai-tai-tao',
    phase: 'ACCUSING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

export function handleKhongPhaiAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as KhongPhaiData;
  const isHost = player.id === room.hostId;
  const isBoss = player.id === d.bossId;

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (!isHost && !isBoss) {
      return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng hoặc Người Hỏi Tội mới mở ván mới được.' };
    }
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initKhongPhaiGame(room, d.roundNumber + 1, d.bossIndex);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  if (game.phase === 'GAME_OVER') {
    return { ok: false, code: 'INVALID_PHASE', message: 'Ván chơi đã kết thúc — hãy mở ván mới.' };
  }

  // 1. Người Hỏi Tội chỉ định 1 đứa giải thích
  if (type === 'accuse_player') {
    if (!isBoss && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ Người Hỏi Tội mới được chỉ định nạn nhân.' };
    }
    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
    if (!targetId || targetId === d.bossId || !d.playerOrder.includes(targetId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn 1 đứa trong nhóm (không phải Người Hỏi Tội).' };
    }
    d.accusedId = targetId;
    game.phase = 'DEFENDING';
    d.lastActionNote = `${nameOf(room, d.bossId)} hỏi tội ${nameOf(room, targetId)}! Giải thích đi coi!`;
    return { ok: true, data: { room } };
  }

  // 2. Nạn nhân đánh 1 thẻ Cớ (và có thể đẩy kèo sang đứa khác)
  if (type === 'play_excuse') {
    if (game.phase !== 'DEFENDING' || player.id !== d.accusedId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người đang bị hỏi tội mới được tung thẻ Cớ.' };
    }
    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const idx = hand.findIndex((c) => c.id === cardId && c.kind === 'excuse');
    if (idx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Thẻ Cớ không có trên tay bạn.' };
    }
    const [card] = hand.splice(idx, 1);
    hand.push(...drawExcuseCards(d, 'excuse', 1));

    const passToId = typeof payload?.passToPlayerId === 'string' ? payload.passToPlayerId : null;
    const validPass =
      passToId && passToId !== player.id && passToId !== d.bossId && d.playerOrder.includes(passToId)
        ? passToId
        : null;

    d.storyFeed.unshift({
      id: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      actorId: player.id,
      kind: validPass ? 'pass' : 'excuse',
      text: validPass
        ? `${player.name} tung cớ “${card.text}” rồi ĐẨY KÈO sang ${nameOf(room, validPass)}!`
        : `${player.name} biện minh bằng thẻ: “${card.text}”`,
    });
    if (d.storyFeed.length > 15) d.storyFeed.length = 15;

    if (validPass) {
      d.accusedId = validPass;
      d.lastActionNote = `${player.name} đẩy trách nhiệm sang ${nameOf(room, validPass)}! Tới lượt ${nameOf(room, validPass)} đỡ!`;
    } else {
      d.lastActionNote = `${player.name} đang dùng cớ “${card.text}” — hội nghe có thuyết phục không?`;
    }
    return { ok: true, data: { room } };
  }

  // 3. Bất kỳ đứa nào khác chen tình tiết oái oăm!
  if (type === 'play_interrupt') {
    if (game.phase !== 'DEFENDING' || !d.accusedId) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ chen chuyện khi có người đang giải thích.' };
    }
    if (player.id === d.accusedId || player.id === d.bossId) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Bạn không thể tự chen câu chuyện của chính mình.' };
    }
    const cardId = typeof payload?.cardId === 'string' ? payload.cardId : '';
    const hand = d.hands[player.id] ?? [];
    const idx = hand.findIndex((c) => c.id === cardId && c.kind === 'interrupt');
    if (idx === -1) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Bạn không có thẻ Chen Chuyện này.' };
    }
    const [card] = hand.splice(idx, 1);
    hand.push(...drawExcuseCards(d, 'interrupt', 1));
    d.storyFeed.unshift({
      id: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      actorId: player.id,
      kind: 'interrupt',
      text: `${player.name} CHEN VÀO: “${card.text}”`,
    });
    if (d.storyFeed.length > 15) d.storyFeed.length = 15;
    d.lastActionNote = `${player.name} vừa chen tình tiết cực gắt! ${nameOf(room, d.accusedId)} giải thích tiếp sao đây?`;
    return { ok: true, data: { room } };
  }

  // 4. Người Hỏi Tội tặng 1 Ánh Mắt Phán Xét (đủ 2 gậy -> thua ván!)
  if (type === 'give_strike') {
    if (game.phase !== 'DEFENDING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ tặng Ánh Mắt Phán Xét khi có người đang giải thích.' };
    }
    if (!isBoss && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ Người Hỏi Tội mới được tặng Ánh Mắt Phán Xét.' };
    }
    const targetId =
      typeof payload?.targetPlayerId === 'string' && d.playerOrder.includes(payload.targetPlayerId)
        ? payload.targetPlayerId
        : d.accusedId;
    if (!targetId || targetId === d.bossId) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Không rõ người nhận phán xét.' };
    }
    d.strikes[targetId] = (d.strikes[targetId] ?? 0) + 1;
    d.storyFeed.unshift({
      id: `sf-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      actorId: d.bossId,
      kind: 'strike',
      text: `${nameOf(room, d.bossId)} tặng 1 Ánh Mắt Phán Xét cho ${nameOf(room, targetId)} (${d.strikes[targetId]}/${d.maxStrikes})!`,
    });
    if (d.strikes[targetId] >= d.maxStrikes) {
      d.loserId = targetId;
      game.phase = 'GAME_OVER';
      d.lastActionNote = `Hết cãi! ${nameOf(room, targetId)} dính đủ ${d.maxStrikes} Ánh Mắt Phán Xét — CHÍNH MÀY GÂY RA!`;
    } else {
      game.phase = 'ACCUSING';
      d.accusedId = null;
      d.lastActionNote = `${nameOf(room, targetId)} dính 1 gậy cảnh cáo! ${nameOf(room, d.bossId)} hỏi tiếp ai đây?`;
    }
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Không Phải Tại Tao!.' };
}

export function buildKhongPhaiView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as KhongPhaiData;
  const isBoss = viewerId === d.bossId;
  const isHost = viewerId === room.hostId;
  return {
    public: {
      gameId: 'khong-phai-tai-tao',
      phase: game.phase,
      paused: game.paused,
      roundNumber: d.roundNumber,
      playerOrder: d.playerOrder,
      bossId: d.bossId,
      mishap: d.mishap,
      accusedId: d.accusedId,
      strikes: d.strikes,
      maxStrikes: d.maxStrikes,
      storyFeed: d.storyFeed.slice(0, 8),
      loserId: d.loserId,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isBoss,
      isAccused: game.phase === 'DEFENDING' && viewerId === d.accusedId,
      canBossAct: isBoss || isHost,
      myHand: d.hands[viewerId] ?? [],
    },
  };
}

// ============================================================================
// TRÒ #23 — DIỄN TỚI BẾN! (3–12 người · Mức độ 1–10 & xếp hạng màn diễn)
// ============================================================================

export const DIEN_TOI_BEN_PROMPTS: Array<{ id: string; prompt: string; low: string; high: string }> = [
  { id: 'dt-01', prompt: 'Diễn cảnh bất ngờ gặp lại người yêu cũ ngay trong quán cà phê.', low: 'Bình thản gật đầu', high: 'Muốn biến khỏi Trái Đất' },
  { id: 'dt-02', prompt: 'Kêu lên một tiếng khi lỡ đánh rơi điện thoại mới mua xuống nước.', low: 'Nhẹ nhàng tiếc rẻ', high: 'Chấn động cả quán' },
  { id: 'dt-03', prompt: 'Gọi nhân viên tính tiền khi phát hiện cả mình lẫn bạn đều quên ví.', low: 'Tự tin xử lý', high: 'Hoảng loạn cực độ' },
  { id: 'dt-04', prompt: 'Diễn biểu cảm ăn trúng miếng ớt siêu cay ngay trước mặt crush.', low: 'Tỉnh bơ như không', high: 'Bốc khói muốn xỉu' },
  { id: 'dt-05', prompt: 'Phản ứng khi mở điện thoại thấy tin nhắn “Tối nay họp gấp” lúc đang đi du lịch.', low: 'Cười trừ nhẹ nhàng', high: 'Suy sụp hoàn toàn' },
  { id: 'dt-06', prompt: 'Diễn cảnh đi rón rén về nhà lúc 2 giờ sáng sợ bố mẹ thức giấc.', low: 'Bình tĩnh đi vào', high: 'Như điệp viên hành động' },
  { id: 'dt-07', prompt: 'Khen món ăn do đứa bạn thân nấu dù mặn chát không nuốt nổi.', low: 'Gật gù xã giao', high: 'Diễn sâu như giám khảo MasterChef' },
  { id: 'dt-08', prompt: 'Phản ứng khi nhìn thấy con gián biết bay lao thẳng về phía mình.', low: 'Hơi né nhẹ', high: 'La hét bay nóc nhà' },
  { id: 'dt-09', prompt: 'Diễn cảnh bất ngờ trúng giải độc đắc nhưng phải giữ bí mật ở chỗ đông người.', low: 'Mỉm cười kín đáo', high: 'Sắp nổ tung vì sung sướng' },
  { id: 'dt-10', prompt: 'Thuyết phục đứa bạn lười nhất nhóm dậy đi săn mây lúc 4 giờ sáng.', low: 'Nhắn nhẹ nhàng', high: 'Cầu xin thảm thiết' },
  { id: 'dt-11', prompt: 'Diễn cảnh vừa bước ra đường đã giẫm trúng vũng nước bắn ướt hết giày trắng.', low: 'Thở dài nhẹ', high: 'Đứng hình đau đớn tột cùng' },
  { id: 'dt-12', prompt: 'Gọi tên đứa bạn thân ở đầu bên kia phố đông đúc.', low: 'Gọi khẽ lịch sự', high: 'Hét vang cả khu phố' },
  { id: 'dt-13', prompt: 'Diễn biểu cảm khi nghe tin lương tháng này về sớm 5 ngày.', low: 'Vui nhẹ trong lòng', high: 'Ăn mừng như vô địch World Cup' },
  { id: 'dt-14', prompt: 'Trả lời câu hỏi “Khi nào cưới?” của họ hàng ngày Tết.', low: 'Cười hiền né khéo', high: 'Phản công kịch tính' },
  { id: 'dt-15', prompt: 'Diễn cảnh uống nhầm ly trà chanh siêu chua không đường.', low: 'Hơi nhíu mày', high: 'Nhăn mặt biến dạng hoàn toàn' },
  { id: 'dt-16', prompt: 'Cố giữ tỉnh táo trong cuộc họp buổi chiều siêu buồn ngủ.', low: 'Hơi chớp mắt', high: 'Gục lên gục xuống cực mạnh' },
  { id: 'dt-17', prompt: 'Phản ứng khi lỡ gửi nhầm tin nhắn nói xấu sếp vào đúng group có sếp.', low: 'Hơi giật mình', high: 'Rối loạn tiền đình tại chỗ' },
  { id: 'dt-18', prompt: 'Diễn cảnh mở quà sinh nhật của hội bạn thân nhưng bên trong chỉ là… bó rau muống.', low: 'Cười mỉm lịch sự', high: 'Ngã ngửa không tin nổi' },
  { id: 'dt-19', prompt: 'Tỏ tình với crush bằng một câu ngắn và ánh mắt.', low: 'Ngại ngùng đáng yêu', high: 'Sến súa ngôn tình cực đại' },
  { id: 'dt-20', prompt: 'Diễn cảnh đang tắm thì đột ngột cúp nước khi đầu đầy xà bông.', low: 'Bình tĩnh gọi người', high: 'Gào thét cầu cứu trời đất' },
  { id: 'dt-21', prompt: 'Phản ứng khi đứa bạn hứa “5 phút nữa tới” nhưng 1 tiếng sau mới xuất hiện.', low: 'Gật đầu bỏ qua', high: 'Tuôn một tràng kịch tính' },
  { id: 'dt-22', prompt: 'Diễn cảnh chụp ảnh nhóm nhưng bị đứng đúng góc bị che mất nửa mặt.', low: 'Nghiêng đầu nhẹ', high: 'Chen lấn giành spotlight tới bến' },
  { id: 'dt-23', prompt: 'Mùi hương khi bước ngang xe bánh tráng nướng giữa lúc đói cồn cào.', low: 'Hít nhẹ một hơi', high: 'Mê mẩn như bị thôi miên' },
  { id: 'dt-24', prompt: 'Phản ứng khi phát hiện bộ phim mình cày 3 tiếng bị đứa bạn lỡ miệng spoil kết cục.', low: 'Hơi hụt hẫng', high: 'Muốn tuyệt giao ngay lập tức' },
];

export interface DienToiBenData {
  roundNumber: number;
  totalRounds: number;
  playerOrder: string[];
  directorIndex: number;
  directorId: string;
  actorIds: string[];
  promptDeck: typeof DIEN_TOI_BEN_PROMPTS;
  currentPrompt: (typeof DIEN_TOI_BEN_PROMPTS)[number];
  secretNumbers: Record<string, number>;
  performedIds: string[];
  actorNotes: Record<string, string>;
  rankedOrder: string[] | null;
  roundScore: number;
  totalTeamScore: number;
  lastActionNote: string;
}

function setupDienRound(room: RoomInternal, d: DienToiBenData): void {
  d.directorId = d.playerOrder[d.directorIndex % d.playerOrder.length];
  d.actorIds = d.playerOrder.filter((id) => id !== d.directorId);
  if (d.promptDeck.length === 0) d.promptDeck = shuffle(DIEN_TOI_BEN_PROMPTS);
  d.currentPrompt = d.promptDeck.pop()!;

  // Phát mỗi diễn viên 1 số bí mật khác nhau (1..10, nếu >10 diễn viên thì 1..N)
  const maxNum = Math.max(10, d.actorIds.length);
  const nums = shuffle(Array.from({ length: maxNum }, (_, i) => i + 1));
  d.secretNumbers = {};
  d.actorIds.forEach((aid, idx) => {
    d.secretNumbers[aid] = nums[idx];
  });
  d.performedIds = [];
  d.actorNotes = {};
  d.rankedOrder = null;
  d.roundScore = 0;
  d.lastActionNote = `Vòng ${d.roundNumber}/${d.totalRounds} · ${nameOf(room, d.directorId)} làm Đạo Diễn! Mọi người xem số bí mật rồi diễn tới bến nha!`;
}

export function initDienToiBenGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 3 ? connected : room.players;
  const playerOrder = shuffle(participants.map((p) => p.id));
  const totalRounds = Math.max(3, Math.min(12, Number(room.gameSettings?.roundCount) || Math.min(6, playerOrder.length)));

  const data: DienToiBenData = {
    roundNumber: 1,
    totalRounds,
    playerOrder,
    directorIndex: 0,
    directorId: playerOrder[0],
    actorIds: [],
    promptDeck: shuffle(DIEN_TOI_BEN_PROMPTS),
    currentPrompt: DIEN_TOI_BEN_PROMPTS[0],
    secretNumbers: {},
    performedIds: [],
    actorNotes: {},
    rankedOrder: null,
    roundScore: 0,
    totalTeamScore: 0,
    lastActionNote: '',
  };
  setupDienRound(room, data);

  return {
    gameId: 'dien-toi-ben',
    phase: 'PERFORMING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

export function handleDienToiBenAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as DienToiBenData;
  const isHost = player.id === room.hostId;
  const isDirector = player.id === d.directorId;

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới bắt đầu ván mới được.' };
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initDienToiBenGame(room);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  // 1. Diễn viên xác nhận đã diễn xong (có thể kèm 1 dòng mô tả ngắn)
  if (type === 'mark_performed') {
    if (game.phase !== 'PERFORMING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Đã qua bước diễn xuất.' };
    }
    if (!d.actorIds.includes(player.id)) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Đạo Diễn không cần diễn — chờ cả hội diễn xong rồi xếp hạng nha!' };
    }
    if (!d.performedIds.includes(player.id)) d.performedIds.push(player.id);
    const note = typeof payload?.note === 'string' ? payload.note.trim().slice(0, 80) : '';
    if (note) d.actorNotes[player.id] = note;

    if (d.actorIds.every((id) => d.performedIds.includes(id))) {
      game.phase = 'RANKING';
      d.lastActionNote = `Cả hội diễn xong rồi! ${nameOf(room, d.directorId)} xếp thứ tự từ Nhẹ nhất (1) → Tới bến nhất (10)!`;
    }
    return { ok: true, data: { room } };
  }

  // 2. Đạo Diễn / Chủ phòng chuyển thẳng sang xếp hạng (khi mọi người diễn trực tiếp không cần bấm)
  if (type === 'go_ranking') {
    if (game.phase !== 'PERFORMING') return { ok: false, code: 'INVALID_PHASE', message: 'Không ở bước diễn.' };
    if (!isDirector && !isHost) return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ Đạo Diễn hoặc chủ phòng chuyển bước.' };
    game.phase = 'RANKING';
    d.lastActionNote = `${nameOf(room, d.directorId)} bắt đầu sắp xếp thứ tự từ Nhẹ nhất → Tới bến nhất!`;
    return { ok: true, data: { room } };
  }

  // 3. Đạo Diễn chốt thứ tự từ nhỏ đến lớn -> Mở số bí mật (REVEAL)!
  if (type === 'submit_ranking') {
    if (game.phase !== 'RANKING') return { ok: false, code: 'INVALID_PHASE', message: 'Chưa tới bước xếp hạng.' };
    if (!isDirector && !isHost) return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ Đạo Diễn mới được chốt bảng xếp hạng.' };
    const rawOrder = Array.isArray(payload?.orderedIds) ? payload!.orderedIds : [];
    const orderedIds = rawOrder.filter((x): x is string => typeof x === 'string');
    const unique = new Set(orderedIds);
    if (orderedIds.length !== d.actorIds.length || unique.size !== d.actorIds.length || !d.actorIds.every((id) => unique.has(id))) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Danh sách xếp hạng không đủ diễn viên.' };
    }

    d.rankedOrder = orderedIds;
    // Tính điểm: kiểm tra số cặp kề nhau xếp đúng chiều tăng dần!
    let correctSteps = 0;
    for (let i = 0; i < orderedIds.length - 1; i += 1) {
      if ((d.secretNumbers[orderedIds[i]] ?? 0) < (d.secretNumbers[orderedIds[i + 1]] ?? 0)) {
        correctSteps += 1;
      }
    }
    const perfect = correctSteps === Math.max(0, orderedIds.length - 1);
    d.roundScore = perfect ? correctSteps + 1 : correctSteps;
    d.totalTeamScore += d.roundScore;
    game.phase = 'REVEAL';
    d.lastActionNote = perfect
      ? `TUYỆT ĐỐI! ${nameOf(room, d.directorId)} xếp chuẩn 100% từ nhẹ đến tới bến (+${d.roundScore}đ)!`
      : `Mở số rồi! Xếp đúng ${correctSteps}/${Math.max(1, orderedIds.length - 1)} nấc tăng dần (+${d.roundScore}đ)!`;
    return { ok: true, data: { room } };
  }

  // 4. Vòng tiếp theo
  if (type === 'next_round') {
    if (game.phase !== 'REVEAL') return { ok: false, code: 'INVALID_PHASE', message: 'Chưa mở số vòng này.' };
    if (!isDirector && !isHost) return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ Đạo Diễn hoặc chủ phòng chuyển vòng.' };
    if (d.roundNumber >= d.totalRounds) {
      game.phase = 'GAME_OVER';
      d.lastActionNote = `Khép lại ${d.totalRounds} vòng Diễn Tới Bến! Tổng điểm ăn ý của cả hội: ${d.totalTeamScore} điểm!`;
      return { ok: true, data: { room } };
    }
    d.roundNumber += 1;
    d.directorIndex = (d.directorIndex + 1) % d.playerOrder.length;
    setupDienRound(room, d);
    game.phase = 'PERFORMING';
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Diễn Tới Bến!.' };
}

export function buildDienToiBenView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as DienToiBenData;
  const isDirector = viewerId === d.directorId;
  const isHost = viewerId === room.hostId;
  return {
    public: {
      gameId: 'dien-toi-ben',
      phase: game.phase,
      paused: game.paused,
      roundNumber: d.roundNumber,
      totalRounds: d.totalRounds,
      playerOrder: d.playerOrder,
      directorId: d.directorId,
      actorIds: d.actorIds,
      maxScale: Math.max(10, d.actorIds.length),
      prompt: d.currentPrompt,
      performedIds: d.performedIds,
      actorNotes: d.actorNotes,
      rankedOrder: d.rankedOrder,
      // CHỈ công khai toàn bộ số bí mật khi đã sang REVEAL hoặc GAME_OVER!
      revealedNumbers: game.phase === 'REVEAL' || game.phase === 'GAME_OVER' ? d.secretNumbers : null,
      roundScore: d.roundScore,
      totalTeamScore: d.totalTeamScore,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isDirector,
      isActor: d.actorIds.includes(viewerId),
      canDirectorAct: isDirector || isHost,
      mySecretNumber: d.actorIds.includes(viewerId) ? (d.secretNumbers[viewerId] ?? null) : null,
      hasPerformed: d.performedIds.includes(viewerId),
    },
  };
}

// ============================================================================
// TRÒ #24 — Ê, ĐỨA NÀO CÙNG TAO? (3–12 người · Khớp hành động đồng thời!)
// ============================================================================

export type CungTaoActionKind =
  | 'fist_bump'
  | 'heart_pose'
  | 'chot_don'
  | 'trung_so'
  | 'doi_cho'
  | 'cheers_cup';

export const CUNG_TAO_ACTIONS: Record<
  CungTaoActionKind,
  { title: string; callout: string; desc: string; color: string }
> = {
  fist_bump: {
    title: 'Cụng Nắm Đấm!',
    callout: '“Ai cụng nắm đấm?”',
    desc: 'Cụng nắm đấm vào nhau rồi cùng kêu “Bùm!”',
    color: '#B9462E',
  },
  heart_pose: {
    title: 'Ghép Trái Tim!',
    callout: '“Tao cần trái tim!”',
    desc: 'Hai đứa cùng giơ tay ghép thành một trái tim bự',
    color: '#AF3442',
  },
  chot_don: {
    title: 'Đập Tay Chốt Đơn!',
    callout: '“Ai chốt đơn nào?”',
    desc: 'Đập tay thật kêu rồi cùng hô to “Chốt đơn!”',
    color: '#285847',
  },
  trung_so: {
    title: 'Ăn Mừng Trúng Số!',
    callout: '“Ai trúng số với tao?”',
    desc: 'Giơ hai tay reo hò nhảy cẫng như vừa trúng độc đắc',
    color: '#C89B2D',
  },
  doi_cho: {
    title: 'Chạm Vai Thần Thái!',
    callout: '“Ai chạm vai thần thái?”',
    desc: 'Chạm vai nhau rồi cùng gật đầu mặt cực ngầu',
    color: '#3B76A8',
  },
  cheers_cup: {
    title: 'Cụng Ly Ảo Dzô!',
    callout: '“Ai cụng ly dzô nào?”',
    desc: 'Giơ ly hoặc tay cụng nhau hô “Một hai ba dzô!”',
    color: '#7A4E8C',
  },
};

const ALL_ACTION_KINDS = Object.keys(CUNG_TAO_ACTIONS) as CungTaoActionKind[];

export interface CungTaoData {
  roundNumber: number;
  cardsPerPlayer: number;
  playerOrder: string[];
  stacks: Record<string, CungTaoActionKind[]>;
  /** Người chơi A đang chọn khớp với ai (pendingOffers[A] = B). Khi pendingOffers[B] === A và cùng top card -> MATCH! */
  pendingOffers: Record<string, string | null>;
  completedCount: Record<string, number>;
  winnerId: string | null;
  winnerIds: string[];
  lastMatchNote: string;
}

/** Kiểm tra xem trên toàn bàn có ít nhất 1 loại hành động nằm ở >= 2 NGƯỜI KHÁC NHAU không */
function hasAnyCrossPlayerMatch(d: CungTaoData): boolean {
  const ownersByKind: Record<string, Set<string>> = {};
  for (const pid of d.playerOrder) {
    for (const k of d.stacks[pid] ?? []) {
      if (!ownersByKind[k]) ownersByKind[k] = new Set();
      ownersByKind[k].add(pid);
      if (ownersByKind[k].size >= 2) return true;
    }
  }
  return false;
}

/**
 * Nếu mọi loại thẻ còn lại đều bị tự giữ cặp bởi cùng 1 người (VD: A:[X,X], B:[Y,Y], C:[Z,Z]),
 * tự động xào & chia lại vòng tròn theo đúng số lượng thẻ hiện có của từng người để đảm bảo luôn có cặp ghép!
 */
function ensureMatchableStacks(d: CungTaoData): boolean {
  const activePlayers = d.playerOrder.filter((pid) => (d.stacks[pid]?.length ?? 0) > 0);
  if (activePlayers.length < 2) return false;

  // 1. Đảm bảo số lượng mỗi loại hành động trên bàn luôn chẵn
  const counts: Record<string, number> = {};
  for (const pid of activePlayers) {
    for (const k of d.stacks[pid] ?? []) {
      counts[k] = (counts[k] ?? 0) + 1;
    }
  }
  const oddKinds = ALL_ACTION_KINDS.filter((k) => (counts[k] ?? 0) % 2 === 1);
  for (let i = 0; i + 1 < oddKinds.length; i += 2) {
    const fromKind = oddKinds[i];
    const toKind = oddKinds[i + 1];
    for (const pid of activePlayers) {
      const st = d.stacks[pid] ?? [];
      const idx = st.lastIndexOf(fromKind);
      if (idx !== -1) {
        st[idx] = toKind;
        break;
      }
    }
  }

  if (hasAnyCrossPlayerMatch(d)) return false;

  // 2. Gom toàn bộ thẻ còn lại, sắp theo nhóm loại rồi chia vòng tròn sang các người chơi khác nhau!
  const targetLens = activePlayers.map((pid) => ({ pid, len: d.stacks[pid].length }));
  const allCards: CungTaoActionKind[] = [];
  for (const pid of activePlayers) {
    allCards.push(...(d.stacks[pid] ?? []));
    d.stacks[pid] = [];
    d.pendingOffers[pid] = null;
  }
  // Gom các lá cùng loại đứng cạnh nhau -> khi chia vòng tròn (round-robin), 2 lá giống nhau luôn rơi vào 2 người khác nhau!
  allCards.sort();
  let cursor = 0;
  for (const card of allCards) {
    // Tìm người tiếp theo còn slot trống
    for (let step = 0; step < targetLens.length; step += 1) {
      const slot = targetLens[(cursor + step) % targetLens.length];
      if (d.stacks[slot.pid].length < slot.len) {
        d.stacks[slot.pid].push(card);
        cursor = (cursor + step + 1) % targetLens.length;
        break;
      }
    }
  }
  for (const pid of activePlayers) {
    d.stacks[pid] = shuffle(d.stacks[pid]);
  }
  return true;
}

export function initCungTaoGame(room: RoomInternal, roundNumber = 1): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 3 ? connected : room.players;
  const playerOrder = participants.map((p) => p.id);
  const cardsPerPlayer = Math.max(4, Math.min(12, Number(room.gameSettings?.roundCount) || 6));

  // Tạo bộ thẻ theo CẶP CHẴN tuyệt đối (nếu N*cards lẻ thì tăng cardsPerPlayer lên 1 để tổng luôn chẵn -> 0 thẻ mồ côi!)
  const evenCardsPerPlayer =
    (playerOrder.length * cardsPerPlayer) % 2 === 1 ? cardsPerPlayer + 1 : cardsPerPlayer;
  const totalSlots = playerOrder.length * evenCardsPerPlayer;
  const pairCount = totalSlots / 2;
  const pool: CungTaoActionKind[] = [];
  for (let i = 0; i < pairCount; i += 1) {
    const kind = ALL_ACTION_KINDS[i % ALL_ACTION_KINDS.length];
    pool.push(kind, kind);
  }
  const shuffledPool = shuffle(pool);

  const stacks: Record<string, CungTaoActionKind[]> = {};
  const pendingOffers: Record<string, string | null> = {};
  const completedCount: Record<string, number> = {};
  for (const pid of playerOrder) {
    stacks[pid] = [];
    pendingOffers[pid] = null;
    completedCount[pid] = 0;
  }
  for (let i = 0; i < totalSlots; i += 1) {
    const pid = playerOrder[i % playerOrder.length];
    stacks[pid].push(shuffledPool[i]);
  }

  const data: CungTaoData = {
    roundNumber,
    cardsPerPlayer: evenCardsPerPlayer,
    playerOrder,
    stacks,
    pendingOffers,
    completedCount,
    winnerId: null,
    winnerIds: [],
    lastMatchNote: `Ván ${roundNumber} bắt đầu! Gọi to tìm đứa cùng hành động, làm cùng nhau rồi bấm chọn tên nhau!`,
  };
  ensureMatchableStacks(data);

  return {
    gameId: 'cung-tao-khong',
    phase: 'PLAYING',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

export function handleCungTaoAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as CungTaoData;
  const isHost = player.id === room.hostId;

  if (game.paused && type !== 'new_round') {
    return { ok: false, code: 'GAME_PAUSED', message: 'Ván chơi đang tạm dừng.' };
  }

  if (type === 'new_round') {
    if (!isHost) return { ok: false, code: 'NOT_HOST', message: 'Chỉ chủ phòng mới chia ván mới được.' };
    if (game.phase !== 'GAME_OVER') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
    }
    room.players.forEach((p) => {
      if (p.connected) p.participating = true;
    });
    const fresh = initCungTaoGame(room, d.roundNumber + 1);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  if (game.phase !== 'PLAYING' || !d.playerOrder.includes(player.id)) {
    return { ok: false, code: 'INVALID_PHASE', message: 'Ván chơi chưa sẵn sàng hoặc đã kết thúc.' };
  }

  const myStack = d.stacks[player.id] ?? [];
  if (myStack.length === 0) {
    return { ok: false, code: 'INVALID_PHASE', message: 'Bạn đã hết sạch thẻ rồi!' };
  }

  // 1. Đẩy thẻ trên cùng xuống đáy chồng (khi gọi không thấy ai trùng -> tránh kẹt!)
  if (type === 'cycle_card') {
    if (myStack.length > 1) {
      const top = myStack.shift()!;
      myStack.push(top);
    }
    d.pendingOffers[player.id] = null;
    return { ok: true, data: { room } };
  }

  // 2. Chọn bạn để xác nhận khớp hành động (khi cả 2 cùng chọn nhau & cùng top card -> XONG 1 THẺ!)
  if (type === 'offer_match') {
    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
    if (!targetId || targetId === player.id || !d.playerOrder.includes(targetId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn một người bạn khác đang chơi.' };
    }
    const targetStack = d.stacks[targetId] ?? [];
    if (targetStack.length === 0) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Người này đã hoàn thành hết thẻ rồi.' };
    }

    // Nếu đối phương cũng đang chọn mình
    if (d.pendingOffers[targetId] === player.id) {
      if (myStack[0] === targetStack[0]) {
        const matchedKind = myStack[0];
        myStack.shift();
        targetStack.shift();
        d.pendingOffers[player.id] = null;
        d.pendingOffers[targetId] = null;
        d.completedCount[player.id] = (d.completedCount[player.id] ?? 0) + 1;
        d.completedCount[targetId] = (d.completedCount[targetId] ?? 0) + 1;
        d.lastMatchNote = `${player.name} & ${nameOf(room, targetId)} vừa khớp “${CUNG_TAO_ACTIONS[matchedKind].title}”!`;

        if (myStack.length === 0 || targetStack.length === 0) {
          const winners: string[] = [];
          if (myStack.length === 0) winners.push(player.id);
          if (targetStack.length === 0) winners.push(targetId);
          d.winnerIds = winners;
          d.winnerId = winners[0] ?? null;
          game.phase = 'GAME_OVER';
          d.lastMatchNote =
            winners.length >= 2
              ? `${nameOf(room, winners[0])} & ${nameOf(room, winners[1])} cùng xả sạch thẻ cuối — ĐỒNG CHIẾN THẮNG!`
              : `${nameOf(room, winners[0])} đã xả sạch toàn bộ thẻ đầu tiên — CHIẾN THẮNG!`;
        } else if (ensureMatchableStacks(d)) {
          d.lastMatchNote += ' (Cạn cặp khớp — hệ thống tự xào lại các thẻ còn lại!)';
        }
        return { ok: true, data: { room } };
      }
      // Hai người chọn nhau nhưng KHÁC thẻ -> hủy lời mời của cả hai và báo nhẹ!
      d.pendingOffers[player.id] = null;
      d.pendingOffers[targetId] = null;
      return {
        ok: false,
        code: 'INVALID_INPUT',
        message: 'Ủa khoan! Hai đứa đang cầm 2 thẻ hành động KHÁC nhau rồi!',
      };
    }

    // Ghi nhận lời mời khớp đang chờ đối phương bấm lại
    d.pendingOffers[player.id] = targetId;
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Ê, Đứa Nào Cùng Tao?.' };
}

export function buildCungTaoView(
  _room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as CungTaoData;
  const remainingCounts: Record<string, number> = {};
  for (const pid of d.playerOrder) {
    remainingCounts[pid] = (d.stacks[pid] ?? []).length;
  }
  const myStack = d.stacks[viewerId] ?? [];
  const incomingOfferIds = d.playerOrder.filter((pid) => d.pendingOffers[pid] === viewerId);

  return {
    public: {
      gameId: 'cung-tao-khong',
      phase: game.phase,
      paused: game.paused,
      roundNumber: d.roundNumber,
      cardsPerPlayer: d.cardsPerPlayer,
      playerOrder: d.playerOrder,
      remainingCounts,
      completedCount: d.completedCount,
      winnerId: d.winnerId,
      winnerIds: d.winnerIds,
      lastMatchNote: d.lastMatchNote,
    },
    private: {
      myTopCard: myStack[0] ?? null,
      myRemaining: myStack.length,
      myOfferTargetId: d.pendingOffers[viewerId] ?? null,
      incomingOfferIds,
    },
  };
}

export function handlePartyVoicePlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.phase === 'GAME_OVER') return false;

  if (game.gameId === 'khong-phai-tai-tao') {
    const d = game.data as unknown as KhongPhaiData;
    d.playerOrder = d.playerOrder.filter((id) => id !== leftPlayerId);
    if (d.playerOrder.length < 2) {
      game.phase = 'GAME_OVER';
      return false;
    }
    if (d.bossId === leftPlayerId) {
      d.bossIndex = d.bossIndex % d.playerOrder.length;
      d.bossId = d.playerOrder[d.bossIndex];
      d.accusedId = null;
      game.phase = 'ACCUSING';
    } else if (d.accusedId === leftPlayerId) {
      d.accusedId = null;
      game.phase = 'ACCUSING';
    }
  } else if (game.gameId === 'dien-toi-ben') {
    const d = game.data as unknown as DienToiBenData;
    d.playerOrder = d.playerOrder.filter((id) => id !== leftPlayerId);
    d.actorIds = d.actorIds.filter((id) => id !== leftPlayerId);
    if (d.playerOrder.length < 2 || d.actorIds.length === 0) {
      game.phase = 'GAME_OVER';
      return false;
    }
    if (d.directorId === leftPlayerId) {
      d.directorIndex = d.directorIndex % d.playerOrder.length;
      setupDienRound(room, d);
      game.phase = 'PERFORMING';
    } else if (game.phase === 'PERFORMING' && d.actorIds.every((id) => d.performedIds.includes(id))) {
      game.phase = 'RANKING';
      d.lastActionNote = 'Các diễn viên còn lại đã diễn xong — mời Đạo Diễn xếp hạng!';
    }
  } else if (game.gameId === 'cung-tao-khong') {
    const d = game.data as unknown as CungTaoData;
    d.playerOrder = d.playerOrder.filter((id) => id !== leftPlayerId);
    delete d.stacks[leftPlayerId];
    delete d.pendingOffers[leftPlayerId];
    for (const pid of d.playerOrder) {
      if (d.pendingOffers[pid] === leftPlayerId) d.pendingOffers[pid] = null;
    }
    if (d.playerOrder.length < 2) {
      game.phase = 'GAME_OVER';
      return false;
    }
    // Chống deadlock thẻ mồ côi & tự giữ cặp khi có người rời giữa ván
    if (ensureMatchableStacks(d)) {
      d.lastMatchNote = 'Có người rời bàn — hệ thống đã tự xào lại các thẻ còn lại để đảm bảo luôn khớp được!';
    }
  }
  return false;
}

export function skipPartyVoiceStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.phase === 'GAME_OVER') return;

  if (game.gameId === 'khong-phai-tai-tao') {
    const d = game.data as unknown as KhongPhaiData;
    d.accusedId = null;
    game.phase = 'ACCUSING';
  } else if (game.gameId === 'dien-toi-ben') {
    const d = game.data as unknown as DienToiBenData;
    if (game.phase === 'PERFORMING') {
      game.phase = 'RANKING';
    } else if (game.phase === 'RANKING') {
      d.rankedOrder = [...d.actorIds];
      game.phase = 'REVEAL';
    } else if (game.phase === 'REVEAL') {
      d.roundNumber += 1;
      if (d.roundNumber > d.totalRounds) {
        game.phase = 'GAME_OVER';
      } else {
        d.directorIndex = (d.directorIndex + 1) % d.playerOrder.length;
        setupDienRound(room, d);
        game.phase = 'PERFORMING';
      }
    }
  } else if (game.gameId === 'cung-tao-khong') {
    const d = game.data as unknown as CungTaoData;
    const sorted = [...d.playerOrder].sort((a, b) => (d.stacks[a]?.length ?? 99) - (d.stacks[b]?.length ?? 99));
    d.winnerId = sorted[0] ?? null;
    game.phase = 'GAME_OVER';
  }
}
