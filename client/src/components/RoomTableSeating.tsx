import React from 'react';
import { PlayerAvatar } from './illustrations/Avatars';
import { IconCheck, IconCrown } from './icons/HoiIcons';
import type { PublicPlayer } from '../lib/types';

interface RoomTableSeatingProps {
  players: PublicPlayer[];
  myPlayerId: string;
  maxPlayers: number;
  lastEventMessage: string | null;
}

/**
 * Bàn chơi HỘI trực quan: mặt bàn gỗ in trên giấy có ánh đèn dầu, lá bài và tách trà ở giữa,
 * các thành viên ngồi quây quần xung quanh với trạng thái sẵn sàng & thông báo vào/rời bàn.
 */
export const RoomTableSeating: React.FC<RoomTableSeatingProps> = ({
  players,
  myPlayerId,
  maxPlayers,
  lastEventMessage,
}) => {
  const count = players.length;
  const connectedCount = players.filter((p) => p.connected).length;
  const isCrowded = count > 6;
  const stageWidth = 356;
  const stageHeight = isCrowded ? 286 : 244;
  const rx = isCrowded ? 132 : 116;
  const ry = isCrowded ? 98 : 76;
  const avatarSize = isCrowded ? 30 : 38;

  return (
    <section
      aria-label="Sơ đồ ngồi quanh bàn chơi"
      className="hoi-printed-card"
      style={{ padding: 6 }}
    >
      <div
        className="hoi-printed-card-inner"
        style={{
          padding: '14px 10px 12px',
          backgroundColor: 'var(--bg-card)',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            marginBottom: 8,
            padding: '0 6px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className="hoi-live-dot" />
            <h2 style={{ fontSize: 17.5, fontWeight: 700 }}>
              Quanh bàn chơi ({count}/{maxPlayers})
            </h2>
          </div>
          <span style={{ fontSize: 12.5, color: 'var(--pine)', fontWeight: 600 }}>
            {connectedCount} đang ngồi
          </span>
        </div>

        {/* Sân khấu bàn tròn/oval vẽ tay phong cách gouache (không cắt mất avatar góc trên!) */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: stageWidth,
            height: stageHeight,
            margin: '0 auto',
          }}
        >
          {/* Lớp nền bàn gỗ bo góc tách riêng để avatar ngồi mép trên không bao giờ bị cắt */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              inset: '8px 4px',
              borderRadius: 16,
              overflow: 'hidden',
              backgroundImage: 'url(/art/stage-lobby-table.jpg)',
              backgroundSize: 'cover',
              backgroundPosition: 'center',
              border: '1px solid rgba(41, 37, 31, 0.22)',
            }}
          />

          {/* Nhãn trung tâm dưới đèn dầu */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: '57%',
              transform: 'translate(-50%, -50%)',
              pointerEvents: 'none',
              textAlign: 'center',
            }}
          >
            <span
              className="font-display"
              style={{
                fontSize: isCrowded ? 12.5 : 14,
                fontWeight: 700,
                color: 'var(--ink-primary)',
                backgroundColor: 'rgba(250, 245, 236, 0.88)',
                padding: '1px 8px',
                borderRadius: 999,
                border: '1px solid var(--border-ink)',
              }}
            >
              Bàn HỘI
            </span>
          </div>

          {/* Ghế ngồi của từng thành viên quanh bàn */}
          {players.map((p, i) => {
            const angle = (2 * Math.PI * i) / Math.max(1, count) - Math.PI / 2;
            const left = 50 + (Math.cos(angle) * rx * 100) / stageWidth;
            const top = 50 + (Math.sin(angle) * ry * 100) / stageHeight;
            const isMe = p.id === myPlayerId;

            return (
              <div
                key={p.id}
                style={{
                  position: 'absolute',
                  left: `${left}%`,
                  top: `${top}%`,
                  transform: 'translate(-50%, -50%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 2,
                  opacity: p.connected ? 1 : 0.48,
                  maxWidth: isCrowded ? 66 : 84,
                  zIndex: isMe ? 3 : 2,
                }}
              >
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      borderRadius: '50%',
                      padding: 2,
                      backgroundColor: 'var(--bg-card)',
                      border: isMe
                        ? '2px solid var(--pine)'
                        : p.isReady
                          ? '2px solid var(--mustard-dark)'
                          : '1.5px solid var(--border-ink-mid)',
                      boxShadow: '0 2px 5px rgba(41, 37, 31, 0.12)',
                    }}
                  >
                    <PlayerAvatar avatarId={p.avatar} size={avatarSize} />
                  </div>

                  {p.isHost && (
                    <span
                      title="Chủ phòng"
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -4,
                        backgroundColor: 'var(--mustard)',
                        border: '1px solid var(--ink-primary)',
                        borderRadius: '50%',
                        width: 17,
                        height: 17,
                        display: 'grid',
                        placeItems: 'center',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      <IconCrown size={10} />
                    </span>
                  )}

                  {p.connected && p.isReady && !p.isHost && (
                    <span
                      title="Đã sẵn sàng"
                      style={{
                        position: 'absolute',
                        bottom: -1,
                        right: -2,
                        backgroundColor: 'var(--pine)',
                        color: '#FAF5EC',
                        border: '1.5px solid var(--bg-card)',
                        borderRadius: '50%',
                        width: 15,
                        height: 15,
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <IconCheck size={9} />
                    </span>
                  )}
                </div>

                <span
                  title={p.name}
                  style={{
                    fontSize: isCrowded ? 10.5 : 11.5,
                    fontWeight: isMe ? 700 : 600,
                    backgroundColor: isMe ? 'var(--pine)' : 'rgba(250, 245, 236, 0.96)',
                    color: isMe ? '#FAF5EC' : 'var(--ink-primary)',
                    padding: '1px 7px',
                    borderRadius: 999,
                    border: isMe ? '1px solid var(--pine-dark)' : '1px solid var(--border-ink-mid)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: isCrowded ? 64 : 80,
                    boxShadow: '0 1px 2px rgba(41, 37, 31, 0.08)',
                  }}
                >
                  {p.name}
                </span>
              </div>
            );
          })}
        </div>

        {/* Dải thông báo vào / rời bàn chơi */}
        <div
          role="status"
          style={{
            marginTop: 8,
            padding: '7px 12px',
            borderRadius: 10,
            backgroundColor: 'var(--bg-paper-warm)',
            border: '1px dashed var(--border-ink-mid)',
            fontSize: 13,
            color: 'var(--ink-secondary)',
            textAlign: 'center',
            fontWeight: 500,
          }}
        >
          {lastEventMessage ??
            (count < 2
              ? 'Gửi mã phòng hoặc mã QR để rủ bạn bè cùng ngồi vào bàn.'
              : 'Mọi người đã ngồi vào bàn — chọn trò bên dưới để bắt đầu!')}
        </div>
      </div>
    </section>
  );
};
