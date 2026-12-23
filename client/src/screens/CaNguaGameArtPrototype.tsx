import React, { useState } from 'react';
import { PlayerAvatar, type AvatarId } from '../components/illustrations/Avatars';

type DemoState = 'wait_roll' | 'legal_moves' | 'kick_preview' | 'crowded' | 'result';
type HorseColor = 'red' | 'blue' | 'yellow' | 'green';

const TRACK: Array<[number, number]> = [
  [6, 0], [6, 1], [6, 2], [6, 3], [6, 4], [6, 5], [6, 6],
  [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
  [0, 7],
  [0, 8], [1, 8], [2, 8], [3, 8], [4, 8], [5, 8], [6, 8],
  [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
  [7, 14],
  [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9], [8, 8],
  [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
  [14, 7],
  [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6], [8, 6],
  [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
  [7, 0],
];

const HOME: Record<HorseColor, Array<[number, number]>> = {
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

const META: Record<
  HorseColor,
  { main: string; dark: string; soft: string; rim: string; symbol: string; label: string; sprite: string }
> = {
  red: {
    main: '#C8432B',
    dark: '#882413',
    soft: '#FDEBE6',
    rim: '#F2A996',
    symbol: '★',
    label: 'Đỏ',
    sprite: '/art/pieces/horse-red.webp',
  },
  blue: {
    main: '#2A72A8',
    dark: '#18476C',
    soft: '#E7F3FC',
    rim: '#8EC1E8',
    symbol: '◆',
    label: 'Lam',
    sprite: '/art/pieces/horse-blue.webp',
  },
  yellow: {
    main: '#DCA018',
    dark: '#8E6205',
    soft: '#FFF6DB',
    rim: '#F5D682',
    symbol: '●',
    label: 'Vàng',
    sprite: '/art/pieces/horse-yellow.webp',
  },
  green: {
    main: '#287354',
    dark: '#174834',
    soft: '#E6F5EE',
    rim: '#84C7AA',
    symbol: '▲',
    label: 'Xanh',
    sprite: '/art/pieces/horse-green.webp',
  },
};

// Viền gỗ mảnh tối ưu -> 56 ô rộng rãi hơn (+12% diện tích ô)
const CELL = 38;
const PAD = 15;
const toPx = (g: number) => PAD + g * CELL + CELL / 2;

interface DemoHorse {
  id: string;
  color: HorseColor;
  num: number;
  gx: number;
  gy: number;
  movable?: boolean;
  kickTarget?: boolean;
  finished?: boolean;
}

/** Đội hình tiêu chuẩn cho 3 trạng thái: chờ tung / sáng quân / đá ngựa của Minh */
const STANDARD_HORSES: DemoHorse[] = [
  // Đỏ (Linh - Bạn): #1 trên đường (8,3 -> tiến 6 ô tới 11,6 đá ngựa Xanh của Minh!), #2 ở bãi chờ, #3 ở bãi, #4 về đích bậc 6
  { id: 'r1', color: 'red', num: 1, gx: 8, gy: 3, movable: true },
  { id: 'r2', color: 'red', num: 2, gx: 10.6, gy: 1.9, movable: true },
  { id: 'r3', color: 'red', num: 3, gx: 12.6, gy: 1.9 },
  { id: 'r4', color: 'red', num: 4, gx: 7, gy: 6, finished: true },

  // Xanh (Minh): #1 đứng đúng ô (11,6) — mục tiêu bị đá ("Đá ngựa của Minh")
  { id: 'g1', color: 'green', num: 1, gx: 11, gy: 6, kickTarget: true },
  { id: 'g2', color: 'green', num: 2, gx: 2, gy: 6 },
  { id: 'g3', color: 'green', num: 3, gx: 1.6, gy: 1.9 },

  // Vàng (Phát): #1 leo bậc 4 chuồng Vàng, #2 ở bãi
  { id: 'y1', color: 'yellow', num: 1, gx: 7, gy: 10 },
  { id: 'y2', color: 'yellow', num: 2, gx: 1.6, gy: 10.9 },

  // Lam (An): #1 trên đường dưới, #2 ở bãi
  { id: 'b1', color: 'blue', num: 1, gx: 10, gy: 8 },
  { id: 'b2', color: 'blue', num: 2, gx: 10.6, gy: 10.9 },
];

/** Trạng thái bàn đông: cả 4 người đều có nhiều quân sát nhau trên đường chạy & trong chuồng */
const CROWDED_HORSES: DemoHorse[] = [
  // Đỏ (Linh): 3 quân trên đường + 1 quân bậc 6
  { id: 'r1', color: 'red', num: 1, gx: 8, gy: 4, movable: true },
  { id: 'r2', color: 'red', num: 2, gx: 9, gy: 6, movable: true },
  { id: 'r3', color: 'red', num: 3, gx: 6, gy: 1, movable: true },
  { id: 'r4', color: 'red', num: 4, gx: 7, gy: 6, finished: true },

  // Xanh (Minh): 3 quân sát khu vực trên & phải + 1 quân bậc 5
  { id: 'g1', color: 'green', num: 1, gx: 10, gy: 6 },
  { id: 'g2', color: 'green', num: 2, gx: 8, gy: 5 },
  { id: 'g3', color: 'green', num: 3, gx: 4, gy: 6 },
  { id: 'g4', color: 'green', num: 4, gx: 5, gy: 7 },

  // Vàng (Phát): 3 quân sát khu vực dưới & trái + 1 quân bậc 4
  { id: 'y1', color: 'yellow', num: 1, gx: 8, gy: 8 },
  { id: 'y2', color: 'yellow', num: 2, gx: 6, gy: 9 },
  { id: 'y3', color: 'yellow', num: 3, gx: 5, gy: 8 },
  { id: 'y4', color: 'yellow', num: 4, gx: 7, gy: 10 },

  // Lam (An): 3 quân trên đường phải & dưới + 1 quân bậc 5
  { id: 'b1', color: 'blue', num: 1, gx: 11, gy: 6 },
  { id: 'b2', color: 'blue', num: 2, gx: 11, gy: 8 },
  { id: 'b3', color: 'blue', num: 3, gx: 8, gy: 10 },
  { id: 'b4', color: 'blue', num: 4, gx: 9, gy: 7 },
];

const CompactCornerPod: React.FC<{
  name: string;
  avatar: AvatarId;
  color: HorseColor;
  finishedCount: number;
  active: boolean;
  dieValue?: number | null;
  waitingRoll?: boolean;
  align: 'left' | 'right';
}> = ({ name, avatar, color, finishedCount, active, dieValue, waitingRoll, align }) => {
  const m = META[color];
  return (
    <div
      style={{
        position: 'relative',
        display: 'flex',
        flexDirection: align === 'left' ? 'row' : 'row-reverse',
        alignItems: 'center',
        gap: 5,
        padding: '3px 6px',
        height: 42,
        boxSizing: 'border-box',
        borderRadius: 12,
        background: active
          ? 'linear-gradient(180deg, #FFFBF0 0%, #FBE7B8 100%)'
          : 'rgba(253, 248, 238, 0.92)',
        border: active ? `2px solid ${m.main}` : '1.5px solid rgba(140, 108, 68, 0.45)',
        boxShadow: active
          ? `0 2px 0 ${m.dark}, 0 0 8px rgba(242, 203, 105, 0.6)`
          : '0 2px 0 rgba(78, 54, 28, 0.32)',
        minWidth: 0,
      }}
    >
      {active && waitingRoll && (
        <span
          style={{
            position: 'absolute',
            top: -12,
            [align === 'left' ? 'right' : 'left']: 10,
            fontSize: 13,
            lineHeight: 1,
            color: '#F2CB69',
            textShadow: '0 1.5px 2px rgba(42,24,10,0.75)',
          }}
        >
          ▼
        </span>
      )}

      <div style={{ position: 'relative', flexShrink: 0 }}>
        <PlayerAvatar avatarId={avatar} size={28} />
        <span
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: 12,
            height: 12,
            borderRadius: '50%',
            background: m.main,
            color: '#FFFDF8',
            fontSize: 7.5,
            fontWeight: 900,
            border: '1px solid #FFFDF8',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          {m.symbol}
        </span>
      </div>

      <div
        style={{
          minWidth: 0,
          flex: 1,
          textAlign: align === 'left' ? 'left' : 'right',
          lineHeight: 1.15,
        }}
      >
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 800,
            color: '#203B32',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {name}
        </div>
        <div style={{ fontSize: 10, fontWeight: 700, color: m.dark }}>
          Về đích {finishedCount}/4
        </div>
      </div>

      <div
        style={{
          width: 30,
          height: 30,
          borderRadius: 8,
          background: active ? '#FFFDF8' : 'rgba(224, 212, 188, 0.55)',
          border: active ? '1.5px solid #C48A12' : '1px solid rgba(158, 130, 92, 0.4)',
          boxShadow: 'inset 0 1.5px 3px rgba(45, 34, 18, 0.14)',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
        }}
      >
        {dieValue ? (
          <img
            src={`/art/pieces/die-${dieValue}.webp`}
            alt={`Xúc xắc ${dieValue}`}
            style={{ width: 24, height: 24, objectFit: 'contain' }}
          />
        ) : active ? (
          <img
            src="/art/pieces/die-1.webp"
            alt="Chờ tung"
            style={{ width: 20, height: 20, objectFit: 'contain', opacity: 0.45 }}
          />
        ) : (
          <span style={{ fontSize: 11, color: m.main, opacity: 0.55 }}>{m.symbol}</span>
        )}
      </div>
    </div>
  );
};

export const CaNguaGameArtPrototype: React.FC = () => {
  const initialState = ((): DemoState => {
    if (typeof window === 'undefined') return 'wait_roll';
    const s = new URLSearchParams(window.location.search).get('state');
    if (s === 'legal_moves' || s === 'kick_preview' || s === 'crowded' || s === 'result') {
      return s;
    }
    return 'wait_roll';
  })();

  const [state, setState] = useState<DemoState>(initialState);
  const [reducedMotion, setReducedMotion] = useState(false);

  const isWait = state === 'wait_roll';
  const isLegal = state === 'legal_moves';
  const isKick = state === 'kick_preview';
  const isCrowded = state === 'crowded';
  const isResult = state === 'result';

  const horses = isCrowded ? CROWDED_HORSES : STANDARD_HORSES;
  const redDie = isWait ? null : isCrowded ? 4 : 6;

  return (
    <div
      data-motion={reducedMotion ? 'off' : 'full'}
      style={{
        minHeight: '100dvh',
        height: '100dvh',
        overflow: 'hidden',
        position: 'relative',
        backgroundColor: '#5B4027',
        backgroundImage: "url('/art/boards/wood-table-bg.jpg')",
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '6px 8px',
        boxSizing: 'border-box',
      }}
    >
      {/* Lớp làm dịu độ tương phản vân gỗ để bàn chơi sáng nổi bật */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(246, 236, 218, 0.24)',
          pointerEvents: 'none',
        }}
      />

      {/* Khung màn chơi gọn nhẹ — vừa trọn cả 360×740 và 390×844 KHÔNG CẦN CUỘN */}
      <div
        style={{
          position: 'relative',
          zIndex: 2,
          width: '100%',
          maxWidth: 382,
          display: 'grid',
          gap: 6,
        }}
      >
        {/* Tiêu đề thu gọn 1 dòng mảnh (32px) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 6,
            height: 32,
          }}
        >
          <button
            type="button"
            className="hoi-3d-chip-btn"
            style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }}
            onClick={() => setReducedMotion((v) => !v)}
          >
            {reducedMotion ? '⏸ Tĩnh' : '✨ Động'}
          </button>

          <div
            style={{
              padding: '3px 14px',
              borderRadius: 999,
              background: 'linear-gradient(180deg, #CF563C 0%, #A93822 100%)',
              border: '1.5px solid #F2CB69',
              boxShadow: '0 2px 0 #702112',
              color: '#FFFDF8',
              fontSize: 12,
              fontWeight: 900,
              letterSpacing: 0.4,
            }}
          >
            NGỰA VỀ HỘI
          </div>

          <button
            type="button"
            className="hoi-3d-chip-btn"
            style={{ minHeight: 28, padding: '0 8px', fontSize: 11 }}
            onClick={() => setState(isResult ? 'wait_roll' : 'result')}
          >
            🏆 Hạng
          </button>
        </div>

        {/* 2 thẻ người chơi TRÊN bàn (Xanh - Minh & Đỏ - Linh) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <CompactCornerPod
            name="Minh"
            avatar="owl"
            color="green"
            finishedCount={0}
            active={false}
            align="left"
          />
          <CompactCornerPod
            name="Linh (Bạn)"
            avatar="fox"
            color="red"
            finishedCount={1}
            active={true}
            dieValue={redDie}
            waitingRoll={isWait}
            align="right"
          />
        </div>

        {/* BÀN CỜ CÁ NGỰA — VIỀN GỖ MẢNH (5px), 56 Ô & 6 BẬC CHUỒNG RỘNG RÃI */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            aspectRatio: '1 / 1',
            padding: 5,
            boxSizing: 'border-box',
            borderRadius: 16,
            background: 'linear-gradient(145deg, #BA8E58 0%, #8E6435 100%)',
            border: '1.5px solid #6E4A24',
            boxShadow: '0 4px 0 #64431F, 0 10px 22px rgba(24, 15, 6, 0.36)',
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
              aria-label="Bàn Cờ Cá Ngựa Ngựa Về Hội"
            >
              <rect x="0" y="0" width="600" height="600" fill="#FAF5E8" />

              {/* 4 Bãi chờ bố trí ngược chiều kim đồng hồ: Đỏ (Trên-Trái), Xanh (Dưới-Trái), Vàng (Dưới-Phải), Lam (Trên-Phải) */}
              {(
                [
                  { c: 'red' as HorseColor, x: 0.4, y: 0.4 },
                  { c: 'blue' as HorseColor, x: 9.6, y: 0.4 },
                  { c: 'green' as HorseColor, x: 0.4, y: 9.6 },
                  { c: 'yellow' as HorseColor, x: 9.6, y: 9.6 },
                ]
              ).map(({ c, x, y }) => {
                const m = META[c];
                return (
                  <g key={`yd-${c}`}>
                    <rect
                      x={PAD + x * CELL}
                      y={PAD + y * CELL}
                      width={CELL * 5}
                      height={CELL * 5}
                      rx="16"
                      fill={m.soft}
                      stroke={m.main}
                      strokeWidth="2.4"
                    />
                    <text
                      x={PAD + (x + 2.5) * CELL}
                      y={PAD + (y + 0.68) * CELL}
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

              {/* 56 ô đường chạy có gờ nổi nhẹ */}
              {TRACK.map(([gx, gy], idx) => {
                const cx = toPx(gx);
                const cy = toPx(gy);
                let fill = '#FFFDF8';
                let stroke = '#C2B090';
                let text = '';
                if (idx === 0) { fill = META.red.main; stroke = META.red.dark; text = '★'; }
                else if (idx === 14) { fill = META.green.main; stroke = META.green.dark; text = '▲'; }
                else if (idx === 28) { fill = META.yellow.main; stroke = META.yellow.dark; text = '●'; }
                else if (idx === 42) { fill = META.blue.main; stroke = META.blue.dark; text = '◆'; }
                else if (idx === 55) { fill = META.red.soft; stroke = META.red.main; text = 'CỬA'; }
                else if (idx === 13) { fill = META.green.soft; stroke = META.green.main; text = 'CỬA'; }
                else if (idx === 27) { fill = META.yellow.soft; stroke = META.yellow.main; text = 'CỬA'; }
                else if (idx === 41) { fill = META.blue.soft; stroke = META.blue.main; text = 'CỬA'; }

                return (
                  <g key={`tr-${idx}`}>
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
                const m = META[c];
                return HOME[c].map(([gx, gy], i) => {
                  const cx = toPx(gx);
                  const cy = toPx(gy);
                  const rank = i + 1;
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

              {/* Đường đi nét đứt khi chọn nước ĐÁ ngựa của Minh (từ (8,3) qua (8,6) tới (11,6)) */}
              {isKick && (
                <polyline
                  points={`${toPx(8)},${toPx(3)} ${toPx(8)},${toPx(6)} ${toPx(11)},${toPx(6)}`}
                  fill="none"
                  stroke="#C8432B"
                  strokeWidth="4.5"
                  strokeDasharray="7 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </svg>

            {/* Lớp 2: Cúp trung tâm thu nhỏ gọn (6.4%) + Hiệu ứng đích + Quân ngựa căn ĐÚNG TÂM Ô */}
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
                  transform: 'translate(-50%, -50%)',
                  objectFit: 'contain',
                  filter: 'drop-shadow(0 1.5px 2px rgba(24,15,6,0.35))',
                }}
              />

              {/* Hiệu ứng đích ĐÁ NGỰA CỦA MINH (Trạng thái 3) */}
              {isKick && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${(toPx(11) / 600) * 100}%`,
                    top: `${(toPx(6) / 600) * 100}%`,
                    width: 44,
                    height: 44,
                    transform: 'translate(-50%, -50%)',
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
                      border: '2.5px solid #C8432B',
                      background: 'rgba(200, 67, 43, 0.24)',
                      boxShadow: '0 0 10px rgba(200, 67, 43, 0.6)',
                    }}
                  />
                  <img
                    src="/art/pieces/horse-red.webp"
                    alt="Bóng đích"
                    style={{
                      width: 24,
                      height: 24,
                      objectFit: 'contain',
                      opacity: 0.52,
                      transform: 'translate(-4px, -6px)',
                    }}
                  />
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
                    Đá ngựa của Minh
                  </span>
                </div>
              )}

              {/* Quân ngựa căn CHÂN ĐÚNG TÂM Ô, kích thước 24px gọn trong ô, số hiệu nằm ngay đế không che ô lân cận */}
              {horses.map((h) => {
                const m = META[h.color];
                const isHighlighted =
                  ((isLegal || isCrowded) && h.movable) || (isKick && h.id === 'r1');
                const isSelectedKick = isKick && h.id === 'r1';
                const isDimmed =
                  (isLegal && !h.movable) || (isKick && h.id !== 'r1' && !h.kickTarget);

                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      if (h.id === 'r1') setState('kick_preview');
                    }}
                    aria-label={`Ngựa ${m.label} số ${h.num}`}
                    style={{
                      position: 'absolute',
                      left: `${(toPx(h.gx) / 600) * 100}%`,
                      top: `${(toPx(h.gy) / 600) * 100}%`,
                      width: 44,
                      height: 44,
                      transform: 'translate(-50%, -50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: h.movable ? 'pointer' : 'default',
                      pointerEvents: h.movable ? 'auto' : 'none',
                      display: 'grid',
                      placeItems: 'center',
                      zIndex: isSelectedKick ? 45 : isHighlighted ? 30 : h.kickTarget ? 26 : 15,
                      opacity: isDimmed ? 0.78 : 1,
                    }}
                  >
                    {/* Vòng sáng dưới chân đúng tâm ô */}
                    {isHighlighted && (
                      <span
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '50%',
                          width: 26,
                          height: 26,
                          transform: 'translate(-50%, -50%)',
                          borderRadius: '50%',
                          border: isSelectedKick ? '2.5px solid #C8432B' : '2.5px solid #F2CB69',
                          background: isSelectedKick
                            ? 'rgba(242, 203, 105, 0.56)'
                            : 'rgba(242, 203, 105, 0.36)',
                          boxShadow: '0 0 8px rgba(242, 203, 105, 0.85)',
                        }}
                      />
                    )}

                    {/* Bóng chân mềm nằm ĐÚNG TÂM Ô */}
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '55%',
                        width: isSelectedKick ? 16 : 20,
                        height: isSelectedKick ? 6 : 7.5,
                        transform: 'translate(-50%, -50%)',
                        borderRadius: '50%',
                        background:
                          'radial-gradient(ellipse, rgba(24,15,6,0.44) 0%, rgba(24,15,6,0) 74%)',
                      }}
                    />

                    {/* Thân ngựa 24px gọn trong ô, chân đế căn đúng tâm ô */}
                    <img
                      src={m.sprite}
                      alt={`Ngựa ${m.label}`}
                      className={isHighlighted && !reducedMotion ? 'hoi-3d-pawn-bob' : undefined}
                      style={{
                        position: 'relative',
                        width: 24,
                        height: 24,
                        objectFit: 'contain',
                        transform: isSelectedKick
                          ? 'translateY(-5px) scale(1.1)'
                          : isHighlighted
                          ? 'translateY(-3px) scale(1.04)'
                          : 'translateY(-1px)',
                      }}
                    />

                    {/* Số hiệu nhỏ 11px đặt ngay chính giữa đế ngựa — KHÔNG che ô bên cạnh */}
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '68%',
                        transform: 'translate(-50%, -50%)',
                        width: 11,
                        height: 11,
                        borderRadius: '50%',
                        background: h.finished ? '#F2CB69' : '#FFFDF8',
                        border: `1.2px solid ${m.dark}`,
                        color: m.dark,
                        fontSize: 7.5,
                        fontWeight: 900,
                        display: 'grid',
                        placeItems: 'center',
                        lineHeight: 1,
                      }}
                    >
                      {h.finished ? '★' : h.num}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 2 thẻ người chơi DƯỚI bàn (Vàng - Phát & Lam - An) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          <CompactCornerPod
            name="Phát"
            avatar="lantern"
            color="yellow"
            finishedCount={0}
            active={false}
            align="left"
          />
          <CompactCornerPod
            name="An"
            avatar="teapot"
            color="blue"
            finishedCount={0}
            active={false}
            align="right"
          />
        </div>

        {/* 1 dòng trạng thái gọn + 1 nút hành động cao 48–50px (KHÔNG dùng khung hướng dẫn lớn) */}
        <div style={{ display: 'grid', gap: 5, paddingTop: 2 }}>
          <div
            style={{
              textAlign: 'center',
              fontSize: 13,
              fontWeight: 800,
              color: '#FFFDF8',
              textShadow: '0 1.5px 3px rgba(24, 15, 6, 0.72)',
              lineHeight: 1.2,
            }}
          >
            {isWait && 'Tới bạn tung'}
            {isLegal && 'Chọn ngựa để đi'}
            {isCrowded && 'Chọn ngựa để đi'}
            {isKick && 'Đá ngựa của Minh'}
            {isResult && 'Linh về đích đầu tiên!'}
          </div>

          {isWait && (
            <button
              type="button"
              className="btn btn-coral btn-block"
              style={{ minHeight: 50, fontSize: 15.5, fontWeight: 800 }}
              onClick={() => setState('legal_moves')}
            >
              🎲 Tung xúc xắc
            </button>
          )}

          {(isLegal || isCrowded) && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn btn-coral"
                style={{ minHeight: 48, fontSize: 13.5 }}
                onClick={() => setState('kick_preview')}
              >
                Chọn Đỏ #1
              </button>
              <button
                type="button"
                className="btn btn-brand"
                style={{ minHeight: 48, fontSize: 13.5 }}
                onClick={() => setState('wait_roll')}
              >
                Chọn Đỏ #2
              </button>
            </div>
          )}

          {isKick && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 6 }}>
              <button
                type="button"
                className="btn btn-coral"
                style={{ minHeight: 50, fontSize: 14.5, fontWeight: 800 }}
                onClick={() => setState('result')}
              >
                💥 Xác nhận đá
              </button>
              <button
                type="button"
                className="btn btn-paper"
                style={{ minHeight: 50, padding: '0 14px', fontSize: 13.5 }}
                onClick={() => setState('legal_moves')}
              >
                Đổi quân
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Popup Tổng kết & Huy hiệu thứ hạng */}
      {isResult && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(20, 14, 8, 0.62)',
            backdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            padding: 16,
            zIndex: 60,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 332,
              background: 'linear-gradient(180deg, #FFF7E4 0%, #F2DEC0 100%)',
              border: '3px solid #A47A46',
              borderRadius: 22,
              padding: '16px 14px 14px',
              boxShadow: '0 7px 0 #6D4B26, 0 16px 32px rgba(15, 10, 4, 0.55)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ textAlign: 'center' }}>
              <img
                src="/art/pieces/medal-1.webp"
                alt="Hạng nhất"
                style={{ width: 56, height: 56, objectFit: 'contain', margin: '0 auto' }}
              />
              <div style={{ fontSize: 18, fontWeight: 900, color: '#203B32', marginTop: 4 }}>
                Linh Về Đích Đầu Tiên!
              </div>
            </div>

            <div style={{ display: 'grid', gap: 7 }}>
              {[
                { rank: 1, name: 'Linh (Bạn)', avatar: 'fox' as AvatarId, stat: 'Về đích 4/4 · Đá 3 lần', medal: '/art/pieces/medal-1.webp', highlight: true },
                { rank: 2, name: 'Phát', avatar: 'lantern' as AvatarId, stat: 'Về đích 3/4 · Đá 1 lần', medal: '/art/pieces/medal-2.webp', highlight: false },
                { rank: 3, name: 'Minh', avatar: 'owl' as AvatarId, stat: 'Về đích 2/4 · Bị đá 2', medal: '/art/pieces/medal-3.webp', highlight: false },
              ].map((row) => (
                <div
                  key={row.rank}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 9,
                    padding: '7px 9px',
                    borderRadius: 14,
                    background: row.highlight ? '#FFFDF5' : 'rgba(255, 250, 238, 0.8)',
                    border: row.highlight ? '2px solid #DCA018' : '1.5px solid #D4BC96',
                  }}
                >
                  <img src={row.medal} alt={`Hạng ${row.rank}`} style={{ width: 32, height: 32, objectFit: 'contain' }} />
                  <PlayerAvatar avatarId={row.avatar} size={30} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 800, color: '#203B32' }}>{row.name}</div>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#6E563B' }}>{row.stat}</div>
                  </div>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                type="button"
                className="btn btn-coral"
                style={{ minHeight: 46, fontSize: 13.5 }}
                onClick={() => setState('wait_roll')}
              >
                Chơi ván mới
              </button>
              <button
                type="button"
                className="btn btn-paper"
                style={{ minHeight: 46, fontSize: 13.5 }}
                onClick={() => setState('wait_roll')}
              >
                Về sảnh
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
