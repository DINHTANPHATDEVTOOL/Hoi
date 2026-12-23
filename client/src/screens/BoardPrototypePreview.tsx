import React, { useState } from 'react';

type PreviewTab = 'ty-phu' | 'ca-ngua';

/* ============================================================================
   DỮ LIỆU MẪU CỜ TỶ PHÚ — PHỐ HỘI (BÀN SVG NHÌN TỪ TRÊN + SPRITE WEBP)
   ============================================================================ */

interface DemoTile {
  idx: number;
  l1: string;
  l2?: string;
  color?: string;
  icon?: string;
  price?: number;
  rent?: number;
  ownerColor?: string;
  houses?: number; // 1..4 = house, 5 = hotel
}

const TY_PHU_TILES: DemoTile[] = [
  { idx: 0, l1: 'XUẤT', l2: 'PHÁT', icon: '🚩' },
  { idx: 1, l1: 'Trà', l2: 'Đá', color: '#7A4B2A', price: 60, rent: 4, ownerColor: '#B9462E', houses: 2 },
  { idx: 2, l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { idx: 3, l1: 'Bánh', l2: 'Mì', color: '#7A4B2A', price: 60, rent: 4, ownerColor: '#B9462E', houses: 1 },
  { idx: 4, l1: 'Thuế', l2: '200', icon: '💸' },
  { idx: 5, l1: 'Ga', l2: 'Bắc', icon: '🚂', price: 200 },
  { idx: 6, l1: 'CF', l2: 'Vợt', color: '#4E94B8', price: 100, rent: 6 },
  { idx: 7, l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { idx: 8, l1: 'Sách', l2: 'Cũ', color: '#4E94B8', price: 100, rent: 6 },
  { idx: 9, l1: 'Bún', l2: 'Bò', color: '#4E94B8', price: 120, rent: 8, ownerColor: '#285847' },
  { idx: 10, l1: 'NHÀ', l2: 'GIAM', icon: '🔒' },
  { idx: 11, l1: 'Đèn', l2: 'Lồng', color: '#C44D7D', price: 140, rent: 10 },
  { idx: 12, l1: 'Điện', l2: 'Lực', icon: '⚡', price: 150 },
  { idx: 13, l1: 'Gốm', l2: 'Mộc', color: '#C44D7D', price: 140, rent: 10 },
  { idx: 14, l1: 'Vườn', l2: 'Hoa', color: '#C44D7D', price: 160, rent: 12 },
  { idx: 15, l1: 'Ga', l2: 'Chợ', icon: '🚂', price: 200 },
  { idx: 16, l1: 'Chợ', l2: 'Chiều', color: '#D97228', price: 180, rent: 14 },
  { idx: 17, l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { idx: 18, l1: 'Ốc', l2: 'Đêm', color: '#D97228', price: 180, rent: 14 },
  { idx: 19, l1: 'Bến', l2: 'Nước', color: '#D97228', price: 200, rent: 16 },
  { idx: 20, l1: 'ĐỖ', l2: 'XE', icon: '🅿️' },
  { idx: 21, l1: 'Thông', l2: 'Reo', color: '#B9382C', price: 220, rent: 18 },
  { idx: 22, l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { idx: 23, l1: 'Săn', l2: 'Mây', color: '#B9382C', price: 220, rent: 18, ownerColor: '#2F6C9E', houses: 5 },
  { idx: 24, l1: 'Quảng', l2: 'Trường', color: '#B9382C', price: 240, rent: 20 },
  { idx: 25, l1: 'Ga', l2: 'Thông', icon: '🚂', price: 200 },
  { idx: 26, l1: 'Bờ', l2: 'Kè', color: '#C79B16', price: 260, rent: 22 },
  { idx: 27, l1: 'Đi', l2: 'Bộ', color: '#C79B16', price: 260, rent: 22 },
  { idx: 28, l1: 'Nước', l2: 'Sạch', icon: '💧', price: 150 },
  { idx: 29, l1: 'Ánh', l2: 'Sao', color: '#C79B16', price: 280, rent: 24 },
  { idx: 30, l1: 'VÀO', l2: 'TÙ', icon: '🚔' },
  { idx: 31, l1: 'Home', l2: 'stay', color: '#286A48', price: 300, rent: 26 },
  { idx: 32, l1: 'Bằng', l2: 'Lăng', color: '#286A48', price: 300, rent: 26 },
  { idx: 33, l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { idx: 34, l1: 'Ven', l2: 'Hồ', color: '#286A48', price: 320, rent: 28 },
  { idx: 35, l1: 'Ga', l2: 'Cảng', icon: '🚂', price: 200 },
  { idx: 36, l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { idx: 37, l1: 'Bán', l2: 'Đảo', color: '#23447A', price: 350, rent: 35 },
  { idx: 38, l1: 'Thuế', l2: '100', icon: '💎' },
  { idx: 39, l1: 'Tháp', l2: 'Chuông', color: '#23447A', price: 400, rent: 50, ownerColor: '#C48A12', houses: 1 },
];

/** Tọa độ SVG (x, y, w, h) trên viewBox 600x600: góc 72px, cạnh 50.67px */
function getTyPhuRect(index: number): { x: number; y: number; w: number; h: number } {
  const CORNER = 72;
  const SIDE = (600 - CORNER * 2) / 9; // 50.6667
  if (index === 0) return { x: 600 - CORNER, y: 600 - CORNER, w: CORNER, h: CORNER };
  if (index < 10) return { x: 600 - CORNER - index * SIDE, y: 600 - CORNER, w: SIDE, h: CORNER };
  if (index === 10) return { x: 0, y: 600 - CORNER, w: CORNER, h: CORNER };
  if (index < 20) return { x: 0, y: 600 - CORNER - (index - 10) * SIDE, w: CORNER, h: SIDE };
  if (index === 20) return { x: 0, y: 0, w: CORNER, h: CORNER };
  if (index < 30) return { x: CORNER + (index - 21) * SIDE, y: 0, w: SIDE, h: CORNER };
  if (index === 30) return { x: 600 - CORNER, y: 0, w: CORNER, h: CORNER };
  return { x: 600 - CORNER, y: CORNER + (index - 31) * SIDE, w: CORNER, h: SIDE };
}

const DEMO_TP_TOKENS = [
  { id: 'p1', name: 'Linh', sprite: '/art/pieces/tp-phin.webp', space: 6, color: '#B9462E', cash: 1380 },
  { id: 'p2', name: 'Phát', sprite: '/art/pieces/tp-scooter.webp', space: 14, color: '#285847', cash: 1520 },
  { id: 'p3', name: 'Minh', sprite: '/art/pieces/tp-nonla.webp', space: 23, color: '#2F6C9E', cash: 1190 },
  { id: 'p4', name: 'An', sprite: '/art/pieces/tp-banhmi.webp', space: 39, color: '#C48A12', cash: 1440 },
];

/* ============================================================================
   DỮ LIỆU MẪU CỜ CÁ NGỰA — NGỰA VỀ HỘI (56 Ô + 6 BẬC CHUỒNG ĐÚNG LUẬT HỘI)
   ============================================================================ */

const CN_TRACK: Array<[number, number]> = [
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

type HorseColor = 'red' | 'blue' | 'yellow' | 'green';

const CN_HOME: Record<HorseColor, Array<[number, number]>> = {
  red: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]],
  blue: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]],
  yellow: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]],
  green: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]],
};

