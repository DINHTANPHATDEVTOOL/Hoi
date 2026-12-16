# Luật chơi & Máy trạng thái — 10 Trò chơi HỘI

Tài liệu này định nghĩa rõ luật chơi, các giai đoạn (phases), tách biệt dữ liệu công khai/bí mật, hành động hợp lệ, xử lý ngoại lệ và điều kiện kết thúc cho toàn bộ 10 trò trong **HỘI**.

---

## Tổng quan 10 trò

| # | Tên trò | Số người | Nhóm thể loại | Bảng xếp hạng | Dữ liệu bí mật |
|---|---|---|---|---|---|
| 01 | Thật hay Thách | 2–12 | Khởi động / Vui nhộn | Không bắt buộc (ghi nhận lượt hoàn thành) | Không |
| 02 | Ai có khả năng nhất? | 3–12 | Bình chọn nhóm | Có (điểm đồng thuận / danh hiệu vui) | Phiếu bầu kín trước khi mở |
| 03 | Bạn hiểu tôi bao nhiêu? | 2–12 | Hiểu nhau / Đố vui | Có | Đáp án chủ lượt & lựa chọn người đoán |
| 04 | Hai thật, một giả | 3–12 | Kể chuyện / Suy luận | Có | Vị trí câu giả & phiếu đoán kín |
| 05 | Hộp thư giấu tên | 3–12 | Tâm sự / Kết nối | **Không** (có bỏ qua) | Người gửi câu hỏi/lá thư |
| 06 | Chuyện chưa từng kể | 2–12 | Tâm sự sâu | **Không** (có bỏ qua) | Không |
| 07 | Mật mã đồng đội | 4–12 (2 đội) | Đồng đội / Diễn tả lời & động tác | Có (đội thắng) | Từ khóa bí mật (chỉ người diễn tả thấy) |
| 08 | Kẻ lạc quẻ | 3–12 | Ẩn vai / Suy luận | Có | Từ khóa bí mật & vai Kẻ lạc quẻ |
| 09 | Chọn đi, đừng né! | 2–12 | Tranh luận / Khó chọn | Không (thống kê phe đa số/thiểu số) | Lựa chọn kín trước khi mở |
| 10 | Nhiệm vụ chuyến đi | 3–12 | Trò chơi nền suốt buổi | Có (hoặc kỷ niệm cuối buổi) | Nhiệm vụ cá nhân bí mật của từng người |

---

## 01. Thật hay Thách

- **Mục tiêu:** Làm nóng không khí bằng những câu hỏi thật lòng hoặc thử thách tinh nghịch, phù hợp nhóm bạn trưởng thành (3 cấp độ: *Nhẹ nhàng*, *Sâu sắc*, *Lầy lội*).
- **Cấu hình:** Cấp độ nội dung, số vòng (hoặc chơi tự do), giới hạn thời gian mỗi lượt (45s / 60s / 90s / Không giới hạn), số lần đổi bài mỗi người (mặc định 1 lần/ván).
- **Các giai đoạn (Phases):**
  1. `CHOOSING`: Người giữ lượt (`activePlayerId`) chọn **Thật** hoặc **Thách**.
  2. `PERFORMING`: Hiển thị lá bài đã rút. Người giữ lượt trả lời hoặc thực hiện ngoài đời. Có thể bấm **Đổi bài** (nếu còn lượt đổi) hoặc **Bỏ qua**. Khi thực hiện xong, người giữ lượt bấm **Đã hoàn thành** (hoặc cả nhóm bấm xác nhận hoàn thành).
  3. `ROUND_SUMMARY`: Ghi nhận kết quả lượt (Hoàn thành / Bỏ qua), cả nhóm có thể gửi phản ứng nhanh (biểu tượng vỗ tay, ngạc nhiên, chạm ly) trước khi sang người kế tiếp.
  4. `GAME_OVER`: Tổng kết số lượt Thật, số lượt Thách, những khoảnh khắc đáng nhớ.
