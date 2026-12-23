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
    summary: 'Mọi người cầm thẻ từ xuyên suốt ván (1–2 Kẻ lạc quẻ cầm từ gần nghĩa) — nói theo vòng, biểu quyết vào phòng Vote và bỏ phiếu loại!',
    steps: [
      'Thẻ từ bí mật luôn nằm trên màn hình bạn suốt ván chơi (chạm Xem từ / Che lại để không quên từ mà vẫn kín đáo).',
      'Lần lượt từng người nói 1 cụm từ mô tả theo vòng. Cả hội có thể nói nhiều vòng; khi nào sẵn sàng thì bấm Biểu quyết vào phòng Vote.',
      'Nếu đa số đồng ý vào phòng Vote: mỗi người chọn 1 người nghi ngờ HOẶC chọn Không vote ai (Bỏ qua). Nếu phiếu Không vote bằng hoặc nhiều hơn phiếu loại cao nhất thì không ai bị loại, cả hội nói tiếp!',
    ],
    tips: [
      'Ngay cả Kẻ lạc quẻ cũng không biết mình có lạc quẻ hay không — hãy lắng nghe thật kỹ mô tả của mọi người.',
      'Loại hết Kẻ lạc quẻ là Dân thường thắng; nếu số Kẻ lạc quẻ sống bằng hoặc nhiều hơn Dân thường thì Kẻ lạc quẻ thắng.',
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
    summary: 'Luật Tiến Lên kiểu HỘI (52 lá, 2–4 người ngồi chiếu): đánh hết 13 lá trước để về Nhất.',
    steps: [
      'Thứ tự lá: 3 < 4 < … < K < A < 2 (Heo lớn nhất). Cùng giá trị xét chất: ♠ Bích < ♣ Chuồn < ♦ Rô < ♥ Cơ. Ván mới người cầm lá nhỏ nhất đi trước.',
      'Bộ hợp lệ: Lá lẻ, Đôi, Sám cô, Sảnh từ 3 lá (không chứa 2), Tứ quý và Đôi thông (từ 3 đôi thông trở lên).',
      'Không chặn được thì bấm Bỏ lượt (không chặt ngoài lượt sau khi đã bỏ). Khi mọi người khác bỏ lượt, người đánh cuối dọn bàn mở vòng mới.',
    ],
    tips: [
      'Chặt Heo kiểu HỘI: 3 đôi thông chặt 1 Heo; Tứ quý chặt 1 Heo, Đôi Heo và 3 đôi thông; từ 4 đôi thông trở lên chặt cả Tứ quý.',
      'Bản rút gọn quán cà phê không tính tới trắng / thối bài để nhịp ván nhanh và gọn.',
    ],
  },
  'xi-dach': {
    summary: 'Biến thể Xì Dách kiểu HỘI — Nhà Cái đối đầu các Nhà Con, rút bài gần 21 điểm nhất mà không bị Quắc (> 21).',
    steps: [
      'Mỗi nhà được chia 2 lá kín (J, Q, K tính 10; A tính 11, 10 hoặc 1 tối ưu). Có Xì Bàng (A–A) hoặc Xì Dách (A + 10/J/Q/K) thắng ngay!',
      'Lượt Nhà Con: bấm Rút thêm lá (tối đa 5 lá; đủ 5 lá ≤ 21 là Ngũ Linh!) hoặc Dằn bài khi đủ từ 16 điểm trở lên.',
      'Lượt Nhà Cái: đủ từ 15 điểm trở lên có thể rút thêm hoặc Mở bài & Xét tất cả. Hai bên cùng Quắc (> 21) hoặc bằng điểm được tính Hòa.',
    ],
    tips: [
      'Thứ tự mạnh (luật HỘI): Xì Bàng > Xì Dách > Ngũ Linh > 21…16 điểm > Chưa đủ tuổi / Quắc (> 21).',
      'Bài úp của Nhà Cái và các nhà khác giữ kín tuyệt đối trên máy chủ trước khi xét bài.',
    ],
  },
  'doi-sac': {
    summary: 'Đánh bài nối sắc & số nhanh tay: đánh cùng màu/số, rút xong đánh ngay nếu hợp lệ và +4 chỉ dùng khi hết màu đang chơi.',
    steps: [
      'Mỗi người nhận 7 lá (4 sắc kèm 4 ký hiệu: ◆ Xanh Thông, ● Cam San Hô, ★ Vàng Mù Tạt, ▲ Lam Mây).',
      'Đến lượt, chọn lá sáng hợp lệ rồi bấm Đánh lá đã chọn. Nếu không đánh được thì bấm Rút 1 lá — nếu lá vừa rút đánh được ngay, bạn có thể chọn đánh luôn hoặc bấm Giữ & Qua lượt!',
      'Lá +4 chỉ được đánh khi trên tay bạn không còn lá nào cùng màu đang chơi. Khi còn 1–2 lá, nhớ bấm “Còn một lá!” kẻo bị bắt lỗi +2 lá.',
    ],
    tips: [
      'Đánh hết lá cuối cùng là thắng ván ngay (nếu lá cuối là +2/+4, người kế tiếp vẫn rút đủ phạt trước khi kết thúc).',
      'Khi chỉ có 2 người chơi, lá Đổi chiều hoạt động như Chặn lượt (bạn đi tiếp luôn!).',
    ],
  },
  'tin-hay-xao': {
    summary: 'Úp 1–4 lá bài theo thứ tự A→K. Cả bàn đều có quyền chọn Tin hoặc hô “Xạo nha!” — ai bắt trước mở bài ngay!',
    steps: [
      'Chia đều 52 lá bài cho 3–8 người ngồi bàn. Giá trị cần tuyên bố tăng dần từng lượt từ A → 2 → … → K.',
      'Đến lượt, chọn 1–4 lá bất kỳ (thật hoặc xạo đều được!) rồi bấm Úp bài theo giá trị lượt đó.',
      'Cả bàn (trừ người vừa úp) đều có thể bấm Tin hoặc hô “Xạo nha!”. Ai bấm Xạo nha! trước sẽ mở bài ngay: bắt đúng thì người đánh ôm hết chồng bài; bắt sai thì người bắt ôm hết!',
    ],
    tips: [
      'Cả bàn đều bấm Tin mới chuyển lượt sang người bên trái (người vừa hết bài cũng phải vượt qua vòng bắt xạo mới thắng).',
      'Mặt các lá bài úp được giữ kín hoàn toàn trên máy chủ cho tới khi có người hô Xạo nha!.',
    ],
  },
  'ai-la-thu-pham': {
    summary: 'Game phá án kiểu HỘI: tìm ra Ai gây án, ở Phòng nào và bằng Hung khí gì! Mỗi người cầm đúng 3 lá, di chuyển xúc xắc gặp nhau trong phòng để hỏi.',
    steps: [
      'Đầu ván công khai N + 1 Nhân vật, Phòng và Hung khí (Chân nến đồng, Dây thừng gai, Dao gọt trái cây, Cờ lê sắt, Lọ thuốc ngủ, Tượng đá, Gậy golf). 1 bộ giấu vào Hồ sơ bí mật; mỗi người nhận đúng 3 lá (1 mỗi loại).',
      'Tung 2 xúc xắc và đi đúng số ô ngoài hành lang hoặc bước vào phòng còn chỗ (mỗi phòng tối đa 2 người).',
      'Khi 2 người chung phòng, người vào sau được hỏi nghi vấn bất kỳ. Cả bàn chỉ thấy ĐÚNG/SAI (không lộ trúng mấy lá); người bị hỏi đưa kín 1 lá trùng cho người hỏi xem!',
    ],
    tips: [
      'Kết luận sai mất quyền phá án tiếp nhưng vẫn tham gia bác bỏ để không hỏng ván.',
      'Chủ phòng có thể đổi giữa 3 bản đồ (đổi giữa ván sẽ có bước xác nhận trước khi chia bài mới).',
    ],
  },
  'mat-thu-quan-nho': {
    summary: 'Bộ 21 lá (10 nhân vật điểm 0–9) cho 2–6 người: giữ 1 lá, rút 1 lá rồi chọn đánh để suy luận, bảo vệ hoặc loại đối thủ.',
    steps: [
      'Bộ 21 lá gồm: 0 Khách Ẩn Danh (×2), 1 Phục Vụ (×6), 2 Bạn Ngồi Cạnh (×2), 3 Khách So Kè (×2), 4 Tách Trà (×2), 5 Shipper (×2), 6 Cố Vấn (×2), 7 Quản Lý (×1), 8 Nhân Viên Kín Miệng (×1), 9 Chủ Quán (×1).',
      'Đến lượt, chọn đánh 1 trong 2 lá và thực hiện năng lực (Cố Vấn 6 được rút thêm 2 lá rồi chọn giữ 1 lá!).',
      'Hết chồng rút: những người còn sống giữ lá điểm cao nhất cùng thắng vòng (+1 dấu sáp). Nếu chỉ 1 người còn sống từng đánh Khách Ẩn Danh (0) được thưởng thêm +1 dấu sáp!',
    ],
    tips: [
      'Cầm Nhân Viên Kín Miệng (8) cùng Shipper (5) hoặc Quản Lý (7) thì bắt buộc phải đánh lá 8.',
      'Giữ Chủ Quán Bí Ẩn (9) điểm cao nhất, nhưng đánh hoặc bị ép bỏ lá 9 sẽ bị loại ngay!',
    ],
  },
  'dem-o-hoi': {
    summary: 'Biến thể Ma Sói của HỘI (6–12 người, quản trò tự động): ban đêm thao tác kín trên điện thoại, ban ngày tranh luận trực tiếp.',
    steps: [
      'Đầu ván, chạm Xem vai → Che lại → Đã hiểu vai. Ban đêm thao tác kín theo lượt (Bảo vệ → Sói → Tiên tri → Phù thủy).',
      'Trời sáng công bố ai bị loại (nếu có). Cả hội thảo luận trực tiếp rồi bỏ phiếu kín tìm Sói (hòa phiếu bầu lại 1 lần).',
      'Luật thắng của HỘI: Dân thắng khi loại hết Sói; Sói thắng khi số Sói sống bằng hoặc nhiều hơn phe Dân sống.',
    ],
    tips: [
      'Biến thể HỘI: Bảo vệ không bảo vệ trùng 1 người hai đêm liên tiếp; Phù thủy dùng tối đa 1 bình/đêm.',
      'Thợ săn được bắn khi bị Sói cắn hoặc bị bỏ phiếu loại (không bắn nếu chết do bình độc). Chat & Voice người bị loại được tách riêng.',
    ],
  },
  'ua-ve-gi-vay': {
    summary: 'Một câu chuyện đi qua cả hội, quay về không còn nhận ra! 4–12 người cùng viết, vẽ bằng ngón tay và đoán đồng thời.',
    steps: [
      'Chỉ xem phần người trước gửi cho bạn (câu chữ để vẽ hoặc bức tranh để đoán).',
      'Vẽ hoặc đoán theo đúng những gì bạn thấy — vẽ hiểu là được, hình người que hoàn toàn được chấp nhận!',
      'Giữ bí mật tới lúc khui: chủ phòng mở từng trang sổ đồng bộ trên mọi máy để cả hội cười thả ga.',
    ],
    tips: [
      'Không viết nguyên chữ đáp án vào tranh. Hết giờ hệ thống tự nộp bản nháp gần nhất.',
      'Có 2 chế độ: Một vòng nhanh (tối đa 6 bước) và Đi hết cả hội (bằng số người chơi).',
    ],
  },
  'meo-quay': {
    summary: 'Trò rút bài sinh tồn phong cách quán cà phê HỘI (2–6 người ngồi bàn) với 18 loại lá bài chức năng cực gắt: né Mèo Quậy BÙM!, đẩy kèo, tráo bài và sống sót cuối cùng!',
    steps: [
      'Mỗi người nhận 6 lá (có sẵn 1 Cá Nướng Gỡ Bom). Đến lượt, bạn được đánh bao nhiêu lá tùy thích rồi bấm Rút 1 lá để kết thúc lượt.',
      'Bộ lá chức năng mở rộng: Chuồn Êm, Đẩy Kèo ×2, Chỉ Điểm ×2 (nhắm bất kỳ ai!), Đổi Chiều Quán, Rút Đáy Bàn, Liếc Kín 3 Lá, Tráo 3 Lá Đỉnh, Xáo Tung Bàn, Xin Nhẹ 1 Lá, Tráo Nguyên Tay và Chặn Đứng! (chặn chồng chặn được!).',
      'Combo Mèo Quán Quen (có lá Mèo Biến Hình đa năng): đánh 2 lá cùng loại để rút kín 1 lá của đối thủ; đánh 3 lá cùng loại để ĐÒI ĐÚNG 1 loại bài bạn chọn (ví dụ đòi thẳng Cá Nướng Gỡ Bom!).',
    ],
    tips: [
      'Dùng Tráo 3 Lá Đỉnh để đẩy quả bom lên đầu rồi Rút Đáy Bàn hoặc Chỉ Điểm ×2 cho đứa bạn thân!',
      'Rút trúng Mèo Quậy mà có Cá Nướng Gỡ Bom sẽ tự cứu và cho bạn bí mật giấu bom lại vào chồng rút. Hết Cá Nướng là BÙM!',
    ],
  },
  'lu-ngon-tu': {
    summary: 'Trò giải đố ngôn từ tốc độ cao (2–12 người): 80 thẻ câu chữ viết lái kiểu Gen Z, meme & đời thường Việt Nam kèm 10 thẻ chức năng bất ngờ!',
    steps: [
      'Đến lượt, bấm Lật thẻ câu lú để bắt đầu đếm ngược 10 giây. Đọc to dòng chữ tưởng như vô nghĩa thành tiếng — vần điệu sẽ tự bật ra câu gốc!',
      'Những người còn lại trên bàn thấy đáp án bí mật để làm giám khảo bấm Chuẩn rồi! ngay khi bạn đọc đúng (hoặc bạn có thể tự gõ câu gốc vào ô đáp án).',
      'Xen kẽ giữa các vòng là 10 thẻ chức năng đặc biệt: Nhân Đôi ×2, Chỉ Định Nạn Nhân, Cả Bàn Cướp Lượt, Chỉ Còn 5 Giây, Đọc Giọng Robot, Cấm Chớp Mắt, Cướp Điểm, Gọi Đồng Đội…',
    ],
    tips: [
      'Đừng chỉ đọc thầm trong đầu — càng đọc to và nhanh theo đúng thanh điệu thì não càng bắt ra câu gốc nhanh hơn!',
      'Hết bộ thẻ, người nhiều điểm nhất sẽ lên ngôi Vua Giải Lú của hội.',
    ],
  },
  'ca-dao-tuc-ngu': {
    summary: 'Trò chơi đoán ca dao, tục ngữ Việt Nam ngắn gọn theo cặp (4–12 người): random người mô tả & người đoán trong cặp, thi hiểu ý trong thời gian quy định!',
    steps: [
      'Cả hội tự động chia thành các cặp 2 người. Trước khi bắt đầu, chủ phòng tự chỉnh số câu đố, thời gian mỗi lượt (30s–90s) và số lượt tối đa mỗi câu.',
      'Tới lượt cặp nào, hệ thống chọn ngẫu nhiên 1 người mô tả (chỉ người này thấy câu ca dao) và 1 người đoán (nhập đáp án). Vai đã random được khóa cố định cho đến hết câu đố đó.',
      'Nhập đúng: cặp đó +1 điểm và sang câu mới (random vai mới). Nhập sai hoặc hết giờ: câu đố chuyển ngay sang cặp kế tiếp. Sau 3 lượt không cặp nào đoán ra thì hòa nhau câu đó!',
    ],
    tips: [
      'Người đoán có thể nhập tiếng Việt có dấu hoặc không dấu đều được hệ thống chấm chuẩn.',
      'Các cặp khác nhớ lắng nghe kỹ phần mô tả — nếu cặp trước đoán sai, cặp bạn có lợi thế cực lớn!',
    ],
  },
  'khong-phai-tai-tao': {
    summary: 'Cả hội vừa gây ra một sự cố dở khóc dở cười — ai sẽ bị Người Hỏi Tội bắt nhận tội bao nước đây?',
    steps: [
      'Mỗi ván 1 người làm Người Hỏi Tội và chọn 1 đứa phải giải thích trước. Những người còn lại cầm 3 thẻ Cớ và 2 thẻ Chen Chuyện.',
      'Người bị hỏi phải nói trực tiếp lý do, tung 1 thẻ Cớ lồng vào câu chuyện rồi có thể Đẩy Kèo sang đứa khác giải thích tiếp.',
      'Trong lúc đó, các đứa khác được bấm tung thẻ Chen Chuyện để phá đám! Người Hỏi Tội thấy ai bịa lộ liễu hoặc ấp úng thì tặng 1 Ánh Mắt Phán Xét — dính đủ 2 gậy là nhận tội!',
    ],
    tips: [
      'Nói càng nghiêm túc, càng lôi được nhiều đứa khác vào câu chuyện thì càng khó bị ăn gậy!',
    ],
  },
  'dien-toi-ben': {
    summary: 'Cùng một tình huống, mỗi đứa nhận 1 con số bí mật từ 1 (Siêu nhẹ) đến 10 (Tới bến luôn!) để diễn mặt, nói câu hoặc tạo âm thanh!',
    steps: [
      'Mỗi vòng 1 người làm Đạo Diễn. Các diễn viên xem số bí mật của mình (đừng để Đạo Diễn thấy!) rồi lần lượt diễn theo đúng mức độ.',
      'Diễn xong, Đạo Diễn sắp xếp các diễn viên từ số nhỏ nhất → lớn nhất rồi bấm Chốt bảng xếp hạng.',
      'Cả hội cùng mở số bí mật! Xếp đúng chiều tăng dần càng nhiều nấc, điểm ăn ý của cả hội càng cao.',
    ],
    tips: [
      'Đừng ngại diễn lố khi cầm số 9–10, và cố gắng giữ mặt tỉnh bơ khi cầm số 1–2!',
    ],
  },
  'cung-tao-khong': {
    summary: 'Trò chơi náo nhiệt cực hợp homestay & picnic: cả nhóm cùng lúc hét tìm người có chung thẻ hành động và xả sạch thẻ nhanh nhất!',
    steps: [
      'Mỗi người nhận 1 chồng thẻ hành động (Cụng Nắm Đấm, Ghép Trái Tim, Đập Tay Chốt Đơn, Ăn Mừng Trúng Số…).',
      'Tất cả cùng gọi to tìm đứa đang có cùng thẻ trên cùng với mình, làm hành động đó ngoài đời rồi cả hai bấm chọn tên nhau trên điện thoại để chốt!',
      'Nếu gọi mãi không ai trùng, bấm Đảo thẻ xuống đáy để đổi sang thẻ tiếp theo. Ai hết sạch thẻ trước tiên thắng ngay!',
    ],
    tips: [
      'Càng đông người (5–12 người) càng hỗn loạn và vui bể nóc!',
    ],
  },
  'noi-lien-coi': {
    summary: 'Thử thách phản xạ cực nhanh (2–12 người): đưa ra 3 câu trả lời trong đúng 5 giây trước khi đồng hồ hết giờ!',
    steps: [
      'Mỗi lượt 1 người làm Người đọc đề. Đọc xong câu hỏi thành tiếng mới bấm Bắt đầu 5 giây để đảm bảo công bằng.',
      'Người giữ lượt phải nói liền 3 câu trả lời trước khi đồng hồ về 0.',
      'Hết giờ (hoặc kể xong), cả hội cùng xác nhận Đạt (+1 điểm) hay Hụt / Đứng hình!',
    ],
    tips: [
      'Chủ phòng có thể chỉnh thời gian (5s / 7s / 10s) và số vòng ngay tại sảnh trước khi chơi.',
    ],
  },
  'chot-don-cai-nay': {
    summary: 'Mục tiêu: bán món hàng kỳ quặc sao cho thuyết phục người mua lẫn cả hội! Mỗi người làm người bán đúng 1 lần và người mua đúng 1 lần.',
    steps: [
      'Nhận vai & chuẩn bị (15s): Người bán xem món hàng kỳ quặc; người mua đọc kín hoàn cảnh và yêu cầu bí mật (có nút Ẩn vai).',
      'Quảng cáo (30s) & Hỏi xoáy (30s): Người bán trổ tài chào hàng, người mua chất vấn trực tiếp tại bàn.',
      'Chốt kín & Bình chọn: Người mua chọn Mua luôn / Đi về (giữ kín), sau đó khán giả chấm 0–2 điểm rồi cùng khui dấu CHỐT ĐƠN và yêu cầu bí mật!',
    ],
    tips: [
      'Ví dụ: Bán “Chiếc ô có lỗ ở giữa” cho khách sắp đi Đà Lạt chỉ mua món có 2 công dụng — “Vừa che mưa vừa kiểm tra trời tạnh chưa!”.',
      'Điểm người bán (0–100) tính từ bình chọn của khán giả; lựa chọn của người mua tạo con dấu CHỐT ĐƠN đầy bất ngờ.',
    ],
  },
  'gianh-mic-di': {
    summary: 'Mục tiêu: nhìn từ khóa hiện ra, bấm Giành mic nhanh nhất và hát ngay một đoạn bài hát có thật chứa từ đó để ghi 1 điểm!',
    steps: [
      'Sẵn sàng (3s) → Mở đề (12s): Từ khóa xuất hiện, ai nhớ bài bấm ngay nút Giành mic ở dưới màn hình (máy chủ khóa cho người nhanh nhất).',
      'Hát trực tiếp (tối đa 15s): Hát một đoạn đủ để cả nhóm nhận ra có chứa từ khóa (nhạc nền tự tắt); xong bấm Xong rồi hoặc Bí rồi.',
      'Cả hội xác nhận (10s): Người nghe chọn Đúng đề / Chưa đúng. Đúng được +1 điểm; chưa đúng mở cơ hội thứ 2 cho người khác!',
    ],
    tips: [
      'Ví dụ: Từ “mưa” → hát một câu bất kỳ có chữ “mưa” trong bài hát có thật, không cần đúng cao độ hay nhớ tên ca sĩ.',
      'Mỗi đề tối đa 2 lượt thử; một người không được thử 2 lần trong cùng một đề.',
    ],
  },
  'nhiem-vu-trong-ban': {
    summary: 'Mục tiêu: vừa trò chuyện tự nhiên như bình thường, vừa khéo léo hoàn thành các nhiệm vụ bí mật trên mảnh giấy úp kín của riêng bạn!',
    steps: [
      'Xem kín nhiệm vụ: Bấm Xem nhiệm vụ rồi Úp lại ngay (tự úp khi chuyển ứng dụng). Bạn có 1 lần đổi nhiệm vụ miễn phí mỗi ván.',
      'Thực hiện tự nhiên & Báo xong: Sau ít nhất 20 giây, bấm Tôi làm được rồi và chọn đúng người liên quan vừa thực hiện hành động/câu nói đó.',
      'Xác nhận & Khui cuối ván: Người kia bấm Có → bạn được +1 điểm và nhận nhiệm vụ mới; hết giờ cả bàn cùng khui những nhiệm vụ chưa kịp làm!',
    ],
    tips: [
      'Ví dụ: “Khiến một người hỏi bạn ‘Sao lại vậy?’” — tuyệt đối không nhờ họ đọc hộ hay cho xem màn hình nhiệm vụ.',
      'Chủ phòng có thể chọn thời lượng 15–30 phút và tắt nhóm nhiệm vụ hành động khi ngồi quán nhỏ.',
    ],
  },
  'co-ty-phu': {
    summary: 'Bàn cờ 40 ô chuẩn Classic (2–6 người trực tiếp chơi, còn lại xem): mỗi người 1.500 ₫H, mua đất, đấu giá, xây nhà đều, giao dịch và trở thành tỷ phú cuối cùng!',
    steps: [
      'Tung 2 xúc xắc di chuyển quanh Phố Hội: qua Xuất phát +200 ₫H; tung đôi đi tiếp; 3 lần đôi liên tiếp vào Nhà giam ngay.',
      'Dừng đất trống: chọn Mua hoặc Đưa ra đấu giá (mọi người chưa phá sản đều tham gia đấu giá trong 15 giây, gia hạn ngắn ở giây cuối).',
      'Gom đủ nhóm màu để xây nhà đều (tối đa 4 nhà rồi nâng Khách sạn theo kho 32 nhà / 12 khách sạn). Thiếu tiền có thể bán nhà, thế chấp hoặc giao dịch trước khi tuyên phá sản.',
    ],
    tips: [
      'Chạm bất kỳ ô nào trên bàn để xem giá, chủ đất và cấp công trình; hỗ trợ zoom và xoay ngang màn hình điện thoại.',
      'Tài sản đang thế chấp không thu tiền thuê; chuộc lại tốn thêm 10% lãi.',
    ],
  },
  'co-ca-ngua': {
    summary: 'Bàn Cờ Cá Ngựa 56 ô (2–4 người chơi, còn lại xem): đưa đủ 4 ngựa về chuồng xếp vào bậc 6, 5, 4, 3 là thắng!',
    steps: [
      'Xuất quân: tung được 1 hoặc 6 để đưa ngựa từ bãi ra ô xuất phát. Tung 6 được tung thêm lượt nữa.',
      'Di chuyển: đi đúng số bước theo xúc xắc, không nhảy qua quân đang chặn trước mặt. Dừng đúng ô đối thủ sẽ đá ngựa đó về bãi chờ!',
      'Vào chuồng & về đích: dừng đúng ô CỬA trước. Lượt sau tung số mấy thì lên thẳng bậc đó (nếu trống). Đang trong chuồng thì tung đúng số bậc tiếp theo — ví dụ: ngựa ở bậc 3, tung được 4 mới lên bậc 4. Xếp đủ bậc 6–5–4–3 là về đích!',
    ],
    tips: [
      'Luật mặc định: 1 xúc xắc · 1 hoặc 6 ra quân · Tung 6 đi thêm · Không nhảy qua quân · Xếp chuồng 6–5–4–3.',
      'Bấm ↻ Xoay để quay bàn về phía mình, hoặc bật “Đi 1 chạm” nếu muốn bấm ngựa là đi luôn.',
    ],
  },
};
