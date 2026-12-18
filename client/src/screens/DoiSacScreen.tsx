import React, { useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

type DoiSacColor = 'pine' | 'coral' | 'mustard' | 'sky';
type DoiSacKind =
  | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
  | 'skip' | 'reverse' | 'draw2' | 'wild' | 'wild4';

interface DoiSacCard {
  id: string;
  color: DoiSacColor | 'wild';
  kind: DoiSacKind;
}

interface DoiSacScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const COLOR_META: Record<
  DoiSacColor,
  { name: string; bg: string; soft: string; symbol: string }
> = {
  pine: { name: 'Xanh Thông', bg: '#285847', soft: '#EAF2EC', symbol: '◆' },
  coral: { name: 'Cam San Hô', bg: '#B9462E', soft: '#FBECE8', symbol: '●' },
  mustard: { name: 'Vàng Mù Tạt', bg: '#C89B2D', soft: '#FDF5DE', symbol: '★' },
  sky: { name: 'Lam Mây', bg: '#3B76A8', soft: '#E8F2FA', symbol: '▲' },
};

const COLOR_LIST: DoiSacColor[] = ['pine', 'coral', 'mustard', 'sky'];

function cardLabel(kind: DoiSacKind): { big: string; sub: string } {
  switch (kind) {
    case 'skip':
      return { big: '⊘', sub: 'Chặn' };
    case 'reverse':
      return { big: '⇄', sub: 'Đổi chiều' };
    case 'draw2':
      return { big: '+2', sub: 'Rút 2' };
    case 'wild':
      return { big: '✦', sub: 'Đổi màu' };
    case 'wild4':
      return { big: '+4', sub: 'Đổi & +4' };
    default:
      return { big: kind, sub: '' };
  }
}

const DOI_SAC_ART: Record<string, string> = {
  skip: '/art/cards/doi-sac/action-skip.jpg',
  reverse: '/art/cards/doi-sac/action-reverse.jpg',
  draw2: '/art/cards/doi-sac/action-plus2.jpg',
  wild: '/art/cards/doi-sac/action-wild.jpg',
  wild4: '/art/cards/doi-sac/action-wild.jpg',
};

const DoiSacCardView: React.FC<{
  card: DoiSacCard;
  size?: 'md' | 'lg';
  playable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  playAnim?: boolean;
  onClick?: () => void;
}> = ({ card, size = 'md', playable = false, selected = false, dimmed = false, playAnim = false, onClick }) => {
  const isWild = card.color === 'wild';
  const meta = isWild ? null : COLOR_META[card.color as DoiSacColor];
  const { big, sub } = cardLabel(card.kind);
  const w = size === 'lg' ? 104 : 74;
  const h = size === 'lg' ? 148 : 108;

  const content = (
    <div
      className={[
        onClick ? `hoi-card-3d-selectable ${selected ? 'is-selected' : ''}` : '',
        playAnim ? 'hoi-card-play-land' : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined}
      style={{
        width: w,
        height: h,
        borderRadius: size === 'lg' ? 18 : 14,
        backgroundColor: isWild ? '#203B32' : meta!.bg,
        color: '#FFFFFF',
        border: selected
          ? '2.5px solid #F2CB69'
          : playable
          ? '2px solid rgba(242, 203, 105, 0.85)'
          : '1.5px solid rgba(255, 255, 255, 0.28)',
        boxShadow: selected
          ? '0 14px 26px rgba(32, 59, 50, 0.34)'
          : playable
          ? '0 8px 16px rgba(32, 59, 50, 0.2)'
          : '0 4px 12px rgba(32, 59, 50, 0.14)',
        padding: size === 'lg' ? 10 : 7,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        overflow: 'hidden',
        opacity: dimmed ? 0.52 : 1,
        flexShrink: 0,
      }}
    >
      {/* Mảng trang trí 4 chấm màu trên lá Đổi màu */}
      {isWild && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(circle at 18% 18%, rgba(185,70,46,0.55) 0 18%, transparent 20%), radial-gradient(circle at 82% 20%, rgba(242,203,105,0.55) 0 18%, transparent 20%), radial-gradient(circle at 20% 82%, rgba(59,118,168,0.55) 0 18%, transparent 20%), radial-gradient(circle at 82% 82%, rgba(61,123,99,0.55) 0 18%, transparent 20%)',
            pointerEvents: 'none',
          }}
        />
      )}

      {/* Góc trên trái: ký hiệu hình học riêng (không chỉ dựa vào màu!) */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          fontSize: size === 'lg' ? 14 : 11.5,
          fontWeight: 700,
          lineHeight: 1,
        }}
      >
        <span>{isWild ? '✦' : meta!.symbol}</span>
        {playable && (
          <span
            aria-label="Đánh được"
            style={{
              width: 8,
              height: 8,
              borderRadius: '50%',
              backgroundColor: '#F2CB69',
            }}
          />
        )}
      </div>

      {/* Số / Minh họa nghệ thuật chức năng ở giữa */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          textAlign: 'center',
          display: 'grid',
          justifyItems: 'center',
          gap: 3,
        }}
      >
        {DOI_SAC_ART[card.kind] ? (
          <div
            style={{
              width: size === 'lg' ? 60 : 42,
              height: size === 'lg' ? 60 : 42,
              borderRadius: '50%',
              overflow: 'hidden',
              backgroundColor: '#FAF7F0',
              border: '2px solid rgba(255,255,255,0.85)',
              boxShadow: '0 2px 6px rgba(0,0,0,0.2)',
              position: 'relative',
            }}
          >
            <img
              src={DOI_SAC_ART[card.kind]}
              alt=""
              loading="lazy"
              style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            />
            {(card.kind === 'draw2' || card.kind === 'wild4') && (
              <span
                style={{
                  position: 'absolute',
                  bottom: 0,
                  right: 0,
                  background: '#203B32',
                  color: '#F2CB69',
                  fontSize: size === 'lg' ? 11 : 9,
                  fontWeight: 700,
                  padding: '1px 4px',
                  borderTopLeftRadius: 6,
                  lineHeight: 1.1,
                }}
              >
                {card.kind === 'draw2' ? '+2' : '+4'}
              </span>
            )}
          </div>
        ) : (
          <span
            style={{
              fontSize: size === 'lg' ? 40 : 28,
              fontWeight: 700,
              lineHeight: 1,
            }}
          >
            {big}
          </span>
        )}
        {sub && (
          <span
            style={{
              fontSize: size === 'lg' ? 11.5 : 9.5,
              fontWeight: 700,
              opacity: 0.95,
              lineHeight: 1.1,
            }}
          >
            {sub}
          </span>
        )}
      </div>

      {/* Góc dưới phải */}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          textAlign: 'right',
          fontSize: size === 'lg' ? 14 : 11.5,
          fontWeight: 700,
          lineHeight: 1,
        }}
      >
        {isWild ? '✦' : meta!.symbol}
      </div>
    </div>
  );

  if (!onClick) return content;

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!playable}
      aria-label={`${isWild ? 'Đổi màu' : meta!.name} ${sub || big}${playable ? ' (đánh được)' : ''}`}
      style={{
        padding: 0,
        border: 'none',
        background: 'transparent',
        cursor: playable ? 'pointer' : 'not-allowed',
        flexShrink: 0,
      }}
    >
      {content}
    </button>
  );
};