- **Công khai vs Bí mật:** Toàn bộ lá bài đã mở là công khai. Không có dữ liệu bí mật.
- **Hành động hợp lệ:**
  - `choose_mode(truth | dare)`: chỉ `activePlayerId` ở pha `CHOOSING`.
  - `reroll_card`: chỉ `activePlayerId` ở pha `PERFORMING` khi `rerollsLeft > 0`.
  - `complete_turn` / `skip_turn`: `activePlayerId` hoặc `host` ở pha `PERFORMING`.
  - `confirm_or_react`: người chơi khác ở pha `PERFORMING` / `ROUND_SUMMARY`.
- **Vào muộn / Mất mạng:** Người vào muộn được thêm vào cuối vòng xoay lượt tiếp theo. Nếu người giữ lượt mất mạng, chủ phòng có nút chuyển lượt.

---

## 02. Ai có khả năng nhất?

- **Mục tiêu:** Cả nhóm bí mật bình chọn xem ai phù hợp nhất với một tình huống vui/đời thường (ví dụ: *"Ai có khả năng ngủ quên ở sân bay nhất?"*).
- **Cấu hình:** Cấp độ (*Đời thường*, *Du lịch*, *Hơi chí mạng*), số câu hỏi (8 / 12 / 15), thời gian bình chọn (20s / 30s).
- **Các giai đoạn:**
  1. `VOTING`: Hiển thị câu hỏi công khai. Mọi người chọn 1 thành viên trong phòng (có thể chọn chính mình).
  2. `REVEAL`: Mở kết quả đồng loạt — biểu đồ số phiếu từng người và ai đạt nhiều phiếu nhất. Có nút *Kể lý do* (nhắc nhóm trò chuyện 15–30s ngoài đời) trước khi chủ phòng hoặc tự động chuyển câu.
  3. `GAME_OVER`: Trao các danh hiệu vui (ví dụ: *Tâm điểm của hội*, *Bắt sóng nhanh nhất* — người hay chọn trùng đa số nhất).
- **Công khai vs Bí mật:**
  - Công khai: câu hỏi, danh sách ai đã bỏ phiếu xong (chưa lộ bầu cho ai), kết quả sau `REVEAL`.
  - Bí mật: `myVoteTargetId` của từng người trong pha `VOTING`.
- **Điều kiện kết thúc pha `VOTING`:** Mọi người chơi đang hoạt động đều đã bầu HOẶC hết đồng hồ.

---

## 03. Bạn hiểu tôi bao nhiêu?

- **Mục tiêu:** Mỗi vòng có 1 **Nhân vật chính (Spotlight)**. Cả nhóm đoán xem nhân vật chính sẽ chọn đáp án nào trong 4 phương án (hoặc tự viết đáp án ngắn).
- **Cấu hình:** Số lượt mỗi người làm nhân vật chính (1 hoặc 2), thời gian trả lời (25s / 40s).
- **Các giai đoạn:**
  1. `ANSWERING`: Nhân vật chính chọn đáp án thật của mình; đồng thời mọi người khác đoán đáp án của nhân vật chính (song song để tiết kiệm thời gian).
  2. `REVEAL`: Lật đáp án thật của nhân vật chính trước, sau đó hiện những ai đoán đúng (+100 điểm, thêm thưởng nếu nhanh hoặc đoán trúng liên tiếp).
  3. `LEADERBOARD`: Bảng điểm ngắn sau mỗi lượt hoặc cuối ván.
  4. `GAME_OVER`: Công bố người hiểu cả nhóm nhất.
- **Công khai vs Bí mật:**
  - Công khai: câu hỏi, 4 lựa chọn, trạng thái "đã khóa đáp án".
  - Bí mật: đáp án của nhân vật chính và đáp án đoán của từng người cho tới khi bước sang `REVEAL`.

---

## 04. Hai thật, một giả

