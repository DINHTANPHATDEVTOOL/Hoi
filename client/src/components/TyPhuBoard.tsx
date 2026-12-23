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

const TOKEN_EMOJI: Record<string, string> = {
  phin: '☕',
  scooter: '🛵',
  nonla: '👒',
  banhmi: '🥖',
  dep: '🩴',
  vali: '🧳',
};

const PLAYER_BADGE_COLORS = ['#C4452C', '#285847', '#2F6C9E', '#C48A12', '#7A4E8C', '#C44D7D'];

/** 40 ô Phố Hội với tên 2 dòng ngắn gọn, KHÔNG BAO GIỜ BỊ CẮT CHỮ */
const SPACE_TILES: Array<{ l1: string; l2?: string; color?: string; icon?: string; price?: number }> = [
  { l1: 'XUẤT', l2: 'PHÁT', icon: '🚩' },
  { l1: 'Trà', l2: 'Đá', color: '#7A4B2A', price: 60 },
  { l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { l1: 'Bánh', l2: 'Mì', color: '#7A4B2A', price: 60 },
  { l1: 'Thuế', l2: '200', icon: '💸' },
  { l1: 'Ga', l2: 'Bắc', icon: '🚂', price: 200 },
  { l1: 'CF', l2: 'Vợt', color: '#4E94B8', price: 100 },
  { l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { l1: 'Sách', l2: 'Cũ', color: '#4E94B8', price: 100 },
  { l1: 'Bún', l2: 'Bò', color: '#4E94B8', price: 120 },
  { l1: 'NHÀ', l2: 'GIAM', icon: '🔒' },
  { l1: 'Đèn', l2: 'Lồng', color: '#C44D7D', price: 140 },
  { l1: 'Điện', l2: 'Lực', icon: '⚡', price: 150 },
  { l1: 'Gốm', l2: 'Mộc', color: '#C44D7D', price: 140 },
  { l1: 'Vườn', l2: 'Hoa', color: '#C44D7D', price: 160 },
  { l1: 'Ga', l2: 'Chợ', icon: '🚂', price: 200 },
  { l1: 'Chợ', l2: 'Chiều', color: '#D97228', price: 180 },
  { l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { l1: 'Ốc', l2: 'Đêm', color: '#D97228', price: 180 },
  { l1: 'Bến', l2: 'Nước', color: '#D97228', price: 200 },
  { l1: 'ĐỖ', l2: 'XE', icon: '🅿️' },
  { l1: 'Thông', l2: 'Reo', color: '#B9382C', price: 220 },
  { l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { l1: 'Săn', l2: 'Mây', color: '#B9382C', price: 220 },
  { l1: 'Quảng', l2: 'Trường', color: '#B9382C', price: 240 },
  { l1: 'Ga', l2: 'Thông', icon: '🚂', price: 200 },
  { l1: 'Bờ', l2: 'Kè', color: '#C79B16', price: 260 },
  { l1: 'Phố', l2: 'Đi Bộ', color: '#C79B16', price: 260 },
  { l1: 'Nước', l2: 'Sạch', icon: '💧', price: 150 },
  { l1: 'Ánh', l2: 'Sao', color: '#C79B16', price: 280 },
  { l1: 'VÀO', l2: 'TÙ', icon: '🚔' },
  { l1: 'Home', l2: 'stay', color: '#286A48', price: 300 },
  { l1: 'Bằng', l2: 'Lăng', color: '#286A48', price: 300 },
  { l1: 'Quỹ', l2: 'CĐ', icon: '📦' },
  { l1: 'Ven', l2: 'Hồ', color: '#286A48', price: 320 },
  { l1: 'Ga', l2: 'Cảng', icon: '🚂', price: 200 },
  { l1: 'Cơ', l2: 'Hội', icon: '❓' },
  { l1: 'Bán', l2: 'Đảo', color: '#23447A', price: 350 },
  { l1: 'Thuế', l2: '100', icon: '💎' },
  { l1: 'Tháp', l2: 'Chuông', color: '#23447A', price: 400 },
];

/** Tọa độ (col, row) trên lưới 11x11 cho 40 ô Cờ Tỷ Phú */
function getGridCoord(index: number): [number, number] {
  if (index <= 10) return [10 - index, 10];
  if (index <= 20) return [0, 10 - (index - 10)];
  if (index <= 30) return [index - 20, 0];
  return [10, index - 30];
}

/** Tòa nhà 3D thu nhỏ (Nhà xanh 1-4 cấp hoặc Khách sạn đỏ gạch cấp 5) */
const MiniBuilding3D: React.FC<{ isHotel: boolean; is3D: boolean }> = ({ isHotel, is3D }) => (
  <span
    style={{
      display: 'inline-block',
      width: isHotel ? 11 : 6.5,
      height: isHotel ? 9 : 6.5,
      borderRadius: isHotel ? '3px 3px 1.5px 1.5px' : '2px 2px 1px 1px',
      background: isHotel
        ? 'linear-gradient(180deg, #E85D3F 0%, #9E2C18 100%)'
        : 'linear-gradient(180deg, #43A86E 0%, #1F6B40 100%)',
      border: isHotel ? '1px solid #F2CB69' : '1px solid #FFFFFF',
      boxShadow: is3D
        ? '0 2px 0 rgba(20, 30, 22, 0.55), 0 3px 4px rgba(0,0,0,0.35)'
        : '0 1px 1px rgba(0,0,0,0.3)',
      transform: is3D ? 'translateZ(6px) rotateX(-20deg)' : 'none',
    }}
  />
);

export const TyPhuBoard: React.FC<Props> = ({
  players,
  playerOrder,
  assets,
  activePlayerId,
  myPlayerId,
  selectedSpace,
  onSelectSpace,
  lastDice,
  turnId,
}) => {
  const [is3D, setIs3D] = useState(true);
  const [yaw, setYaw] = useState(0);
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
  const tiltX = is3D ? 22 : 0;
  const boardTransform = is3D
    ? `scale(0.96) rotateX(${tiltX}deg) rotateZ(${yaw}deg)`
    : `scale(1) rotateX(0deg) rotateZ(${yaw}deg)`;

  return (
    <div
      className="hoi-3d-stage"
      style={{
        overflow: zoom > 1 ? 'auto' : 'hidden',
        WebkitOverflowScrolling: 'touch',
      }}
    >
      {/* Thanh điều khiển góc máy nổi gọn trên góc bàn (không ăn chiều cao) */}
      <div className="hoi-3d-floating-bar">
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${is3D ? 'active' : ''}`}
            onClick={() => setIs3D(true)}
          >
            🏙️ 3D
          </button>
          <button
            type="button"
            className={`hoi-3d-chip-btn ${!is3D ? 'active' : ''}`}
            onClick={() => setIs3D(false)}
          >
            📐 2D
          </button>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => setYaw((y) => (y + 90) % 360)}
            title="Xoay bàn 90 độ"
          >
            ↻
          </button>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Thu nhỏ"
          >
            −
          </button>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
            aria-label="Phóng to"
          >
            +
          </button>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => onSelectSpace(myPos)}
          >
            📍 #{myPos}
          </button>
        </div>
      </div>

      {/* Sân khấu bàn Cờ Tỷ Phú 3D */}
      <div
        className={`hoi-3d-viewport ${is3D ? '' : 'is-flat'}`}
        style={{
          width: `${zoom * 100}%`,
          boxSizing: 'border-box',
        }}
      >
        <div className="hoi-3d-plane" style={{ transform: boardTransform }}>
          <div
            className="hoi-3d-slab"
            style={{
              display: 'grid',
              gridTemplateColumns: '1.2fr repeat(9, minmax(0, 1fr)) 1.2fr',
              gridTemplateRows: '1.2fr repeat(9, minmax(0, 1fr)) 1.2fr',
              gap: 1.5,
              padding: 4,
              background: '#214739',
              border: '2.5px solid #163228',
              boxSizing: 'border-box',
            }}
          >
            {/* Quảng trường trung tâm Phố Hội vẽ tay gouache + 2 chồng thẻ 3D + xúc xắc 3D */}
            <div
              style={{
                gridColumn: '2 / 11',
                gridRow: '2 / 11',
                backgroundImage: "url('/art/boards/pho-hoi-center.jpg')",
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                borderRadius: 10,
                border: '1.5px solid #C8B796',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '6% 5%',
                textAlign: 'center',
                position: 'relative',
                transformStyle: 'preserve-3d',
                overflow: 'hidden',
              }}
            >
              {/* Lớp sáng nhẹ giữa quảng trường để chữ & xúc xắc luôn nổi rõ */}
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(255, 251, 240, 0.72) 0%, rgba(255, 251, 240, 0.16) 52%, rgba(32, 48, 38, 0.08) 100%)',
                  pointerEvents: 'none',
                }}
              />

              {/* Chồng thẻ Cơ Hội 3D */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  alignSelf: 'flex-start',
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: 'linear-gradient(135deg, #D95B3D, #A8341B)',
                  color: '#FFFDF8',
                  fontSize: 8.5,
                  fontWeight: 800,
                  letterSpacing: 0.3,
                  transform: 'rotate(-12deg) translateZ(4px)',
                  boxShadow: '0 3px 0 #752210, 0 5px 8px rgba(0,0,0,0.28)',
                }}
              >
                ❓ CƠ HỘI
              </div>

              {/* Biển hiệu Phố Hội & Xúc xắc 3D */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  transform: `rotateZ(${-yaw}deg) translateZ(${is3D ? 10 : 2}px)`,
                  transition: 'transform 0.4s ease',
                  padding: '4px 10px',
                  borderRadius: 12,
                  background: 'rgba(255, 252, 244, 0.86)',
                  border: '1px solid rgba(142, 110, 70, 0.35)',
                  boxShadow: '0 3px 10px rgba(32, 48, 38, 0.14)',
                }}
              >
                <div
                  style={{
                    fontSize: 8.5,
                    fontWeight: 800,
                    color: '#285847',
                    letterSpacing: 0.9,
                  }}
                >
                  HỘI · CLASSIC 40 Ô
                </div>
                <div
                  style={{
                    fontSize: 16,
                    fontWeight: 900,
                    color: '#203B32',
                    lineHeight: 1.1,
                  }}
                >
                  PHỐ HỘI
                </div>
                {Array.isArray(lastDice) ? (
                  <div style={{ marginTop: 3 }}>
                    <Dice3D values={lastDice} rollKey={turnId} size={24} compact />
                  </div>
                ) : (
                  <div style={{ fontSize: 9, color: '#58645D', marginTop: 2 }}>
                    Chạm ô để xem giá thuê
                  </div>
                )}
              </div>

              {/* Chồng thẻ Quỹ Cộng Đồng 3D */}
              <div
                style={{
                  position: 'relative',
                  zIndex: 2,
                  alignSelf: 'flex-end',
                  padding: '3px 8px',
                  borderRadius: 6,
                  background: 'linear-gradient(135deg, #326E59, #1D4537)',
                  color: '#F2CB69',
                  fontSize: 8.5,
                  fontWeight: 800,
                  letterSpacing: 0.3,
                  transform: 'rotate(-12deg) translateZ(4px)',
                  boxShadow: '0 3px 0 #122C23, 0 5px 8px rgba(0,0,0,0.28)',
                }}
              >
                📦 QUỸ CĐ
              </div>
            </div>

            {/* 40 ô bàn cờ — tên địa danh đầy đủ 2 dòng, KHÔNG CẮT CHỮ */}
            {SPACE_TILES.map((sp, idx) => {
              const [col, row] = getGridCoord(idx);
              const asset = assets[idx];
              const ownerColor = asset ? colorByOwner.get(asset.ownerId) : undefined;
              const isSelected = selectedSpace === idx;
              const isCorner = idx % 10 === 0;

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => onSelectSpace(idx)}
                  aria-label={`Ô ${idx}: ${sp.l1} ${sp.l2 ?? ''}`}
                  style={{
                    gridColumn: col + 1,
                    gridRow: row + 1,
                    position: 'relative',
                    padding: '1px 1px 2px',
                    border: isSelected ? '2px solid #B9462E' : '0.5px solid #C8BFA8',
                    borderRadius: 3,
                    background: asset?.mortgaged
                      ? '#E5DFD2'
                      : isSelected
                      ? '#FFF5D6'
                      : isCorner
                      ? 'linear-gradient(145deg, #FFFDF5 0%, #EFE4C8 100%)'
                      : 'linear-gradient(180deg, #FFFFFF 0%, #FAF5E8 100%)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    overflow: 'visible',
                    transformStyle: 'preserve-3d',
                    boxShadow: isSelected
                      ? '0 0 0 1px #B9462E, inset 0 0 5px rgba(185,70,46,0.22)'
                      : 'inset 0 -1px 0 rgba(32,59,50,0.08)',
                  }}
                >
                  {/* Dải màu nhóm đất + Nhà/Khách sạn 3D nổi */}
                  {sp.color ? (
                    <div
                      style={{
                        width: '100%',
                        height: '24%',
                        minHeight: 5,
                        background: sp.color,
                        borderRadius: 1.5,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 1.5,
                        transformStyle: 'preserve-3d',
                      }}
                    >
                      {asset && asset.level > 0 && asset.level < 5 && (
                        <>
                          {Array.from({ length: asset.level }).map((_, bi) => (
                            <MiniBuilding3D key={bi} isHotel={false} is3D={is3D} />
                          ))}
                        </>
                      )}
                      {asset && asset.level === 5 && (
                        <MiniBuilding3D isHotel={true} is3D={is3D} />
                      )}
                    </div>
                  ) : (
                    sp.icon && (
                      <span style={{ fontSize: isCorner ? 10 : 8.5, lineHeight: 1 }}>
                        {sp.icon}
                      </span>
                    )
                  )}

                  {/* Tên địa danh 2 dòng sắc nét, đầy đủ 100% không dùng dấu ... */}
                  <span
                    style={{
                      fontSize: 'clamp(5.4px, 1.15vw, 8.2px)',
                      fontWeight: 800,
                      color: asset?.mortgaged ? '#8D8679' : '#203B32',
                      lineHeight: 1.04,
                      textAlign: 'center',
                      letterSpacing: '-0.02em',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <span>{sp.l1}</span>
                    {sp.l2 && <span>{sp.l2}</span>}
                  </span>

                  {/* Dải đánh dấu chủ sở hữu hoặc giá đất */}
                  {ownerColor ? (
                    <span
                      style={{
                        width: '78%',
                        height: 3,
                        borderRadius: 99,
                        background: ownerColor,
                        opacity: asset?.mortgaged ? 0.35 : 1,
                      }}
                    />
                  ) : sp.price ? (
                    <span
                      className="hoi-typhu-tile-price"
                      style={{
                        fontSize: 'clamp(4.8px, 0.95vw, 7px)',
                        fontWeight: 700,
                        color: '#68736C',
                        lineHeight: 1,
                      }}
                    >
                      {sp.price}
                    </span>
                  ) : (
                    <span style={{ height: 2 }} />
                  )}
                </button>
              );
            })}

            {/* Lớp quân cờ người chơi dựng đứng 3D */}
            <div
              style={{
                position: 'absolute',
                inset: 4,
                pointerEvents: 'none',
                transformStyle: 'preserve-3d',
              }}
            >
              {playerOrder.map((pid) => {
                const p = players[pid];
                if (!p || p.bankrupt) return null;
                const [col, row] = getGridCoord(p.position);
                const occupants = playersBySpace.get(p.position) ?? [p];
                const slotIdx = Math.max(0, occupants.findIndex((o) => o.playerId === pid));
                const offsetX = occupants.length > 1 ? ((slotIdx % 2) - 0.5) * 2.2 : 0;
                const offsetY = occupants.length > 2 ? (Math.floor(slotIdx / 2) - 0.5) * 2.2 : 0;

                const leftPct = ((col + 0.5) / 11) * 100 + offsetX;
                const topPct = ((row + 0.5) / 11) * 100 + offsetY;
                const color = colorByOwner.get(pid) ?? '#285847';
                const isActive = pid === activePlayerId;

                return (
                  <div
                    key={pid}
                    className="hoi-3d-pawn-anchor"
                    style={{
                      left: `${leftPct}%`,
                      top: `${topPct}%`,
                      width: '7.5%',
                      height: '7.5%',
                      zIndex: Math.round(topPct) + (isActive ? 60 : 20),
                      transform: `translate(-50%, -50%) translateZ(${is3D ? 6 : 2}px)`,
                      pointerEvents: 'none',
                    }}
                  >
                    <div
                      className="hoi-3d-pawn-shadow"
                      style={{ width: '90%', height: '42%' }}
                    />
                    <div
                      className={isActive ? 'hoi-3d-pawn-bob' : undefined}
                      style={{
                        position: 'absolute',
                        left: '50%',
                        top: '50%',
                        width: 22,
                        height: 24,
                        transformOrigin: '50% 85%',
                        transform: `translate(-50%, -78%) rotateZ(${-yaw}deg) rotateX(${-tiltX}deg)`,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                      }}
                    >
                      <span
                        style={{
                          width: 21,
                          height: 21,
                          borderRadius: '50%',
                          background: `radial-gradient(circle at 32% 30%, #FFFFFF, ${color} 45%, #1A241E 100%)`,
                          border: isActive ? '2px solid #F2CB69' : '1.5px solid #FFFFFF',
                          boxShadow: isActive
                            ? '0 0 8px rgba(242, 203, 105, 0.95), 0 3px 4px rgba(0,0,0,0.4)'
                            : '0 2px 3px rgba(0,0,0,0.38)',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 11.5,
                          lineHeight: 1,
                        }}
                      >
                        {TOKEN_EMOJI[p.token] ?? '●'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
