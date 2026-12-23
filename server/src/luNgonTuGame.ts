import crypto from 'node:crypto';
import type {
  ActionResult,
  GenericGameInternalState,
  RoomInternal,
  RoomPlayerInternal,
} from './types.js';

export type LuTopic = 'Gen Z & Trend' | 'Ẩm thực & Cà phê' | 'Đi chơi & HỘI' | 'Đời thường cực lú';

export interface LuPuzzleCard {
  id: string;
  gibberish: string;
  answer: string;
  hint: string;
  topic: LuTopic;
}

export type LuTwistKind =
  | 'double_points'
  | 'pick_victim'
  | 'free_for_all'
  | 'five_seconds'
  | 'robot_voice'
  | 'accent_voice'
  | 'no_blink'
  | 'extra_five_seconds'
  | 'steal_point'
  | 'pick_partner';

export interface LuTwistCard {
  id: string;
  kind: LuTwistKind;
  title: string;
  desc: string;
  needsTarget?: boolean;
}

export const LU_TWIST_DECK: LuTwistCard[] = [
  {
    id: 'tw-1',
    kind: 'double_points',
    title: 'Nhân Đôi Điểm ×2',
    desc: 'Giải đúng lá này trong giờ được cộng ngay +2 điểm!',
  },
  {
    id: 'tw-2',
    kind: 'pick_victim',
    title: 'Chỉ Định Nạn Nhân',
    desc: 'Bạn được quyền chọn 1 người khác trên bàn phải giải lá này thay bạn!',
    needsTarget: true,
  },
  {
    id: 'tw-3',
    kind: 'free_for_all',
    title: 'Cả Bàn Cướp Lượt!',
    desc: 'Tất cả cùng nhìn chữ lú và tranh nhau đọc/gõ đáp án — ai nhanh nhất ăn điểm!',
  },
  {
    id: 'tw-4',
    kind: 'five_seconds',
    title: 'Chỉ Còn 5 Giây!',
    desc: 'Áp lực cực đại — đồng hồ rút xuống chỉ còn đúng 5 giây để giải mã!',
  },
  {
    id: 'tw-5',
    kind: 'robot_voice',
    title: 'Đọc Giọng Robot',
    desc: 'Bắt buộc đọc to câu lú bằng giọng robot đều đều không lên xuống giọng!',
  },
  {
    id: 'tw-6',
    kind: 'accent_voice',
    title: 'Đọc Giọng Kịch Tính',
    desc: 'Đọc câu lú theo giọng địa phương khác hoặc giọng phát thanh viên thời sự!',
  },
  {
    id: 'tw-7',
    kind: 'no_blink',
    title: 'Cấm Chớp Mắt!',
    desc: 'Phải đọc và giải câu lú mà không chớp mắt — chớp mắt là cả hội được bấm Trượt!',
  },
  {
    id: 'tw-8',
    kind: 'extra_five_seconds',
    title: 'Phao Cứu Trợ +5s',
    desc: 'Tặng thêm +5 giây cho lượt giải đố này để thong thả đọc thành tiếng!',
  },
  {
    id: 'tw-9',
    kind: 'steal_point',
    title: 'Cướp Điểm Đối Thủ',
    desc: 'Giải đúng không chỉ +1 điểm mà còn trừ 1 điểm của người đang dẫn đầu (nếu có)!',
  },
  {
    id: 'tw-10',
    kind: 'pick_partner',
    title: 'Gọi Đồng Đội Hỗ Trợ',
    desc: 'Chọn 1 người bạn cùng đoán chung — giải đúng cả hai cùng nhận +1 điểm!',
    needsTarget: true,
  },
];

