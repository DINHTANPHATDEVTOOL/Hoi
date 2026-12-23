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
  'doi-sac': '#3B76A8',
  'tin-hay-xao': '#B9462E',
  'ai-la-thu-pham': '#285847',
  'mat-thu-quan-nho': '#594A82',
  'dem-o-hoi': '#172E2A',
  'ua-ve-gi-vay': '#C76B47',
  'meo-quay': '#B9462E',
  'lu-ngon-tu': '#7A4E8C',
  'ca-dao-tuc-ngu': '#285847',
  'khong-phai-tai-tao': '#B9462E',
  'dien-toi-ben': '#7A4E8C',
  'cung-tao-khong': '#C89B2D',
  'noi-lien-coi': '#B9462E',
  'chot-don-cai-nay': '#B9462E',
  'gianh-mic-di': '#285847',
  'nhiem-vu-trong-ban': '#7A4E8C',
  'co-ty-phu': '#285847',
  'co-ca-ngua': '#B9462E',
};

/**
 * MỘT KHÔNG GIAN QUÁN CÀ PHÊ LIỀN MẠCH DUY NHẤT:
 * - Bỏ khung hộp bao quanh cảnh quán; cửa sổ (mây trôi), ánh nắng và chậu cây hòa thẳng vào nền kem #FAF7F0.
 * - Chỉ có MỘT chiếc bàn duy nhất nơi bộ bài, cốc cà phê bốc hơi và avatar bạn bè ngồi chung với nhau
 *   (nhóm <= 6 ngồi quanh bàn oval; nhóm 7–12 xếp lưới avatar rõ ràng ngay phía trước cảnh quán).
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

  // 6 ghế quanh ĐÚNG CHIẾC BÀN OVAL duy nhất
  const ovalSeats = [
    { left: 50, top: 15 },
    { left: 85, top: 32 },
    { left: 85, top: 76 },
    { left: 50, top: 91 },
    { left: 15, top: 76 },
    { left: 15, top: 32 },
  ];

  const selectedMember = selectedMemberId
    ? players.find((p) => p.id === selectedMemberId) ?? null
    : null;

  return (
    <section
      aria-label="Bàn quen của hội"
      style={{
        position: 'relative',
        overflow: 'hidden',
        background:
          'linear-gradient(180deg, #F3EEE1 0%, #F7F3E9 52%, #FAF7F0 100%)',
        padding: '4px 16px 12px',
      }}
    >
      {/* Phông cảnh quán cà phê nhẹ phía sau (không khung hộp, hòa thẳng vào nền kem) */}
      <svg
        viewBox="0 0 640 160"
        width="100%"
        preserveAspectRatio="xMidYMin slice"
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          width: '100%',
          height: 150,
          pointerEvents: 'none',
          opacity: 0.92,
        }}
      >
        {/* Cửa sổ bên trái + mây trôi chậm */}
        <clipPath id="cafe-open-win">
          <rect x="20" y="10" width="136" height="92" rx="14" />
        </clipPath>
        <rect x="20" y="10" width="136" height="92" rx="14" fill="#E1EFF2" />
        <g clipPath="url(#cafe-open-win)">
          <g className="cafe-cloud">
            <path
              d="M36 44C36 38 41 34 47 34C50 29 59 27 65 31C71 31 76 36 76 42C76 47 72 51 66 51H43C39 51 36 48 36 44Z"
              fill="#FFFFFF"
              opacity="0.92"
            />
            <path
              d="M104 64C104 60 108 56 113 56C116 52 123 51 128 54C133 54 137 58 137 63C137 67 134 70 129 70H109C106 70 104 67 104 64Z"
              fill="#FFFFFF"
              opacity="0.82"
            />
          </g>
        </g>
        <rect x="20" y="10" width="136" height="92" rx="14" fill="none" stroke="#285847" strokeWidth="2.4" opacity="0.65" />
        <line x1="88" y1="10" x2="88" y2="102" stroke="#285847" strokeWidth="2" opacity="0.5" />
        <line x1="20" y1="58" x2="156" y2="58" stroke="#285847" strokeWidth="2" opacity="0.5" />

        {/* Mảng ánh nắng mềm xiên qua tường */}
        <polygon
          className="cafe-sunlight"
          points="156,14 310,130 210,148 88,102"
          fill="#F2CB69"
          opacity="0.26"
        />

        {/* Chậu cây bên phải với 2 cụm lá nghiêng nhẹ */}
        <g transform="translate(556, 20)">
          <g className="cafe-leaf-a">
            <path d="M24 64C8 54 4 32 15 18C29 27 33 48 24 64Z" fill="#3D7B63" opacity="0.85" />
            <path d="M24 64C19 42 24 20 38 8C47 24 40 48 24 64Z" fill="#285847" opacity="0.85" />
          </g>
          <g className="cafe-leaf-b">
            <path d="M30 66C42 52 56 42 63 28C51 24 36 42 30 66Z" fill="#4C9174" opacity="0.82" />
          </g>
          <path d="M14 64H46L41 96C40 99 37 101 34 101H26C23 101 20 99 19 96L14 64Z" fill="#C9735B" opacity="0.85" />
          <rect x="10" y="59" width="40" height="8" rx="4" fill="#B9462E" opacity="0.85" />
        </g>
      </svg>

      {/* Nội dung bàn + thành viên đặt trực tiếp trong cùng không gian quán */}
      <div style={{ position: 'relative', zIndex: 2, maxWidth: 460, margin: '0 auto', display: 'grid', gap: 12 }}>
        {/* Nhãn nhỏ gọn hiển thị số người đang ngồi */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--ink-secondary)',
          }}
        >
          <span>Trong bàn ({count}/{maxPlayers})</span>
          <span aria-hidden="true">·</span>
          <span style={{ color: 'var(--pine)' }}>{readyCount}/{connectedCount} sẵn sàng</span>
        </div>

        {/* MỘT chiếc bàn oval duy nhất cho nhóm <= 6 người (có bộ bài + cốc cà phê nóng ở chính giữa!) */}
        {!useGridSeating ? (
          <div
            style={{
              position: 'relative',
              width: '100%',
              maxWidth: 360,
              height: 268,
              margin: '0 auto',
            }}
          >
            {/* Mặt bàn oval duy nhất có bộ bài đổi màu + cốc cà phê đang bốc hơi */}
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                left: '50%',
                top: '53%',
                transform: 'translate(-50%, -50%)',
                width: 152,
                height: 84,
                borderRadius: 999,
                backgroundColor: '#FFFFFF',
                border: '2px solid #285847',
                boxShadow: '0 8px 24px rgba(32, 59, 50, 0.08)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <svg width="118" height="58" viewBox="0 0 118 58" fill="none">
                {/* Bộ bài đổi màu theo trò đang chọn */}
                <g transform="translate(18, 11)">
                  <rect x="0" y="5" width="24" height="32" rx="5" transform="rotate(-10 12 21)" fill="#EAF2EC" stroke="#203B32" strokeWidth="1.8" />
                  <rect x="13" y="3" width="24" height="32" rx="5" transform="rotate(7 25 19)" fill={deckAccent} stroke="#203B32" strokeWidth="1.8" />
                  <circle cx="25" cy="19" r="3.6" fill="#FAF7F0" />
                </g>
                {/* Cốc cà phê + 2 nét hơi nóng */}
                <g transform="translate(68, 15)">
                  <path className="cafe-steam-1" d="M9 5C6 0 12 -5 9 -10" stroke="#68736C" strokeWidth="1.8" strokeLinecap="round" />
                  <path className="cafe-steam-2" d="M18 3C15 -2 21 -7 18 -12" stroke="#68736C" strokeWidth="1.8" strokeLinecap="round" />
                  <rect x="3" y="10" width="22" height="19" rx="5" fill="#FAF7F0" stroke="#203B32" strokeWidth="1.8" />
                  <path d="M25 14H28.5C30.8 14 32 15.8 32 18C32 20.2 30.8 22 28.5 22H25" stroke="#203B32" strokeWidth="1.8" />
                  <ellipse cx="14" cy="11" rx="9" ry="2.2" fill="#7D5438" />
                </g>
              </svg>
            </div>

            {ovalSeats.map((pos, idx) => {
              const p = players[idx];
              if (!p) {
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
                      backgroundColor: 'rgba(255, 255, 255, 0.6)',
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
          /* Nhóm đông (7–12 người): lưới avatar rõ ràng đặt thẳng trong không gian quán cà phê */
          <div style={{ display: 'grid', gap: 14, paddingTop: 10 }}>
            {/* Biểu tượng nhỏ bộ bài + cốc cà phê giữa bàn */}
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '6px 16px',
                  borderRadius: 999,
                  backgroundColor: 'rgba(255, 255, 255, 0.9)',
                  border: '1.5px solid #285847',
                }}
              >
                <svg width="58" height="28" viewBox="0 0 118 58" fill="none" aria-hidden="true">
                  <g transform="translate(8, 10)">
                    <rect x="0" y="5" width="24" height="32" rx="5" transform="rotate(-10 12 21)" fill="#EAF2EC" stroke="#203B32" strokeWidth="2" />
                    <rect x="13" y="3" width="24" height="32" rx="5" transform="rotate(7 25 19)" fill={deckAccent} stroke="#203B32" strokeWidth="2" />
                  </g>
                  <g transform="translate(64, 14)">
                    <path className="cafe-steam-1" d="M9 5C6 0 12 -5 9 -10" stroke="#68736C" strokeWidth="2" strokeLinecap="round" />
                    <rect x="3" y="10" width="22" height="19" rx="5" fill="#FAF7F0" stroke="#203B32" strokeWidth="2" />
                    <path d="M25 14H28.5C30.8 14 32 15.8 32 18C32 20.2 30.8 22 28.5 22H25" stroke="#203B32" strokeWidth="2" />
                  </g>
                </svg>
                <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--pine)' }}>
                  Bàn đông đủ rồi!
                </span>
              </div>
            </div>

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
          </div>
        )}

        {/* Thanh chuyển quyền gọn khi chủ bàn chạm vào thành viên */}
        {isHost && selectedMember && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              padding: '8px 12px',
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

        <p role="status" style={{ fontSize: 13, color: 'var(--ink-muted)', textAlign: 'center' }}>
          {lastEventMessage ??
            (count < 2
              ? 'Gửi mã bàn hoặc QR để rủ bạn vào ngồi chung.'
              : isHost
                ? 'Chọn trò bên dưới rồi bấm chơi thôi!'
                : 'Chờ chủ bàn chọn trò và bắt đầu nha!')}
        </p>
      </div>
    </section>
  );
};
