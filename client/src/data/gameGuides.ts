import type { GameId } from './games';

export interface GameGuide {
  summary: string;
  steps: string[];
  tips: string[];
}

export const GAME_GUIDES: Record<GameId, GameGuide> = {
  'truth-or-dare': {
    summary: 'Lần lượt từng người chọn nói thật lòng hoặc thực hiện thử thách vui ngay tại bàn.',
    steps: [
      'Khi tới lượt, người giữ ghế nóng chọn nút THẬT (trả lời câu hỏi) hoặc THÁCH (làm thử thách).',
      'Lá bài hiện công khai cho cả nhóm cùng xem. Người giữ lượt thực hiện ngoài đời trước khi hết đồng hồ.',
      'Những người còn lại bấm Xác nhận hoàn thành và thả phản ứng cổ vũ; người giữ lượt bấm Tôi đã hoàn thành để sang lượt kế tiếp.',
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
    summary: 'Mỗi vòng có 1 Nhân vật chính — cả nhóm đoán xem người đó sẽ chọn phương án nào.',
    steps: [
      'Nhân vật chính đọc câu hỏi và chọn đáp án đúng nhất với bản thân (A, B, C hoặc D).',
      'Đồng thời, những người còn lại đoán xem Nhân vật chính sẽ chọn phương án nào.',
      'Khi mọi người chọn xong, đáp án thật được lật mở — mỗi người đoán trúng nhận +100 điểm.',
    ],
    tips: [
      'Nhân vật chính không cần đợi mọi người xong mới chọn; cả bàn chọn song song cho nhanh.',
      'Đáp án của mọi người đều giữ kín trên máy chủ cho tới khi mở kết quả.',
    ],
  },
  'two-truths': {
    summary: 'Người kể viết 2 điều thật và 1 điều bịa — cả nhóm chất vấn ngoài đời để tìm câu giả.',
    steps: [
      'Người kể nhập 3 câu ngắn và đánh dấu đúng 1 câu là GIẢ. Máy chủ tự động xáo thứ tự thành LÁ A, B, C.',
      'Cả nhóm đọc 3 lá, hỏi xoáy người kể ngoài đời rồi bí mật chọn lá nghi là giả.',
      'Khi mở kết quả: người đoán trúng được +1 điểm; người kể nhận +1 điểm cho mỗi người bị đánh lừa.',
    ],
    tips: [
      'Vị trí câu giả được giữ kín tuyệt đối trên máy chủ cho tới pha mở đáp án.',
      'Trộn 1 chi tiết đời thường vào câu bịa để đánh lạc hướng cả bàn!',
    ],
  },
  'anonymous-box': {
    summary: 'Không gian an toàn để gửi câu hỏi, lời cảm ơn hoặc tâm sự ẩn danh vào hòm thư chung.',
    steps: [
      'Mỗi người viết 1–3 lá thư (có thể chọn gửi chung cho cả nhóm hoặc gửi tới một người cụ thể, kèm gợi ý bấm 1 chạm).',
      'Khi mọi người đã gửi xong, chủ phòng bấm Đóng hòm & bắt đầu đọc.',
      'Máy chủ xáo ngẫu nhiên và mở từng lá một để cả nhóm đọc và trò chuyện ngoài đời.',
    ],
    tips: [
      'Trò tâm sự không tính điểm và không có bảng xếp hạng.',
      'Máy chủ tuyệt đối không gửi tên người viết xuống bất kỳ máy nào; luôn có nút Bỏ qua êm ái.',
    ],
  },
  'untold-stories': {
    summary: 'Rút lá bài câu hỏi sâu lắng theo 3 tầng kết nối để nghe những câu chuyện ít khi kể.',
    steps: [
      'Chủ phòng chọn độ sâu: Tầng 1 (Gõ cửa), Tầng 2 (Ngồi xuống) hoặc Tầng 3 (Mở lòng — giao diện đèn dầu đêm sâu).',
      'Người tới lượt chia sẻ câu chuyện của mình ngoài đời, không giới hạn thời gian.',
      'Khi kể xong bấm Xong chia sẻ để chuyển lượt, hoặc bấm Đổi lá / Bỏ qua bất kỳ lúc nào.',
    ],
    tips: [
      'Không có điểm số, không bảng xếp hạng và không đồng hồ gây áp lực.',
      'Khi đổi lá, hệ thống luôn giữ đúng tầng bạn đang chọn.',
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
    summary: 'Hai phương án đều khó chọn — bỏ phiếu kín rồi mời phe thiểu số bảo vệ quan điểm.',
    steps: [
      'Đọc kỹ Phương án A và Phương án B trên màn hình.',
      'Mỗi người bí mật chọn phe mình nghiêng về hơn (không né tránh!).',
      'Mở tỷ lệ phần trăm đối đầu giữa 2 phe; phe thiểu số có 30 giây thuyết phục cả bàn về lựa chọn của mình.',
    ],
    tips: [
      'Không có đúng sai hay xếp hạng thắng thua — cuối ván có thống kê “Người ngược dòng nhất hội”.',
    ],
  },
  'trip-missions': {
    summary: 'Trò chơi bí mật chạy suốt buổi tụ họp hoặc chuyến đi — hoàn thành mật lệnh mà không bị phát hiện.',
    steps: [
      'Mỗi người nhận riêng 2 Mật lệnh bí mật không trùng với bất kỳ ai (có nút Che màn hình và 1 lần Đổi nhiệm vụ).',
      'Âm thầm thực hiện các mật lệnh một cách tự nhiên trong suốt buổi đi chơi, xong thì bấm Báo đã hoàn thành.',
      'Cuối buổi, chủ phòng bấm Tổng kết chuyến đi để lần lượt lật mở mật lệnh từng người và cả nhóm cùng xác nhận.',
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
};