export const LU_PUZZLE_DECK: LuPuzzleCard[] = [
  // --- Gen Z & Trend (22 lá) ---
  { id: 'lu-01', gibberish: 'Mươi Đỉm Khôn Cọ Nhưng', answer: 'Mười điểm không có nhưng', hint: 'Lời khen tuyệt đối kiểu Gen Z', topic: 'Gen Z & Trend' },
  { id: 'lu-02', gibberish: 'Hét Nướt Chẩm Luông', answer: 'Hết nước chấm luôn', hint: 'Quá đỉnh, không chê vào đâu được', topic: 'Gen Z & Trend' },
  { id: 'lu-03', gibberish: 'Đưng Hính Mắc Nằm Dây', answer: 'Đứng hình mất năm giây', hint: 'Sốc tới mức đơ người', topic: 'Gen Z & Trend' },
  { id: 'lu-04', gibberish: 'Con Cải Nịch Thối Nhá', answer: 'Còn cái nịt thôi nha', hint: 'Câu cửa miệng khi mất sạch', topic: 'Gen Z & Trend' },
  { id: 'lu-05', gibberish: 'Tời Cồng Chuyển Luông', answer: 'Tới công chuyện luôn', hint: 'Sắp có drama hoặc biến lớn', topic: 'Gen Z & Trend' },
  { id: 'lu-06', gibberish: 'Hòa Táng Khôn Hòa Nhấp', answer: 'Hòa tan không hòa nhập', hint: 'Chơi hết mình kiểu lệch pha', topic: 'Gen Z & Trend' },
  { id: 'lu-07', gibberish: 'Cưu Bẻ Vời Cà Nhá', answer: 'Cứu bé với cả nhà', hint: 'Lời cầu cứu hài hước', topic: 'Gen Z & Trend' },
  { id: 'lu-08', gibberish: 'Ảp Lức Đòng Chang Lửa', answer: 'Áp lực đồng trang lứa', hint: 'Peer pressure phiên bản Việt', topic: 'Gen Z & Trend' },
  { id: 'lu-09', gibberish: 'Hét Cưu Dồi Bạng Ơi', answer: 'Hết cứu rồi bạn ơi', hint: 'Bó tay toàn tập với đứa bạn', topic: 'Gen Z & Trend' },
  { id: 'lu-10', gibberish: 'Chọt Đớn Lìng Táy', answer: 'Chốt đơn liền tay', hint: 'Câu nói quen thuộc khi xem livestream', topic: 'Gen Z & Trend' },
  { id: 'lu-11', gibberish: 'Khôn Phải Dạng Vừa Đâu', answer: 'Không phải dạng vừa đâu', hint: 'Rất gì và này nọ', topic: 'Gen Z & Trend' },
  { id: 'lu-12', gibberish: 'Cảm Ơng Vì Đả Đện', answer: 'Cảm ơn vì đã đến', hint: 'Câu chốt sau khi ai đó làm trò hề', topic: 'Gen Z & Trend' },
  { id: 'lu-13', gibberish: 'Ơi Giời Ơi Quả Đỉng', answer: 'Ôi giời ơi quá đỉnh', hint: 'Trầm trồ trước pha xử lý', topic: 'Gen Z & Trend' },
  { id: 'lu-14', gibberish: 'Nghe Vô Lỷ Nhưng Thuyết Phục', answer: 'Nghe vô lý nhưng thuyết phục', hint: 'Lập luận lạ đời mà thấy cũng đúng', topic: 'Gen Z & Trend' },
  { id: 'lu-15', gibberish: 'Đúng Nhận Xai Cãi Lại', answer: 'Đúng nhận sai cãi lại', hint: 'Câu trend xem bói mạng xã hội', topic: 'Gen Z & Trend' },
  { id: 'lu-16', gibberish: 'Bực Mính Thật Xự Luông', answer: 'Bực mình thật sự luôn', hint: 'Cảm giác khi bị gài kèo', topic: 'Gen Z & Trend' },
  { id: 'lu-17', gibberish: 'Lòng Dạ Khôn Yêng Đâu', answer: 'Lòng dạ không yên đâu', hint: 'Thấp thỏm lo âu', topic: 'Gen Z & Trend' },
  { id: 'lu-18', gibberish: 'Đẹp Chai Mời Cọ Nhìu Đửa Iu', answer: 'Đẹp trai mới có nhiều đứa yêu', hint: 'Câu tự tin kinh điển', topic: 'Gen Z & Trend' },
  { id: 'lu-19', gibberish: 'Lèm Bèm Quả Đì Thối', answer: 'Lèm bèm quá đi thôi', hint: 'Càm ràm liên tục', topic: 'Gen Z & Trend' },
  { id: 'lu-20', gibberish: 'Cả Thế Dới Đang Nhìn', answer: 'Cả thế giới đang nhìn', hint: 'Khi lỡ làm điều quê giữa quán', topic: 'Gen Z & Trend' },
  { id: 'lu-21', gibberish: 'Sống Ảo Bất Chấp Nắng Mưa', answer: 'Sống ảo bất chấp nắng mưa', hint: 'Đam mê chụp hình check-in', topic: 'Gen Z & Trend' },
  { id: 'lu-22', gibberish: 'Độc Thâng Vui Tỉng Quá', answer: 'Độc thân vui tính quá', hint: 'Trạng thái tự an ủi của hội FA', topic: 'Gen Z & Trend' },

  // --- Ẩm thực & Cà phê (20 lá) ---
  { id: 'lu-23', gibberish: 'Chà Xửa Châng Châu Đừng Đeng', answer: 'Trà sữa trân châu đường đen', hint: 'Món uống quốc dân gây nghiện', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-24', gibberish: 'Cà Phế Xửa Đá Ít Ngọt', answer: 'Cà phê sữa đá ít ngọt', hint: 'Món gọi quen thuộc mỗi sáng', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-25', gibberish: 'Bảnh Chảng Chộng Hành Phì', answer: 'Bánh tráng trộn hành phi', hint: 'Đồ ăn vặt chiều nào cũng thèm', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-26', gibberish: 'Bủn Đầu Măm Tồm Đầy Đủ', answer: 'Bún đậu mắm tôm đầy đủ', hint: 'Mẹt đồ ăn thơm nức mũi', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-27', gibberish: 'Phơ Bỏ Tai Nảm Nhiều Hánh', answer: 'Phở bò tái nạm nhiều hành', hint: 'Tô sáng nóng hổi', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-28', gibberish: 'Chà Chảnh Chẻm Dó Vỉa Hè', answer: 'Trà chanh chém gió vỉa hè', hint: 'Thú vui tụ tập buổi tối', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-29', gibberish: 'Xiện Bâng Cỏng Chường Học', answer: 'Xiên bẩn cổng trường học', hint: 'Món ăn vặt tuổi thơ ai cũng mê', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-30', gibberish: 'Cơm Tẩm Xườn Bì Chả', answer: 'Cơm tấm sườn bì chả', hint: 'Đặc sản trưa Sài Gòn', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-31', gibberish: 'Bảnh Mì Thịch Nướng Khôn Ớt', answer: 'Bánh mì thịt nướng không ớt', hint: 'Ổ bánh ăn nhanh buổi sáng', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-32', gibberish: 'Lầu Thải Chua Cay Nóng Hổi', answer: 'Lẩu thái chua cay nóng hổi', hint: 'Món tụ họp trời mưa cực hợp', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-33', gibberish: 'Gà Rảng Dòn Rụm Chẩm Tương', answer: 'Gà rán giòn rụm chấm tương', hint: 'Món khoái khẩu nhóm bạn', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-34', gibberish: 'Chà Đảo Cam Xả Lạnh Buốt', answer: 'Trà đào cam sả lạnh buốt', hint: 'Ly nước giải nhiệt quán cà phê', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-35', gibberish: 'Bủn Bỏ Huế Giò Heo', answer: 'Bún bò Huế giò heo', hint: 'Tô bún cay nồng miền Trung', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-36', gibberish: 'Xôi Mặng Chà Bông Trứng Cút', answer: 'Xôi mặn chà bông trứng cút', hint: 'Gói ăn sáng chắc bụng', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-37', gibberish: 'Bảnh Xẻo Miềng Tây Giòn Tan', answer: 'Bánh xèo miền Tây giòn tan', hint: 'Ăn kèm rau sống nước mắm chua ngọt', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-38', gibberish: 'Mì Cáy Bảy Cấp Độ', answer: 'Mì cay bảy cấp độ', hint: 'Thử thách ăn cay chảy nước mắt', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-39', gibberish: 'Chè Khúc Bạch Hạnh Nhân', answer: 'Chè khúc bạch hạnh nhân', hint: 'Món tráng miệng thanh mát', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-40', gibberish: 'Cút Lộn Xào Me Béo Ngậy', answer: 'Cút lộn xào me béo ngậy', hint: 'Món ăn vặt chua chua ngọt ngọt', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-41', gibberish: 'Ốc Hương Xào Bơ Tỏi', answer: 'Ốc hương xào bơ tỏi', hint: 'Món nhâm nhi thơm lừng chấm bánh mì', topic: 'Ẩm thực & Cà phê' },
  { id: 'lu-42', gibberish: 'Bạc Xỉu Đá Ba Tầng', answer: 'Bạc xỉu đá ba tầng', hint: 'Thức uống nhiều sữa ít cà phê', topic: 'Ẩm thực & Cà phê' },

  // --- Đi chơi & HỘI (20 lá) ---
  { id: 'lu-43', gibberish: 'Đì Xăng Mây Đá Lạc', answer: 'Đi săn mây Đà Lạt', hint: 'Lịch trình dậy 4 giờ sáng quen thuộc', topic: 'Đi chơi & HỘI' },
  { id: 'lu-44', gibberish: 'Dủ Đì Đá Lạc Xòng Búng Kéo', answer: 'Rủ đi Đà Lạt xong bùng kèo', hint: 'Kịch bản kinh điển của nhóm bạn thân', topic: 'Đi chơi & HỘI' },
  { id: 'lu-45', gibberish: 'Tôi Nảy Đì Đầu Chới Nhỉ', answer: 'Tối nay đi đâu chơi nhỉ', hint: 'Câu hỏi muôn thuở tối thứ Sáu', topic: 'Đi chơi & HỘI' },
  { id: 'lu-46', gibberish: 'Đợi Nằm Phụt Nữa Tời Liềng', answer: 'Đợi năm phút nữa tới liền', hint: 'Lời nói dối kinh điển khi đi trễ', topic: 'Đi chơi & HỘI' },
  { id: 'lu-47', gibberish: 'Gòi Mọn Nhưng Quềnh Ví Tiền', answer: 'Gọi món nhưng quên ví tiền', hint: 'Tình huống khó xử lúc tính bill', topic: 'Đi chơi & HỘI' },
  { id: 'lu-48', gibberish: 'Chụp Chăm Tẩm Lấy Mộc Tẩm', answer: 'Chụp trăm tấm lấy một tấm', hint: 'Quy trình chụp ảnh của hội bạn', topic: 'Đi chơi & HỘI' },
  { id: 'lu-49', gibberish: 'Ngồi Quản Cà Phế Tới Khuya', answer: 'Ngồi quán cà phê tới khuya', hint: 'Tám chuyện quên luôn giờ về', topic: 'Đi chơi & HỘI' },
  { id: 'lu-50', gibberish: 'Hôm Nảy Ai Chả Tiền Nước', answer: 'Hôm nay ai trả tiền nước', hint: 'Câu hỏi khiến cả bàn im lặng', topic: 'Đi chơi & HỘI' },
  { id: 'lu-51', gibberish: 'Cả Hồi Ngồi Chơi Xuyên Đêm', answer: 'Cả hội ngồi chơi xuyên đêm', hint: 'Không khí đi homestay cùng bạn bè', topic: 'Đi chơi & HỘI' },
  { id: 'lu-52', gibberish: 'Quẩy Hét Mính Khôn Lo Nghĩ', answer: 'Quẩy hết mình không lo nghĩ', hint: 'Tinh thần đi du lịch xả stress', topic: 'Đi chơi & HỘI' },
  { id: 'lu-53', gibberish: 'Lên Kẻ Hoạch Cả Thảng Trời', answer: 'Lên kế hoạch cả tháng trời', hint: 'Chuẩn bị kỹ lắm mới đi được', topic: 'Đi chơi & HỘI' },
  { id: 'lu-54', gibberish: 'Đi Biểng Phải Đem Kỉnh Râm', answer: 'Đi biển phải đem kính râm', hint: 'Phụ kiện không thể thiếu mùa hè', topic: 'Đi chơi & HỘI' },
  { id: 'lu-55', gibberish: 'Tám Chuyển Từ Sảng Tới Chiều', answer: 'Tám chuyện từ sáng tới chiều', hint: 'Gặp hội bạn là nói không ngừng', topic: 'Đi chơi & HỘI' },
  { id: 'lu-56', gibberish: 'Thua Vản Này Bao Trà Sữa', answer: 'Thua ván này bao trà sữa', hint: 'Kèo cược quen thuộc trên bàn game', topic: 'Đi chơi & HỘI' },
  { id: 'lu-57', gibberish: 'Đốt Lửa Chại Nướng Khoai Lang', answer: 'Đốt lửa trại nướng khoai lang', hint: 'Hoạt động buổi tối khi đi cắm trại', topic: 'Đi chơi & HỘI' },
  { id: 'lu-58', gibberish: 'Chạy Xe Mảy Lên Đèo Hải Vân', answer: 'Chạy xe máy lên đèo Hải Vân', hint: 'Cung đường phượt cực đẹp miền Trung', topic: 'Đi chơi & HỘI' },
  { id: 'lu-59', gibberish: 'Đặt Phỏng Homestay View Rừng Thông', answer: 'Đặt phòng homestay view rừng thông', hint: 'Chỗ ở mơ ước mỗi dịp lên núi', topic: 'Đi chơi & HỘI' },
  { id: 'lu-60', gibberish: 'Cầm Điện Thoại Quên Sạc Pin', answer: 'Cầm điện thoại quên sạc pin', hint: 'Ác mộng khi đang chơi game nhóm', topic: 'Đi chơi & HỘI' },
  { id: 'lu-61', gibberish: 'Chia Đều Tiền Bàn Cho Nhanh', answer: 'Chia đều tiền bàn cho nhanh', hint: 'Cách tính tiền gọn nhất hội', topic: 'Đi chơi & HỘI' },
  { id: 'lu-62', gibberish: 'Hẹn Bảy Giờ Chín Giờ Mới Tới', answer: 'Hẹn bảy giờ chín giờ mới tới', hint: 'Giờ dây thun trứ danh', topic: 'Đi chơi & HỘI' },

  // --- Đời thường cực lú (18 lá) ---
  { id: 'lu-63', gibberish: 'Chảy Tụi Cúi Thảng Rồi Nè', answer: 'Cháy túi cuối tháng rồi nè', hint: 'Tình trạng chung trước ngày nhận lương', topic: 'Đời thường cực lú' },
  { id: 'lu-64', gibberish: 'Ơ Nhá Ngù Chọ Khòe Người', answer: 'Ở nhà ngủ cho khỏe người', hint: 'Lý do từ chối kèo cuối tuần', topic: 'Đời thường cực lú' },
  { id: 'lu-65', gibberish: 'Năng Nọng Chày Mớ Luôn Rồi', answer: 'Nắng nóng chảy mỡ luôn rồi', hint: 'Thời tiết buổi trưa mùa hè', topic: 'Đời thường cực lú' },
  { id: 'lu-66', gibberish: 'Mắc Gộc Tiểng Ánh Từ Nhỏ', answer: 'Mất gốc tiếng Anh từ nhỏ', hint: 'Nỗi đau chung của nhiều người', topic: 'Đời thường cực lú' },
  { id: 'lu-67', gibberish: 'Ăng Hét Phâng Thiện Há Luôn', answer: 'Ăn hết phần thiên hạ luôn', hint: 'Trêu đứa bạn ăn khỏe nhất bàn', topic: 'Đời thường cực lú' },
  { id: 'lu-68', gibberish: 'Sảng Thứ Hai Khôn Muốn Dậy', answer: 'Sáng thứ Hai không muốn dậy', hint: 'Nỗi ám ảnh đầu tuần', topic: 'Đời thường cực lú' },
  { id: 'lu-69', gibberish: 'Lương Về Chưa Kịp Ấm Túi', answer: 'Lương về chưa kịp ấm túi', hint: 'Tiền bay nhanh như gió', topic: 'Đời thường cực lú' },
  { id: 'lu-70', gibberish: 'Tắt Bảng Thức Ngủ Thêm Năm Phút', answer: 'Tắt báo thức ngủ thêm năm phút', hint: 'Cú lừa mỗi buổi sáng', topic: 'Đời thường cực lú' },
  { id: 'lu-71', gibberish: 'Mạng Lác Quay Đều Quay Đều', answer: 'Mạng lag quay đều quay đều', hint: 'Khi wifi yếu giữa lúc gay cấn', topic: 'Đời thường cực lú' },
  { id: 'lu-72', gibberish: 'Học Hành Chăm Chỉ Để Đỗ Đạt', answer: 'Học hành chăm chỉ để đỗ đạt', hint: 'Lời dặn dò quen thuộc của gia đình', topic: 'Đời thường cực lú' },
  { id: 'lu-73', gibberish: 'Ngày Mai Bắt Đầu Giảm Cân', answer: 'Ngày mai bắt đầu giảm cân', hint: 'Lời hứa lặp lại mỗi tối', topic: 'Đời thường cực lú' },
  { id: 'lu-74', gibberish: 'Trời Mưa Tầm Tã Kẹt Xe Quá', answer: 'Trời mưa tầm tã kẹt xe quá', hint: 'Cảnh tượng giờ tan tầm', topic: 'Đời thường cực lú' },
  { id: 'lu-75', gibberish: 'Quên Chìa Khóa Ở Trong Nhà', answer: 'Quên chìa khóa ở trong nhà', hint: 'Pha tự nhốt mình ngoài cửa', topic: 'Đời thường cực lú' },
  { id: 'lu-76', gibberish: 'Đọc Lại Mười Lần Vẫn Chưa Hiểu', answer: 'Đọc lại mười lần vẫn chưa hiểu', hint: 'Cảm giác cực lú đích thực', topic: 'Đời thường cực lú' },
  { id: 'lu-77', gibberish: 'Ngủ Quên Quá Giờ Đi Làm', answer: 'Ngủ quên quá giờ đi làm', hint: 'Tỉnh dậy thấy mặt trời lên cao', topic: 'Đời thường cực lú' },
  { id: 'lu-78', gibberish: 'Bật Điều Hòa Đắp Chăn Bông', answer: 'Bật điều hòa đắp chăn bông', hint: 'Sở thích ngủ cực kỳ đối lập', topic: 'Đời thường cực lú' },
  { id: 'lu-79', gibberish: 'Đầu Tuần Mơ Tới Cuối Tuần', answer: 'Đầu tuần mơ tới cuối tuần', hint: 'Tâm trạng sáng thứ Hai', topic: 'Đời thường cực lú' },
  { id: 'lu-80', gibberish: 'Cười Muốn Rớt Cái Hàm Ra', answer: 'Cười muốn rớt cái hàm ra', hint: 'Vui quá mức chịu đựng', topic: 'Đời thường cực lú' },
];

