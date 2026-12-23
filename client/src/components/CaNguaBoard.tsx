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

const COLOR_HEX: Record<
  HorseColor,
  { main: string; dark: string; light: string; soft: string; symbol: string; start: number }
> = {
  red: { main: '#C4452C', dark: '#8A2816', light: '#EF7D63', soft: '#FBEAE6', symbol: '★', start: 0 },
  blue: { main: '#2F6C9E', dark: '#1B466B', light: '#68A5D8', soft: '#E7F1FA', symbol: '◆', start: 14 },
  yellow: { main: '#C98E14', dark: '#8E6107', light: '#F4C95D', soft: '#FFF6DE', symbol: '●', start: 28 },
  green: { main: '#28604C', dark: '#173C2F', light: '#549B82', soft: '#EAF2EC', symbol: '▲', start: 42 },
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
  red: [[10.7, 1.7], [12.7, 1.7], [10.7, 3.7], [12.7, 3.7]],
  blue: [[10.7, 10.7], [12.7, 10.7], [10.7, 12.7], [12.7, 12.7]],
  yellow: [[1.7, 10.7], [3.7, 10.7], [1.7, 12.7], [3.7, 12.7]],
  green: [[1.7, 1.7], [3.7, 1.7], [1.7, 3.7], [3.7, 3.7]],
};

const YARD_BOX: Record<HorseColor, { x: number; y: number }> = {
  red: { x: 9.5, y: 0.5 },
  blue: { x: 9.5, y: 9.5 },
  yellow: { x: 0.5, y: 9.5 },
  green: { x: 0.5, y: 0.5 },
};

const CELL = 38;
const PAD = 15;
const toPx = (g: number) => PAD + g * CELL + CELL / 2;

function getPosXY(color: HorseColor, pos: HorsePosition, horseNum: 1 | 2 | 3 | 4): [number, number] {
  if (pos.zone === 'yard') {
    const [gx, gy] = YARD_SLOTS[color][horseNum - 1];
    return [toPx(gx), toPx(gy)];
  }
  if (pos.zone === 'track') {
    const tile = (COLOR_HEX[color].start + pos.progress) % 56;
    const [gx, gy] = TRACK_COORDS[tile];
    return [toPx(gx), toPx(gy)];
  }
  const [gx, gy] = HOME_COORDS[color][pos.rank - 1];
  return [toPx(gx), toPx(gy)];
}

/** Tượng quân ngựa gỗ 3D dựng đứng (sculpted knight figurine) */
const HorseFigurine3D: React.FC<{
  color: HorseColor;
  number: number;
  finished: boolean;
  isSelected: boolean;
  isLegal: boolean;
}> = ({ color, number, finished, isSelected, isLegal }) => {
  const meta = COLOR_HEX[color];
  const gradId = `horse-grad-${color}-${number}`;
  return (
    <svg
      viewBox="0 0 40 50"
      style={{
        width: '100%',
        height: '100%',
        overflow: 'visible',
        filter: isSelected
          ? 'drop-shadow(0 0 6px rgba(242, 203, 105, 0.95)) drop-shadow(0 4px 4px rgba(0,0,0,0.4))'
          : isLegal
          ? 'drop-shadow(0 0 4px rgba(242, 203, 105, 0.85)) drop-shadow(0 4px 3px rgba(0,0,0,0.35))'
          : 'drop-shadow(0 3px 3px rgba(25, 18, 10, 0.38))',
      }}
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={meta.light} />
          <stop offset="52%" stopColor={meta.main} />
          <stop offset="100%" stopColor={meta.dark} />
        </linearGradient>
      </defs>
      {/* Đế gỗ tròn 3D */}
      <ellipse cx="20" cy="44" rx="14" ry="5" fill={meta.dark} />
      <ellipse cx="20" cy="41.5" rx="13.5" ry="4.5" fill={`url(#${gradId})`} stroke="#FFF8EB" strokeWidth="1.2" />
      {/* Thân & đầu ngựa điêu khắc */}
      <path
        d="M11 40 C11 32 13 28 15 24 C12 22 10 19 11 15 C12 11 16 7 21 6 L22 3 L25 7 C29 9 31 13 30 17 C29 20 26 21 23 20 C24 24 27 29 28 40 Z"
        fill={`url(#${gradId})`}
        stroke="#FFFDF8"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Ánh sáng bóng lacquer */}
      <path
        d="M16 14 C17 10 20 8.5 23 9.5"
        fill="none"
        stroke="rgba(255,255,255,0.55)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      {/* Nhãn số 1-4 hoặc vương miện khóa chuồng */}
      <circle cx="20" cy="31" r="7.2" fill="#FFFDF8" stroke={meta.dark} strokeWidth="1.2" />
      <text
        x="20"
        y="34.5"
        textAnchor="middle"
        fontSize="10.5"
        fontWeight="900"
        fill={meta.dark}
      >
        {finished ? '★' : number}
      </text>
    </svg>
  );
};

