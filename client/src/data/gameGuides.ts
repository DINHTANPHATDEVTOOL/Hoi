import type { GameId } from './games';

export interface GameGuide {
  summary: string;
  steps: string[];
  tips: string[];
}

export const GAME_GUIDES: Record<GameId, GameGuide> = {
  'truth-or-dare': {
    summary: 'Lần lượt từng người chọn nói thật lòng hoặc làm thử thách vui ngay tại bàn.',
    steps: [
      'Tới lượt ai thì người đó bấm chọn THẬT (trả lời câu hỏi) hoặc THÁCH (làm thử thách).',
      'Lá bài hiện chung cho cả hội cùng xem. Người tới lượt làm ngoài đời trước khi hết giờ.',
      'Mọi người cổ vũ và xác nhận; xong rồi thì bấm Hoàn thành để sang lượt kế tiếp.',
    ],
    tips: [
      'Mỗi người có 1 lần Đổi bài nếu gặp lá chưa phù hợp.',
      'Chủ phòng có thể tạm dừng hoặc bỏ qua lượt nếu ai đó tạm mất kết nối.',
    ],
  },
  'most-likely': {
    summary: 'Cả nhóm bỏ phiếu kín xem ai phù hợp nhất với từng tình huống dở khóc dở cười.',
    steps: [
      'Một câu hỏi tình huống hiện lên cho tất cả mọi người cùng đọc.',
      'Mỗi người bí mật chạm chọn 1 thành viên trong phòng (có thể chọn chính mình).',
      'Khi mọi người bầu xong, kết quả mở đồng loạt dạng biểu đồ % kèm vương miện cho người nhiều phiếu nhất.',
    ],
    tips: [
      'Dành 15–30 giây kể lý do bầu chọn ngoài đời trước khi chủ phòng bấm Câu tiếp theo.',
      'Cuối ván có tổng kết người được gọi tên nhiều nhất và người bắt sóng đa số chuẩn nhất.',
    ],
  },
  'how-well': {
    summary: 'Mỗi vòng có 1 người ra đề — cả hội đoán xem người đó sẽ chọn câu nào.',
    steps: [
      'Người ra đề đọc câu hỏi và chọn đáp án đúng nhất với mình (A, B, C hoặc D).',
      'Cùng lúc đó, mấy đứa còn lại đoán xem người đó sẽ chọn đáp án nào.',
      'Mọi người chọn xong thì mở đáp án — ai đoán trúng được +100 điểm.',
    ],
    tips: [
      'Cả bàn chọn song song cho nhanh, không cần đợi nhau.',
      'Mọi lựa chọn đều giữ kín cho tới lúc cùng mở kết quả.',
    ],
  },
  'two-truths': {
    summary: 'Người kể viết 2 chuyện thật và 1 chuyện xạo — cả hội hỏi xoáy để tìm ra câu xạo.',
    steps: [
      'Người kể nhập 3 câu ngắn và đánh dấu đúng 1 câu là GIẢ. Thứ tự 3 câu được xáo thành LÁ A, B, C.',
      'Cả hội đọc 3 lá, hỏi xoáy ngoài đời rồi bí mật chọn lá nghi là xạo.',
      'Mở kết quả: đoán trúng được +1 điểm; người kể được +1 điểm cho mỗi đứa bị lừa.',
    ],
    tips: [
      'Câu nào xạo thì lát nữa mở kết quả mới biết.',
      'Trộn 1 chi tiết đời thường vào câu xạo để đánh lạc hướng cả bàn!',
    ],
  },
  'anonymous-box': {
    summary: 'Có chuyện muốn nói mà ngại? Bỏ vào hòm chung rồi cả hội mở đọc dần, không hiện tên.',
    steps: [
      'Mỗi người viết 1–3 lá thư (gửi chung cho cả hội hoặc gửi riêng tới một người, có gợi ý bấm 1 chạm).',
      'Gửi xong hết, chủ bàn bấm Đóng hòm & bắt đầu đọc.',
      'Từng lá thư được xáo ngẫu nhiên và mở lên để cả hội đọc rồi trò chuyện ngoài đời.',
    ],
    tips: [
      'Trò tâm sự không tính điểm, không bảng xếp hạng.',
      'Không hiện tên người gửi và không lưu lại sau buổi chơi; câu nào ngại cứ bấm Câu khác nha.',
    ],
  },
  'untold-stories': {
    summary: 'Ngồi lại kể nhau nghe theo 3 tầng từ nhẹ nhàng tới sâu hơn. Câu nào ngại cứ bỏ qua.',
    steps: [
      'Chủ bàn chọn tầng câu hỏi: Tầng 1 (Gõ cửa), Tầng 2 (Ngồi xuống) hoặc Tầng 3 (Mở lòng).',
      'Người tới lượt kể chuyện ngoài đời, không đếm giờ.',
      'Kể xong bấm Mình kể xong rồi để sang lượt, hoặc bấm Câu khác nha bất kỳ lúc nào.',
    ],
    tips: [
      'Không điểm số, không xếp hạng và không đồng hồ gây áp lực.',
      'Khi đổi câu, bài mới vẫn giữ đúng tầng bạn đang chọn.',
    ],
  },
  'team-cipher': {
    summary: 'Hai đội luân phiên diễn tả từ khóa bí mật bằng lời nói hoặc động tác trong 60 giây.',
    steps: [
      'Chia 2 đội (Đội Thông Xanh & Đội Đất Nung). Chủ phòng bấm Chốt đội để vào lượt 1.',
      'Người diễn tả bấm Bắt đầu lượt (60 giây): chỉ màn hình người diễn tả hiện từ khóa bí mật và 3 từ cấm.',
      'Lượt 1–2 diễn tả bằng lời (tránh nhắc từ gốc và 3 từ cấm); lượt 3–4 chỉ dùng động tác. Đồng đội đoán trúng thì bấm Đoán đúng (+1).',
    ],
    tips: [
      'Mỗi lượt được tối đa 2 lần Bỏ qua nếu gặp từ quá khó.',
      'Hết 60 giây, máy chủ tự khóa điểm và mở danh sách các từ vừa chơi.',
    ],
  },
  'odd-one-out': {
    summary: 'Mọi người nhận cùng một từ khóa, riêng 1–2 Kẻ lạc quẻ nhận từ gần nghĩa — tìm ra kẻ trà trộn!',
    steps: [
      'Mỗi người xem kín từ khóa trên điện thoại riêng (có nút Che màn hình tránh nhìn trộm) rồi bấm Tôi đã nhớ.',
      'Lần lượt từng người nói 1 cụm từ ngắn mô tả từ của mình mà không lộ quá rõ.',
      'Cả nhóm thảo luận và bỏ phiếu kín loại 1 người nghi là Kẻ lạc quẻ. Loại hết Kẻ lạc quẻ là Dân thường thắng!',
    ],
    tips: [
      'Ngay cả Kẻ lạc quẻ cũng không biết mình có lạc quẻ hay không — hãy lắng nghe thật kỹ mô tả của mọi người.',
      'Nếu số Kẻ lạc quẻ bằng hoặc nhiều hơn Dân thường còn lại thì Kẻ lạc quẻ thắng.',
    ],
  },
  'pick-dont-dodge': {
    summary: 'Hai cái khó chọn — bỏ phiếu kín rồi nghe phe ít người giải thích lý do.',
    steps: [
      'Đọc kỹ lựa chọn A và lựa chọn B trên màn hình.',
      'Mỗi người bí mật chọn phe mình nghiêng về hơn.',
      'Mở tỷ lệ 2 phe; phe ít người hơn kể lý do coi sao lại chọn vậy!',
    ],
    tips: [
      'Không có đúng sai hay xếp hạng thắng thua — cuối ván có danh hiệu “Người ngược dòng nhất hội”.',
    ],
  },
  'trip-missions': {
    summary: 'Mỗi đứa nhận nhiệm vụ riêng chạy suốt chuyến đi — làm cho kín, cuối buổi khui.',
    steps: [
      'Mỗi người nhận riêng 2 nhiệm vụ bí mật không trùng ai (có nút Che màn hình và 1 lần Đổi nhiệm vụ).',
      'Âm thầm làm tự nhiên trong lúc đi chơi, xong thì bấm Báo đã hoàn thành.',
      'Cuối buổi, chủ bàn bấm Khui nhiệm vụ thôi để lần lượt mở từng người và cả hội cùng xác nhận.',
    ],
    tips: [
      'Đừng để ai đoán ra bạn đang làm nhiệm vụ — đó mới là phần vui nhất lúc tổng kết!',
      'Phòng có người online vẫn được giữ xuyên suốt buổi đi chơi.',
    ],
  },
  'tien-len': {
    summary: 'Bộ bài Tây 52 lá chia 13 lá mỗi người (2–4 người ngồi chiếu) — đánh hết bài trước để về Nhất.',
    steps: [
      'Thứ tự lá: 3 < 4 < … < K < A < 2 (Heo lớn nhất). Cùng giá trị xét chất: ♠ Bích < ♣ Chuồn < ♦ Rô < ♥ Cơ.',
      'Chạm chọn các lá hợp lệ (Lá lẻ, Đôi, Sám cô, Sảnh từ 3 lá không chứa 2, Tứ quý, 3–4 Đôi thông) rồi bấm Đánh bài.',
      'Nếu không chặn được thì bấm Bỏ lượt. Khi mọi người khác bỏ lượt, người đánh cuối dọn bàn và mở vòng mới tự do.',
    ],
    tips: [
      'Chặt Heo chuẩn: 3 đôi thông chặt 1 Heo; Tứ quý chặt 1 Heo, Đôi Heo và 3 đôi thông; 4 đôi thông chặt cả Tứ quý.',
      'Bài trên tay mỗi người được giữ kín tuyệt đối trên máy chủ.',
    ],
  },
  'xi-dach': {
    summary: 'Nhà Cái đối đầu các Nhà Con — rút bài gần 21 điểm nhất mà không bị Quắc (> 21).',
    steps: [
      'Mỗi nhà được chia 2 lá bí mật (J, Q, K tính 10; A tính 11, 10 hoặc 1 tối ưu). Có Xì Bàng (A–A) hoặc Xì Dách (A + 10/J/Q/K) thắng trắng!',
      'Lượt các Nhà Con: bấm Rút thêm lá (tối đa 5 lá; đủ 5 lá ≤ 21 là Ngũ Linh!) hoặc Dằn bài khi đủ từ 16 điểm trở lên.',
      'Lượt Nhà Cái: khi đủ từ 15 điểm trở lên, Nhà Cái có thể rút thêm hoặc bấm Mở bài & Xét tất cả để tính thắng/thua/hòa.',
    ],
    tips: [
      'Thứ tự mạnh: Xì Bàng > Xì Dách > Ngũ Linh > 21…16 điểm > Chưa đủ tuổi / Quắc (> 21).',
      'Bài úp của Nhà Cái và các nhà khác tuyệt đối không gửi xuống máy người chơi trước khi mở bài.',
    ],
  },
  'doi-sac': {
    summary: 'Đánh cùng màu hoặc số, dùng lá chặn lượt, đổi chiều, +2 và đổi màu để hết bài trước cả hội.',
    steps: [
      'Mỗi người nhận 7 lá riêng (4 sắc màu kèm 4 ký hiệu hình học: ◆ Xanh Thông, ● Cam San Hô, ★ Vàng Mù Tạt, ▲ Lam Mây).',
      'Đến lượt, chạm lá sáng đánh được (cùng màu, cùng số/chức năng hoặc lá Đổi màu). Không đánh được thì bấm Rút 1 lá.',
      'Khi còn 1–2 lá, nhớ bấm nút “Còn một lá!” kẻo bạn khác bấm “Bắt lỗi!” phạt rút +2 lá.',
    ],
    tips: [
      'Đánh hết lá cuối cùng là thắng ván ngay.',
      'Khi chỉ có 2 người chơi, lá Đổi chiều hoạt động như Chặn lượt (bạn đi tiếp luôn!).',
    ],
  },
  'tin-hay-xao': {
    summary: 'Úp 1–4 lá bài xuống bàn và tuyên bố theo thứ tự A→K. Người kế tiếp chọn Tin hoặc hô “Xạo nha!” — đoán sai ôm hết chồng bài.',
    steps: [
      'Chia đều 52 lá bài cho 3–8 người ngồi bàn. Giá trị cần tuyên bố tăng dần từng lượt từ A → 2 → … → K.',
      'Đến lượt, chọn 1–4 lá bất kỳ (thật hoặc xạo đều được!) rồi bấm Úp bài theo giá trị lượt đó.',
      'Người kế tiếp bấm Tin (để qua lượt) hoặc Xạo nha! (mở mặt bài vừa úp): bắt đúng thì người đánh ôm hết chồng bài; bắt sai thì người bắt ôm hết!',
    ],
    tips: [
      'Người vừa úp lá cuối cùng trên tay vẫn phải qua lượt Tin / Xạo nha! của người kế tiếp trước khi thắng.',
      'Mặt các lá bài úp được giữ kín hoàn toàn trên máy chủ cho tới khi có người bấm Xạo nha!.',
    ],
  },
  'ai-la-thu-pham': {
    summary: 'Tìm ra Ai gây án / bị hại, ở Phòng nào và bằng Hung khí gì! Số thẻ tự cân bằng theo số người chơi (N + 1 thẻ/loại), mỗi người cầm đúng 3 lá.',
    steps: [
      'Đầu ván, máy chủ công khai danh sách N + 1 Nhân vật, Phòng và Hung khí. 1 bộ 3 giấu vào Hồ sơ bí mật; mỗi người chơi nhận đúng 3 lá (1 Nhân vật, 1 Phòng, 1 Hung khí).',
      'Tung 2 xúc xắc và bắt buộc đi đúng số ô ngoài hành lang (hoặc bước vào phòng còn chỗ — mỗi phòng chứa tối đa 2 người).',
      'Khi 2 người chung phòng, người vào sau được đoán: “Nhân vật A · Phòng B · Hung khí C”. Cả bàn chỉ thấy kết quả ĐÚNG hay SAI (không lộ trúng mấy lá); nếu trúng 1–3 lá, người bị hỏi chọn kín 1 lá đưa riêng cho người hỏi xem!',
    ],
    tips: [
      'Mỗi phòng chỉ chứa tối đa 2 người — phòng đủ 2/2 phải đợi 1 người rời đi mới vào được.',
      'Chủ phòng có thể đổi giữa 3 bản đồ: Quán Cà Phê Nhỏ, Căn Nhà Trên Đồi và Chuyến Tàu Đêm.',
    ],
  },
  'mat-thu-quan-nho': {
    summary: 'Mỗi người giữ 1 lá, đến lượt rút thêm 1 lá rồi chọn đánh 1 lá để đoán bài, xem kín, bảo vệ hoặc loại đối thủ.',
    steps: [
      'Bộ 16 lá gồm 8 nhân vật (điểm 1–8). Đầu vòng úp bỏ bí mật 1 lá để không ai đếm được 100% bài.',
      'Đến lượt, bạn có 2 lá trên tay: chọn 1 lá đánh ra và kích hoạt năng lực (chọn mục tiêu nếu cần).',
      'Ai sống sót cuối cùng trong vòng hoặc giữ lá điểm cao nhất khi hết chồng rút sẽ nhận +1 dấu sáp. Đủ 3–4 dấu sáp là thắng trận!',
    ],
    tips: [
      'Cầm Nhân Viên Kín Miệng (7) cùng Shipper (5) hoặc Quản Lý (6) thì bắt buộc phải đánh lá 7.',
      'Giữ Chủ Quán Bí Ẩn (8) rất mạnh khi so điểm cuối vòng, nhưng đánh hoặc bị ép bỏ lá này sẽ bị loại ngay!',
    ],
  },
  'dem-o-hoi': {
    summary: 'Ban ngày ngồi chung bàn, ban đêm chưa biết ai là bạn. 6 vai (Sói, Dân làng, Tiên tri, Bảo vệ, Phù thủy, Thợ săn), hệ thống tự làm quản trò.',
    steps: [
      'Đầu ván, chạm Xem vai → Che lại → Đã hiểu vai. Ban đêm giữ kín máy và thao tác theo lượt (Bảo vệ → Sói → Tiên tri → Phù thủy).',
      'Trời sáng công bố ai bị loại (nếu có). Cả hội đặt máy xuống thảo luận trực tiếp rồi bỏ phiếu kín tìm Sói.',
      'Dân thắng khi loại hết Sói; Sói thắng khi số Sói sống bằng hoặc nhiều hơn phe Dân sống.',
    ],
    tips: [
      'Bảo vệ không được chọn trùng 1 người hai đêm liên tiếp. Phù thủy tối đa 1 bình/đêm.',
      'Thợ săn được bắn khi bị Sói cắn hoặc bỏ phiếu loại (không bắn nếu chết do bình độc). Chat & Voice người đã bị loại được tách riêng khỏi người sống.',
    ],
  },
};
