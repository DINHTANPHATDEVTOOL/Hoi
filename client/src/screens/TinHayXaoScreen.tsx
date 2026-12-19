import React, { useEffect, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { CardHandFan } from '../components/CardHandFan';
import { PlayingCardView, type PlayingCardData, type CardRank, type CardSuit } from '../components/PlayingCard';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface TinHayXaoScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const RANK_TO_CARD_RANK: Record<number, CardRank> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

const SUIT_TO_CARD_SUIT: CardSuit[] = ['S', 'C', 'D', 'H'];

function toPlayingCard(c: { id: string; rank: number; suit: number }): PlayingCardData {
  return {
    id: c.id,
    rank: RANK_TO_CARD_RANK[c.rank] ?? 'A',
    suit: SUIT_TO_CARD_SUIT[c.suit] ?? 'S',
  };
}

export const TinHayXaoScreen: React.FC<TinHayXaoScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const phase = (snapshot.game?.public as Record<string, any> | undefined)?.phase;
  const activePid = (snapshot.game?.public as Record<string, any> | undefined)?.activePlayerId;

  useEffect(() => {
    setSelectedIds([]);
  }, [phase, activePid]);

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;

  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const seatedIds = (pub.seatedIds as string[]) ?? [];
  const cardCounts = (pub.cardCounts as Record<string, number>) ?? {};
  const myHand = (priv.myHand as Array<{ id: string; rank: number; suit: number }>) ?? [];
  const isMyTurn = Boolean(priv.isMyTurn);
  const isMyChallenge = Boolean(priv.isMyChallenge);

  const activePlayer = playerMap.get(pub.activePlayerId);
  const claim = pub.publicClaim as {
    playerId: string;
    claimedRank: number;
    claimedRankLabel: string;
    count: number;
  } | null;
  const claimPlayer = claim ? playerMap.get(claim.playerId) : null;
  const revealed = pub.revealedChallenge as {
    accuserId: string;
    targetId: string;
    claimedRank: number;
    cards: Array<{ id: string; rank: number; suit: number }>;
    wasBluff: boolean;
    loserId: string;
    pileSize: number;
    nextTurnId: string;
  } | null;
  const winnerPlayer = pub.winnerId ? playerMap.get(pub.winnerId) : null;

  const badges: TablePlayerBadge[] = seatedIds
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((p) => ({
      player: p,
      isTurn:
        (pub.phase === 'PLAYING' && pub.activePlayerId === p.id) ||
        (pub.phase === 'CHALLENGE' && pub.challengerId === p.id),
      subLabel: `${cardCounts[p.id] ?? 0} lá`,
    }));

  const toggleSelect = (id: string) => {
    if (!isMyTurn || busy || pub.paused) return;
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) return prev;
      return [...prev, id];
    });
  };

  const handlePlayBluff = async () => {
    if (selectedIds.length === 0) return;
    const ok = await onAction('play_bluff', { cardIds: selectedIds });
    if (ok !== false) setSelectedIds([]);
  };

  const trueMatchingCount = myHand.filter((c) => c.rank === pub.expectedRank).length;

  return (
    <>
      <BoardTableShell
        theme="party"
        gameId="tin-hay-xao"
        title="Tin Hay Xạo?"
        roundLabel={`Ván ${pub.roundNumber ?? 1}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
        bottomTray={
          pub.phase !== 'GAME_OVER' && priv.isSeated ? (
            <div style={{ display: 'grid', gap: 10, maxWidth: 760, margin: '0 auto' }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: 14, fontWeight: 700, color: isMyTurn ? 'var(--coral)' : 'var(--ink-muted)' }}>
                  {isMyTurn
                    ? `Chọn 1–4 lá để úp (bạn có ${trueMatchingCount} lá ${pub.expectedRankLabel} thật)`
                    : isMyChallenge
                      ? 'Tới lượt bạn quyết định Tin hay Xạo nha!'
                      : `Bài trên tay bạn (${myHand.length} lá)`}
                </span>

                {isMyTurn && (
                  <button
                    type="button"
                    className="btn btn-coral btn-sm"
                    disabled={busy || pub.paused || selectedIds.length === 0}
                    onClick={handlePlayBluff}
                  >
                    Úp {selectedIds.length || 1} lá · Nói “{selectedIds.length || 1} lá {pub.expectedRankLabel}”
                  </button>
                )}
              </div>

              {/* Quạt xòe bài thông minh: nhìn trọn toàn bộ bài không cần vuốt ngang */}
              <CardHandFan
                items={myHand}
                getKey={(c) => c.id}
                isSelected={(c) => selectedIds.includes(c.id)}
                cardWidth={66}
                cardHeight={96}
                minStep={30}
                renderCard={(c) => (
                  <PlayingCardView
                    card={toPlayingCard(c)}
                    selected={selectedIds.includes(c.id)}
                    disabled={!isMyTurn || busy || pub.paused}
                    onClick={() => toggleSelect(c.id)}
                  />
                )}
              />
            </div>
          ) : undefined
        }
      >
        {pub.phase === 'PLAYING' && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 16, justifyItems: 'center' }}>
            <span className="stamp stamp-mustard">
              Lượt này tuyên bố: Lá {pub.expectedRankLabel}
            </span>

            {/* Chồng bài úp 3D mang Logo HỘI giữa bàn */}
            <div className="hoi-card-3d-stage" style={{ display: 'grid', placeItems: 'center' }}>
              <HoiCardBack
                key={`pile-${pub.pileCount}`}
                width={102}
                height={146}
                radius={16}
                stacked={pub.pileCount > 0}
                badgeText={`${pub.pileCount} lá úp`}
                className={pub.pileCount > 0 ? 'hoi-card-flip-to-back' : undefined}
              />
            </div>

            <h2 style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.3 }}>
              {isMyTurn
                ? `Tới lượt bạn úp bài và nói là lá ${pub.expectedRankLabel}!`
                : `Chờ ${activePlayer?.name ?? 'bạn chơi'} úp bài (tuyên bố lá ${pub.expectedRankLabel})…`}
            </h2>

            {pub.lastActionNote && (
              <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>{pub.lastActionNote}</p>
            )}
          </div>
        )}

        {pub.phase === 'CHALLENGE' && claim && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 16, justifyItems: 'center' }}>
            <span className="stamp stamp-terracotta">Tin hay Xạo?</span>

            <div className="hoi-card-3d-stage" style={{ display: 'grid', placeItems: 'center' }}>
              <HoiCardBack
                key={`challenge-pile-${pub.pileCount}`}
                width={92}
                height={132}
                radius={14}
                stacked
                badgeText={`${claim.count} lá mới úp`}
                className="hoi-card-flip-to-back"
              />
            </div>

            <h2 style={{ fontSize: 24, fontWeight: 700, lineHeight: 1.35 }}>
              {claimPlayer?.name} nói vừa úp{' '}
              <span style={{ color: 'var(--coral)' }}>
                {claim.count} lá {claim.claimedRankLabel}
              </span>
            </h2>

            <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
              Đang có <strong>{pub.pileCount} lá úp</strong> giữa bàn — đoán sai là ôm hết chồng này!
            </p>

            {isMyChallenge ? (
              <div style={{ display: 'grid', gap: 10, width: '100%' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%' }}>
                  <button
                    type="button"
                    className="btn btn-brand"
                    disabled={busy || pub.paused || Boolean(priv.hasTrusted)}
                    onClick={() => onAction('trust')}
                  >
                    <IconCheck size={18} />
                    {priv.hasTrusted ? 'Đã chọn Tin' : 'Tin'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('call_bluff')}
                  >
                    Xạo nha!
                  </button>
                </div>
                <p style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
                  Cả bàn đều có thể hô “Xạo nha!” — ai bấm trước sẽ mở bài ngay. Đã Tin: {(pub.trustedIds?.length ?? 0)}/{Math.max(1, pub.seatedIds.length - 1)}
                </p>
              </div>
            ) : (
              <p style={{ fontSize: 14.5, fontWeight: 600, color: 'var(--pine)' }}>
                Đang chờ cả bàn quyết định Tin hay hô “Xạo nha!” ({pub.trustedIds?.length ?? 0}/{Math.max(1, pub.seatedIds.length - 1)} đã Tin)…
              </p>
            )}
          </div>
        )}

        {pub.phase === 'REVEAL' && revealed && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 16, justifyItems: 'center' }}>
            <span className={revealed.wasBluff ? 'stamp stamp-terracotta' : 'stamp stamp-pine'}>
              {revealed.wasBluff ? 'Xạo nè!' : 'Nói thật 100%!'}
            </span>

            <h2 style={{ fontSize: 22, fontWeight: 700, lineHeight: 1.35 }}>
              {pub.lastActionNote}
            </h2>

            {/* Mặt bài vừa úp được lật mở 3D */}
            <div className="hoi-card-3d-stage" style={{ display: 'flex', justifyContent: 'center', gap: 8, flexWrap: 'wrap' }}>
              {revealed.cards.map((c) => (
                <PlayingCardView key={c.id} card={toPlayingCard(c)} playAnim="reveal" />
              ))}
            </div>

            {(isHost ||
              snapshot.me.playerId === revealed.nextTurnId ||
              snapshot.me.playerId === revealed.accuserId) && (
              <button
                type="button"
                className="btn btn-coral btn-block"
                disabled={busy || pub.paused}
                onClick={() => onAction('continue_after_reveal')}
              >
                Tiếp tục ván chơi
              </button>
            )}
          </div>
        )}

        {pub.phase === 'GAME_OVER' && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
            <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
              Ván này vui đó.
            </span>
            <h2 style={{ fontSize: 24, fontWeight: 700 }}>
              {winnerPlayer ? `${winnerPlayer.name} hết bài trước — Thắng!` : 'Khép lại ván Tin Hay Xạo?!'}
            </h2>
            {pub.lastActionNote && (
              <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>{pub.lastActionNote}</p>
            )}

            <div style={{ display: 'grid', gap: 10, textAlign: 'left' }}>
              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  Chơi tiếp ván Tin Hay Xạo? mới
                </button>
              )}
              <PostGameActions
                snapshot={snapshot}
                currentGameId="tin-hay-xao"
                awards={
                  winnerPlayer ? [{ label: 'Thánh diễn Tin Hay Xạo?', playerName: winnerPlayer.name }] : []
                }
                onBackToLobby={() => onHostControl('end_game')}
              />
            </div>
          </div>
        )}
      </BoardTableShell>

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
          {pub.phase !== 'GAME_OVER' && (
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