export const CaNguaBoard: React.FC<Props> = ({
  horses,
  legalMoves,
  selectedMoveId,
  canInteract,
  onSelectHorse,
  currentRoll,
  rollId,
}) => {
  const [is3D, setIs3D] = useState(true);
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

  const previewDest =
    selectedMove && selectedHorse
      ? getPosXY(selectedHorse.color, selectedMove.destination, selectedHorse.number)
      : null;

  const tiltX = is3D ? 34 : 0;
  const boardTransform = is3D
    ? `scale(0.88) rotateX(${tiltX}deg) rotateZ(${yaw}deg)`
    : `scale(1) rotateX(0deg) rotateZ(${yaw}deg)`;

  return (
    <div style={{ width: '100%', maxWidth: 560, margin: '0 auto' }}>
      {/* Thanh điều khiển góc máy 3D */}
      <div className="hoi-3d-toolbar">
        <div style={{ display: 'flex', gap: 5 }}>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${is3D ? 'active' : ''}`}
            onClick={() => setIs3D(true)}
          >
            🎲 Góc 3D
          </button>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${!is3D ? 'active' : ''}`}
            onClick={() => setIs3D(false)}
          >
            📐 Nhìn thẳng
          </button>
        </div>
        <button
          type="button"
          className="hoi-3d-chip-btn"
          onClick={() => setYaw((y) => (y + 90) % 360)}
          title="Xoay bàn 90 độ về phía bạn"
        >
          ↻ Xoay bàn
        </button>
      </div>

      {/* Sân khấu bàn gỗ 3D */}
      <div className="hoi-3d-stage">
        <div className={`hoi-3d-viewport ${is3D ? '' : 'is-flat'}`}>
          <div className="hoi-3d-plane" style={{ transform: boardTransform }}>
            <div
              className="hoi-3d-slab"
              style={{
                background: 'linear-gradient(145deg, #DFC8A2 0%, #C6A474 100%)',
                border: '3px solid #7C5B34',
                padding: '1.2%',
              }}
            >
              {/* Mặt bàn SVG sắc nét */}
              <svg
                viewBox="0 0 600 600"
                style={{
                  width: '100%',
                  height: '100%',
                  display: 'block',
                  userSelect: 'none',
                  borderRadius: 13,
                }}
                role="img"
                aria-label="Bàn Cờ Cá Ngựa 3D 56 ô"
              >
                <defs>
                  <linearGradient id="cangua-wood-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FDF8EC" />
                    <stop offset="100%" stopColor="#F3E7CE" />
                  </linearGradient>
                  <radialGradient id="cangua-center-medallion" cx="50%" cy="40%" r="60%">
                    <stop offset="0%" stopColor="#35745E" />
                    <stop offset="100%" stopColor="#1D4235" />
                  </radialGradient>
                </defs>

                <rect x="0" y="0" width="600" height="600" rx="14" fill="url(#cangua-wood-bg)" />

                {/* 4 Bãi chờ ở 4 góc có viền nổi */}
                {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
                  const box = YARD_BOX[c];
                  const meta = COLOR_HEX[c];
                  return (
                    <g key={`yard-${c}`}>
                      <rect
                        x={PAD + box.x * CELL + 3}
                        y={PAD + box.y * CELL + 4}
                        width={CELL * 5}
                        height={CELL * 5}
                        rx="16"
                        fill="rgba(54, 40, 22, 0.12)"
                      />
                      <rect
                        x={PAD + box.x * CELL}
                        y={PAD + box.y * CELL}
                        width={CELL * 5}
                        height={CELL * 5}
                        rx="16"
                        fill={meta.soft}
                        stroke={meta.main}
                        strokeWidth="2.5"
                      />
                      <text
                        x={PAD + (box.x + 2.5) * CELL}
                        y={PAD + (box.y + 0.65) * CELL}
                        textAnchor="middle"
                        fontSize="13"
                        fontWeight="800"
                        fill={meta.dark}
                      >
                        {meta.symbol}{' '}
                        {c === 'red'
                          ? 'BÃI ĐỎ'
                          : c === 'blue'
                          ? 'BÃI LAM'
                          : c === 'yellow'
                          ? 'BÃI VÀNG'
                          : 'BÃI XANH'}
                      </text>
                      {YARD_SLOTS[c].map(([sx, sy], idx) => (
                        <circle
                          key={`ys-${c}-${idx}`}
                          cx={toPx(sx)}
                          cy={toPx(sy)}
                          r="17"
                          fill="#FFFFFF"
                          stroke={meta.main}
                          strokeWidth="1.8"
                          strokeDasharray="4 3"
                        />
                      ))}
                    </g>
                  );
                })}

                {/* 56 ô đường chính dạng đá nổi 3D */}
                {TRACK_COORDS.map(([gx, gy], tileIdx) => {
                  const cx = toPx(gx);
                  const cy = toPx(gy);
                  let fill = '#FFFDF7';
                  let stroke = '#C5B496';
                  let marker = '';

                  if (tileIdx === 0) {
                    fill = COLOR_HEX.red.main;
                    stroke = COLOR_HEX.red.dark;
                    marker = '★';
                  } else if (tileIdx === 14) {
                    fill = COLOR_HEX.blue.main;
                    stroke = COLOR_HEX.blue.dark;
                    marker = '◆';
                  } else if (tileIdx === 28) {
                    fill = COLOR_HEX.yellow.main;
                    stroke = COLOR_HEX.yellow.dark;
                    marker = '●';
                  } else if (tileIdx === 42) {
                    fill = COLOR_HEX.green.main;
                    stroke = COLOR_HEX.green.dark;
                    marker = '▲';
                  } else if (tileIdx === 55) {
                    fill = COLOR_HEX.red.soft;
                    stroke = COLOR_HEX.red.main;
                    marker = 'CỬA';
                  } else if (tileIdx === 13) {
                    fill = COLOR_HEX.blue.soft;
                    stroke = COLOR_HEX.blue.main;
                    marker = 'CỬA';
                  } else if (tileIdx === 27) {
                    fill = COLOR_HEX.yellow.soft;
                    stroke = COLOR_HEX.yellow.main;
                    marker = 'CỬA';
                  } else if (tileIdx === 41) {
                    fill = COLOR_HEX.green.soft;
                    stroke = COLOR_HEX.green.main;
                    marker = 'CỬA';
                  }

                  return (
                    <g key={`t-${tileIdx}`}>
                      <circle cx={cx} cy={cy + 2} r="14.5" fill="rgba(68, 50, 28, 0.16)" />
                      <circle cx={cx} cy={cy} r="14.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
                      {marker && (
                        <text
                          x={cx}
                          y={cy + (marker === 'CỬA' ? 3 : 4.5)}
                          textAnchor="middle"
                          fontSize={marker === 'CỬA' ? '8' : '12'}
                          fontWeight="800"
                          fill={marker === 'CỬA' ? stroke : '#FFFFFF'}
                        >
                          {marker}
                        </text>
                      )}
                    </g>
                  );
                })}

                {/* 4 Chuồng bậc 1 -> 6 dạng bậc thang nổi */}
                {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
                  const meta = COLOR_HEX[c];
                  return HOME_COORDS[c].map(([gx, gy], idx) => {
                    const cx = toPx(gx);
                    const cy = toPx(gy);
                    const rank = idx + 1;
                    return (
                      <g key={`h-${c}-${rank}`}>
                        <rect
                          x={cx - 14}
                          y={cy - 12}
                          width="28"
                          height="28"
                          rx="7"
                          fill={meta.dark}
                          opacity="0.28"
                        />
                        <rect
                          x={cx - 14}
                          y={cy - 14}
                          width="28"
                          height="28"
                          rx="7"
                          fill={rank === 6 ? meta.main : meta.soft}
                          stroke={meta.main}
                          strokeWidth="1.8"
                        />
                        <text
                          x={cx}
                          y={cy + 4.5}
                          textAnchor="middle"
                          fontSize="12"
                          fontWeight="800"
                          fill={rank === 6 ? '#FFFFFF' : meta.dark}
                        >
                          {rank}
                        </text>
                      </g>
                    );
                  });
                })}

                {/* Huy hiệu HỘI trung tâm */}
                <circle cx={toPx(7)} cy={toPx(7) + 2} r="20" fill="rgba(25, 18, 10, 0.25)" />
                <circle
                  cx={toPx(7)}
                  cy={toPx(7)}
                  r="19.5"
                  fill="url(#cangua-center-medallion)"
                  stroke="#F2CB69"
                  strokeWidth="2.5"
                />
                <text
                  x={toPx(7)}
                  y={toPx(7) + 4}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="800"
                  fill="#F2CB69"
                >
                  HỘI
                </text>

                {/* Ô đích xem trước khi chọn quân */}
                {previewDest && selectedMove && (
                  <g>
                    <circle
                      cx={previewDest[0]}
                      cy={previewDest[1]}
                      r="19"
                      fill={
                        selectedMove.capturedHorseId
                          ? 'rgba(185, 70, 46, 0.26)'
                          : 'rgba(242, 203, 105, 0.42)'
                      }
                      stroke={selectedMove.capturedHorseId ? '#B9462E' : '#C48A12'}
                      strokeWidth="3"
                      strokeDasharray="5 3"
                    />
                  </g>
                )}
              </svg>

              {/* Lớp quân ngựa 3D dựng đứng trên mặt bàn */}
              <div
                style={{
                  position: 'absolute',
                  inset: '1.2%',
                  pointerEvents: 'none',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* Xúc xắc 3D ngay giữa bàn khi vừa tung */}
                {currentRoll != null && (
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '50%',
                      transform: `translate(-50%, -50%) translateZ(${is3D ? 22 : 4}px) rotateZ(${-yaw}deg) rotateX(${-tiltX}deg)`,
                      pointerEvents: 'none',
                      zIndex: 5,
                    }}
                  >
                    <Dice3D values={[currentRoll]} rollKey={rollId} size={30} compact />
                  </div>
                )}

                {horses.map((h) => {
                  const [x, y] = getPosXY(h.color, h.pos, h.number);
                  const leftPct = (x / 600) * 100;
                  const topPct = (y / 600) * 100;
                  const legal = legalByHorse.get(h.id);
                  const isSelected = Boolean(legal && legal.id === selectedMoveId);
                  const clickable = canInteract && Boolean(legal);
                  const isFinished = h.pos.zone === 'finished';
                  // Đẩy quân ngựa cao hơn một chút khi leo bậc chuồng 1..6
                  const elevZ =
                    h.pos.zone === 'home' || h.pos.zone === 'finished'
                      ? 4 + h.pos.rank * 1.4
                      : 2;

                  return (
                    <div
                      key={h.id}
                      className="hoi-3d-pawn-anchor"
                      style={{
                        left: `${leftPct}%`,
                        top: `${topPct}%`,
                        width: '7.4%',
                        height: '9.2%',
                        zIndex: Math.round(topPct) + (isSelected ? 80 : legal ? 40 : 10),
                        transform: `translate(-50%, -50%) translateZ(${is3D ? elevZ : 1}px)`,
                      }}
                    >
                      {/* Bóng tiếp đất dưới chân quân */}
                      <div
                        className="hoi-3d-pawn-shadow"
                        style={{ width: '92%', height: '38%' }}
                      />

                      {/* Vòng phát sáng chọn được */}
                      {(legal || isSelected) && (
                        <div
                          style={{
                            position: 'absolute',
                            left: '50%',
                            top: '50%',
                            width: '122%',
                            height: '98%',
                            transform: 'translate(-50%, -50%)',
                            borderRadius: '50%',
                            border: isSelected ? '2.5px solid #B9462E' : '2px solid #F2CB69',
                            background: isSelected
                              ? 'rgba(185, 70, 46, 0.18)'
                              : 'rgba(242, 203, 105, 0.25)',
                            pointerEvents: 'none',
                          }}
                        />
                      )}

                      {/* Tượng quân ngựa dựng đứng ngược góc nghiêng camera */}
                      <button
                        type="button"
                        disabled={!clickable}
                        onClick={() => clickable && onSelectHorse(h.id)}
                        aria-label={`Ngựa ${h.color} số ${h.number}`}
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          width: '100%',
                          height: '100%',
                          padding: 0,
                          border: 'none',
                          background: 'transparent',
                          cursor: clickable ? 'pointer' : 'default',
                          transformOrigin: '50% 85%',
                          transform: `translate(-50%, -76%) rotateZ(${-yaw}deg) rotateX(${-tiltX}deg)`,
                          pointerEvents: clickable ? 'auto' : 'none',
                        }}
                      >
                        <div
                          className={clickable || isSelected ? 'hoi-3d-pawn-bob' : undefined}
                          style={{ width: '100%', height: '100%' }}
                        >
                          <HorseFigurine3D
                            color={h.color}
                            number={h.number}
                            finished={isFinished}
                            isSelected={isSelected}
                            isLegal={Boolean(legal)}
                          />
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
