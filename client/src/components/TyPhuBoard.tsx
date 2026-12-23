import React, { useState } from 'react';
import { Dice3D } from './Dice3D';

export interface TyPhuPlayerView {
  playerId: string;
  token: string;
  cash: number;
  position: number;
  jailState: 'FREE' | 'VISITING' | 'IN_JAIL';
  jailTurns: number;
  bankrupt: boolean;
}

export interface OwnedAssetView {
  spaceIndex: number;
  ownerId: string;
  mortgaged: boolean;
  level: number;
}

interface Props {
  players: Record<string, TyPhuPlayerView>;
  playerOrder: string[];
  playerNames: Record<string, string>;
  assets: Record<number, OwnedAssetView>;
  activePlayerId: string | null;
  myPlayerId: string;
  selectedSpace: number | null;
  onSelectSpace: (index: number) => void;
  lastDice?: [number, number] | null;
  turnId?: string | number | null;
}

const TOKEN_SPRITE: Record<string, string> = {
  phin: '/art/pieces/tp-phin.webp',
  scooter: '/art/pieces/tp-scooter.webp',
  nonla: '/art/pieces/tp-nonla.webp',
  banhmi: '/art/pieces/tp-banhmi.webp',
  dep: '/art/pieces/tp-dep.webp',
  vali: '/art/pieces/tp-vali.webp',
};

const PLAYER_BADGE_COLORS = ['#B9462E', '#285847', '#2F6C9E', '#C48A12', '#7A4E8C', '#C44D7D'];

/** 40 ô Phố Hội: chữ & giá render bằng SVG code sắc nét, không bao giờ cắt chữ */
const SPACE_TILES: Array<{ l1: string; l2?: string; color?: string; price?: number }> = [
  { l1: 'XUẤT', l2: 'PHÁT' },
  { l1: 'Trà', l2: 'Đá', color: '#7A4B2A', price: 60 },
  { l1: 'Quỹ', l2: 'CĐ' },
  { l1: 'Bánh', l2: 'Mì', color: '#7A4B2A', price: 60 },
  { l1: 'Thuế', l2: '200' },
  { l1: 'Ga', l2: 'Bắc', price: 200 },
  { l1: 'CF', l2: 'Vợt', color: '#4E94B8', price: 100 },
  { l1: 'Cơ', l2: 'Hội' },
  { l1: 'Sách', l2: 'Cũ', color: '#4E94B8', price: 100 },
  { l1: 'Bún', l2: 'Bò', color: '#4E94B8', price: 120 },
  { l1: 'NHÀ', l2: 'GIAM' },
  { l1: 'Đèn', l2: 'Lồng', color: '#C44D7D', price: 140 },
  { l1: 'Điện', l2: 'Lực', price: 150 },
  { l1: 'Gốm', l2: 'Mộc', color: '#C44D7D', price: 140 },
  { l1: 'Vườn', l2: 'Hoa', color: '#C44D7D', price: 160 },
  { l1: 'Ga', l2: 'Chợ', price: 200 },
  { l1: 'Chợ', l2: 'Chiều', color: '#D97228', price: 180 },
  { l1: 'Quỹ', l2: 'CĐ' },
  { l1: 'Ốc', l2: 'Đêm', color: '#D97228', price: 180 },
  { l1: 'Bến', l2: 'Nước', color: '#D97228', price: 200 },
  { l1: 'ĐỖ', l2: 'XE' },
  { l1: 'Thông', l2: 'Reo', color: '#B9382C', price: 220 },
  { l1: 'Cơ', l2: 'Hội' },
  { l1: 'Săn', l2: 'Mây', color: '#B9382C', price: 220 },
  { l1: 'Quảng', l2: 'Trường', color: '#B9382C', price: 240 },
  { l1: 'Ga', l2: 'Thông', price: 200 },
  { l1: 'Bờ', l2: 'Kè', color: '#C79B16', price: 260 },
  { l1: 'Đi', l2: 'Bộ', color: '#C79B16', price: 260 },
  { l1: 'Nước', l2: 'Sạch', price: 150 },
  { l1: 'Ánh', l2: 'Sao', color: '#C79B16', price: 280 },
  { l1: 'VÀO', l2: 'TÙ' },
  { l1: 'Home', l2: 'stay', color: '#286A48', price: 300 },
  { l1: 'Bằng', l2: 'Lăng', color: '#286A48', price: 300 },
  { l1: 'Quỹ', l2: 'CĐ' },
  { l1: 'Ven', l2: 'Hồ', color: '#286A48', price: 320 },
  { l1: 'Ga', l2: 'Cảng', price: 200 },
  { l1: 'Cơ', l2: 'Hội' },
  { l1: 'Bán', l2: 'Đảo', color: '#23447A', price: 350 },
  { l1: 'Thuế', l2: '100' },
  { l1: 'Tháp', l2: 'Chuông', color: '#23447A', price: 400 },
];

