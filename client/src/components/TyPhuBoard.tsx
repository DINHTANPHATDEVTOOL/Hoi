import React, { useState } from 'react';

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
}

const TOKEN_EMOJI: Record<string, string> = {
  phin: '☕',
  scooter: '🛵',
  nonla: '👒',
  banhmi: '🥖',
  dep: '🩴',
  vali: '🧳',
};

const PLAYER_BADGE_COLORS = ['#B9462E', '#285847', '#2F6C9E', '#C48A12', '#7A4E8C', '#C44D7D'];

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

/** Tọa độ (col, row) trên lưới 11x11 cho 40 ô Cờ Tỷ Phú (ô 0 ở góc dưới phải, đi theo chiều kim đồng hồ) */
function getGridCoord(index: number): [number, number] {
  if (index <= 10) return [10 - index, 10]; // Cạnh dưới: 0 (10,10) -> 10 (0,10)
  if (index <= 20) return [0, 10 - (index - 10)]; // Cạnh trái: 11 (0,9) -> 20 (0,0)
  if (index <= 30) return [index - 20, 0]; // Cạnh trên: 21 (1,0) -> 30 (10,0)
  return [10, index - 30]; // Cạnh phải: 31 (10,1) -> 39 (10,9)
}

export const TyPhuBoard: React.FC<Props> = ({
  players,
  playerOrder,
  assets,
  myPlayerId,
  selectedSpace,
  onSelectSpace,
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

  return (
    <div style={{ display: 'grid', gap: 6 }}>
      {/* Thanh thu phóng nhanh & nút Về quân của tôi */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
        <div style={{ display: 'flex', gap: 4 }}>
          <button
            type="button"
            className="btn btn-paper btn-sm"
            style={{ minHeight: 32, padding: '0 10px', fontSize: 12.5 }}
            onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
          >
            −
          </button>
          <button
            type="button"
            className="btn btn-paper btn-sm"
            style={{ minHeight: 32, padding: '0 10px', fontSize: 12.5 }}
            onClick={() => setZoom((z) => Math.min(2, Number((z + 0.25).toFixed(2))))}
          >
            +
          </button>
        </div>
        <button
          type="button"
          className="btn btn-paper btn-sm"
          style={{ minHeight: 32, padding: '0 10px', fontSize: 12 }}
          onClick={() => onSelectSpace(myPos)}
        >
          📍 Về quân của tôi (Ô #{myPos})
        </button>
      </div>

      {/* Khung bàn cờ 40 ô có cuộn kéo khi zoom */}
      <div
        style={{
          width: '100%',
          maxHeight: 'calc(100dvh - 104px)',
          overflow: 'auto',
          borderRadius: 16,
          border: '2px solid #285847',
          background: '#EFE8D5',
          WebkitOverflowScrolling: 'touch',
        }}
      >
        <div
          style={{
            width: `${zoom * 100}%`,
            aspectRatio: '1 / 1',
            boxSizing: 'border-box',
            display: 'grid',
            gridTemplateColumns: 'repeat(11, minmax(0, 1fr))',
            gridTemplateRows: 'repeat(11, minmax(0, 1fr))',
            gap: 1.5,
            padding: 3,
            background: '#285847',
            position: 'relative',
          }}
        >
          {/* Cụm trung tâm phố nhỏ Phố Hội */}
          <div
            style={{
              gridColumn: '2 / 11',
              gridRow: '2 / 11',
              background: '#FAF7F0',
              borderRadius: 10,
              display: 'grid',
              placeItems: 'center',
              padding: 12,
              textAlign: 'center',
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#285847', letterSpacing: 1 }}>
                HỘI · CLASSIC 40 Ô
              </div>
              <div style={{ fontSize: 20, fontWeight: 800, color: '#203B32', marginTop: 2 }}>
                PHỐ HỘI
              </div>
              <div style={{ fontSize: 11.5, color: '#68736C', marginTop: 4 }}>
                Chạm bất kỳ ô nào để xem giá &amp; tiền thuê
              </div>
            </div>
          </div>

          {/* 40 ô bàn cờ */}
          {SPACE_SHORT.map((sp, idx) => {
            const [col, row] = getGridCoord(idx);
            const asset = assets[idx];
            const ownerColor = asset ? colorByOwner.get(asset.ownerId) : undefined;
            const occupants = playersBySpace.get(idx) ?? [];
            const isSelected = selectedSpace === idx;

            return (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectSpace(idx)}
                style={{
                  gridColumn: col + 1,
                  gridRow: row + 1,
                  background: asset?.mortgaged ? '#E6E1D5' : '#FFFDF8',
                  border: isSelected ? '2px solid #B9462E' : 'none',
                  padding: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                  minWidth: 0,
                  minHeight: 0,
                }}
                aria-label={`Ô ${idx}: ${sp.label}`}
              >
                {/* Thanh màu nhóm đất */}
                {sp.color && (
                  <div
                    style={{
                      width: '100%',
                      height: 6,
                      background: sp.color,
                      flexShrink: 0,
                    }}
                  />
                )}

                {/* Chủ sở hữu + nhà/khách sạn */}
                {asset && (
                  <div
                    style={{
                      position: 'absolute',
                      top: sp.color ? 7 : 2,
                      right: 2,
                      fontSize: 8,
                      fontWeight: 800,
                      color: ownerColor ?? '#285847',
                    }}
                  >
                    {asset.mortgaged
                      ? 'TC'
                      : asset.level === 5
                      ? '🏨'
                      : asset.level > 0
                      ? `🏠${asset.level}`
                      : '●'}
                  </div>
                )}

                <div
                  style={{
                    fontSize: 8,
                    fontWeight: 700,
                    color: '#203B32',
                    lineHeight: 1.05,
                    textAlign: 'center',
                    marginTop: sp.color ? 1 : 3,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    width: '100%',
                  }}
                >
                  {sp.icon ? `${sp.icon}` : sp.label}
                </div>

                {/* Cụm quân cờ đứng cùng ô */}
                {occupants.length > 0 && (
                  <div
                    style={{
                      display: 'flex',
                      flexWrap: 'wrap',
                      justifyContent: 'center',
                      gap: 1,
                      lineHeight: 1,
                      fontSize: occupants.length > 2 ? 9 : 11,
                    }}
                  >
                    {occupants.map((occ) => (
                      <span
                        key={occ.playerId}
                        title={occ.token}
                        style={{
                          background: colorByOwner.get(occ.playerId) ?? '#285847',
                          borderRadius: 999,
                          padding: '0 2px',
                        }}
                      >
                        {TOKEN_EMOJI[occ.token] ?? '●'}
                      </span>
                    ))}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
