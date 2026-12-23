import crypto from 'node:crypto';
import type { GenericGameInternalState, RoomInternal } from './types.js';

/**
 * 📢 CHỐT ĐƠN CÁI NÀY! — Trò bán món hàng kỳ quặc cho hội 4–12 người.
 * - Mỗi người làm người bán đúng 1 lần và người mua đúng 1 lần trong ván.
 * - Yêu cầu bí mật và quyết định mua của người mua được giữ kín tuyệt đối trên server tới pha REVEAL.
 * - Chống gửi trùng bằng matchId + turnId + actionId.
 * - Mất kết nối ở vai chính: tạm dừng 25s chờ quay lại; rời hẳn thì hủy lượt, không phạt 0 điểm.
 */

export interface ChotDonItem {
  id: string;
  name: string;
  detail: string;
  emoji: string;
}

export const CHOT_DON_ITEMS: ChotDonItem[] = [
  { id: 'cd-01', name: 'Chiếc ô có lỗ ở chính giữa', detail: 'Che mưa rất tốt, trừ đúng đỉnh đầu.', emoji: '☂️' },
  { id: 'cd-02', name: 'Gối báo thức', detail: 'Chỉ kêu chuông khi bạn đã tự thức dậy.', emoji: '🛏️' },
  { id: 'cd-03', name: 'Vali tự đi', detail: 'Có bánh xe tự lăn nhưng luôn thích đi ngược hướng bạn chọn.', emoji: '🧳' },
  { id: 'cd-04', name: 'Kính nhìn tương lai', detail: 'Chỉ nhìn trước được đúng 3 giây.', emoji: '🕶️' },
  { id: 'cd-05', name: 'Áo khoác hai mùa', detail: 'Mặt trước giữ ấm như mùa đông, mặt sau mát lạnh như mùa hè.', emoji: '🧥' },
  { id: 'cd-06', name: 'Bình giữ nhiệt cảm xúc', detail: 'Nước tự nóng sôi lên mỗi khi chủ nhân bực mình.', emoji: '🫖' },
  { id: 'cd-07', name: 'Dép định vị', detail: 'Luôn tìm được chiếc còn lại, nhưng không bao giờ tìm được người đi.', emoji: '🩴' },
  { id: 'cd-08', name: 'Bàn chải đánh răng có nhạc', detail: 'Chỉ phát nhạc đám cưới và không có nút tắt âm.', emoji: '🪥' },
  { id: 'cd-09', name: 'Chiếc cốc không đáy nhưng có nắp xịn', detail: 'Nắp chống tràn 100%, mỗi tội phần đáy hơi thoáng.', emoji: '🥤' },
  { id: 'cd-10', name: 'Đèn pin chạy bằng ánh nắng', detail: 'Cần đứng ngoài trời nắng gắt mới bật sáng được.', emoji: '🔦' },
  { id: 'cd-11', name: 'Quạt mini thổi gió nóng', detail: 'Quay càng nhanh gió càng ấm như máy sấy tóc.', emoji: '🪭' },
  { id: 'cd-12', name: 'Sổ tay tự xóa chữ', detail: 'Viết xong 5 phút là giấy trắng tinh như mới để tiết kiệm giấy.', emoji: '📓' },
  { id: 'cd-13', name: 'Mũ bảo hiểm có còi xe tải', detail: 'Cứ quay đầu sang trái là tự bóp còi thật to.', emoji: '⛑️' },
  { id: 'cd-14', name: 'Balo chỉ có một dây đeo ở giữa', detail: 'Đeo rất lạ mắt và lúc nào cũng nghiêng sang một bên.', emoji: '🎒' },
  { id: 'cd-15', name: 'Đồng hồ chạy ngược chiều', detail: 'Chạy chính xác tuyệt đối nhưng phải đọc ngược lại.', emoji: '🕰️' },
  { id: 'cd-16', name: 'Chiếc thìa có khe thoát nước', detail: 'Múc đồ khô rất đỉnh, ăn phở thì hơi mất thời gian.', emoji: '🥄' },
  { id: 'cd-17', name: 'Tai nghe chỉ nghe được bên trái', detail: 'Bên phải dùng để gắn hoa trang trí cho đẹp.', emoji: '🎧' },
  { id: 'cd-18', name: 'Cây bút viết bằng mực vô hình', detail: 'Viết siêu mượt, chỉ cần tin là mình đã ghi rồi.', emoji: '🖊️' },
  { id: 'cd-19', name: 'Áo mưa bằng vải cotton thấm nước', detail: 'Mặc siêu êm, mềm mại và giữ lại toàn bộ nước mưa.', emoji: '🌧️' },
  { id: 'cd-20', name: 'Bật lửa sợ gió', detail: 'Chỉ cháy khi ở trong phòng kín đóng hết cửa sổ.', emoji: '🔥' },
  { id: 'cd-21', name: 'Gương soi khen ngợi', detail: 'Chỉ phản chiếu khi bạn cười thật tươi trước mặt nó.', emoji: '🪞' },
  { id: 'cd-22', name: 'Chai nước hoa mùi cơm cháy', detail: 'Xịt một phát là ai đứng gần cũng thấy đói bụng.', emoji: '🧴' },
  { id: 'cd-23', name: 'Ghế xếp chỉ có 2 chân', detail: 'Ngồi cực kỳ rèn cơ bụng và khả năng giữ thăng bằng.', emoji: '🪑' },
  { id: 'cd-24', name: 'Sạc dự phòng chỉ sạc được 3%', detail: 'Đủ để nhắn đúng một câu “máy tao sắp sập” rồi tắt.', emoji: '🔋' },
  { id: 'cd-25', name: 'Kính râm trong suốt hoàn toàn', detail: 'Chống nắng bằng niềm tin nhưng đeo lên rất tri thức.', emoji: '👓' },
  { id: 'cd-26', name: 'Tất hai chiếc khác hẳn màu', detail: 'Một chiếc dài tới gối, một chiếc ngắn tới mắt cá.', emoji: '🧦' },
  { id: 'cd-27', name: 'Lược chải tóc không có răng', detail: 'Vuốt tóc cực kỳ mượt mà, không bao giờ làm rụng tóc.', emoji: '🪮' },
  { id: 'cd-28', name: 'Móc khóa nặng 2 ký', detail: 'Đảm bảo không bao giờ làm rơi chìa khóa mà không hay biết.', emoji: '🔑' },
  { id: 'cd-29', name: 'Chuông cửa phát tiếng mèo kêu', detail: 'Khách bấm một cái là cả xóm tưởng có mèo lạc.', emoji: '🔔' },
  { id: 'cd-30', name: 'Găng tay mùa đông hở cả 5 ngón', detail: 'Ấm lòng bàn tay, tiện bấm điện thoại mọi lúc.', emoji: '🧤' },
  { id: 'cd-31', name: 'Thảm chùi chân phát nhạc khi dẫm lên', detail: 'Mỗi bước chân vào nhà đều có tiếng vỗ tay cổ vũ.', emoji: '🎶' },
  { id: 'cd-32', name: 'Ống hút dài 1 mét rưỡi', detail: 'Uống trà sữa từ bàn bên cạnh mà không cần đứng dậy.', emoji: '🧋' },
  { id: 'cd-33', name: 'Chiếc túi không có dây kéo lẫn quai cầm', detail: 'Thiết kế tối giản tuyệt đối, ôm vào lòng là chuẩn bài.', emoji: '👜' },
  { id: 'cd-34', name: 'Cân sức khỏe luôn trừ bớt 5 ký', detail: 'Đứng lên lúc nào cũng thấy đời tươi đẹp hơn.', emoji: '⚖️' },
  { id: 'cd-35', name: 'Bình tưới cây có vòi quay ngược vào người cầm', detail: 'Vừa tưới cây vừa làm mát cho chủ nhân.', emoji: '🪴' },
  { id: 'cd-36', name: 'Hộp cơm trưa mở bằng mật khẩu 12 chữ số', detail: 'Chống bạn bè ăn ké tuyệt đối, đói quá thì hơi run tay.', emoji: '🍱' },
  { id: 'cd-37', name: 'Nến thơm mùi xăng xe máy', detail: 'Thắp trong phòng ngủ cho ai hay nhớ cảm giác đi phượt.', emoji: '🕯️' },
  { id: 'cd-38', name: 'Đôi đũa một chiếc dài gấp đôi chiếc kia', detail: 'Gắp đồ ăn ở xa cực tiện, mỗi tội hơi khó kẹp đậu phộng.', emoji: '🥢' },
  { id: 'cd-39', name: 'Mũ lưỡi trai có lưỡi ở phía sau', detail: 'Chống nắng gáy xuất sắc, nhìn cực kỳ cá tính.', emoji: '🧢' },
  { id: 'cd-40', name: 'Lều cắm trại vừa đúng 1 con mèo', detail: 'Gấp lại siêu gọn, bỏ vừa túi quần.', emoji: '⛺' },
  { id: 'cd-41', name: 'Bàn phím không có phím cách (Space)', detail: 'Nhắn tin siêu nhanh vì không tốn công tách chữ.', emoji: '⌨️' },
  { id: 'cd-42', name: 'Cốc cà phê tự rung nhẹ mỗi 10 giây', detail: 'Khỏi cần thìa khuấy đường, chỉ hơi hồi hộp khi cầm.', emoji: '☕' },
  { id: 'cd-43', name: 'Khăn choàng cổ dài 5 mét', detail: 'Quấn được cho cả nhóm 4 người đi dạo cùng lúc.', emoji: '🧣' },
  { id: 'cd-44', name: 'Đèn ngủ chỉ sáng khi phòng đang sáng', detail: 'Hoạt động nhờ cảm biến ánh sáng siêu nhạy.', emoji: '💡' },
  { id: 'cd-45', name: 'Võng dã ngoại chỉ có 1 đầu móc', detail: 'Treo gọn gàng, ngồi đung đưa theo phong cách sáng tạo.', emoji: '🪢' },
  { id: 'cd-46', name: 'Lịch bàn chỉ có toàn ngày Thứ Sáu', detail: 'Nhìn vào bàn làm việc lúc nào cũng thấy sắp cuối tuần.', emoji: '📅' },
  { id: 'cd-47', name: 'Cái loa Bluetooth chỉ phát âm lượng tối đa', detail: 'Không có nút giảm nhỏ, bật lên là cả quán cùng nghe.', emoji: '📢' },
  { id: 'cd-48', name: 'Bình xịt phun sương ra... bong bóng xà phòng', detail: 'Dưỡng ẩm da mặt kết hợp tạo không khí lễ hội.', emoji: '🫧' },
  { id: 'cd-49', name: 'Giày thể thao có đèn nhấp nháy bảy màu ở gót', detail: 'Càng đi nhanh càng sáng rực như sàn nhảy.', emoji: '👟' },
  { id: 'cd-50', name: 'Bộ bài Tây chỉ có toàn lá Át', detail: 'Chia ván nào ai cũng thấy mình đang cầm bài mạnh.', emoji: '🃏' },
  { id: 'cd-51', name: 'Cái kéo cắt giấy nhưng lưỡi bọc xốp mềm', detail: 'An toàn tuyệt đối cho mọi lứa tuổi.', emoji: '✂️' },
  { id: 'cd-52', name: 'Khẩu trang trong suốt có in bộ ria mép', detail: 'Che bụi đầy đủ mà vẫn giữ nguyên biểu cảm.', emoji: '🥸' },
  { id: 'cd-53', name: 'Chiếc cốc đổi màu khi bạn nói chuyện thật to', detail: 'Càng tám chuyện hăng say cốc càng rực rỡ.', emoji: '🎨' },
  { id: 'cd-54', name: 'Ốp điện thoại hình cục gạch dày 4 cm', detail: 'Rơi từ tầng 2 không vỡ, nhưng không nhét vừa túi quần.', emoji: '📱' },
  { id: 'cd-55', name: 'Chai nước suối hình quả bóng tròn vo', detail: 'Không đặt đứng yên trên bàn được, phải giữ trên tay suốt.', emoji: '🫧' },
  { id: 'cd-56', name: 'Nón lá có gắn gương chiếu hậu hai bên', detail: 'Đi chợ hay đi dạo đều quan sát được ai đang đi sau lưng.', emoji: '👒' },
  { id: 'cd-57', name: 'Bức tranh phong cảnh chỉ vẽ đúng một chấm nhỏ', detail: 'Nghệ thuật tối giản, treo góc nào cũng thấy sâu sắc.', emoji: '🖼️' },
  { id: 'cd-58', name: 'Gối cổ bơm hơi có tiếng còi mỗi khi bạn dựa đầu', detail: 'Giúp bạn không bao giờ ngủ quên quá trạm xe.', emoji: '🎺' },
  { id: 'cd-59', name: 'Hộp khăn giấy rút 1 tờ kéo theo cả 10 tờ', detail: 'Dành cho người thích hào phóng với bạn bè cùng bàn.', emoji: '🧻' },
  { id: 'cd-60', name: 'Chiếc nhẫn mở nắp chai có gắn la bàn', detail: 'Vừa khui nước ngọt vừa chỉ hướng đi ăn khuya.', emoji: '🧭' },
];

