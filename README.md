# HỘI — “Chơi một chút, gần nhau hơn”

Web app board game tiếng Việt cho nhóm bạn **2–12 người**, mỗi người dùng điện thoại riêng, tạo hoặc tham gia phòng bằng **mã 6 ký tự**, **link mời** (`/r/XXXXXX`), **mã QR** và **mật khẩu tùy chọn** — không bắt buộc tài khoản.

## Đầy đủ 10 trò chơi đã hoàn thiện & kiểm thử đa phiên
1. **Thật hay Thách** (2–12 người) — 3 cấp độ, đồng hồ đồng bộ server, đổi bài 1 lần, xác nhận & phản ứng icon vẽ tay.
2. **Ai có khả năng nhất?** (3–12 người) — Bình chọn kín, mở kết quả đồng loạt, danh hiệu cuối ván.
3. **Bạn hiểu tôi bao nhiêu?** (2–12 người) — Nhân vật chính & đoán đáp án song song, bảng điểm.
4. **Hai thật, một giả** (3–12 người) — Server tự xáo 3 câu & giấu vị trí câu giả cho tới khi mở.
5. **Hộp thư giấu tên** (3–12 người) — Trò tâm sự: ẩn tác giả tuyệt đối, có bỏ qua êm ái, **không bảng xếp hạng**.
6. **Chuyện chưa từng kể** (2–12 người) — Trò tâm sự: 3 tầng câu hỏi sâu lắng, không đồng hồ áp lực, có đổi lá/bỏ qua, **không bảng xếp hạng**.
7. **Mật mã đồng đội** (4–12 người) — 2 đội luân phiên diễn tả bằng lời nói / động tác; từ khóa bí mật & từ cấm chỉ gửi riêng cho người diễn tả.
8. **Kẻ lạc quẻ** (3–12 người) — Từ khóa bí mật riêng từng người, không gửi cờ `isImpostor`, mô tả & bỏ phiếu loại.
9. **Chọn đi, đừng né!** (2–12 người) — Chọn kín A/B, mở tỷ lệ & mời phe thiểu số bảo vệ quan điểm.
10. **Nhiệm vụ chuyến đi** (3–12 người) — Nhiệm vụ bí mật cá nhân suốt buổi (có nút che màn hình) và tổng kết xác nhận cuối buổi.

---

## Tài liệu dự án
- [docs/product-spec.md](docs/product-spec.md) — Đặc tả sản phẩm & kiến trúc server-authoritative
- [docs/game-rules.md](docs/game-rules.md) — Luật chơi & máy trạng thái 10 trò
- [docs/design-system.md](docs/design-system.md) — Hệ thống thiết kế HỘI

---

## Chạy bản Production hợp nhất (1 cổng duy nhất)

```bash
npm run install:all
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:3101` (hoặc địa chỉ LAN của máy trên điện thoại cùng Wi-Fi). Server Express phục vụ trực tiếp cả giao diện React đã build (`client/dist`), đường dẫn mời `/r/XXXXXX`, endpoint `/health` và Socket.IO multiplayer.

## Kiểm thử E2E đa phiên độc lập (10/10 trò)

```bash
npm run test:e2e
```

## Triển khai lên Cloud (Deploy)
- **Render (khuyên dùng, hỗ trợ WebSocket đầy đủ):** Kết nối repo Git chứa file [render.yaml](render.yaml) — Render tự chạy `npm run install:all && npm run build` và `npm start`.
- **Giữ phòng sống qua mọi lần redeploy / ngủ máy (Upstash Redis miễn phí):**
  1. Tạo 1 database miễn phí tại https://upstash.com và copy **Redis URL** (`rediss://...`).
  2. Trên Render → `hoi-boardgame` → **Environment** → thêm biến `REDIS_URL` dán URL vừa copy → **Save Changes**.
  3. Server tự chuyển từ lưu file sang lưu Redis (đã hỗ trợ sẵn trong `server/src/persistence.ts`).
- **Docker / Fly.io / Railway / VPS:** Dùng sẵn [Dockerfile](Dockerfile) (`docker build -t hoi-app . && docker run -p 3101:3101 hoi-app`).
