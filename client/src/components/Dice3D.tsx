import React from 'react';

interface Dice3DProps {
  values: number[];
  rollKey?: string | number | null;
  size?: number;
  compact?: boolean;
}

/** Xúc xắc gỗ ngà WebP nền trong suốt + tách bóng đổ mềm (đồng bộ bộ sprite HỘI) */
export const Dice3D: React.FC<Dice3DProps> = ({
  values,
  rollKey,
  size = 36,
  compact = false,
}) => {
  const list = values.length > 0 ? values : [1];

  return (
    <div
      key={rollKey ?? list.join('-')}
      className="hoi-die-tray hoi-die-pop"
      style={{
        gap: compact ? 5 : 8,
        padding: compact ? '3px 6px' : '5px 8px',
      }}
    >
      {list.map((raw, idx) => {
        const val = Math.min(6, Math.max(1, Math.round(raw || 1)));
        return (
          <span
            key={idx}
            style={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: size,
              height: size,
            }}
            aria-label={`Xúc xắc mặt ${val}`}
          >
            <span
              style={{
                position: 'absolute',
                bottom: -2,
                width: '82%',
                height: '26%',
                borderRadius: '50%',
                background:
                  'radial-gradient(ellipse, rgba(32, 24, 14, 0.34) 0%, rgba(32, 24, 14, 0) 74%)',
              }}
            />
            <img
              src={`/art/pieces/die-${val}.webp`}
              alt={`Xúc xắc ${val}`}
              style={{
                position: 'relative',
                width: size,
                height: size,
                objectFit: 'contain',
                display: 'block',
              }}
            />
          </span>
        );
      })}
    </div>
  );
};