export const CHOT_DON_SITUATIONS: string[] = [
  'Bạn sắp đi Đà Lạt 3 ngày 2 đêm cùng nhóm bạn thân.',
  'Bạn chuẩn bị đi cắm trại qua đêm trên đồi thông.',
  'Bạn đang tìm quà sinh nhật bất ngờ cho đứa bạn thân khó tính.',
  'Bạn sắp lên chuyến xe khách đêm kéo dài 8 tiếng.',
  'Bạn mới chuyển tới phòng trọ mới chỉ rộng 12 mét vuông.',
  'Bạn chuẩn bị đi phỏng vấn xin việc ở một công ty sáng tạo.',
  'Bạn sắp đi biển cùng cả hội và chỉ mang đúng một chiếc balo nhỏ.',
  'Bạn là người giữ quỹ chuyến đi nên tính toán cực kỳ kỹ lưỡng.',
  'Bạn đang ngồi quán cà phê làm việc nhưng xung quanh khá ồn.',
  'Bạn sắp đi hẹn hò lần đầu nên muốn gây ấn tượng thật tinh tế.',
  'Bạn đang đi chợ đêm và chỉ còn đúng 100 ngàn trong ví.',
  'Bạn chuẩn bị đi leo núi săn mây lúc 4 giờ sáng.',
  'Bạn là chủ một quán cà phê nhỏ đang tìm đồ trang trí hút khách.',
  'Bạn hay bị mất đồ lặt vặt mỗi khi đi du lịch xa.',
  'Bạn sắp đi tàu hỏa xuyên Việt cùng gia đình.',
  'Bạn đang sống tối giản, phòng chỉ giữ đúng những món thật sự đáng tiền.',
  'Bạn chuẩn bị tổ chức buổi tiệc sinh nhật tại homestay cho 10 người.',
  'Bạn là người hay ngủ quên nên lúc nào cũng trễ giờ hẹn của hội.',
  'Bạn sắp đi công tác 4 ngày và cực ghét ký gửi hành lý.',
  'Bạn thích chụp ảnh sống ảo nên món gì cũng phải lên hình đẹp.',
  'Bạn đang tìm món quà tặng sếp nhân dịp chuyển phòng làm việc.',
  'Bạn vừa nhận lương đầu tháng nên rất muốn tự thưởng cho bản thân.',
  'Bạn sắp tham gia một lễ hội âm nhạc ngoài trời kéo dài cả ngày.',
  'Bạn là người cực kỳ sợ nóng nhưng lại thích đi chơi buổi trưa.',
  'Bạn hay làm việc khuya ở nhà và thích những món đồ vui mắt.',
  'Bạn sắp đi thăm nhà người yêu lần đầu nên hơi hồi hộp.',
  'Bạn đang tìm đồ mang đi picnic cuối tuần ở công viên.',
  'Bạn là người siêu thực tế, không bao giờ mua đồ chỉ vì đẹp.',
  'Bạn sắp đi phượt xe máy đường đèo cùng bạn bè.',
  'Bạn đang muốn cai điện thoại để nói chuyện với bạn bè nhiều hơn.',
];

