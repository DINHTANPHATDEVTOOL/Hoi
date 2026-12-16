// Kho dữ liệu nội dung tiếng Việt thực tế cho 9 trò chơi còn lại trong HỘI

export const MOST_LIKELY_PROMPTS: string[] = [
  'Ai có khả năng ngủ quên ở sân bay hoặc lỡ chuyến xe nhất?',
  'Ai có khả năng rủ cả nhóm đi ăn khuya lúc 1 giờ sáng nhất?',
  'Ai có khả năng lạc đường dù đang bật bản đồ trên tay nhất?',
  'Ai có khả năng chụp 200 tấm ảnh trong chuyến đi nhưng đăng đúng 1 tấm nhất?',
  'Ai có khả năng giữ bí mật cho bạn bè tốt nhất?',
  'Ai có khả năng quên mang bàn chải hoặc sạc điện thoại khi đi du lịch nhất?',
  'Ai có khả năng trở thành người cầm quỹ và tính tiền chuẩn từng đồng nhất?',
  'Ai có khả năng bật khóc khi xem một bộ phim tình cảm nhất?',
  'Ai có khả năng nói “đi chơi nhẹ thôi” rồi kéo cả hội tới sáng nhất?',
  'Ai có khả năng nhắn “đang tới rồi” khi mới vừa bước ra khỏi nhà tắm nhất?',
  'Ai có khả năng bỏ phố lên đồi mở quán cà phê nhỏ nhất?',
  'Ai có khả năng nhớ sinh nhật của tất cả mọi người trong phòng nhất?',
];

export interface HowWellQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
}

export const HOW_WELL_QUESTIONS: HowWellQuestion[] = [
  {
    id: 'HW01',
    prompt: 'Sáng chủ nhật trời mưa mát, nhân vật chính sẽ chọn làm gì đầu tiên?',
    options: ['Ngủ nướng tới trưa', 'Pha cà phê / trà rồi đọc sách', 'Rủ bạn đi ăn phở nóng', 'Dọn dẹp lại phòng cho gọn'],
  },
  {
    id: 'HW02',
    prompt: 'Khi đi du lịch cùng nhóm, nhân vật chính thường nhận vai trò nào?',
    options: ['Lên lịch trình chi tiết', 'Tìm quán ăn ngon nhất vùng', 'Chụp ảnh cho cả hội', 'Đi theo đoàn, sao cũng vui'],
  },
  {
    id: 'HW03',
    prompt: 'Nếu có 1 tuần không dùng mạng xã hội, nhân vật chính sẽ thấy thế nào?',
    options: ['Thấy nhẹ nhõm, quá thích', 'Chịu được 2 ngày rồi nhớ', 'Bứt rứt ngay buổi tối đầu', 'Vẫn nhắn tin riêng liên tục'],
  },
  {
    id: 'HW04',
    prompt: 'Món cứu đói lúc 11 giờ đêm chân ái của nhân vật chính là gì?',
    options: ['Mì gói thêm trứng', 'Bánh mì nóng giòn', 'Trái cây hoặc sữa chua', 'Nhịn luôn đi ngủ cho khỏe'],
  },
  {
    id: 'HW05',
    prompt: 'Khi gặp chuyện buồn, phản xạ đầu tiên của nhân vật chính là gì?',
    options: ['Ở một mình nghe nhạc', 'Gọi ngay cho một người thân', 'Đi dạo hoặc lái xe hóng gió', 'Làm việc khác cho quên đi'],
  },
  {
    id: 'HW06',
    prompt: 'Kiểu chuyến đi trong mơ của nhân vật chính là gì?',
    options: ['Nhà gỗ trên đồi thông yên tĩnh', 'Biển xanh nắng vàng nằm đọc sách', 'Khám phá ẩm thực phố cổ', 'Phượt đường dài cùng hội bạn'],
  },
  {
    id: 'HW07',
    prompt: 'Điểm yếu “dễ thương” nhất của nhân vật chính khi mua sắm là gì?',
    options: ['Đồ trang trí nhỏ xinh', 'Đồ ăn vặt và trà sữa', 'Quần áo tông màu quen thuộc', 'Sách mua về nhưng chưa kịp đọc'],
  },
  {
    id: 'HW08',
    prompt: 'Trong một buổi tụ họp đông người, nhân vật chính thường ở đâu?',
    options: ['Giữa vòng tròn kể chuyện', 'Góc yên tĩnh trò chuyện nhóm nhỏ', 'Khu vực đồ ăn thức uống', 'Đứng quan sát rồi cười theo'],
  },
  {
    id: 'HW09',
    prompt: 'Khi đi quán cà phê lạ, nhân vật chính thường gọi món theo kiểu nào?',
    options: ['Trung thành đúng 1 món quen', 'Hỏi nhân viên món bán chạy nhất', 'Chọn món nghe tên lạ nhất menu', 'Nhìn bạn gọi gì rồi gọi theo'],
  },
  {
    id: 'HW10',
    prompt: 'Nếu đột nhiên được tặng 1 ngày nghỉ không báo trước, nhân vật chính sẽ làm gì?',
    options: ['Nằm nhà xem phim từ sáng tới tối', 'Chạy xe đi đâu đó gần thành phố', 'Hẹn một người bạn thân đi ăn', 'Làm nốt việc cá nhân còn dang dở'],
  },
  {
    id: 'HW11',
    prompt: 'Phong cách nhắn tin đặc trưng của nhân vật chính là gì?',
    options: ['Nhắn một lèo 5–6 dòng ngắn liên tiếp', 'Viết một đoạn dài đầy đủ dấu câu', 'Gửi tin nhắn thoại cho nhanh', 'Đọc xong suy nghĩ rồi trả lời sau'],
  },
  {
    id: 'HW12',
    prompt: 'Mùa nào trong năm khiến nhân vật chính thấy dễ chịu nhất?',
    options: ['Cuối thu se lạnh', 'Đầu xuân mát mẻ', 'Mùa hè nắng rực để đi biển', 'Mùa mưa ngồi trong nhà nghe nhạc'],
  },
  {
    id: 'HW13',
    prompt: 'Khi chuẩn bị hành lý đi chơi 3 ngày, nhân vật chính thuộc kiểu nào?',
    options: ['Soạn sẵn từ 3 ngày trước', 'Tối hôm trước mới xếp gọn gàng', 'Sáng đi mới nhét vội vào ba lô', 'Gọn nhẹ tối đa, thiếu thì mua'],
  },
  {
    id: 'HW14',
    prompt: 'Điều gì dễ làm nhân vật chính vui lên ngay lập tức nhất?',
    options: ['Một món ăn đúng ý', 'Một lời khen chân thành', 'Thời tiết đẹp bất ngờ', 'Một tin nhắn hỏi thăm từ bạn cũ'],
  },
];

