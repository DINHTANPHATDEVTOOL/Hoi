import React from 'react';
import { PlayerAvatar } from './illustrations/Avatars';
import { GameGuideButton } from './GameGuideModal';
import { IconCheck, IconCrown, IconPause } from './icons/HoiIcons';
import type { GameId } from '../data/games';
import type { PublicPlayer } from '../lib/types';

export type BoardTheme = 'party' | 'heart' | 'secret' | 'cards';

export interface TablePlayerBadge {
  player: PublicPlayer;
  isTurn?: boolean;
  isDone?: boolean;
  subLabel?: string;
  dimmed?: boolean;
}

interface BoardTableShellProps {
  theme: BoardTheme;
  gameId: GameId;
  title: string;
  roundLabel?: string;
  progressPercent?: number;
  timerSlot?: React.ReactNode;
  isHost: boolean;
  paused?: boolean;
  waitingNextRound?: boolean;
  onResume?: () => void;
  onOpenHostMenu?: () => void;
  playerBadges?: TablePlayerBadge[];
  errorMessage?: string | null;
  children: React.ReactNode;
  bottomTray?: React.ReactNode;
}

/**
 * Khung mặt bàn board game thống nhất cho toàn bộ 12 trò chơi:
 * - Nền tranh vẽ tay phủ liền mạch toàn bộ không gian chơi (không còn các khung chữ nhật rời rạc)
 * - Gộp gọn Tiêu đề + Vòng + Hướng dẫn + Điều khiển vào 1 thanh mép bàn duy nhất
 * - Hàng người chơi quanh bàn hiển thị ngay trên mép bàn (ai đang lượt, ai đã xong)
 * - Khu vực trung tâm cho thẻ câu hỏi / chiếu bài & khay tay bài / thao tác bám mép dưới
 */
