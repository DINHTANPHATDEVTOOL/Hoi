import React from 'react';

export type AvatarId =
  | 'fox'
  | 'owl'
  | 'lantern'
  | 'teapot'
  | 'tent'
  | 'pine'
  | 'compass'
  | 'notebook'
  | 'beret'
  | 'glasses'
  | 'buns'
  | 'scarf';

export type AvatarStatus = 'waiting' | 'active' | 'winner' | 'eliminated' | 'offline';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  bg: string;
  src: string;
}

/**
 * Bộ 12 avatar nhân vật chibi nguyên bản của HỘI (giữ nguyên 8 mã AvatarId cũ để tương thích phòng đang lưu + 4 mã mới).
 */
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'fox', label: 'Áo Hoodie', bg: '#E6EBD2', src: '/art/avatars/char-hoodie.webp' },
  { id: 'owl', label: 'Kẹp Hoa', bg: '#FCE6D6', src: '/art/avatars/char-bob.webp' },
  { id: 'lantern', label: 'Mũ Tai Bèo', bg: '#FDF1CF', src: '/art/avatars/char-bucket.webp' },
  { id: 'teapot', label: 'Kính Vàng', bg: '#FCE2DE', src: '/art/avatars/char-ponytail.webp' },
  { id: 'tent', label: 'Yếm Bò', bg: '#DDF0FA', src: '/art/avatars/char-overalls.webp' },
  { id: 'pine', label: 'Mũ Len', bg: '#DFF2E7', src: '/art/avatars/char-beanie.webp' },
  { id: 'beret', label: 'Mũ Nồi', bg: '#F7E5DF', src: '/art/avatars/char-beret.webp' },
  { id: 'glasses', label: 'Kính Tròn', bg: '#F5E9CE', src: '/art/avatars/char-glasses.webp' },
  { id: 'buns', label: 'Kẹp Sao', bg: '#DCEEE4', src: '/art/avatars/char-buns.webp' },
  { id: 'compass', label: 'Túi Vải', bg: '#F9ECCC', src: '/art/avatars/char-tote.webp' },
  { id: 'notebook', label: 'Băng Đô', bg: '#DFECF5', src: '/art/avatars/char-headband.webp' },
  { id: 'scarf', label: 'Khăn Len', bg: '#F7E3D7', src: '/art/avatars/char-scarf.webp' },
];

const STATUS_BADGE: Record<AvatarStatus, { bg: string; fg: string; label: string; symbol: string }> = {
  waiting: { bg: '#68736C', fg: '#FFFFFF', label: 'Đang chờ', symbol: '•' },
  active: { bg: '#C95435', fg: '#FFFFFF', label: 'Tới lượt', symbol: '★' },
  winner: { bg: '#E2B447', fg: '#203B32', label: 'Chiến thắng', symbol: '♛' },
  eliminated: { bg: '#8C353B', fg: '#FFFFFF', label: 'Đã loại', symbol: '✕' },
  offline: { bg: '#57534E', fg: '#FFFFFF', label: 'Mất mạng', symbol: '!' },
};

export const PlayerAvatar: React.FC<{
  avatarId: AvatarId;
  size?: number;
  className?: string;
  status?: AvatarStatus;
}> = ({ avatarId, size = 40, className, status }) => {
  const meta = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const badge = status ? STATUS_BADGE[status] : null;
  const badgeSize = Math.max(13, Math.round(size * 0.36));

  return (
    <span
      className={className}
      aria-label={badge ? `${meta.label} (${badge.label})` : meta.label}
      style={{
        position: 'relative',
        display: 'inline-block',
        width: size,
        height: size,
        flexShrink: 0,
      }}
    >
      <span
        style={{
          display: 'block',
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          backgroundColor: meta.bg,
          border: status === 'active' ? '2px solid #C95435' : status === 'winner' ? '2px solid #E2B447' : '1.5px solid #29251F',
          boxShadow:
            status === 'active'
              ? '0 0 0 2px rgba(242, 206, 114, 0.72)'
              : 'inset 0 0 0 1px rgba(250, 245, 236, 0.45)',
          filter: status === 'eliminated' || status === 'offline' ? 'grayscale(0.65) opacity(0.75)' : undefined,
        }}
      >
        <img
          src={meta.src}
          alt={meta.label}
          loading="lazy"
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            display: 'block',
          }}
        />
      </span>
      {badge && (
        <span
          title={badge.label}
          style={{
            position: 'absolute',
            right: -2,
            bottom: -2,
            width: badgeSize,
            height: badgeSize,
            borderRadius: '50%',
            backgroundColor: badge.bg,
            color: badge.fg,
            border: '1.5px solid #FAF7F0',
            fontSize: Math.max(8, Math.round(badgeSize * 0.62)),
            fontWeight: 900,
            display: 'grid',
            placeItems: 'center',
            lineHeight: 1,
          }}
        >
          {badge.symbol}
        </span>
      )}
    </span>
  );
};

/**
 * Nhân vật chibi 3D nguyên người ngồi ghế gỗ (tách nền trong suốt WebP)
 * dùng trực tiếp khi ngồi quanh bàn chơi ở Sảnh và trong các màn chơi!
 */
export const ChibiSeatedFigure: React.FC<{
  avatarId: AvatarId;
  height?: number;
  flipX?: boolean;
  active?: boolean;
  dimmed?: boolean;
  className?: string;
}> = ({ avatarId, height = 74, flipX = false, active = false, dimmed = false, className }) => {
  const meta = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  const seatedSrc = `/art/chibi-seated/${meta.id}.webp`;

  return (
    <span
      className={className}
      aria-label={meta.label}
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'flex-end',
        justifyContent: 'center',
        height,
        width: Math.round(height * 0.68),
        flexShrink: 0,
        pointerEvents: 'none',
      }}
    >
      {/* Vòng sáng vàng dưới chân ghế khi đang tới lượt */}
      {active && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            bottom: -1,
            left: '50%',
            width: Math.round(height * 0.62),
            height: Math.round(height * 0.2),
            transform: 'translateX(-50%)',
            borderRadius: '50%',
            background: 'rgba(242, 203, 105, 0.52)',
            border: '2px solid #C95435',
            boxShadow: '0 0 10px rgba(242, 203, 105, 0.85)',
          }}
        />
      )}
      {/* Bóng đổ mềm dưới chân ghế gỗ */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          bottom: 0,
          left: '50%',
          width: Math.round(height * 0.52),
          height: Math.round(height * 0.14),
          transform: 'translateX(-50%)',
          borderRadius: '50%',
          background: 'radial-gradient(ellipse, rgba(32, 24, 14, 0.32) 0%, rgba(32, 24, 14, 0) 74%)',
        }}
      />
      <img
        src={seatedSrc}
        alt={meta.label}
        loading="lazy"
        className={active ? 'hoi-3d-pawn-bob' : undefined}
        style={{
          position: 'relative',
          height: '100%',
          width: 'auto',
          objectFit: 'contain',
          display: 'block',
          transform: flipX ? 'scaleX(-1)' : undefined,
          filter: dimmed
            ? 'grayscale(0.7) opacity(0.62)'
            : 'drop-shadow(0 3px 4px rgba(28, 22, 14, 0.22))',
        }}
      />
    </span>
  );
};
