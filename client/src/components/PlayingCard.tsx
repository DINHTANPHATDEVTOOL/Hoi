import React from 'react';

export type CardSuit = 'S' | 'C' | 'D' | 'H';
export type CardRank = '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A' | '2';

export interface PlayingCardData {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

const SuitSvg: React.FC<{ suit: CardSuit; size?: number; color: string }> = ({
  suit,
  size = 14,
  color,
}) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill={color} aria-hidden="true">
    {suit === 'H' && (
      <path d="M10 17.2C10 17.2 2.5 12.2 2.5 6.8A4 4 0 0 1 10 4.5a4 4 0 0 1 7.5 2.3c0 5.4-7.5 10.4-7.5 10.4Z" />
    )}
    {suit === 'D' && <path d="M10 2 16.5 10 10 18 3.5 10 10 2Z" />}
    {suit === 'S' && (
      <path d="M10 2.2C10 2.2 2.8 7.6 2.8 11.6a3.8 3.8 0 0 0 6.2 2.9c-.2 1.2-.8 2.2-1.8 3h5.6c-1-.8-1.6-1.8-1.8-3a3.8 3.8 0 0 0 6.2-2.9C17.2 7.6 10 2.2 10 2.2Z" />
    )}
    {suit === 'C' && (
      <path d="M10 2.5a3.3 3.3 0 0 0-2.6 5.3 3.4 3.4 0 1 0 1.4 6.4c-.2 1.2-.7 2.2-1.6 3h5.6c-.9-.8-1.4-1.8-1.6-3a3.4 3.4 0 1 0 1.4-6.4A3.3 3.3 0 0 0 10 2.5Z" />
    )}
  </svg>
);

/**
 * Minh họa in giấy thủ công cho các lá hình đặc biệt: J, Q, K, A và 2 (Heo)
 * Đồng bộ tuyệt đối 5 màu gốc của HỘI (#FAF5EC, #29251F, #294C42, #B84A2E/#C76B47, #D6AD54).
 */