export interface LuNgonTuData {
  roundNumber: number;
  totalRounds: number;
  baseTurnSeconds: number;
  playerOrder: string[];
  turnIndex: number;
  activePlayerId: string;
  /** Nếu có lá Chỉ Định Nạn Nhân -> solverId là người phải giải thay activePlayerId */
  solverId: string;
  /** Nếu có lá Gọi Đồng Đội -> partnerId là người cùng giải */
  partnerId: string | null;
  deck: LuPuzzleCard[];
  twistDeck: LuTwistCard[];
  currentCard: LuPuzzleCard;
  currentTwist: LuTwistCard | null;
  hintShown: boolean;
  scores: Record<string, number>;
  lastOutcome: {
    solved: boolean;
    winnerIds: string[];
    pointsAwarded: number;
    stolenFromId: string | null;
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

function normalizeVi(input: string): string {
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

function pickNextTwist(d: LuNgonTuData, roundNumber: number): LuTwistCard | null {
  // Vòng 1 luôn chơi mượt câu đố gốc để ai cũng hiểu ngay; từ vòng 2 trở đi cứ cách 2-3 vòng có 1 thẻ chức năng (~35%)
  if (roundNumber <= 1 || d.twistDeck.length === 0) return null;
  const shouldTwist = roundNumber % 3 === 0 || crypto.randomInt(0, 100) < 28;
  if (!shouldTwist) return null;
  return d.twistDeck.pop() ?? null;
}

function drawPuzzle(d: LuNgonTuData): LuPuzzleCard {
  if (d.deck.length === 0) {
    d.deck = shuffle(LU_PUZZLE_DECK);
  }
  return d.deck.pop()!;
}

export function initLuNgonTuGame(room: RoomInternal): GenericGameInternalState {
  const connected = room.players.filter((p) => p.connected);
  const participants = connected.length >= 2 ? connected : room.players;
  const playerOrder = shuffle(participants.map((p) => p.id));

  const gs = room.gameSettings ?? {};
  const cfgRounds = Number(gs.roundCount) || Number(room.todConfig.totalRounds) || 12;
  const totalRounds = Math.max(6, Math.min(20, Math.round(cfgRounds)));
  const cfgSec = Number(gs.turnSeconds) || 10;
  const baseTurnSeconds = Math.max(5, Math.min(30, Math.round(cfgSec)));

  const deck = shuffle(LU_PUZZLE_DECK);
  const twistDeck = shuffle(LU_TWIST_DECK);
  const firstCard = deck.pop()!;
  const scores: Record<string, number> = {};
  for (const pid of playerOrder) scores[pid] = 0;

  const firstPlayer = playerOrder[0];
  const data: LuNgonTuData = {
    roundNumber: 1,
    totalRounds,
    baseTurnSeconds,
    playerOrder,
    turnIndex: 0,
    activePlayerId: firstPlayer,
    solverId: firstPlayer,
    partnerId: null,
    deck,
    twistDeck,
    currentCard: firstCard,
    currentTwist: null,
    hintShown: false,
    scores,
    lastOutcome: null,
    lastActionNote: `Vòng 1/${totalRounds} · Tới lượt ${nameOf(room, firstPlayer)} chuẩn bị lật thẻ câu lú!`,
  };

  return {
    gameId: 'lu-ngon-tu',
    phase: 'READY',
    paused: false,
    endsAt: null,
    pausedRemainingMs: null,
    data: data as unknown as Record<string, unknown>,
  };
}

function finishRound(
  _room: RoomInternal,
  game: GenericGameInternalState,
  d: LuNgonTuData,
  solved: boolean,
  winnerIds: string[],
  reasonText: string
): void {
  game.phase = 'REVEAL';
  game.endsAt = null;
  let pointsAwarded = 0;
  let stolenFromId: string | null = null;

  if (solved && winnerIds.length > 0) {
    pointsAwarded = d.currentTwist?.kind === 'double_points' ? 2 : 1;
    for (const wid of winnerIds) {
      d.scores[wid] = (d.scores[wid] ?? 0) + pointsAwarded;
    }
    if (d.currentTwist?.kind === 'steal_point') {
      const leaders = d.playerOrder
        .filter((pid) => !winnerIds.includes(pid) && (d.scores[pid] ?? 0) > 0)
        .sort((a, b) => (d.scores[b] ?? 0) - (d.scores[a] ?? 0));
      if (leaders.length > 0) {
        stolenFromId = leaders[0];
        d.scores[stolenFromId] = Math.max(0, (d.scores[stolenFromId] ?? 0) - 1);
      }
    }
  }

  d.lastOutcome = {
    solved,
    winnerIds,
    pointsAwarded,
    stolenFromId,
    reasonText,
  };
  d.lastActionNote = reasonText;
}

function advanceToNextRound(room: RoomInternal, game: GenericGameInternalState, d: LuNgonTuData): void {
  // Thêm người vào muộn đang online vào hàng đợi
  for (const p of room.players) {
    if (p.connected && !d.playerOrder.includes(p.id)) {
      d.playerOrder.push(p.id);
      if (d.scores[p.id] === undefined) d.scores[p.id] = 0;
    }
  }

  if (d.roundNumber >= d.totalRounds || d.playerOrder.length === 0) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    d.lastActionNote = 'Hết bộ thẻ rồi — xem ai là Vua Giải Lú của hội nha!';
    return;
  }

  d.roundNumber += 1;
  d.turnIndex = (d.turnIndex + 1) % d.playerOrder.length;
  d.activePlayerId = d.playerOrder[d.turnIndex];
  d.solverId = d.activePlayerId;
  d.partnerId = null;
  d.currentCard = drawPuzzle(d);
  d.currentTwist = pickNextTwist(d, d.roundNumber);
  d.hintShown = false;
  d.lastOutcome = null;
  game.phase = 'READY';
  game.endsAt = null;
  d.lastActionNote = d.currentTwist
    ? `Vòng ${d.roundNumber}/${d.totalRounds} có thẻ chức năng: ${d.currentTwist.title}!`
    : `Vòng ${d.roundNumber}/${d.totalRounds} · Tới lượt ${nameOf(room, d.activePlayerId)} lật thẻ!`;
}

export function handleLuNgonTuAction(
  room: RoomInternal,
  game: GenericGameInternalState,
  player: RoomPlayerInternal,
  type: string,
  payload?: Record<string, unknown>
): ActionResult<{ room: RoomInternal }> {
  const d = game.data as unknown as LuNgonTuData;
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
    const fresh = initLuNgonTuGame(room);
    game.phase = fresh.phase;
    game.paused = false;
    game.endsAt = null;
    game.pausedRemainingMs = null;
    game.data = fresh.data;
    return { ok: true, data: { room } };
  }

  // 1. Chọn mục tiêu cho thẻ Chỉ Định Nạn Nhân / Gọi Đồng Đội (ở pha READY)
  if (type === 'pick_twist_target') {
    if (game.phase !== 'READY' || !d.currentTwist?.needsTarget) {
      return { ok: false, code: 'INVALID_PHASE', message: 'Vòng này không cần chọn mục tiêu.' };
    }
    if (player.id !== d.activePlayerId && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người giữ lượt hoặc chủ phòng chọn.' };
    }
    const targetId = typeof payload?.targetPlayerId === 'string' ? payload.targetPlayerId : '';
    if (!targetId || targetId === d.activePlayerId || !d.playerOrder.includes(targetId)) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy chọn một người chơi khác trong bàn.' };
    }
    if (d.currentTwist.kind === 'pick_victim') {
      d.solverId = targetId;
      d.partnerId = null;
      d.lastActionNote = `${nameOf(room, d.activePlayerId)} chỉ định ${nameOf(room, targetId)} giải câu lú vòng này!`;
    } else if (d.currentTwist.kind === 'pick_partner') {
      d.solverId = d.activePlayerId;
      d.partnerId = targetId;
      d.lastActionNote = `${nameOf(room, d.activePlayerId)} kéo ${nameOf(room, targetId)} cùng đoán câu lú!`;
    }
    return { ok: true, data: { room } };
  }

