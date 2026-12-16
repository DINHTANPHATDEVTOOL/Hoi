# Hệ thống thiết kế — HỘI

> **Chủ đề:** *“Đêm ở căn nhà trên đồi”* & *“Một hộp trò chơi mang đi du lịch”*  
> **Cảm giác:** Ấm áp, có cá tính, vui, trưởng thành, chân thật như đồ in trên giấy mỹ thuật.

---

## 1. Bảng màu (Color System)

| Vai trò | Tên token | Mã màu | Cách dùng |
|---|---|---|---|
| Nền chính | `--bg-paper` | `#F3EBDD` | Nền giấy ngà chủ đạo của toàn ứng dụng |
| Bề mặt nổi | `--bg-card` | `#FAF5EC` | Lá bài trung tâm, vé phòng, hộp thoại |
| Bề mặt chìm | `--bg-paper-deep` | `#E8DEC9` | Khung phụ, khu vực chờ, nền input |
| Đường viền mực | `--border-ink` | `rgba(41, 37, 31, 0.18)` | Đường kẻ mảnh, viền lá bài, chia mục |
| Đường viền đậm | `--border-ink-strong` | `#29251F` | Viền lá bài chính, nút bấm có dấu ấn in ấn |
| Chữ chính | `--ink-primary` | `#29251F` | Tiêu đề, nội dung chính, nét vẽ minh họa |
| Chữ phụ | `--ink-secondary` | `#5C5347` | Mô tả, nhãn trạng thái, ghi chú |
| Chữ mờ | `--ink-muted` | `#857A6B` | Placeholder, siêu dữ liệu phụ |
| Nhấn chính (Xanh thông) | `--pine` | `#294C42` | Nút hành động chính ("Tạo phòng", "Thật", "Bắt đầu"), badge sẵn sàng |
| Xanh thông đậm | `--pine-dark` | `#1E3A32` | Trạng thái hover/active của nút xanh thông |
| Xanh thông nhạt | `--pine-tint` | `#DDE7E2` | Nền badge, vùng nhấn nhẹ |
| Nhấn phụ (Cam đất) | `--terracotta` | `#C76B47` | Hành động đối trọng ("Thách", cảnh báo nhẹ, chủ đề sôi nổi) |
| Cam đất đậm | `--terracotta-dark` | `#A95636` | Trạng thái hover/active cam đất |
| Cam đất nhạt | `--terracotta-tint` | `#F4E1D6` | Nền thẻ Thách nhẹ, thông báo |
| Điểm nhấn (Vàng mù tạt) | `--mustard` | `#D6AD54` | Vương miện chủ phòng, đánh dấu lượt hiện tại, ánh đèn cửa sổ |
| Vàng mù tạt nhạt | `--mustard-tint` | `#F5E9CB` | Nền thanh lượt hiện tại, nhãn nổi bật |

**Cam kết loại trừ:** Không gradient tím–xanh, không glassmorphism (kính mờ `backdrop-filter: blur`), không màu neon, không nền đen SaaS.

---

## 2. Hệ thống chữ (Typography)

- **Tiêu đề (Display / Heading):** `Lora` (Serif, Weights: 500, 600, 700 + Italic) — mang nét ấm áp của sách in và hộp board game thủ công.
- **Nội dung & UI (Body / Controls):** `Be Vietnam Pro` (Sans-serif thiết kế riêng cho tiếng Việt, Weights: 400, 500, 600, 700) — rõ ràng trên màn hình điện thoại nhỏ, dấu thanh cân đối không đè lên dấu mũ.
- **Kiểm tra dấu tiếng Việt bắt buộc:**  
  `Đêm ở căn nhà trên đồi — Chơi một chút, gần nhau hơn. Ăn uống, ấp ủ, ửng hồng, chuyện cũ, nỗi niềm, mật mã, kẻ lạc quẻ, thử thách, đồng đội.`

