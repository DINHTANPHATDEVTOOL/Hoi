import React, { useEffect, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { GameGuideButton } from '../components/GameGuideModal';
import { GamePosterBanner } from '../components/PosterFlourishes';
import { PlayingCardView, type PlayingCardData } from '../components/PlayingCard';
import { IconCheck, IconClose, IconCrown, IconPause, IconSkip } from '../components/icons/HoiIcons';
import type { GameId } from '../data/games';
import type { ClientRoomSnapshot } from '../lib/types';

interface CardGamesScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

export const CardGamesScreen: React.FC<CardGamesScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [selectedCardIds, setSelectedCardIds] = useState<string[]>([]);

  const pub = snapshot.game?.public as Record<string, any> | undefined;
  const priv = snapshot.game?.private as Record<string, any> | undefined;

  // Bỏ chọn bài khi sang ván mới hoặc đổi lượt
  useEffect(() => {
    setSelectedCardIds([]);
  }, [pub?.roundNumber, pub?.phase, pub?.activePlayerId]);

  if (!snapshot.game || !pub || !priv) return null;

  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as 'tien-len' | 'xi-dach';
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));

  const toggleCard = (id: string) => {
    setSelectedCardIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const rankLabels = ['Về Nhất', 'Về Nhì', 'Về Ba', 'Bét'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <header
        style={{
          padding: '12px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          borderBottom: '1px solid var(--border-ink)',
          backgroundColor: 'var(--bg-paper)',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-muted)', letterSpacing: '0.04em' }}>
            PHÒNG {snapshot.room.code} • VÁN {pub.roundNumber ?? 1}
          </div>
          <h1 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>
            {gameId === 'tien-len' ? 'Tiến Lên Miền Nam' : 'Xì Dách'}
          </h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <GameGuideButton gameId={gameId as GameId} />
          {isHost && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => hostMenuRef.current?.showModal()}
            >
              <IconPause size={15} />
              Điều khiển
            </button>
          )}
        </div>
      </header>

      {pub.paused && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--terracotta-tint)',
            borderBottom: '1px solid var(--border-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--terracotta-dark)',
          }}
        >
          <span>Ván bài đang tạm dừng</span>
          {isHost && (
            <button type="button" className="btn btn-pine btn-sm" onClick={() => onHostControl('resume')}>
              Tiếp tục
            </button>
          )}
        </div>
      )}

      {priv.waitingNextRound && (
        <div
          style={{
            padding: '9px 16px',
            backgroundColor: 'var(--pine-tint)',
            borderBottom: '1px solid var(--border-ink)',
            fontSize: 13,
            fontWeight: 600,
            color: 'var(--pine-dark)',
          }}
        >
          Chiếu bài hiện đã đủ người — bạn đang ngồi xem trực tiếp ván này.
        </div>
      )}

      <main className="hoi-card-stage" style={{ flex: 1, padding: '16px 16px 28px', display: 'grid', gap: 14, alignContent: 'start' }}>
        <GamePosterBanner
          mood="cards"
          title={gameId === 'tien-len' ? 'Tiến Lên Miền Nam' : 'Xì Dách'}
          subtitle={
            gameId === 'tien-len'
              ? 'Bộ bài HỘI in giấy riêng — K xiên bẩn, Q trà sữa, J bánh mì, Heo đeo kính râm!'
              : 'Đọ điểm 21 cùng Nhà Cái — bài úp bảo mật tuyệt đối trên từng điện thoại.'
          }
        />
        {/* ================= 11. TIẾN LÊN MIỀN NAM ================= */}
        {gameId === 'tien-len' && (
          <>
            {/* Hàng đối thủ & số lá còn lại */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 8 }}>
              {(pub.seatedIds as string[]).map((pid) => {
                const p = playerMap.get(pid);
                const count = (pub.cardCounts?.[pid] as number) ?? 0;
                const isTurn = pub.phase === 'PLAYING' && pub.activePlayerId === pid;
                const passed = (pub.passedIds as string[])?.includes(pid);
                const finishIdx = (pub.finishOrder as string[])?.indexOf(pid);
                return (
                  <div
                    key={pid}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 12,
                      backgroundColor: isTurn ? 'var(--mustard-tint)' : 'var(--bg-card)',
                      border: isTurn ? '1.75px solid var(--border-ink-strong)' : '1px solid var(--border-ink)',
                      display: 'grid',
                      gap: 4,
                      opacity: passed ? 0.58 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      {p && <PlayerAvatar avatarId={p.avatar} size={24} />}
                      <span style={{ fontSize: 12.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {p?.name ?? 'Người chơi'}
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                      {finishIdx >= 0
                        ? rankLabels[finishIdx] ?? 'Đã về'
                        : passed
                          ? 'Bỏ lượt'
                          : `${count} lá`}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Mặt bàn chiếu bài nhà gỗ vẽ tay (đèn dầu + ấm trà + thảm nỉ xanh thông viền vàng) */}
            <section
              aria-label="Mặt bàn đánh bài"
              className="hoi-cabin-felt"
              style={{
                backgroundImage: 'url(/art/stage-card-table.jpg)',
              }}
            >
              <div
                className="hoi-cabin-felt-overlay"
                style={{
                  minHeight: 206,
                  paddingTop: 58,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
              {pub.phase === 'GAME_OVER' ? (
                <div style={{ textAlign: 'center', color: '#FAF5EC', display: 'grid', gap: 8, width: '100%' }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                    Kết thúc ván {pub.roundNumber}
                  </span>
                  <div style={{ display: 'grid', gap: 6, marginTop: 4 }}>
                    {(pub.finishOrder as string[]).map((pid, idx) => (
                      <div
                        key={pid}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '6px 12px',
                          borderRadius: 10,
                          backgroundColor: idx === 0 ? 'rgba(214, 173, 84, 0.28)' : 'rgba(250, 245, 236, 0.1)',
                          fontSize: 14,
                          fontWeight: 600,
                        }}
                      >
                        <span>
                          {idx === 0 && '★ '}
                          {playerMap.get(pid)?.name}
                        </span>
                        <span>{rankLabels[idx] ?? `#${idx + 1}`}</span>
                      </div>
                    ))}
                  </div>
                </div>
              ) : pub.lastPlay ? (
                <>
                  <div style={{ fontSize: 12.5, color: '#F5E9CC', fontWeight: 600 }}>
                    {playerMap.get(pub.lastPlay.playerId)?.name} vừa đánh •{' '}
                    <strong>{pub.lastPlay.combo.label}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}>
                    {(pub.lastPlay.combo.cards as PlayingCardData[]).map((c) => (
                      <PlayingCardView key={c.id} card={c} compact />
                    ))}
                  </div>
                </>
              ) : (
                <p style={{ fontSize: 14, color: 'rgba(250, 245, 236, 0.85)', textAlign: 'center' }}>
                  Bàn đang trống —{' '}
                  <strong>{playerMap.get(pub.activePlayerId)?.name}</strong> được mở vòng mới tự do!
                </p>
              )}

              {pub.lastActionNote && (
                <div style={{ fontSize: 12, color: 'rgba(250, 245, 236, 0.86)', textAlign: 'center' }}>
                  {pub.lastActionNote}
                </div>
              )}
              </div>
            </section>

            {/* Bài trên tay của riêng bạn */}
            {priv.isSeated && pub.phase === 'PLAYING' && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: priv.isMyTurn ? 'var(--pine)' : 'var(--ink-secondary)' }}>
                    {priv.isMyTurn
                      ? 'Lượt của bạn — chạm chọn bài để đánh!'
                      : `Đang chờ ${playerMap.get(pub.activePlayerId)?.name ?? ''} đánh…`}
                  </span>
                  {selectedCardIds.length > 0 && (
                    <button
                      type="button"
                      style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--terracotta-dark)' }}
                      onClick={() => setSelectedCardIds([])}
                    >
                      Bỏ chọn ({selectedCardIds.length})
                    </button>
                  )}
                </div>

                {/* Quạt bài dễ chạm trên di động */}
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'center',
                    gap: 6,
                    paddingTop: 10,
                  }}
                >
                  {(priv.myHand as PlayingCardData[]).map((card) => (
                    <PlayingCardView
                      key={card.id}
                      card={card}
                      selected={selectedCardIds.includes(card.id)}
                      onClick={() => toggleCard(card.id)}
                    />
                  ))}
                </div>

                {priv.isMyTurn && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.4fr', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-paper"
                      disabled={busy || !pub.lastPlay || pub.paused}
                      onClick={() => onAction('pass_turn')}
                    >
                      <IconSkip size={16} />
                      Bỏ lượt
                    </button>
                    <button
                      type="button"
                      className="btn btn-pine"
                      disabled={busy || selectedCardIds.length === 0 || pub.paused}
                      onClick={async () => {
                        const ok = await onAction('play_cards', { cardIds: selectedCardIds });
                        if (ok) setSelectedCardIds([]);
                      }}
                    >
                      <IconCheck size={17} />
                      Đánh bài ({selectedCardIds.length})
                    </button>
                  </div>
                )}
              </div>
            )}

            {pub.phase === 'GAME_OVER' && isHost && (
              <div style={{ display: 'grid', gap: 8 }}>
                <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('new_round')}>
                  Chia ván Tiến Lên mới
                </button>
                <button type="button" className="btn btn-paper btn-block" onClick={() => onHostControl('end_game')}>
                  Về sảnh chọn trò khác
                </button>
              </div>
            )}
          </>
        )}

        {/* ================= 12. XÌ DÁCH ================= */}
        {gameId === 'xi-dach' && (() => {
          const dealer = playerMap.get(pub.dealerId);
          const dealerRevealed = pub.revealedHands?.[pub.dealerId];
          const dealerCardCount = (pub.cardCounts?.[pub.dealerId] as number) ?? 2;
          const myEval = priv.myEval as { score: number; category: string; label: string } | null;

          const resultBadge = (res?: string) => {
            if (res === 'player_win') return <span className="stamp stamp-pine">Thắng</span>;
            if (res === 'dealer_win') return <span className="stamp stamp-terracotta">Thua</span>;
            if (res === 'draw') return <span className="stamp stamp-mustard">Hòa</span>;
            return null;
          };

          return (
            <>
              {/* Khu vực Nhà Cái trên bàn gỗ đèn dầu vẽ tay */}
              <section
                aria-label="Bài Nhà Cái"
                className="hoi-cabin-felt"
                style={{
                  backgroundImage: 'url(/art/stage-card-table.jpg)',
                  color: '#FAF5EC',
                }}
              >
                <div
                  className="hoi-cabin-felt-overlay"
                  style={{
                    paddingTop: 52,
                    display: 'grid',
                    gap: 10,
                  }}
                >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {dealer && <PlayerAvatar avatarId={dealer.avatar} size={32} />}
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 700, fontSize: 14.5 }}>
                        <IconCrown size={14} color="#D6AD54" />
                        Nhà Cái: {dealer?.name}
                      </div>
                      <div style={{ fontSize: 12, opacity: 0.85 }}>
                        Điểm tích lũy: {pub.scores?.[pub.dealerId] ?? 0}
                      </div>
                    </div>
                  </div>
                  {dealerRevealed && (
                    <span className="stamp stamp-mustard">{dealerRevealed.eval.label}</span>
                  )}
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {dealerRevealed
                    ? (dealerRevealed.cards as PlayingCardData[]).map((c) => (
                        <PlayingCardView key={c.id} card={c} compact />
                      ))
                    : priv.isDealer
                      ? (priv.myHand as PlayingCardData[]).map((c) => (
                          <PlayingCardView key={c.id} card={c} compact />
                        ))
                      : Array.from({ length: dealerCardCount }).map((_, idx) => (
                          <PlayingCardView key={idx} faceDown compact />
                        ))}
                </div>

                {pub.lastActionNote && (
                  <p style={{ fontSize: 12.5, textAlign: 'center', opacity: 0.9 }}>
                    {pub.lastActionNote}
                  </p>
                )}
                </div>
              </section>

              {/* Danh sách các Nhà Con */}
              <div style={{ display: 'grid', gap: 8 }}>
                {(pub.playerIds as string[]).map((pid) => {
                  const p = playerMap.get(pid);
                  const status = pub.playerStatuses?.[pid] as string;
                  const revealed = pub.revealedHands?.[pid];
                  const isTurn = pub.phase === 'PLAYERS_TURN' && pub.activePlayerId === pid;
                  const isMe = pid === snapshot.me.playerId;

                  return (
                    <div
                      key={pid}
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        backgroundColor: isTurn ? 'var(--mustard-tint)' : 'var(--bg-card)',
                        border: isTurn ? '1.75px solid var(--border-ink-strong)' : '1px solid var(--border-ink)',
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          {p && <PlayerAvatar avatarId={p.avatar} size={30} />}
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14 }}>
                              {p?.name} {isMe && <span style={{ color: 'var(--ink-muted)' }}>(Bạn)</span>}
                            </div>
                            <div style={{ fontSize: 12, color: 'var(--ink-secondary)' }}>
                              {pub.cardCounts?.[pid] ?? 2} lá • Điểm vui: {pub.scores?.[pid] ?? 0}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          {revealed && (
                            <span style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--ink-primary)' }}>
                              {revealed.eval.label}
                            </span>
                          )}
                          {pub.phase === 'SETTLEMENT' ? (
                            resultBadge(pub.results?.[pid])
                          ) : (
                            <span className={isTurn ? 'stamp stamp-mustard' : 'stamp stamp-ink'}>
                              {status === 'playing'
                                ? 'Đang rút'
                                : status === 'stood'
                                  ? 'Đã dằn'
                                  : status === 'bust'
                                    ? 'Xong lượt'
                                    : status === 'instant'
                                      ? 'Tới trắng!'
                                      : 'Đang chờ'}
                            </span>
                          )}
                        </div>
                      </div>

                      {revealed && (
                        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                          {(revealed.cards as PlayingCardData[]).map((c) => (
                            <PlayingCardView key={c.id} card={c} compact />
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Bài riêng trên tay bạn & nút Rút / Dằn / Xét bài */}
              {priv.isSeated && pub.phase !== 'SETTLEMENT' && (
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 13.5, fontWeight: 700 }}>
                        {priv.isDealer ? 'Bài Nhà Cái của bạn' : 'Bài trên tay bạn'}
                      </span>
                      {myEval && (
                        <span
                          className={
                            myEval.category === 'bust'
                              ? 'stamp stamp-terracotta'
                              : myEval.category === 'normal'
                                ? 'stamp stamp-pine'
                                : 'stamp stamp-mustard'
                          }
                        >
                          {myEval.label}
                        </span>
                      )}
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'center', gap: 6, flexWrap: 'wrap' }}>
                      {(priv.myHand as PlayingCardData[]).map((c) => (
                        <PlayingCardView key={c.id} card={c} />
                      ))}
                    </div>

                    {priv.isMyTurn && pub.phase === 'PLAYERS_TURN' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <button
                          type="button"
                          className="btn btn-pine"
                          disabled={busy || pub.paused || (priv.myHand as unknown[]).length >= 5}
                          onClick={() => onAction('hit')}
                        >
                          Rút thêm lá
                        </button>
                        <button
                          type="button"
                          className="btn btn-paper"
                          disabled={
                            busy ||
                            pub.paused ||
                            (myEval?.category === 'normal' && myEval.score < 16)
                          }
                          onClick={() => onAction('stand')}
                        >
                          Dằn bài
                        </button>
                      </div>
                    )}

                    {priv.isMyTurn && pub.phase === 'DEALER_TURN' && (
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr', gap: 10 }}>
                        <button
                          type="button"
                          className="btn btn-paper"
                          disabled={
                            busy ||
                            pub.paused ||
                            (priv.myHand as unknown[]).length >= 5 ||
                            myEval?.category === 'bust'
                          }
                          onClick={() => onAction('hit')}
                        >
                          Cái rút thêm
                        </button>
                        <button
                          type="button"
                          className="btn btn-pine"
                          disabled={
                            busy ||
                            pub.paused ||
                            (myEval?.category === 'normal' && myEval.score < 15)
                          }
                          onClick={() => onAction('settle_all')}
                        >
                          Mở bài &amp; Xét tất cả
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {pub.phase === 'SETTLEMENT' && isHost && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('new_round')}>
                    Chia ván Xì Dách mới
                  </button>
                  <button type="button" className="btn btn-paper btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh chọn trò khác
                  </button>
                </div>
              )}
            </>
          );
        })()}

        {errorMessage && (
          <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600, textAlign: 'center' }}>
            {errorMessage}
          </p>
        )}
      </main>

      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner">
          <div className="dialog-header">
            <h2 style={{ fontSize: 19 }}>Điều khiển ván bài</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999 }}
              onClick={() => hostMenuRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={18} />
            </button>
          </div>
          <div style={{ display: 'grid', gap: 10 }}>
            <button
              type="button"
              className="btn btn-paper btn-block"
              onClick={() => {
                hostMenuRef.current?.close();
                onHostControl(pub.paused ? 'resume' : 'pause');
              }}
            >
              <IconPause size={18} />
              {pub.paused ? 'Tiếp tục ván bài' : 'Tạm dừng ván bài'}
            </button>
            <button
              type="button"
              className="btn btn-paper btn-block"
              onClick={() => {
                hostMenuRef.current?.close();
                onHostControl('skip_turn');
              }}
            >
              Bỏ qua lượt hiện tại (khi có người mất mạng)
            </button>
            <button
              type="button"
              className="btn btn-terracotta btn-block"
              onClick={() => {
                hostMenuRef.current?.close();
                onHostControl('end_game');
              }}
            >
              Kết thúc ván &amp; về sảnh phòng
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
