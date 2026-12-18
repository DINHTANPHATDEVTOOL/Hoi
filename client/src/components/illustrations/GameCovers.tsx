import React from 'react';
import type { GameId } from '../../data/games';

/**
 * 12 bìa trò chơi vẽ tay phong cách poster gouache/in giấy của HỘI.
 * Mỗi trò có 1 bức tranh minh họa riêng trong /art/covers/<gameId>.jpg.
 */
const COVER_SRC: Partial<Record<GameId, string>> = {
  'truth-or-dare': '/art/covers/truth-or-dare.jpg',
  'most-likely': '/art/covers/most-likely.jpg',
  'how-well': '/art/covers/how-well.jpg',
  'two-truths': '/art/covers/two-truths.jpg',
  'anonymous-box': '/art/covers/anonymous-box.jpg',
  'untold-stories': '/art/covers/untold-stories.jpg',
  'team-cipher': '/art/covers/team-cipher.jpg',
  'odd-one-out': '/art/covers/odd-one-out.jpg',
  'pick-dont-dodge': '/art/covers/pick-dont-dodge.jpg',
  'trip-missions': '/art/covers/trip-missions.jpg',
  'tien-len': '/art/covers/tien-len.jpg',
  'xi-dach': '/art/covers/xi-dach.jpg',
  'dem-o-hoi': '/art/covers/dem-o-hoi.jpg',
};

const DoiSacCoverSvg: React.FC = () => (
  <svg viewBox="0 0 280 200" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="280" height="200" fill="#F4EFE2" />
    <circle cx="140" cy="108" r="76" fill="#EAF2EC" />
    {/* 4 lá bài xòe 4 sắc HỘI + 4 ký hiệu hình học riêng, không có chữ */}
    <g transform="translate(52, 46) rotate(-18 32 54)">
      <rect width="62" height="92" rx="12" fill="#3B76A8" stroke="#203B32" strokeWidth="3" />
      <polygon points="31,32 45,58 17,58" fill="#FAF7F0" />
    </g>
    <g transform="translate(88, 36) rotate(-6 32 54)">
      <rect width="62" height="92" rx="12" fill="#285847" stroke="#203B32" strokeWidth="3" />
      <polygon points="31,29 45,46 31,63 17,46" fill="#FAF7F0" />
    </g>
    <g transform="translate(128, 36) rotate(7 32 54)">
      <rect width="62" height="92" rx="12" fill="#C89B2D" stroke="#203B32" strokeWidth="3" />
      <polygon points="31,28 35,40 48,40 38,48 42,60 31,52 20,60 24,48 14,40 27,40" fill="#FAF7F0" />
    </g>
    <g transform="translate(164, 48) rotate(19 32 54)">
      <rect width="62" height="92" rx="12" fill="#B9462E" stroke="#203B32" strokeWidth="3" />
      <circle cx="31" cy="46" r="14" fill="#FAF7F0" />
    </g>
  </svg>
);

const TinHayXaoCoverSvg: React.FC = () => (
  <svg viewBox="0 0 280 200" width="100%" height="100%" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <rect width="280" height="200" fill="#FBECE8" />
    <circle cx="140" cy="108" r="76" fill="#FDF5DE" />
    {/* Chồng bài úp ở giữa + 1 lá lật hé dấu ? */}
    <rect x="76" y="64" width="66" height="94" rx="12" transform="rotate(-12 109 111)" fill="#203B32" stroke="#203B32" strokeWidth="3" />
    <rect x="108" y="54" width="66" height="94" rx="12" transform="rotate(6 141 101)" fill="#FFFFFF" stroke="#203B32" strokeWidth="3" />
    <circle cx="141" cy="96" r="18" fill="#B9462E" />
    <path d="M135 91C135 87.5 137.8 85 141.2 85C144.8 85 147 87.3 147 90.2C147 92.8 145.1 94.2 142.9 95.6C141.3 96.6 140.8 97.6 140.8 99.5" stroke="#FAF7F0" strokeWidth="3.2" strokeLinecap="round" fill="none" />
    <circle cx="141" cy="105" r="2.2" fill="#FAF7F0" />
    {/* Hai điểm nhấn nhỏ */}
    <circle cx="204" cy="64" r="12" fill="#285847" />
    <path d="M199 64L202.5 67.5L210 60" stroke="#FAF7F0" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </svg>
);

