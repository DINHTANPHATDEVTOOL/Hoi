import React, { useMemo, useState } from 'react';
import { Dice3D } from './Dice3D';

export type HorseColor = 'red' | 'blue' | 'yellow' | 'green';

export type HorsePosition =
  | { zone: 'yard' }
  | { zone: 'track'; progress: number }
  | { zone: 'home'; rank: 1 | 2 | 3 | 4 | 5 | 6 }
  | { zone: 'finished'; rank: 3 | 4 | 5 | 6 };

export interface HorsePieceView {
  id: string;
  ownerId: string;
  color: HorseColor;
  number: 1 | 2 | 3 | 4;
  pos: HorsePosition;
}

export interface LegalMoveView {
  id: string;
  horseId: string;
  kind: 'deploy' | 'advance' | 'enter_home' | 'climb_home';
  destination: HorsePosition;
  capturedHorseId: string | null;
  willFinish: boolean;
  label: string;
}

interface Props {
  horses: HorsePieceView[];
  legalMoves: LegalMoveView[];
  selectedMoveId: string | null;
  canInteract: boolean;
  onSelectHorse: (horseId: string) => void;
  currentRoll?: number | null;
  rollId?: string | null;
}

const COLOR_META: Record<
  HorseColor,
  { main: string; dark: string; soft: string; symbol: string; label: string; start: number; sprite: string }
> = {
  red: {
    main: '#C4452C',
    dark: '#8A2816',
    soft: '#FBEAE6',
    symbol: '★',
    label: 'Đỏ',
    start: 0,
    sprite: '/art/pieces/horse-red.webp',
  },
  blue: {
    main: '#2F6C9E',
    dark: '#1B466B',
    soft: '#E7F1FA',
    symbol: '◆',
    label: 'Lam',
    start: 14,
    sprite: '/art/pieces/horse-blue.webp',
  },
  yellow: {
    main: '#C98E14',
    dark: '#8E6107',
    soft: '#FFF6DE',
    symbol: '●',
    label: 'Vàng',
    start: 28,
    sprite: '/art/pieces/horse-yellow.webp',
  },
  green: {
    main: '#28604C',
    dark: '#173C2F',
    soft: '#EAF2EC',
    symbol: '▲',
    label: 'Xanh',
    start: 42,
    sprite: '/art/pieces/horse-green.webp',
  },
};

/** 56 tọa độ lưới 15x15 theo đúng chiều kim đồng hồ quanh bàn chữ thập Cá Ngựa Việt Nam */
const TRACK_COORDS: Array<[number, number]> = [
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6],
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  [14, 7],
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 8],
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  [7, 14],
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [6, 8],
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  [0, 7],
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6],
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  [7, 0],
];

const HOME_COORDS: Record<HorseColor, Array<[number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
};

const YARD_SLOTS: Record<HorseColor, Array<[number, number]>> = {
  red: [[10.7, 1.9], [12.7, 1.9], [10.7, 3.8], [12.7, 3.8]],
  blue: [[10.7, 10.9], [12.7, 10.9], [10.7, 12.8], [12.7, 12.8]],
  yellow: [[1.7, 10.9], [3.7, 10.9], [1.7, 12.8], [3.7, 12.8]],
  green: [[1.7, 1.9], [3.7, 1.9], [1.7, 3.8], [3.7, 3.8]],
};

const YARD_BOX: Record<HorseColor, { x: number; y: number }> = {
  red: { x: 9.5, y: 0.5 },
  blue: { x: 9.5, y: 9.5 },
  yellow: { x: 0.5, y: 9.5 },
  green: { x: 0.5, y: 0.5 },
};

const CELL = 35.2;
const PAD = 36;
const toPx = (g: number) => PAD + g * CELL + CELL / 2;

function getPosXY(color: HorseColor, pos: HorsePosition, horseNum: 1 | 2 | 3 | 4): [number, number] {
  if (pos.zone === 'yard') {
    const [gx, gy] = YARD_SLOTS[color][horseNum - 1];
    return [toPx(gx), toPx(gy)];
  }
  if (pos.zone === 'track') {
    const tile = (COLOR_META[color].start + pos.progress) % 56;
    const [gx, gy] = TRACK_COORDS[tile];
    return [toPx(gx), toPx(gy)];
  }
  const [gx, gy] = HOME_COORDS[color][pos.rank - 1];
  return [toPx(gx), toPx(gy)];
}

