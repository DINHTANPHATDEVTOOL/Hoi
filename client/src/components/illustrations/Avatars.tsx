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
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'fox', label: 'Cáo Đồi', bg: '#F4E0D5' },
  { id: 'owl', label: 'Cú Đêm', bg: '#DCE6E1' },
  { id: 'lantern', label: 'Đèn Dầu', bg: '#F5E9CC' },
  { id: 'teapot', label: 'Ấm Trà', bg: '#E8DEC9' },
  { id: 'tent', label: 'Lều Vải', bg: '#DCE6E1' },
  { id: 'pine', label: 'Thông Non', bg: '#F5E9CC' },
  { id: 'compass', label: 'La Bàn', bg: '#F4E0D5' },
  { id: 'notebook', label: 'Sổ Tay', bg: '#E8DEC9' },
];

export const PlayerAvatar: React.FC<{
  avatarId: AvatarId;
  size?: number;
  className?: string;
}> = ({ avatarId, size = 40, className }) => {
  const meta = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label={meta.label}
      style={{ flexShrink: 0, display: 'block' }}
    >
      <circle cx="22" cy="22" r="20.5" fill={meta.bg} stroke="#29251F" strokeWidth="1.75" />
      {avatarId === 'fox' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M12 16l4 5 6-2 6 2 4-5-1 12-9 5-9-5-1-12Z" fill="#C76B47" />
          <path d="M13 24l9 9 9-9-4.5 1-4.5 3-4.5-3-4.5-1Z" fill="#FAF5EC" />
          <circle cx="18" cy="22" r="1.2" fill="#29251F" stroke="none" />
          <circle cx="26" cy="22" r="1.2" fill="#29251F" stroke="none" />
          <circle cx="22" cy="26.5" r="1.4" fill="#29251F" stroke="none" />
        </g>
      )}
      {avatarId === 'owl' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M14 14l4 3h8l4-3v13a8 8 0 0 1-16 0V14Z" fill="#294C42" />
          <circle cx="18.2" cy="21" r="3.2" fill="#FAF5EC" />
          <circle cx="25.8" cy="21" r="3.2" fill="#FAF5EC" />
          <circle cx="18.2" cy="21" r="1.2" fill="#29251F" stroke="none" />
          <circle cx="25.8" cy="21" r="1.2" fill="#29251F" stroke="none" />
          <path d="M20.5 24.5h3L22 27.5l-1.5-3Z" fill="#D6AD54" />
        </g>
      )}
      {avatarId === 'lantern' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17 13h10M19 10h6" />
          <rect x="15.5" y="13" width="13" height="16" rx="4" fill="#D6AD54" />
          <path d="M22 17c1.8 2 2.2 3.8 0 5.5-2.2-1.7-1.8-3.5 0-5.5Z" fill="#FAF5EC" />
          <path d="M14.5 29h15v3h-15v-3Z" fill="#C76B47" />
        </g>
      )}
      {avatarId === 'teapot' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 19h15v7a6 6 0 0 1-6 6h-3a6 6 0 0 1-6-6v-7Z" fill="#C76B47" />
          <path d="M29 20.5h3a2.5 2.5 0 0 1 0 5h-3" />
          <path d="M14 21l-4-2v3l4 2" fill="#C76B47" />
          <path d="M17 16.5h9v2.5h-9v-2.5Z" fill="#D6AD54" />
          <circle cx="21.5" cy="15" r="1.3" fill="#29251F" stroke="none" />
        </g>
      )}
      {avatarId === 'tent' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M10 31L22 13l12 18H10Z" fill="#D6AD54" />
          <path d="M18.5 31L22 22l3.5 9h-7Z" fill="#294C42" />
          <line x1="22" y1="10" x2="22" y2="13" strokeLinecap="round" />
        </g>
      )}
      {avatarId === 'pine' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M13 29L22 15l9 14H13Z" fill="#294C42" />
          <path d="M15.5 21L22 11l6.5 10h-13Z" fill="#294C42" />
          <line x1="22" y1="29" x2="22" y2="34" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      )}
      {avatarId === 'compass' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <circle cx="22" cy="22" r="10.5" fill="#FAF5EC" />
          <path d="M22 14.5l3 7.5-3 7.5-3-7.5 3-7.5Z" fill="#C76B47" />
          <path d="M22 22l3 0-3 7.5-3-7.5 3 0Z" fill="#294C42" />
          <circle cx="22" cy="22" r="1.5" fill="#D6AD54" stroke="none" />
        </g>
      )}
      {avatarId === 'notebook' && (
        <g stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round">
          <rect x="13.5" y="11.5" width="17" height="21" rx="2.5" fill="#294C42" />
          <rect x="17" y="15.5" width="10" height="5" rx="1" fill="#FAF5EC" />
          <line x1="17" y1="24.5" x2="27" y2="24.5" stroke="#D6AD54" strokeLinecap="round" />
          <line x1="17" y1="28" x2="23.5" y2="28" stroke="#FAF5EC" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};
