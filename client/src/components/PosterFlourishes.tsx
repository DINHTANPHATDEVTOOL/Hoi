import React from 'react';

/** Ba tia nắng vẽ tay màu vàng mù tạt kiểu poster in thủ công */
export const SunburstRays: React.FC<{ side?: 'left' | 'right'; color?: string; size?: number }> = ({
  side = 'left',
  color = '#D6AD54',
  size = 20,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
    style={{
      flexShrink: 0,
      transform: side === 'right' ? 'scaleX(-1)' : undefined,
    }}
  >
    <path d="M19 6L11 9.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    <path d="M20 12.5H9.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
    <path d="M19 19L11.5 15.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" />
  </svg>
);

/** Hai lá bài cam đất nghiêng cạnh chữ HỘI giống poster */
export const TwinCardsEmblem: React.FC<{ size?: number }> = ({ size = 44 }) => (
  <svg width={size} height={size} viewBox="0 0 52 52" fill="none" aria-hidden="true" style={{ flexShrink: 0 }}>
    <g transform="rotate(-11 19 26)">
      <rect x="8" y="8" width="24" height="34" rx="4" fill="#C76B47" stroke="#FAF5EC" strokeWidth="2" />
      <rect x="11" y="11" width="18" height="28" rx="2" stroke="#FAF5EC" strokeOpacity="0.65" strokeWidth="1.1" />
    </g>
    <g transform="rotate(14 31 27)">
      <rect x="19" y="9" width="25" height="35" rx="4" fill="#B85331" stroke="#FAF5EC" strokeWidth="2" />
      <rect x="22.5" y="12.5" width="18" height="28" rx="2" stroke="#FAF5EC" strokeOpacity="0.7" strokeWidth="1.1" />
      {/* Ngôi sao 6 cánh in giấy giữa lá bài */}
      <path
        d="M31.5 21.5L32.8 25.2L36.5 26.5L32.8 27.8L31.5 31.5L30.2 27.8L26.5 26.5L30.2 25.2L31.5 21.5Z"
        fill="#FAF5EC"
      />
    </g>
  </svg>
);

/** Cành thông & quả thông trang trí góc poster */
export const PineBranchCorner: React.FC<{ flip?: boolean }> = ({ flip = false }) => (
  <svg
    width="116"
    height="86"
    viewBox="0 0 120 90"
    fill="none"
    aria-hidden="true"
    style={{
      position: 'absolute',
      top: 0,
      left: flip ? undefined : 0,
      right: flip ? 0 : undefined,
      transform: flip ? 'scaleX(-1)' : undefined,
      pointerEvents: 'none',
      opacity: 0.9,
    }}
  >
    {/* Nhánh thông chính */}
    <path d="M-4 8C24 14 54 18 86 10" stroke="#294C42" strokeWidth="2.4" strokeLinecap="round" />
    <path d="M18 13C34 26 52 38 72 44" stroke="#294C42" strokeWidth="2" strokeLinecap="round" />
    {/* Lá kim thông */}
    <path
      d="M8 10l-4 14M16 12l-3 15M26 14l-2 16M36 15l1 15M48 15l4 15M60 14l6 14M72 13l9 12M42 28l-6 14M52 34l-4 14M62 39l-2 13M32 10l8-11M46 11l10-10M60 12l12-9"
      stroke="#294C42"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    {/* Quả thông màu nâu đất */}
    <g transform="translate(26 24) rotate(14)">
      <ellipse cx="9" cy="14" rx="8.5" ry="12" fill="#8C5332" stroke="#29251F" strokeWidth="1.4" />
      <path d="M3 10c4 2 8 2 12 0M2 15c5 2 9 2 14 0M4 20c4 1.5 7 1.5 10 0" stroke="#F3EBDD" strokeOpacity="0.65" strokeWidth="1.2" />
    </g>
    <g transform="translate(46 40) rotate(-12)">
      <ellipse cx="7" cy="11" rx="6.5" ry="9.5" fill="#A6613A" stroke="#29251F" strokeWidth="1.3" />
      <path d="M2 8c3.5 1.5 6.5 1.5 10 0M2 13c3.5 1.5 6.5 1.5 10 0" stroke="#F3EBDD" strokeOpacity="0.6" strokeWidth="1.1" />
    </g>
  </svg>
);

/** Dải ruy-băng xanh thông đậm kiểu poster */
export const PosterRibbon: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hoi-poster-ribbon">
    <SunburstRays side="left" size={16} />
    <span style={{ textAlign: 'center', lineHeight: 1.35 }}>{children}</span>
    <SunburstRays side="right" size={16} />
  </div>
);

