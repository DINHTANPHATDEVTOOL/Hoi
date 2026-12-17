import React, { useEffect, useRef, useState } from 'react';
import { PlayerAvatar } from './illustrations/Avatars';
import { IconCheck, IconCrown } from './icons/HoiIcons';
import type { GameId } from '../data/games';
import type { PublicPlayer } from '../lib/types';

interface CafeLobbySceneProps {
  players: PublicPlayer[];
  myPlayerId: string;
  maxPlayers: number;
  selectedGameId: GameId;
  isHost: boolean;
  lastEventMessage: string | null;
  onTransferHost: (targetPlayerId: string) => void;
}

const GAME_ACCENT: Record<GameId, string> = {
  'truth-or-dare': '#B9462E',
  'most-likely': '#F2CB69',
  'how-well': '#5B8FB9',
  'two-truths': '#8B6FA8',
  'anonymous-box': '#C77D84',
  'untold-stories': '#285847',
  'team-cipher': '#3F8F64',
  'odd-one-out': '#594A82',
  'pick-dont-dodge': '#C76B47',
  'trip-missions': '#C89B2D',
  'tien-len': '#214B3D',
  'xi-dach': '#A33E3E',
};

/**
 * Cảnh Sảnh “Bàn quen của hội”:
 * - Tách lớp SVG/CSS: cửa sổ + mây trôi chậm (52s), cây cạnh cửa nghiêng lá nhẹ (7-8s),
 *   mảng ánh nắng mềm (18s), cốc nước có 2 nét hơi nóng (6s) và bộ bài đổi màu theo trò.
 * - Tự động dừng khi chuyển tab hoặc khi chọn Hiệu ứng: Nhẹ / Tắt.
 * - Nhóm <= 6 người: ngồi quanh bàn oval đơn giản; > 6 người (tới 12 người tên dài): lưới avatar rõ ràng.
 */
