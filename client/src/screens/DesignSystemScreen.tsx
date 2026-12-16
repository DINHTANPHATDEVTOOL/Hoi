import React from 'react';
import { AVATAR_OPTIONS, PlayerAvatar } from '../components/illustrations/Avatars';
import { GameCoverArt } from '../components/illustrations/GameCovers';
import {
  IconCheck,
  IconCheers,
  IconClap,
  IconClock,
  IconCopy,
  IconCrown,
  IconEyeOff,
  IconFlame,
  IconLamp,
  IconLink,
  IconLock,
  IconPause,
  IconPlusBox,
  IconQrCode,
  IconShuffle,
  IconSkip,
  IconSliders,
  IconSpark,
  IconTicketKey,
  IconUsers,
  IconWifi,
} from '../components/icons/HoiIcons';
import { GAMES } from '../data/games';
import { PlayingCardView } from '../components/PlayingCard';

const SWATCHES = [
  { name: 'Nền giấy ngà', hex: '#F3EBDD', token: '--bg-paper', darkText: true },
  { name: 'Chữ mực nâu đen', hex: '#29251F', token: '--ink-primary', darkText: false },
  { name: 'Xanh thông', hex: '#294C42', token: '--pine', darkText: false },
  { name: 'Cam đất', hex: '#C76B47', token: '--terracotta', darkText: false },
  { name: 'Vàng mù tạt', hex: '#D6AD54', token: '--mustard', darkText: true },
];

