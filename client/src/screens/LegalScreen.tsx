import React from 'react';
import { HoiLogo } from '../components/HoiLogo';

export type LegalTab = 'terms' | 'privacy';

interface LegalScreenProps {
  tab: LegalTab;
  onChangeTab: (tab: LegalTab) => void;
  onBack: () => void;
}

const EFFECTIVE_DATE = '22/12/2026';

export const LegalScreen: React.FC<LegalScreenProps> = ({
  tab,
  onChangeTab,
  onBack,
}) => {
  return (
    <div
      className="screen-enter"
      style={{
        maxWidth: 760,
        margin: '0 auto',
        padding: '16px 16px 48px',
        color: 'var(--ink-dark)',
      }}
    >
      {/* Thanh điều hướng trên cùng */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          paddingBottom: 14,
          marginBottom: 18,
          borderBottom: '1px solid var(--border-ink)',
        }}
      >
        <button
          type="button"
          className="btn btn-paper"
          style={{ minHeight: 42, padding: '8px 14px', fontSize: 14 }}
          onClick={onBack}
        >
          ← Quay lại HỘI
        </button>
        <HoiLogo height={30} />
      </header>

      {/* Bộ chuyển tab Điều khoản / Bảo mật */}
      <div
        role="tablist"
        aria-label="Tài liệu pháp lý HỘI"
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 8,
          marginBottom: 20,
          background: '#F3EFE4',
          padding: 4,
          borderRadius: 14,
          border: '1px solid var(--border-ink)',
        }}
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'terms'}
          onClick={() => onChangeTab('terms')}
          style={{
            minHeight: 44,
            borderRadius: 10,
            border: 'none',
            fontWeight: 700,
            fontSize: 14.5,
            cursor: 'pointer',
            background: tab === 'terms' ? '#285847' : 'transparent',
            color: tab === 'terms' ? '#FAF7F0' : '#203B32',
            transition: 'background 0.15s ease',
          }}
        >
          Điều khoản sử dụng
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'privacy'}
          onClick={() => onChangeTab('privacy')}
          style={{
            minHeight: 44,
            borderRadius: 10,
            border: 'none',
            fontWeight: 700,
            fontSize: 14.5,
            cursor: 'pointer',
            background: tab === 'privacy' ? '#285847' : 'transparent',
            color: tab === 'privacy' ? '#FAF7F0' : '#203B32',
            transition: 'background 0.15s ease',
          }}
        >
          Chính sách bảo mật
        </button>
      </div>

      {/* Nội dung chính */}
      <article
        style={{
          background: '#FFFFFF',
          border: '1px solid var(--border-ink)',
          borderRadius: 20,
          padding: '22px 20px',
          display: 'grid',
          gap: 18,
          lineHeight: 1.65,
          fontSize: 15,
        }}
      >
        {tab === 'terms' ? (
          <>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 700, color: '#203B32', marginBottom: 6 }}>
                Điều khoản sử dụng HỘI
              </h1>
              <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Cập nhật lần cuối: {EFFECTIVE_DATE}
              </p>
            </div>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                1. Giới thiệu dịch vụ
              </h2>
              <p>
                <strong>HỘI</strong> là nền tảng trò chơi nhóm trực tuyến dành cho bạn bè tụ tập
                (2–12 người mỗi bàn), hoạt động trực tiếp trên trình duyệt web mà không bắt buộc tạo
                tài khoản. Khi truy cập, tạo phòng hoặc tham gia bàn chơi, bạn đồng ý tuân thủ các
                điều khoản dưới đây.
              </p>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                2. Nội dung do người chơi tự tạo (Chat, Câu đố, Tranh vẽ)
              </h2>
              <p>
                Trong quá trình chơi, người dùng có thể nhập tên hiển thị, gửi tin nhắn trò chuyện,
                viết câu đố, gửi thư giấu tên hoặc vẽ tranh bằng tay (ví dụ trong <em>Ủa, vẽ gì vậy?</em>,{' '}
                <em>Hộp thư giấu tên</em>, <em>Hai thật, một giả</em>).
              </p>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>
                  Bạn hoàn toàn chịu trách nhiệm về nội dung mình nhập, vẽ hoặc phát qua micro trong
                  phòng chơi.
                </li>
                <li>
                  Nghiêm cấm đăng tải, vẽ hoặc phát tán nội dung vi phạm pháp luật, kích động thù
                  hận, quấy rối, xâm phạm đời tư hoặc bản quyền của bên thứ ba.
                </li>
                <li>
                  Chủ phòng có quyền mời ra khỏi bàn hoặc kết thúc phòng nếu có thành viên gây ảnh
                  hưởng tới trải nghiệm chung.
                </li>
              </ul>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                3. Quyền sở hữu trí tuệ
              </h2>
              <p>
                Toàn bộ giao diện, logo <strong>HỘI</strong>, bộ minh họa vẽ tay, bộ bài, âm thanh
                và nội dung biên soạn sẵn trong HỘI là tài sản gốc thuộc quyền sở hữu của đội ngũ
                phát triển HỘI. HỘI là sản phẩm độc lập, không đại diện, không được tài trợ và không
                liên kết với bất kỳ nhà phát hành trò chơi bên thứ ba nào.
              </p>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                4. Thanh toán, gói mở rộng & hoàn tiền
              </h2>
              <p>
                Hiện tại HỘI cung cấp miễn phí các trò chơi trên nền tảng. Khi HỘI triển khai các
                gói trả phí (như <em>Vé Hội theo ngày</em>, <em>Chủ phòng VIP</em>, bộ câu hỏi mở
                rộng hoặc gói đối tác quán cà phê/homestay):
              </p>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>Mức giá, thời hạn và quyền lợi sẽ được hiển thị rõ trước khi bạn xác nhận thanh toán.</li>
                <li>
                  Quyền lợi số được kích hoạt ngay sau khi giao dịch thành công; trường hợp trừ tiền
                  nhưng chưa kích hoạt do lỗi hệ thống, HỘI sẽ kích hoạt bổ sung hoặc hoàn tiền 100%
                  trong vòng 3 ngày làm việc sau khi xác minh.
                </li>
              </ul>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                5. Giới hạn trách nhiệm & cập nhật điều khoản
              </h2>
              <p>
                HỘI luôn nỗ lực duy trì kết nối ổn định, tuy nhiên không chịu trách nhiệm đối với
                gián đoạn do đường truyền Internet của người dùng hoặc thiết bị không tương thích.
                Điều khoản có thể được cập nhật khi có tính năng mới và sẽ hiển thị ngày hiệu lực
                mới ngay tại trang này.
              </p>
            </section>
          </>
        ) : (
          <>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 700, color: '#203B32', marginBottom: 6 }}>
                Chính sách bảo mật HỘI
              </h1>
              <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Cập nhật lần cuối: {EFFECTIVE_DATE}
              </p>
            </div>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                1. Nguyên tắc thu thập tối thiểu
              </h2>
              <p>
                HỘI được thiết kế để nhóm bạn chơi ngay mà <strong>không cần đăng ký tài khoản</strong>.
                Chúng tôi chỉ xử lý lượng dữ liệu tối thiểu cần thiết để đồng bộ ván chơi theo thời
                gian thực:
              </p>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>
                  <strong>Thông tin phiên chơi:</strong> tên hiển thị, hình đại diện bạn chọn và mã
                  phiên ngẫu nhiên (lưu tạm trong <code>localStorage</code> của trình duyệt để giúp
                  bạn tự nối lại bàn khi rớt mạng).
                </li>
                <li>
                  <strong>Dữ liệu trong phòng:</strong> trạng thái ván chơi, tin nhắn chat, câu trả
                  lời, nét vẽ trong <em>Ủa, vẽ gì vậy?</em> và lá bài bí mật được lưu tạm thời trên
                  máy chủ trong suốt thời gian phòng hoạt động.
                </li>
              </ul>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                2. Voice Chat & Quyền truy cập Micro
              </h2>
              <p>
                Tính năng nói chuyện trực tiếp (Voice Chat) là hoàn toàn tùy chọn và chỉ kích hoạt
                khi bạn chủ động cấp quyền micro trên trình duyệt.
              </p>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>
                  Âm thanh giọng nói được truyền trực tiếp theo thời gian thực giữa các thiết bị
                  trong phòng (WebRTC).
                </li>
                <li>
                  <strong>HỘI không ghi âm, không lưu trữ và không phân tích</strong> nội dung giọng
                  nói của người chơi.
                </li>
                <li>
                  Bạn có thể chuyển sang chế độ <em>Chỉ nghe</em>, <em>Giữ để nói</em> hoặc tắt hoàn
                  toàn bất cứ lúc nào ngay trên thanh điều khiển phòng.
                </li>
              </ul>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                3. Thời gian lưu trữ & Tự động xóa
              </h2>
              <ul style={{ paddingLeft: 20, display: 'grid', gap: 4 }}>
                <li>
                  Phòng chơi thông thường tự động xóa khỏi máy chủ sau khi mọi người rời phòng hoặc
                  không hoạt động quá 30 phút (riêng <em>Nhiệm vụ chuyến đi</em> được giữ tối đa 48
                  giờ để cả hội khui cuối chuyến đi).
                </li>
                <li>
                  Ảnh kỷ niệm xuất cuối buổi được tạo trực tiếp trên thiết bị của bạn; HỘI không tự
                  ý đăng tải hay chia sẻ ảnh đó ra bên ngoài.
                </li>
              </ul>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                4. Dữ liệu thanh toán (khi áp dụng gói trả phí)
              </h2>
              <p>
                Khi HỘI cung cấp gói dịch vụ trả phí qua cổng thanh toán đối tác (như VietQR / ví
                điện tử), HỘI <strong>không lưu trữ</strong> số thẻ ngân hàng hay mật khẩu thanh
                toán của bạn; hệ thống chỉ lưu mã đơn hàng và trạng thái kích hoạt gói để đối soát
                và hỗ trợ khách hàng.
              </p>
            </section>

            <section style={{ display: 'grid', gap: 6 }}>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: '#285847' }}>
                5. Quyền của người chơi & Cam kết bảo vệ dữ liệu
              </h2>
              <p>
                HỘI cam kết <strong>không bán, không cho thuê</strong> dữ liệu người dùng cho bên
                thứ ba. Bạn có thể xóa toàn bộ tên/hình đại diện và phiên lưu tạm bất cứ lúc nào
                bằng cách xóa dữ liệu trang web trên trình duyệt hoặc bấm rời phòng.
              </p>
            </section>
          </>
        )}
      </article>
    </div>
  );
};
