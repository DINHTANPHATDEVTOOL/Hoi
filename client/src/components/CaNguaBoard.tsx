import React, { useEffect, useMemo, useRef, useState } from 'react';
import { audioEngine } from '../lib/audioEngine';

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

export interface LastMoveAnimView {
  moveId: string;
  horseId: string;
  from: HorsePosition;
  to: HorsePosition;
  capturedHorseId: string | null;
  roll: number;
  at: number;
}

interface Props {
  horses: HorsePieceView[];
  legalMoves: LegalMoveView[];
  selectedMoveId: string | null;
  canInteract: boolean;
  onSelectHorse: (horseId: string) => void;
  playerNames?: Record<string, string>;
  lastMoveAnimation?: LastMoveAnimView | null;
}

const COLOR_META: Record<
  HorseColor,
  { main: string; dark: string; soft: string; rim: string; symbol: string; label: string; start: number; sprite: string }
> = {
  red: {
    main: '#C8432B',
    dark: '#882413',
    soft: '#FDEBE6',
    rim: '#F2A996',
    symbol: '★',
    label: 'Đỏ',
    start: 0,
    sprite: '/art/pieces/horse-red.webp',
  },
  blue: {
    main: '#2A72A8',
    dark: '#18476C',
    soft: '#E7F3FC',
    rim: '#8EC1E8',
    symbol: '◆',
    label: 'Lam',
    start: 42,
    sprite: '/art/pieces/horse-blue.webp',
  },
  yellow: {
    main: '#DCA018',
    dark: '#8E6205',
    soft: '#FFF6DB',
    rim: '#F5D682',
    symbol: '●',
    label: 'Vàng',
    start: 28,
    sprite: '/art/pieces/horse-yellow.webp',
  },
  green: {
    main: '#287354',
    dark: '#174834',
    soft: '#E6F5EE',
    rim: '#84C7AA',
    symbol: '▲',
    label: 'Xanh',
    start: 14,
    sprite: '/art/pieces/horse-green.webp',
  },
};

/** 56 tọa độ lưới 15x15 NGƯỢC CHIỀU KIM ĐỒNG HỒ chuẩn Cá Ngựa Việt Nam */
const TRACK_COORDS: Array<[number, number]> = [
  // 0..6: Đỏ xuất phát (6,0) đi xuống
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
  // 7..12: rẽ trái
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  // 13: Cửa chuồng Xanh
  [0, 7],
  // 14..20: Xanh xuất phát (0,8) đi sang phải
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8],
  // 21..26: rẽ xuống
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  // 27: Cửa chuồng Vàng
  [7, 14],
  // 28..34: Vàng xuất phát (8,14) đi lên
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [8, 8],
  // 35..40: rẽ phải
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  // 41: Cửa chuồng Lam
  [14, 7],
  // 42..48: Lam xuất phát (14,6) đi sang trái
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 6],
  // 49..54: rẽ lên
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  // 55: Cửa chuồng Đỏ
  [7, 0],
];

const HOME_COORDS: Record<HorseColor, Array<[number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
};

const YARD_SLOTS: Record<HorseColor, Array<[number, number]>> = {
  red: [[1.6, 1.9], [3.6, 1.9], [1.6, 3.7], [3.6, 3.7]],
  green: [[1.6, 10.9], [3.6, 10.9], [1.6, 12.7], [3.6, 12.7]],
  yellow: [[10.6, 10.9], [12.6, 10.9], [10.6, 12.7], [12.6, 12.7]],
  blue: [[10.6, 1.9], [12.6, 1.9], [10.6, 3.7], [12.6, 3.7]],
};