export const DesignSystemScreen: React.FC = () => {
  return (
    <div style={{ padding: '22px 18px 40px', display: 'grid', gap: 28 }}>
      <header>
        <span className="stamp stamp-pine" style={{ marginBottom: 8 }}>
          Hệ thống thiết kế HỘI
        </span>
        <h1 style={{ fontSize: 28, marginTop: 6 }}>Đêm ở căn nhà trên đồi</h1>
        <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginTop: 4 }}>
          Bảng màu 5 sắc gốc, kiểu chữ tiếng Việt đầy đủ dấu, bộ icon vẽ tay không dùng emoji, 12 bìa trò chơi và bộ lá bài Tây minh họa riêng theo ngôn ngữ in trên giấy.
        </p>
      </header>

      {/* 1. Bảng màu */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>1. Bảng màu</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
          {SWATCHES.map((s) => (
            <div
              key={s.hex}
              style={{
                borderRadius: 12,
                border: '1.75px solid var(--border-ink-strong)',
                overflow: 'hidden',
                backgroundColor: 'var(--bg-card)',
              }}
            >
              <div
                style={{
                  height: 62,
                  backgroundColor: s.hex,
                  padding: 8,
                  display: 'flex',
                  alignItems: 'flex-end',
                  color: s.darkText ? '#29251F' : '#FAF5EC',
                  fontWeight: 700,
                  fontSize: 12.5,
                }}
              >
                {s.hex}
              </div>
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>{s.name}</div>
                <div style={{ fontSize: 11.5, color: 'var(--ink-muted)' }}>{s.token}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 2. Kiểm tra dấu tiếng Việt cho Lora & Be Vietnam Pro */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>2. Chữ &amp; kiểm tra đầy đủ dấu tiếng Việt</h2>
        <div
          style={{
            padding: 16,
            borderRadius: 14,
            backgroundColor: 'var(--bg-card)',
            border: '1.75px solid var(--border-ink-strong)',
            display: 'grid',
            gap: 12,
          }}
        >
          <div>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-muted)' }}>
              TIÊU ĐỀ — LORA (SERIF)
            </span>
            <p className="font-display" style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3, marginTop: 4 }}>
              Đêm ở căn nhà trên đồi — Chơi một chút, gần nhau hơn.
            </p>
            <p className="font-display" style={{ fontSize: 16, fontStyle: 'italic', color: 'var(--ink-secondary)', marginTop: 4 }}>
              Ăn uống, ấp ủ, ửng hồng, chuyện cũ, nỗi niềm, mật mã đồng đội, kẻ lạc quẻ.
            </p>
          </div>
          <hr className="rule-dashed" />
          <div>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-muted)' }}>
              NỘI DUNG — BE VIETNAM PRO (SANS-SERIF)
            </span>
            <p style={{ fontSize: 15, marginTop: 4 }}>
              Không cần tài khoản. Nhập mã phòng 6 ký tự hoặc quét mã QR để vào sảnh cùng bạn bè. Người vào muộn tự động tham gia ở vòng kế tiếp, mất mạng vẫn giữ nguyên danh tính và trạng thái.
            </p>
          </div>
        </div>
      </section>

      {/* 3. Bộ icon vẽ tay (không dùng emoji) */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>3. Bộ icon riêng (không dùng emoji)</h2>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          {[
            IconPlusBox,
            IconTicketKey,
            IconQrCode,
            IconCopy,
            IconLink,
            IconLock,
            IconCrown,
            IconCheck,
            IconClock,
            IconShuffle,
            IconSkip,
            IconPause,
            IconSliders,
            IconUsers,
            IconFlame,
            IconLamp,
            IconClap,
            IconCheers,
            IconSpark,
            IconEyeOff,
            IconWifi,
          ].map((IconComp, idx) => (
            <div
              key={idx}
              style={{
                width: 42,
                height: 42,
                borderRadius: 10,
                border: '1.25px solid var(--border-ink-mid)',
                backgroundColor: 'var(--bg-card)',
                display: 'grid',
                placeItems: 'center',
                color: 'var(--ink-primary)',
              }}
            >
              <IconComp size={20} />
            </div>
          ))}
        </div>
      </section>

      {/* 4. Bộ 8 Avatar du lịch trên đồi */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>4. Bộ 8 biểu tượng đại diện người chơi</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
          {AVATAR_OPTIONS.map((av) => (
            <div
              key={av.id}
              style={{
                padding: '10px 6px',
                borderRadius: 12,
                border: '1.25px solid var(--border-ink)',
                backgroundColor: 'var(--bg-card)',
                display: 'grid',
                justifyItems: 'center',
                gap: 6,
              }}
            >
              <PlayerAvatar avatarId={av.id} size={44} />
              <span style={{ fontSize: 12, fontWeight: 600 }}>{av.label}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 5. 12 bìa trò chơi riêng biệt */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 10 }}>5. 12 bìa trò chơi (cùng ngôn ngữ thiết kế)</h2>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12 }}>
          {GAMES.map((game) => (
            <div
              key={game.id}
              style={{
                borderRadius: 12,
                border: '1.75px solid var(--border-ink-strong)',
                backgroundColor: 'var(--bg-card)',
                overflow: 'hidden',
              }}
            >
              <GameCoverArt gameId={game.id} />
              <div style={{ padding: '8px 10px' }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--terracotta-dark)' }}>
                  {game.number} • {game.category}
                </div>
                <div style={{ fontWeight: 700, fontSize: 13.5 }}>{game.name}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
      {/* 6. Bộ lá bài Tây HỘI minh họa riêng */}
      <section>
        <h2 style={{ fontSize: 18, marginBottom: 6 }}>6. Bộ lá bài Tây HỘI (Minh họa riêng)</h2>
        <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginBottom: 12 }}>
          Phiên bản hài hước kiểu HỘI: Vua K cầm xiên bẩn, Hoàng hậu Q cầm trà sữa trân châu, Lữ khách J cầm ổ bánh mì, Heo 2 đeo kính râm đội vương miện và lưng bài đèn bão.
        </p>
        <div
          style={{
            padding: '16px 12px',
            borderRadius: 14,
            border: '1.75px solid var(--border-ink-strong)',
            backgroundColor: '#244038',
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: 10,
          }}
        >
          <PlayingCardView card={{ id: 'ds-as', rank: 'A', suit: 'S' }} />
          <PlayingCardView card={{ id: 'ds-kh', rank: 'K', suit: 'H' }} />
          <PlayingCardView card={{ id: 'ds-qd', rank: 'Q', suit: 'D' }} />
          <PlayingCardView card={{ id: 'ds-jc', rank: 'J', suit: 'C' }} />
          <PlayingCardView card={{ id: 'ds-2h', rank: '2', suit: 'H' }} />
          <PlayingCardView card={{ id: 'ds-7s', rank: '7', suit: 'S' }} />
          <PlayingCardView faceDown />
        </div>
      </section>
    </div>
  );
};
