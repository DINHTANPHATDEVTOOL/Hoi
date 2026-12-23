import crypto from 'node:crypto';
import type { GenericGameInternalState, RoomInternal } from './types.js';

/**
 * 🤫 NHIỆM VỤ TRONG BÀN — Trò nhiệm vụ bí mật khi đang trò chuyện (15–30 phút, 4–12 người).
 * - 80 nhiệm vụ đã duyệt (không rượu bia, không chi tiền, không đụng chạm, không lấy điện thoại).
 * - Mỗi người giữ 1 nhiệm vụ bí mật tại một thời điểm, không gửi nhiệm vụ của người khác qua snapshot.
 * - Cooldown 20s sau khi nhận nhiệm vụ mới; 1 lần đổi miễn phí/ván; tối đa 1 yêu cầu chờ xác nhận/người.
 * - Xác nhận nguyên tử: mỗi yêu cầu chỉ xử lý đúng 1 lần, 2 người bấm cùng lúc không cộng điểm 2 lần.
 * - Hết giờ: còn yêu cầu đang chờ -> gia hạn tối đa 20s (ENDING_GRACE) rồi chốt & khui nhiệm vụ chưa xong.
 */

export type MissionCategory = 'quote' | 'story' | 'action';
export type MissionDifficulty = 'easy' | 'medium';

export interface TableMission {
  id: string;
  prompt: string;
  condition: string;
  confirmQuestion: string; // dùng {claimant}
  requiredConfirmers: 1 | 2;
  category: MissionCategory;
  difficulty: MissionDifficulty;
  minPlayers: number;
  conflictGroup?: string;
}

const COND_QUOTE = 'Không được nhờ họ đọc nguyên văn câu đó hay cho xem màn hình nhiệm vụ.';
const COND_STORY = 'Họ phải tự kể một cách tự nhiên trong cuộc trò chuyện, không lộ nhiệm vụ.';
const COND_ACTION = 'Họ phải làm một cách tự nhiên, không được yêu cầu thẳng hay cho xem điện thoại.';