export const CaNguaBoard: React.FC<Props> = ({
  horses,
  legalMoves,
  selectedMoveId,
  canInteract,
  onSelectHorse,
  currentRoll,
  rollId,
}) => {
  const [yaw, setYaw] = useState(0);

  const legalByHorse = useMemo(() => {
    const map = new Map<string, LegalMoveView>();
    for (const m of legalMoves) map.set(m.horseId, m);
    return map;
  }, [legalMoves]);

  const selectedMove = useMemo(
    () => legalMoves.find((m) => m.id === selectedMoveId) ?? null,
    [legalMoves, selectedMoveId]
  );

  const selectedHorse = selectedMove
    ? horses.find((h) => h.id === selectedMove.horseId) ?? null
    : null;

  const previewOrigin = selectedHorse
    ? getPosXY(selectedHorse.color, selectedHorse.pos, selectedHorse.number)
    : null;

  const previewDest =
    selectedMove && selectedHorse
      ? getPosXY(selectedHorse.color, selectedMove.destination, selectedHorse.number)
      : null;

  return (
    <div
      className="hoi-3d-stage"
      style={{
        width: '100%',
        background: 'transparent',
        border: 'none',
        boxShadow: 'none',
      }}
    >
      {/* Nút xoay bàn 90° nổi gọn ở góc trên phải */}
      <div className="hoi-3d-floating-bar" style={{ justifyContent: 'flex-end' }}>
        <button
          type="button"
          className="hoi-3d-chip-btn"
          onClick={() => setYaw((y) => (y + 90) % 360)}
          title="Xoay bàn 90 độ về phía bạn"
        >
          ↻ Xoay bàn
        </button>
      </div>

      {/* Bàn gỗ nhìn từ trên xuống — đúng 56 ô, cửa chuồng & 6 bậc chuồng HỘI */}
      <div
        className="hoi-3d-plane"
        style={{
          margin: '0 auto',
          borderRadius: 20,
          overflow: 'hidden',
          boxShadow: '0 8px 22px rgba(42, 30, 14, 0.18)',
          transform: `rotate(${yaw}deg)`,
          transition: 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <svg
          viewBox="0 0 600 600"
          style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
          role="img"
          aria-label="Bàn Cờ Cá Ngựa Ngựa Về Hội 56 ô"
        >
          <image
            href="/art/boards/co-ca-ngua-wood.jpg"
            x="0"
            y="0"
            width="600"
            height="600"
            preserveAspectRatio="xMidYMid slice"
          />

          {/* 4 Bãi chờ tập trung trang trí ở 4 góc */}
          {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
            const box = YARD_BOX[c];
            const m = COLOR_META[c];
            return (
              <g key={`yard-${c}`}>
                <rect
                  x={PAD + box.x * CELL}
                  y={PAD + box.y * CELL}
                  width={CELL * 5}
                  height={CELL * 5}
                  rx="16"
                  fill={m.soft}
                  fillOpacity="0.88"
                  stroke={m.main}
                  strokeWidth="2.4"
                />
                <text
                  x={PAD + (box.x + 2.5) * CELL}
                  y={PAD + (box.y + 0.72) * CELL}
                  textAnchor="middle"
                  fontSize="12.5"
                  fontWeight="800"
                  fill={m.dark}
                >
                  {m.symbol} BÃI {m.label.toUpperCase()}
                </text>
                {YARD_SLOTS[c].map(([sx, sy], idx) => (
                  <circle
                    key={`ys-${c}-${idx}`}
                    cx={toPx(sx)}
                    cy={toPx(sy)}
                    r="15"
                    fill="#FFFDF8"
                    stroke={m.main}
                    strokeWidth="1.5"
                    strokeDasharray="4 3"
                  />
                ))}
              </g>
            );
          })}

          {/* 56 ô đường chạy thoáng rõ */}
          {TRACK_COORDS.map(([gx, gy], tileIdx) => {
            const cx = toPx(gx);
            const cy = toPx(gy);
            let fill = '#FFFDF7';
            let stroke = '#B9A481';
            let marker = '';

            if (tileIdx === 0) {
              fill = COLOR_META.red.main;
              stroke = COLOR_META.red.dark;
              marker = '★';
            } else if (tileIdx === 14) {
              fill = COLOR_META.blue.main;
              stroke = COLOR_META.blue.dark;
              marker = '◆';
            } else if (tileIdx === 28) {
              fill = COLOR_META.yellow.main;
              stroke = COLOR_META.yellow.dark;
              marker = '●';
            } else if (tileIdx === 42) {
              fill = COLOR_META.green.main;
              stroke = COLOR_META.green.dark;
              marker = '▲';
            } else if (tileIdx === 55) {
              fill = COLOR_META.red.soft;
              stroke = COLOR_META.red.main;
              marker = 'CỬA';
            } else if (tileIdx === 13) {
              fill = COLOR_META.blue.soft;
              stroke = COLOR_META.blue.main;
              marker = 'CỬA';
            } else if (tileIdx === 27) {
              fill = COLOR_META.yellow.soft;
              stroke = COLOR_META.yellow.main;
              marker = 'CỬA';
            } else if (tileIdx === 41) {
              fill = COLOR_META.green.soft;
              stroke = COLOR_META.green.main;
              marker = 'CỬA';
            }

            return (
              <g key={`t-${tileIdx}`}>
                <circle cx={cx} cy={cy} r="13.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
                {marker && (
                  <text
                    x={cx}
                    y={cy + (marker === 'CỬA' ? 2.8 : 4)}
                    textAnchor="middle"
                    fontSize={marker === 'CỬA' ? '7.5' : '12'}
                    fontWeight="800"
                    fill={marker === 'CỬA' ? stroke : '#FFFFFF'}
                  >
                    {marker}
                  </text>
                )}
              </g>
            );
          })}

          {/* 4 Chuồng 6 bậc đánh số lớn 1–6 */}
          {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
            const m = COLOR_META[c];
            return HOME_COORDS[c].map(([gx, gy], idx) => {
              const cx = toPx(gx);
              const cy = toPx(gy);
              const rank = idx + 1;
              return (
                <g key={`h-${c}-${rank}`}>
                  <rect
                    x={cx - 13.5}
                    y={cy - 13.5}
                    width="27"
                    height="27"
                    rx="7"
                    fill={rank === 6 ? m.main : m.soft}
                    stroke={m.main}
                    strokeWidth="1.8"
                  />
                  <text
                    x={cx}
                    y={cy + 5}
                    textAnchor="middle"
                    fontSize="14"
                    fontWeight="800"
                    fill={rank === 6 ? '#FFFFFF' : m.dark}
                  >
                    {rank}
                  </text>
                </g>
              );
            });
          })}

          {/* Tâm bàn HỘI */}
          <circle cx={toPx(7)} cy={toPx(7)} r="19" fill="#285847" stroke="#F2CB69" strokeWidth="2.5" />
          <text
            x={toPx(7)}
            y={toPx(7) + 4}
            textAnchor="middle"
            fontSize="11"
            fontWeight="800"
            fill="#F2CB69"
          >
            HỘI
          </text>

          {/* Đường nối nét đứt từ quân đang chọn tới ô đích */}
          {previewOrigin && previewDest && selectedMove && (
            <line
              x1={previewOrigin[0]}
              y1={previewOrigin[1]}
              x2={previewDest[0]}
              y2={previewDest[1]}
              stroke={selectedMove.capturedHorseId ? '#B9462E' : '#C48A12'}
              strokeWidth="3.2"
              strokeDasharray="6 5"
              strokeLinecap="round"
              opacity="0.72"
            />
          )}
        </svg>

        {/* Lớp Tượng Ngựa Gỗ WebP nền trong suốt + bóng chân tách riêng + bóng quân tại đích */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {/* Xúc xắc gỗ ngà ngay tâm khi vừa tung */}
          {currentRoll != null && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: `translate(-50%, -50%) rotate(${-yaw}deg)`,
                zIndex: 8,
              }}
            >
              <Dice3D values={[currentRoll]} rollKey={rollId} size={26} compact />
            </div>
          )}

          {/* Bóng quân mờ (ghost) tại ô đích khi đang chọn nước đi */}
          {previewDest && selectedHorse && selectedMove && (
            <div
              style={{
                position: 'absolute',
                left: `${(previewDest[0] / 600) * 100}%`,
                top: `${(previewDest[1] / 600) * 100}%`,
                width: 44,
                height: 44,
                transform: `translate(-50%, -50%) rotate(${-yaw}deg)`,
                display: 'grid',
                placeItems: 'center',
                zIndex: 12,
              }}
            >
              <span
                style={{
                  position: 'absolute',
                  width: 30,
                  height: 30,
                  borderRadius: '50%',
                  border: selectedMove.capturedHorseId
                    ? '2.5px dashed #B9462E'
                    : '2.5px dashed #C48A12',
                  background: selectedMove.capturedHorseId
                    ? 'rgba(185, 70, 46, 0.24)'
                    : 'rgba(242, 203, 105, 0.34)',
                }}
              />
              <img
                src={COLOR_META[selectedHorse.color].sprite}
                alt="Ô đích"
                style={{
                  width: 28,
                  height: 28,
                  objectFit: 'contain',
                  opacity: 0.48,
                  transform: 'translateY(-3px)',
                }}
              />
            </div>
          )}

          {/* 16 quân ngựa gỗ WebP nền trong suốt (vùng chạm 44px, bóng chân tách riêng) */}
          {horses.map((h) => {
            const [x, y] = getPosXY(h.color, h.pos, h.number);
            const leftPct = (x / 600) * 100;
            const topPct = (y / 600) * 100;
            const m = COLOR_META[h.color];
            const legal = legalByHorse.get(h.id);
            const isSelected = Boolean(legal && legal.id === selectedMoveId);
            const clickable = canInteract && Boolean(legal);
            const isFinished = h.pos.zone === 'finished';

            return (
              <button
                key={h.id}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onSelectHorse(h.id)}
                aria-label={`Ngựa ${m.label} số ${h.number}`}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
                  width: 44,
                  height: 44,
                  transform: `translate(-50%, -50%) rotate(${-yaw}deg)`,
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  cursor: clickable ? 'pointer' : 'default',
                  pointerEvents: clickable ? 'auto' : 'none',
                  display: 'grid',
                  placeItems: 'center',
                  zIndex: isSelected ? 40 : legal ? 28 : 15,
                  transition:
                    'left 0.36s cubic-bezier(0.22,1,0.36,1), top 0.36s cubic-bezier(0.22,1,0.36,1)',
                }}
              >
                {/* Vòng chọn phát sáng dưới chân ngựa */}
                {(legal || isSelected) && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: 5,
                      width: 34,
                      height: 16,
                      borderRadius: '50%',
                      border: isSelected ? '2.5px solid #B9462E' : '2px solid #F2CB69',
                      background: isSelected
                        ? 'rgba(242, 203, 105, 0.48)'
                        : 'rgba(242, 203, 105, 0.28)',
                    }}
                  />
                )}

                {/* Bóng chân mềm tách riêng */}
                <span
                  style={{
                    position: 'absolute',
                    bottom: 7,
                    width: 24,
                    height: 8,
                    borderRadius: '50%',
                    background:
                      'radial-gradient(ellipse, rgba(25,18,10,0.4) 0%, rgba(25,18,10,0) 74%)',
                  }}
                />

                {/* Tượng ngựa gỗ WebP nền trong suốt */}
                <img
                  src={m.sprite}
                  alt={`Ngựa ${m.label}`}
                  className={clickable || isSelected ? 'hoi-3d-pawn-bob' : undefined}
                  style={{
                    position: 'relative',
                    width: 30,
                    height: 30,
                    objectFit: 'contain',
                    transform: isSelected ? 'translateY(-4px) scale(1.06)' : 'translateY(-2px)',
                    transition: 'transform 0.2s ease',
                  }}
                />

                {/* Huy hiệu số nhỏ hoặc sao khóa chuồng */}
                <span
                  style={{
                    position: 'absolute',
                    right: 6,
                    bottom: 6,
                    width: 14,
                    height: 14,
                    borderRadius: '50%',
                    background: isFinished ? '#F2CB69' : '#FFFDF8',
                    border: `1.5px solid ${m.dark}`,
                    color: m.dark,
                    fontSize: 9,
                    fontWeight: 900,
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {isFinished ? '★' : h.number}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