- **Mục tiêu:** Mỗi lượt 1 người kể 3 sự thật ngắn về bản thân — trong đó có **2 điều thật và 1 điều bịa**. Cả nhóm đặt câu hỏi ngoài đời rồi bình chọn đâu là câu giả.
- **Cấu hình:** Thời gian soạn câu (60s / 90s), thời gian thảo luận & đoán (45s / 60s), số vòng.
- **Các giai đoạn:**
  1. `WRITING`: Người kể nhập 3 câu ngắn và đánh dấu câu nào là **Giả**. Máy chủ tự động xáo thứ tự 3 câu khi lưu. Người khác ở trạng thái chờ (có gợi ý trò chuyện nhẹ).
  2. `GUESSING`: 3 câu (đã xáo thứ tự A, B, C) hiển thị công khai. Người kể đọc to và trả lời chất vấn ngoài đời. Các người chơi khác bí mật chọn câu họ nghĩ là Giả.
  3. `REVEAL`: Mở đáp án câu Giả. Người đoán đúng được +1 điểm; người kể được +1 điểm cho mỗi người bị đánh lừa.
  4. `GAME_OVER`: Tổng kết điểm và danh hiệu *Bậc thầy đánh lạc hướng* / *Máy phát hiện nói dối*.
- **Công khai vs Bí mật:**
  - Bí mật: chỉ số `lieIndex` (chỉ máy chủ giữ, gửi về người kể ở pha `WRITING` để xác nhận, tuyệt đối không gửi xuống client người đoán ở pha `GUESSING`); phiếu đoán của từng người.

---

## 05. Hộp thư giấu tên *(Trò tâm sự — Không bảng xếp hạng)*

- **Mục tiêu:** Không gian an toàn để gửi câu hỏi, lời cảm ơn hoặc điều muốn nói giấu tên vào hộp thư chung của nhóm, rồi cùng nhau rút từng lá thư ra đọc và chia sẻ.
- **Đặc thù trò tâm sự:** **Không có điểm số, không có bảng xếp hạng.** Có nút **Bỏ qua êm ái** (người được hỏi hoặc chủ phòng có thể bỏ qua lá thư mà không cần giải thích).
- **Cấu hình:** Chủ đề gợi mở (*Ấm áp*, *Tò mò*, *Nhìn lại năm qua*, *Tự do*), số thư tối đa mỗi người gửi (1–3).
- **Các giai đoạn:**
  1. `COMPOSING`: Mỗi người viết 1–3 lá thư giấu tên (có thể chọn gửi chung cho cả nhóm hoặc gửi tới một thành viên cụ thể), kèm mẫu gợi ý nếu bí ý tưởng. Có nút **Đóng hòm thư** (chủ phòng) khi mọi người đã gửi xong.
  2. `READING`: Máy chủ xáo ngẫu nhiên hòm thư và rút từng lá một. Hiển thị nội dung lá thư (hoàn toàn không gửi `authorId` xuống client). Nhóm đọc và trò chuyện ngoài đời. Có nút **Bỏ qua lá này** và **Lá thư tiếp theo**.
  3. `CLOSING`: Màn hình kết thúc dịu nhẹ (số lá thư đã mở, lời nhắn cảm ơn), không xếp hạng.
- **Công khai vs Bí mật:** `authorId` chỉ nằm trên server (dùng để kiểm soát giới hạn số thư và cho phép tác giả thu hồi trước khi đóng hòm), **không bao giờ** gửi xuống các client khác.

---

## 06. Chuyện chưa từng kể *(Trò tâm sự — Không bảng xếp hạng)*