export const CHOT_DON_REQUIREMENTS: string[] = [
  'Chỉ mua nếu người bán chứng minh được món này có ít nhất 2 công dụng khác nhau.',
  'Chỉ mua nếu món này gọn nhẹ, không gây cồng kềnh khi mang theo.',
  'Chỉ mua nếu người bán kể được một tình huống hài hước có thể dùng món này ngay hôm nay.',
  'Chỉ mua nếu món này dùng được cho cả nhóm bạn chứ không chỉ một mình.',
  'Chỉ mua nếu người bán giải thích được khuyết điểm của nó thực ra lại là ưu điểm.',
  'Chỉ mua nếu món này giúp bạn tiết kiệm thời gian mỗi sáng.',
  'Chỉ mua nếu người bán ra được một mức giá nghe thật hợp lý kèm quà tặng thêm.',
  'Chỉ mua nếu món này có thể dùng để chụp ảnh “sống ảo” cực chất.',
  'Chỉ mua nếu người bán cam kết được chính sách bảo hành nghe cực thuyết phục.',
  'Chỉ mua nếu món này giúp bạn làm quen hoặc bắt chuyện với người lạ dễ hơn.',
  'Chỉ mua nếu món này dùng được cả lúc trời nắng lẫn trời mưa.',
  'Chỉ mua nếu người bán nghĩ ra một cái tên sang chảnh hơn cho món hàng.',
  'Chỉ mua nếu món này không cần dùng điện hay pin vẫn xài ngon.',
  'Chỉ mua nếu món này làm quà tặng mà người nhận không giận.',
  'Chỉ mua nếu người bán tự tin diễn tả cách cầm/dùng nó ngay tại bàn.',
  'Chỉ mua nếu món này giúp buổi tụ tập của cả hội vui hơn rõ rệt.',
  'Chỉ mua nếu người bán trả lời trôi chảy câu hỏi “Nhỡ nó hỏng giữa chừng thì sao?”.',
  'Chỉ mua nếu món này hợp dùng vào buổi tối hoặc lúc đi chơi khuya.',
  'Chỉ mua nếu người bán tìm được điểm khiến món này hơn hẳn đồ bình thường.',
  'Chỉ mua nếu món này mang lên máy bay hoặc xe khách mà không ai thấy kỳ.',
  'Chỉ mua nếu người bán thuyết phục được bạn rằng mua hôm nay lời hơn ngày mai.',
  'Chỉ mua nếu món này giúp bạn đỡ ngại trong tình huống khó xử.',
  'Chỉ mua nếu người bán đưa ra được 1 lý do khiến đứa bạn thân của bạn cũng sẽ ghen tị.',
  'Chỉ mua nếu món này dễ vệ sinh hoặc không cần chăm sóc cầu kỳ.',
  'Chỉ mua nếu người bán dùng được ít nhất một câu ví von thật duyên dáng.',
  'Chỉ mua nếu món này có thể biến thành đồ trang trí khi không dùng tới.',
  'Chỉ mua nếu người bán không tỏ ra bối rối khi bạn chê thẳng khuyết điểm của nó.',
  'Chỉ mua nếu món này hợp với người hay quên hoặc hậu đậu.',
  'Chỉ mua nếu người bán nghĩ ra một công dụng bí mật không ai ngờ tới.',
  'Chỉ mua nếu món này nghe xong khiến ít nhất một người trên bàn bật cười.',
];