export const BoardTableShell: React.FC<BoardTableShellProps> = ({
  theme,
  gameId,
  title,
  roundLabel,
  progressPercent,
  timerSlot,
  isHost,
  paused = false,
  waitingNextRound = false,
  onResume,
  onOpenHostMenu,
  playerBadges,
  errorMessage,
  children,
  bottomTray,
}) => {
  const isDark = theme === 'cards';

  return (
    <div className={`hoi-board-canvas hoi-board-${theme}`}>
      {/* Thanh mép trên của bàn chơi — 1 dòng duy nhất, không lặp tiêu đề */}
      <header className={`hoi-board-top ${isDark ? 'is-dark' : ''}`}>
        <div style={{ minWidth: 140, flex: '1 1 auto' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <h1
              style={{
                fontSize: 17.5,
                fontWeight: 800,
                lineHeight: 1.2,
                color: isDark ? '#FAF5EC' : 'var(--ink-primary)',
                whiteSpace: 'nowrap',
              }}
            >
              {title}
            </h1>
            {roundLabel && (
              <span
                style={{
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: '2px 9px',
                  borderRadius: 999,
                  backgroundColor: isDark ? 'rgba(214, 173, 84, 0.22)' : 'rgba(41, 76, 66, 0.1)',
                  color: isDark ? '#F5E9CC' : 'var(--pine)',
                  border: isDark
                    ? '1px solid rgba(214, 173, 84, 0.45)'
                    : '1px solid rgba(41, 76, 66, 0.24)',
                  whiteSpace: 'nowrap',
                }}
              >
                {roundLabel}
              </span>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {timerSlot}
          <GameGuideButton gameId={gameId} />
          {isHost && onOpenHostMenu && (
            <button
              type="button"
              className="btn btn-paper btn-sm"
              style={{ minHeight: 38, padding: '0 12px', fontSize: 12.5 }}
              onClick={onOpenHostMenu}
            >
              <IconPause size={14} />
              Điều khiển
            </button>
          )}
        </div>
      </header>

      {/* Thanh tiến độ vòng chơi mảnh gọn liền mép trên */}
      {progressPercent !== undefined && (
        <div style={{ height: 4, width: '100%', backgroundColor: 'rgba(41, 37, 31, 0.12)' }}>
          <div
            style={{
              height: '100%',
              width: `${Math.max(0, Math.min(100, progressPercent))}%`,
              backgroundColor: isDark ? '#D6AD54' : '#294C42',
              transition: 'width 0.3s ease',
            }}
          />
        </div>
      )}

      {/* Dải trạng thái tạm dừng / khán giả liền mạch */}
      {paused && (
        <div
          style={{
            padding: '9px 16px',
            backgroundColor: 'rgba(199, 107, 71, 0.94)',
            color: '#FAF5EC',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13,
            fontWeight: 700,
          }}
        >
          <span>Ván chơi đang tạm dừng</span>
          {isHost && onResume && (
            <button type="button" className="btn btn-paper btn-sm" style={{ minHeight: 30 }} onClick={onResume}>
              Tiếp tục
            </button>
          )}
        </div>
      )}

      {waitingNextRound && (
        <div
          style={{
            padding: '8px 16px',
            backgroundColor: 'rgba(41, 76, 66, 0.92)',
            color: '#F5E9CC',
            fontSize: 12.5,
            fontWeight: 600,
            textAlign: 'center',
          }}
        >
          Bạn vào đúng lúc rồi. Vòng sau chơi luôn nha!
        </div>
      )}

      {/* Hàng người chơi đang ngồi quanh bàn (luôn thấy ai đang giữ lượt / đã xong!) */}
      {playerBadges && playerBadges.length > 0 && (
        <div className={`hoi-board-players-rail ${isDark ? 'is-dark' : ''}`}>
          {playerBadges.map(({ player, isTurn, isDone, subLabel, dimmed }) => (
            <div
              key={player.id}
              className={`hoi-seat-chip ${isTurn ? 'is-turn' : ''} ${isDone ? 'is-done' : ''} ${isDark ? 'is-dark' : ''}`}
              style={{ opacity: dimmed || !player.connected ? 0.55 : 1 }}
            >
              <div style={{ position: 'relative', flexShrink: 0 }}>
                <PlayerAvatar
                  avatarId={player.avatar}
                  size={28}
                  status={
                    !player.connected
                      ? 'offline'
                      : dimmed
                      ? 'eliminated'
                      : isTurn
                      ? 'active'
                      : undefined
                  }
                />
                {player.isHost && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -4,
                      width: 15,
                      height: 15,
                      borderRadius: '50%',
                      backgroundColor: '#D6AD54',
                      border: '1.2px solid #29251F',
                      display: 'grid',
                      placeItems: 'center',
                      color: '#29251F',
                    }}
                  >
                    <IconCrown size={9} />
                  </span>
                )}
                {isDone && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: -3,
                      right: -3,
                      width: 15,
                      height: 15,
                      borderRadius: '50%',
                      backgroundColor: '#294C42',
                      border: '1.2px solid #FAF5EC',
                      display: 'grid',
                      placeItems: 'center',
                      color: '#FAF5EC',
                    }}
                  >
                    <IconCheck size={9} />
                  </span>
                )}
              </div>
              <div style={{ minWidth: 0, lineHeight: 1.15 }}>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 700,
                    maxWidth: 88,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {player.name}
                </div>
                {subLabel && (
                  <div style={{ fontSize: 10.5, opacity: 0.8, fontWeight: 600 }}>{subLabel}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mặt bàn trung tâm — nơi đặt thẻ câu hỏi, phong thư, hồ sơ hoặc lá bài đã đánh */}
      <main className="hoi-board-center">
        <div className="hoi-board-center-inner">
          {children}
          {errorMessage && (
            <p
              style={{
                fontSize: 13.5,
                color: isDark ? '#FFD2BE' : 'var(--terracotta-dark)',
                backgroundColor: isDark ? 'rgba(184, 74, 46, 0.28)' : 'rgba(199, 107, 71, 0.12)',
                padding: '8px 12px',
                borderRadius: 10,
                fontWeight: 600,
                textAlign: 'center',
              }}
            >
              {errorMessage}
            </p>
          )}
        </div>
      </main>

      {/* Khay tay bài / thao tác bám gọn mép dưới bàn chơi (nếu có) */}
      {bottomTray && (
        <div className={`hoi-board-bottom-tray ${isDark ? 'is-dark' : ''}`}>
          <div className="hoi-board-center-inner">{bottomTray}</div>
        </div>
      )}
    </div>
  );
};