const CardCenterArtwork: React.FC<{
  rank: CardRank;
  suit: CardSuit;
  color: string;
  compact: boolean;
}> = ({ rank, suit, color, compact }) => {
  const accent = suit === 'H' || suit === 'D' ? '#C76B47' : '#294C42';
  const w = compact ? 28 : 36;
  const h = compact ? 38 : 48;

  // Lá K — Già: Vị vua đội vương miện vàng mù tạt & râu khắc nét mực
  if (rank === 'K') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Vương miện vàng mù tạt */}
        <path d="M10 15L13 8l7 4 7-4 3 7H10Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
        {/* Khuôn mặt & râu */}
        <circle cx="20" cy="22" r="6.5" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.4" />
        <path d="M14.5 24c1.2 4.5 4 6.5 5.5 6.5s4.3-2 5.5-6.5" fill={accent} stroke="#29251F" strokeWidth="1.3" />
        <circle cx="17.8" cy="21" r="1" fill="#29251F" />
        <circle cx="22.2" cy="21" r="1" fill="#29251F" />
        {/* Áo choàng hoàng gia */}
        <path d="M8 46c1-9 5.5-13 12-13s11 4 12 13H8Z" fill={accent} stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M20 33v13" stroke="#D6AD54" strokeWidth="2.2" />
        <circle cx="20" cy="39" r="2.2" fill="#D6AD54" />
      </svg>
    );
  }

  // Lá Q — Đầm: Nữ hoàng đồi thông đội vương miện hoa & cầm bông hoa vàng
  if (rank === 'Q') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Mái tóc & vương miện ngôi sao */}
        <path d="M11 25c0-8 4-13 9-13s9 5 9 13" fill="#29251F" />
        <path d="M13 13l3-4 4 3 4-3 3 4H13Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.3" strokeLinejoin="round" />
        <circle cx="20" cy="22" r="6" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.4" />
        <circle cx="18" cy="21.5" r="0.9" fill="#29251F" />
        <circle cx="22" cy="21.5" r="0.9" fill="#29251F" />
        <path d="M18.5 24.5c1 .8 2 .8 3 0" stroke="#B84A2E" strokeWidth="1.2" strokeLinecap="round" />
        {/* Váy áo & hoa cầm tay */}
        <path d="M9 46c1.5-9 5-13 11-13s9.5 4 11 13H9Z" fill={accent} stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="29" cy="37" r="3.5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" />
        <circle cx="29" cy="37" r="1.2" fill="#FAF5EC" />
      </svg>
    );
  }

  // Lá J — Bồi: Người lữ hành đội mũ lông vũ & khăn quàng cổ
  if (rank === 'J') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Mũ lữ hành có lông vũ vàng */}
        <path d="M26 11c4-4 7-4 8-1-2 2-4 3-7 4" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" />
        <path d="M11 16c2-5 16-5 18 0H11Z" fill={accent} stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
        <circle cx="20" cy="22.5" r="5.8" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.4" />
        <circle cx="18" cy="22" r="0.9" fill="#29251F" />
        <circle cx="22" cy="22" r="0.9" fill="#29251F" />
        {/* Khăn choàng & áo khoác */}
        <path d="M13 29h14l2 4H11l2-4Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" strokeLinejoin="round" />
        <path d="M9 46c1.5-8 5-12 11-12s9.5 4 11 12H9Z" fill={accent} stroke="#29251F" strokeWidth="1.4" strokeLinejoin="round" />
      </svg>
    );
  }

  // Lá A — Át: Huy hiệu khắc hoa văn lớn giữa khung
  if (rank === 'A') {
    return (
      <div
        style={{
          width: w,
          height: h,
          borderRadius: 6,
          border: '1px dashed rgba(214, 173, 84, 0.85)',
          backgroundColor: '#F3EBDD',
          display: 'grid',
          placeItems: 'center',
          position: 'relative',
        }}
      >
        <SuitSvg suit={suit} size={compact ? 22 : 28} color={color} />
      </div>
    );
  }

  // Lá 2 — Heo: Dấu mộc Heo tinh nghịch in giấy (dễ nhận diện ngay trong Tiến Lên!)
  if (rank === '2') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <circle cx="20" cy="26" r="16" fill="#F5E9CC" stroke={color} strokeOpacity="0.45" strokeWidth="1.3" />
        {/* Tai heo */}
        <path d="M11 19l-2-5 6 2M29 19l2-5-6 2" fill="#C76B47" stroke="#29251F" strokeWidth="1.3" strokeLinejoin="round" />
        {/* Khuôn mặt chú heo in giấy */}
        <circle cx="20" cy="26" r="9.5" fill="#F4E0D5" stroke="#29251F" strokeWidth="1.4" />
        <circle cx="16.5" cy="23.5" r="1.1" fill="#29251F" />
        <circle cx="23.5" cy="23.5" r="1.1" fill="#29251F" />
        <ellipse cx="20" cy="28" rx="4.5" ry="3" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
        <circle cx="18.6" cy="28" r="0.8" fill="#FAF5EC" />
        <circle cx="21.4" cy="28" r="0.8" fill="#FAF5EC" />
      </svg>
    );
  }

  // Các lá số 3–10: Bố cục pip truyền thống đủ số lượng chính xác
  const pipPositions: Record<string, Array<[number, number]>> = {
    '3': [[18, 8], [18, 24], [18, 40]],
    '4': [[10, 10], [26, 10], [10, 38], [26, 38]],
    '5': [[10, 10], [26, 10], [18, 24], [10, 38], [26, 38]],
    '6': [[10, 9], [26, 9], [10, 24], [26, 24], [10, 39], [26, 39]],
    '7': [[10, 8], [26, 8], [18, 16], [10, 25], [26, 25], [10, 40], [26, 40]],
    '8': [[10, 8], [26, 8], [18, 16], [10, 24], [26, 24], [18, 32], [10, 40], [26, 40]],
    '9': [[10, 7], [26, 7], [10, 18], [26, 18], [18, 24], [10, 30], [26, 30], [10, 41], [26, 41]],
    '10': [[10, 7], [26, 7], [18, 13], [10, 19], [26, 19], [10, 29], [26, 29], [18, 35], [10, 41], [26, 41]],
  };
  const coords = pipPositions[rank] || [[18, 24]];
  const pipSize = coords.length >= 9 ? 7.2 : coords.length >= 7 ? 8 : 9.5;

  return (
    <svg width={w} height={h} viewBox="0 0 36 48" aria-hidden="true">
      {coords.map(([cx, cy], idx) => (
        <g key={idx} transform={`translate(${cx - pipSize / 2}, ${cy - pipSize / 2})`}>
          <SuitSvg suit={suit} size={pipSize} color={color} />
        </g>
      ))}
    </svg>
  );
};

const SUIT_LABEL: Record<CardSuit, string> = {
  S: 'Bích',
  C: 'Chuồn',
  D: 'Rô',
  H: 'Cơ',
};

interface PlayingCardProps {
  card?: PlayingCardData;
  faceDown?: boolean;
  selected?: boolean;
  compact?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}

