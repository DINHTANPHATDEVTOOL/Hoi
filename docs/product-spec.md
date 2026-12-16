# Đặc tả sản phẩm & Kiến trúc — HỘI

> **Khẩu hiệu:** *“Chơi một chút, gần nhau hơn”*  
> **Đối tượng:** Nhóm bạn từ 2–12 người gặp mặt trực tiếp (đêm ở homestay, quán cà phê, chuyến đi chơi xa) hoặc kết nối từ xa, mỗi người dùng điện thoại riêng.

---

## 1. Tầm nhìn sản phẩm

**HỘI** là một hộp trò chơi board game tiếng Việt trên trình duyệt di động. Người chơi không cần cài ứng dụng, không bắt buộc tạo tài khoản: chỉ cần mở web, bấm **Tạo phòng** hoặc **Nhập mã phòng** (hoặc quét mã QR / mở link mời), chọn nickname và biểu tượng đại diện rồi bắt đầu chơi ngay.

Triết lý trải nghiệm:
- **Điện thoại là quân bài, câu chuyện ngoài đời mới là bàn chơi.** Giao diện gọn gàng, đưa câu hỏi/nhiệm vụ ra trung tâm, tránh rối mắt hay hiệu ứng màu mè làm người chơi cắm mặt vào màn hình.
- **Nhịp độ tự nhiên, tôn trọng ranh giới.** Trò vui có điểm số rõ ràng; trò tâm sự (*Hộp thư giấu tên*, *Chuyện chưa từng kể*) cho phép bỏ qua êm ái và không xếp hạng thắng thua.
- **Một phòng chơi nhiều trò.** Cả nhóm giữ nguyên phòng, đổi trò mượt mà mà không cần tạo lại mã phòng.

---

## 2. Kiến trúc hệ thống (Server-Authoritative)

Toàn bộ trạng thái phòng, lượt chơi, đồng hồ, bình chọn và dữ liệu bí mật đều do **máy chủ (Server)** làm nguồn chân lý duy nhất (Single Source of Truth).

### 2.1. Ngăn xếp công nghệ dự kiến (Giai đoạn triển khai)
- **Client:** React + TypeScript + Vite, CSS thuần với Design Tokens (`tokens.css`), Socket.IO Client.
- **Server:** Node.js + TypeScript + Express + Socket.IO, quản lý state trong bộ nhớ (kèm cấu trúc Repository sẵn sàng nâng cấp Redis nếu cần mở rộng).
- **Shared (`shared/`):** Định nghĩa kiểu dữ liệu TypeScript dùng chung cho Room, Player, GameEvent, ClientAction và State Snapshot.

### 2.2. Nguyên tắc bảo mật & tách biệt dữ liệu
1. **Không gửi dữ liệu bí mật xuống mọi máy:**  
   Máy chủ không bao giờ broadcast nguyên object state có chứa bí mật rồi ẩn bằng CSS/React. Mỗi khi phát trạng thái (`room:state`), máy chủ tạo **view riêng cho từng `playerId`**:
   - `publicState`: trạng thái chung (phòng, người chơi, giai đoạn, lượt hiện tại, đồng hồ, kết quả đã mở).
   - `privateState`: chỉ chứa dữ liệu thuộc về riêng `playerId` đó (ví dụ: từ khóa bí mật trong *Kẻ lạc quẻ*, bảng màu đội trưởng trong *Mật mã đồng đội*, nhiệm vụ cá nhân trong *Nhiệm vụ chuyến đi*, lá phiếu của chính mình trước khi mở kết quả).
2. **Kiểm tra quyền & tính hợp lệ trên máy chủ:**  
   Mọi hành động (`action`) gửi lên đều được kiểm tra:
   - `playerId` có thuộc phòng và đang ở trạng thái hợp lệ (`active`, không phải `spectating` cho vòng hiện tại) không?
   - Quyền chủ phòng (`hostId === playerId`) với các lệnh quản trị (chọn trò, cấu hình, bắt đầu, tạm dừng, kết thúc, chuyển quyền chủ phòng).
   - Giai đoạn hiện tại (`phase`) và lượt hiện tại (`currentTurnPlayerId`) có cho phép hành động này không?
3. **Xử lý thao tác trùng & sự kiện đến muộn (Idempotency & Sequence):**
   - Mỗi hành động mang `actionId` (UUID từ client) và `expectedVersion` (số phiên bản state của phòng).
   - Máy chủ lưu tập `processedActionIds` theo vòng hiện tại để bỏ qua request bấm đúp / gửi lặp do mạng chập chờn.
   - Hành động gửi đến sau khi đồng hồ đã hết hoặc đã chuyển pha sẽ bị từ chối an toàn với mã lỗi rõ ràng (`PHASE_CHANGED`, `TURN_EXPIRED`), không làm lệch trạng thái.

---

## 3. Vòng đời Phòng & Danh tính người chơi

### 3.1. Tạo & Tham gia phòng
- **Mã phòng:** 6 ký tự chữ hoa/số không gây nhầm lẫn (bỏ `O, 0, I, 1, L`), ví dụ `H7KP4M`.
- **Link mời & QR:** Dạng `https://<domain>/r/H7KP4M`, mã QR thật tạo trực tiếp trên client từ link mời.
- **Mật khẩu tùy chọn:** Chủ phòng có thể bật mật khẩu (4–20 ký tự). Máy chủ chỉ lưu hash (hoặc so sánh phía server, không trả mật khẩu thô cho khách chưa xác thực).
- **Giới hạn:** 2–12 người chơi trong một phòng.