export const CafeLobbyScene: React.FC<CafeLobbySceneProps> = ({
  players,
  myPlayerId,
  maxPlayers,
  selectedGameId,
  isHost,
  lastEventMessage,
  onTransferHost,
}) => {
  const knownIdsRef = useRef<Set<string>>(new Set(players.map((p) => p.id)));
  const [newlyJoinedIds, setNewlyJoinedIds] = useState<Set<string>>(new Set());
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(null);

  useEffect(() => {
    const added: string[] = [];
    for (const p of players) {
      if (!knownIdsRef.current.has(p.id)) {
        added.push(p.id);
        knownIdsRef.current.add(p.id);
      }
    }
    if (added.length > 0) {
      setNewlyJoinedIds(new Set(added));
      const timer = window.setTimeout(() => setNewlyJoinedIds(new Set()), 450);
      return () => window.clearTimeout(timer);
    }
  }, [players]);

  const count = players.length;
  const connectedCount = players.filter((p) => p.connected).length;
  const readyCount = players.filter((p) => p.connected && p.isReady).length;
  const deckAccent = GAME_ACCENT[selectedGameId] ?? '#B9462E';
  const useGridSeating = count > 6;

  // Tọa độ 6 ghế quanh bàn oval cho nhóm nhỏ (<= 6 người), tách rộng theo chiều dọc để tên 2 dòng không chạm nhau
  const ovalSeats = [
    { left: 50, top: 13 },
    { left: 84, top: 28 },
    { left: 84, top: 76 },
    { left: 50, top: 90 },
    { left: 16, top: 76 },
    { left: 16, top: 28 },
  ];

  const selectedMember = selectedMemberId
    ? players.find((p) => p.id === selectedMemberId) ?? null
    : null;

  return (
    <section aria-label="Bàn quen của hội" style={{ display: 'grid', gap: 14 }}>
      {/* 1. Cảnh quán cà phê minh họa phẳng (170-185px trên mobile), tách lớp chuyển động nhẹ */}
      <div
        style={{
          position: 'relative',
          borderRadius: 20,
          overflow: 'hidden',
          backgroundColor: '#F4EFE3',
          border: '1px solid var(--border-ink)',
        }}
      >
        <svg
          viewBox="0 0 640 200"
          width="100%"
          style={{ display: 'block', height: 'auto', minHeight: 158, maxHeight: 196 }}
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
        >
          {/* Lớp 1: Tường kem sáng quán cà phê */}
          <rect width="640" height="200" fill="#F5F0E4" />

          {/* Lớp 2: Cửa sổ + khoảng trời + mây trôi chậm */}
          <clipPath id="cafe-win-clip">
            <rect x="44" y="20" width="164" height="108" rx="14" />
          </clipPath>
          <rect x="44" y="20" width="164" height="108" rx="14" fill="#DCECF0" />
          <g clipPath="url(#cafe-win-clip)">
            <g className="cafe-cloud">
              <path
                d="M66 58C66 51 72 46 79 46C83 40 93 38 100 43C107 43 113 49 113 56C113 62 108 66 101 66H74C69 66 66 62 66 58Z"
                fill="#FFFFFF"
                opacity="0.92"
              />
              <path
                d="M148 80C148 75 153 71 159 71C163 66 171 65 177 69C182 69 187 74 187 79C187 84 183 87 177 87H154C150 87 148 84 148 80Z"
                fill="#FFFFFF"
                opacity="0.82"
              />
            </g>
          </g>
          {/* Khung cửa sổ tối giản */}
          <rect x="44" y="20" width="164" height="108" rx="14" fill="none" stroke="#285847" strokeWidth="3" />
          <line x1="126" y1="20" x2="126" y2="128" stroke="#285847" strokeWidth="2.5" />
          <line x1="44" y1="78" x2="208" y2="78" stroke="#285847" strokeWidth="2.5" />

          {/* Lớp 3: Mảng ánh nắng mềm trên tường */}
          <polygon
            className="cafe-sunlight"
            points="208,24 340,128 240,146 126,128"
            fill="#F2CB69"
            opacity="0.32"
          />

          {/* Lớp 4: Chậu cây cạnh cửa (2 cụm lá tách riêng nghiêng nhẹ 1-2 độ) */}
          <g transform="translate(534, 42)">
            <g className="cafe-leaf-a">
              <path d="M28 74C10 62 6 38 18 22C34 32 38 56 28 74Z" fill="#3D7B63" />
              <path d="M28 74C22 50 28 24 44 10C54 28 46 56 28 74Z" fill="#285847" />
            </g>
            <g className="cafe-leaf-b">
              <path d="M34 76C48 60 66 48 74 32C60 28 42 48 34 76Z" fill="#4C9174" />
            </g>
            <path d="M16 74H52L46 112C45 116 42 118 38 118H30C26 118 23 116 22 112L16 74Z" fill="#C9735B" />
            <rect x="12" y="68" width="44" height="9" rx="4" fill="#B9462E" />
          </g>

          {/* Lớp 5: Mặt bàn oval đơn giản ở trung tâm */}
          <ellipse cx="320" cy="158" rx="176" ry="38" fill="#E8DFCF" stroke="#DEDCD3" strokeWidth="2" />
          <ellipse cx="320" cy="152" rx="170" ry="34" fill="#FFFFFF" stroke="#285847" strokeWidth="2.4" />

          {/* Lớp 6: Bộ bài trên bàn (đổi màu theo trò đang chọn!) */}
          <g transform="translate(274, 134)">
            <rect x="0" y="6" width="26" height="34" rx="5" transform="rotate(-10 13 23)" fill="#EAF2EC" stroke="#203B32" strokeWidth="2" />
            <rect x="14" y="4" width="26" height="34" rx="5" transform="rotate(6 27 21)" fill={deckAccent} stroke="#203B32" strokeWidth="2" />
            <circle cx="27" cy="21" r="4" fill="#FAF7F0" />
          </g>

          {/* Lớp 7: Cốc cà phê + 2 nét hơi nóng bay lên rồi tan */}
          <g transform="translate(342, 132)">
            <path className="cafe-steam-1" d="M10 4C7 -2 13 -7 10 -13" stroke="#68736C" strokeWidth="2" strokeLinecap="round" fill="none" />
            <path className="cafe-steam-2" d="M20 2C17 -4 23 -9 20 -15" stroke="#68736C" strokeWidth="2" strokeLinecap="round" fill="none" />
            <rect x="4" y="10" width="24" height="20" rx="5" fill="#FAF7F0" stroke="#203B32" strokeWidth="2" />
            <path d="M28 14H32C34.5 14 36 16 36 18.5C36 21 34.5 23 32 23H28" stroke="#203B32" strokeWidth="2" fill="none" />
            <ellipse cx="16" cy="11" rx="10" ry="2.5" fill="#7D5438" />
          </g>
        </svg>

        {/* Thanh thông tin số người ngay mép dưới khung cảnh */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 14px',
            backgroundColor: '#FFFFFF',
            borderTop: '1px solid var(--border-ink)',
            fontSize: 13.5,
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--ink-primary)' }}>
            Trong bàn ({count}/{maxPlayers})
          </span>
          <span style={{ color: 'var(--pine)', fontWeight: 600 }}>
            {readyCount}/{connectedCount} sẵn sàng
          </span>
        </div>
      </div>

      {/* 2. Khu thành viên: <= 6 người ngồi quanh bàn oval; > 6 người (tới 12) xếp lưới 2-3 hàng cực rõ */}
      {!useGridSeating ? (
        <div
          style={{
            position: 'relative',
            width: '100%',
            maxWidth: 360,
            height: 264,
            margin: '0 auto',
          }}
        >
          {/* Mặt bàn oval tối giản không vân gỗ nặng */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '50%',
              top: '52%',
              transform: 'translate(-50%, -50%)',
              width: 176,
              height: 92,
              borderRadius: 999,
              backgroundColor: '#EAF2EC',
              border: '1.5px solid #C8DDD0',
              display: 'grid',
              placeItems: 'center',
            }}
          >
            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--pine)' }}>
              Bàn quen
            </span>
          </div>

          {ovalSeats.map((pos, idx) => {
            const p = players[idx];
            if (!p) {
              // Ghế trống đứng yên, tối giản
              return (
                <div
                  key={`empty-${idx}`}
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: `${pos.left}%`,
                    top: `${pos.top}%`,
                    transform: 'translate(-50%, -50%)',
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    border: '1.5px dashed #CFCBC0',
                    backgroundColor: 'rgba(255, 255, 255, 0.55)',
                  }}
                />
              );
            }

            const isMe = p.id === myPlayerId;
            const isNew = newlyJoinedIds.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={isNew ? 'cafe-seat-enter' : undefined}
                onClick={() => isHost && !isMe && p.connected && setSelectedMemberId(p.id)}
                style={{
                  position: 'absolute',
                  left: `${pos.left}%`,
                  top: `${pos.top}%`,
                  transform: 'translate(-50%, -50%)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 3,
                  width: 88,
                  zIndex: isMe ? 3 : 2,
                  cursor: isHost && !isMe && p.connected ? 'pointer' : 'default',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      borderRadius: '50%',
                      padding: 2,
                      backgroundColor: '#FFFFFF',
                      border: isMe
                        ? '2px solid var(--pine)'
                        : p.isReady
                          ? '2px solid var(--mustard-dark)'
                          : '1.5px solid var(--border-ink)',
                    }}
                  >
                    <PlayerAvatar avatarId={p.avatar} size={42} />
                  </div>
                  {p.isHost && (
                    <span
                      title="Chủ bàn"
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -4,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        backgroundColor: 'var(--mustard)',
                        color: 'var(--ink-primary)',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <IconCrown size={11} />
                    </span>
                  )}
                  {p.connected && p.isReady && !p.isHost && (
                    <span
                      title="Sẵn sàng"
                      style={{
                        position: 'absolute',
                        bottom: -1,
                        right: -2,
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        backgroundColor: 'var(--pine)',
                        color: '#FFFFFF',
                        border: '2px solid #FAF7F0',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <IconCheck size={9} />
                    </span>
                  )}
                </div>

                <span
                  style={{
                    fontSize: 12,
                    fontWeight: isMe ? 700 : 600,
                    color: p.connected ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    lineHeight: 1.2,
                    textAlign: 'center',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    maxWidth: '100%',
                  }}
                >
                  {p.name}
                  {isMe ? ' (Bạn)' : ''}
                </span>
                {!p.connected && (
                  <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--danger)' }}>
                    Mất mạng
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ) : (
        /* Nhóm đông (7–12 người): lưới avatar rõ ràng, tên tối đa 2 dòng — không nhét 12 tên vào vòng tròn */
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(76px, 1fr))',
            gap: '12px 8px',
          }}
        >
          {players.map((p) => {
            const isMe = p.id === myPlayerId;
            const isNew = newlyJoinedIds.has(p.id);
            return (
              <button
                key={p.id}
                type="button"
                className={isNew ? 'cafe-seat-enter' : undefined}
                onClick={() => isHost && !isMe && p.connected && setSelectedMemberId(p.id)}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 2px',
                  cursor: isHost && !isMe && p.connected ? 'pointer' : 'default',
                }}
              >
                <div style={{ position: 'relative' }}>
                  <div
                    style={{
                      borderRadius: '50%',
                      padding: 2,
                      backgroundColor: '#FFFFFF',
                      border: isMe
                        ? '2px solid var(--pine)'
                        : p.isReady
                          ? '2px solid var(--mustard-dark)'
                          : '1.5px solid var(--border-ink)',
                    }}
                  >
                    <PlayerAvatar avatarId={p.avatar} size={42} />
                  </div>
                  {p.isHost && (
                    <span
                      title="Chủ bàn"
                      style={{
                        position: 'absolute',
                        top: -5,
                        right: -4,
                        width: 18,
                        height: 18,
                        borderRadius: '50%',
                        backgroundColor: 'var(--mustard)',
                        color: 'var(--ink-primary)',
                        display: 'grid',
                        placeItems: 'center',
                      }}
                    >
                      <IconCrown size={11} />
                    </span>
                  )}
                  {p.connected && p.isReady && !p.isHost && (
                    <span
                      title="Sẵn sàng"
                      style={{
                        position: 'absolute',
                        bottom: -1,
                        right: -2,
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        backgroundColor: 'var(--pine)',
                        color: '#FFFFFF',
                        border: '2px solid #FAF7F0',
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
                    fontSize: 12,
                    fontWeight: isMe ? 700 : 600,
                    color: p.connected ? 'var(--ink-primary)' : 'var(--ink-muted)',
                    lineHeight: 1.25,
                    textAlign: 'center',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                    overflow: 'hidden',
                    wordBreak: 'break-word',
                    maxWidth: '100%',
                  }}
                >
                  {p.name}
                  {isMe ? ' (Bạn)' : ''}
                </span>
                {!p.connected && (
                  <span style={{ fontSize: 10.5, fontWeight: 600, color: 'var(--danger)' }}>
                    Mất mạng
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Thanh hành động nhanh khi chủ bàn chạm vào một thành viên để chuyển quyền */}
      {isHost && selectedMember && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            padding: '10px 14px',
            borderRadius: 12,
            backgroundColor: '#FFFFFF',
            border: '1px solid var(--border-ink)',
            fontSize: 13.5,
          }}
        >
          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            Chuyển chủ bàn cho <strong>{selectedMember.name}</strong>?
          </span>
          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
            <button
              type="button"
              className="btn btn-soft btn-sm"
              style={{ minHeight: 34 }}
              onClick={() => {
                onTransferHost(selectedMember.id);
                setSelectedMemberId(null);
              }}
            >
              Chuyển
            </button>
            <button
              type="button"
              className="btn-text"
              style={{ minHeight: 34, fontSize: 13, color: 'var(--ink-muted)' }}
              onClick={() => setSelectedMemberId(null)}
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {/* Trạng thái gọn 1 dòng */}
      <p
        role="status"
        style={{
          fontSize: 13.5,
          color: 'var(--ink-muted)',
          textAlign: 'center',
        }}
      >
        {lastEventMessage ??
          (count < 2
            ? 'Gửi mã bàn hoặc QR để rủ bạn vào ngồi chung.'
            : isHost
              ? 'Chạm vào avatar bạn bè nếu muốn chuyển quyền chủ bàn.'
              : 'Hội đông đủ rồi — chờ chủ bàn bấm chơi nha!')}
      </p>
    </section>
  );
};