  // 2. Lật thẻ & bắt đầu đếm ngược 10 giây (READY -> PLAYING)
  if (type === 'flip_card') {
    if (game.phase !== 'READY') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Thẻ đã được lật rồi.' };
    }
    if (player.id !== d.activePlayerId && player.id !== d.solverId && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người giữ lượt hoặc chủ phòng lật thẻ.' };
    }
    // Nếu có thẻ cần chọn mục tiêu mà chưa chọn -> tự chọn người kế tiếp cho mượt
    if (d.currentTwist?.kind === 'pick_victim' && d.solverId === d.activePlayerId && d.playerOrder.length > 1) {
      const next = d.playerOrder[(d.turnIndex + 1) % d.playerOrder.length];
      d.solverId = next;
    }
    if (d.currentTwist?.kind === 'pick_partner' && !d.partnerId && d.playerOrder.length > 1) {
      d.partnerId = d.playerOrder[(d.turnIndex + 1) % d.playerOrder.length];
    }

    let sec = d.baseTurnSeconds;
    if (d.currentTwist?.kind === 'five_seconds') sec = 5;
    if (d.currentTwist?.kind === 'extra_five_seconds') sec = d.baseTurnSeconds + 5;

    game.phase = 'PLAYING';
    game.endsAt = now + sec * 1000;
    d.lastActionNote =
      d.currentTwist?.kind === 'free_for_all'
        ? `CẢ BÀN CƯỚP LƯỢT! Ai đọc ra trước trong ${sec} giây là ăn điểm!`
        : `${nameOf(room, d.solverId)} có ${sec} giây để đọc to và giải câu lú!`;
    return { ok: true, data: { room } };
  }

  // 3. Mở gợi ý (PLAYING)
  if (type === 'reveal_hint') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chỉ mở gợi ý khi đang giải đố.' };
    }
    d.hintShown = true;
    return { ok: true, data: { room } };
  }

  // 4. Người giải tự gõ đáp án (PLAYING) -> kiểm tra chuẩn hóa tiếng Việt
  if (type === 'submit_guess') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Hết thời gian đoán rồi.' };
    }
    if (game.endsAt !== null && now >= game.endsAt) {
      finishRound(room, game, d, false, [], 'Hết giờ mất rồi! Mở đáp án xem câu gốc là gì nha.');
      return { ok: true, data: { room } };
    }
    const isFreeForAll = d.currentTwist?.kind === 'free_for_all';
    const isSolverSide = player.id === d.solverId || player.id === d.partnerId;
    if (!isFreeForAll && !isSolverSide) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chỉ người đang giải mới được gõ đáp án.' };
    }
    const rawGuess = typeof payload?.guess === 'string' ? payload.guess.trim() : '';
    if (!rawGuess) {
      return { ok: false, code: 'INVALID_INPUT', message: 'Hãy nhập câu bạn vừa giải được.' };
    }
    if (normalizeVi(rawGuess) === normalizeVi(d.currentCard.answer)) {
      const winners = isFreeForAll
        ? [player.id]
        : d.partnerId
          ? [d.solverId, d.partnerId]
          : [d.solverId];
      const winNames = winners.map((id) => nameOf(room, id)).join(' & ');
      finishRound(room, game, d, true, winners, `Quá đỉnh! ${winNames} giải chuẩn không cần chỉnh!`);
      return { ok: true, data: { room } };
    }
    return { ok: false, code: 'INVALID_INPUT', message: 'Chưa trúng câu gốc rồi — thử đọc to lên lần nữa coi!' };
  }

  // 5. Hội / Chủ phòng chấm ĐÚNG hoặc TRƯỢT khi chơi nói trực tiếp / Voice (PLAYING)
  if (type === 'judge_result') {
    if (game.phase !== 'PLAYING') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Không ở pha chấm đáp án.' };
    }
    if (game.endsAt !== null && now >= game.endsAt) {
      finishRound(room, game, d, false, [], 'Hết giờ mất rồi! Mở đáp án xem câu gốc là gì nha.');
      return { ok: false, code: 'PHASE_CHANGED', message: 'Đã hết thời gian chấm đáp án vòng này.' };
    }
    const isFreeForAll = d.currentTwist?.kind === 'free_for_all';
    const isSolverSide = player.id === d.solverId || player.id === d.partnerId;
    const isParticipant = d.playerOrder.includes(player.id);
    if (!isHost && !isParticipant) {
      return {
        ok: false,
        code: 'NOT_YOUR_TURN',
        message: 'Bạn đang ở chế độ xem nên không thể chấm đáp án vòng này.',
      };
    }
    if (!isHost && (isFreeForAll || isSolverSide)) {
      return {
        ok: false,
        code: 'NOT_YOUR_TURN',
        message: isFreeForAll
          ? 'Ở vòng Cả Bàn Cướp Lượt, chỉ chủ phòng được chốt ai thắng.'
          : 'Người đang giải không tự chấm điểm cho mình được đâu nha!',
      };
    }
    const verdict = payload?.verdict === 'correct' ? 'correct' : 'fail';
    if (verdict === 'correct') {
      let winners: string[];
      if (isFreeForAll) {
        const picked = typeof payload?.winnerId === 'string' && d.playerOrder.includes(payload.winnerId)
          ? payload.winnerId
          : d.activePlayerId;
        winners = [picked];
      } else {
        winners = d.partnerId ? [d.solverId, d.partnerId] : [d.solverId];
      }
      const winNames = winners.map((id) => nameOf(room, id)).join(' & ');
      finishRound(room, game, d, true, winners, `Chuẩn luôn! ${winNames} giải mã thành công!`);
    } else {
      finishRound(
        room,
        game,
        d,
        false,
        [],
        `${nameOf(room, d.solverId)} bị lú mất rồi! Xem đáp án thật ở dưới nha.`
      );
    }
    return { ok: true, data: { room } };
  }

  // 6. Sang thẻ tiếp theo (REVEAL -> READY hoặc GAME_OVER)
  if (type === 'next_card') {
    if (game.phase !== 'REVEAL') {
      return { ok: false, code: 'INVALID_PHASE', message: 'Chưa mở đáp án vòng này.' };
    }
    if (player.id !== d.activePlayerId && player.id !== d.solverId && !isHost) {
      return { ok: false, code: 'NOT_YOUR_TURN', message: 'Chờ người giữ lượt hoặc chủ phòng chuyển thẻ tiếp.' };
    }
    advanceToNextRound(room, game, d);
    return { ok: true, data: { room } };
  }

  return { ok: false, code: 'INVALID_INPUT', message: 'Hành động không hợp lệ trong Lú Hết Nước Chấm!.' };
}