- **Mục tiêu:** Rút những lá bài câu hỏi sâu sắc theo 3 tầng kết nối (*Tầng 1: Gõ cửa*, *Tầng 2: Ngồi xuống*, *Tầng 3: Mở lòng*) để cùng nghe những câu chuyện ít khi kể.
- **Đặc thù trò tâm sự:** **Không điểm số, không bảng xếp hạng, không đồng hồ gây áp lực.** Người tới lượt luôn có quyền bấm **Bỏ qua / Đổi lá khác** bất kỳ lúc nào.
- **Các giai đoạn:**
  1. `LAYER_SELECT` (hoặc tự động theo cấu hình): Chủ phòng chọn tầng câu hỏi hoặc để chế độ tăng dần từ Tầng 1 → Tầng 3.
  2. `STORY_TURN`: Lật 1 lá bài cho người giữ lượt. Người đó chia sẻ ngoài đời (hoặc mời thêm 1 người cùng trả lời). Khi kết thúc chia sẻ, bấm **Hoàn tất chia sẻ** hoặc **Đổi lá khác / Bỏ qua**.
  3. `CLOSING`: Kết thúc ấm áp, gợi ý giữ lại câu chuyện hay nhất trong buổi tối.
- **Công khai vs Bí mật:** Hoàn toàn công khai; lịch sử lá đã rút được server lưu để không lặp lại.

---

## 07. Mật mã đồng đội *(Có dữ liệu bí mật — Diễn tả bằng lời / động tác)*

- **Mục tiêu:** Chia 2 đội (Đội Thông Xanh & Đội Đất Nung). Mỗi lượt, 1 thành viên làm **Người diễn tả** nhận từ khóa bí mật tiếng Việt trên điện thoại riêng và diễn tả bằng **lời nói** (không nhắc từ gốc/từ cấm) hoặc **động tác hình thể** (tùy vòng) để đồng đội đoán đúng càng nhiều từ càng tốt trước khi hết giờ.
- **Số người:** 4–12 người (tối thiểu 2 người/đội).
- **Cấu hình:** Chế độ diễn tả (*Nói mô tả*, *Động tác*, hoặc *Luân phiên 2 vòng*), thời gian mỗi lượt (45s / 60s / 90s), số vòng mỗi đội (2 hoặc 3).
- **Các giai đoạn:**
  1. `TEAM_SETUP`: Chia 2 đội tự động hoặc tự chọn, sắp thứ tự người diễn tả từng đội.
  2. `TURN_READY`: Thông báo đội và người sắp lên diễn tả; chỉ người diễn tả bấm **Bắt đầu lượt** khi sẵn sàng.
  3. `DESCRIBING`: Đồng hồ chạy. Điện thoại **Người diễn tả** hiển thị từ khóa bí mật + danh sách từ cấm (nếu là vòng nói mô tả), cùng nút **Đội đoán đúng (+1)** và **Bỏ qua từ** (giới hạn 2 lần/lượt). Đồng đội và đội bạn chỉ thấy đồng hồ, điểm lượt và trạng thái *"Đang diễn tả…"*.
  4. `TURN_SUMMARY`: Hết giờ, hiện danh sách các từ đã đoán đúng / bỏ qua trong lượt, cộng điểm cho đội rồi chuyển lượt sang đội kia.
  5. `GAME_OVER`: Công bố đội thắng và lượt ghi điểm cao nhất.
- **Công khai vs Bí mật:**
  - `publicState`: điểm 2 đội, đội/người đang diễn tả, đồng hồ, số từ đoán đúng trong lượt, danh sách từ chỉ công khai sau khi hết lượt (`TURN_SUMMARY`).
  - `privateState`: **CHỈ** `describerId` nhận `currentWord` và `forbiddenWords` trong pha `DESCRIBING`. Các thiết bị khác tuyệt đối không nhận từ khóa đang diễn tả.

---

## 08. Kẻ lạc quẻ *(Có dữ liệu bí mật)*

