import React from 'react';
import { PlayerAvatar, type AvatarId } from '../illustrations/Avatars';

/* ============================================================================
   BỘ COMPONENT DÙNG CHUNG HỘI (Section 5)
   Tách hoàn toàn lớp hiển thị khỏi luật game & giao thức Socket.IO.
   ============================================================================ */

const DUPLICATE_RING_PALETTE = [
  '#C95435',
  '#2E7059',
  '#2A72A8',
  '#C29425',
  '#7D4F8E',
  '#B84B7A',
];

export const GameScene: React.FC<{
  children: React.ReactNode;
  surface?: 'paper' | 'wood' | 'night';
  maxWidth?: number;
  className?: string;
}> = ({ children, surface = 'paper', maxWidth = 960, className = '' }) => {
  const bgStyle: React.CSSProperties =
    surface === 'wood'
      ? {
          backgroundColor: '#5B4027',
          backgroundImage: "url('/art/boards/wood-table-bg.jpg')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }
      : surface === 'night'
      ? {
          background: 'linear-gradient(180deg, #1E362E 0%, #152620 100%)',
          color: '#FAF4E6',
        }
      : {
          backgroundColor: 'var(--bg-paper)',
        };

  return (
    <div
      className={`screen-enter ${className}`}
      style={{
        minHeight: '100dvh',
        padding: '10px 12px max(24px, env(safe-area-inset-bottom))',
        boxSizing: 'border-box',
        ...bgStyle,
      }}
    >
      <div style={{ maxWidth, margin: '0 auto', width: '100%' }}>{children}</div>
    </div>
  );
};

export const GameHeader: React.FC<{
  title: string;
  subtitle?: string;
  accentColor?: string;
  rightSlot?: React.ReactNode;
}> = ({ title, subtitle, accentColor = 'var(--pine)', rightSlot }) => (
  <header
    className="hoi-game-panel"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      padding: '8px 12px',
    }}
  >
    <div style={{ minWidth: 0 }}>
      <div
        style={{
          fontSize: 14,
          fontWeight: 800,
          color: accentColor,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {title}
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: 11.5,
            fontWeight: 600,
            color: 'var(--ink-muted)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
    {rightSlot && <div style={{ flexShrink: 0, display: 'flex', gap: 6 }}>{rightSlot}</div>}
  </header>
);

export const PlayerBadge: React.FC<{
  name: string;
  avatar: AvatarId;
  size?: number;
  isHost?: boolean;
  isReady?: boolean;
  isOffline?: boolean;
  isEliminated?: boolean;
  isActiveTurn?: boolean;
  isMe?: boolean;
  duplicateIndex?: number;
  metaText?: string;
  rightSlot?: React.ReactNode;
}> = ({
  name,
  avatar,
  size = 34,
  isHost,
  isReady,
  isOffline,
  isEliminated,
  isActiveTurn,
  isMe,
  duplicateIndex = 0,
  metaText,
  rightSlot,
}) => {
  const ringColor =
    duplicateIndex > 0
      ? DUPLICATE_RING_PALETTE[duplicateIndex % DUPLICATE_RING_PALETTE.length]
      : undefined;

  return (
    <div
      className={`hoi-player-pod ${isActiveTurn ? 'is-active' : ''}`}
      style={{
        opacity: isEliminated ? 0.52 : isOffline ? 0.72 : 1,
        borderColor: ringColor ?? undefined,
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
        {/* Avatar + lớp huy hiệu trạng thái tách riêng (không vẽ dính vào chân dung) */}
        <div
          style={{
            position: 'relative',
            flexShrink: 0,
            borderRadius: '50%',
            padding: ringColor ? 2 : 0,
            border: ringColor ? `2px solid ${ringColor}` : 'none',
          }}
        >
          <PlayerAvatar avatarId={avatar} size={size} />
          {isHost && (
            <span
              title="Chủ phòng"
              style={{
                position: 'absolute',
                top: -4,
                right: -3,
                width: 16,
                height: 16,
                borderRadius: '50%',
                background: 'var(--mustard)',
                border: '1.5px solid #FFFDF8',
                fontSize: 9,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              👑
            </span>
          )}
          {(isOffline || isReady) && (
            <span
              title={isOffline ? 'Đang nối lại' : 'Đã sẵn sàng'}
              style={{
                position: 'absolute',
                bottom: -2,
                right: -2,
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: isOffline ? '#C95435' : '#2E7059',
                border: '1.5px solid #FFFDF8',
                color: '#FFFFFF',
                fontSize: 8.5,
                fontWeight: 900,
                display: 'grid',
                placeItems: 'center',
              }}
            >
              {isOffline ? '!' : '✓'}
            </span>
          )}
        </div>

        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontSize: 13,
              fontWeight: 800,
              color: 'var(--ink-primary)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {name}
            {isMe ? ' (Bạn)' : ''}
          </div>
          {metaText && (
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ink-muted)' }}>
              {metaText}
            </div>
          )}
        </div>
      </div>

      {rightSlot && <div style={{ flexShrink: 0 }}>{rightSlot}</div>}
    </div>
  );
};

export const TurnIndicator: React.FC<{
  label: string;
  isMyTurn?: boolean;
}> = ({ label, isMyTurn }) => (
  <div
    role="status"
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      padding: '5px 12px',
      borderRadius: 'var(--radius-pill)',
      background: isMyTurn ? 'var(--mustard-tint)' : 'var(--pine-tint)',
      border: isMyTurn ? '1.5px solid var(--mustard-dark)' : '1.5px solid #B7D3C5',
      color: 'var(--ink-primary)',
      fontSize: 13,
      fontWeight: 800,
    }}
  >
    <span
      aria-hidden="true"
      style={{
        width: 8,
        height: 8,
        borderRadius: '50%',
        background: isMyTurn ? 'var(--coral)' : 'var(--pine)',
      }}
    />
    <span>{label}</span>
  </div>
);

export const PromptCard: React.FC<{
  eyebrow?: string;
  title: string;
  body?: string;
  accentColor?: string;
  children?: React.ReactNode;
}> = ({ eyebrow, title, body, accentColor = 'var(--pine)', children }) => (
  <section
    className="hoi-game-panel"
    style={{
      padding: '18px 16px',
      borderRadius: 'var(--radius-card)',
      display: 'grid',
      gap: 10,
      textAlign: 'center',
    }}
  >
    {eyebrow && (
      <div
        style={{
          fontSize: 12,
          fontWeight: 800,
          color: accentColor,
          letterSpacing: 0.4,
          textTransform: 'uppercase',
        }}
      >
        {eyebrow}
      </div>
    )}
    <h2 style={{ fontSize: 'clamp(20px, 5vw, 26px)', lineHeight: 1.35, fontWeight: 800 }}>
      {title}
    </h2>
    {body && (
      <p style={{ fontSize: 15, lineHeight: 1.5, color: 'var(--ink-secondary)' }}>{body}</p>
    )}
    {children}
  </section>
);

export const SecretCard: React.FC<{
  revealed: boolean;
  onToggle: () => void;
  hiddenLabel?: string;
  title: string;
  children: React.ReactNode;
}> = ({ revealed, onToggle, hiddenLabel = 'Chạm để mở thông tin bí mật', title, children }) => (
  <div
    className="hoi-game-panel"
    style={{
      padding: '14px 16px',
      borderRadius: 'var(--radius-card)',
      background: revealed ? '#FFFDF8' : 'linear-gradient(180deg, #2E7059 0%, #205240 100%)',
      color: revealed ? 'var(--ink-primary)' : '#FAF4E6',
      display: 'grid',
      gap: 10,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ fontSize: 13, fontWeight: 800 }}>{title}</span>
      <button
        type="button"
        className="hoi-3d-chip-btn"
        onClick={onToggle}
        style={{ minHeight: 32 }}
      >
        {revealed ? '🙈 Che lại' : '👀 Xem kín'}
      </button>
    </div>
    {revealed ? (
      children
    ) : (
      <div style={{ fontSize: 13.5, opacity: 0.9, padding: '8px 0' }}>{hiddenLabel}</div>
    )}
  </div>
);

export const ActionBar: React.FC<{
  children: React.ReactNode;
  sticky?: boolean;
}> = ({ children, sticky = false }) => (
  <div
    style={{
      position: sticky ? 'sticky' : 'relative',
      bottom: sticky ? 0 : undefined,
      zIndex: sticky ? 30 : undefined,
      padding: sticky ? '10px 0 max(10px, env(safe-area-inset-bottom))' : '4px 0',
      background: sticky ? 'rgba(247, 240, 225, 0.94)' : 'transparent',
      backdropFilter: sticky ? 'blur(6px)' : undefined,
      display: 'grid',
      gap: 8,
    }}
  >
    {children}
  </div>
);

export const GameTimer: React.FC<{
  seconds: number | null;
  paused?: boolean;
}> = ({ seconds, paused }) => {
  if (seconds === null && !paused) return null;
  const urgent = !paused && seconds !== null && seconds <= 10;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 5,
        padding: '4px 10px',
        borderRadius: 'var(--radius-pill)',
        background: paused
          ? 'var(--mustard-tint)'
          : urgent
          ? 'var(--danger-tint)'
          : 'var(--pine-tint)',
        border: paused
          ? '1.5px solid var(--mustard-dark)'
          : urgent
          ? '1.5px solid var(--danger)'
          : '1.5px solid #B7D3C5',
        color: urgent ? 'var(--danger)' : 'var(--ink-primary)',
        fontSize: 13,
        fontWeight: 800,
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {paused ? '⏸ Tạm dừng' : `⏱ ${seconds}s`}
    </span>
  );
};

export const GameDialog: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ open, title, onClose, children }) => {
  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(20, 14, 8, 0.56)',
        backdropFilter: 'blur(4px)',
        display: 'grid',
        placeItems: 'center',
        padding: 14,
      }}
    >
      <div
        className="hoi-game-panel"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: 420,
          maxHeight: '86dvh',
          overflowY: 'auto',
          borderRadius: 'var(--radius-dialog)',
          padding: '18px 16px',
          display: 'grid',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <h3 style={{ fontSize: 18, fontWeight: 800 }}>{title}</h3>
          <button
            type="button"
            className="hoi-3d-chip-btn"
            onClick={onClose}
            aria-label="Đóng"
            style={{ minHeight: 34, minWidth: 34, justifyContent: 'center' }}
          >
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const ResultPanel: React.FC<{
  title: string;
  subtitle?: string;
  showMedals?: boolean;
  rows: Array<{
    id: string;
    name: string;
    avatar: AvatarId;
    detail?: string;
    score?: string;
    rank?: number;
    highlight?: boolean;
  }>;
  actions?: React.ReactNode;
}> = ({ title, subtitle, showMedals = true, rows, actions }) => (
  <section
    className="hoi-game-panel"
    style={{
      padding: '18px 16px',
      borderRadius: 'var(--radius-dialog)',
      display: 'grid',
      gap: 14,
    }}
  >
    <div style={{ textAlign: 'center' }}>
      {showMedals && (
        <img
          src="/art/pieces/medal-1.webp"
          alt="Huy hiệu"
          style={{ width: 54, height: 54, objectFit: 'contain', margin: '0 auto 4px' }}
        />
      )}
      <h2 style={{ fontSize: 20, fontWeight: 900 }}>{title}</h2>
      {subtitle && (
        <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', marginTop: 4 }}>{subtitle}</p>
      )}
    </div>

    <div style={{ display: 'grid', gap: 8 }}>
      {rows.map((r) => (
        <div
          key={r.id}
          className={`hoi-player-pod ${r.highlight ? 'is-active' : ''}`}
          style={{ padding: '8px 10px' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
            {showMedals && r.rank && r.rank <= 3 && (
              <img
                src={`/art/pieces/medal-${r.rank}.webp`}
                alt={`Hạng ${r.rank}`}
                style={{ width: 30, height: 30, objectFit: 'contain' }}
              />
            )}
            <PlayerAvatar avatarId={r.avatar} size={32} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 13.5, fontWeight: 800 }}>{r.name}</div>
              {r.detail && (
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{r.detail}</div>
              )}
            </div>
          </div>
          {r.score && (
            <span style={{ fontSize: 13.5, fontWeight: 800, color: 'var(--pine)' }}>{r.score}</span>
          )}
        </div>
      ))}
    </div>

    {actions && <div style={{ display: 'grid', gap: 8 }}>{actions}</div>}
  </section>
);

export const ConnectionStatus: React.FC<{
  status: 'connected' | 'reconnecting' | 'waiting';
  message?: string;
}> = ({ status, message }) => {
  if (status === 'connected') return null;
  return (
    <div
      role="status"
      style={{
        padding: '9px 13px',
        borderRadius: 14,
        background: status === 'reconnecting' ? 'var(--mustard-tint)' : 'var(--pine-tint)',
        border:
          status === 'reconnecting'
            ? '1.5px solid var(--mustard-dark)'
            : '1.5px solid #B7D3C5',
        color: 'var(--ink-primary)',
        fontSize: 13,
        fontWeight: 700,
        display: 'flex',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 9,
          height: 9,
          borderRadius: '50%',
          background: status === 'reconnecting' ? 'var(--coral)' : 'var(--pine)',
          flexShrink: 0,
        }}
      />
      <span>
        {message ??
          (status === 'reconnecting'
            ? 'Đang nối lại với bàn chơi… Dữ liệu của bạn vẫn được giữ nguyên.'
            : 'Đang chờ cả hội sẵn sàng…')}
      </span>
    </div>
  );
};