export function tickLuNgonTuTimer(room: RoomInternal, now = Date.now()): string | null {
  const game = room.game;
  if (!game || game.gameId !== 'lu-ngon-tu' || game.paused || game.endsAt === null) {
    return null;
  }
  if (game.phase !== 'PLAYING' || now < game.endsAt) return null;
  const d = game.data as unknown as LuNgonTuData;
  finishRound(
    room,
    game,
    d,
    false,
    [],
    `Hết giờ rồi! Cả hội cùng xem câu gốc thật sự là gì nha!`
  );
  return null;
}

export function handleLuNgonTuPlayerLeft(room: RoomInternal, leftPlayerId: string): boolean {
  const game = room.game;
  if (!game || game.gameId !== 'lu-ngon-tu' || game.phase === 'GAME_OVER') return false;
  const d = game.data as unknown as LuNgonTuData;
  const idx = d.playerOrder.indexOf(leftPlayerId);
  if (idx === -1) return false;

  const wasActive = d.activePlayerId === leftPlayerId || d.solverId === leftPlayerId;
  d.playerOrder.splice(idx, 1);
  if (idx < d.turnIndex) d.turnIndex -= 1;

  if (d.playerOrder.length === 0) {
    game.phase = 'GAME_OVER';
    game.endsAt = null;
    return false;
  }
  if (d.partnerId === leftPlayerId) d.partnerId = null;
  if (wasActive) {
    d.turnIndex = d.turnIndex % d.playerOrder.length;
    d.activePlayerId = d.playerOrder[d.turnIndex];
    d.solverId = d.activePlayerId;
    if (game.phase === 'PLAYING') {
      finishRound(room, game, d, false, [], 'Người đang giải vừa rời bàn — mở đáp án vòng này!');
    }
  }
  return false;
}