| Cấp độ | Font | Cỡ chữ | Độ cao dòng | Sử dụng |
|---|---|---|---|---|
| Display | Lora 700 | `32px` | `1.15` | Tên thương hiệu HỘI, mã phòng lớn |
| H1 | Lora 700 | `24px` | `1.22` | Câu hỏi/nhiệm vụ trọng tâm trên lá bài |
| H2 | Lora 600 | `19px` | `1.3` | Tiêu đề màn hình, tên trò chơi |
| H3 | Be Vietnam Pro 600 | `15px` | `1.35` | Tiêu đề mục, tên người chơi |
| Body | Be Vietnam Pro 400 | `15px` | `1.5` | Mô tả, luật ngắn, hướng dẫn |
| Caption / Label | Be Vietnam Pro 600 | `12px` | `1.3` | Nhãn in hoa nhẹ (`letter-spacing: 0.06em`), bộ đếm vòng |

---

## 3. Phong cách minh họa & Bộ icon

- **Phong cách in trên giấy (Block Print / Risograph nhẹ):**
  - Chỉ sử dụng bảng màu 5 màu gốc (Giấy ngà, Mực nâu đen, Xanh thông, Cam đất, Vàng mù tạt).
  - Nét vẽ mực `#29251F` độ dày đồng nhất, kết hợp mảng màu phẳng có độ lệch in tinh tế.
  - Texture hạt giấy siêu nhẹ (`opacity: 0.035`) chỉ làm lớp nền tinh tế, không gây nhiễu chữ.
- **Không dùng emoji thay cho icon:**
  - Mọi biểu tượng (Tạo phòng, Nhập mã, QR, Khóa mật khẩu, Vương miện chủ phòng, Đồng hồ, Đổi bài, Bỏ qua, Sẵn sàng, Vỗ tay, Chạm ly, Cài đặt, Tạm dừng...) đều là **SVG vector đồng bộ** (nét `1.75px`, `stroke-linecap="round"`, `stroke-linejoin="round"`).
- **10 bìa trò chơi riêng biệt:**
  - Mỗi trò có một hình minh họa bìa riêng theo chủ đề trò đó, đánh số bộ `01` đến `10`, dùng cùng khung tem in và ngôn ngữ màu.
- **Bộ 8 Avatar du lịch trên đồi:**
  - Cáo Đồi, Cú Đêm, Đèn Dầu, Ấm Trà, Lều Vải, Thông Non, La Bàn, Sổ Tay — giúp người chơi chọn danh tính vui mắt mà không cần tải ảnh hay tạo tài khoản.

---

## 4. Nguyên tắc bố cục (Anti-Template & Mobile-First)

1. **Ưu tiên chiều rộng di động (360px–430px):** Mọi thao tác chính đặt trong vùng dễ với của ngón cái, kích thước chạm tối thiểu `44×44px`.
2. **Không nhét mọi thứ vào các thẻ giống hệt nhau:**
   - **Trang chủ** giống nắp hộp board game + mục lục in ấn (editorial list có đường kẻ ngang mảnh), không có lưới thẻ 3 cột kiểu SaaS.
   - **Sảnh phòng** dùng kết cấu *Vé phòng* (kiểu vé tàu/vé vào cổng có đường răng cưa nhẹ) ở trên, danh sách người chơi dạng thẻ tên gọn, và khu vực chọn trò dạng khay bìa trượt ngang.
   - **Màn hình chơi** đưa **Lá bài câu hỏi/nhiệm vụ** làm nhân vật duy nhất ở giữa màn hình với tỷ lệ bài in thực tế và viền khung kép; phía trên là thanh trạng thái lượt rõ ràng; phía dưới là vùng hành động phân định rạch ròi giữa *lượt của bạn* và *đang chờ*.
3. **Bóng đổ kiểu in ấn (Tactile Print Shadow):** Thay vì bóng mờ mềm kiểu Material/SaaS, dùng bóng đổ phẳng cứng nhẹ `0 3px 0 #29251F` hoặc `2px 3px 0 rgba(41, 37, 31, 0.16)` cho lá bài và nút chính để tạo cảm giác cầm tấm bìa giấy thật trên tay.