export type ChotDonPhase =
  | 'ASSIGN_ROLES'
  | 'PREPARE'
  | 'PITCH'
  | 'GRILL'
  | 'BUY_DECISION'
  | 'AUDIENCE_VOTE'
  | 'REVEAL'
  | 'GAME_OVER';

export type AudienceVoteScore = 0 | 1 | 2;
export type BuyerDecision = 'buy' | 'pass';

export interface ChotDonTurnRecord {
  turnIndex: number;
  turnId: string;
  sellerId: string;
  buyerId: string;
  item: ChotDonItem;
  buyerSituation: string;
  buyerRequirement: string;
  buyerDecision: BuyerDecision | null;
  votes: Record<string, AudienceVoteScore>;
  score: number | null; // 0-100, null if cancelled
  outcome: 'completed' | 'cancelled';
  cancelReason?: string;
}

export interface ChotDonData {
  matchId: string;
  turnOrder: string[];
  turnIndex: number;
  turnId: string;
  sellerId: string;
  buyerId: string;
  currentItem: ChotDonItem;
  buyerSituation: string;
  buyerRequirement: string;
  usedItemIds: string[];
  usedSituationIndices: number[];
  usedRequirementIndices: number[];
  /** Hai vai chính bấm Đã đọc vai ở ASSIGN_ROLES */
  roleReadyIds: string[];
  /** Hai vai chính bấm Xong sớm ở PREPARE */
  prepareReadyIds: string[];
  /** Hai vai chính bấm Xong hỏi xoáy ở GRILL (cần CẢ HAI mới qua sớm) */
  grillReadyIds: string[];
  /** Quyết định của người mua (giấu kín tới REVEAL) */
  buyerDecision: BuyerDecision | null;
  /** Phiếu chấm điểm của khán giả (0 | 1 | 2) */
  audienceVotes: Record<string, AudienceVoteScore>;
  /** Điểm của từng người bán (0–100) */
  scores: Record<string, number>;
  /** Lịch sử các gian hàng đã chơi */
  history: ChotDonTurnRecord[];
  /** Tạm dừng do 1 hoặc cả 2 vai chính mất kết nối (dùng chung game.pausedRemainingMs với tạm dừng thủ công) */
  disconnectPause: {
    disconnectedPlayerIds: string[];
    startedAt: number;
    graceEndsAt: number;
  } | null;
  /** Cấu hình thời gian (ms) */
  prepareSeconds: number;
  pitchSeconds: number;
  grillSeconds: number;
  buySeconds: number;
  voteSeconds: number;
  /** Chống xử lý trùng actionId */
  processedActionIds: string[];
  /** Thông báo ngắn gần nhất */
  lastNotice: string | null;
}

const DISCONNECT_GRACE_MS = 25_000;
const MAX_ACTION_IDS = 120;

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawUniqueItem(usedIds: string[]): ChotDonItem {
  let pool = CHOT_DON_ITEMS.filter((it) => !usedIds.includes(it.id));
  if (pool.length === 0) {
    usedIds.length = 0;
    pool = CHOT_DON_ITEMS;
  }
  const picked = pool[Math.floor(Math.random() * pool.length)];
  usedIds.push(picked.id);
  return picked;
}

function drawUniqueIndex(total: number, used: number[]): number {
  const candidates: number[] = [];
  for (let i = 0; i < total; i++) {
    if (!used.includes(i)) candidates.push(i);
  }
  if (candidates.length === 0) {
    used.length = 0;
    for (let i = 0; i < total; i++) candidates.push(i);
  }
  const picked = candidates[Math.floor(Math.random() * candidates.length)];
  used.push(picked);
  return picked;
}

function recordActionId(d: ChotDonData, actionId?: string): boolean {
  if (!actionId || typeof actionId !== 'string') return true;
  if (d.processedActionIds.includes(actionId)) return false;
  d.processedActionIds.push(actionId);
  if (d.processedActionIds.length > MAX_ACTION_IDS) {
    d.processedActionIds.splice(0, d.processedActionIds.length - MAX_ACTION_IDS);
  }
  return true;
}

