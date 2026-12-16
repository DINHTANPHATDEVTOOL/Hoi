import React from 'react';
import type { GameId } from '../../data/games';

/**
 * 10 bìa trò chơi minh họa riêng biệt theo cùng ngôn ngữ thiết kế in trên giấy.
 * Chỉ sử dụng 5 màu gốc của HỘI (#F3EBDD, #29251F, #294C42, #C76B47, #D6AD54).
 */
export const GameCoverArt: React.FC<{
  gameId: GameId;
  className?: string;
}> = ({ gameId, className }) => {
  return (
    <svg
      viewBox="0 0 140 100"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
      style={{ width: '100%', height: 'auto', display: 'block' }}
    >
      {gameId === 'truth-or-dare' && (
        <g>
          <rect width="140" height="100" fill="#294C42" />
          <circle cx="70" cy="52" r="34" fill="#1E3931" />
          {/* Hai lá bài xếp quạt: Thật (giấy ngà) & Thách (cam đất) */}
          <g transform="rotate(-12 56 54)">
            <rect x="34" y="22" width="44" height="58" rx="6" fill="#FAF5EC" stroke="#29251F" strokeWidth="2" />
            <circle cx="56" cy="48" r="10" fill="#294C42" stroke="#29251F" strokeWidth="1.6" />
            <path d="M52 48l3 3 5-6" stroke="#FAF5EC" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          <g transform="rotate(10 84 54)">
            <rect x="64" y="22" width="44" height="58" rx="6" fill="#C76B47" stroke="#29251F" strokeWidth="2" />
            <path
              d="M86 38c1 5-4 8-4 13 0 3.2 2.2 5.5 5 5.5 3.1 0 5.5-2.5 5.5-5.8 0-3.2-2-6-6.5-12.7Z"
              fill="#D6AD54"
              stroke="#29251F"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}

      {gameId === 'most-likely' && (
        <g>
          <rect width="140" height="100" fill="#D6AD54" />
          <path d="M0 72C40 58 98 84 140 66V100H0V72Z" fill="#C76B47" fillOpacity="0.25" />
          {/* Vòng tròn tia chỉ về tâm điểm */}
          <circle cx="70" cy="50" r="24" fill="#FAF5EC" stroke="#29251F" strokeWidth="2" />
          <circle cx="70" cy="45" r="7" fill="#294C42" stroke="#29251F" strokeWidth="1.6" />
          <path d="M58 63c2-7 8-10 12-10s10 3 12 10" stroke="#29251F" strokeWidth="2" strokeLinecap="round" />
          {/* 3 mũi tên chỉ vào giữa */}
          <path d="M22 30l18 10m0 0-7 2m7-2-2-7" stroke="#29251F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M118 30l-18 10m0 0 7 2m-7-2 2-7" stroke="#29251F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M24 76l18-10m0 0-2 7m2-7-7-2" stroke="#29251F" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {gameId === 'how-well' && (
        <g>
          <rect width="140" height="100" fill="#C76B47" />
          {/* Hai tách trà đối diện và sổ ghi chép */}
          <circle cx="70" cy="50" r="36" fill="#FAF5EC" fillOpacity="0.16" />
          <path d="M30 50h26v14a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10V50Z" fill="#FAF5EC" stroke="#29251F" strokeWidth="2" />
          <path d="M56 54h5a4 4 0 0 1 0 8h-5" stroke="#29251F" strokeWidth="2" />
          <path d="M84 50h26v14a10 10 0 0 1-10 10h-6a10 10 0 0 1-10-10V50Z" fill="#D6AD54" stroke="#29251F" strokeWidth="2" />
          <path d="M84 54h-5a4 4 0 0 0 0 8h5" stroke="#29251F" strokeWidth="2" />
          {/* Khói trà nối thành hình nhịp cầu */}
          <path d="M43 42c0-12 27-16 27-4 0-12 27-8 27 4" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" strokeDasharray="3 4" />
        </g>
      )}

      {gameId === 'two-truths' && (
        <g>
          <rect width="140" height="100" fill="#E8DEC9" />
          {/* 3 thẻ bài: 2 xanh thông (Thật) và 1 cam đất xoay nhẹ (Giả) */}
          <rect x="20" y="24" width="30" height="52" rx="5" fill="#294C42" stroke="#29251F" strokeWidth="2" />
          <path d="M29 50l4 4 8-9" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          <rect x="55" y="24" width="30" height="52" rx="5" fill="#294C42" stroke="#29251F" strokeWidth="2" />
          <path d="M64 50l4 4 8-9" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

          <g transform="rotate(8 105 50)">
            <rect x="90" y="24" width="30" height="52" rx="5" fill="#C76B47" stroke="#29251F" strokeWidth="2" />
            <path d="M101 44c0-3 2-5 4.5-5s4.5 2 4.5 4.5c0 2.8-3.5 3.5-3.5 6.5" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" />
            <circle cx="106.5" cy="55.5" r="1.5" fill="#FAF5EC" />
          </g>
        </g>
      )}

      {gameId === 'anonymous-box' && (
        <g>
          <rect width="140" height="100" fill="#294C42" />
          {/* Phong bì giấy ngà đóng dấu sáp cam đất */}
          <rect x="26" y="24" width="88" height="54" rx="6" fill="#FAF5EC" stroke="#29251F" strokeWidth="2" />
          <path d="M28 27l42 30 42-30" stroke="#29251F" strokeWidth="2" strokeLinejoin="round" />
          <circle cx="70" cy="54" r="9" fill="#C76B47" stroke="#29251F" strokeWidth="1.8" />
          <circle cx="70" cy="54" r="4" fill="#D6AD54" />
        </g>
      )}

      {gameId === 'untold-stories' && (
        <g>
          <rect width="140" height="100" fill="#29251F" />
          {/* Ánh đèn dầu ấm trên nền đêm sâu */}
          <circle cx="70" cy="48" r="32" fill="#D6AD54" fillOpacity="0.2" />
          <circle cx="70" cy="48" r="20" fill="#D6AD54" fillOpacity="0.35" />
          <rect x="58" y="34" width="24" height="30" rx="8" fill="#D6AD54" stroke="#FAF5EC" strokeWidth="1.8" />
          <path d="M70 42c3 3.5 3.5 7 0 10.5-3.5-3.5-3-7 0-10.5Z" fill="#FAF5EC" />
          <rect x="54" y="64" width="32" height="8" rx="3" fill="#C76B47" stroke="#FAF5EC" strokeWidth="1.6" />
          <path d="M62 28h16M70 22v6" stroke="#FAF5EC" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      )}

      {gameId === 'team-cipher' && (
        <g>
          <rect width="140" height="100" fill="#E8DEC9" />
          {/* Bong bóng diễn tả bằng lời + động tác bàn tay cho đồng đội đoán */}
          <rect x="20" y="20" width="60" height="36" rx="8" fill="#294C42" stroke="#29251F" strokeWidth="1.8" />
          <path d="M36 56l-8 10 18-10" fill="#294C42" stroke="#29251F" strokeWidth="1.8" strokeLinejoin="round" />
          <line x1="32" y1="33" x2="66" y2="33" stroke="#FAF5EC" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="32" y1="43" x2="54" y2="43" stroke="#D6AD54" strokeWidth="2.2" strokeLinecap="round" />

          <rect x="64" y="46" width="56" height="34" rx="8" fill="#C76B47" stroke="#29251F" strokeWidth="1.8" />
          <path d="M104 80l8 9-18-9" fill="#C76B47" stroke="#29251F" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M84 63l5 5 11-11" stroke="#FAF5EC" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </g>
      )}

      {gameId === 'odd-one-out' && (
        <g>
          <rect width="140" height="100" fill="#C76B47" />
          {/* 4 chiếc mũ/quân cờ giống nhau và 1 quân lạc quẻ màu vàng mù tạt */}
          <circle cx="34" cy="54" r="11" fill="#294C42" stroke="#29251F" strokeWidth="2" />
          <circle cx="58" cy="54" r="11" fill="#294C42" stroke="#29251F" strokeWidth="2" />
          <circle cx="106" cy="54" r="11" fill="#294C42" stroke="#29251F" strokeWidth="2" />
          {/* Kẻ lạc quẻ nổi bật ở giữa */}
          <path
            d="M82 32l12 22H70l12-22Z"
            fill="#D6AD54"
            stroke="#29251F"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <circle cx="82" cy="48" r="2.2" fill="#29251F" />
          <line x1="20" y1="74" x2="120" y2="74" stroke="#29251F" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {gameId === 'pick-dont-dodge' && (
        <g>
          <rect width="140" height="100" fill="#D6AD54" />
          {/* Biển chỉ đường hai ngả trái / phải */}
          <line x1="70" y1="20" x2="70" y2="86" stroke="#29251F" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 30h46v18H24l-8-9 8-9Z" fill="#294C42" stroke="#29251F" strokeWidth="2" strokeLinejoin="round" />
          <path d="M116 52H70v18h46l8-9-8-9Z" fill="#C76B47" stroke="#29251F" strokeWidth="2" strokeLinejoin="round" />
          <line x1="34" y1="39" x2="58" y2="39" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" />
          <line x1="82" y1="61" x2="106" y2="61" stroke="#FAF5EC" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}

      {gameId === 'trip-missions' && (
        <g>
          <rect width="140" height="100" fill="#294C42" />
          {/* La bàn & thẻ vé hành trình */}
          <rect x="22" y="22" width="52" height="56" rx="6" fill="#FAF5EC" stroke="#29251F" strokeWidth="2" />
          <line x1="32" y1="36" x2="62" y2="36" stroke="#29251F" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="48" x2="54" y2="48" stroke="#C76B47" strokeWidth="2" strokeLinecap="round" />
          <line x1="32" y1="60" x2="58" y2="60" stroke="#29251F" strokeWidth="2" strokeLinecap="round" />
          <circle cx="94" cy="52" r="24" fill="#D6AD54" stroke="#29251F" strokeWidth="2" />
          <path d="M94 36l6 16-6 16-6-16 6-16Z" fill="#C76B47" stroke="#29251F" strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="94" cy="52" r="3" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.5" />
        </g>
      )}

      {gameId === 'tien-len' && (
        <g>
          <rect width="140" height="100" fill="#294C42" />
          <ellipse cx="70" cy="54" rx="54" ry="34" fill="#1E3931" />
          {/* Quạt 3 lá bài in giấy: 3 Bích & 2 Cơ nổi bật */}
          <g transform="rotate(-14 48 54)">
            <rect x="28" y="24" width="38" height="54" rx="5" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.8" />
            <path d="M47 44c0 0-7 5-7 9a3.5 3.5 0 0 0 6 2.5c-.2 1-.7 2-1.5 2.5h5c-.8-.5-1.3-1.5-1.5-2.5a3.5 3.5 0 0 0 6-2.5c0-4-7-9-7-9Z" fill="#29251F" />
          </g>
          <g transform="rotate(0 70 50)">
            <rect x="51" y="20" width="38" height="54" rx="5" fill="#D6AD54" stroke="#29251F" strokeWidth="1.8" />
            <path d="M70 36l7 10-7 10-7-10 7-10Z" fill="#B84A2E" />
          </g>
          <g transform="rotate(14 92 54)">
            <rect x="74" y="24" width="38" height="54" rx="5" fill="#FAF5EC" stroke="#29251F" strokeWidth="1.8" />
            <path d="M93 58s-8-5.2-8-10.5a4.2 4.2 0 0 1 8-2.2 4.2 4.2 0 0 1 8 2.2c0 5.3-8 10.5-8 10.5Z" fill="#C76B47" />
          </g>
        </g>
      )}

      {gameId === 'xi-dach' && (
        <g>
          <rect width="140" height="100" fill="#29251F" />
          <circle cx="70" cy="52" r="38" fill="#D6AD54" fillOpacity="0.14" />
          {/* 2 lá Xì Dách: Át Bích + K Cơ */}
          <g transform="rotate(-10 54 52)">
            <rect x="32" y="22" width="42" height="58" rx="6" fill="#FAF5EC" stroke="#D6AD54" strokeWidth="1.8" />
            <text x="41" y="38" fill="#29251F" fontFamily="Lora, serif" fontWeight="700" fontSize="14">A</text>
            <path d="M53 45c0 0-7 5-7 9a3.5 3.5 0 0 0 6 2.5c-.2 1-.7 2-1.5 2.5h5c-.8-.5-1.3-1.5-1.5-2.5a3.5 3.5 0 0 0 6-2.5c0-4-7-9-7-9Z" fill="#29251F" />
          </g>
          <g transform="rotate(10 86 52)">
            <rect x="66" y="22" width="42" height="58" rx="6" fill="#C76B47" stroke="#FAF5EC" strokeWidth="1.8" />
            <text x="74" y="38" fill="#FAF5EC" fontFamily="Lora, serif" fontWeight="700" fontSize="14">21</text>
            <path d="M87 60s-7.5-5-7.5-10a4 4 0 0 1 7.5-2 4 4 0 0 1 7.5 2c0 5-7.5 10-7.5 10Z" fill="#D6AD54" />
          </g>
        </g>
      )}
    </svg>
  );
};
