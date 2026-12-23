import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { BoardTableShell } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import {
  IconCheck,
  IconCheers,
  IconClap,
  IconClock,
  IconClose,
  IconFlame,
  IconLamp,
  IconPause,
  IconShuffle,
  IconSkip,
  IconSpark,
} from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot, ReactionKey } from '../lib/types';
import type { TodMode } from '../data/games';

interface TruthOrDareScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onChooseMode: (mode: TodMode) => void;
  onReroll: () => void;
  onCompleteTurn: () => void;
  onSkipTurn: () => void;
  onConfirmOther: () => void;
  onReact: (reaction: ReactionKey) => void;
  onNextTurn: () => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

function formatSeconds(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TruthOrDareScreen: React.FC<TruthOrDareScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onChooseMode,
  onReroll,
  onCompleteTurn,
  onSkipTurn,
  onConfirmOther: _onConfirmOther,
  onReact,
  onNextTurn,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const game = snapshot.game;
  const currentCardId = game?.public?.currentCard?.id ?? null;
  // Chống phát lại animation lật bài khi nhận snapshot trùng hoặc reconnect giữa ván
  const seenCardIdRef = useRef<string | null>(currentCardId);
  const [flipCardId, setFlipCardId] = useState<string | null>(null);

  useEffect(() => {
    if (currentCardId && currentCardId !== seenCardIdRef.current) {
      seenCardIdRef.current = currentCardId;
      setFlipCardId(currentCardId);
    } else if (!currentCardId) {
      seenCardIdRef.current = null;
      setFlipCardId(null);
    }
  }, [currentCardId]);
  // Giữ độ lệch đồng hồ tại thời điểm nhận snapshot để bộ đếm chạy thực sự theo thời gian
  const clockOffset = useMemo(
    () => snapshot.serverTime - Date.now(),
    [snapshot.serverTime, snapshot.version]
  );

  useEffect(() => {
    if (!game?.public.endsAt || game.public.paused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [game?.public.endsAt, game?.public.paused]);

  if (!game) return null;

  const { public: pub, private: priv } = game;
  const activePlayer = snapshot.players.find((p) => p.id === pub.activePlayerId);
  const nextPlayer = snapshot.players.find((p) => p.id === pub.nextPlayerId);
  const isHost = snapshot.me.isHost;
  const isMyTurn = priv.isMyTurn;

  const remainingMs = pub.paused
    ? (pub.pausedRemainingMs ?? 0)
    : pub.endsAt
      ? Math.max(0, pub.endsAt - (nowMs + clockOffset))
      : null;

  const playerBadges = snapshot.players
    .filter((p) => p.participating)
    .map((p) => ({
      player: p,
      isTurn: pub.phase !== 'GAME_OVER' && p.id === pub.activePlayerId,
      isDone: pub.confirmations.includes(p.id),
      subLabel: p.id === pub.activePlayerId ? 'Đang giữ lượt' : undefined,
    }));

  const timerPill =
    remainingMs !== null && pub.phase !== 'ROUND_SUMMARY' && pub.phase !== 'GAME_OVER' ? (
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          padding: '4px 10px',
          borderRadius: 999,
          backgroundColor: remainingMs <= 10_000 ? 'var(--terracotta-tint)' : 'var(--bg-card)',
          color: remainingMs <= 10_000 ? 'var(--terracotta-dark)' : 'var(--ink-primary)',
          border: '1.25px solid var(--border-ink-strong)',
          fontWeight: 700,
          fontSize: 13,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        <IconClock size={14} />
        {remainingMs <= 0 ? 'Hết giờ' : formatSeconds(remainingMs)}
      </div>
    ) : null;

  return (
    <>
      <BoardTableShell
        theme="party"
        gameId="truth-or-dare"
        title="Thật hay Thách"
        roundLabel={`Vòng ${pub.round}/${pub.totalRounds}`}
        progressPercent={(pub.round / Math.max(1, pub.totalRounds)) * 100}
        timerSlot={timerPill}
        isHost={isHost}
        paused={pub.paused}
        waitingNextRound={priv.waitingNextRound && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={playerBadges}
        errorMessage={errorMessage}
      >
        {/* Pha CHOOSING */}
        {pub.phase === 'CHOOSING' && isMyTurn && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ textAlign: 'center', padding: '4px 6px' }}>
              <span className="stamp stamp-mustard">Tới lượt bạn</span>
              <h2 style={{ fontSize: 25, lineHeight: 1.28, marginTop: 10 }}>
                {activePlayer?.name} ơi, nói thật hay làm liều?
              </h2>
              <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginTop: 8 }}>
                Bạn còn <strong>{priv.rerollsLeft}</strong> lần đổi bài trong ván này.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
              <button
                type="button"
                className="tod-choice-card tilt-left"
                disabled={busy || pub.paused}
                onClick={() => onChooseMode('truth')}
                style={{
                  padding: '26px 14px',
                  borderRadius: 24,
                  backgroundColor: 'var(--pine)',
                  color: '#FFFFFF',
                  border: 'none',
                  boxShadow: '0 8px 24px rgba(40, 88, 71, 0.16)',
                  display: 'grid',
                  justifyItems: 'center',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <span
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255, 255, 255, 0.16)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <IconLamp size={24} />
                </span>
                <span style={{ fontSize: 22, fontWeight: 700 }}>
                  THẬT
                </span>
                <span style={{ fontSize: 13.5, opacity: 0.9 }}>Trả lời câu hỏi thật lòng</span>
              </button>

              <button
                type="button"
                className="tod-choice-card tilt-right"
                disabled={busy || pub.paused}
                onClick={() => onChooseMode('dare')}
                style={{
                  padding: '26px 14px',
                  borderRadius: 24,
                  backgroundColor: 'var(--coral)',
                  color: '#FFFFFF',
                  border: 'none',
                  boxShadow: '0 8px 24px rgba(185, 70, 46, 0.18)',
                  display: 'grid',
                  justifyItems: 'center',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <span
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(255, 255, 255, 0.18)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <IconFlame size={24} />
                </span>
                <span style={{ fontSize: 22, fontWeight: 700 }}>
                  THÁCH
                </span>
                <span style={{ fontSize: 13.5, opacity: 0.92 }}>Nhận thử thách tại chỗ</span>
              </button>
            </div>
          </div>
        )}

        {pub.phase === 'CHOOSING' && !isMyTurn && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1.5px solid var(--border-ink-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-card)',
              padding: '32px 20px',
              textAlign: 'center',
              display: 'grid',
              justifyItems: 'center',
              gap: 12,
            }}
          >
            {activePlayer && <PlayerAvatar avatarId={activePlayer.avatar} size={56} />}
            <span className="stamp stamp-ink">Đang chờ lượt</span>
            <h2 style={{ fontSize: 22, lineHeight: 1.3 }}>
              Chờ {activePlayer?.name} chọn Thật hay Thách đã nha.
            </h2>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
              Chọn xong là lá bài hiện ngay lên màn hình cả hội.
            </p>
          </div>
        )}

        {/* Pha PERFORMING: Lá bài trắng sạch bo 24px, padding 24px, không khung con */}
        {pub.phase === 'PERFORMING' && pub.currentCard && (
          <>
            <article
              key={pub.currentCard.id}
              aria-label="Lá bài hiện tại"
              className={`hoi-printed-card ${flipCardId === pub.currentCard.id ? 'tod-card-flip-in' : ''}`}
              style={{
                minHeight: 256,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 20,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span
                  className={
                    pub.currentCard.mode === 'truth'
                      ? 'stamp stamp-pine'
                      : 'stamp stamp-terracotta'
                  }
                >
                  {pub.currentCard.mode === 'truth' ? (
                    <IconLamp size={14} />
                  ) : (
                    <IconFlame size={14} />
                  )}
                  {pub.currentCard.mode === 'truth' ? 'Thật' : 'Thách'} · {pub.currentCard.levelLabel}
                </span>

                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
                  #{pub.currentCard.id}
                </span>
              </div>

              <div style={{ padding: '4px 0' }}>
                <p
                  style={{
                    fontSize: pub.currentCard.prompt.length > 110 ? 22 : 25,
                    lineHeight: 1.46,
                    fontWeight: 600,
                    color: 'var(--ink-primary)',
                  }}
                >
                  {pub.currentCard.prompt}
                </p>
              </div>

              <div
                style={{
                  paddingTop: 12,
                  borderTop: '1px solid var(--border-ink)',
                  fontSize: 14,
                  color: 'var(--ink-muted)',
                  lineHeight: 1.45,
                }}
              >
                {pub.currentCard.note}
              </div>
            </article>

            {/* Hành động của người giữ lượt — chỉ người tới lượt hoặc Chủ phòng mới được xác nhận xong lượt */}
            {isMyTurn ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <button
                  type="button"
                  className="btn btn-pine btn-block"
                  disabled={busy || pub.paused}
                  onClick={onCompleteTurn}
                >
                  <IconCheck size={19} />
                  Tôi đã hoàn thành
                </button>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-paper btn-sm"
                    disabled={busy || pub.paused || priv.rerollsLeft <= 0}
                    onClick={onReroll}
                  >
                    <IconShuffle size={16} />
                    Đổi bài ({priv.rerollsLeft})
                  </button>

                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={busy || pub.paused}
                    onClick={onSkipTurn}
                  >
                    <IconSkip size={16} />
                    Bỏ qua lượt
                  </button>
                </div>
              </div>
            ) : (
              /* Hành động của người xem đang chờ — chỉ Chủ phòng mới có quyền xác nhận xong lượt thay */
              <div style={{ display: 'grid', gap: 10 }}>
                {isHost ? (
                  <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-pine"
                      disabled={busy || pub.paused}
                      onClick={onCompleteTurn}
                    >
                      <IconCheck size={18} />
                      Xác nhận xong lượt
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy || pub.paused}
                      onClick={onSkipTurn}
                    >
                      <IconSkip size={16} />
                      Bỏ qua lượt
                    </button>
                  </div>
                ) : (
                  <p
                    style={{
                      fontSize: 13.5,
                      color: 'var(--ink-muted)',
                      textAlign: 'center',
                      padding: '4px 0',
                    }}
                  >
                    Đang chờ <strong>{activePlayer?.name}</strong> hoặc chủ phòng xác nhận hoàn thành lượt…
                  </p>
                )}

                <div style={{ display: 'grid', gap: 6 }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--ink-muted)', textAlign: 'center' }}>
                    Cổ vũ lượt này (cộng vào tổng kết vòng · tách riêng cảm xúc phòng Chat)
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={priv.myReactions.includes('clap')}
                      onClick={() => onReact('clap')}
                    >
                      <IconClap size={16} />
                      Vỗ tay ({pub.reactions.clap})
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={priv.myReactions.includes('cheers')}
                      onClick={() => onReact('cheers')}
                    >
                      <IconCheers size={16} />
                      Chạm ly ({pub.reactions.cheers})
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={priv.myReactions.includes('spark')}
                      onClick={() => onReact('spark')}
                    >
                      <IconSpark size={16} />
                      Quá đỉnh ({pub.reactions.spark})
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* Pha ROUND_SUMMARY */}
        {pub.phase === 'ROUND_SUMMARY' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1.5px solid var(--border-ink-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-card)',
              padding: '24px 18px',
              textAlign: 'center',
              display: 'grid',
              gap: 14,
            }}
          >
            <div style={{ margin: '0 auto' }}>
              <span className={pub.lastOutcome === 'completed' ? 'stamp stamp-pine' : 'stamp stamp-ink'}>
                <IconCheck size={14} />
                {pub.lastOutcome === 'completed' ? 'Lượt hoàn thành' : 'Đã bỏ qua lượt'}
              </span>
            </div>

            <h2 style={{ fontSize: 23 }}>
              {pub.lastOutcome === 'completed'
                ? `${activePlayer?.name} đã hoàn thành vòng ${pub.round}!`
                : `${activePlayer?.name} đã bỏ qua vòng ${pub.round}`}
            </h2>

            <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
              Cả nhóm gửi {pub.reactions.clap + pub.reactions.cheers + pub.reactions.spark} phản ứng cổ vũ.
            </p>

            {nextPlayer && (
              <div
                style={{
                  padding: '10px 14px',
                  borderRadius: 12,
                  backgroundColor: 'var(--bg-paper-warm)',
                  border: '1px solid var(--border-ink)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                }}
              >
                <PlayerAvatar avatarId={nextPlayer.avatar} size={32} />
                <span style={{ fontSize: 14 }}>
                  Lượt kế tiếp: <strong>{nextPlayer.name}</strong>
                </span>
              </div>
            )}

            {isMyTurn || isHost ? (
              <button
                type="button"
                className="btn btn-pine btn-block"
                disabled={busy}
                onClick={onNextTurn}
              >
                Sang lượt kế tiếp
              </button>
            ) : (
              <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Đang chờ chủ phòng hoặc {activePlayer?.name} bấm sang lượt kế tiếp…
              </p>
            )}
          </div>
        )}

        {/* Pha GAME_OVER */}
        {pub.phase === 'GAME_OVER' && (
          <div
            style={{
              backgroundColor: 'var(--bg-card)',
              border: '1.5px solid var(--border-ink-strong)',
              borderRadius: 'var(--radius-lg)',
              boxShadow: 'var(--shadow-card)',
              padding: '24px 18px',
              textAlign: 'center',
              display: 'grid',
              gap: 14,
            }}
          >
            <div style={{ margin: '0 auto' }}>
              <span className="stamp stamp-mustard">Khép lại ván chơi</span>
            </div>
            <h2 style={{ fontSize: 25 }}>Một vòng Thật hay Thách trọn vẹn!</h2>
            <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
              Cả hội đã đi qua <strong>{pub.history.length}</strong> lượt (
              {pub.history.filter((h) => h.mode === 'truth').length} lượt Thật,{' '}
              {pub.history.filter((h) => h.mode === 'dare').length} lượt Thách).
            </p>

            <div style={{ textAlign: 'left' }}>
              <PostGameActions
                snapshot={snapshot}
                currentGameId="truth-or-dare"
                awards={(() => {
                  const truthCounts = new Map<string, number>();
                  const dareCounts = new Map<string, number>();
                  pub.history.forEach((h) => {
                    if (h.mode === 'truth') truthCounts.set(h.playerName, (truthCounts.get(h.playerName) ?? 0) + 1);
                    else dareCounts.set(h.playerName, (dareCounts.get(h.playerName) ?? 0) + 1);
                  });
                  const topTruth = [...truthCounts.entries()].sort((a, b) => b[1] - a[1])[0];
                  const topDare = [...dareCounts.entries()].sort((a, b) => b[1] - a[1])[0];
                  const list = [];
                  if (topTruth) list.push({ label: 'Người chơi hệ thật lòng', playerName: topTruth[0] });
                  if (topDare) list.push({ label: 'Chiến thần nhận thách', playerName: topDare[0] });
                  return list;
                })()}
                onBackToLobby={() => onHostControl('end_game')}
              />
            </div>
          </div>
        )}

      </BoardTableShell>

      {/* Dialog điều khiển chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner">
          <div className="dialog-header">
            <h2 style={{ fontSize: 19 }}>Điều khiển ván chơi</h2>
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
              {pub.paused ? 'Tiếp tục đồng hồ' : 'Tạm dừng ván chơi'}
            </button>

            {pub.phase !== 'GAME_OVER' && (
              <button
                type="button"
                className="btn btn-paper btn-block"
                onClick={() => {
                  hostMenuRef.current?.close();
                  onHostControl('skip_turn');
                }}
              >
                <IconSkip size={18} />
                Bỏ qua lượt hiện tại
              </button>
            )}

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
    </>
  );
};