function getEligibleAudienceIds(room: RoomInternal, d: ChotDonData): string[] {
  return room.players
    .filter(
      (p) =>
        p.connected &&
        p.participating &&
        p.id !== d.sellerId &&
        p.id !== d.buyerId
    )
    .map((p) => p.id);
}

function setupTurn(
  d: ChotDonData,
  game: GenericGameInternalState,
  turnIndex: number,
  overrideBuyerId?: string
): void {
  const n = d.turnOrder.length;
  d.turnIndex = turnIndex;
  d.turnId = `${d.matchId}:t${turnIndex}`;
  d.sellerId = d.turnOrder[turnIndex];
  d.buyerId = overrideBuyerId ?? d.turnOrder[(turnIndex + 1) % n];
  d.currentItem = drawUniqueItem(d.usedItemIds);
  const sitIdx = drawUniqueIndex(CHOT_DON_SITUATIONS.length, d.usedSituationIndices);
  const reqIdx = drawUniqueIndex(CHOT_DON_REQUIREMENTS.length, d.usedRequirementIndices);
  d.buyerSituation = CHOT_DON_SITUATIONS[sitIdx];
  d.buyerRequirement = CHOT_DON_REQUIREMENTS[reqIdx];
  d.roleReadyIds = [];
  d.prepareReadyIds = [];
  d.grillReadyIds = [];
  d.buyerDecision = null;
  d.audienceVotes = {};
  d.disconnectPause = null;
  d.lastNotice = null;
  game.phase = 'ASSIGN_ROLES';
  game.endsAt = null;
  game.paused = false;
  game.pausedRemainingMs = null;
}

function computeAudienceScore(votes: Record<string, AudienceVoteScore>): number {
  const vals = Object.values(votes);
  if (vals.length === 0) return 0;
  const avg = vals.reduce<number>((sum, v) => sum + v, 0) / vals.length;
  return Math.round(avg * 50); // 0..100
}

function finalizeReveal(d: ChotDonData, game: GenericGameInternalState): void {
  const turnScore = computeAudienceScore(d.audienceVotes);
  d.scores[d.sellerId] = turnScore;
  const record: ChotDonTurnRecord = {
    turnIndex: d.turnIndex,
    turnId: d.turnId,
    sellerId: d.sellerId,
    buyerId: d.buyerId,
    item: d.currentItem,
    buyerSituation: d.buyerSituation,
    buyerRequirement: d.buyerRequirement,
    buyerDecision: d.buyerDecision ?? 'pass',
    votes: { ...d.audienceVotes },
    score: turnScore,
    outcome: 'completed',
  };
  d.history.push(record);
  game.phase = 'REVEAL';
  game.endsAt = null;
  d.disconnectPause = null;
}

function cancelCurrentTurn(
  room: RoomInternal,
  d: ChotDonData,
  game: GenericGameInternalState,
  reason: string
): void {
  const record: ChotDonTurnRecord = {
    turnIndex: d.turnIndex,
    turnId: d.turnId,
    sellerId: d.sellerId,
    buyerId: d.buyerId,
    item: d.currentItem,
    buyerSituation: d.buyerSituation,
    buyerRequirement: d.buyerRequirement,
    buyerDecision: null,
    votes: {},
    score: null,
    outcome: 'cancelled',
    cancelReason: reason,
  };
  d.history.push(record);
  d.disconnectPause = null;
  d.lastNotice = reason;

  // Tìm lượt kế tiếp hợp lệ (còn đủ người bán & mua đang ở trong phòng)
  const activeIds = new Set(room.players.filter((p) => p.participating).map((p) => p.id));
  if (activeIds.size < 3) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    return;
  }

  advanceToNextValidTurn(room, d, game);
}

function advanceToNextValidTurn(
  room: RoomInternal,
  d: ChotDonData,
  game: GenericGameInternalState
): void {
  const inRoomIds = new Set(room.players.filter((p) => p.participating).map((p) => p.id));
  const n = d.turnOrder.length;
  let nextIdx = d.turnIndex + 1;
  while (nextIdx < n) {
    const seller = d.turnOrder[nextIdx];
    if (inRoomIds.has(seller)) {
      // Tìm người mua còn trong phòng gần nhất phía sau seller (không để seller mất oan lượt bán nếu người mua kế tiếp rời phòng!)
      let buyer: string | null = null;
      for (let step = 1; step < n; step++) {
        const cand = d.turnOrder[(nextIdx + step) % n];
        if (cand !== seller && inRoomIds.has(cand)) {
          buyer = cand;
          break;
        }
      }
      if (buyer) {
        setupTurn(d, game, nextIdx, buyer);
        return;
      }
    }
    nextIdx += 1;
  }
  game.phase = 'GAME_OVER';
  game.endsAt = null;
}

export function skipChotDonStuckTurn(room: RoomInternal): void {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as ChotDonData;
  if (game.phase === 'REVEAL') {
    advanceToNextValidTurn(room, d, game);
  } else {
    cancelCurrentTurn(room, d, game, 'Chủ phòng đã bỏ qua lượt bị kẹt (không phạt điểm).');
  }
}