export const ANONYMOUS_BOX_SUGGESTIONS: string[] = [
  'Cảm ơn một người trong phòng vì một điều nhỏ họ đã làm cho bạn gần đây.',
  'Điều bạn luôn muốn hỏi cả nhóm nhưng bình thường hơi ngại mở lời?',
  'Một lời chúc thật lòng bạn muốn gửi cho cả hội trong năm tới.',
  'Khoảnh khắc nào bên nhóm bạn này khiến bạn thấy ấm lòng nhất?',
];

export interface UntoldCard {
  id: string;
  layer: 1 | 2 | 3;
  layerLabel: string;
  prompt: string;
}

export const UNTOLD_CARDS: UntoldCard[] = [
  { id: 'U01', layer: 1, layerLabel: 'Tầng 1 • Gõ cửa', prompt: 'Một thói quen nhỏ mỗi ngày giúp bạn giữ bình tĩnh khi cuộc sống bận rộn là gì?' },
  { id: 'U02', layer: 1, layerLabel: 'Tầng 1 • Gõ cửa', prompt: 'Mùi hương hoặc âm thanh nào lập tức đưa bạn quay về ký ức tuổi thơ?' },
  { id: 'U03', layer: 1, layerLabel: 'Tầng 1 • Gõ cửa', prompt: 'Cuốn sách, bộ phim hoặc bài hát nào đã ở bên bạn trong giai đoạn khó khăn?' },
  { id: 'U04', layer: 1, layerLabel: 'Tầng 1 • Gõ cửa', prompt: 'Một nơi chốn bình dị nào khiến bạn cảm thấy dễ thở nhất mỗi khi quay lại?' },
  { id: 'U05', layer: 1, layerLabel: 'Tầng 1 • Gõ cửa', prompt: 'Điều nhỏ bé nào trong tuần vừa rồi khiến bạn bất giác mỉm cười?' },
  { id: 'U06', layer: 2, layerLabel: 'Tầng 2 • Ngồi xuống', prompt: 'Có lời khen nào từ một người bình thường mà bạn vẫn nhớ tới tận hôm nay không?' },
  { id: 'U07', layer: 2, layerLabel: 'Tầng 2 • Ngồi xuống', prompt: 'Điều gì bạn từng rất sợ mất, nhưng khi trải qua rồi lại thấy mình trưởng thành hơn?' },
  { id: 'U08', layer: 2, layerLabel: 'Tầng 2 • Ngồi xuống', prompt: 'Nếu được gửi một bức thư ngắn cho bản thân năm 18 tuổi, câu đầu tiên bạn viết là gì?' },
  { id: 'U09', layer: 2, layerLabel: 'Tầng 2 • Ngồi xuống', prompt: 'Bạn đã từng thay đổi hoàn toàn góc nhìn về một chuyện gì đó sau khi trưởng thành?' },
  { id: 'U10', layer: 2, layerLabel: 'Tầng 2 • Ngồi xuống', prompt: 'Khoảnh khắc nào khiến bạn nhận ra mình đang sống đúng nhịp với bản thân?' },
  { id: 'U11', layer: 3, layerLabel: 'Tầng 3 • Mở lòng', prompt: 'Có điều gì bạn đang ấp ủ cho riêng mình nhưng chưa kể với nhiều người không?' },
  { id: 'U12', layer: 3, layerLabel: 'Tầng 3 • Mở lòng', prompt: 'Trong tình bạn, điều gì khiến bạn cảm thấy an toàn và được là chính mình nhất?' },
  { id: 'U13', layer: 3, layerLabel: 'Tầng 3 • Mở lòng', prompt: 'Một lời xin lỗi hoặc lời cảm ơn bạn thấy mình vẫn còn nợ ai đó (hoặc chính mình)?' },
  { id: 'U14', layer: 3, layerLabel: 'Tầng 3 • Mở lòng', prompt: 'Khi cảm thấy yếu lòng nhất, bạn mong người thân thiết bên cạnh làm gì cho bạn?' },
  { id: 'U15', layer: 3, layerLabel: 'Tầng 3 • Mở lòng', prompt: 'Điều gì ở bản thân hiện tại mà bạn muốn trân trọng và giữ gìn suốt nhiều năm tới?' },
];

