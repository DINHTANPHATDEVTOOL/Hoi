import React from 'react';

/**
 * Minh họa chủ đề: "Đêm ở căn nhà trên đồi" kết hợp cảnh nhóm bạn quây quần chơi bài quanh bàn gỗ.
 * Phong cách in trên giấy tiết chế viền, chỉ dùng 5 màu gốc của HỘI.
 */
export const CabinHero: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 360 184"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    role="img"
    aria-label="Minh họa căn nhà trên đồi ban đêm và nhóm bạn quây quần chơi quanh bàn gỗ dưới ánh đèn"
    style={{ width: '100%', height: 'auto', display: 'block' }}
  >
    {/* Khung trời đêm xanh thông */}
    <rect x="2" y="2" width="356" height="180" rx="14" fill="#294C42" stroke="#29251F" strokeOpacity="0.6" strokeWidth="1.5" />

    {/* Trăng & sao vàng mù tạt */}
    <path
      d="M46 28c-5.5 1.5-9.2 6.6-8.6 12.5.6 5.9 5.7 10.3 11.6 9.8 3-.2 5.7-1.6 7.5-3.8-5.2 1-10.3-2.2-11.6-7.4-1.2-4.3.5-8.7 3.9-11.2-.9 0-1.9 0-2.8.1Z"
      fill="#D6AD54"
    />
    <circle cx="96" cy="24" r="1.6" fill="#F3EBDD" />
    <circle cx="148" cy="20" r="1.3" fill="#D6AD54" />
    <circle cx="238" cy="26" r="1.5" fill="#F3EBDD" />
    <circle cx="308" cy="24" r="1.8" fill="#D6AD54" />
    <path d="M278 36l1.4 3.4 3.4 1.4-3.4 1.4-1.4 3.4-1.4-3.4-3.4-1.4 3.4-1.4 1.4-3.4Z" fill="#D6AD54" />

    {/* Dãy đồi xa */}
    <path d="M3 116C64 86 132 82 198 98C260 114 310 88 357 104V181H3V116Z" fill="#1E3931" />

    {/* Rừng thông phía sau */}
    <path d="M22 118L36 82L50 118H22Z" fill="#294C42" stroke="#29251F" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M54 114L65 88L76 114H54Z" fill="#294C42" stroke="#29251F" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M294 118L310 76L326 118H294Z" fill="#294C42" stroke="#29251F" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M322 116L334 90L346 116H322Z" fill="#294C42" stroke="#29251F" strokeWidth="1.2" strokeLinejoin="round" />

    {/* Căn nhà gỗ ấm đèn nằm bên trái trên đồi */}
    <path d="M138 50C138 45 144 43 144 38C144 34 140 32 142 28" stroke="#F3EBDD" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="2.5 3.5" />
    <rect x="133" y="53" width="10" height="18" rx="1.2" fill="#C76B47" stroke="#29251F" strokeWidth="1.3" />
    <rect x="78" y="78" width="76" height="38" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.4" />
    <path d="M69 81L116 49L163 81H69Z" fill="#C76B47" stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
    {/* Cửa sổ sáng đèn */}
    <rect x="89" y="87" width="18" height="16" rx="1.5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" />
    <line x1="98" y1="87" x2="98" y2="103" stroke="#29251F" strokeWidth="1" />
    <path d="M119 116V94a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v22h-14Z" fill="#294C42" stroke="#29251F" strokeWidth="1.2" />

    {/* Dây đèn ấm nối từ mái nhà ra góc bàn chơi ngoài hiên */}
    <path d="M154 78C196 92 246 90 298 76" stroke="#29251F" strokeWidth="1.2" />
    <circle cx="182" cy="85" r="3" fill="#D6AD54" />
    <circle cx="218" cy="88" r="3.2" fill="#D6AD54" />
    <circle cx="256" cy="85" r="3" fill="#D6AD54" />

    {/* Đồi tiền cảnh — sân gỗ hiên nhà */}
    <path d="M3 122C86 108 178 106 266 116C306 120 334 118 357 115V181H3V122Z" fill="#E8DEC9" stroke="#29251F" strokeOpacity="0.55" strokeWidth="1.3" />

    {/* Quầng sáng đèn lồng trên bàn chơi */}
    <ellipse cx="222" cy="144" rx="76" ry="26" fill="#D6AD54" fillOpacity="0.22" />

    {/* 3 người bạn ngồi quây quần quanh bàn chơi bài */}
    {/* Bạn bên trái */}
    <circle cx="152" cy="126" r="8.5" fill="#C76B47" stroke="#29251F" strokeWidth="1.4" />
    <path d="M138 152c1-11 7-16 14-16s13 5 14 16H138Z" fill="#294C42" stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />

    {/* Bạn ngồi phía sau bàn */}
    <circle cx="222" cy="116" r="8.5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.4" />
    <path d="M208 138c1.5-9 7-13 14-13s12.5 4 14 13h-28Z" fill="#C76B47" stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />

    {/* Bạn bên phải */}
    <circle cx="292" cy="126" r="8.5" fill="#294C42" stroke="#29251F" strokeWidth="1.4" />
    <path d="M278 152c1-11 7-16 14-16s13 5 14 16h-28Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />

    {/* Mặt bàn gỗ tròn/oval ở giữa */}
    <ellipse cx="222" cy="146" rx="58" ry="18" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.5" />
    {/* Chân bàn */}
    <path d="M190 160l-6 14M254 160l6 14M222 164v12" stroke="#29251F" strokeWidth="1.6" strokeLinecap="round" />

    {/* Các lá bài, đèn dầu nhỏ & tách trà trên bàn */}
    {/* Bộ bài chính giữa */}
    <rect x="201" y="139" width="16" height="11" rx="2" transform="rotate(-10 201 139)" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
    <rect x="215" y="142" width="16" height="11" rx="2" transform="rotate(8 215 142)" fill="#294C42" stroke="#29251F" strokeWidth="1.2" />
    <rect x="234" y="138" width="14" height="10" rx="2" transform="rotate(-6 234 138)" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" />

    {/* Tách trà ấm bên góc bàn */}
    <rect x="176" y="140" width="9" height="8" rx="2" fill="#294C42" stroke="#29251F" strokeWidth="1.1" />
    <rect x="255" y="141" width="9" height="8" rx="2" fill="#C76B47" stroke="#29251F" strokeWidth="1.1" />

    {/* Hộp trò chơi HỘI đặt ở góc hiên trái */}
    <g transform="translate(52 138) rotate(-5)">
      <rect width="38" height="24" rx="4" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.4" />
      <rect x="4" y="4" width="30" height="16" rx="2" fill="#C76B47" fillOpacity="0.22" />
      <line x1="9" y1="12" x2="29" y2="12" stroke="#29251F" strokeWidth="1.6" strokeLinecap="round" />
    </g>
  </svg>
);
