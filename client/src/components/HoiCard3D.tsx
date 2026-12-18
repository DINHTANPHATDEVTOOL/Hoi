import React from 'react';

interface HoiCardBackProps {
  width?: number | string;
  height?: number | string;
  radius?: number;
  badgeText?: string;
  stacked?: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Mặt sau thẻ bài chính thức mang dấu ấn Logo HỘI:
 * Nền tranh in gỗ xanh thông & đèn lồng (card-back.jpg) + huy hiệu chữ HỘI ánh vàng mù tạt sắc nét ở tâm.
 */
export const HoiCardBack: React.FC<HoiCardBackProps> = ({
  width = 66,
  height = 96,
  radius = 12,
  badgeText,
  stacked = false,
  compact = false,
  className,
}) => {
  return (
    <div
      className={className}
      style={{
        position: 'relative',
        width,
        height,
        flexShrink: 0,
      }}
    >
      {/* Chồng bài 3D xếp lớp tinh tế phía dưới */}
      {stacked && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              transform: 'translate3d(4px, 5px, 0)',
              borderRadius: radius,
              backgroundColor: '#1B3A30',
              border: '1px solid rgba(242, 203, 105, 0.45)',
              boxShadow: '0 4px 10px rgba(20, 40, 32, 0.25)',
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: 0,
              transform: 'translate3d(2px, 2.5px, 0)',
              borderRadius: radius,
              backgroundColor: '#22473B',
              border: '1px solid rgba(242, 203, 105, 0.55)',
            }}
          />
        </>
      )}

      {/* Mặt lưng chính có minh họa + huy hiệu Logo HỘI */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: '#285847',
          border: '1.5px solid #203B32',
          boxShadow: '0 6px 14px rgba(24, 48, 39, 0.24)',
        }}
      >
        <img
          src="/art/cards/poker/card-back.jpg"
          alt="Mặt sau lá bài HỘI"
          loading="lazy"
          style={{
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
        {/* Huy hiệu Logo HỘI dập vàng giữa mặt lưng */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 2,
            background: 'radial-gradient(circle, rgba(24, 52, 42, 0.72) 0%, rgba(24, 52, 42, 0.12) 68%)',
          }}
        >
          <div
            style={{
              padding: compact ? '2px 6px' : '3px 9px',
              borderRadius: 999,
              background: 'rgba(24, 52, 42, 0.9)',
              border: '1.25px solid #F2CB69',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.28)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
            }}
          >
            <span
              style={{
                fontFamily: 'var(--font-body)',
                fontSize: compact ? 10 : 12.5,
                fontWeight: 700,
                letterSpacing: '0.06em',
                color: '#FAF7F0',
                lineHeight: 1.1,
              }}
            >
              HỘI
            </span>
          </div>
          {badgeText && (
            <span
              style={{
                fontSize: compact ? 9 : 11,
                fontWeight: 700,
                color: '#F2CB69',
                textShadow: '0 1px 3px rgba(0,0,0,0.65)',
                lineHeight: 1.1,
              }}
            >
              {badgeText}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

interface HoiFlipCard3DProps {
  front: React.ReactNode;
  back?: React.ReactNode;
  flipped: boolean;
  width: number | string;
  height: number | string;
  radius?: number;
  className?: string;
}

/**
 * Thẻ bài 3D lật 2 mặt mượt 60fps (GPU transform-style: preserve-3d):
 * Khi `flipped = true`, lá bài xoay 180° quanh trục Y để úp về mặt sau Logo HỘI.
 */
export const HoiFlipCard3D: React.FC<HoiFlipCard3DProps> = ({
  front,
  back,
  flipped,
  width,
  height,
  radius = 12,
  className,
}) => {
  return (
    <div
      className={`hoi-flip-scene ${className ?? ''}`}
      style={{ width, height, flexShrink: 0 }}
    >
      <div className={`hoi-flip-inner ${flipped ? 'is-flipped' : ''}`}>
        <div className="hoi-flip-face hoi-flip-front" style={{ borderRadius: radius }}>
          {front}
        </div>
        <div className="hoi-flip-face hoi-flip-back" style={{ borderRadius: radius }}>
          {back ?? <HoiCardBack width="100%" height="100%" radius={radius} />}
        </div>
      </div>
    </div>
  );
};