export interface TeamCipherWord {
  word: string;
  forbidden: [string, string, string];
}

export const TEAM_CIPHER_WORDS: TeamCipherWord[] = [
  { word: 'Bánh mì pate', forbidden: ['Bánh', 'Thịt', 'Ăn sáng'] },
  { word: 'Đà Lạt', forbidden: ['Lạnh', 'Hoa', 'Thông'] },
  { word: 'Cà phê sữa đá', forbidden: ['Đắng', 'Sữa', 'Uống'] },
  { word: 'Lửa trại', forbidden: ['Cháy', 'Củi', 'Cắm trại'] },
  { word: 'Xe máy', forbidden: ['Chạy', 'Hai bánh', 'Xăng'] },
  { word: 'Chợ đêm', forbidden: ['Mua', 'Tối', 'Đồ ăn'] },
  { word: 'Mưa rào', forbidden: ['Nước', 'Trời', 'Ướt'] },
  { word: 'Hội An', forbidden: ['Đèn lồng', 'Phố cổ', 'Quảng Nam'] },
  { word: 'Trà chanh', forbidden: ['Chua', 'Vỉa hè', 'Uống'] },
  { word: 'Đồng hồ báo thức', forbidden: ['Sáng', 'Ngủ', 'Kêu'] },
  { word: 'Bún đậu mắm tôm', forbidden: ['Đậu', 'Mắm', 'Bún'] },
  { word: 'Sạc dự phòng', forbidden: ['Pin', 'Điện thoại', 'Dây'] },
  { word: 'Bãi biển', forbidden: ['Cát', 'Sóng', 'Bơi'] },
  { word: 'Quạt máy', forbidden: ['Gió', 'Mát', 'Điện'] },
  { word: 'Áo mưa', forbidden: ['Mặc', 'Ướt', 'Trời'] },
  { word: 'Karaoke', forbidden: ['Hát', 'Nhạc', 'Micro'] },
  { word: 'Phở bò', forbidden: ['Nước dùng', 'Bánh phở', 'Thịt'] },
  { word: 'Hồ Xuân Hương', forbidden: ['Đà Lạt', 'Nước', 'Đạp vịt'] },
  { word: 'Lều cắm trại', forbidden: ['Ngủ', 'Rừng', 'Vải'] },
  { word: 'Bánh tráng nướng', forbidden: ['Trứng', 'Đà Lạt', 'Giòn'] },
  { word: 'Tàu hỏa', forbidden: ['Đường ray', 'Ga', 'Toa'] },
  { word: 'Bình giữ nhiệt', forbidden: ['Nước', 'Nóng', 'Lạnh'] },
  { word: 'Kính râm', forbidden: ['Nắng', 'Mắt', 'Đeo'] },
  { word: 'Chụp ảnh film', forbidden: ['Máy ảnh', 'Cuộn', 'Rửa ảnh'] },
  { word: 'Đèn dầu', forbidden: ['Sáng', 'Lửa', 'Tối'] },
  { word: 'Trà gừng', forbidden: ['Ấm', 'Cay', 'Uống'] },
  { word: 'Bản đồ giấy', forbidden: ['Đường', 'Tìm', 'Du lịch'] },
  { word: 'Gối cổ', forbidden: ['Ngủ', 'Máy bay', 'Xe'] },
  { word: 'Quán vỉa hè', forbidden: ['Ghế nhựa', 'Đường', 'Ăn'] },
  { word: 'Sương mù', forbidden: ['Sáng sớm', 'Trắng', 'Lạnh'] },
  { word: 'Bánh xèo', forbidden: ['Vàng', 'Giòn', 'Rau sống'] },
  { word: 'Đàn guitar', forbidden: ['Dây', 'Hát', 'Nhạc'] },
  { word: 'Võng xếp', forbidden: ['Nằm', 'Đu đưa', 'Ngủ'] },
  { word: 'Chè thái', forbidden: ['Ngọt', 'Sầu riêng', 'Đá'] },
  { word: 'Hộ chiếu', forbidden: ['Sân bay', 'Nước ngoài', 'Sổ'] },
  { word: 'Nến thơm', forbidden: ['Mùi', 'Đốt', 'Phòng'] },
];

