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
 * Lá bài Tây mang ngôn ngữ thiết kế HỘI:
 * Giấy ngà #FAF5EC, Cơ/Rô cam đất đậm #B84A2E, Bích/Chuồn mực nâu đen #29251F,
 * lưng bài xanh thông #294C42 in hoa văn vàng mù tạt #D6AD54.
 */
export const PlayingCardView: React.FC<PlayingCardProps> = ({
  card,
  faceDown = false,
  selected = false,
  compact = false,
  onClick,
  disabled = false,
}) => {
  const width = compact ? 48 : 58;
  const height = compact ? 70 : 84;

  if (faceDown || !card) {
    return (
      <div
        aria-label="Lá bài úp"
        style={{
          width,
          height,
          borderRadius: 9,
          backgroundColor: '#294C42',
          border: '1.5px solid #29251F',
          padding: 4,
          boxShadow: '0 2px 4px rgba(41, 37, 31, 0.16)',
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            borderRadius: 5,
            border: '1px solid rgba(214, 173, 84, 0.7)',
            display: 'grid',
            placeItems: 'center',
            backgroundImage:
              'repeating-linear-gradient(45deg, rgba(214,173,84,0.12) 0 4px, transparent 4px 8px)',
          }}
        >
          <svg width="16" height="16" viewBox="0 0 20 20" fill="#D6AD54" aria-hidden="true">
            <path d="M10 2l2.4 5.6L18 10l-5.6 2.4L10 18l-2.4-5.6L2 10l5.6-2.4L10 2Z" />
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
        borderRadius: 9,
        backgroundColor: selected ? '#FFFDF8' : '#FAF5EC',
        border: selected ? '2px solid #294C42' : '1.5px solid rgba(41, 37, 31, 0.72)',
        boxShadow: selected
          ? '0 6px 12px rgba(41, 76, 66, 0.24), 0 0 0 2px rgba(41, 76, 66, 0.22)'
          : '0 2px 4px rgba(41, 37, 31, 0.14)',
        transform: selected ? 'translateY(-10px)' : 'none',
        transition: 'transform 0.14s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.14s ease',
        padding: compact ? '4px 5px' : '5px 6px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        flexShrink: 0,
        userSelect: 'none',
        textAlign: 'left',
      }}
    >
      {/* Góc trên trái: chỉ số Lora + chất nhỏ */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 18, lineHeight: 1 }}>
        <span
          className="font-display"
          style={{
            fontSize: compact ? 14 : 16,
            fontWeight: 700,
            color,
            letterSpacing: '-0.04em',
          }}
        >
          {card.rank}
        </span>
        <SuitSvg suit={card.suit} size={compact ? 10 : 12} color={color} />
      </div>

      {/* Tâm lá bài: biểu tượng chất bài nổi bật */}
      <div style={{ display: 'grid', placeItems: 'center', marginTop: -6 }}>
        <SuitSvg suit={card.suit} size={compact ? 18 : 22} color={color} />
      </div>
    </InteractiveTag>
  );
};
