import React from 'react';

/** Đèn dầu bằng đồng vẽ tay tỏa tia nắng vàng mù tạt cho Nhóm Tiệc Phá Băng */
export const BrassLanternCrest: React.FC<{ dark?: boolean }> = ({ dark = false }) => (
  <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 4, pointerEvents: 'none' }}>
    <svg width="160" height="58" viewBox="0 0 160 58" fill="none" aria-hidden="true">
      {/* Quầng sáng & tia nắng vàng mù tạt */}
      <circle cx="80" cy="30" r="24" fill="#D6AD54" fillOpacity={dark ? '0.26' : '0.22'} />
      <g stroke="#D6AD54" strokeWidth="1.6" strokeLinecap="round" opacity={dark ? '0.85' : '0.9'}>
        <line x1="80" y1="2" x2="80" y2="9" />
        <line x1="48" y1="12" x2="57" y2="18" />
        <line x1="112" y1="12" x2="103" y2="18" />
        <line x1="34" y1="28" x2="48" y2="28" />
        <line x1="126" y1="28" x2="112" y2="28" />
        <line x1="44" y1="44" x2="55" y2="38" />
        <line x1="116" y1="44" x2="105" y2="38" />
      </g>
      {/* Thân đèn dầu */}
      <path d="M72 18c0-5 16-5 16 0" stroke="#D6AD54" strokeWidth="1.6" />
      <rect x="70" y="18" width="20" height="4" rx="2" fill="#D6AD54" stroke="#29251F" strokeWidth="1.3" />
      <rect x="71" y="22" width="18" height="20" rx="6" fill="#F5E9CC" stroke="#29251F" strokeWidth="1.4" />
      {/* Ngọn lửa ấm */}
      <path d="M80 26c3.2 3.8 3.2 7.2 0 10.5-3.2-3.3-3.2-6.7 0-10.5Z" fill="#C76B47" />
      <path d="M80 29c1.6 2 1.6 4 0 6-1.6-2-1.6-4 0-6Z" fill="#FAF5EC" />
      <rect x="68" y="42" width="24" height="5" rx="2" fill="#D6AD54" stroke="#29251F" strokeWidth="1.3" />
      <rect x="66" y="47" width="28" height="4" rx="2" fill="#C76B47" stroke="#29251F" strokeWidth="1.3" />
    </svg>
  </div>
);

/** Dấu sáp trái tim màu cam đất in trên phong thư Đêm Tâm Sự */
export const HeartWaxSeal: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <path
      d="M22 4c3 0 5 2 8 2.5S36 9 38 12s1.5 6 2 9.5-1 6.5-3 9.5-5 4.5-8 6-6 2.5-9 1.5-6-2-8.5-4.5S6 28 5 24.5s0-7 2-10 4.5-5 7.5-7S19 4 22 4Z"
      fill="#C76B47"
      stroke="#29251F"
      strokeWidth="1.5"
    />
    <circle cx="22" cy="22" r="12.5" stroke="#9B4728" strokeWidth="1.2" strokeDasharray="2 2" />
    <path
      d="M22 29s-7-4.2-7-8.8a4 4 0 0 1 7-2.4 4 4 0 0 1 7 2.4c0 4.6-7 8.8-7 8.8Z"
      fill="#F5E9CC"
      stroke="#7C341B"
      strokeWidth="1.1"
    />
  </svg>
);

/** Huy hiệu la bàn đồng cổ ghim trên bìa hồ sơ mật */
export const BrassCompassMedallion: React.FC<{ size?: number }> = ({ size = 42 }) => (
  <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
    <circle cx="22" cy="22" r="19" fill="#D6AD54" stroke="#29251F" strokeWidth="1.6" />
    <circle cx="22" cy="22" r="14.5" fill="#F5E9CC" stroke="#29251F" strokeWidth="1.2" />
    <path d="M22 9l3.2 10.2L22 22l-3.2-2.8L22 9Z" fill="#C76B47" stroke="#29251F" strokeWidth="1" />
    <path d="M22 35l3.2-10.2L22 22l-3.2 2.8L22 35Z" fill="#294C42" stroke="#29251F" strokeWidth="1" />
    <path d="M9 22l10.2-2.5L22 22l-2.8 2.5L9 22Z" fill="#29251F" fillOpacity="0.3" />
    <path d="M35 22l-10.2-2.5L22 22l2.8 2.5L35 22Z" fill="#29251F" fillOpacity="0.3" />
    <circle cx="22" cy="22" r="2.4" fill="#D6AD54" stroke="#29251F" strokeWidth="1.1" />
  </svg>
);

/** Đồng hồ quả quýt bằng đồng hiển thị đếm ngược cho Mật mã đồng đội */
export const BrassPocketWatch: React.FC<{ label: string; urgent?: boolean }> = ({
  label,
  urgent = false,
}) => (
  <div
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8,
      padding: '6px 14px 6px 8px',
      borderRadius: 999,
      backgroundColor: urgent ? '#B84A2E' : '#29251F',
      color: '#FAF5EC',
      border: '2px solid #D6AD54',
      boxShadow: '0 3px 10px rgba(41, 37, 31, 0.22)',
      fontVariantNumeric: 'tabular-nums',
    }}
  >
    <svg width="24" height="24" viewBox="0 0 28 28" fill="none" aria-hidden="true">
      <rect x="11" y="1" width="6" height="3" rx="1" fill="#D6AD54" />
      <circle cx="14" cy="16" r="10" fill="#FAF5EC" stroke="#D6AD54" strokeWidth="2.2" />
      <path d="M14 10v6l4 2.5" stroke={urgent ? '#B84A2E' : '#294C42'} strokeWidth="2" strokeLinecap="round" />
      <circle cx="14" cy="16" r="1.4" fill="#29251F" />
    </svg>
    <span style={{ fontSize: 15, fontWeight: 800, letterSpacing: '0.03em' }}>{label}</span>
  </div>
);

/** Không gian 1: Bàn Tiệc Phá Băng (viền hoa văn giấy in + đèn dầu tia nắng) */
export const PartyBoardStage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hoi-stage-party">
    <BrassLanternCrest />
    <div style={{ display: 'grid', gap: 16 }}>{children}</div>
  </div>
);

/** Không gian 2: Đêm Tâm Sự (nền rừng thông đêm trăng sâu lắng + ánh đèn bão ấm) */
export const HeartNightStage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hoi-stage-heart">
    <BrassLanternCrest dark />
    <div style={{ display: 'grid', gap: 16 }}>{children}</div>
  </div>
);

/** Không gian 3: Hồ Sơ Mật & Bản Đồ Chuyến Đi (nền bản đồ địa hình đồi thông) */
export const SecretMapStage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="hoi-stage-secret">
    <div style={{ display: 'grid', gap: 16 }}>{children}</div>
  </div>
);