- **Mục tiêu:** Mọi người đều nhận cùng một **Từ khóa bí mật** (ví dụ: *Bánh mì*), riêng 1–2 **Kẻ lạc quẻ** nhận một từ khóa gần nghĩa (ví dụ: *Xôi mặn*) hoặc không có từ khóa (tùy chế độ). Lần lượt mỗi người mô tả từ của mình bằng 1 cụm ngắn mà không lộ quá rõ, rồi cả nhóm bỏ phiếu tìm ra Kẻ lạc quẻ.
- **Cấu hình:** Số Kẻ lạc quẻ (1 hoặc 2 khi ≥ 7 người), chế độ Kẻ lạc quẻ (*Từ gần nghĩa* hoặc *Trắng tay*), số vòng mô tả trước khi bỏ phiếu (1 hoặc 2).
- **Các giai đoạn:**
  1. `ROLE_REVEAL`: Mỗi người chạm giữ để xem từ khóa bí mật của riêng mình rồi bấm **Đã nhớ**.
  2. `DESCRIBING`: Lần lượt từng người (theo thứ tự ngẫu nhiên) nói mô tả ngoài đời (hoặc gõ 1 cụm từ ngắn lên màn hình), xong bấm **Xong lượt**.
  3. `VOTING`: Cả nhóm thảo luận và bí mật bỏ phiếu loại 1 người nghi là Kẻ lạc quẻ.
  4. `ELIMINATION`: Công bố người nhiều phiếu nhất (hòa phiếu → không ai bị loại hoặc bỏ phiếu phụ tùy cấu hình) và tiết lộ người đó có phải Kẻ lạc quẻ không.
     - Nếu Kẻ lạc quẻ bị loại hết → **Dân thường thắng** (Kẻ lạc quẻ có thể có 1 cơ hội cuối đoán từ khóa thật của Dân thường để lật kèo, nếu bật tùy chọn).
     - Nếu số Kẻ lạc quẻ ≥ số Dân thường còn lại → **Kẻ lạc quẻ thắng**.
     - Ngược lại → quay lại `DESCRIBING` vòng mới.
  5. `GAME_OVER`: Mở toàn bộ vai trò và 2 từ khóa.
- **Công khai vs Bí mật:**
  - `privateState`: chỉ gửi `secretWord` (hoặc `null` nếu chế độ Trắng tay) cho đúng người chơi đó. **Không gửi** cờ `isImpostor` xuống máy của chính Kẻ lạc quẻ ở chế độ *Từ gần nghĩa* (để chính họ cũng phải tự suy luận xem mình có lạc quẻ không!).

---

## 09. Chọn đi, đừng né!

- **Mục tiêu:** Đưa ra những tình huống "khó chọn" (Would You Rather) đậm chất đời sống & du lịch Việt Nam (ví dụ: *"Đi du lịch một mình 1 tháng không điện thoại"* vs *"Đi cùng 10 người bạn thân nhưng không được tự chọn bất kỳ quán ăn nào"*).
- **Cấu hình:** Chủ đề (*Đời sống*, *Du lịch*, *Tình cảm*, *Hỗn hợp*), số câu (8 / 12 / 15), thời gian chọn (20s).
- **Các giai đoạn:**
  1. `CHOOSING`: Mọi người bí mật chọn Phương án A hoặc Phương án B.
  2. `DEBATE_REVEAL`: Hiện tỷ lệ phần trăm và danh sách thành viên ở hai phe A / B. Nếu có phe thiểu số (1–2 người), màn hình gợi ý *"Mời phe thiểu số bảo vệ quan điểm trong 30 giây!"*.
  3. `GAME_OVER`: Tổng kết cặp đôi "đồng điệu nhất" (hay chọn giống nhau nhất) và người "ngược dòng nhất" (hay ở phe thiểu số nhất).
- **Công khai vs Bí mật:** Lựa chọn từng người giữ kín trong pha `CHOOSING`, mở đồng loạt ở `DEBATE_REVEAL`.

---

## 10. Nhiệm vụ chuyến đi *(Có dữ liệu bí mật — Trò chơi nền)*

