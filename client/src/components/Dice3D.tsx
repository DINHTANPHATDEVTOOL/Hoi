import React, { useEffect, useState } from 'react';

interface Dice3DProps {
  values: number[];
  rollKey?: string | number | null;
  size?: number;
  compact?: boolean;
}

/** Góc xoay chuẩn (rotateX, rotateY) để đưa mặt 1..6 hướng thẳng về phía người xem */
const FACE_ROTATIONS: Record<number, [number, number]> = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [180, 0],
};

/** Tọa độ các chấm pip (grid 3x3) cho từng mặt 1..6 */
const PIP_MAP: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

const SingleDie3D: React.FC<{ value: number; rollCount: number; size: number; index: number }> = ({
  value,
  rollCount,
  size,
  index,
}) => {
  const safeVal = Math.min(6, Math.max(1, Math.round(value || 1)));
  const [baseX, baseY] = FACE_ROTATIONS[safeVal];
  // Mỗi lần tung cộng thêm 360° hoặc 720° để xúc xắc lăn thực sự trong không gian 3D
  const spinX = baseX + rollCount * (index % 2 === 0 ? 360 : 720);
  const spinY = baseY + rollCount * (index % 2 === 0 ? 720 : 360);
  const half = size / 2;

  const faces: Array<{ num: number; transform: string }> = [
    { num: 1, transform: `rotateY(0deg) translateZ(${half}px)` },
    { num: 2, transform: `rotateX(90deg) translateZ(${half}px)` },
    { num: 3, transform: `rotateY(90deg) translateZ(${half}px)` },
    { num: 4, transform: `rotateY(-90deg) translateZ(${half}px)` },
    { num: 5, transform: `rotateX(-90deg) translateZ(${half}px)` },
    { num: 6, transform: `rotateX(180deg) translateZ(${half}px)` },
  ];

  return (
    <div
      className="hoi-3d-die-wrap"
      style={{
        width: size,
        height: size,
        perspective: size * 6,
      }}
      aria-label={`Xúc xắc mặt ${safeVal}`}
    >
      <div
        className="hoi-3d-die-cube"
        style={{
          width: size,
          height: size,
          transform: `rotateX(${spinX}deg) rotateY(${spinY}deg)`,
        }}
      >
        {faces.map((f) => {
          const pips = PIP_MAP[f.num];
          const isRedFace = f.num === 1 || f.num === 4;
          return (
            <div
              key={f.num}
              className="hoi-3d-die-face"
              style={{
                width: size,
                height: size,
                transform: f.transform,
                padding: Math.max(3, Math.round(size * 0.14)),
              }}
            >
              {Array.from({ length: 9 }).map((_, cellIdx) => {
                const active = pips.includes(cellIdx);
                const pipSize =
                  f.num === 1
                    ? Math.max(6, Math.round(size * 0.28))
                    : Math.max(4, Math.round(size * 0.19));
                return (
                  <span
                    key={cellIdx}
                    style={{
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {active && (
                      <span
                        style={{
                          width: pipSize,
                          height: pipSize,
                          borderRadius: '50%',
                          background: isRedFace
                            ? 'radial-gradient(circle at 35% 35%, #D95A3E, #9E2B19)'
                            : 'radial-gradient(circle at 35% 35%, #2D5A4B, #162B24)',
                          boxShadow: 'inset 0 1px 1.5px rgba(0,0,0,0.35)',
                        }}
                      />
                    )}
                  </span>
                );
              })}
            </div>
          );
        })}
      </div>
      <div
        className="hoi-3d-die-shadow"
        style={{
          width: size * 0.85,
          height: Math.max(6, size * 0.24),
        }}
      />
    </div>
  );
};

export const Dice3D: React.FC<Dice3DProps> = ({
  values,
  rollKey,
  size = 42,
  compact = false,
}) => {
  const [rollCount, setRollCount] = useState(0);

  useEffect(() => {
    if (rollKey != null) {
      setRollCount((c) => c + 1);
    }
  }, [rollKey]);

  const list = values.length > 0 ? values : [1];

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 8 : 14,
        padding: compact ? '2px 4px 6px' : '4px 8px 10px',
      }}
    >
      {list.map((v, idx) => (
        <SingleDie3D key={idx} value={v} rollCount={rollCount} size={size} index={idx} />
      ))}
    </div>
  );
};