const CN_META: Record<HorseColor, { main: string; dark: string; soft: string; symbol: string; label: string; sprite: string }> = {
  red: { main: '#C4452C', dark: '#8A2816', soft: '#FBEAE6', symbol: '★', label: 'Đỏ', sprite: '/art/pieces/horse-red.webp' },
  blue: { main: '#2F6C9E', dark: '#1B466B', soft: '#E7F1FA', symbol: '◆', label: 'Lam', sprite: '/art/pieces/horse-blue.webp' },
  yellow: { main: '#C98E14', dark: '#8E6107', soft: '#FFF6DE', symbol: '●', label: 'Vàng', sprite: '/art/pieces/horse-yellow.webp' },
  green: { main: '#28604C', dark: '#173C2F', soft: '#EAF2EC', symbol: '▲', label: 'Xanh', sprite: '/art/pieces/horse-green.webp' },
};

const CN_CELL = 35.2;
const CN_PAD = 36;
const cnPx = (g: number) => CN_PAD + g * CN_CELL + CN_CELL / 2;

const DEMO_HORSES: Array<{
  id: string;
  color: HorseColor;
  num: number;
  gx: number;
  gy: number;
  selected?: boolean;
}> = [
  { id: 'r1', color: 'red', num: 1, gx: 8, gy: 3, selected: true }, // Đang chọn trên đường chạy
  { id: 'b1', color: 'blue', num: 1, gx: 11, gy: 8 },
  { id: 'y1', color: 'yellow', num: 1, gx: 7, gy: 10 }, // Đang leo bậc 4 trong chuồng Vàng
  { id: 'g1', color: 'green', num: 1, gx: 2, gy: 6 },
];

