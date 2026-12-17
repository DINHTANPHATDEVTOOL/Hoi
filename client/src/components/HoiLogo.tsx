import React from 'react';

export type LogoVariant = 'color' | 'dark' | 'mono';

interface HoiLogoProps {
  height?: number;
  variant?: LogoVariant;
  compact?: boolean;
}

/**
 * Logo HỘI thiết kế riêng bằng SVG theo tinh thần “Hộp game quán cà phê”:
 * - Chữ chắc, hơi tròn, có cá tính.
 * - Dấu nặng dưới chữ Ộ cách điệu thành chấm quân cờ tròn màu vàng/cam.
 * - Hai lá bài lệch nhẹ bên cạnh tạo dấu hiệu nhận diện riêng.
 * - Không thêm cây thông, núi hay đèn dầu.
 */
export const HoiLogo: React.FC<HoiLogoProps> = ({
  height = 42,
  variant = 'color',
  compact = false,
}) => {
  const ink =
    variant === 'dark' ? '#FAF7F0' : variant === 'mono' ? '#203B32' : '#285847';
  const cardBack =
    variant === 'dark' ? '#356E59' : variant === 'mono' ? '#FAF7F0' : '#EAF2EC';
  const cardFront =
    variant === 'dark' ? '#F2CB69' : variant === 'mono' ? '#203B32' : '#B9462E';
  const tokenDot =
    variant === 'dark' ? '#F2CB69' : variant === 'mono' ? '#203B32' : '#B9462E';
  const cardDot =
    variant === 'dark' ? '#203B32' : variant === 'mono' ? '#FAF7F0' : '#F2CB69';

  const viewW = compact ? 112 : 146;
  const width = Math.round((height * viewW) / 48);

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${viewW} 48`}
      fill="none"
      role="img"
      aria-label="HỘI"
      style={{ display: 'block', flexShrink: 0 }}
    >
      {/* Chữ H chắc, bo tròn */}
      <path
        d="M5 10.5C5 8.8 6.3 7.5 8 7.5H10.5C12.2 7.5 13.5 8.8 13.5 10.5V19.5H23.5V10.5C23.5 8.8 24.8 7.5 26.5 7.5H29C30.7 7.5 32 8.8 32 10.5V35.5C32 37.2 30.7 38.5 29 38.5H26.5C24.8 38.5 23.5 37.2 23.5 35.5V26.5H13.5V35.5C13.5 37.2 12.2 38.5 10.5 38.5H8C6.3 38.5 5 37.2 5 35.5V10.5Z"
        fill={ink}
      />

      {/* Chữ O tròn đầy đặn */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M53.5 7.2C44.4 7.2 37.5 13.8 37.5 23C37.5 32.2 44.4 38.8 53.5 38.8C62.6 38.8 69.5 32.2 69.5 23C69.5 13.8 62.6 7.2 53.5 7.2ZM53.5 14.4C48.8 14.4 45.6 18 45.6 23C45.6 28 48.8 31.6 53.5 31.6C58.2 31.6 61.4 28 61.4 23C61.4 18 58.2 14.4 53.5 14.4Z"
        fill={ink}
      />
      {/* Dấu mũ ^ chữ Ô */}
      <path
        d="M47.4 6.1L52.1 2.2C52.9 1.5 54.1 1.5 54.9 2.2L59.6 6.1"
        stroke={ink}
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Dấu nặng dưới chữ Ộ cách điệu thành chấm quân cờ */}
      <circle cx="53.5" cy="43.6" r="3.4" fill={tokenDot} />

      {/* Chữ I chắc gọn */}
      <rect x="75.5" y="7.5" width="8.5" height="31" rx="3.2" fill={ink} />

      {/* Hai lá bài lệch nhẹ bên cạnh */}
      {!compact && (
        <g transform="translate(93, 6)">
          <rect
            x="2"
            y="4"
            width="20"
            height="28"
            rx="5"
            transform="rotate(-9 12 18)"
            fill={cardBack}
            stroke={ink}
            strokeWidth="2.2"
          />
          <rect
            x="17"
            y="6"
            width="20"
            height="28"
            rx="5"
            transform="rotate(9 27 20)"
            fill={cardFront}
            stroke={ink}
            strokeWidth="2.2"
          />
          <circle cx="27" cy="20" r="3.6" fill={cardDot} />
        </g>
      )}
    </svg>
  );
};