export const TABLE_MISSIONS: TableMission[] = [
  // --- NHÓM KÉO CÂU NÓI (30 nhiệm vụ) ---
  { id: 'nv-01', prompt: 'Khiến một người khác nói “Ủa, thật hả?” (hoặc “Thiệt hả?”)', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Ủa, thật hả?” (hoặc “Thiệt hả?”) khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4, conflictGroup: 'q-thatha' },
  { id: 'nv-02', prompt: 'Khiến một người khác hỏi bạn “Sao lại vậy?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi {claimant} “Sao lại vậy?” không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4, conflictGroup: 'q-saovay' },
  { id: 'nv-03', prompt: 'Khiến một người khác nói “Chắc không đó?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Chắc không đó?” với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-04', prompt: 'Khiến một người khác nói “Hợp lý!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Hợp lý!” trong câu chuyện của {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-05', prompt: 'Khiến một người khác nói “Nghe cũng cuốn” hoặc “Nghe hấp dẫn đó”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa khen ý của {claimant} là nghe cuốn/hấp dẫn không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-06', prompt: 'Khiến một người khác hỏi “Mấy giờ rồi?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi “Mấy giờ rồi?” sau khi nghe {claimant} nói chuyện không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4, conflictGroup: 'q-time' },
  { id: 'nv-07', prompt: 'Khiến một người khác nói “Tao cũng vậy!” (hoặc “Mình cũng vậy!”)', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa đồng tình “Cũng vậy!” với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-08', prompt: 'Khiến một người khác nói “Đùa hoài!” hoặc “Xạo nha!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Đùa hoài!” hoặc “Xạo nha!” với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-09', prompt: 'Khiến một người khác nhắc tới tên thành phố “Đà Lạt”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nhắc tới “Đà Lạt” khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4, conflictGroup: 'q-dalat' },
  { id: 'nv-10', prompt: 'Khiến một người khác nhắc tới món “Trà sữa” hoặc “Cà phê”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nhắc tới trà sữa hoặc cà phê khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-11', prompt: 'Khiến một người khác nói “Thôi bỏ đi!” hoặc “Thôi quên đi!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Thôi bỏ đi / quên đi” với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-12', prompt: 'Khiến một người khác hỏi bạn “Ở đâu vậy?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi {claimant} “Ở đâu vậy?” không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-13', prompt: 'Khiến một người khác nói “Trời ơi!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa thốt lên “Trời ơi!” khi nghe {claimant} kể chuyện không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-14', prompt: 'Khiến một người khác hỏi bạn “Rồi sao nữa?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi {claimant} “Rồi sao nữa?” không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-15', prompt: 'Khiến một người khác nói “Để lần sau đi”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Để lần sau đi” khi bàn chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-16', prompt: 'Khiến một người khác khen thời tiết hôm nay (đẹp, mát, nóng, mưa…)', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nhận xét về thời tiết khi trò chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-17', prompt: 'Khiến một người khác nói “Cũng tùy à”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Cũng tùy” khi trả lời {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-18', prompt: 'Khiến một người khác nói “Quá đỉnh!” hoặc “Đỉnh vậy!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa khen “Quá đỉnh / Đỉnh vậy!” với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-19', prompt: 'Khiến một người khác hỏi “Bao nhiêu tiền?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi {claimant} “Bao nhiêu tiền?” không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-20', prompt: 'Khiến một người khác nói “Nhớ hồi đó…”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Nhớ hồi đó…” khi trò chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-21', prompt: 'Khiến một người khác nói “Không tin nổi!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Không tin nổi!” khi nghe {claimant} nói chuyện không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-22', prompt: 'Khiến một người khác nói “Hơi kỳ nha” hoặc “Lạ vậy”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Hơi kỳ / Lạ vậy” khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-23', prompt: 'Khiến hai người khác cùng đề xuất một món ăn tối nay', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa cùng một người khác đề xuất món ăn khi {claimant} gợi chuyện không?', requiredConfirmers: 2, category: 'quote', difficulty: 'medium', minPlayers: 4, conflictGroup: 'q-food' },
  { id: 'nv-24', prompt: 'Khiến hai người khác cùng đồng ý một địa điểm nên đi chơi sắp tới', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa đồng ý với một địa điểm đi chơi khi {claimant} khơi mào không?', requiredConfirmers: 2, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-25', prompt: 'Khiến một người khác nhắc tới một bộ phim hoặc bài hát cụ thể', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nhắc tên một bộ phim hoặc bài hát khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-26', prompt: 'Khiến một người khác hỏi “Có thật không?”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa hỏi {claimant} “Có thật không?” không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4, conflictGroup: 'q-thatha' },
  { id: 'nv-27', prompt: 'Khiến một người khác nói “Nghe quen quen”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Nghe quen quen” trong câu chuyện của {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-28', prompt: 'Khiến một người khác nói “Chốt!”', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nói “Chốt!” khi bàn chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-29', prompt: 'Khiến một người khác khen món đồ uống hoặc quán hôm nay', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa khen đồ uống hoặc quán hôm nay khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-30', prompt: 'Khiến một người khác nói tên một con vật bất kỳ (mèo, chó, vịt…)', condition: COND_QUOTE, confirmQuestion: 'Bạn có vừa nhắc tới một con vật khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'quote', difficulty: 'easy', minPlayers: 4 },

  // --- NHÓM GỢI CHUYỆN (26 nhiệm vụ) ---
  { id: 'nv-31', prompt: 'Khiến một người kể về lần đi du lịch bị lạc đường hoặc nhầm chuyến', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện đi du lịch bị lạc hoặc nhầm chuyến cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-32', prompt: 'Khiến một người kể về món ăn ngon nhất họ từng ăn gần đây', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một món ăn ngon bạn ăn gần đây khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-33', prompt: 'Khiến một người kể về một lần ngủ quên hoặc đi trễ nhớ đời', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện ngủ quên hoặc đi trễ khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-34', prompt: 'Khiến một người kể về một thói quen kỳ lạ lúc ở nhà một mình', condition: COND_STORY, confirmQuestion: 'Bạn có vừa chia sẻ một thói quen nhỏ ở nhà khi {claimant} gợi chuyện không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-35', prompt: 'Khiến một người kể về một món đồ họ từng mua nhưng ít dùng nhất', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về món đồ mua về ít dùng khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-36', prompt: 'Khiến một người kể về một kỷ niệm vui hồi còn đi học', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể một kỷ niệm thời đi học cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-37', prompt: 'Khiến một người chia sẻ một nơi họ rất muốn đi trong năm nay', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một nơi muốn đi du lịch khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-38', prompt: 'Khiến một người kể về một lần nấu ăn “thất bại” hài hước', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện nấu ăn lỗi hài hước cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-39', prompt: 'Khiến một người kể về một sở thích hồi nhỏ mà giờ đã bỏ', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một sở thích hồi nhỏ khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-40', prompt: 'Khiến một người kể về một bộ phim họ xem đi xem lại nhiều lần', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về bộ phim thích xem lại cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-41', prompt: 'Khiến một người kể về lần gặp trời mưa bất ngờ không mang áo mưa', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện mắc mưa bất ngờ khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-42', prompt: 'Khiến một người kể về một bài hát họ rất hay nghe gần đây', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể tên bài hát hay nghe gần đây cho {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-43', prompt: 'Khiến một người kể về một quán ăn “ruột” họ hay rủ bạn đi', condition: COND_STORY, confirmQuestion: 'Bạn có vừa giới thiệu quán ăn ruột cho {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-44', prompt: 'Khiến một người kể về một giấc mơ kỳ lạ họ từng mơ', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một giấc mơ kỳ lạ cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-45', prompt: 'Khiến một người kể về lần họ từng nhầm tên hoặc nhận nhầm người', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện nhận nhầm người hoặc nhầm tên cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-46', prompt: 'Khiến một người kể về thú cưng họ từng nuôi hoặc muốn nuôi', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về thú cưng khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-47', prompt: 'Khiến một người kể về một món quà sinh nhật đáng nhớ nhất', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một món quà sinh nhật đáng nhớ cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-48', prompt: 'Khiến một người kể về một kỹ năng nhỏ họ muốn học thêm', condition: COND_STORY, confirmQuestion: 'Bạn có vừa chia sẻ kỹ năng bạn muốn học khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-49', prompt: 'Khiến một người kể về lần họ thức khuya nhất vì một chuyện rất vô tri', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện thức khuya vô tri cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-50', prompt: 'Khiến một người kể về một lần mua hàng online nhận được đồ hơi khác ảnh', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện mua hàng online khác ảnh cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-51', prompt: 'Khiến một người kể về món ăn sáng quen thuộc nhất của họ', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về món ăn sáng quen thuộc khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-52', prompt: 'Khiến hai người khác cùng tranh luận nhẹ về một món ăn (vd: có hành hay không hành)', condition: COND_STORY, confirmQuestion: 'Bạn có vừa tranh luận vui về sở thích ăn uống trong chủ đề {claimant} khơi ra không?', requiredConfirmers: 2, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-53', prompt: 'Khiến một người kể về một chuyến đi chơi cùng nhóm bạn mà họ nhớ nhất', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể về một chuyến đi chơi đáng nhớ cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-54', prompt: 'Khiến một người kể về một câu nói cửa miệng của bản thân', condition: COND_STORY, confirmQuestion: 'Bạn có vừa nhắc tới câu cửa miệng của mình khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-55', prompt: 'Khiến một người chia sẻ một mẹo vặt đời sống họ thấy cực hữu ích', condition: COND_STORY, confirmQuestion: 'Bạn có vừa chia sẻ một mẹo vặt đời sống cho {claimant} không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-56', prompt: 'Khiến một người kể về một lần cười không nhịn được ở chỗ đông người', condition: COND_STORY, confirmQuestion: 'Bạn có vừa kể chuyện bật cười ở chỗ đông người cho {claimant} nghe không?', requiredConfirmers: 1, category: 'story', difficulty: 'medium', minPlayers: 4 },

  // --- NHÓM HÀNH ĐỘNG NHẸ NHÀNG TẠI BÀN (24 nhiệm vụ — có thể tắt khi ngồi quán nhỏ) ---
  { id: 'nv-57', prompt: 'Khiến một người tự nguyện giơ ngón cái (👍) với bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa tự nguyện giơ ngón cái (👍) với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4, conflictGroup: 'a-thumb' },
  { id: 'nv-58', prompt: 'Khiến một người tự nguyện vỗ tay cùng bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa vỗ tay hưởng ứng theo {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-59', prompt: 'Khiến một người cùng nâng ly nước cụng với bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa nâng ly nước cụng với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4, conflictGroup: 'a-cheers' },
  { id: 'nv-60', prompt: 'Khiến một người nhìn ra ngoài cửa sổ hoặc nhìn lên trần nhà', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa ngước nhìn ra cửa sổ hoặc lên trần nhà theo {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-61', prompt: 'Khiến một người tự nguyện đưa cho bạn một tờ khăn giấy hoặc ống hút', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa đưa khăn giấy hoặc ống hút cho {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-62', prompt: 'Khiến một người tự nguyện gật đầu liên tiếp ít nhất 3 cái khi nghe bạn nói', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa gật đầu đồng tình liên tiếp khi nghe {claimant} nói không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-63', prompt: 'Khiến một người giơ tay chữ V (✌️) hoặc tạo dáng chụp ảnh', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa giơ tay tạo dáng (✌️ hoặc tương tự) cùng {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-64', prompt: 'Khiến hai người khác cùng nâng ly nước cụng một lượt', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa cùng mọi người nâng ly nước theo lời {claimant} không?', requiredConfirmers: 2, category: 'action', difficulty: 'easy', minPlayers: 4, conflictGroup: 'a-cheers' },
  { id: 'nv-65', prompt: 'Khiến một người tự nguyện xòe bàn tay ra xem (ví dụ so cỡ tay hoặc chỉ tay)', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa xòe bàn tay ra trong lúc nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-66', prompt: 'Khiến một người đếm trên ngón tay khi đang trả lời câu hỏi của bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa dùng ngón tay đếm khi trả lời {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-67', prompt: 'Khiến một người tự nguyện khoanh tay lại khi đang nghe chuyện', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa khoanh tay lại trong lúc trò chuyện với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-68', prompt: 'Khiến một người tự nguyện chống cằm suy nghĩ', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa chống cằm suy nghĩ trước câu hỏi của {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-69', prompt: 'Khiến một người tự nguyện làm động tác “OK” (👌) với bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa ra dấu “OK” (👌) với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4, conflictGroup: 'a-thumb' },
  { id: 'nv-70', prompt: 'Khiến một người quay đầu nhìn sang bên trái hoặc bên phải theo hướng bạn chỉ', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa quay đầu nhìn theo hướng {claimant} chỉ không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-71', prompt: 'Khiến một người tự nguyện cười thành tiếng trước một câu đùa của bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa bật cười thành tiếng trước câu nói của {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-72', prompt: 'Khiến một người tự nguyện vẫy tay chào lại bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa vẫy tay chào lại {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-73', prompt: 'Khiến một người tự nguyện nhún vai khi trả lời bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa nhún vai khi trả lời {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-74', prompt: 'Khiến một người tự nguyện lắc đầu khi nghe bạn gợi ý một ý tưởng kỳ lạ', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa lắc đầu trước ý tưởng của {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-75', prompt: 'Khiến một người tự nguyện chỉ tay vào một món đồ bất kỳ trên bàn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa chỉ tay vào một món đồ trên bàn khi nói chuyện với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'easy', minPlayers: 4 },
  { id: 'nv-76', prompt: 'Khiến một người tự nguyện uống một ngụm nước ngay sau khi bạn uống', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa uống một ngụm nước sau khi thấy {claimant} uống không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-77', prompt: 'Khiến một người tự nguyện gõ nhẹ tay xuống mặt bàn theo nhịp', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa gõ nhẹ tay xuống bàn theo nhịp cùng {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-78', prompt: 'Khiến hai người khác cùng giơ tay đồng ý một đề xuất vui của bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa cùng một người khác giơ tay đồng ý đề xuất của {claimant} không?', requiredConfirmers: 2, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-79', prompt: 'Khiến một người tự nguyện nhướng mày ngạc nhiên khi nghe bạn kể chuyện', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa nhướng mày ngạc nhiên khi nghe {claimant} kể không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
  { id: 'nv-80', prompt: 'Khiến một người tự nguyện làm động tác tạo hình trái tim bằng tay cùng bạn', condition: COND_ACTION, confirmQuestion: 'Bạn có vừa làm động tác trái tim bằng tay với {claimant} không?', requiredConfirmers: 1, category: 'action', difficulty: 'medium', minPlayers: 4 },
];

export type NhiemVuPhase = 'ACTIVE' | 'ENDING_GRACE' | 'GAME_OVER';
export type ClaimResponse = 'yes' | 'no' | 'unsure';

export interface ActiveMissionSlot {
  mission: TableMission;
  assignedAt: number;
}

export interface MissionClaim {
  claimId: string;
  claimantId: string;
  mission: TableMission;
  targetIds: string[];
  responses: Record<string, ClaimResponse>;
  status: 'pending' | 'approved' | 'rejected' | 'expired' | 'cancelled';
  createdAt: number;
  expiresAt: number;
}

export interface CompletedMissionLog {
  claimId: string;
  claimantId: string;
  missionPrompt: string;
  targetIds: string[];
  completedAt: number;
}

export interface NhiemVuTrongBanData {
  matchId: string;
  durationMinutes: number;
  disableActionMissions: boolean;
  matchEndsAt: number;
  pausedAt: number | null;
  activeMissions: Record<string, ActiveMissionSlot>;
  usedMissionIdsByPlayer: Record<string, string[]>;
  rerollsLeft: Record<string, number>;
  scores: Record<string, number>;
  claims: Record<string, MissionClaim>;
  completedFeed: CompletedMissionLog[];
  /** Khui ở cuối ván: các nhiệm vụ chưa hoàn thành của mọi người */
  uncompletedReveals: Array<{ playerId: string; mission: TableMission }>;
  lastNotice: string | null;
  processedActionIds: string[];
}

const CLAIM_COOLDOWN_MS = 20_000;
const CLAIM_TIMEOUT_MS = 45_000;
const END_GRACE_MS = 20_000;
const LATE_JOIN_MIN_REMAINING_MS = 120_000; // 2 phút
const MAX_ACTION_IDS = 180;

function recordActionId(d: NhiemVuTrongBanData, actionId?: string): boolean {
  if (!actionId || typeof actionId !== 'string') return true;
  if (d.processedActionIds.includes(actionId)) return false;
  d.processedActionIds.push(actionId);
  if (d.processedActionIds.length > MAX_ACTION_IDS) {
    d.processedActionIds.splice(0, d.processedActionIds.length - MAX_ACTION_IDS);
  }
  return true;
}

function assignMissionToPlayer(
  room: RoomInternal,
  d: NhiemVuTrongBanData,
  playerId: string,
  now: number
): TableMission | null {
  const playerCount = room.players.filter((p) => p.participating).length;
  const activeIds = new Set(
    Object.entries(d.activeMissions)
      .filter(([pid]) => pid !== playerId)
      .map(([, slot]) => slot.mission.id)
  );
  const activeConflicts = new Set(
    Object.entries(d.activeMissions)
      .filter(([pid]) => pid !== playerId)
      .map(([, slot]) => slot.mission.conflictGroup)
      .filter((g): g is string => Boolean(g))
  );
  const usedByMe = d.usedMissionIdsByPlayer[playerId] ?? [];

  let pool = TABLE_MISSIONS.filter((m) => {
    if (d.disableActionMissions && m.category === 'action') return false;
    if (m.minPlayers > Math.max(4, playerCount)) return false;
    if (activeIds.has(m.id)) return false;
    if (m.conflictGroup && activeConflicts.has(m.conflictGroup)) return false;
    if (usedByMe.includes(m.id)) return false;
    return true;
  });

  // Fallback nếu người chơi đã làm quá nhiều nhiệm vụ trong ván
  if (pool.length === 0) {
    pool = TABLE_MISSIONS.filter((m) => {
      if (d.disableActionMissions && m.category === 'action') return false;
      if (activeIds.has(m.id)) return false;
      return true;
    });
  }
  if (pool.length === 0) {
    pool = TABLE_MISSIONS;
  }

  const picked = pool[Math.floor(Math.random() * pool.length)];
  d.activeMissions[playerId] = { mission: picked, assignedAt: now };
  if (!d.usedMissionIdsByPlayer[playerId]) d.usedMissionIdsByPlayer[playerId] = [];
  d.usedMissionIdsByPlayer[playerId].push(picked.id);
  return picked;
}

function getPendingClaimByClaimant(d: NhiemVuTrongBanData, claimantId: string): MissionClaim | null {
  for (const c of Object.values(d.claims)) {
    if (c.claimantId === claimantId && c.status === 'pending') return c;
  }
  return null;
}

function getAllPendingClaims(d: NhiemVuTrongBanData): MissionClaim[] {
  return Object.values(d.claims).filter((c) => c.status === 'pending');
}

function finalizeMatchGameOver(d: NhiemVuTrongBanData, game: GenericGameInternalState): void {
  // Hủy mọi yêu cầu còn treo
  for (const c of Object.values(d.claims)) {
    if (c.status === 'pending') c.status = 'expired';
  }
  // Khui nhiệm vụ chưa hoàn thành của mọi người
  d.uncompletedReveals = Object.entries(d.activeMissions).map(([playerId, slot]) => ({
    playerId,
    mission: slot.mission,
  }));
  game.phase = 'GAME_OVER';
  game.endsAt = null;
}

export function createNhiemVuTrongBanState(room: RoomInternal): GenericGameInternalState {
  const settings = room.gameSettingsByGame?.['nhiem-vu-trong-ban'] ?? {};
  // turnSeconds có thể truyền phút (15 | 20 | 25 | 30) hoặc giây (>= 900)
  let durationMinutes = 20;
  if (settings.turnSeconds) {
    if (settings.turnSeconds >= 60) {
      durationMinutes = Math.min(30, Math.max(15, Math.round(settings.turnSeconds / 60)));
    } else if (settings.turnSeconds >= 15 && settings.turnSeconds <= 30) {
      durationMinutes = settings.turnSeconds;
    }
  }
  const disableActionMissions = Boolean(settings.disableActionMissions);
  const now = Date.now();
  const matchEndsAt = now + durationMinutes * 60_000;
  const matchId = `nv-${crypto.randomBytes(4).toString('hex')}`;

  const data: NhiemVuTrongBanData = {
    matchId,
    durationMinutes,
    disableActionMissions,
    matchEndsAt,
    pausedAt: null,
    activeMissions: {},
    usedMissionIdsByPlayer: {},
    rerollsLeft: {},
    scores: {},
    claims: {},
    completedFeed: [],
    uncompletedReveals: [],
    lastNotice: null,
    processedActionIds: [],
  };

  for (const p of room.players) {
    if (p.participating) {
      data.scores[p.id] = 0;
      data.rerollsLeft[p.id] = 1;
      assignMissionToPlayer(room, data, p.id, now);
    }
  }

  return {
    gameId: 'nhiem-vu-trong-ban',
    phase: 'ACTIVE',
    endsAt: matchEndsAt,
    paused: false,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, any>,
  };
}

/** Người vào muộn: nếu còn >= 2 phút thì cấp nhiệm vụ ngay, dưới 2 phút thì vào xem */
export function handleNhiemVuLateJoin(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'nhiem-vu-trong-ban' || game.phase !== 'ACTIVE') return false;
  const d = game.data as unknown as NhiemVuTrongBanData;
  const now = Date.now();
  const remaining = d.matchEndsAt - now;
  if (remaining < LATE_JOIN_MIN_REMAINING_MS) {
    return false;
  }
  const p = room.players.find((pl) => pl.id === playerId);
  if (!p) return false;
  p.participating = true;
  if (d.scores[playerId] === undefined) d.scores[playerId] = 0;
  if (d.rerollsLeft[playerId] === undefined) d.rerollsLeft[playerId] = 1;
  if (!d.activeMissions[playerId]) {
    assignMissionToPlayer(room, d, playerId, now);
  }
  return true;
}

export function handleNhiemVuTrongBanAction(
  room: RoomInternal,
  playerId: string,
  actionType: string,
  payload?: Record<string, any>
): { ok: true; toast?: string } | { ok: false; code: string; message: string } {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'nhiem-vu-trong-ban') {
    return { ok: false, code: 'NO_GAME', message: 'Chưa vào trò Nhiệm Vụ Trong Bàn.' };
  }
  const d = game.data as unknown as NhiemVuTrongBanData;
  const isHost = room.hostId === playerId;
  const now = Date.now();

  // Bắt buộc có matchId hợp lệ cho mọi thao tác
  if (typeof payload?.matchId !== 'string' || payload.matchId !== d.matchId) {
    return { ok: false, code: 'STALE_MATCH', message: 'Thiếu hoặc sai mã ván hiện tại.' };
  }
  if (!recordActionId(d, payload?.actionId)) {
    return { ok: true };
  }

  switch (actionType) {
    case 'reroll_mission': {
      if (game.phase !== 'ACTIVE') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Chỉ đổi nhiệm vụ khi ván đang diễn ra.' };
      }
      if (!d.activeMissions[playerId]) {
        return { ok: false, code: 'NO_MISSION', message: 'Bạn đang ở chế độ xem.' };
      }
      if (getPendingClaimByClaimant(d, playerId)) {
        return { ok: false, code: 'PENDING_CLAIM', message: 'Đang có yêu cầu chờ xác nhận, chưa thể đổi nhiệm vụ.' };
      }
      if ((d.rerollsLeft[playerId] ?? 0) <= 0) {
        return { ok: false, code: 'NO_REROLL', message: 'Bạn đã dùng hết lượt đổi miễn phí của ván này.' };
      }
      d.rerollsLeft[playerId] = (d.rerollsLeft[playerId] ?? 1) - 1;
      assignMissionToPlayer(room, d, playerId, now);
      return { ok: true, toast: 'Đã đổi sang nhiệm vụ bí mật mới!' };
    }

    case 'submit_claim': {
      if (game.phase !== 'ACTIVE') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Đã hết giờ gửi yêu cầu mới.' };
      }
      if (now >= d.matchEndsAt) {
        return { ok: false, code: 'TIMEOUT', message: 'Đã hết giờ của ván, không thể gửi yêu cầu mới.' };
      }
      const slot = d.activeMissions[playerId];
      if (!slot) {
        return { ok: false, code: 'NO_MISSION', message: 'Bạn không có nhiệm vụ đang giữ.' };
      }
      if (getPendingClaimByClaimant(d, playerId)) {
        return { ok: false, code: 'PENDING_CLAIM', message: 'Bạn đang có một yêu cầu chờ xác nhận rồi.' };
      }
      const elapsed = now - slot.assignedAt;
      if (elapsed < CLAIM_COOLDOWN_MS) {
        const waitSec = Math.ceil((CLAIM_COOLDOWN_MS - elapsed) / 1000);
        return {
          ok: false,
          code: 'COOLDOWN',
          message: `Chờ thêm ${waitSec} giây để nhiệm vụ diễn ra tự nhiên nha.`,
        };
      }

      const rawTargets = Array.isArray(payload?.targetIds) ? (payload.targetIds as string[]) : [];
      const uniqueTargets = Array.from(new Set(rawTargets.filter((t) => typeof t === 'string')));
      if (uniqueTargets.length !== slot.mission.requiredConfirmers) {
        return {
          ok: false,
          code: 'INVALID_TARGETS',
          message: `Nhiệm vụ này cần chọn đúng ${slot.mission.requiredConfirmers} người liên quan.`,
        };
      }
      if (uniqueTargets.includes(playerId)) {
        return { ok: false, code: 'SELF_CONFIRM', message: 'Không thể chọn chính mình để xác nhận.' };
      }
      for (const tid of uniqueTargets) {
        const tp = room.players.find((p) => p.id === tid && p.participating && p.connected);
        if (!tp) {
          return { ok: false, code: 'INVALID_TARGET', message: 'Người được chọn hiện không còn trong bàn.' };
        }
      }

      const claimId = `cl-${crypto.randomBytes(4).toString('hex')}`;
      d.claims[claimId] = {
        claimId,
        claimantId: playerId,
        mission: slot.mission,
        targetIds: uniqueTargets,
        responses: {},
        status: 'pending',
        createdAt: now,
        expiresAt: now + CLAIM_TIMEOUT_MS,
      };
      return { ok: true, toast: 'Đã gửi yêu cầu xác nhận kín!' };
    }

    case 'respond_claim': {
      if (game.phase !== 'ACTIVE' && game.phase !== 'ENDING_GRACE') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Ván chơi đã kết thúc.' };
      }
      if (game.phase === 'ENDING_GRACE' && game.endsAt !== null && now >= game.endsAt) {
        finalizeMatchGameOver(d, game);
        return { ok: false, code: 'EXPIRED', message: 'Đã hết 20 giây gia hạn cuối ván.' };
      }
      const claimId = typeof payload?.claimId === 'string' ? payload.claimId : '';
      const claim = d.claims[claimId];
      if (!claim) {
        return { ok: false, code: 'NOT_FOUND', message: 'Không tìm thấy yêu cầu xác nhận.' };
      }
      // Chống xử lý trùng / race condition: mỗi yêu cầu chỉ giải quyết ĐÚNG 1 LẦN
      if (claim.status !== 'pending') {
        return { ok: false, code: 'ALREADY_RESOLVED', message: 'Yêu cầu này đã được xử lý rồi.' };
      }
      if (now > claim.expiresAt) {
        claim.status = 'expired';
        assignMissionToPlayer(room, d, claim.claimantId, now);
        return { ok: false, code: 'EXPIRED', message: 'Yêu cầu này đã hết thời gian xác nhận.' };
      }
      if (!claim.targetIds.includes(playerId)) {
        return { ok: false, code: 'FORBIDDEN', message: 'Bạn không phải người xác nhận yêu cầu này.' };
      }
      if (claim.responses[playerId] !== undefined) {
        return { ok: false, code: 'ALREADY_RESPONDED', message: 'Bạn đã trả lời yêu cầu này rồi.' };
      }
      const answer = payload?.answer as ClaimResponse;
      if (answer !== 'yes' && answer !== 'no' && answer !== 'unsure') {
        return { ok: false, code: 'INVALID_INPUT', message: 'Lựa chọn xác nhận không hợp lệ.' };
      }

      claim.responses[playerId] = answer;
      const claimant = room.players.find((p) => p.id === claim.claimantId);
      const claimantName = claimant?.name ?? 'Một thành viên';

      if (answer === 'no' || answer === 'unsure') {
        claim.status = 'rejected';
        // Nhiệm vụ đã lộ -> thay nhiệm vụ mới, không cộng điểm
        if (game.phase === 'ACTIVE') {
          assignMissionToPlayer(room, d, claim.claimantId, now);
        }
        d.lastNotice = `${claimantName} chưa được xác nhận nhiệm vụ — đã đổi sang nhiệm vụ mới.`;
      } else if (claim.targetIds.every((tid) => claim.responses[tid] === 'yes')) {
        claim.status = 'approved';
        d.scores[claim.claimantId] = (d.scores[claim.claimantId] ?? 0) + 1;
        d.completedFeed.unshift({
          claimId: claim.claimId,
          claimantId: claim.claimantId,
          missionPrompt: claim.mission.prompt,
          targetIds: [...claim.targetIds],
          completedAt: now,
        });
        if (d.completedFeed.length > 30) d.completedFeed.length = 30;
        d.lastNotice = `✨ ${claimantName} vừa hoàn thành: “${claim.mission.prompt}” (+1 điểm)`;
        if (game.phase === 'ACTIVE') {
          assignMissionToPlayer(room, d, claim.claimantId, now);
        } else {
          delete d.activeMissions[claim.claimantId];
        }
      }

      // Nếu đang ở pha ENDING_GRACE và đã giải quyết hết mọi yêu cầu -> kết thúc ván luôn
      if (game.phase === 'ENDING_GRACE' && getAllPendingClaims(d).length === 0) {
        finalizeMatchGameOver(d, game);
      }

      return { ok: true };
    }

    case 'finish_now': {
      if (!isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới kết thúc sớm và khui nhiệm vụ.' };
      }
      if (game.phase === 'GAME_OVER') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Ván đã kết thúc.' };
      }
      finalizeMatchGameOver(d, game);
      return { ok: true, toast: 'Khui toàn bộ nhiệm vụ trong bàn!' };
    }

    case 'new_round': {
      if (game.phase !== 'GAME_OVER') {
        return { ok: false, code: 'WRONG_PHASE', message: 'Ván hiện tại chưa kết thúc.' };
      }
      if (!isHost) {
        return { ok: false, code: 'FORBIDDEN', message: 'Chỉ chủ phòng mới mở ván mới.' };
      }
      for (const p of room.players) {
        if (p.connected) p.participating = true;
      }
      room.game = createNhiemVuTrongBanState(room);
      return { ok: true, toast: 'Phát mảnh giấy nhiệm vụ mới cho cả bàn!' };
    }

    default:
      return { ok: false, code: 'UNKNOWN_ACTION', message: 'Hành động không hỗ trợ.' };
  }
}

export function tickNhiemVuTrongBanTimer(room: RoomInternal, now: number): string | null {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'nhiem-vu-trong-ban' || game.paused || game.phase === 'GAME_OVER') {
    return null;
  }
  const d = game.data as unknown as NhiemVuTrongBanData;
  let notice: string | null = null;

  // 1. Kiểm tra hết hạn từng yêu cầu xác nhận đang chờ (không tự kết luận thành công)
  for (const claim of Object.values(d.claims)) {
    if (claim.status === 'pending' && now >= claim.expiresAt) {
      claim.status = 'expired';
      if (game.phase === 'ACTIVE') {
        assignMissionToPlayer(room, d, claim.claimantId, now);
      }
      notice = 'Một yêu cầu xác nhận đã hết thời gian chờ — đã thay nhiệm vụ mới (không trừ điểm).';
    }
  }

  // 2. Kiểm tra hết giờ chính của ván
  if (game.phase === 'ACTIVE' && now >= d.matchEndsAt) {
    const pending = getAllPendingClaims(d);
    if (pending.length > 0) {
      game.phase = 'ENDING_GRACE';
      game.endsAt = now + END_GRACE_MS;
      return 'Hết giờ! Có 20 giây chốt nốt các yêu cầu xác nhận đang chờ.';
    }
    finalizeMatchGameOver(d, game);
    return 'Hết giờ! Cùng khui các nhiệm vụ trong bàn!';
  }

  // 3. Kiểm tra hết 20 giây gia hạn cuối ván
  if (game.phase === 'ENDING_GRACE' && game.endsAt !== null && now >= game.endsAt) {
    finalizeMatchGameOver(d, game);
    return 'Đã chốt kết quả — khui toàn bộ nhiệm vụ trong bàn!';
  }

  return notice;
}

export function handleNhiemVuTrongBanPlayerLeft(room: RoomInternal, playerId: string): boolean {
  const game = room.game as GenericGameInternalState | null;
  if (!game || game.gameId !== 'nhiem-vu-trong-ban' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as NhiemVuTrongBanData;
  const now = Date.now();

  delete d.activeMissions[playerId];

  // Hủy rõ ràng mọi yêu cầu liên quan tới người vừa rời phòng
  for (const claim of Object.values(d.claims)) {
    if (claim.status !== 'pending') continue;
    if (claim.claimantId === playerId) {
      claim.status = 'cancelled';
    } else if (claim.targetIds.includes(playerId)) {
      claim.status = 'cancelled';
      d.lastNotice = 'Người xác nhận vừa rời phòng — yêu cầu xác nhận đã được hủy rõ ràng.';
      if (game.phase === 'ACTIVE' && d.activeMissions[claim.claimantId]) {
        // Giữ hoặc đổi nhiệm vụ: đổi sang nhiệm vụ mới vì nhiệm vụ cũ đã gửi tới người kia
        assignMissionToPlayer(room, d, claim.claimantId, now);
      }
    }
  }

  const remainingPlayers = room.players.filter((p) => p.participating).length;
  if (remainingPlayers < 2) {
    finalizeMatchGameOver(d, game);
  } else if (game.phase === 'ENDING_GRACE' && getAllPendingClaims(d).length === 0) {
    finalizeMatchGameOver(d, game);
  }

  return false;
}

export function buildNhiemVuTrongBanView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, any>; private: Record<string, any> } {
  const d = game.data as unknown as NhiemVuTrongBanData;
  const now = Date.now();
  const viewer = room.players.find((p) => p.id === viewerId);

  // Xếp hạng có đồng hạng
  const sorted = Object.entries(d.scores)
    .map(([playerId, score]) => ({ playerId, score }))
    .sort((a, b) => b.score - a.score);
  const leaderboard: Array<{ playerId: string; score: number; rank: number }> = [];
  let prev: number | null = null;
  let rank = 0;
  sorted.forEach((e, idx) => {
    if (prev === null || e.score < prev) {
      rank = idx + 1;
      prev = e.score;
    }
    leaderboard.push({ ...e, rank });
  });

  // Dữ liệu RIÊNG của người xem:
  // 1) Nhiệm vụ bí mật của chính mình (KHÔNG chứa nhiệm vụ người khác!)
  const mySlot = d.activeMissions[viewerId] ?? null;
  const myPendingClaim = getPendingClaimByClaimant(d, viewerId);
  const cooldownEndsAt = mySlot ? mySlot.assignedAt + CLAIM_COOLDOWN_MS : null;

  // 2) Các yêu cầu xác nhận đang gửi TỚI người xem này
  const incomingClaims = Object.values(d.claims)
    .filter(
      (c) =>
        c.status === 'pending' &&
        c.targetIds.includes(viewerId) &&
        c.responses[viewerId] === undefined
    )
    .map((c) => {
      const claimant = room.players.find((p) => p.id === c.claimantId);
      const claimantName = claimant?.name ?? 'Một người bạn';
      return {
        claimId: c.claimId,
        claimantId: c.claimantId,
        claimantName,
        question: c.mission.confirmQuestion.replace('{claimant}', claimantName),
        expiresAt: c.expiresAt,
      };
    });

  return {
    public: {
      gameId: 'nhiem-vu-trong-ban',
      matchId: d.matchId,
      phase: game.phase,
      endsAt: game.endsAt,
      matchEndsAt: d.matchEndsAt,
      serverNow: now,
      paused: game.paused,
      durationMinutes: d.durationMinutes,
      disableActionMissions: d.disableActionMissions,
      scores: d.scores,
      leaderboard,
      completedFeed: d.completedFeed,
      pendingClaimsCount: getAllPendingClaims(d).length,
      /** CHỈ khui nhiệm vụ chưa hoàn thành khi GAME_OVER */
      uncompletedReveals: game.phase === 'GAME_OVER' ? d.uncompletedReveals : [],
      lastNotice: d.lastNotice,
    },
    private: {
      participating: Boolean(viewer?.participating && mySlot),
      myMission: mySlot ? mySlot.mission : null,
      assignedAt: mySlot ? mySlot.assignedAt : null,
      cooldownEndsAt,
      rerollsLeft: d.rerollsLeft[viewerId] ?? 0,
      myPendingClaim: myPendingClaim
        ? {
            claimId: myPendingClaim.claimId,
            targetIds: myPendingClaim.targetIds,
            respondedIds: Object.keys(myPendingClaim.responses),
            expiresAt: myPendingClaim.expiresAt,
          }
        : null,
      incomingClaims,
    },
  };
}