export function skipLuNgonTuStuckTurn(room: RoomInternal): void {
  const game = room.game;
  if (!game || game.gameId !== 'lu-ngon-tu' || game.phase === 'GAME_OVER') return;
  const d = game.data as unknown as LuNgonTuData;
  if (game.phase === 'READY') {
    advanceToNextRound(room, game, d);
  } else if (game.phase === 'PLAYING') {
    finishRound(room, game, d, false, [], 'Chủ phòng bỏ qua lượt này — xem đáp án gốc!');
  } else if (game.phase === 'REVEAL') {
    advanceToNextRound(room, game, d);
  }
}

export function buildLuNgonTuView(
  room: RoomInternal,
  game: GenericGameInternalState,
  viewerId: string
): { public: Record<string, unknown>; private: Record<string, unknown> } {
  const d = game.data as unknown as LuNgonTuData;
  const isHost = viewerId === room.hostId;
  const isFreeForAll = d.currentTwist?.kind === 'free_for_all';
  const isSolverSide = viewerId === d.solverId || viewerId === d.partnerId;
  const isParticipant = d.playerOrder.includes(viewerId);

  // Bảo mật đáp án tuyệt đối ở pha PLAYING:
  // - Người đang giải (và đồng đội) KHÔNG bao giờ nhận đáp án
  // - Người vào muộn (không thuộc playerOrder và không phải chủ phòng) KHÔNG nhận đáp án giám khảo
  const canSeeJudgeAnswer =
    game.phase === 'PLAYING' && !isFreeForAll && !isSolverSide && (isParticipant || isHost);

  const scoreboard = d.playerOrder
    .map((pid) => ({
      playerId: pid,
      score: d.scores[pid] ?? 0,
    }))
    .sort((a, b) => b.score - a.score);

  return {
    public: {
      gameId: 'lu-ngon-tu',
      phase: game.phase,
      paused: game.paused,
      endsAt: game.endsAt,
      roundNumber: d.roundNumber,
      totalRounds: d.totalRounds,
      baseTurnSeconds: d.baseTurnSeconds,
      playerOrder: d.playerOrder,
      activePlayerId: d.activePlayerId,
      solverId: d.solverId,
      partnerId: d.partnerId,
      currentTwist: d.currentTwist,
      cardTopic: d.currentCard.topic,
      gibberish: game.phase === 'PLAYING' || game.phase === 'REVEAL' ? d.currentCard.gibberish : null,
      hint: d.hintShown || game.phase === 'REVEAL' ? d.currentCard.hint : null,
      revealedAnswer: game.phase === 'REVEAL' ? d.currentCard.answer : null,
      lastOutcome: d.lastOutcome,
      scores: d.scores,
      scoreboard,
      lastActionNote: d.lastActionNote,
    },
    private: {
      isMyTurn: viewerId === d.activePlayerId || viewerId === d.solverId,
      isSolver: isSolverSide,
      canJudge: game.phase === 'PLAYING' && (((!isFreeForAll && !isSolverSide) && isParticipant) || isHost),
      canFlip: game.phase === 'READY' && (viewerId === d.activePlayerId || viewerId === d.solverId || isHost),
      canNext: game.phase === 'REVEAL' && (viewerId === d.activePlayerId || viewerId === d.solverId || isHost),
      judgeAnswer: canSeeJudgeAnswer ? d.currentCard.answer : null,
    },
  };
}
