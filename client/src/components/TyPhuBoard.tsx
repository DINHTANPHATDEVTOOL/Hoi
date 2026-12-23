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

const SPACE_SHORT: Array<{ label: string; color?: string; icon?: string }> = [
  { label: 'XUẤT PHÁT', icon: '🚩' },
  { label: 'Trà Đá', color: '#7A4B2A' },
  { label: 'Quỹ CĐ', icon: '📦' },
  { label: 'Bánh Mì', color: '#7A4B2A' },
  { label: 'Thuế 200', icon: '💸' },
  { label: 'Ga Bắc', icon: '🚂' },
  { label: 'CF Vợt', color: '#4E94B8' },
  { label: 'Cơ Hội', icon: '❓' },
  { label: 'Sách Cũ', color: '#4E94B8' },
  { label: 'Bún Bò', color: '#4E94B8' },
  { label: 'NHÀ GIAM', icon: '🔒' },
  { label: 'Đèn Lồng', color: '#C44D7D' },
  { label: 'Điện Lực', icon: '⚡' },
  { label: 'Gốm Mộc', color: '#C44D7D' },
  { label: 'Vườn Hoa', color: '#C44D7D' },
  { label: 'Ga Chợ', icon: '🚂' },
  { label: 'Chợ Chiều', color: '#D97228' },
  { label: 'Quỹ CĐ', icon: '📦' },
  { label: 'Ốc Đêm', color: '#D97228' },
  { label: 'Bến Nước', color: '#D97228' },
  { label: 'ĐỖ XE', icon: '🅿️' },
  { label: 'Thông Reo', color: '#B9382C' },
  { label: 'Cơ Hội', icon: '❓' },
  { label: 'Săn Mây', color: '#B9382C' },
  { label: 'Quảng Tr.', color: '#B9382C' },
  { label: 'Ga Thông', icon: '🚂' },
  { label: 'Bờ Kè', color: '#C79B16' },
  { label: 'Đi Bộ', color: '#C79B16' },
  { label: 'Nước Sạch', icon: '💧' },
  { label: 'Ánh Sao', color: '#C79B16' },
  { label: 'VÀO TÙ', icon: '🚔' },
  { label: 'Homestay', color: '#286A48' },
  { label: 'Bằng Lăng', color: '#286A48' },
  { label: 'Quỹ CĐ', icon: '📦' },
  { label: 'Ven Hồ', color: '#286A48' },
  { label: 'Ga Cảng', icon: '🚂' },
  { label: 'Cơ Hội', icon: '❓' },
  { label: 'Bán Đảo', color: '#23447A' },
  { label: 'Thuế 100', icon: '💎' },
  { label: 'Tháp Chuông', color: '#23447A' },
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
      width: isHotel ? 12 : 7,
      height: isHotel ? 10 : 7,
      borderRadius: isHotel ? '3px 3px 1.5px 1.5px' : '2px 2px 1px 1px',
      background: isHotel
        ? 'linear-gradient(180deg, #E85D3F 0%, #9E2C18 100%)'
        : 'linear-gradient(180deg, #43A86E 0%, #1F6B40 100%)',
      border: isHotel ? '1px solid #F2CB69' : '1px solid #FFFFFF',
      boxShadow: is3D
        ? '0 2px 0 rgba(20, 30, 22, 0.55), 0 3px 4px rgba(0,0,0,0.35)'
        : '0 1px 1px rgba(0,0,0,0.3)',
      transform: is3D ? 'translateZ(6px) rotateX(-24deg)' : 'none',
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
  const tiltX = is3D ? 30 : 0;
  const boardTransform = is3D
    ? `scale(0.9) rotateX(${tiltX}deg) rotateZ(${yaw}deg)`
    : `scale(1) rotateX(0deg) rotateZ(${yaw}deg)`;

  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {/* Thanh điều khiển góc máy 3D + thu phóng + về quân của tôi */}
      <div className="hoi-3d-toolbar" style={{ marginBottom: 0 }}>
        <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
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
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
            aria-label="Thu nhỏ bàn cờ"
          >
            −
          </button>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.25).toFixed(2))))}
            aria-label="Phóng to bàn cờ"
          >
            +
          </button>
        </div>

        <button
          type="button"
          className="hoi-3d-chip-btn"
          onClick={() => onSelectSpace(myPos)}
        >
          📍 Ô #{myPos}
        </button>
      </div>

      {/* Sân khấu bàn Cờ Tỷ Phú 3D */}
      <div
        className="hoi-3d-stage"
        style={{
          maxHeight: 'calc(100dvh - 104px)',
          overflow: zoom > 1 ? 'auto' : 'hidden',
          WebkitOverflowScrolling: 'touch',
        }}
      >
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
                gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
                gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
                gap: 1.5,
                padding: 3.5,
                background: '#224A3C',
                border: '2.5px solid #173329',
                boxSizing: 'border-box',
              }}
            >
              {/* Quảng trường trung tâm 3D: 2 chồng thẻ nổi + xúc xắc 3D */}
              <div
                style={{
                  gridColumn: '2 / 11',
                  gridRow: '2 / 11',
                  background:
                    'radial-gradient(circle at 50% 42%, #FFFDF7 0%, #F4ECDC 68%, #E6DAC0 100%)',
                  borderRadius: 10,
                  border: '1.5px solid #C8B796',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8% 6%',
                  textAlign: 'center',
                  position: 'relative',
                  transformStyle: 'preserve-3d',
                  boxShadow: 'inset 0 2px 10px rgba(32, 59, 50, 0.1)',
                }}
              >
                {/* Chồng thẻ Cơ Hội 3D góc trên trái */}
                <div
                  style={{
                    alignSelf: 'flex-start',
                    padding: '4px 9px',
                    borderRadius: 7,
                    background: 'linear-gradient(135deg, #D95B3D, #A8341B)',
                    color: '#FFFDF8',
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: 0.4,
                    transform: 'rotate(-14deg) translateZ(4px)',
                    boxShadow: '0 3px 0 #752210, 0 5px 8px rgba(0,0,0,0.22)',
                  }}
                >
                  ❓ CƠ HỘI
                </div>

                {/* Tiêu đề & Xúc xắc 3D sống động trên bàn */}
                <div
                  style={{
                    transform: `rotateZ(${-yaw}deg) translateZ(${is3D ? 10 : 2}px)`,
                    transition: 'transform 0.4s ease',
                  }}
                >
                  <div
                    style={{
                      fontSize: 9.5,
                      fontWeight: 700,
                      color: '#285847',
                      letterSpacing: 1,
                    }}
                  >
                    HỘI · CLASSIC 40 Ô
                  </div>
                  <div
                    style={{
                      fontSize: 18,
                      fontWeight: 900,
                      color: '#203B32',
                      marginTop: 1,
                      textShadow: '0 1px 0 rgba(255,255,255,0.8)',
                    }}
                  >
                    PHỐ HỘI
                  </div>
                  {Array.isArray(lastDice) ? (
                    <div style={{ marginTop: 4 }}>
                      <Dice3D values={lastDice} rollKey={turnId} size={26} compact />
                    </div>
                  ) : (
                    <div style={{ fontSize: 10, color: '#68736C', marginTop: 3 }}>
                      Chạm bất kỳ ô nào để xem giá
                    </div>
                  )}
                </div>

                {/* Chồng thẻ Quỹ Cộng Đồng 3D góc dưới phải */}
                <div
                  style={{
                    alignSelf: 'flex-end',
                    padding: '4px 9px',
                    borderRadius: 7,
                    background: 'linear-gradient(135deg, #326E59, #1D4537)',
                    color: '#F2CB69',
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: 0.4,
                    transform: 'rotate(-14deg) translateZ(4px)',
                    boxShadow: '0 3px 0 #122C23, 0 5px 8px rgba(0,0,0,0.22)',
                  }}
                >
                  📦 QUỸ CĐ
                </div>
              </div>

              {/* 40 ô bàn cờ có tòa nhà 3D nổi */}
              {SPACE_SHORT.map((sp, idx) => {
                const [col, row] = getGridCoord(idx);
                const asset = assets[idx];
                const ownerColor = asset ? colorByOwner.get(asset.ownerId) : undefined;
                const isSelected = selectedSpace === idx;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onSelectSpace(idx)}
                    aria-label={`Ô ${idx}: ${sp.label}`}
                    style={{
                      gridColumn: col + 1,
                      gridRow: row + 1,
                      position: 'relative',
                      padding: 1.5,
                      border: isSelected ? '2px solid #B9462E' : '0.5px solid #C8BFA8',
                      borderRadius: 3,
                      background: asset?.mortgaged
                        ? '#E5DFD2'
                        : isSelected
                        ? '#FFF5D6'
                        : 'linear-gradient(180deg, #FFFFFF 0%, #FAF5E8 100%)',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      cursor: 'pointer',
                      overflow: 'visible',
                      transformStyle: 'preserve-3d',
                      boxShadow: isSelected
                        ? '0 0 0 1px #B9462E, inset 0 0 6px rgba(185,70,46,0.2)'
                        : 'inset 0 -1px 0 rgba(32,59,50,0.08)',
                    }}
                  >
                    {/* Dải màu nhóm đất + Nhà/Khách sạn 3D nổi bật */}
                    {sp.color && (
                      <div
                        style={{
                          width: '100%',
                          height: '28%',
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
                    )}

                    {/* Biểu tượng hoặc tên phố */}
                    {sp.icon ? (
                      <span style={{ fontSize: 10.5, lineHeight: 1 }}>{sp.icon}</span>
                    ) : (
                      <span
                        style={{
                          fontSize: 6.8,
                          fontWeight: 800,
                          color: asset?.mortgaged ? '#8D8679' : '#203B32',
                          lineHeight: 1.05,
                          textAlign: 'center',
                          maxWidth: '100%',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {sp.label}
                      </span>
                    )}

                    {/* Dải đánh dấu chủ sở hữu */}
                    {ownerColor && (
                      <span
                        style={{
                          width: '76%',
                          height: 3,
                          borderRadius: 99,
                          background: ownerColor,
                          opacity: asset?.mortgaged ? 0.35 : 1,
                        }}
                      />
                    )}
                  </button>
                );
              })}

              {/* Lớp quân cờ người chơi đứng dựng 3D (smooth slide giữa 40 ô) */}
              <div
                style={{
                  position: 'absolute',
                  inset: 3.5,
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
                  const offsetX =
                    occupants.length > 1 ? ((slotIdx % 2) - 0.5) * 2.2 : 0;
                  const offsetY =
                    occupants.length > 2 ? (Math.floor(slotIdx / 2) - 0.5) * 2.2 : 0;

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
    </div>
  );
};