export function createChotDonState(room: RoomInternal): GenericGameInternalState {
  const participants = shuffle(
    room.players.filter((p) => p.participating && p.connected).map((p) => p.id)
  );
  const matchId = `cd-${crypto.randomBytes(4).toString('hex')}`;
  const settings = room.gameSettingsByGame?.['chot-don-cai-nay'] ?? {};
  const pitchSec = settings.turnSeconds && settings.turnSeconds >= 15 && settings.turnSeconds <= 60
    ? settings.turnSeconds
    : 30;

  const scores: Record<string, number> = {};
  for (const id of participants) scores[id] = 0;

  const data: ChotDonData = {
    matchId,
    turnOrder: participants,
    turnIndex: 0,
    turnId: `${matchId}:t0`,
    sellerId: participants[0],
    buyerId: participants[1 % participants.length],
    currentItem: CHOT_DON_ITEMS[0],
    buyerSituation: CHOT_DON_SITUATIONS[0],
    buyerRequirement: CHOT_DON_REQUIREMENTS[0],
    usedItemIds: [],
    usedSituationIndices: [],
    usedRequirementIndices: [],
    roleReadyIds: [],
    prepareReadyIds: [],
    grillReadyIds: [],
    buyerDecision: null,
    audienceVotes: {},
    scores,
    history: [],
    disconnectPause: null,
    prepareSeconds: 15,
    pitchSeconds: pitchSec,
    grillSeconds: pitchSec,
    buySeconds: 10,
    voteSeconds: 15,
    processedActionIds: [],
    lastNotice: null,
  };

  const game: GenericGameInternalState = {
    gameId: 'chot-don-cai-nay',
    phase: 'ASSIGN_ROLES',
    endsAt: null,
    paused: false,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, any>,
  };

  setupTurn(data, game, 0);
  return game;
}

export function handleChotDonAction(
  room: RoomInternal,
  playerId: string,
  actionType: string,
  payload?: Record<string, any>
): { ok: true; toast?: string } | { ok: false; code: string; message: string } {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay') {
    return { ok: false, code: 'NO_GAME', message: 'Chưa vào trò Chốt Đơn Cái Này!.' };
  }
  const d = game.data as unknown as ChotDonData;
  const isHost = room.hostId === playerId;
  const now = Date.now();

  // Bắt buộc có matchId hợp lệ cho mọi thao tác
  if (typeof payload?.matchId !== 'string' || payload.matchId !== d.matchId) {
    return { ok: false, code: 'STALE_MATCH', message: 'Thiếu hoặc sai mã ván hiện tại.' };
  }
  // Bắt buộc có turnId hợp lệ cho mọi thao tác trong lượt (trừ new_round)
  if (actionType !== 'new_round') {
    if (typeof payload?.turnId !== 'string' || payload.turnId !== d.turnId) {
      return { ok: false, code: 'STALE_TURN', message: 'Thiếu hoặc sai mã lượt hiện tại.' };
    }
  }
  if (!recordActionId(d, payload?.actionId)) {
    return { ok: true }; // Idempotent: đã xử lý rồi
  }

  if (d.disconnectPause && actionType !== 'cancel_paused_turn') {
    return {
      ok: false,
      code: 'PAUSED_DISCONNECT',
      message: 'Đang tạm dừng chờ vai chính kết nối lại.',
    };
  }

  switch (actionType) {
    case 'ready_role': {
      if (game.phase !== 'ASSIGN_ROLES') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở bước nhận vai.' };
      }
      if (playerId !== d.sellerId && playerId !== d.buyerId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người bán và người mua mới bấm Đã đọc vai.' };
      }
      if (!d.roleReadyIds.includes(playerId)) {
        d.roleReadyIds.push(playerId);
      }
      if (d.roleReadyIds.includes(d.sellerId) && d.roleReadyIds.includes(d.buyerId)) {
        game.phase = 'PREPARE';
        game.endsAt = now + d.prepareSeconds * 1000;
        return { ok: true, toast: 'Hai vai đã nhận — bắt đầu chuẩn bị!' };
      }
      return { ok: true };
    }

    case 'ready_early': {
      if (game.phase !== 'PREPARE') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở bước chuẩn bị.' };
      }
      if (playerId !== d.sellerId && playerId !== d.buyerId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người bán và người mua mới bấm Xong sớm.' };
      }
      if (!d.prepareReadyIds.includes(playerId)) {
        d.prepareReadyIds.push(playerId);
      }
      if (d.prepareReadyIds.includes(d.sellerId) && d.prepareReadyIds.includes(d.buyerId)) {
        game.phase = 'PITCH';
        game.endsAt = now + d.pitchSeconds * 1000;
        return { ok: true, toast: 'Mở quầy! Tới lượt người bán quảng cáo.' };
      }
      return { ok: true };
    }

    case 'finish_pitch': {
      if (game.phase !== 'PITCH') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở bước quảng cáo.' };
      }
      if (playerId !== d.sellerId && !isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người bán mới kết thúc phần quảng cáo sớm.' };
      }
      game.phase = 'GRILL';
      game.endsAt = now + d.grillSeconds * 1000;
      return { ok: true, toast: 'Tới màn hỏi xoáy giữa người mua và người bán!' };
    }

    case 'finish_grill': {
      if (game.phase !== 'GRILL') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Không ở bước hỏi xoáy.' };
      }
      if (playerId !== d.sellerId && playerId !== d.buyerId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người bán và người mua mới xác nhận xong phần hỏi xoáy.' };
      }
      if (!d.grillReadyIds.includes(playerId)) {
        d.grillReadyIds.push(playerId);
      }
      // Không tự tua phần hỏi xoáy khi chỉ một người bấm — phải đủ CẢ HAI
      if (d.grillReadyIds.includes(d.sellerId) && d.grillReadyIds.includes(d.buyerId)) {
        game.phase = 'BUY_DECISION';
        game.endsAt = now + d.buySeconds * 1000;
        return { ok: true, toast: 'Hết hỏi xoáy — chờ người mua chốt đơn kín!' };
      }
      return { ok: true };
    }

    case 'buyer_decide': {
      if (game.phase !== 'BUY_DECISION') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Chưa tới lúc người mua chốt quyết định.' };
      }
      if (playerId !== d.buyerId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ người mua lượt này mới được chốt.' };
      }
      if (game.endsAt !== null && now > game.endsAt) {
        return { ok: false, code: 'TIMEOUT', message: 'Đã hết giờ chốt mua.' };
      }
      const decision = payload?.decision as BuyerDecision;
      if (decision !== 'buy' && decision !== 'pass') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn không hợp lệ.' };
      }
      d.buyerDecision = decision;
      game.phase = 'AUDIENCE_VOTE';
      game.endsAt = now + d.voteSeconds * 1000;
      return { ok: true, toast: 'Người mua đã chốt kín! Mời khán giả bình chọn.' };
    }

    case 'audience_vote': {
      if (game.phase !== 'AUDIENCE_VOTE') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Chưa mở bình chọn khán giả.' };
      }
      if (game.endsAt !== null && now > game.endsAt) {
        return { ok: false, code: 'TIMEOUT', message: 'Đã hết giờ bình chọn.' };
      }
      if (playerId === d.sellerId || playerId === d.buyerId) {
        return { ok: false, code: 'FORBIDDEN', message: 'Người bán và người mua không được bình chọn.' };
      }
      const player = room.players.find((p) => p.id === playerId);
      if (!player || !player.participating) {
        return { ok: false, code: 'SPECTATOR', message: 'Bạn vào giữa ván nên xem lượt này, tham gia đầy đủ từ ván sau nha.' };
      }
      if (d.audienceVotes[playerId] !== undefined) {
        return { ok: false, code: 'ALREADY_VOTED', message: 'Bạn đã gửi bình chọn cho gian hàng này rồi.' };
      }
      const vote = payload?.score;
      if (vote !== 0 && vote !== 1 && vote !== 2) {
        return { ok: false, code: 'INVALID_INPUT', message: 'Mức bình chọn phải là 0, 1 hoặc 2.' };
      }
      d.audienceVotes[playerId] = vote;

      const eligible = getEligibleAudienceIds(room, d);
      if (eligible.length > 0 && eligible.every((id) => d.audienceVotes[id] !== undefined)) {
        finalizeReveal(d, game);
        return { ok: true, toast: 'Cả hội đã chấm xong — khui kết quả!' };
      }
      return { ok: true };
    }

    case 'next_turn': {
      if (game.phase !== 'REVEAL') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Chưa tới lúc chuyển gian hàng.' };
      }
      if (!isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chờ chủ phòng mở gian hàng tiếp theo nha.' };
      }
      advanceToNextValidTurn(room, d, game);
      return { ok: true };
    }

    case 'cancel_paused_turn': {
      if (!isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới được bỏ qua lượt đang tạm dừng.' };
      }
      if (!d.disconnectPause) {
        return { ok: false, code: 'NOT_PAUSED', message: 'Lượt hiện tại không bị tạm dừng.' };
      }
      cancelCurrentTurn(room, d, game, 'Vai chính chưa kịp quay lại — hủy lượt này (không phạt điểm).');
      return { ok: true, toast: 'Đã hủy lượt lỗi mạng và sang gian hàng tiếp theo.' };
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
      room.game = createChotDonState(room);
      return { ok: true, toast: 'Mở ván Chốt Đơn Cái Này! mới!' };
    }

    default:
      return { ok: false, code: 'UNKNOWN_ACTION', message: 'Hành động không hỗ trợ.' };
  }
}

