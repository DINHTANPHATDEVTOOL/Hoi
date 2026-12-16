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
  const stageWidth = 364;
  const stageHeight = isCrowded ? 292 : 248;
  const rx = isCrowded ? 142 : 126;
  const ry = isCrowded ? 112 : 88;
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

        {/* Sân khấu bàn tròn/oval có minh họa mặt bàn gỗ, đèn dầu và bộ bài */}
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: stageWidth,
            height: stageHeight,
            margin: '0 auto',
          }}
        >
          {/* Minh họa mặt bàn gỗ đặt ở trung tâm */}
          <svg
            viewBox="0 0 210 136"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              transform: 'translate(-50%, -50%)',
              width: isCrowded ? 156 : 182,
              height: 'auto',
              pointerEvents: 'none',
            }}
          >
            {/* Quầng sáng ấm của đèn dầu */}
            <ellipse cx="105" cy="68" rx="100" ry="62" fill="#D6AD54" fillOpacity="0.14" />
            {/* Mặt bàn gỗ ấm */}
            <ellipse
              cx="105"
              cy="68"
              rx="88"
              ry="52"
              fill="#E8DEC9"
              stroke="#29251F"
              strokeOpacity="0.72"
              strokeWidth="2"
            />
            {/* Khăn trải bàn / viền khắc trong */}
            <ellipse
              cx="105"
              cy="68"
              rx="78"
              ry="43"
              fill="#FAF5EC"
              fillOpacity="0.55"
              stroke="#29251F"
              strokeOpacity="0.22"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            {/* Đường vân gỗ tinh tế */}
            <path d="M46 58C78 52 132 52 164 58" stroke="#29251F" strokeOpacity="0.08" strokeWidth="1.2" />
            <path d="M44 78C78 84 132 84 166 78" stroke="#29251F" strokeOpacity="0.08" strokeWidth="1.2" />

            {/* Lá bài đặt giữa bàn */}
            <rect
              x="64"
              y="55"
              width="22"
              height="15"
              rx="2.5"
              transform="rotate(-12 64 55)"
              fill="#294C42"
              stroke="#29251F"
              strokeWidth="1.2"
            />
            <rect
              x="76"
              y="62"
              width="22"
              height="15"
              rx="2.5"
              transform="rotate(9 76 62)"
              fill="#C76B47"
              stroke="#29251F"
              strokeWidth="1.2"
            />

            {/* Chiếc đèn dầu nhỏ tỏa sáng giữa bàn */}
            <circle cx="106" cy="54" r="14" fill="#D6AD54" fillOpacity="0.32" />
            <rect x="100" y="45" width="12" height="15" rx="4" fill="#D6AD54" stroke="#29251F" strokeWidth="1.3" />
            <path d="M106 49c1.8 2 2 3.8 0 5.5-2-1.7-1.8-3.5 0-5.5Z" fill="#FAF5EC" />
            <rect x="98" y="60" width="16" height="4" rx="1.5" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />

            {/* Hai tách trà ấm đặt bên phải bàn */}
            <circle cx="136" cy="60" r="6" fill="#294C42" stroke="#29251F" strokeWidth="1.2" />
            <circle cx="136" cy="60" r="3" fill="#FAF5EC" />
            <circle cx="145" cy="74" r="5.5" fill="#C76B47" stroke="#29251F" strokeWidth="1.2" />
            <circle cx="145" cy="74" r="2.6" fill="#FAF5EC" />
          </svg>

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
