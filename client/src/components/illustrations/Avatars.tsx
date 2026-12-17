import React from 'react';

export type AvatarId =
  | 'fox'
  | 'owl'
  | 'lantern'
  | 'teapot'
  | 'tent'
  | 'pine'
  | 'compass'
  | 'notebook';

export interface AvatarOption {
  id: AvatarId;
  label: string;
  bg: string;
  src: string;
}

/**
 * Bộ 8 biểu tượng đại diện vẽ tay phong cách gouache Đà Lạt (giữ nguyên mã AvatarId để tương thích phòng cũ).
 */
export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'fox', label: 'Hoa Cúc', bg: '#F4E0D5', src: '/art/avatars/fox.jpg' },
  { id: 'owl', label: 'Thư Sáp', bg: '#DCE6E1', src: '/art/avatars/owl.jpg' },
  { id: 'lantern', label: 'Đèn Dầu', bg: '#F5E9CC', src: '/art/avatars/lamp.jpg' },
  { id: 'teapot', label: 'Tách Trà', bg: '#E8DEC9', src: '/art/avatars/mug.jpg' },
  { id: 'tent', label: 'Ấm Trà', bg: '#DCE6E1', src: '/art/avatars/tent.jpg' },
  { id: 'pine', label: 'Quả Thông', bg: '#F5E9CC', src: '/art/avatars/pine.jpg' },
  { id: 'compass', label: 'La Bàn', bg: '#F4E0D5', src: '/art/avatars/compass.jpg' },
  { id: 'notebook', label: 'Sao Đêm', bg: '#E8DEC9', src: '/art/avatars/star.jpg' },
];

export const PlayerAvatar: React.FC<{
  avatarId: AvatarId;
  size?: number;
  className?: string;
}> = ({ avatarId, size = 40, className }) => {
  const meta = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];

  return (
    <span
      className={className}
      aria-label={meta.label}
      style={{
        display: 'inline-block',
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        flexShrink: 0,
        backgroundColor: meta.bg,
        border: '1.5px solid #29251F',
        boxShadow: 'inset 0 0 0 1px rgba(250, 245, 236, 0.45)',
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
  );
};