const AiLaThuPhamCoverSvg: React.FC = () => (
  <svg viewBox="0 0 280 200" width="100%" height="100%" aria-hidden="true">
    <rect width="280" height="200" fill="#285847" />
    <circle cx="140" cy="100" r="78" fill="#FAF7F0" opacity="0.12" />
    {/* Đĩa bánh bị mất miếng cuối */}
    <ellipse cx="128" cy="130" rx="58" ry="22" fill="#FAF7F0" stroke="#203B32" strokeWidth="2.4" />
    <path d="M98 118 L128 96 L158 118 L128 132 Z" fill="#F2CB69" stroke="#203B32" strokeWidth="2.2" />
    <path d="M128 96 L158 118 L158 128 L128 142 Z" fill="#B9462E" stroke="#203B32" strokeWidth="2.2" />
    {/* Kính lúp thám tử quán cà phê */}
    <circle cx="164" cy="84" r="34" fill="#FAF7F0" fillOpacity="0.92" stroke="#203B32" strokeWidth="3.5" />
    <circle cx="164" cy="84" r="24" fill="#EAF2EC" stroke="#285847" strokeWidth="2" />
    <path d="M189 109 L216 136" stroke="#F2CB69" strokeWidth="10" strokeLinecap="round" />
    <path d="M189 109 L216 136" stroke="#203B32" strokeWidth="3" strokeLinecap="round" />
    {/* Dấu chấm hỏi gọn trong kính lúp */}
    <path d="M158 78C158 74 160.8 72 164.2 72C167.8 72 170 74.3 170 77.2C170 79.8 168 81.2 165.8 82.6C164.2 83.6 163.8 84.8 163.8 86.5" stroke="#B9462E" strokeWidth="3.4" strokeLinecap="round" fill="none" />
    <circle cx="164" cy="93" r="2.4" fill="#B9462E" />
  </svg>
);

const MatThuCoverSvg: React.FC = () => (
  <svg viewBox="0 0 280 200" width="100%" height="100%" aria-hidden="true">
    <rect width="280" height="200" fill="#594A82" />
    <circle cx="140" cy="100" r="80" fill="#FAF7F0" opacity="0.12" />
    {/* Phong thư mật kèm dấu sáp đỏ cam */}
    <rect x="64" y="58" width="152" height="96" rx="14" fill="#FAF7F0" stroke="#203B32" strokeWidth="2.8" />
    <path d="M68 64 L140 112 L212 64" fill="none" stroke="#203B32" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M68 148 L116 108 M212 148 L164 108" stroke="#DEDCD3" strokeWidth="2.2" strokeLinecap="round" />
    {/* Dấu sáp niêm phong */}
    <circle cx="140" cy="112" r="20" fill="#B9462E" stroke="#203B32" strokeWidth="2.4" />
    <circle cx="140" cy="112" r="12" fill="none" stroke="#F2CB69" strokeWidth="2" />
    <path d="M140 105 L142.5 110 L148 110.5 L144 114 L145 119 L140 116.5 L135 119 L136 114 L132 110.5 L137.5 110 Z" fill="#F2CB69" />
  </svg>
);

export const GameCoverArt: React.FC<{
  gameId: GameId;
  className?: string;
}> = ({ gameId, className }) => {
  const src = COVER_SRC[gameId];
  return (
    <div
      className={className}
      style={{
        width: '100%',
        aspectRatio: '7 / 5',
        overflow: 'hidden',
        backgroundColor: '#285847',
        position: 'relative',
      }}
    >
      {src ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            display: 'block',
          }}
        />
      ) : gameId === 'tin-hay-xao' ? (
        <TinHayXaoCoverSvg />
      ) : gameId === 'ai-la-thu-pham' ? (
        <AiLaThuPhamCoverSvg />
      ) : gameId === 'mat-thu-quan-nho' ? (
        <MatThuCoverSvg />
      ) : (
        <DoiSacCoverSvg />
      )}
    </div>
  );
};