export function tickChotDonTimer(room: RoomInternal, now: number): string | null {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay' || game.phase === 'GAME_OVER') return null;
  const d = game.data as unknown as ChotDonData;

  // 1. Kiểm tra hết thời gian chờ vai chính mất kết nối
  if (d.disconnectPause && now >= d.disconnectPause.graceEndsAt) {
    const missingNames = d.disconnectPause.disconnectedPlayerIds
      .map((pid) => room.players.find((p) => p.id === pid)?.name ?? 'Vai chính')
      .join(' & ');
    const label = missingNames || 'Vai chính';
    cancelCurrentTurn(
      room,
      d,
      game,
      `${label} mất kết nối quá lâu — hủy lượt này (không chấm 0 điểm).`
    );
    return `${label} chưa quay lại — đã hủy lượt và chuyển sang gian hàng tiếp theo.`;
  }

  if (game.paused || d.disconnectPause || game.endsAt === null || now < game.endsAt) {
    return null;
  }

  switch (game.phase as ChotDonPhase) {
    case 'PREPARE':
      game.phase = 'PITCH';
      game.endsAt = now + d.pitchSeconds * 1000;
      return 'Hết giờ chuẩn bị — bắt đầu quảng cáo!';
    case 'PITCH':
      game.phase = 'GRILL';
      game.endsAt = now + d.grillSeconds * 1000;
      return 'Hết giờ quảng cáo — tới màn hỏi xoáy!';
    case 'GRILL':
      game.phase = 'BUY_DECISION';
      game.endsAt = now + d.buySeconds * 1000;
      return 'Hết giờ hỏi xoáy — người mua chốt kín!';
    case 'BUY_DECISION':
      if (d.buyerDecision === null) {
        d.buyerDecision = 'pass';
      }
      game.phase = 'AUDIENCE_VOTE';
      game.endsAt = now + d.voteSeconds * 1000;
      return 'Tới lượt khán giả bình chọn!';
    case 'AUDIENCE_VOTE':
      finalizeReveal(d, game);
      return 'Hết giờ bình chọn — khui kết quả!';
    default:
      return null;
  }
}

export function handleChotDonPlayerDisconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay') return false;
  if (game.phase === 'REVEAL' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as ChotDonData;
  if (playerId !== d.sellerId && playerId !== d.buyerId) return false;

  const now = Date.now();
  if (d.disconnectPause) {
    if (!d.disconnectPause.disconnectedPlayerIds.includes(playerId)) {
      d.disconnectPause.disconnectedPlayerIds.push(playerId);
    }
    return true;
  }

  // Chỉ ghi nhận thời gian còn lại nếu đồng hồ đang chạy (không ghi đè khi đã tạm dừng thủ công)
  if (game.endsAt !== null) {
    game.pausedRemainingMs = Math.max(1000, game.endsAt - now);
    game.endsAt = null;
  }
  d.disconnectPause = {
    disconnectedPlayerIds: [playerId],
    startedAt: now,
    graceEndsAt: now + DISCONNECT_GRACE_MS,
  };
  return true;
}