- **Mục tiêu:** Trò chơi chạy xuyên suốt một buổi tụ họp hoặc chuyến đi (vài tiếng đến vài ngày). Mỗi người nhận **nhiệm vụ bí mật cá nhân** (ví dụ: *"Khiến ít nhất 2 người cùng đồng thanh khen một món ăn bất kỳ"*, *"Mượn được một chiếc bút từ người ngồi đối diện mà không nói từ 'bút'"*). Người chơi hoàn thành âm thầm mà không để bị phát hiện!
- **Cấu hình:** Số nhiệm vụ mỗi người (2 hoặc 3), chế độ *Bắt quả tang* (cho phép nghi ngờ người khác đang làm nhiệm vụ), thời lượng buổi chơi (chủ phòng tự bấm kết thúc khi hết buổi).
- **Các giai đoạn:**
  1. `MISSION_DEAL`: Máy chủ phát nhiệm vụ bí mật riêng cho từng người (không trùng lặp). Mỗi người có 1 lần **Đổi nhiệm vụ** nếu thấy bất khả thi.
  2. `ACTIVE_TRIP`: Trò chơi chạy nền. Trên điện thoại của mỗi người chỉ hiện danh sách nhiệm vụ bí mật của riêng họ (có nút che nhanh màn hình tránh nhìn trộm), nút **Báo đã hoàn thành** (cần chọn 1 nhân chứng hoặc chờ tổng kết cuối buổi xác nhận) và nút **Nghi ngờ ai đó** (nếu bật).
  3. `REVEAL_AND_VERIFY`: Khi chủ phòng bấm **Tổng kết chuyến đi**, lần lượt mở nhiệm vụ của từng người để cả nhóm xác nhận ai hoàn thành thuyết phục nhất và cùng cười ồ lên khi biết lý do những hành động kỳ lạ cả ngày qua!
  4. `GAME_OVER`: Bảng kỷ niệm & điểm hoàn thành nhiệm vụ.
- **Công khai vs Bí mật:**
  - `privateState`: danh sách nhiệm vụ của riêng `playerId`. Tuyệt đối không lộ cho người khác trước `REVEAL_AND_VERIFY`.
  - `publicState`: tiến độ ẩn danh (ví dụ: *"Đã có 4/12 nhiệm vụ được báo hoàn thành"*).

---

## 11. Tiến Lên Miền Nam *(Đánh bài — Có dữ liệu bí mật)*

- **Số người:** 2–4 người ngồi chiếu (phòng đông hơn vẫn có thể ngồi xem).
- **Luật chính:** Bộ bài Tây 52 lá chia 13 lá/người. Thứ tự: `3 < 4 < … < K < A < 2`; chất: `♠ < ♣ < ♦ < ♥`. Hợp lệ: lá lẻ, đôi, sám cô, sảnh ≥ 3 lá (không chứa 2), tứ quý, 3–4 đôi thông. Chặt Heo: 3 đôi thông chặt 1 Heo; Tứ quý chặt 1 Heo, Đôi Heo và 3 đôi thông; 4 đôi thông chặt cả Tứ quý.
- **Công khai vs Bí mật:** `privateState` chỉ gửi `myHand` cho riêng từng người chơi; `publicState` chỉ gửi số lá còn lại và bộ bài đang đặt trên bàn.

## 12. Xì Dách *(Đánh bài — Có dữ liệu bí mật)*

- **Số người:** 2–8 người ngồi chiếu (1 Nhà Cái + tối đa 7 Nhà Con).
- **Luật chính:** Chia 2 lá/nhà. Tính điểm: `2–10` giữ nguyên, `J/Q/K = 10`, `A = 11/10/1` tối ưu ≤ 21. Thứ hạng: **Xì Bàng (A–A) > Xì Dách (A + 10/J/Q/K) > Ngũ Linh (5 lá ≤ 21) > 16–21 điểm > Chưa đủ tuổi / Quắc (> 21)**. Nhà Con cần ≥ 16 mới được dằn bài; Nhà Cái cần ≥ 15 mới được xét bài.
- **Công khai vs Bí mật:** Bài úp của Nhà Cái và các nhà khác chỉ lưu trên máy chủ, chỉ tiết lộ trong `publicState.revealedHands` khi vào pha `SETTLEMENT`.
