import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { GameGuideButton } from '../components/GameGuideModal';
import { GamePosterBanner } from '../components/PosterFlourishes';
import { PartyBoardStage } from '../components/ArtStages';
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
  IconWifi,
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
  onConfirmOther,
  onReact,
  onNextTurn,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const game = snapshot.game;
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

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      {/* Thanh trên trong lúc chơi */}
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
          <div style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.04em', color: 'var(--ink-muted)' }}>
            PHÒNG {snapshot.room.code} • VÒNG {pub.round} / {pub.totalRounds}
          </div>
          <h1 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>Thật hay Thách</h1>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <GameGuideButton gameId="truth-or-dare" />
          {isHost && (
            <button
              type="button"
              className="btn-ghost btn-sm"
              onClick={() => hostMenuRef.current?.showModal()}
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <IconPause size={15} />
              Điều khiển
            </button>
          )}
        </div>
      </header>

      {/* Thanh tiến độ vòng chơi */}
      <div style={{ padding: '0 16px', backgroundColor: 'var(--bg-paper)' }}>
        <div className="hoi-progress-track" style={{ height: 4, border: 'none', borderRadius: 0 }}>
          <div
            className="hoi-progress-fill"
            style={{ width: `${Math.min(100, (pub.round / Math.max(1, pub.totalRounds)) * 100)}%` }}
          />
        </div>
      </div>

      {/* Thông báo nếu là người vào muộn giữa vòng */}
      {priv.waitingNextRound && pub.phase !== 'GAME_OVER' && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--pine-tint)',
            borderBottom: '1px solid var(--border-ink)',
            fontSize: 13.5,
            color: 'var(--pine-dark)',
            fontWeight: 600,
          }}
        >
          Bạn vừa vào giữa vòng — bạn đang xem diễn biến và sẽ tự động nhập cuộc từ vòng tiếp theo.
        </div>
      )}

      {/* Dải trạng thái tạm dừng */}
      {pub.paused && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--terracotta-tint)',
            borderBottom: '1px solid var(--border-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--terracotta-dark)',
          }}
        >
          <span>Ván chơi đang tạm dừng</span>
          {isHost && (
            <button
              type="button"
              className="btn btn-pine btn-sm"
              onClick={() => onHostControl('resume')}
            >
              Tiếp tục
            </button>
          )}
        </div>
      )}

      {/* Dải trạng thái lượt hiện tại & đồng hồ */}
      {pub.phase !== 'GAME_OVER' && activePlayer && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: isMyTurn ? 'var(--mustard-tint)' : 'var(--bg-paper-deep)',
            borderBottom: '1px solid var(--border-ink-mid)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <PlayerAvatar avatarId={activePlayer.avatar} size={36} />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 14.5, fontWeight: 700, lineHeight: 1.25 }}>
                {isMyTurn ? 'Lượt của bạn' : `Lượt của ${activePlayer.name}`}
              </div>
              <div style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                {!activePlayer.connected && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--terracotta-dark)' }}>
                    <IconWifi size={13} /> Đang mất kết nối…
                  </span>
                )}
                {activePlayer.connected && pub.phase === 'CHOOSING' &&
                  (isMyTurn
                    ? 'Chọn Thật hoặc Thách để lật bài'
                    : `Đang chờ ${activePlayer.name} chọn Thật hay Thách…`)}
                {activePlayer.connected && pub.phase === 'PERFORMING' &&
                  (isMyTurn
                    ? pub.chosenMode === 'truth'
                      ? 'Trả lời thật lòng trước cả nhóm'
                      : 'Thực hiện thử thách ngay tại bàn'
                    : `${activePlayer.name} đang thực hiện lượt chơi`)}
                {pub.phase === 'ROUND_SUMMARY' && `Đã ghi nhận kết quả vòng ${pub.round}`}
              </div>
            </div>
          </div>

          {remainingMs !== null && pub.phase !== 'ROUND_SUMMARY' && (
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                padding: '5px 10px',
                borderRadius: 999,
                backgroundColor: remainingMs <= 10_000 ? 'var(--terracotta-tint)' : 'var(--bg-card)',
                color: remainingMs <= 10_000 ? 'var(--terracotta-dark)' : 'var(--ink-primary)',
                border: '1.25px solid var(--border-ink-strong)',
                fontWeight: 700,
                fontSize: 14,
                fontVariantNumeric: 'tabular-nums',
                flexShrink: 0,
              }}
            >
              <IconClock size={15} />
              {remainingMs <= 0 ? 'Hết giờ' : formatSeconds(remainingMs)}
            </div>
          )}
        </div>
      )}

      {/* Khu vực trọng tâm */}
      <main
        className="hoi-game-stage"
        style={{
          flex: 1,
          padding: '18px 16px 24px',
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <GamePosterBanner
          mood="party"
          title="Thật hay Thách"
          subtitle={`Vòng ${pub.round}/${pub.totalRounds} • Mức độ: ${
            snapshot.room.todConfig.level === 'nhe-nhang'
              ? 'Nhẹ nhàng'
              : snapshot.room.todConfig.level === 'sau-sac'
                ? 'Sâu sắc'
                : 'Lầy lội'
          }`}
        />

        <PartyBoardStage>
        {/* Pha CHOOSING */}
        {pub.phase === 'CHOOSING' && isMyTurn && (
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ textAlign: 'center', padding: '4px 6px' }}>
              <span className="stamp stamp-mustard">Ghế nóng gọi tên bạn</span>
              <h2 style={{ fontSize: 25, lineHeight: 1.28, marginTop: 10 }}>
                {activePlayer?.name} ơi, bạn chọn nói thật hay nhận thách?
              </h2>
              <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginTop: 8 }}>
                Bạn còn <strong>{priv.rerollsLeft}</strong> lần đổi bài trong ván này.
              </p>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button
                type="button"
                disabled={busy || pub.paused}
                onClick={() => onChooseMode('truth')}
                style={{
                  padding: '22px 14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--pine)',
                  color: '#FAF5EC',
                  border: '1.5px solid var(--border-ink-strong)',
                  boxShadow: 'var(--shadow-print)',
                  display: 'grid',
                  justifyItems: 'center',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <span
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(250, 245, 236, 0.16)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <IconLamp size={24} />
                </span>
                <span className="font-display" style={{ fontSize: 22, fontWeight: 700 }}>
                  THẬT
                </span>
                <span style={{ fontSize: 13, opacity: 0.9 }}>Trả lời câu hỏi thật lòng</span>
              </button>

              <button
                type="button"
                disabled={busy || pub.paused}
                onClick={() => onChooseMode('dare')}
                style={{
                  padding: '22px 14px',
                  borderRadius: 'var(--radius-lg)',
                  backgroundColor: 'var(--terracotta)',
                  color: '#FAF5EC',
                  border: '1.5px solid var(--border-ink-strong)',
                  boxShadow: 'var(--shadow-print)',
                  display: 'grid',
                  justifyItems: 'center',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <span
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: '50%',
                    backgroundColor: 'rgba(250, 245, 236, 0.18)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  <IconFlame size={24} />
                </span>
                <span className="font-display" style={{ fontSize: 22, fontWeight: 700 }}>
                  THÁCH
                </span>
                <span style={{ fontSize: 13, opacity: 0.92 }}>Nhận thử thách tại chỗ</span>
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
            <span className="stamp stamp-ink">Đang chờ lựa chọn</span>
            <h2 style={{ fontSize: 22, lineHeight: 1.3 }}>
              {activePlayer?.name} đang cân nhắc giữa Thật và Thách…
            </h2>
            <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
              Lá bài sẽ tự động hiện lên trên màn hình mọi người ngay khi {activePlayer?.name} bấm chọn.
            </p>
          </div>
        )}

        {/* Pha PERFORMING: Lá bài làm trọng tâm */}
        {pub.phase === 'PERFORMING' && pub.currentCard && (
          <>
            <article
              aria-label="Lá bài hiện tại"
              style={{
                backgroundColor: 'var(--bg-card)',
                border: '1.5px solid var(--border-ink-strong)',
                borderRadius: 'var(--radius-lg)',
                boxShadow: 'var(--shadow-card)',
                padding: 8,
              }}
            >
              <div
                style={{
                  border: '1px solid var(--border-ink-mid)',
                  borderRadius: 14,
                  padding: '20px 18px 22px',
                  minHeight: 270,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  gap: 18,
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
                      <IconLamp size={13} />
                    ) : (
                      <IconFlame size={13} />
                    )}
                    {pub.currentCard.mode === 'truth' ? 'Thật' : 'Thách'} • {pub.currentCard.levelLabel}
                  </span>

                  <span
                    className="font-display"
                    style={{ fontSize: 13, fontWeight: 700, color: 'var(--ink-muted)' }}
                  >
                    LÁ #{pub.currentCard.id}
                  </span>
                </div>

                <div style={{ padding: '6px 0' }}>
                  <p
                    className="font-display"
                    style={{
                      fontSize: 23,
                      lineHeight: 1.4,
                      fontWeight: 600,
                      color: 'var(--ink-primary)',
                    }}
                  >
                    “{pub.currentCard.prompt}”
                  </p>
                </div>

                <div
                  style={{
                    paddingTop: 12,
                    borderTop: '1px dashed var(--border-ink-mid)',
                    fontSize: 13.5,
                    color: 'var(--ink-secondary)',
                    lineHeight: 1.45,
                  }}
                >
                  {pub.currentCard.note}
                </div>
              </div>
            </article>

            {/* Hành động của người giữ lượt */}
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
              /* Hành động của người xem đang chờ */
              <div style={{ display: 'grid', gap: 10 }}>
                {!priv.waitingNextRound && (
                  <button
                    type="button"
                    className={`btn btn-block ${priv.hasConfirmed ? 'btn-paper' : 'btn-pine'}`}
                    disabled={busy || pub.paused || priv.hasConfirmed}
                    onClick={onConfirmOther}
                  >
                    <IconCheck size={18} />
                    {priv.hasConfirmed
                      ? `Đã xác nhận (${pub.confirmations.length} người)`
                      : `Xác nhận ${activePlayer?.name} đã hoàn thành`}
                  </button>
                )}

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
              Cả nhóm đã đi qua <strong>{pub.history.length}</strong> lượt (
              {pub.history.filter((h) => h.mode === 'truth').length} lượt Thật,{' '}
              {pub.history.filter((h) => h.mode === 'dare').length} lượt Thách).
            </p>

            {isHost ? (
              <button
                type="button"
                className="btn btn-pine btn-block"
                onClick={() => onHostControl('end_game')}
              >
                Về sảnh chọn trò khác hoặc chơi tiếp
              </button>
            ) : (
              <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                Đang chờ chủ phòng đưa cả nhóm về sảnh phòng…
              </p>
            )}
          </div>
        )}

        {errorMessage && (
          <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600, textAlign: 'center' }}>
            {errorMessage}
          </p>
        )}
        </PartyBoardStage>
      </main>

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
    </div>
  );
};