export function handleChotDonPlayerReconnect(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay') return false;
  const d = game.data as unknown as ChotDonData;
  if (!d.disconnectPause) return false;
  if (!d.disconnectPause.disconnectedPlayerIds.includes(playerId)) return false;

  d.disconnectPause.disconnectedPlayerIds = d.disconnectPause.disconnectedPlayerIds.filter(
    (id) => id !== playerId
  );

  // Chỉ gỡ trạng thái chờ kết nối khi CẢ HAI vai chính đều đã quay lại
  if (d.disconnectPause.disconnectedPlayerIds.length > 0) {
    return true;
  }

  d.disconnectPause = null;
  // Chỉ khởi động lại đồng hồ khi KHÔNG còn lý do tạm dừng nào (cũng không bị pause thủ công)
  if (!game.paused && game.pausedRemainingMs !== null) {
    game.endsAt = Date.now() + game.pausedRemainingMs;
    game.pausedRemainingMs = null;
  }
  return true;
}

export function handleChotDonPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'chot-don-cai-nay' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as ChotDonData;

  const activeCount = room.players.filter((p) => p.participating).length;
  if (activeCount < 3) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.disconnectPause = null;
    return false;
  }

  // Nếu vai chính rời hẳn trong lúc lượt đang chạy -> hủy lượt, không phạt 0
  if (
    (playerId === d.sellerId || playerId === d.buyerId) &&
    game.phase !== 'REVEAL'
  ) {
    cancelCurrentTurn(room, d, game, 'Vai chính đã rời phòng — hủy lượt này (không phạt điểm).');
    return false;
  }

  // Nếu khán giả rời trong lúc AUDIENCE_VOTE -> kiểm tra xem số còn lại đã vote hết chưa
  if (game.phase === 'AUDIENCE_VOTE') {
    delete d.audienceVotes[playerId];
    const eligible = getEligibleAudienceIds(room, d);
    if (eligible.length > 0 && eligible.every((id) => d.audienceVotes[id] !== undefined)) {
      finalizeReveal(d, game);
    }
  }

  return false;
}

export function buildChotDonView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, any>; private: Record<string, any> } {
  const d = game.data as unknown as ChotDonData;
  const isRevealOrEnd = game.phase === 'REVEAL' || game.phase === 'GAME_OVER';
  const isSeller = viewerId === d.sellerId;
  const isBuyer = viewerId === d.buyerId;
  const viewer = room.players.find((p) => p.id === viewerId);
  const eligibleAudience = getEligibleAudienceIds(room, d);

  // Xếp hạng có đồng hạng
  const sortedEntries = d.turnOrder
    .filter((id) => d.scores[id] !== undefined)
    .map((id) => ({ playerId: id, score: d.scores[id] ?? 0 }))
    .sort((a, b) => b.score - a.score);
  const leaderboard: Array<{ playerId: string; score: number; rank: number }> = [];
  let prevScore: number | null = null;
  let currentRank = 0;
  sortedEntries.forEach((entry, idx) => {
    if (prevScore === null || entry.score < prevScore) {
      currentRank = idx + 1;
      prevScore = entry.score;
    }
    leaderboard.push({ ...entry, rank: currentRank });
  });

  const voteCounts = { 0: 0, 1: 0, 2: 0 };
  if (isRevealOrEnd) {
    for (const v of Object.values(d.audienceVotes)) {
      voteCounts[v] += 1;
    }
  }

  const latestRecord = d.history.length > 0 ? d.history[d.history.length - 1] : null;

  return {
    public: {
      gameId: 'chot-don-cai-nay',
      matchId: d.matchId,
      turnId: d.turnId,
      phase: game.phase,
      round: d.turnIndex + 1,
      totalRounds: d.turnOrder.length,
      endsAt: game.endsAt,
      serverNow: Date.now(),
      paused: game.paused,
      sellerId: d.sellerId,
      buyerId: d.buyerId,
      item: d.currentItem,
      buyerSituation: d.buyerSituation,
      /** CHỈ lộ yêu cầu bí mật & quyết định mua khi đã sang REVEAL / GAME_OVER */
      buyerRequirement: isRevealOrEnd ? d.buyerRequirement : null,
      buyerDecision: isRevealOrEnd ? d.buyerDecision : null,
      roleReadyIds: d.roleReadyIds,
      prepareReadyIds: d.prepareReadyIds,
      grillReadyIds: d.grillReadyIds,
      votedCount: Object.keys(d.audienceVotes).length,
      eligibleAudienceCount: eligibleAudience.length,
      voteCounts: isRevealOrEnd ? voteCounts : null,
      latestTurnScore:
        game.phase === 'REVEAL' && latestRecord && latestRecord.turnId === d.turnId
          ? latestRecord.score
          : null,
      scores: d.scores,
      leaderboard,
      history: d.history,
      disconnectPause: d.disconnectPause
        ? {
            playerId: d.disconnectPause.disconnectedPlayerIds[0] ?? null,
            disconnectedPlayerIds: d.disconnectPause.disconnectedPlayerIds,
            graceEndsAt: d.disconnectPause.graceEndsAt,
          }
        : null,
      lastNotice: d.lastNotice,
    },
    private: {
      role: isSeller ? 'seller' : isBuyer ? 'buyer' : viewer?.participating ? 'audience' : 'spectator',
      /** Yêu cầu bí mật CHỈ gửi riêng cho người mua (hoặc khi đã REVEAL) */
      buyerRequirement: isBuyer || isRevealOrEnd ? d.buyerRequirement : null,
      myBuyerDecision: isBuyer ? d.buyerDecision : null,
      myVote: d.audienceVotes[viewerId] ?? null,
      canVote:
        game.phase === 'AUDIENCE_VOTE' &&
        !isSeller &&
        !isBuyer &&
        Boolean(viewer?.participating) &&
        d.audienceVotes[viewerId] === undefined,
    },
  };
}
