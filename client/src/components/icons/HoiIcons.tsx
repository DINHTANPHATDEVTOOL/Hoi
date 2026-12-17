import React from 'react';

interface IconProps extends React.SVGProps<SVGSVGElement> {
  size?: number;
}

const baseProps = (size = 20): React.SVGProps<SVGSVGElement> => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
});

export const IconPlusBox: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

export const IconTicketKey: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5h11A2.5 2.5 0 0 1 20 7.5V10a2 2 0 1 0 0 4v2.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 16.5V14a2 2 0 1 0 0-4V7.5Z" />
    <path d="M10 9.5h4M10 14.5h4" />
  </svg>
);

export const IconQrCode: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1" />
    <rect x="14" y="3.5" width="6.5" height="6.5" rx="1" />
    <rect x="3.5" y="14" width="6.5" height="6.5" rx="1" />
    <path d="M14 14h2.5v2.5H14zM18.5 14v2M14 19.5h2M18.5 18.5h2v2h-2z" />
  </svg>
);

export const IconCopy: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="8.5" y="8.5" width="11" height="12" rx="2" />
    <path d="M15.5 8.5V6a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
  </svg>
);

export const IconLink: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M9.5 14.5 14.5 9.5" />
    <path d="M11 6.5 13 4.5a3.5 3.5 0 0 1 5 5l-2 2" />
    <path d="M13 17.5 11 19.5a3.5 3.5 0 0 1-5-5l2-2" />
  </svg>
);

export const IconLock: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 1 1 7 0v3" />
    <circle cx="12" cy="15.5" r="1" fill="currentColor" stroke="none" />
  </svg>
);

export const IconUnlock: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8.5 10.5V7.5a3.5 3.5 0 0 1 6.6-1.6" />
  </svg>
);

export const IconCrown: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M3.5 17.5h17l-1.3-9-4.2 3.3L12 6.5l-3 5.3-4.2-3.3-1.3 9Z" />
    <path d="M5 20.5h14" />
  </svg>
);

export const IconCheck: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M5 12.5 9.5 17 19 7.5" />
  </svg>
);

export const IconClock: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

export const IconShuffle: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M17 4.5 20 7.5 17 10.5" />
    <path d="M4 16.5h3.5a4 4 0 0 0 3.2-1.6l3.6-4.8A4 4 0 0 1 17.5 7.5H20" />
    <path d="M17 13.5 20 16.5 17 19.5" />
    <path d="M4 7.5h3.5a4 4 0 0 1 3.2 1.6l.6.8M13.2 14.3l1.1 1.4a4 4 0 0 0 3.2 1.6H20" />
  </svg>
);

export const IconSkip: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M5.5 6.5 13 12l-7.5 5.5V6.5Z" />
    <path d="M17.5 6.5v11" />
  </svg>
);

export const IconPause: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <rect x="6.5" y="5" width="3.8" height="14" rx="1.2" />
    <rect x="13.7" y="5" width="3.8" height="14" rx="1.2" />
  </svg>
);

export const IconSliders: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M4 7h16M4 17h16" />
    <circle cx="9" cy="7" r="2.2" fill="var(--bg-paper)" />
    <circle cx="15" cy="17" r="2.2" fill="var(--bg-paper)" />
  </svg>
);

export const IconUsers: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="9" cy="8.5" r="3" />
    <path d="M3.5 18.5a5.5 5.5 0 0 1 11 0" />
    <circle cx="16.5" cy="9.5" r="2.3" />
    <path d="M16.5 14a4.2 4.2 0 0 1 4 4.5" />
  </svg>
);

export const IconFlame: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M12.2 3.5c.6 3.2-2.2 4.7-2.2 7.5 0 1.4 1 2.4 2.2 2.4 1.3 0 2.3-1.1 2.4-2.8 2.4 1.4 3.6 3.4 3.6 5.6A6.2 6.2 0 0 1 12 22a6.2 6.2 0 0 1-6.2-6.2c0-3.4 2.1-6.4 6.4-12.3Z" />
  </svg>
);

export const IconLamp: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M9 5h6l2 8H7l2-8Z" />
    <path d="M12 5V3M8 13v3a4 4 0 0 0 8 0v-3M7 20.5h10" />
  </svg>
);

export const IconClap: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M7.5 14.5 12 10l4.5 4.5a3.2 3.2 0 0 1-4.5 4.5l-4.5-4.5Z" />
    <path d="M12 4v2.5M6.5 6.5l1.8 1.8M17.5 6.5l-1.8 1.8" />
  </svg>
);

export const IconCheers: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M6.5 5h4.5l-.8 5.2a2.5 2.5 0 0 1-4.8-.5L6.5 5Z" />
    <path d="M8.4 12.2 7.5 19M5.5 19h4" />
    <path d="M13 5h4.5l1.1 4.7a2.5 2.5 0 0 1-4.8.5L13 5Z" />
    <path d="M15.6 12.2 16.5 19M14.5 19h4" />
  </svg>
);

export const IconSpark: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M12 3.5 14 9.5 20 11.5 14 13.5 12 19.5 10 13.5 4 11.5 10 9.5 12 3.5Z" />
  </svg>
);

export const IconClose: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

export const IconArrowLeft: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M19 12H5M11 6l-6 6 6 6" />
  </svg>
);

export const IconArrowRight: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export const IconEyeOff: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M3.5 3.5 20.5 20.5" />
    <path d="M9.9 5.3A9.6 9.6 0 0 1 12 5c5.2 0 8.5 4.2 9.5 7-0.5 1.3-1.4 2.8-2.8 4" />
    <path d="M6.4 7.7C4.5 9.1 3.3 10.8 2.5 12c1 2.8 4.3 7 9.5 7 1.4 0 2.7-.3 3.9-.8" />
  </svg>
);

export const IconWifi: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M4.5 9.5a11 11 0 0 1 15 0" />
    <path d="M7.8 13a6.5 6.5 0 0 1 8.4 0" />
    <circle cx="12" cy="17.2" r="1.2" fill="currentColor" stroke="none" />
  </svg>
);

export const IconBookHelp: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M4.5 5.5A2.5 2.5 0 0 1 7 3h12.5v16.5H7a2.5 2.5 0 0 0-2.5 2V5.5Z" />
    <path d="M4.5 19.5A2.5 2.5 0 0 1 7 17h12.5" />
    <path d="M10.2 8.2a2 2 0 1 1 2.9 1.8c-.7.4-1.1.8-1.1 1.5" />
    <circle cx="12" cy="14" r="0.9" fill="currentColor" stroke="none" />
  </svg>
);

export const IconEye: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <path d="M2.5 12c1.4-3.2 4.7-6.5 9.5-6.5s8.1 3.3 9.5 6.5c-1.4 3.2-4.7 6.5-9.5 6.5S3.9 15.2 2.5 12Z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

export const IconSearch: React.FC<IconProps> = ({ size = 20, ...rest }) => (
  <svg {...baseProps(size)} {...rest}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4.5 4.5" />
  </svg>
);