/** Tọa độ SVG (x, y, w, h) trên viewBox 600x600: góc 72px, cạnh 50.67px */
function getTyPhuRect(index: number): { x: number; y: number; w: number; h: number } {
  const CORNER = 72;
  const SIDE = (600 - CORNER * 2) / 9;
  if (index === 0) return { x: 600 - CORNER, y: 600 - CORNER, w: CORNER, h: CORNER };
  if (index < 10) return { x: 600 - CORNER - index * SIDE, y: 600 - CORNER, w: SIDE, h: CORNER };
  if (index === 10) return { x: 0, y: 600 - CORNER, w: CORNER, h: CORNER };
  if (index < 20) return { x: 0, y: 600 - CORNER - (index - 10) * SIDE, w: CORNER, h: SIDE };
  if (index === 20) return { x: 0, y: 0, w: CORNER, h: CORNER };
  if (index < 30) return { x: CORNER + (index - 21) * SIDE, y: 0, w: SIDE, h: CORNER };
  if (index === 30) return { x: 600 - CORNER, y: 0, w: CORNER, h: CORNER };
  return { x: 600 - CORNER, y: CORNER + (index - 31) * SIDE, w: CORNER, h: SIDE };
}

export const TyPhuBoard: React.FC<Props> = ({
  players,
  playerOrder,
  playerNames,
  assets,
  activePlayerId,
  myPlayerId,
  selectedSpace,
  onSelectSpace,
  lastDice,
  turnId,
}) => {
  const [zoom, setZoom] = useState(1);

  const colorByOwner = new Map<string, string>();
  playerOrder.forEach((pid, idx) => {
    colorByOwner.set(pid, PLAYER_BADGE_COLORS[idx % PLAYER_BADGE_COLORS.length]);
  });

  const playersBySpace = new Map<number, TyPhuPlayerView[]>();
  for (const pid of playerOrder) {
    const p = players[pid];
    if (!p || p.bankrupt) continue;
    const arr = playersBySpace.get(p.position) ?? [];
    arr.push(p);
    playersBySpace.set(p.position, arr);
  }

  const myPos = players[myPlayerId]?.position ?? 0;
  const activePos = activePlayerId ? players[activePlayerId]?.position ?? null : null;

  return (
    <div
      className="hoi-3d-stage"
      style={{
        overflow: zoom > 1 ? 'auto' : 'hidden',
        WebkitOverflowScrolling: 'touch',
        background: 'linear-gradient(145deg, #E2CBA2 0%, #CAA774 100%)',
        border: '1.5px solid #A17D4D',
        padding: 6,
      }}
    >
      {/* Thanh thu phóng & Về quân nổi gọn trên góc bàn */}
      <div className="hoi-3d-floating-bar">
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            style={{ minHeight: 36, minWidth: 36, fontSize: 15 }}
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Thu nhỏ bàn cờ"
          >
            −
          </button>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            style={{ minHeight: 36, minWidth: 36, fontSize: 15 }}
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
            aria-label="Phóng to bàn cờ"
          >
            +
          </button>
        </div>

        <button
          type="button"
          className="hoi-3d-chip-btn"
          style={{ minHeight: 36, padding: '0 12px', fontSize: 12.5 }}
          onClick={() => onSelectSpace(myPos)}
        >
          📍 Ô #{myPos}
        </button>
      </div>

      {/* Bàn cờ thật thu nhỏ nhìn từ trên xuống (SVG + WebP sprites tách bóng) */}
      <div
        className="hoi-3d-plane"
        style={{
          width: zoom > 1 ? `${zoom * 100}%` : undefined,
          margin: '0 auto',
          borderRadius: 14,
          overflow: 'hidden',
          background: '#FAF7F0',
          boxShadow: 'inset 0 0 0 1.5px #285847, 0 6px 18px rgba(42, 30, 14, 0.18)',
        }}
      >
        <svg
          viewBox="0 0 600 600"
          style={{ width: '100%', height: '100%', display: 'block', userSelect: 'none' }}
          role="img"
          aria-label="Bàn Cờ Tỷ Phú Phố Hội 40 ô"
        >
          <defs>
            <clipPath id="tp-live-center-clip">
              <rect x="74" y="74" width="452" height="452" rx="10" />
            </clipPath>
            <radialGradient id="tp-live-plaza-fade" cx="50%" cy="50%" r="52%">
              <stop offset="0%" stopColor="#FAF7F0" stopOpacity="0.82" />
              <stop offset="65%" stopColor="#FAF7F0" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#203B32" stopOpacity="0.06" />
            </radialGradient>
          </defs>

          {/* Cụm phố Việt thu nhỏ vẽ tay dịu nhẹ để ưu tiên rõ quân cờ và 40 ô xung quanh */}
          <g clipPath="url(#tp-live-center-clip)">
            <image
              href="/art/boards/pho-hoi-center.jpg"
              x="74"
              y="74"
              width="452"
              height="452"
              preserveAspectRatio="xMidYMid slice"
              opacity="0.38"
            />
            <rect x="74" y="74" width="452" height="452" fill="#FAF7F0" fillOpacity="0.46" />
            <rect x="74" y="74" width="452" height="452" fill="url(#tp-live-plaza-fade)" />
          </g>

          {/* Nhãn trung tâm Phố Hội */}
          <rect
            x="212"
            y="252"
            width="176"
            height="92"
            rx="14"
            fill="#FAF7F0"
            fillOpacity="0.92"
            stroke="#C9B796"
            strokeWidth="1.5"
          />
          <text
            x="300"
            y="276"
            textAnchor="middle"
            fontSize="11"
            fontWeight="700"
            fill="#285847"
            letterSpacing="1.2"
          >
            HỘI · CLASSIC 40 Ô
          </text>
          <text x="300" y="305" textAnchor="middle" fontSize="24" fontWeight="800" fill="#203B32">
            PHỐ HỘI
          </text>
          <text x="300" y="328" textAnchor="middle" fontSize="11" fontWeight="600" fill="#68736C">
            Chạm ô để xem thẻ đất
          </text>

          {/* 40 ô bàn cờ vẽ bằng SVG + chữ & số tiền render bằng code */}
          {SPACE_TILES.map((t, idx) => {
            const r = getTyPhuRect(idx);
            const asset = assets[idx];
            const ownerColor = asset ? colorByOwner.get(asset.ownerId) : undefined;
            const isSelected = idx === selectedSpace;
            const isActiveSpace = idx === activePos;
            const isCorner = idx % 10 === 0;
            const isLeft = idx > 10 && idx < 20;
            const isRight = idx > 30;
            const isHorizontal = isLeft || isRight;

            const textX =
              isLeft && t.color
                ? r.x + (r.w - 14) / 2
                : isRight && t.color
                ? r.x + 14 + (r.w - 14) / 2
                : r.x + r.w / 2;

            return (
              <g
                key={idx}
                onClick={() => onSelectSpace(idx)}
                style={{ cursor: 'pointer' }}
              >
                <rect
                  x={r.x + 0.75}
                  y={r.y + 0.75}
                  width={r.w - 1.5}
                  height={r.h - 1.5}
                  rx={isCorner ? 6 : 3}
                  fill={
                    asset?.mortgaged
                      ? '#E6E0D3'
                      : isSelected
                      ? '#FFF0C2'
                      : isActiveSpace
                      ? '#FDF3DC'
                      : isCorner
                      ? '#F3EAD5'
                      : '#FAF7F0'
                  }
                  stroke={isSelected ? '#B9462E' : isActiveSpace ? '#2E7059' : '#C8BFA8'}
                  strokeWidth={isSelected ? 3.5 : isActiveSpace ? 2.6 : 1.2}
                />

                {/* Dải màu nhóm đất sát phía trong bàn */}
                {t.color && !isHorizontal && (
                  <rect
                    x={r.x + 2}
                    y={idx < 10 ? r.y + 2 : r.y + r.h - 14}
                    width={r.w - 4}
                    height={12}
                    rx={2}
                    fill={t.color}
                    opacity={asset?.mortgaged ? 0.4 : 1}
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
                    opacity={asset?.mortgaged ? 0.4 : 1}
                  />
                )}

                {/* Tên địa danh 2 dòng sắc nét */}
                <text
                  x={textX}
                  y={
                    isCorner
                      ? r.y + r.h * 0.52
                      : idx < 10 && t.color
                      ? r.y + 29
                      : idx > 20 && idx < 30 && t.color
                      ? r.y + 19
                      : r.y + r.h * 0.44
                  }
                  textAnchor="middle"
                  fontSize={isCorner ? 11.5 : 10.2}
                  fontWeight="800"
                  fill={asset?.mortgaged ? '#8A8376' : '#203B32'}
                >
                  <tspan x={textX}>{t.l1}</tspan>
                  {t.l2 && (
                    <tspan x={textX} dy="11.5">
                      {t.l2}
                    </tspan>
                  )}
                </text>

                {/* Giá tiền render bằng code */}
                {t.price && (
                  <text
                    x={textX}
                    y={
                      idx < 10
                        ? r.y + r.h - 7
                        : idx > 20 && idx < 30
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

                {/* Chấm màu chủ sở hữu */}
                {ownerColor && (
                  <circle
                    cx={r.x + (isRight ? r.w - 8 : 8)}
                    cy={r.y + 8}
                    r="4.2"
                    fill={ownerColor}
                    stroke="#FFFFFF"
                    strokeWidth="1.2"
                  />
                )}
              </g>
            );
          })}
        </svg>

        {/* Lớp Sprite Nhà, Khách Sạn, Xúc Xắc & Quân Cờ WebP nền trong suốt */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {/* Xúc xắc gỗ ngà trên sân trung tâm khi vừa tung */}
          {Array.isArray(lastDice) && (
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '66%',
                transform: 'translate(-50%, -50%)',
              }}
            >
              <Dice3D values={lastDice} rollKey={turnId} size={24} compact />
            </div>
          )}

          {/* Nhà & Khách sạn WebP trên ô đã xây */}
          {Object.values(assets)
            .filter((a) => a.level > 0)
            .map((a) => {
              const r = getTyPhuRect(a.spaceIndex);
              const cx = ((r.x + r.w / 2) / 600) * 100;
              const cy =
                a.spaceIndex < 10
                  ? ((r.y + 7) / 600) * 100
                  : a.spaceIndex > 20 && a.spaceIndex < 30
                  ? ((r.y + r.h - 8) / 600) * 100
                  : ((r.y + r.h / 2) / 600) * 100;
              const isHotel = a.level === 5;
              return (
                <div
                  key={`bld-${a.spaceIndex}`}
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
                        width: 20,
                        height: 20,
                        objectFit: 'contain',
                        filter: 'drop-shadow(0 2px 2px rgba(25,18,10,0.35))',
                      }}
                    />
                  ) : (
                    Array.from({ length: a.level }).map((_, i) => (
                      <img
                        key={i}
                        src="/art/pieces/tp-house.webp"
                        alt="Nhà"
                        style={{
                          width: 14,
                          height: 14,
                          objectFit: 'contain',
                          filter: 'drop-shadow(0 1.5px 1.5px rgba(25,18,10,0.32))',
                        }}
                      />
                    ))
                  )}
                </div>
              );
            })}

          {/* Quân cờ người chơi WebP (28px, vùng chạm 44px, tách bóng chân mềm) */}
          {playerOrder.map((pid) => {
            const p = players[pid];
            if (!p || p.bankrupt) return null;
            const r = getTyPhuRect(p.position);
            const occupants = playersBySpace.get(p.position) ?? [p];
            const slotIdx = Math.max(0, occupants.findIndex((o) => o.playerId === pid));
            const offsetX = occupants.length > 1 ? ((slotIdx % 2) - 0.5) * 3.2 : 0;
            const offsetY = occupants.length > 2 ? (Math.floor(slotIdx / 2) - 0.5) * 3.2 : 0;

            const leftPct = ((r.x + r.w / 2) / 600) * 100 + offsetX;
            const topPct = ((r.y + r.h / 2) / 600) * 100 + offsetY;
            const isActive = pid === activePlayerId;
            const sprite = TOKEN_SPRITE[p.token] ?? '/art/pieces/tp-phin.webp';

            return (
              <button
                key={pid}
                type="button"
                onClick={() => onSelectSpace(p.position)}
                aria-label={`Quân của ${playerNames[pid] ?? 'người chơi'}`}
                style={{
                  position: 'absolute',
                  left: `${leftPct}%`,
                  top: `${topPct}%`,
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
                  zIndex: isActive ? 30 : 15,
                  transition: 'left 0.36s cubic-bezier(0.22,1,0.36,1), top 0.36s cubic-bezier(0.22,1,0.36,1)',
                }}
              >
                {isActive && (
                  <span
                    style={{
                      position: 'absolute',
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      border: '2.5px solid #B9462E',
                      background: 'rgba(242, 203, 105, 0.32)',
                    }}
                  />
                )}
                <span
                  style={{
                    position: 'absolute',
                    bottom: 7,
                    width: 22,
                    height: 8,
                    borderRadius: '50%',
                    background:
                      'radial-gradient(ellipse, rgba(25,18,10,0.38) 0%, rgba(25,18,10,0) 74%)',
                  }}
                />
                <img
                  src={sprite}
                  alt={p.token}
                  style={{
                    position: 'relative',
                    width: 32,
                    height: 32,
                    objectFit: 'contain',
                    transform: isActive ? 'translateY(-4px) scale(1.1)' : 'none',
                    filter: 'drop-shadow(0 2px 3px rgba(25,18,10,0.34))',
                    transition: 'transform 0.2s ease',
                  }}
                />
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
