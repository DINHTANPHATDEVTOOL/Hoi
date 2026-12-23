import React from 'react';
import { HoiCardBack } from './HoiCard3D';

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
const COURT_ART_SRC: Partial<Record<CardRank, string>> = {
  K: '/art/cards/poker/court-k.jpg',
  Q: '/art/cards/poker/court-q.jpg',
  J: '/art/cards/poker/court-j.jpg',
  '2': '/art/cards/poker/court-2.jpg',
};

const CardCenterArtwork: React.FC<{
  rank: CardRank;
  suit: CardSuit;
  color: string;
  compact: boolean;
}> = ({ rank, suit, color, compact }) => {
  const artSrc = COURT_ART_SRC[rank];
  if (artSrc) {
    const imgW = compact ? 38 : 48;
    const imgH = compact ? 46 : 58;
    return (
      <div
        style={{
          width: imgW,
          height: imgH,
          borderRadius: 6,
          overflow: 'hidden',
          backgroundColor: '#FAF7F0',
        }}
      >
        <img
          src={artSrc}
          alt=""
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            mixBlendMode: 'multiply',
            display: 'block',
          }}
        />
      </div>
    );
  }
  const accent = suit === 'H' || suit === 'D' ? '#C76B47' : '#294C42';
  const w = compact ? 28 : 36;
  const h = compact ? 38 : 48;

  // Lá K — Già: Vua đội vương miện cầm XIÊN BẨN (cá viên chiên & hồ lô nướng) thay vì cầm kiếm!
  if (rank === 'K') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Vương miện vàng mù tạt */}
        <path d="M8 15L10.5 8.5l5.5 3.5 5.5-3.5L24 15H8Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.3" strokeLinejoin="round" />
        {/* Khuôn mặt & râu cười khoái chí */}
        <circle cx="16" cy="22" r="5.8" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.35" />
        <path d="M11 23.8c1.1 4.2 3.4 6 5 6s3.9-1.8 5-6" fill={accent} stroke="#29251F" strokeWidth="1.2" />
        <circle cx="14.2" cy="21" r="0.95" fill="#29251F" />
        <circle cx="17.8" cy="21" r="0.95" fill="#29251F" />
        {/* Áo choàng hoàng gia */}
        <path d="M6 46c1-8.5 4.5-12.5 10-12.5s9 4 10 12.5H6Z" fill={accent} stroke="#29251F" strokeWidth="1.35" strokeLinejoin="round" />
        <path d="M16 33.5v12.5" stroke="#D6AD54" strokeWidth="2" />
        {/* Que XIÊN BẨN 3 viên (cá viên + hồ lô + đậu bắp) & làn khói thơm */}
        <path d="M31.5 10c1-1.3-.6-2.2.4-3.4" stroke="#C76B47" strokeWidth="1.1" strokeLinecap="round" />
        <line x1="28.5" y1="43" x2="32.5" y2="12.5" stroke="#29251F" strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="31.7" cy="17.5" r="3.1" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
        <circle cx="30.8" cy="24.5" r="3.2" fill="#D6AD54" stroke="#29251F" strokeWidth="1.2" />
        <circle cx="29.9" cy="31.5" r="2.9" fill="#294C42" stroke="#29251F" strokeWidth="1.2" />
        {/* Bàn tay cầm xiên */}
        <circle cx="28.7" cy="38.5" r="2.3" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.2" />
      </svg>
    );
  }

  // Lá Q — Đầm: Hoàng hậu cầm LY TRÀ SỮA TRÂN CHÂU full topping!
  if (rank === 'Q') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Mái tóc & vương miện */}
        <path d="M8.5 25c0-7.5 3.4-12 7.5-12s7.5 4.5 7.5 12" fill="#29251F" />
        <path d="M10 13.5l2.6-3.8 3.4 2.7 3.4-2.7 2.6 3.8H10Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.25" strokeLinejoin="round" />
        <circle cx="16" cy="22" r="5.5" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.35" />
        <circle cx="14.2" cy="21.5" r="0.9" fill="#29251F" />
        <circle cx="17.8" cy="21.5" r="0.9" fill="#29251F" />
        <path d="M14.7 24.4c.9.7 1.7.7 2.6 0" stroke="#B84A2E" strokeWidth="1.15" strokeLinecap="round" />
        {/* Váy áo */}
        <path d="M6.5 46c1.2-8.5 4.2-12.5 9.5-12.5s8.3 4 9.5 12.5h-19Z" fill={accent} stroke="#29251F" strokeWidth="1.35" strokeLinejoin="round" />
        {/* Ly TRÀ SỮA TRÂN CHÂU ống hút to */}
        <line x1="31.5" y1="27" x2="34.2" y2="19.5" stroke="#294C42" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M26.5 28.5h9l-1.3 13.5h-6.4l-1.3-13.5Z" fill="#E6C98B" stroke="#29251F" strokeWidth="1.25" strokeLinejoin="round" />
        <path d="M25.7 28.5h10.6" stroke="#29251F" strokeWidth="1.5" strokeLinecap="round" />
        {/* Hạt trân châu đáy ly */}
        <circle cx="29.3" cy="39.5" r="1.15" fill="#29251F" />
        <circle cx="31.5" cy="38.2" r="1.15" fill="#29251F" />
        <circle cx="32.8" cy="40" r="1.15" fill="#29251F" />
        <circle cx="26.5" cy="37" r="2" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.15" />
      </svg>
    );
  }

  // Lá J — Bồi: Lữ khách đội mũ lông vũ cầm Ổ BÁNH MÌ kẹp giòn rụm!
  if (rank === 'J') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <rect x="2" y="2" width="36" height="48" rx="4" fill="#F3EBDD" stroke={color} strokeOpacity="0.35" strokeWidth="1.2" />
        {/* Mũ lữ hành có lông vũ vàng */}
        <path d="M21 11.5c3.5-3.5 6-3.5 7-1-1.8 1.8-3.5 2.7-6 3.5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.15" />
        <path d="M8.5 16c1.8-4.5 13.2-4.5 15 0H8.5Z" fill={accent} stroke="#29251F" strokeWidth="1.35" strokeLinejoin="round" />
        <circle cx="16" cy="22.5" r="5.3" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.35" />
        <circle cx="14.2" cy="22" r="0.9" fill="#29251F" />
        {/* Mắt nháy tinh nghịch */}
        <path d="M16.8 22h2.2" stroke="#29251F" strokeWidth="1.2" strokeLinecap="round" />
        {/* Khăn choàng & áo khoác */}
        <path d="M10 29h12l1.6 3.5H8.4L10 29Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.15" strokeLinejoin="round" />
        <path d="M6.5 46c1.2-7.8 4.2-11.5 9.5-11.5s8.3 3.7 9.5 11.5h-19Z" fill={accent} stroke="#29251F" strokeWidth="1.35" strokeLinejoin="round" />
        {/* Ổ BÁNH MÌ kẹp rau & pate cầm xéo */}
        <g transform="rotate(-24 31 32)">
          <ellipse cx="31" cy="32" rx="4.2" ry="9.2" fill="#D6AD54" stroke="#29251F" strokeWidth="1.25" />
          {/* Nhân rau xanh & thịt cam đất ló nhẹ bên hông */}
          <path d="M27.3 26.5c-1 2.2-1 8.8 0 11" stroke="#294C42" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M28.2 28.5v7" stroke="#C76B47" strokeWidth="1.3" strokeLinecap="round" />
          {/* Vết khứa vỏ bánh mì */}
          <path d="M29.6 26.5l3 2M29.6 31l3 2M29.6 35.5l3 2" stroke="#9B6E24" strokeWidth="1.1" strokeLinecap="round" />
        </g>
        <circle cx="27.2" cy="36.8" r="2.1" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.15" />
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

  // Lá 2 — Heo: Chú Heo đeo kính râm cực ngầu đội vương miện mini (dễ nhận diện ngay trong Tiến Lên!)
  if (rank === '2') {
    return (
      <svg width={w} height={h} viewBox="0 0 40 52" fill="none" aria-hidden="true">
        <circle cx="20" cy="27" r="15.5" fill="#F5E9CC" stroke={color} strokeOpacity="0.45" strokeWidth="1.3" />
        {/* Vương miện mini trên đầu Heo */}
        <path d="M15.5 16.5L17 12.5l3 2.2 3-2.2 1.5 4h-9Z" fill="#D6AD54" stroke="#29251F" strokeWidth="1.15" strokeLinejoin="round" />
        {/* Tai heo */}
        <path d="M11 20.5l-2-5 6 2M29 20.5l2-5-6 2" fill="#C76B47" stroke="#29251F" strokeWidth="1.3" strokeLinejoin="round" />
        {/* Khuôn mặt chú heo */}
        <circle cx="20" cy="27.5" r="9.3" fill="#F4E0D5" stroke="#29251F" strokeWidth="1.4" />
        {/* Kính râm cực ngầu */}
        <rect x="12.5" y="22.8" width="6.2" height="3.8" rx="1.2" fill="#29251F" />
        <rect x="21.3" y="22.8" width="6.2" height="3.8" rx="1.2" fill="#29251F" />
        <line x1="18.7" y1="24.3" x2="21.3" y2="24.3" stroke="#29251F" strokeWidth="1.4" />
        <line x1="13.8" y1="23.9" x2="15.6" y2="23.9" stroke="#D6AD54" strokeWidth="0.9" strokeLinecap="round" />
        <line x1="22.6" y1="23.9" x2="24.4" y2="23.9" stroke="#D6AD54" strokeWidth="0.9" strokeLinecap="round" />
        {/* Mũi heo */}
        <ellipse cx="20" cy="30.2" rx="4.4" ry="2.8" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
        <circle cx="18.6" cy="30.2" r="0.8" fill="#FAF5EC" />
        <circle cx="21.4" cy="30.2" r="0.8" fill="#FAF5EC" />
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
  playAnim?: 'land' | 'reveal';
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
  playAnim,
}) => {
  const width = compact ? 62 : 76;
  const height = compact ? 90 : 112;

  if (faceDown || !card) {
    return (
      <HoiCardBack
        width={width}
        height={height}
        radius={10}
        compact={compact}
        className={playAnim === 'land' ? 'hoi-card-flip-to-back' : undefined}
      />
    );
  }

  const isRed = card.suit === 'H' || card.suit === 'D';
  const color = isRed ? '#B9462E' : '#203B32';
  const frameAccent = isRed ? '#B9462E' : '#285847';
  const InteractiveTag = onClick ? 'button' : 'div';
  const animClass =
    playAnim === 'land'
      ? 'hoi-card-play-land'
      : playAnim === 'reveal'
      ? 'hoi-card-reveal-flip'
      : '';
  const combinedClass = [
    onClick ? `hoi-playing-card ${selected ? 'is-selected' : ''}` : '',
    animClass,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <InteractiveTag
      type={onClick ? 'button' : undefined}
      disabled={onClick ? disabled : undefined}
      onClick={onClick}
      className={combinedClass || undefined}
      aria-label={`${card.rank} ${SUIT_LABEL[card.suit]}`}
      aria-pressed={onClick ? selected : undefined}
      style={{
        width,
        height,
        borderRadius: 11,
        backgroundColor: selected ? '#FFFDF8' : '#FAF7F0',
        border: selected ? '2px solid #B9462E' : '2px solid #203B32',
        boxShadow: selected
          ? '0 8px 18px rgba(32, 59, 50, 0.24), 0 0 0 2px #F2CB69'
          : '0 3px 7px rgba(32, 59, 50, 0.16)',
        padding: compact ? 3 : 4,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        flexShrink: 0,
        userSelect: 'none',
        textAlign: 'left',
      }}
    >
      {/* Viền khung màu mảnh bên trong đồng bộ phong cách bài vẽ tay HỘI */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: compact ? 2.5 : 3.5,
          borderRadius: 7,
          border: `1.5px solid ${frameAccent}`,
          opacity: 0.72,
          pointerEvents: 'none',
        }}
      />
      {/* Chỉ số góc trên-trái */}
      <div
        style={{
          position: 'absolute',
          top: compact ? 5 : 6,
          left: compact ? 5 : 6,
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
            fontSize: compact ? 13.5 : 15.5,
            fontWeight: 800,
            color,
            letterSpacing: '-0.05em',
          }}
        >
          {card.rank}
        </span>
        <SuitSvg suit={card.suit} size={compact ? 9.5 : 11} color={color} />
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
            fontSize: compact ? 13.5 : 15.5,
            fontWeight: 800,
            color,
            letterSpacing: '-0.05em',
          }}
        >
          {card.rank}
        </span>
        <SuitSvg suit={card.suit} size={compact ? 9.5 : 11} color={color} />
      </div>
    </InteractiveTag>
  );
};