export interface OddOneOutPair {
  civilian: string;
  impostor: string;
  category: string;
}

export const ODD_ONE_OUT_PAIRS: OddOneOutPair[] = [
  { civilian: 'Bánh mì', impostor: 'Xôi mặn', category: 'Ăn sáng' },
  { civilian: 'Cà phê sữa đá', impostor: 'Trà sữa', category: 'Đồ uống' },
  { civilian: 'Phở bò', impostor: 'Bún bò Huế', category: 'Món nước' },
  { civilian: 'Đà Lạt', impostor: 'Sa Pa', category: 'Du lịch' },
  { civilian: 'Lều cắm trại', impostor: 'Homestay', category: 'Chỗ ở' },
  { civilian: 'Xe khách', impostor: 'Tàu hỏa', category: 'Di chuyển' },
  { civilian: 'Đàn guitar', impostor: 'Đàn ukulele', category: 'Âm nhạc' },
  { civilian: 'Bánh tráng trộn', impostor: 'Bánh tráng nướng', category: 'Ăn vặt' },
  { civilian: 'Đèn dầu', impostor: 'Nến thơm', category: 'Ánh sáng' },
  { civilian: 'Hồ bơi', impostor: 'Bãi biển', category: 'Nghỉ dưỡng' },
];

export interface PickDontDodgeItem {
  id: string;
  optionA: string;
  optionB: string;
}

export const PICK_DONT_DODGE_ITEMS: PickDontDodgeItem[] = [
  {
    id: 'PD01',
    optionA: 'Đi du lịch một mình 1 tháng không điện thoại',
    optionB: 'Đi cùng 10 người bạn nhưng không được tự chọn bất kỳ quán ăn nào',
  },
  {
    id: 'PD02',
    optionA: 'Sống trong căn nhà gỗ trên đồi mát quanh năm nhưng cách trung tâm 40 phút',
    optionB: 'Ở căn hộ nhỏ ngay trung tâm bước xuống là có đủ quán xá',
  },
  {
    id: 'PD03',
    optionA: 'Luôn đến sớm 30 phút ở mọi cuộc hẹn',
    optionB: 'Luôn đến muộn 10 phút nhưng lúc nào cũng mang theo đồ uống cho cả nhóm',
  },
  {
    id: 'PD04',
    optionA: 'Cả đời chỉ được ăn món nước (phở, bún, hủ tiếu…)',
    optionB: 'Cả đời chỉ được ăn món khô (cơm, bánh mì, xôi…)',
  },
  {
    id: 'PD05',
    optionA: 'Biết trước thời tiết chính xác 100% cả năm',
    optionB: 'Không bao giờ bị kẹt xe hay trễ chuyến bay/tàu',
  },
  {
    id: 'PD06',
    optionA: 'Quay lại một chuyến đi cũ đáng nhớ nhất đời mình',
    optionB: 'Đi một nơi hoàn toàn mới nhưng không được xem review trước',
  },
  {
    id: 'PD07',
    optionA: 'Mỗi tuần chỉ làm việc 3 ngày nhưng lương giữ nguyên',
    optionB: 'Làm 5 ngày bình thường nhưng được nghỉ phép du lịch 2 tháng/năm',
  },
  {
    id: 'PD08',
    optionA: 'Có khả năng nói thành thạo mọi ngoại ngữ',
    optionB: 'Có khả năng chơi thành thạo mọi nhạc cụ',
  },
];