/** Chân trang rừng thông đồi đêm giống poster HỘI */
export const PineForestFooter: React.FC<{ onOpenDesignSystem?: () => void }> = ({
  onOpenDesignSystem,
}) => (
  <footer className="hoi-pine-footer">
    {/* Rừng thông cắt lớp phía trên dải chân trang */}
    <svg
      viewBox="0 0 800 54"
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ display: 'block', width: '100%', height: 42, marginBottom: -1 }}
    >
      <path
        d="M0 54V28l14-14 11 10 15-18 14 16 10-8 16 18c82-12 180-18 280-12 96 6 200-8 310-14l14 16 14-18 14 15 16-20 14 18 16-14 22 24 20-16v41H0Z"
        fill="#294C42"
      />
    </svg>
    <div className="hoi-pine-footer-body">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
        <SunburstRays side="left" size={18} />
        <span className="font-display" style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.01em', color: '#FAF5EC' }}>
          Tạo phòng • Gửi mã • Rủ hội vào chơi
        </span>
        <SunburstRays side="right" size={18} />
      </div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, marginTop: 6 }}>
        <span style={{ width: 28, height: 1.5, backgroundColor: '#D6AD54', borderRadius: 99 }} />
        <span className="font-display" style={{ fontStyle: 'italic', fontSize: 14, color: '#F5E9CC' }}>
          Hẹn cả hội một buổi tối thật vui!
        </span>
        <span style={{ width: 28, height: 1.5, backgroundColor: '#D6AD54', borderRadius: 99 }} />
      </div>
      {onOpenDesignSystem && (
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            onClick={onOpenDesignSystem}
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: 'rgba(250, 245, 236, 0.78)',
              textDecoration: 'underline',
              textUnderlineOffset: 3,
            }}
          >
            Xem Hệ thống thiết kế &amp; Bộ lá bài HỘI
          </button>
        </div>
      )}
    </div>
  </footer>
);

export type GameBannerMood = 'party' | 'heart' | 'secret' | 'cards';

const BANNER_ART: Record<GameBannerMood, { src: string; badge: string; accent: string }> = {
  party: {
    src: '/art/banner-party-table.jpg',
    badge: 'Đêm hội phá băng',
    accent: '#D6AD54',
  },
  heart: {
    src: '/art/banner-heart-lantern.jpg',
    badge: 'Góc đèn bão tâm sự',
    accent: '#E8C476',
  },
  secret: {
    src: '/art/banner-secret-compass.jpg',
    badge: 'Hồ sơ mật chuyến đi',
    accent: '#D6AD54',
  },
  cards: {
    src: '/art/banner-party-table.jpg',
    badge: 'Chiếu bài nhà gỗ',
    accent: '#D6AD54',
  },
};

/** Dải bìa tranh minh họa phong cách poster mở đầu trong mỗi trò chơi */
export const GamePosterBanner: React.FC<{
  mood: GameBannerMood;
  title: string;
  subtitle: string;
  rightSlot?: React.ReactNode;
}> = ({ mood, title, subtitle, rightSlot }) => {
  const cfg = BANNER_ART[mood];
  return (
    <div className="hoi-game-banner">
      <img src={cfg.src} alt="" className="hoi-game-banner-img" loading="eager" />
      <div className="hoi-game-banner-scrim" />
      <div className="hoi-game-banner-content">
        <div style={{ minWidth: 0 }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
            <SunburstRays side="left" size={13} color={cfg.accent} />
            <span
              style={{
                fontSize: 11,
                fontWeight: 700,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
                color: '#F5E9CC',
              }}
            >
              {cfg.badge}
            </span>
          </div>
          <div
            className="font-display"
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: '#FAF5EC',
              lineHeight: 1.25,
              textShadow: '0 1px 4px rgba(26, 22, 18, 0.55)',
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 12.5, color: 'rgba(250, 245, 236, 0.88)', marginTop: 2 }}>
            {subtitle}
          </div>
        </div>
        {rightSlot && <div style={{ flexShrink: 0 }}>{rightSlot}</div>}
      </div>
    </div>
  );
};
