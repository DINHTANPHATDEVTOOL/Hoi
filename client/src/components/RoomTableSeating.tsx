import React from 'react';
import { PlayerAvatar } from './illustrations/Avatars';
import { IconCrown } from './icons/HoiIcons';
import type { PublicPlayer } from '../lib/types';

interface RoomTableSeatingProps {
  players: PublicPlayer[];
  myPlayerId: string;
  maxPlayers: number;
  lastEventMessage: string | null;
}

/**
 * Hiển thị trực quan các thành viên đang ngồi quanh bàn gỗ trong căn nhà trên đồi.
 */
export const RoomTableSeating: React.FC<RoomTableSeatingProps> = ({
  players,
  myPlayerId,
  maxPlayers,
  lastEventMessage,
}) => {
  const count = players.length;

  return (
    <section
      aria-label="Sơ đồ ngồi quanh bàn chơi"
      style={{
        backgroundColor: 'var(--bg-card)',
        border: '1.5px solid var(--border-ink-strong)',
        borderRadius: 'var(--radius-lg)',
        padding: '16px 12px 14px',
        boxShadow: 'var(--shadow-card)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: 10,
          padding: '0 4px',
        }}
      >
        <h2 style={{ fontSize: 17, fontWeight: 700 }}>
          Quanh bàn chơi ({count}/{maxPlayers} người)
        </h2>
        <span style={{ fontSize: 12.5, color: 'var(--pine)', fontWeight: 600 }}>
          {players.filter((p) => p.connected).length} đang ngồi
        </span>
      </div>

      {/* Bàn tròn/oval với các ghế ngồi xung quanh */}
      <div
        style={{
          position: 'relative',
          width: '100%',
          maxWidth: 340,
          height: 236,
          margin: '0 auto',
        }}
      >
        {/* Mặt bàn gỗ ấm đặt ở trung tâm */}
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: 158,
            height: 108,
            borderRadius: '50%',
            backgroundColor: 'var(--bg-paper-deep)',
            border: '1.75px solid var(--border-ink-strong)',
            boxShadow: 'inset 0 0 0 4px rgba(250, 245, 236, 0.7)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            padding: 8,
          }}
        >
          <span className="font-display" style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.1 }}>
            Bàn HỘI
          </span>
          <span style={{ fontSize: 12, color: 'var(--ink-secondary)', marginTop: 3 }}>
            {count} người chơi
          </span>
        </div>

        {/* Vị trí từng người chơi ngồi quanh bàn */}
        {players.map((p, i) => {
          const angle = (2 * Math.PI * i) / Math.max(1, count) - Math.PI / 2;
          const rx = 124;
          const ry = 86;
          const left = 50 + (Math.cos(angle) * rx * 100) / 340;
          const top = 50 + (Math.sin(angle) * ry * 100) / 236;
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
                opacity: p.connected ? 1 : 0.5,
                maxWidth: 82,
              }}
            >
              <div style={{ position: 'relative' }}>
                <div
                  style={{
                    borderRadius: '50%',
                    padding: 2,
                    border: isMe
                      ? '2px solid var(--pine)'
                      : p.isReady
                        ? '2px solid var(--mustard-dark)'
                        : '1.5px solid transparent',
                  }}
                >
                  <PlayerAvatar avatarId={p.avatar} size={36} />
                </div>
                {p.isHost && (
                  <span
                    title="Chủ phòng"
                    style={{
                      position: 'absolute',
                      top: -6,
                      right: -4,
                      backgroundColor: 'var(--mustard-tint)',
                      border: '1px solid var(--mustard-dark)',
                      borderRadius: '50%',
                      width: 18,
                      height: 18,
                      display: 'grid',
                      placeItems: 'center',
                      color: 'var(--mustard-dark)',
                    }}
                  >
                    <IconCrown size={11} />
                  </span>
                )}
              </div>

              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: isMe ? 700 : 600,
                  backgroundColor: isMe ? 'var(--pine)' : 'rgba(250, 245, 236, 0.94)',
                  color: isMe ? '#FAF5EC' : 'var(--ink-primary)',
                  padding: '1px 7px',
                  borderRadius: 999,
                  border: '1px solid var(--border-ink-mid)',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: 78,
                }}
              >
                {p.name}
              </span>
            </div>
          );
        })}
      </div>

      {/* Thông báo trực tiếp khi ai vừa ngồi vào hoặc rời bàn */}
      {lastEventMessage && (
        <div
          role="status"
          style={{
            marginTop: 10,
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
          {lastEventMessage}
        </div>
      )}
    </section>
  );
};