const YARD_BOX: Record<HorseColor, { x: number; y: number }> = {
  red: { x: 0.4, y: 0.4 },
  green: { x: 0.4, y: 9.6 },
  yellow: { x: 9.6, y: 9.6 },
  blue: { x: 9.6, y: 0.4 },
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
  playerNames = {},
  lastMoveAnimation = null,
}) => {
  const [yaw, setYaw] = useState(0);
  const lastKickMoveIdRef = useRef<string | null>(null);
  const [kickVfx, setKickVfx] = useState<{ key: string; x: number; y: number; text: string } | null>(null);

  useEffect(() => {
    if (
      lastMoveAnimation &&
      lastMoveAnimation.capturedHorseId &&
      lastMoveAnimation.moveId !== lastKickMoveIdRef.current
    ) {
      lastKickMoveIdRef.current = lastMoveAnimation.moveId;
      const kickerHorse = horses.find((h) => h.id === lastMoveAnimation.horseId);
      const victimHorse = horses.find((h) => h.id === lastMoveAnimation.capturedHorseId);
      if (kickerHorse) {
        const [kx, ky] = getPosXY(kickerHorse.color, lastMoveAnimation.to, kickerHorse.number);
        const victimName = victimHorse ? playerNames[victimHorse.ownerId] ?? 'đối thủ' : 'đối thủ';
        setKickVfx({
          key: lastMoveAnimation.moveId,
          x: kx,
          y: ky,
          text: `💥 ĐÁ BAY ${victimName.toUpperCase()}!`,
        });
        audioEngine.playSfx('card_play');
        audioEngine.haptic([25, 35, 45]);
        const t = window.setTimeout(() => setKickVfx(null), 1450);
        return () => window.clearTimeout(t);
      }
    }
  }, [lastMoveAnimation, horses, playerNames]);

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

  const capturedHorse = selectedMove?.capturedHorseId
    ? horses.find((h) => h.id === selectedMove.capturedHorseId) ?? null
    : null;

  const kickOwnerName = capturedHorse ? playerNames[capturedHorse.ownerId] ?? 'đối thủ' : null;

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
        overflow: 'visible',
      }}
    >
      {/* Nút xoay bàn 90° nổi gọn ở góc trên phải (đủ vùng chạm mobile) */}
      <div className="hoi-3d-floating-bar" style={{ justifyContent: 'flex-end', top: 6, right: 6 }}>
        <button
          type="button"
          className="hoi-3d-chip-btn"
          style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
          onClick={() => setYaw((y) => (y + 90) % 360)}
          title="Xoay bàn 90 độ về phía bạn"
        >
          ↻ Xoay
        </button>
      </div>

      {/* Bàn gỗ viền mảnh 5px — 56 ô & 6 bậc chuồng rộng rãi (rung nhẹ khi có pha đá ngựa 💥) */}
      <div
        className={`hoi-3d-plane ${kickVfx ? 'hoi-kick-shake' : ''}`}
        style={{
          margin: '0 auto',
          padding: 5,
          boxSizing: 'border-box',
          borderRadius: 16,
          background: 'linear-gradient(145deg, #BA8E58 0%, #8E6435 100%)',
          border: '1.5px solid #6E4A24',
          boxShadow: '0 4px 0 #64431F, 0 10px 22px rgba(24, 15, 6, 0.34)',
          transform: `rotate(${yaw}deg)`,
          transition: 'transform 0.4s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: '100%',
            height: '100%',
            borderRadius: 12,
            overflow: 'hidden',
            background: '#FAF5E8',
          }}
        >
          {/* Lớp 1: Bàn SVG 56 ô + 6 bậc chuồng sắc nét */}
          <svg
            viewBox="0 0 600 600"
            style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
            role="img"
            aria-label="Bàn Cờ Cá Ngựa Ngựa Về Hội 56 ô"
          >
            <rect x="0" y="0" width="600" height="600" fill="#FAF5E8" />

            {/* 4 Bãi chờ */}
            {(['green', 'red', 'yellow', 'blue'] as HorseColor[]).map((c) => {
              const box = YARD_BOX[c];
              const m = COLOR_META[c];
              return (
                <g key={`yd-${c}`}>
                  <rect
                    x={PAD + box.x * CELL}
                    y={PAD + box.y * CELL}
                    width={CELL * 5}
                    height={CELL * 5}
                    rx="16"
                    fill={m.soft}
                    stroke={m.main}
                    strokeWidth="2.4"
                  />
                  <text
                    x={PAD + (box.x + 2.5) * CELL}
                    y={PAD + (box.y + 0.68) * CELL}
                    textAnchor="middle"
                    fontSize="13"
                    fontWeight="900"
                    fill={m.dark}
                  >
                    {m.symbol} BÃI {m.label.toUpperCase()}
                  </text>
                  {YARD_SLOTS[c].map(([sx, sy], i) => (
                    <circle
                      key={`s-${c}-${i}`}
                      cx={toPx(sx)}
                      cy={toPx(sy)}
                      r="16"
                      fill="#FFFDF8"
                      stroke={m.rim}
                      strokeWidth="2"
                    />
                  ))}
                </g>
              );
            })}

            {/* 56 ô đường chạy */}
            {TRACK_COORDS.map(([gx, gy], tileIdx) => {
              const cx = toPx(gx);
              const cy = toPx(gy);
              let fill = '#FFFDF8';
              let stroke = '#C2B090';
              let text = '';

              if (tileIdx === 0) { fill = COLOR_META.red.main; stroke = COLOR_META.red.dark; text = '★'; }
              else if (tileIdx === 14) { fill = COLOR_META.green.main; stroke = COLOR_META.green.dark; text = '▲'; }
              else if (tileIdx === 28) { fill = COLOR_META.yellow.main; stroke = COLOR_META.yellow.dark; text = '●'; }
              else if (tileIdx === 42) { fill = COLOR_META.blue.main; stroke = COLOR_META.blue.dark; text = '◆'; }
              else if (tileIdx === 55) { fill = COLOR_META.red.soft; stroke = COLOR_META.red.main; text = 'CỬA'; }
              else if (tileIdx === 13) { fill = COLOR_META.green.soft; stroke = COLOR_META.green.main; text = 'CỬA'; }
              else if (tileIdx === 27) { fill = COLOR_META.yellow.soft; stroke = COLOR_META.yellow.main; text = 'CỬA'; }
              else if (tileIdx === 41) { fill = COLOR_META.blue.soft; stroke = COLOR_META.blue.main; text = 'CỬA'; }

              return (
                <g key={`tr-${tileIdx}`}>
                  <circle cx={cx} cy={cy + 2} r="15" fill="rgba(72, 50, 24, 0.16)" />
                  <circle cx={cx} cy={cy} r="15" fill={fill} stroke={stroke} strokeWidth="1.8" />
                  {text && (
                    <text
                      x={cx}
                      y={cy + (text === 'CỬA' ? 3 : 4.5)}
                      textAnchor="middle"
                      fontSize={text === 'CỬA' ? 8 : 13}
                      fontWeight="900"
                      fill={text === 'CỬA' ? stroke : '#FFFFFF'}
                    >
                      {text}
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
                  <g key={`hm-${c}-${rank}`}>
                    <rect
                      x={cx - 15}
                      y={cy - 13}
                      width="30"
                      height="30"
                      rx="7.5"
                      fill={m.dark}
                      opacity="0.24"
                    />
                    <rect
                      x={cx - 15}
                      y={cy - 15}
                      width="30"
                      height="30"
                      rx="7.5"
                      fill={rank === 6 ? m.main : m.soft}
                      stroke={m.main}
                      strokeWidth="1.9"
                    />
                    <text
                      x={cx}
                      y={cy + 5.5}
                      textAnchor="middle"
                      fontSize="15.5"
                      fontWeight="900"
                      fill={rank === 6 ? '#FFFFFF' : m.dark}
                    >
                      {rank}
                    </text>
                  </g>
                );
              });
            })}

            {/* Đường nối nét đứt từ quân đang chọn tới ô đích */}
            {previewOrigin && previewDest && selectedMove && (
              <line
                x1={previewOrigin[0]}
                y1={previewOrigin[1]}
                x2={previewDest[0]}
                y2={previewDest[1]}
                stroke={selectedMove.capturedHorseId ? '#C8432B' : '#C48A12'}
                strokeWidth="4"
                strokeDasharray="7 5"
                strokeLinecap="round"
              />
            )}
          </svg>

          {/* Lớp 2: Cúp trung tâm nhỏ gọn (6.6%) + Bóng đích + 16 Quân ngựa chibi căn ĐÚNG TÂM Ô */}
          <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
            <img
              src="/art/pieces/center-trophy.webp"
              alt="Tâm bàn HỘI"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: '6.6%',
                height: '6.6%',
                transform: `translate(-50%, -50%) rotate(${-yaw}deg)`,
                objectFit: 'contain',
                filter: 'drop-shadow(0 1.5px 2px rgba(24,15,6,0.35))',
              }}
            />

            {/* Bóng quân mờ tại ô đích + nhãn "Đá ngựa của [Tên]" */}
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
                  zIndex: 35,
                }}
              >
                <span
                  style={{
                    position: 'absolute',
                    width: 30,
                    height: 30,
                    borderRadius: '50%',
                    border: selectedMove.capturedHorseId
                      ? '2.5px solid #C8432B'
                      : '2.5px dashed #C48A12',
                    background: selectedMove.capturedHorseId
                      ? 'rgba(200, 67, 43, 0.24)'
                      : 'rgba(242, 203, 105, 0.34)',
                  }}
                />
                <img
                  src={COLOR_META[selectedHorse.color].sprite}
                  alt="Ô đích"
                  style={{
                    height: 32,
                    width: 'auto',
                    objectFit: 'contain',
                    opacity: 0.56,
                    transform: 'translate(-2px, -8px)',
                  }}
                />
                {kickOwnerName && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -14,
                      whiteSpace: 'nowrap',
                      padding: '1.5px 6px',
                      borderRadius: 999,
                      background: '#C8432B',
                      color: '#FFFDF8',
                      fontSize: 9,
                      fontWeight: 900,
                      border: '1.5px solid #F2CB69',
                      boxShadow: '0 2px 5px rgba(24,15,6,0.45)',
                    }}
                  >
                    Đá ngựa của {kickOwnerName}
                  </span>
                )}
              </div>
            )}

            {/* Hiệu ứng sóng va chạm & chữ 💥 ĐÁ BAY! ngay tại ô vừa đá ngựa đối thủ */}
            {kickVfx && (
              <div
                key={kickVfx.key}
                style={{
                  position: 'absolute',
                  left: `${(kickVfx.x / 600) * 100}%`,
                  top: `${(kickVfx.y / 600) * 100}%`,
                  transform: `rotate(${-yaw}deg)`,
                  zIndex: 60,
                  pointerEvents: 'none',
                }}
              >
                <span
                  className="hoi-kick-ring"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    width: 44,
                    height: 44,
                    borderRadius: '50%',
                    border: '4px solid #C8432B',
                    background: 'radial-gradient(circle, rgba(242, 203, 105, 0.72) 0%, rgba(200, 67, 43, 0) 70%)',
                  }}
                />
                <span
                  className="hoi-kick-badge"
                  style={{
                    position: 'absolute',
                    left: 0,
                    top: 0,
                    whiteSpace: 'nowrap',
                    padding: '4px 10px',
                    borderRadius: 999,
                    background: 'linear-gradient(180deg, #D84D30 0%, #9E2A14 100%)',
                    color: '#FFFDF8',
                    fontSize: 11,
                    fontWeight: 900,
                    border: '2px solid #F2CB69',
                    boxShadow: '0 4px 12px rgba(24, 15, 6, 0.5)',
                  }}
                >
                  {kickVfx.text}
                </span>
              </div>
            )}

            {/* Quân ngựa căn chân đúng tâm ô, số hiệu nằm ngay giữa đế */}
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
                    zIndex: isSelected ? 45 : legal ? 30 : 15,
                    transition:
                      'left 0.34s cubic-bezier(0.22,1,0.36,1), top 0.34s cubic-bezier(0.22,1,0.36,1)',
                  }}
                >
                  {(legal || isSelected) && (
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        width: 26,
                        height: 26,
                        transform: 'translate(-50%, -50%)',
                        borderRadius: '50%',
                        border: isSelected ? '2.5px solid #C8432B' : '2.5px solid #F2CB69',
                        background: isSelected
                          ? 'rgba(242, 203, 105, 0.56)'
                          : 'rgba(242, 203, 105, 0.36)',
                        boxShadow: '0 0 8px rgba(242, 203, 105, 0.85)',
                      }}
                    />
                  )}

                  <span
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '55%',
                      width: isSelected ? 16 : 20,
                      height: isSelected ? 6 : 7.5,
                      transform: 'translate(-50%, -50%)',
                      borderRadius: '50%',
                      background:
                        'radial-gradient(ellipse, rgba(24,15,6,0.44) 0%, rgba(24,15,6,0) 74%)',
                    }}
                  />

                  <img
                    src={m.sprite}
                    alt={`Ngựa ${m.label}`}
                    className={clickable || isSelected ? 'hoi-3d-pawn-bob' : undefined}
                    style={{
                      position: 'relative',
                      height: 36,
                      width: 'auto',
                      objectFit: 'contain',
                      filter: 'drop-shadow(0 2px 2px rgba(24,15,6,0.34))',
                      transform: isSelected
                        ? 'translateY(-9px) scale(1.12)'
                        : clickable
                        ? 'translateY(-7px) scale(1.06)'
                        : 'translateY(-5px)',
                    }}
                  />

                  <span
                    style={{
                      position: 'absolute',
                      left: '50%',
                      top: '76%',
                      transform: 'translate(-50%, -50%)',
                      width: 14,
                      height: 14,
                      borderRadius: '50%',
                      background: isFinished ? '#F2CB69' : '#FFFDF8',
                      border: `1.4px solid ${m.dark}`,
                      color: m.dark,
                      fontSize: 8.5,
                      fontWeight: 900,
                      display: 'grid',
                      placeItems: 'center',
                      lineHeight: 1,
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
    </div>
  );
};