### 3.2. Danh tính & Kết nối lại (Reconnection)
- Khi tạo hoặc vào phòng thành công, máy chủ cấp `sessionToken` (ngẫu nhiên, bí mật) lưu trong `localStorage` của trình duyệt theo từng `roomCode`.
- Khi mất mạng, tắt màn hình hoặc tải lại trang:
  - Người chơi được đánh dấu `connected: false` (vẫn giữ chỗ trong phòng, không bị đuổi ngay).
  - Khi kết nối lại và gửi `sessionToken`, máy chủ khôi phục đúng `playerId`, nickname, avatar, điểm số và gửi ngay snapshot `publicState + privateState` hiện tại.
  - Nếu người đang giữ lượt bị mất mạng quá thời gian chờ (hoặc chủ phòng bấm "Bỏ qua lượt người mất kết nối"), máy chủ cho phép bỏ qua êm ái để không kẹt cả nhóm.

### 3.3. Quyền Chủ phòng (Host)
- Chọn trò chơi và cấu hình luật (số vòng, thời gian, cấp độ, bật/tắt bỏ qua).
- Bắt đầu ván, tạm dừng (`paused`), tiếp tục (`resume`), kết thúc ván sớm về Sảnh phòng.
- Chuyển quyền chủ phòng (`transferHost`) cho thành viên khác đang trực tuyến.
- Nếu chủ phòng mất kết nối quá 90 giây (hoặc tự rời phòng), máy chủ tự động chuyển quyền chủ phòng cho người chơi trực tuyến vào sớm nhất tiếp theo và thông báo rõ trên giao diện.

### 3.4. Người vào muộn (Late Joiners)
- Người mới tham gia khi ván đang diễn ra được đánh dấu `status: 'waiting_next_round'`.
- Họ thấy được diễn biến công khai (nhưng không nhận dữ liệu bí mật của ván đang chạy) và thấy thông báo rõ: *"Bạn sẽ tự động tham gia từ vòng tiếp theo"*.
- Tùy đặc thù trò:
  - Các trò theo vòng ngắn (*Thật hay Thách*, *Ai có khả năng nhất?*, *Bạn hiểu tôi bao nhiêu?*, *Hai thật một giả*, *Hộp thư giấu tên*, *Chuyện chưa từng kể*, *Chọn đi, đừng né!*): tự động nhập cuộc ngay ở **vòng tiếp theo**.
  - Các trò theo ván có vai trò bí mật cố định (*Mật mã đồng đội*, *Kẻ lạc quẻ*): tự động nhập cuộc ở **ván tiếp theo**.
  - *Nhiệm vụ chuyến đi*: được phát ngay 1 nhiệm vụ bí mật riêng nếu chủ phòng cho phép nhập cuộc giữa chừng, hoặc đợi ván mới.

---

## 4. Hợp đồng sự kiện (Event Contract — Định hướng Giai đoạn 2)

| Hướng | Sự kiện | Mục đích |
|---|---|---|
| Client → Server | `room:create` | Tạo phòng mới (nickname, avatar, password?) |
| Client → Server | `room:join` | Tham gia bằng mã phòng (nickname, avatar, password?) |
| Client → Server | `room:reconnect` | Kết nối lại bằng `roomCode` + `sessionToken` |
| Client → Server | `room:ready` | Đổi trạng thái sẵn sàng |
| Client → Server | `room:select_game` | Chủ phòng chọn trò & cấu hình |
| Client → Server | `room:control` | Chủ phòng: `start` / `pause` / `resume` / `end_game` / `transfer_host` |
| Client → Server | `game:action` | Hành động trong trò chơi (`type`, `payload`, `actionId`, `expectedVersion`) |
| Server → Client | `room:state` | Snapshot `{ version, room, players, game: { public, private } }` |
| Server → Client | `room:toast` | Thông báo ngắn (ai vừa vào, chuyển quyền chủ phòng, hết giờ) |
| Server → Client | `room:error` | Lỗi có cấu trúc (`code`, `message`) |

---

## 5. Lộ trình triển khai theo từng giai đoạn

1. **Giai đoạn 1 (Hiện tại — Thiết kế):** Đặc tả sản phẩm, luật 10 trò, hệ thống thiết kế, 3 màn hình hoàn chỉnh (*Trang chủ*, *Sảnh phòng*, *Thật hay Thách*) với nội dung tiếng Việt thực tế → **Đánh giá & chốt thiết kế**.
2. **Giai đoạn 2 (Nền tảng phòng):** Server Node/Socket.IO thật, tạo/vào phòng đa thiết bị, mã/link/QR/mật khẩu, sẵn sàng, điều khiển chủ phòng, kết nối lại, người vào muộn, chuyển trò trong cùng phòng.
3. **Giai đoạn 3 (Bốn trò đầu):** *Thật hay Thách*, *Ai có khả năng nhất?*, *Bạn hiểu tôi bao nhiêu?*, *Chọn đi, đừng né!*.
4. **Giai đoạn 4 (Trò có dữ liệu bí mật & tâm sự):** *Hai thật, một giả*, *Hộp thư giấu tên*, *Mật mã đồng đội*, *Kẻ lạc quẻ*.
5. **Giai đoạn 5 (Hai trò còn lại):** *Chuyện chưa từng kể*, *Nhiệm vụ chuyến đi*.
6. **Giai đoạn 6 (Hoàn thiện & Kiểm thử):** Kiểm thử đa phiên trình duyệt, mất mạng/kết nối lại, thao tác trùng, tối ưu mobile và rà soát toàn bộ tiếng Việt.