export const DoiSacScreen: React.FC<DoiSacScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const colorDialogRef = useRef<HTMLDialogElement>(null);
  const [pendingWildCardId, setPendingWildCardId] = useState<string | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;

  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const seatedIds = (pub.seatedIds as string[]) ?? [];
  const cardCounts = (pub.cardCounts as Record<string, number>) ?? {};
  const unoCalledIds = (pub.unoCalledIds as string[]) ?? [];
  const activeColor = (pub.activeColor as DoiSacColor) ?? 'pine';
  const colorMeta = COLOR_META[activeColor] ?? COLOR_META.pine;
  const topCard = pub.topCard as DoiSacCard | undefined;
  const myHand = (priv.myHand as DoiSacCard[]) ?? [];
  const playableSet = new Set<string>((priv.playableCardIds as string[]) ?? []);
  const isMyTurn = Boolean(priv.isMyTurn);
  const activePlayer = playerMap.get(pub.activePlayerId);
  const winnerPlayer = pub.winnerId ? playerMap.get(pub.winnerId) : null;

  const badges: TablePlayerBadge[] = seatedIds
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => {
      const cnt = cardCounts[p.id] ?? 0;
      const isOne = cnt === 1;
      const called = unoCalledIds.includes(p.id);
      return {
        player: p,
        isTurn: pub.phase === 'PLAYING' && pub.activePlayerId === p.id,
        subLabel: isOne
          ? called
            ? 'Còn 1 lá!'
            : '1 lá (chưa báo!)'
          : `${cnt} lá`,
      };
    });

  const selectedCard = myHand.find((c) => c.id === selectedCardId && playableSet.has(c.id)) ?? null;

  const playSelectedCard = (card: DoiSacCard) => {
    if (busy || pub.paused || !isMyTurn || !playableSet.has(card.id)) return;
    setSelectedCardId(null);
    if (card.color === 'wild') {
      setPendingWildCardId(card.id);
      colorDialogRef.current?.showModal();
      return;
    }
    void onAction('play_card', { cardId: card.id });
  };

  const handleCardTap = (card: DoiSacCard) => {
    if (busy || pub.paused || !isMyTurn || !playableSet.has(card.id)) return;
    if (selectedCardId === card.id) {
      playSelectedCard(card);
    } else {
      setSelectedCardId(card.id);
    }
  };

  const handleChooseColor = (color: DoiSacColor) => {
    if (!pendingWildCardId) return;
    const cid = pendingWildCardId;
    setPendingWildCardId(null);
    colorDialogRef.current?.close();
    void onAction('play_card', { cardId: cid, chosenColor: color });
  };

  return (
    <>
      <BoardTableShell
        theme="party"
        gameId="doi-sac"
        title="Đổi Sắc"
        roundLabel={`Ván ${pub.roundNumber ?? 1}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
        bottomTray={
          pub.phase === 'PLAYING' && priv.isSeated ? (
            <div style={{ display: 'grid', gap: 10, maxWidth: 760, margin: '0 auto' }}>
              {/* Hàng trạng thái & nút hành động nhanh trên tay bài */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: 700,
                    color: isMyTurn ? 'var(--coral)' : 'var(--ink-muted)',
                  }}
                >
                  {isMyTurn
                    ? playableSet.size > 0
                      ? 'Tới lượt bạn — chạm lá sáng để đánh'
                      : 'Tới lượt bạn — chưa có lá hợp lệ, rút 1 lá nha'
                    : `Đang chờ ${activePlayer?.name ?? 'bạn chơi'}…`}
                </span>

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  {isMyTurn && selectedCard && (
                    <button
                      type="button"
                      className="btn btn-coral btn-sm"
                      disabled={busy || pub.paused}
                      onClick={() => playSelectedCard(selectedCard)}
                    >
                      Đánh lá đã chọn
                    </button>
                  )}
                  {priv.canCallUno && (
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('call_uno')}
                      style={{
                        backgroundColor: 'var(--mustard)',
                        color: 'var(--ink-primary)',
                        fontWeight: 700,
                      }}
                    >
                      Còn một lá!
                    </button>
                  )}
                  {isMyTurn && (
                    <button
                      type="button"
                      className="btn btn-paper btn-sm"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('draw_card')}
                    >
                      Rút 1 lá ({pub.drawPileCount})
                    </button>
                  )}
                </div>
              </div>

              {/* Tay bài kéo ngang mượt 3D */}
              <div
                className="hoi-card-3d-stage"
                style={{
                  display: 'flex',
                  gap: 8,
                  overflowX: 'auto',
                  padding: '18px 4px 6px',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
                {myHand.map((card) => {
                  const canPlay = isMyTurn && playableSet.has(card.id);
                  return (
                    <DoiSacCardView
                      key={card.id}
                      card={card}
                      playable={canPlay}
                      selected={selectedCard?.id === card.id}
                      dimmed={isMyTurn && !canPlay}
                      onClick={() => handleCardTap(card)}
                    />
                  );
                })}
              </div>
            </div>
          ) : undefined
        }
      >
        {pub.phase === 'PLAYING' ? (
          <div style={{ display: 'grid', gap: 18, justifyItems: 'center' }}>
            {/* Chỉ báo màu hiện tại (có cả ký hiệu hình học) & chiều đánh */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '6px 14px',
                  borderRadius: 999,
                  backgroundColor: colorMeta.bg,
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 700,
                }}
              >
                <span>{colorMeta.symbol}</span>
                <span>Màu bàn: {colorMeta.name}</span>
              </span>

              <span
                key={pub.lastDirectionFlipAt}
                className="stamp stamp-ink"
                style={{ padding: '6px 12px', fontSize: 13 }}
              >
                {pub.direction === 1 ? '↻ Thuận chiều' : '↺ Ngược chiều'}
              </span>
            </div>

            {/* Giữa bàn 3D: Chồng bài rút (mặt sau Logo HỘI xếp lớp) & Lá bài vừa đánh bay xuống 3D */}
            <div className="hoi-card-3d-stage" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 22 }}>
              <button
                type="button"
                disabled={!isMyTurn || busy || pub.paused}
                onClick={() => onAction('draw_card')}
                aria-label="Rút 1 lá bài"
                style={{
                  padding: 0,
                  border: 'none',
                  background: 'transparent',
                  cursor: isMyTurn ? 'pointer' : 'default',
                }}
              >
                <HoiCardBack
                  width={96}
                  height={140}
                  radius={18}
                  stacked
                  badgeText={`Còn ${pub.drawPileCount} lá`}
                />
              </button>

              {topCard && (
                <DoiSacCardView
                  key={`top-${topCard.id}-${pub.discardCount ?? pub.drawPileCount}`}
                  card={topCard}
                  size="lg"
                  playAnim
                />
              )}
            </div>

            {/* Nút Bắt lỗi khi ai đó còn 1 lá mà quên bấm "Còn một lá!" */}
            {priv.canCatchUno && (
              <button
                type="button"
                className="btn btn-coral"
                disabled={busy || pub.paused}
                onClick={() => onAction('catch_uno')}
              >
                Bắt lỗi quên báo “Còn một lá!” (+2 lá)
              </button>
            )}

            {/* Dòng diễn biến gần nhất */}
            {pub.lastActionNote && (
              <p
                role="status"
                style={{
                  fontSize: 14.5,
                  color: 'var(--ink-secondary)',
                  textAlign: 'center',
                  maxWidth: 460,
                  fontWeight: 500,
                }}
              >
                {pub.lastActionNote}
              </p>
            )}
          </div>
        ) : (
          /* Hết ván */
          <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
            <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
              Ván này vui đó.
            </span>
            <h2 style={{ fontSize: 24, fontWeight: 700 }}>
              {winnerPlayer ? `${winnerPlayer.name} hết bài trước — Thắng!` : 'Khép lại ván Đổi Sắc!'}
            </h2>
            {pub.lastActionNote && (
              <p style={{ fontSize: 14.5, color: 'var(--ink-muted)' }}>{pub.lastActionNote}</p>
            )}
            <div style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  Chơi tiếp ván Đổi Sắc mới
                </button>
              )}
              <PostGameActions
                snapshot={snapshot}
                currentGameId="doi-sac"
                awards={
                  winnerPlayer ? [{ label: 'Thắng ván Đổi Sắc', playerName: winnerPlayer.name }] : []
                }
                onBackToLobby={() => onHostControl('end_game')}
              />
            </div>
          </div>
        )}
      </BoardTableShell>

      {/* Bottom Sheet chọn 4 màu lớn (có cả ký hiệu hình học) khi đánh Đổi màu / +4 */}
      <dialog
        ref={colorDialogRef}
        className="hoi-dialog"
        onCancel={() => setPendingWildCardId(null)}
      >
        <div className="dialog-inner" style={{ display: 'grid', gap: 16 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Chọn màu muốn đổi</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => {
                setPendingWildCardId(null);
                colorDialogRef.current?.close();
              }}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {COLOR_LIST.map((c) => {
              const m = COLOR_META[c];
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => handleChooseColor(c)}
                  style={{
                    minHeight: 72,
                    borderRadius: 16,
                    backgroundColor: m.bg,
                    color: '#FFFFFF',
                    display: 'grid',
                    placeItems: 'center',
                    gap: 4,
                    padding: 12,
                    fontWeight: 700,
                    fontSize: 15,
                  }}
                >
                  <span style={{ fontSize: 22, lineHeight: 1 }}>{m.symbol}</span>
                  <span>{m.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </dialog>

      {/* Dialog điều khiển chủ bàn */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Điều khiển ván chơi</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => hostMenuRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>
          {pub.phase === 'PLAYING' && (
            <>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onHostControl(pub.paused ? 'resume' : 'pause');
                  hostMenuRef.current?.close();
                }}
              >
                <IconPause size={17} />
                {pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng'}
              </button>
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  onHostControl('skip_turn');
                  hostMenuRef.current?.close();
                }}
              >
                Bỏ qua lượt hiện tại (khi có người mất mạng)
              </button>
            </>
          )}
          <button
            type="button"
            className="btn btn-coral btn-block"
            onClick={() => {
              onHostControl('end_game');
              hostMenuRef.current?.close();
            }}
          >
            Kết thúc ván, về sảnh
          </button>
        </div>
      </dialog>
    </>
  );
};