/** Ảnh xúc xắc WebP tách bóng mềm */
const DieSprite: React.FC<{ value: number; size?: number }> = ({ value, size = 34 }) => (
  <span
    style={{
      position: 'relative',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      width: size,
      height: size,
    }}
  >
    <span
      style={{
        position: 'absolute',
        bottom: -2,
        width: '82%',
        height: '26%',
        borderRadius: '50%',
        background: 'radial-gradient(ellipse, rgba(32,24,14,0.32) 0%, rgba(32,24,14,0) 72%)',
      }}
    />
    <img
      src={`/art/pieces/die-${value}.webp`}
      alt={`Xúc xắc ${value}`}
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

export const BoardPrototypePreview: React.FC = () => {
  const initialTab: PreviewTab =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('game') === 'ca-ngua'
      ? 'ca-ngua'
      : 'ty-phu';

  const [tab, setTab] = useState<PreviewTab>(initialTab);
  const [selectedSpace, setSelectedSpace] = useState<number>(6); // Mặc định chọn "CF Vợt"
  const [selectedHorseId, setSelectedHorseId] = useState<string>('r1');

  const selectedTile = TY_PHU_TILES[selectedSpace];

  return (
    <div
      style={{
        minHeight: '100dvh',
        background: '#FAF7F0',
        padding: '10px 10px 28px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
      }}
    >
      {/* Thanh chuyển 2 màn mẫu chuẩn 390px */}
      <div
        style={{
          width: '100%',
          maxWidth: 390,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          marginBottom: 10,
        }}
      >
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${tab === 'ty-phu' ? 'active' : ''}`}
            onClick={() => setTab('ty-phu')}
          >
            🏙️ Mẫu Cờ Tỷ Phú
          </button>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${tab === 'ca-ngua' ? 'active' : ''}`}
            onClick={() => setTab('ca-ngua')}
          >
            🐎 Mẫu Cờ Cá Ngựa
          </button>
        </div>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#68736C' }}>390px</span>
      </div>

      {/* =====================================================================
          MÀN MẪU 1: CỜ TỶ PHÚ — PHỐ HỘI (390px, BÀN NHÌN TỪ TRÊN + SPRITE WEBP)
         ===================================================================== */}
      {tab === 'ty-phu' && (
        <div style={{ width: '100%', maxWidth: 390, display: 'grid', gap: 10 }}>
          {/* Thanh tiêu đề lượt gọn nhẹ */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              background: '#FFFFFF',
              borderRadius: 14,
              border: '1px solid #DEDCD3',
            }}
          >
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#203B32' }}>
                Phố Hội · Lượt Linh (Bạn)
              </div>
              <div style={{ fontSize: 11.5, color: '#68736C' }}>
                1.380 ₫H · Đang đứng tại CF Vợt (#6)
              </div>
            </div>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center' }}>
              <DieSprite value={5} size={30} />
              <DieSprite value={3} size={30} />
            </div>
          </div>

          {/* Khung bàn giấy kem đặt trên gỗ sáng — NHÌN TỪ TRÊN XUỐNG */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '1 / 1',
              padding: 7,
              borderRadius: 20,
              background: 'linear-gradient(145deg, #DFC69D 0%, #C6A26E 100%)',
              border: '1.5px solid #9B7748',
              boxShadow: '0 8px 22px rgba(42, 30, 14, 0.16)',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                position: 'relative',
                width: '100%',
                height: '100%',
                borderRadius: 14,
                overflow: 'hidden',
                background: '#FAF7F0',
                boxShadow: 'inset 0 0 0 1.5px #285847',
              }}
            >
              {/* Lớp SVG bàn 40 ô + chữ & giá tiền render bằng code */}
              <svg
                viewBox="0 0 600 600"
                style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
                role="img"
                aria-label="Màn mẫu bàn Cờ Tỷ Phú Phố Hội"
              >
                {/* Cụm phố Việt thu nhỏ ở giữa bàn */}
                <defs>
                  <clipPath id="tp-center-clip">
                    <rect x="74" y="74" width="452" height="452" rx="10" />
                  </clipPath>
                  <radialGradient id="tp-plaza-fade" cx="50%" cy="50%" r="52%">
                    <stop offset="0%" stopColor="#FAF7F0" stopOpacity="0.82" />
                    <stop offset="65%" stopColor="#FAF7F0" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#203B32" stopOpacity="0.06" />
                  </radialGradient>
                </defs>
                <g clipPath="url(#tp-center-clip)">
                  <image
                    href="/art/boards/pho-hoi-center.jpg"
                    x="74"
                    y="74"
                    width="452"
                    height="452"
                    preserveAspectRatio="xMidYMid slice"
                  />
                  <rect x="74" y="74" width="452" height="452" fill="url(#tp-plaza-fade)" />
                </g>

                {/* Nhãn trung tâm Phố Hội gọn nhẹ */}
                <rect
                  x="212"
                  y="256"
                  width="176"
                  height="88"
                  rx="14"
                  fill="#FAF7F0"
                  fillOpacity="0.92"
                  stroke="#C9B796"
                  strokeWidth="1.5"
                />
                <text x="300" y="280" textAnchor="middle" fontSize="11" fontWeight="700" fill="#285847" letterSpacing="1.2">
                  HỘI · CLASSIC 40 Ô
                </text>
                <text x="300" y="309" textAnchor="middle" fontSize="24" fontWeight="800" fill="#203B32">
                  PHỐ HỘI
                </text>
                <text x="300" y="330" textAnchor="middle" fontSize="11" fontWeight="600" fill="#68736C">
                  Chạm ô để xem thẻ đất
                </text>

                {/* 40 ô SVG rõ nét */}
                {TY_PHU_TILES.map((t) => {
                  const r = getTyPhuRect(t.idx);
                  const isSelected = t.idx === selectedSpace;
                  const isCorner = t.idx % 10 === 0;
                  const isLeft = t.idx > 10 && t.idx < 20;
                  const isRight = t.idx > 30;
                  const isHorizontal = isLeft || isRight;

                  return (
                    <g
                      key={t.idx}
                      onClick={() => setSelectedSpace(t.idx)}
                      style={{ cursor: 'pointer' }}
                    >
                      <rect
                        x={r.x + 0.75}
                        y={r.y + 0.75}
                        width={r.w - 1.5}
                        height={r.h - 1.5}
                        rx={isCorner ? 6 : 3}
                        fill={isSelected ? '#FFF4D4' : isCorner ? '#F3EAD5' : '#FAF7F0'}
                        stroke={isSelected ? '#B9462E' : '#C8BFA8'}
                        strokeWidth={isSelected ? 3.2 : 1.2}
                      />

                      {/* Dải màu nhóm đất đặt sát phía trong bàn */}
                      {t.color && !isHorizontal && (
                        <rect
                          x={r.x + 2}
                          y={t.idx < 10 ? r.y + 2 : r.y + r.h - 14}
                          width={r.w - 4}
                          height={12}
                          rx={2}
                          fill={t.color}
                        />
                      )}
                      {t.color && isHorizontal && (
                        <rect
                          x={isLeft ? r.x + r.w - 14 : r.x + 2}
                          y={r.y + 2}
                          width={12}
                          height={r.h - 4}
                          rx={2}
                          fill={t.color}
                        />
                      )}

                      {/* Tên địa danh render bằng code — 2 dòng sắc nét, KHÔNG cắt chữ */}
                      <text
                        x={
                          isLeft && t.color
                            ? r.x + (r.w - 14) / 2
                            : isRight && t.color
                            ? r.x + 14 + (r.w - 14) / 2
                            : r.x + r.w / 2
                        }
                        y={
                          isCorner
                            ? r.y + r.h * 0.52
                            : t.idx < 10 && t.color
                            ? r.y + 29
                            : t.idx > 20 && t.idx < 30 && t.color
                            ? r.y + 19
                            : r.y + r.h * 0.44
                        }
                        textAnchor="middle"
                        fontSize={isCorner ? 11.5 : 10.2}
                        fontWeight="800"
                        fill="#203B32"
                      >
                        <tspan x={isLeft && t.color ? r.x + (r.w - 14) / 2 : isRight && t.color ? r.x + 14 + (r.w - 14) / 2 : r.x + r.w / 2}>
                          {t.l1}
                        </tspan>
                        {t.l2 && (
                          <tspan
                            x={isLeft && t.color ? r.x + (r.w - 14) / 2 : isRight && t.color ? r.x + 14 + (r.w - 14) / 2 : r.x + r.w / 2}
                            dy="11.5"
                          >
                            {t.l2}
                          </tspan>
                        )}
                      </text>

                      {/* Giá tiền render bằng code */}
                      {t.price && (
                        <text
                          x={
                            isLeft && t.color
                              ? r.x + (r.w - 14) / 2
                              : isRight && t.color
                              ? r.x + 14 + (r.w - 14) / 2
                              : r.x + r.w / 2
                          }
                          y={
                            t.idx < 10
                              ? r.y + r.h - 7
                              : t.idx > 20 && t.idx < 30
                              ? r.y + r.h - 19
                              : r.y + r.h - 6
                          }
                          textAnchor="middle"
                          fontSize="9"
                          fontWeight="700"
                          fill="#68736C"
                        >
                          {t.price}
                        </text>
                      )}

                      {/* Dải đánh dấu chủ sở hữu */}
                      {t.ownerColor && (
                        <circle
                          cx={r.x + (isRight ? r.w - 8 : 8)}
                          cy={r.y + 8}
                          r="4"
                          fill={t.ownerColor}
                          stroke="#FFFFFF"
                          strokeWidth="1.2"
                        />
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Lớp Sprite Nhà & Khách Sạn WebP nền trong suốt (tách bóng đổ nhẹ) */}
              <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
                {TY_PHU_TILES.filter((t) => t.houses && t.houses > 0).map((t) => {
                  const r = getTyPhuRect(t.idx);
                  const cx = ((r.x + r.w / 2) / 600) * 100;
                  const cy =
                    t.idx < 10
                      ? ((r.y + 7) / 600) * 100
                      : t.idx > 20 && t.idx < 30
                      ? ((r.y + r.h - 8) / 600) * 100
                      : ((r.y + r.h / 2) / 600) * 100;
                  const isHotel = t.houses === 5;
                  return (
                    <div
                      key={`bld-${t.idx}`}
                      style={{
                        position: 'absolute',
                        left: `${cx}%`,
                        top: `${cy}%`,
                        transform: 'translate(-50%, -55%)',
                        display: 'flex',
                        gap: 1,
                        alignItems: 'flex-end',
                      }}
                    >
                      {isHotel ? (
                        <img
                          src="/art/pieces/tp-hotel.webp"
                          alt="Khách sạn"
                          style={{
                            width: 22,
                            height: 22,
                            objectFit: 'contain',
                            filter: 'drop-shadow(0 2px 2px rgba(25,18,10,0.35))',
                          }}
                        />
                      ) : (
                        Array.from({ length: t.houses ?? 0 }).map((_, i) => (
                          <img
                            key={i}
                            src="/art/pieces/tp-house.webp"
                            alt="Nhà"
                            style={{
                              width: 15,
                              height: 15,
                              objectFit: 'contain',
                              filter: 'drop-shadow(0 1.5px 1.5px rgba(25,18,10,0.32))',
                            }}
                          />
                        ))
                      )}
                    </div>
                  );
                })}

                {/* 4 Quân cờ WebP nền trong suốt (28px, vùng chạm 44px, bóng chân tách riêng) */}
                {DEMO_TP_TOKENS.map((tk) => {
                  const r = getTyPhuRect(tk.space);
                  const cx = ((r.x + r.w / 2) / 600) * 100;
                  const cy = ((r.y + r.h / 2) / 600) * 100;
                  const isSel = tk.space === selectedSpace;
                  return (
                    <button
                      key={tk.id}
                      type="button"
                      onClick={() => setSelectedSpace(tk.space)}
                      aria-label={`Quân ${tk.name}`}
                      style={{
                        position: 'absolute',
                        left: `${cx}%`,
                        top: `${cy}%`,
                        width: 44,
                        height: 44,
                        transform: 'translate(-50%, -50%)',
                        background: 'transparent',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        pointerEvents: 'auto',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {/* Vòng chọn & bóng chân tách riêng dưới quân */}
                      {isSel && (
                        <span
                          style={{
                            position: 'absolute',
                            width: 34,
                            height: 34,
                            borderRadius: '50%',
                            border: '2.5px solid #B9462E',
                            background: 'rgba(242, 203, 105, 0.28)',
                          }}
                        />
                      )}
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 7,
                          width: 24,
                          height: 8,
                          borderRadius: '50%',
                          background:
                            'radial-gradient(ellipse, rgba(25,18,10,0.38) 0%, rgba(25,18,10,0) 74%)',
                        }}
                      />
                      <img
                        src={tk.sprite}
                        alt={tk.name}
                        style={{
                          position: 'relative',
                          width: 30,
                          height: 30,
                          objectFit: 'contain',
                          transform: isSel ? 'translateY(-3px)' : 'none',
                          transition: 'transform 0.2s ease',
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Thẻ tài sản đang chọn — rõ giá mua & tiền thuê */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 16,
              border: '1.5px solid #DEDCD3',
              overflow: 'hidden',
              boxShadow: '0 4px 14px rgba(32, 59, 50, 0.06)',
            }}
          >
            <div
              style={{
                background: selectedTile.color ?? '#285847',
                color: '#FAF7F0',
                padding: '7px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontWeight: 700,
                fontSize: 13.5,
              }}
            >
              <span>
                #{selectedTile.idx} · {selectedTile.l1} {selectedTile.l2 ?? ''}
              </span>
              {selectedTile.price && <span>Giá: {selectedTile.price} ₫H</span>}
            </div>
            <div
              style={{
                padding: '10px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontSize: 12.5,
                color: '#203B32',
              }}
            >
              <span>
                Tiền thuê cơ bản: <b>{selectedTile.rent ?? 0} ₫H</b> · Trạng thái:{' '}
                <b>{selectedTile.ownerColor ? 'Đã có chủ' : 'Chưa có chủ'}</b>
              </span>
            </div>
          </div>

          {/* Bảng hành động chính */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button type="button" className="btn btn-coral" style={{ minHeight: 46 }}>
              Mua đất ({selectedTile.price ?? 100} ₫H)
            </button>
            <button type="button" className="btn btn-paper" style={{ minHeight: 46 }}>
              Đưa ra đấu giá
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MÀN MẪU 2: CỜ CÁ NGỰA — NGỰA VỀ HỘI (390px, BÀN GỖ SVG + NGỰA WEBP)
         ===================================================================== */}
      {tab === 'ca-ngua' && (
        <div style={{ width: '100%', maxWidth: 390, display: 'grid', gap: 10 }}>
          {/* Thanh trạng thái lượt + xúc xắc WebP */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '8px 12px',
              background: '#FFFFFF',
              borderRadius: 14,
              border: '1px solid #DEDCD3',
            }}
          >
            <div>
              <div style={{ fontSize: 13.5, fontWeight: 800, color: '#203B32' }}>
                Ngựa Về Hội · Lượt Đỏ (Bạn)
              </div>
              <div style={{ fontSize: 11.5, color: '#68736C' }}>
                Vừa tung ra 6 — Chọn ngựa để đi &amp; được tung tiếp!
              </div>
            </div>
            <DieSprite value={6} size={34} />
          </div>

          {/* Bàn gỗ nhìn từ trên xuống — đúng 56 ô, cửa chuồng & 6 bậc chuồng HỘI */}
          <div
            style={{
              position: 'relative',
              width: '100%',
              aspectRatio: '1 / 1',
              borderRadius: 20,
              overflow: 'hidden',
              boxShadow: '0 8px 22px rgba(42, 30, 14, 0.16)',
            }}
          >
            <svg
              viewBox="0 0 600 600"
              style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
              role="img"
              aria-label="Màn mẫu bàn Cờ Cá Ngựa Ngựa Về Hội"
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
              {(
                [
                  { c: 'green' as HorseColor, x: 0.5, y: 0.5 },
                  { c: 'red' as HorseColor, x: 9.5, y: 0.5 },
                  { c: 'yellow' as HorseColor, x: 0.5, y: 9.5 },
                  { c: 'blue' as HorseColor, x: 9.5, y: 9.5 },
                ]
              ).map(({ c, x, y }) => {
                const m = CN_META[c];
                return (
                  <g key={`y-${c}`}>
                    <rect
                      x={CN_PAD + x * CN_CELL}
                      y={CN_PAD + y * CN_CELL}
                      width={CN_CELL * 5}
                      height={CN_CELL * 5}
                      rx="16"
                      fill={m.soft}
                      fillOpacity="0.88"
                      stroke={m.main}
                      strokeWidth="2.4"
                    />
                    <text
                      x={CN_PAD + (x + 2.5) * CN_CELL}
                      y={CN_PAD + (y + 0.72) * CN_CELL}
                      textAnchor="middle"
                      fontSize="12.5"
                      fontWeight="800"
                      fill={m.dark}
                    >
                      {m.symbol} BÃI {m.label.toUpperCase()}
                    </text>
                  </g>
                );
              })}

              {/* 56 ô đường chạy thoáng, rõ */}
              {CN_TRACK.map(([gx, gy], idx) => {
                const cx = cnPx(gx);
                const cy = cnPx(gy);
                let fill = '#FFFDF7';
                let stroke = '#B9A481';
                let text = '';
                if (idx === 0) { fill = CN_META.red.main; stroke = CN_META.red.dark; text = '★'; }
                else if (idx === 14) { fill = CN_META.blue.main; stroke = CN_META.blue.dark; text = '◆'; }
                else if (idx === 28) { fill = CN_META.yellow.main; stroke = CN_META.yellow.dark; text = '●'; }
                else if (idx === 42) { fill = CN_META.green.main; stroke = CN_META.green.dark; text = '▲'; }
                else if (idx === 55) { fill = CN_META.red.soft; stroke = CN_META.red.main; text = 'CỬA'; }
                else if (idx === 13) { fill = CN_META.blue.soft; stroke = CN_META.blue.main; text = 'CỬA'; }
                else if (idx === 27) { fill = CN_META.yellow.soft; stroke = CN_META.yellow.main; text = 'CỬA'; }
                else if (idx === 41) { fill = CN_META.green.soft; stroke = CN_META.green.main; text = 'CỬA'; }

                return (
                  <g key={`tr-${idx}`}>
                    <circle cx={cx} cy={cy} r="13.5" fill={fill} stroke={stroke} strokeWidth="1.8" />
                    {text && (
                      <text
                        x={cx}
                        y={cy + (text === 'CỬA' ? 2.8 : 4)}
                        textAnchor="middle"
                        fontSize={text === 'CỬA' ? 7.5 : 12}
                        fontWeight="800"
                        fill={text === 'CỬA' ? stroke : '#FFFFFF'}
                      >
                        {text}
                      </text>
                    )}
                  </g>
                );
              })}

              {/* 4 Chuồng 6 bậc đánh số lớn rõ ràng */}
              {(['red', 'blue', 'yellow', 'green'] as HorseColor[]).map((c) => {
                const m = CN_META[c];
                return CN_HOME[c].map(([gx, gy], i) => {
                  const cx = cnPx(gx);
                  const cy = cnPx(gy);
                  const rank = i + 1;
                  return (
                    <g key={`hm-${c}-${rank}`}>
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
              <circle cx={cnPx(7)} cy={cnPx(7)} r="19" fill="#285847" stroke="#F2CB69" strokeWidth="2.5" />
              <text x={cnPx(7)} y={cnPx(7) + 4} textAnchor="middle" fontSize="11" fontWeight="800" fill="#F2CB69">
                HỘI
              </text>

              {/* Đường nối nét đứt từ ngựa Đỏ #1 tới ô đích (tiến 6 ô: (8,3) -> (11,6)) */}
              {selectedHorseId === 'r1' && (
                <polyline
                  points={`${cnPx(8)},${cnPx(3)} ${cnPx(8)},${cnPx(6)} ${cnPx(11)},${cnPx(6)}`}
                  fill="none"
                  stroke="#B9462E"
                  strokeWidth="3.5"
                  strokeDasharray="6 5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.72"
                />
              )}
            </svg>

            {/* Lớp 4 tượng ngựa gỗ WebP + bóng chân mềm tách riêng + bóng quân tại đích */}
            <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
              {/* Bóng quân mờ (ghost) tại ô đích (11,6) */}
              {selectedHorseId === 'r1' && (
                <div
                  style={{
                    position: 'absolute',
                    left: `${(cnPx(11) / 600) * 100}%`,
                    top: `${(cnPx(6) / 600) * 100}%`,
                    width: 44,
                    height: 44,
                    transform: 'translate(-50%, -50%)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <span
                    style={{
                      position: 'absolute',
                      width: 30,
                      height: 30,
                      borderRadius: '50%',
                      border: '2.5px dashed #B9462E',
                      background: 'rgba(242, 203, 105, 0.3)',
                    }}
                  />
                  <img
                    src="/art/pieces/horse-red.webp"
                    alt="Vị trí đích"
                    style={{
                      width: 28,
                      height: 28,
                      objectFit: 'contain',
                      opacity: 0.45,
                      transform: 'translateY(-4px)',
                    }}
                  />
                </div>
              )}

              {/* 4 quân ngựa gỗ WebP nền trong suốt (vùng chạm 44px, bóng chân tách riêng) */}
              {DEMO_HORSES.map((h) => {
                const m = CN_META[h.color];
                const isSel = h.id === selectedHorseId;
                return (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => setSelectedHorseId(h.id)}
                    aria-label={`Ngựa ${m.label} số ${h.num}`}
                    style={{
                      position: 'absolute',
                      left: `${(cnPx(h.gx) / 600) * 100}%`,
                      top: `${(cnPx(h.gy) / 600) * 100}%`,
                      width: 44,
                      height: 44,
                      transform: 'translate(-50%, -50%)',
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      pointerEvents: 'auto',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {/* Vòng chọn phát sáng dưới chân ngựa */}
                    {isSel && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 5,
                          width: 34,
                          height: 16,
                          borderRadius: '50%',
                          border: '2.5px solid #B9462E',
                          background: 'rgba(242, 203, 105, 0.42)',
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

                    {/* Tượng ngựa gỗ WebP trong suốt (32px) */}
                    <img
                      src={m.sprite}
                      alt={`Ngựa ${m.label}`}
                      style={{
                        position: 'relative',
                        width: 32,
                        height: 32,
                        objectFit: 'contain',
                        transform: isSel ? 'translateY(-5px) scale(1.06)' : 'translateY(-2px)',
                        transition: 'transform 0.2s ease',
                      }}
                    />

                    {/* Huy hiệu số nhỏ góc chân đế */}
                    <span
                      style={{
                        position: 'absolute',
                        right: 6,
                        bottom: 6,
                        width: 14,
                        height: 14,
                        borderRadius: '50%',
                        background: '#FFFDF8',
                        border: `1.5px solid ${m.dark}`,
                        color: m.dark,
                        fontSize: 9,
                        fontWeight: 900,
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      {h.num}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Bảng hành động xác nhận nước đi */}
          <div
            style={{
              background: '#FFFFFF',
              borderRadius: 14,
              border: '1px solid #DEDCD3',
              padding: '9px 12px',
              fontSize: 12.5,
              color: '#203B32',
            }}
          >
            Đang chọn <b>Ngựa Đỏ #1</b>: Tiến 6 ô tới ô góc phải (an toàn).
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
            <button type="button" className="btn btn-coral" style={{ minHeight: 46 }}>
              Xác nhận đi Ngựa Đỏ #1
            </button>
            <button type="button" className="btn btn-paper" style={{ minHeight: 46, padding: '0 14px' }}>
              Đổi quân
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