export const TRIP_MISSIONS_DECK: string[] = [
  'Khiến ít nhất 2 người trong nhóm đồng thanh khen một món ăn hoặc đồ uống bất kỳ.',
  'Mượn được một đồ vật nhỏ (bút, khăn giấy, dây sạc…) từ ai đó mà không nói tên đồ vật đó.',
  'Rủ được cả nhóm cùng cụng ly hoặc nâng cốc nước ít nhất 1 lần do bạn khởi xướng.',
  'Khen thật tự nhiên một chi tiết trang phục của 2 người khác nhau trong buổi hôm nay.',
  'Nhắc đến từ “Đà Lạt” 3 lần trong 3 câu chuyện khác nhau mà không ai nghi ngờ.',
  'Chụp được một tấm ảnh nhóm có mặt ít nhất 3 người đang cười thật tươi.',
  'Nhờ một người khác giữ giúp món đồ của bạn trong ít nhất 2 phút rồi mới xin lại.',
  'Bắt đầu một chủ đề bàn luận về đồ ăn khiến ít nhất 3 người hưởng ứng sôi nổi.',
  'Đổi chỗ ngồi với một người khác một cách hoàn toàn tự nhiên.',
  'Khiến ai đó tự nguyện kể một kỷ niệm cũ trong quá khứ của họ.',
  'Hỏi giờ ai đó dù trên tay hoặc gần bạn vẫn có điện thoại.',
  'Gợi ý một bài hát và được cả nhóm mở nghe ít nhất 30 giây.',
  'Làm động tác vươn vai thật tự nhiên khiến ít nhất 1 người khác làm theo.',
  'Dùng một câu thành ngữ tiếng Việt trong cuộc nói chuyện mà không ai bật cười nghi ngờ.',
  'Mời được ít nhất 2 người uống nước hoặc ăn thêm một món trên bàn.',
  'Kể một câu chuyện ngắn có nhắc tới “mùa mưa” một cách mượt mà.',
  'Hỏi xem mọi người thích biển hay núi và khiến ít nhất 2 người tranh luận vui vẻ.',
  'Xin một lời khuyên nhỏ (về phim, sách hoặc quán ăn) từ người ngồi cách xa bạn nhất.',
  'Vô tình ngáp nhẹ hoặc nhìn ra cửa sổ khiến ít nhất 1 người khác nhìn theo.',
  'Gọi đúng tên đầy đủ (họ hoặc tên đệm) của 2 người trong phòng một cách thật tự nhiên.',
  'Đặt một câu hỏi bắt đầu bằng “Hồi xưa…” trong cuộc trò chuyện.',
  'Chia sẻ một mẹo nhỏ đời thường mà ít nhất 1 người gật gù đồng ý.',
  'Rủ ít nhất 1 người cùng đứng dậy đi lấy nước hoặc đi dạo vài bước.',
  'Nhắc đến một món ăn vặt tuổi thơ khiến ai đó phải thốt lên “nhớ ghê!”.',
  'Khiến ai đó đọc to một chữ hoặc con số bất kỳ xuất hiện trong phòng.',
  'Tự nhiên khen thời tiết hoặc không khí hôm nay 2 lần ở hai thời điểm khác nhau.',
  'Hỏi ai đó xem họ thường đi ngủ lúc mấy giờ vào cuối tuần.',
  'Khiến cả bàn im lặng lắng nghe một câu hỏi bất ngờ của bạn trong ít nhất 3 giây.',
];