/**
 * Bộ lá bài Tây thiết kế riêng cho HỘI:
 * - Giấy ngà #FAF5EC, Cơ/Rô cam đất đậm #B84A2E, Bích/Chuồn mực nâu đen #29251F
 * - Minh họa riêng phong cách in giấy cho J, Q, K, A và 2 (Heo)
 * - Chỉ số góc đối xứng 2 đầu trên-trái và dưới-phải
 * - Lưng bài xanh thông #294C42 khắc biểu tượng đèn dầu vàng mù tạt #D6AD54
 */
export const PlayingCardView: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  selected = false,
  compact = false,
  onClick,
  disabled = false,
}) => {
  const width = compact ? 54 : 66;
  const height = compact ? 78 : 96;

  if (faceDown || !card) {
    return (
      <div
        aria-label="Lá bài úp"
        style={{
          width,
          height,
          borderRadius: 10,
          backgroundColor: '#294C42',
          border: '1.5px solid #29251F',
          padding: 4,
          boxShadow: '0 2px 5px rgba(41, 37, 31, 0.18)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 6,
            border: '1px solid rgba(214, 173, 84, 0.78)',
            display: 'grid',
            placeItems: 'center',
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(214,173,84,0.12) 0 4px, transparent 4px 8px)',
          }}
        >
          {/* Biểu tượng đèn dầu HỘI khắc vàng mù tạt ở tâm lưng bài */}
          <svg width={compact ? 18 : 22} height={compact ? 24 : 28} viewBox="0 0 24 32" fill="none" aria-hidden="true">
            <rect x="6" y="8" width="12" height="15" rx="5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.4" />
            <path d="M12 12c2 2.2 2.2 4.2 0 6-2.2-1.8-2-3.8 0-6Z" fill="#FAF5EC" />
            <rect x="4" y="23" width="16" height="4" rx="1.5" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
            <path d="M8 6h8M12 3v3" stroke="#D6AD54" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    );
  }

  const isRed = card.suit === 'H' || card.suit === 'D';
  const color = isRed ? '#B84A2E' : '#29251F';
  const InteractiveTag = onClick ? 'button' : 'div';

  return (
    <InteractiveTag
      type={onClick ? 'button' : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      aria-label={`${card.rank} ${SUIT_LABEL[card.suit]}`}
      aria-pressed={onClick ? selected : undefined}
      style={{
        width,
        height,
        borderRadius: 10,
        backgroundColor: selected ? '#FFFDF8' : '#FAF5EC',
        border: selected ? '2px solid #294C42' : '1.5px solid rgba(41, 37, 31, 0.72)',
        boxShadow: selected
          ? '0 7px 14px rgba(41, 76, 66, 0.26), 0 0 0 2px rgba(41, 76, 66, 0.22)'
          : '0 2px 5px rgba(41, 37, 31, 0.14)',
        transform: selected ? 'translateY(-11px)' : 'none',
        transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.14s ease',
        padding: compact ? '3px 4px' : '4px 5px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        flexShrink: 0,
        userSelect: 'none',
        textAlign: 'left',
      }}
    >
      {/* Chỉ số góc trên-trái */}
      <div
        style={{
          position: 'absolute',
          top: compact ? 3 : 4,
          left: compact ? 4 : 5,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          zIndex: 2,
        }}
      >
        <span
          className="font-display"
          style={{
            fontSize: compact ? 11.5 : 13,
            fontWeight: 700,
            color,
            letterSpacing: '-0.05em',
          }}
        >
          {card.rank}
        </span>
        <SuitSvg suit={card.suit} size={compact ? 8 : 9} color={color} />
      </div>

      {/* Minh họa trung tâm */}
      <div
        style={{
          flex: 1,
          display: 'grid',
          placeItems: 'center',
          pointerEvents: 'none',
        }}
      >
        <CardCenterArtwork rank={card.rank} suit={card.suit} color={color} compact={compact} />
      </div>

      {/* Chỉ số góc dưới-phải xoay ngược 180 độ */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: compact ? 3 : 4,
          right: compact ? 4 : 5,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 1,
          transform: 'rotate(180deg)',
          zIndex: 2,
        }}
      >
        <span
          className="font-display"
          style={{
            fontSize: compact ? 11.5 : 13,
            fontWeight: 700,
            color,
            letterSpacing: '-0.05em',
          }}
        >
          {card.rank}
        </span>
        <SuitSvg suit={card.suit} size={compact ? 8 : 9} color={color} />
      </div>
    </InteractiveTag>
  );
};
