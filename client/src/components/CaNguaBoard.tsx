import React, { useMemo } from 'react';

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
}

const COLOR_HEX: Record<HorseColor, { main: string; soft: string; symbol: string; start: number }> = {
  red: { main: '#B9462E', soft: '#FBEAE6', symbol: '★', start: 0 },
  blue: { main: '#2F6C9E', soft: '#E7F1FA', symbol: '◆', start: 14 },
  yellow: { main: '#C48A12', soft: '#FFF6DE', symbol: '●', start: 28 },
  green: { main: '#285847', soft: '#EAF2EC', symbol: '▲', start: 42 },
};

/** 56 tọa độ lưới 15x15 theo đúng chiều kim đồng hồ quanh bàn chữ thập Cá Ngựa Việt Nam */
const TRACK_COORDS: Array<[number, number]> = [
  // 0..6 (Red start = 0 tại (8,0))
  [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 6],
  // 7..12
  [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
  // 13 (Blue gate)
  [14, 7],
  // 14..20 (Blue start = 14 tại (14,8))
  [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 8],
  // 21..26
  [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
  // 27 (Yellow gate)
  [7, 14],
  // 28..34 (Yellow start = 28 tại (6,14))
  [6, 14], [6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [6, 8],
  // 35..40
  [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
  // 41 (Green gate)
  [0, 7],
  // 42..48 (Green start = 42 tại (0,6))
  [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 6],
  // 49..54
  [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
  // 55 (Red gate)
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

export const CaNguaBoard: React.FC<Props> = ({
  horses,
  legalMoves,
  selectedMoveId,
  canInteract,
  onSelectHorse,
}) => {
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

  return (
    <div
      style={{
        width: '100%',
        maxWidth: 560,
        margin: '0 auto',
        background: '#E8DAC2',
        border: '2px solid #8E6E46',
        borderRadius: 20,
        padding: 6,
        boxShadow: '0 8px 24px rgba(32, 59, 50, 0.14)',
      }}
    >
      <svg
        viewBox="0 0 600 600"
        style={{ width: '100%', height: 'auto', display: 'block', userSelect: 'none' }}
        role="img"
        aria-label="Bàn Cờ Cá Ngựa 56 ô"
      >
        {/* Nền bàn gỗ kem ấm áp */}
        <rect x="0" y="0" width="600" height="600" rx="16" fill="#FAF4E6" />

        {/* 4 Bãi chờ ở 4 góc */}
        {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
          const box = YARD_BOX[c];
          const meta = COLOR_HEX[c];
          return (
            <g key={`yard-${c}`}>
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
                fill={meta.main}
              >
                {meta.symbol} BÃI {c === 'red' ? 'ĐỎ' : c === 'blue' ? 'LAM' : c === 'yellow' ? 'VÀNG' : 'XANH'}
              </text>
              {YARD_SLOTS[c].map(([gx, gy], idx) => (
                <circle
                  key={idx}
                  cx={toPx(gx)}
                  cy={toPx(gy)}
                  r="14"
                  fill="#FFFFFF"
                  stroke={meta.main}
                  strokeWidth="1.5"
                  strokeDasharray="3 2"
                />
              ))}
            </g>
          );
        })}

        {/* Trung tâm bàn */}
        <rect
          x={PAD + 6.5 * CELL}
          y={PAD + 6.5 * CELL}
          width={CELL}
          height={CELL}
          rx="8"
          fill="#285847"
        />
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

        {/* 56 ô đường chạy vòng tròn */}
        {TRACK_COORDS.map(([gx, gy], tileIdx) => {
          const startColor =
            tileIdx === 0
              ? 'red'
              : tileIdx === 14
              ? 'blue'
              : tileIdx === 28
              ? 'yellow'
              : tileIdx === 42
              ? 'green'
              : null;
          const gateColor =
            tileIdx === 55
              ? 'red'
              : tileIdx === 13
              ? 'blue'
              : tileIdx === 27
              ? 'yellow'
              : tileIdx === 41
              ? 'green'
              : null;

          const fill = startColor
            ? COLOR_HEX[startColor].main
            : gateColor
            ? COLOR_HEX[gateColor].soft
            : '#FFFFFF';
          const stroke = startColor
            ? '#FFFFFF'
            : gateColor
            ? COLOR_HEX[gateColor].main
            : '#C5B89E';

          return (
            <g key={`t-${tileIdx}`}>
              <circle
                cx={toPx(gx)}
                cy={toPx(gy)}
                r={startColor || gateColor ? 15 : 13}
                fill={fill}
                stroke={stroke}
                strokeWidth={startColor || gateColor ? 2.5 : 1.5}
              />
              {startColor && (
                <text
                  x={toPx(gx)}
                  y={toPx(gy) + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="800"
                  fill="#FFFFFF"
                >
                  {COLOR_HEX[startColor].symbol}
                </text>
              )}
              {gateColor && (
                <text
                  x={toPx(gx)}
                  y={toPx(gy) + 4}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="800"
                  fill={COLOR_HEX[gateColor].main}
                >
                  CỬA
                </text>
              )}
            </g>
          );
        })}

        {/* 4 dãy chuồng 1..6 */}
        {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
          const meta = COLOR_HEX[c];
          return HOME_COORDS[c].map(([gx, gy], idx) => {
            const rank = idx + 1;
            const isFinishSlot = rank >= 3;
            return (
              <g key={`h-${c}-${rank}`}>
                <rect
                  x={toPx(gx) - 15}
                  y={toPx(gy) - 15}
                  width="30"
                  height="30"
                  rx="7"
                  fill={isFinishSlot ? meta.soft : '#FFFDF8'}
                  stroke={meta.main}
                  strokeWidth={isFinishSlot ? 2 : 1.3}
                />
                <text
                  x={toPx(gx)}
                  y={toPx(gy) + 4}
                  textAnchor="middle"
                  fontSize="12"
                  fontWeight="800"
                  fill={meta.main}
                >
                  {rank}
                </text>
              </g>
            );
          });
        })}

        {/* Xem trước đích đến khi chạm chọn ngựa */}
        {previewDest && (
          <g>
            <circle
              cx={previewDest[0]}
              cy={previewDest[1]}
              r="18"
              fill={selectedMove?.capturedHorseId ? 'rgba(185,70,46,0.22)' : 'rgba(242,203,105,0.4)'}
              stroke={selectedMove?.capturedHorseId ? '#B9462E' : '#285847'}
              strokeWidth="3"
              strokeDasharray="4 3"
            />
          </g>
        )}

        {/* Các quân ngựa */}
        {horses.map((h) => {
          const [cx, cy] = getPosXY(h.color, h.pos, h.number);
          const meta = COLOR_HEX[h.color];
          const move = legalByHorse.get(h.id);
          const isLegal = canInteract && Boolean(move);
          const isSelected = Boolean(move && move.id === selectedMoveId);
          const isFinished = h.pos.zone === 'finished';
          const isVictim = Boolean(selectedMove && selectedMove.capturedHorseId === h.id);

          return (
            <g
              key={h.id}
              onClick={() => isLegal && onSelectHorse(h.id)}
              style={{
                cursor: isLegal ? 'pointer' : 'default',
                opacity: canInteract && legalMoves.length > 0 && !isLegal && !isVictim ? 0.65 : 1,
                transition: 'opacity 0.15s ease',
              }}
            >
              {isLegal && (
                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 19 : 17}
                  fill="none"
                  stroke={isSelected ? '#B9462E' : '#F2CB69'}
                  strokeWidth={isSelected ? 3.5 : 3}
                />
              )}
              {isVictim && (
                <circle cx={cx} cy={cy} r="18" fill="none" stroke="#B9462E" strokeWidth="3" />
              )}
              <circle
                cx={cx}
                cy={cy}
                r="13"
                fill={meta.main}
                stroke="#FFFFFF"
                strokeWidth="2.2"
              />
              <text
                x={cx}
                y={cy + 4.5}
                textAnchor="middle"
                fontSize="12"
                fontWeight="800"
                fill="#FFFFFF"
              >
                {isFinished ? '✓' : h.number}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};
