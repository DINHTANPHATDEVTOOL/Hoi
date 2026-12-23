import React, { useEffect, useState } from 'react';
import { GameGuideButton } from '../components/GameGuideModal';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { PostGameActions } from '../components/PostGameActions';
import { createActionId } from '../lib/socket';
import type { ClientRoomSnapshot, PublicPlayer } from '../lib/types';

interface Props {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, any>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'return_lobby') => void;
}

function useServerCountdown(endsAt: number | null, serverNow?: number): number | null {
  const [offset] = useState(() => (serverNow ? serverNow - Date.now() : 0));
  const [rem, setRem] = useState<number | null>(() =>
    endsAt ? Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000)) : null
  );
  useEffect(() => {
    if (!endsAt) {
      setRem(null);
      return;
    }
    const tick = () => {
      setRem(Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [endsAt, offset]);
  return rem;
}

const DIFF_LABEL: Record<string, { label: string; bg: string; color: string }> = {
  easy: { label: 'Dễ', bg: '#EAF2EC', color: '#285847' },
  medium: { label: 'Vừa', bg: '#FFF7E0', color: '#8A5A00' },
  hard: { label: 'Khó', bg: '#FFF3EE', color: '#B9462E' },
};

export const GianhMicScreen: React.FC<Props> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const pub = snapshot.game?.public as Record<string, any>;
  const priv = snapshot.game?.private as Record<string, any>;
  const remSec = useServerCountdown(pub?.endsAt ?? null, pub?.serverNow);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const phase = String(pub.phase ?? '');
  const micHolder = pub.micHolderId ? playersById.get(pub.micHolderId) : null;
  const diffMeta = pub.difficulty ? DIFF_LABEL[pub.difficulty] : null;

  const send = (type: string, extra?: Record<string, any>) => {
    onAction(type, {
      matchId: pub.matchId,
      roundId: pub.roundId,
      attemptId: pub.attemptId ?? undefined,
      actionId: createActionId(),
      ...extra,
    });
  };

  if (phase === 'GAME_OVER') {
    return (
      <div
        className="screen-enter"
        style={{
          maxWidth: 680,
          margin: '0 auto',
          padding: '14px 14px 96px',
          display: 'grid',
          gap: 16,
        }}
      >
        <div
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #DEDCD3',
            borderRadius: 20,
            padding: '20px 16px',
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 32 }}>🎤🏆</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32', marginTop: 4 }}>
              Tổng kết đêm hát homestay
            </h2>
            <p style={{ fontSize: 14, color: '#68736C' }}>
              Nhớ bài nhanh nhất — hát hay tính sau!
            </p>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            {(pub.leaderboard as Array<{ playerId: string; score: number; rank: number }>).map(
              (entry) => {
                const p = playersById.get(entry.playerId);
                return (
                  <div
                    key={entry.playerId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      padding: '10px 12px',
                      borderRadius: 14,
                      background: entry.rank === 1 ? '#FFF7E0' : '#FAF7F0',
                      border: entry.rank === 1 ? '1.5px solid #F2CB69' : '1px solid #DEDCD3',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 15,
                          color: entry.rank === 1 ? '#B9462E' : '#285847',
                          minWidth: 26,
                        }}
                      >
                        #{entry.rank}
                      </span>
                      {p && <PlayerAvatar avatarId={p.avatar} size={36} />}
                      <span style={{ fontWeight: 600, fontSize: 15 }}>
                        {p?.name ?? 'Người chơi'}
                      </span>
                    </div>
                    <span style={{ fontWeight: 700, fontSize: 16, color: '#285847' }}>
                      {entry.score} bài
                    </span>
                  </div>
                );
              }
            )}
          </div>
        </div>

        {snapshot.me.isHost && (
          <button
            type="button"
            className="btn btn-coral btn-block"
            style={{ minHeight: 52 }}
            disabled={busy}
            onClick={() => send('new_round')}
          >
            Chơi tiếp ván mới
          </button>
        )}
        <PostGameActions
          snapshot={snapshot}
          currentGameId="gianh-mic-di"
          onBackToLobby={() => onHostControl('return_lobby')}
        />
      </div>
    );
  }

  return (
    <div
      className="screen-enter"
      style={{
        maxWidth: 680,
        margin: '0 auto',
        padding: '10px 14px 136px',
        display: 'grid',
        gap: 14,
      }}
    >
      {/* Thanh đầu — đồng hồ & số đề */}
      <div
        style={{
          position: 'sticky',
          top: 4,
          zIndex: 30,
          background: '#FAF7F0',
          border: '1.5px solid #285847',
          borderRadius: 16,
          padding: '10px 12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#285847' }}>
            🎤 ĐỀ {pub.round}/{pub.totalRounds} · LƯỢT THỬ {pub.attempt}/2
          </div>
          <div style={{ fontSize: 13.5, fontWeight: 600, color: '#203B32' }}>
            {phase === 'READY'
              ? 'Sẵn sàng giành mic…'
              : phase === 'OPEN'
              ? 'Ai nhớ bài thì bấm Giành mic ngay!'
              : phase === 'START_SING' || phase === 'SINGING'
              ? `Mic của ${micHolder?.name ?? '…'} — đang hát trực tiếp`
              : phase === 'VERIFY'
              ? `Hội xác nhận (${pub.votedCount}/${pub.eligibleListenerCount})`
              : 'Kết quả đề vừa rồi'}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          {remSec !== null && (
            <span
              style={{
                background: remSec <= 3 ? '#B9462E' : '#285847',
                color: '#FAF7F0',
                fontWeight: 700,
                fontSize: 15,
                padding: '5px 10px',
                borderRadius: 999,
                minWidth: 46,
                textAlign: 'center',
              }}
            >
              {remSec}s
            </span>
          )}
          <GameGuideButton gameId="gianh-mic-di" />
        </div>
      </div>

      {errorMessage && (
        <div className="alert-banner alert-error" role="alert">
          {errorMessage}
        </div>
      )}

      {pub.lastNotice && (
        <div
          style={{
            background: '#FFF7E0',
            border: '1px solid #F2CB69',
            borderRadius: 12,
            padding: '10px 12px',
            fontSize: 13.5,
            fontWeight: 600,
            color: '#203B32',
            textAlign: 'center',
          }}
        >
          {pub.lastNotice}
        </div>
      )}

      {/* Thẻ từ khóa chính giữa — góc karaoke homestay ấm áp */}
      <div
        style={{
          background: '#FFFFFF',
          border: '2px solid #285847',
          borderRadius: 22,
          padding: '24px 18px',
          textAlign: 'center',
          display: 'grid',
          gap: 10,
          minHeight: 196,
          alignContent: 'center',
        }}
      >
        {phase === 'READY' ? (
          <>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#285847', letterSpacing: 0.4 }}>
              ĐỂ NGÓN CÁI SẴN NHA
            </div>
            <div style={{ fontSize: 28, fontWeight: 800, color: '#203B32' }}>
              Sẵn sàng giành mic… {remSec ?? 3}
            </div>
            <div style={{ fontSize: 13.5, color: '#68736C' }}>
              Từ khóa sẽ hiện ngay khi hết đếm ngược!
            </div>
          </>
        ) : (
          <>
            {diffMeta && (
              <div>
                <span
                  style={{
                    background: diffMeta.bg,
                    color: diffMeta.color,
                    fontSize: 12,
                    fontWeight: 700,
                    padding: '3px 10px',
                    borderRadius: 999,
                  }}
                >
                  Mức độ: {diffMeta.label}
                </span>
              </div>
            )}
            <div
              style={{
                fontSize: 34,
                lineHeight: 1.2,
                fontWeight: 800,
                color: '#203B32',
                wordBreak: 'break-word',
              }}
            >
              “{pub.word}”
            </div>
            {pub.acceptRule && (
              <p style={{ fontSize: 13.5, color: '#68736C', lineHeight: 1.45, maxWidth: 420, margin: '0 auto' }}>
                {pub.acceptRule}
              </p>
            )}
          </>
        )}
      </div>

      {/* Người đang giữ mic — vòng sáng quanh avatar, KHÔNG dùng sóng âm giả */}
      {micHolder && (phase === 'START_SING' || phase === 'SINGING' || phase === 'VERIFY') && (
        <div
          style={{
            background: '#EAF2EC',
            border: '1.5px solid #285847',
            borderRadius: 18,
            padding: '14px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
          }}
        >
          <div
            style={{
              padding: 3,
              borderRadius: '50%',
              boxShadow: '0 0 0 3px #F2CB69, 0 0 12px rgba(242, 203, 105, 0.7)',
              flexShrink: 0,
            }}
          >
            <PlayerAvatar avatarId={micHolder.avatar} size={50} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#203B32' }}>
              🎤 Mic của {micHolder.name}
            </div>
            <div style={{ fontSize: 13.5, color: '#285847', marginTop: 2 }}>
              {phase === 'START_SING'
                ? 'Sẵn sàng hát thành tiếng tại bàn nào!'
                : phase === 'SINGING'
                ? 'Đang hát trực tiếp (nhạc nền đã tự tắt).'
                : 'Hát xong rồi — chờ cả hội xác nhận!'}
            </div>
          </div>
        </div>
      )}

      {/* Kết quả nhanh giữa các đề */}
      {phase === 'RESULT' && pub.lastResult && (
        <div
          style={{
            background: pub.lastResult.outcome === 'scored' ? '#EAF2EC' : '#FFF7E0',
            border: `1.5px solid ${pub.lastResult.outcome === 'scored' ? '#285847' : '#F2CB69'}`,
            borderRadius: 18,
            padding: 16,
            textAlign: 'center',
            display: 'grid',
            gap: 6,
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 800, color: '#203B32' }}>
            {pub.lastResult.message}
          </div>
          <div style={{ fontSize: 13.5, color: '#68736C' }}>
            Tự động chuyển sang đề tiếp theo sau {remSec ?? 3}s…
          </div>
        </div>
      )}

      {/* Khu vực hành động cố định ở dưới — nút Giành mic KHÔNG bao giờ nhảy vị trí giữa các đề */}
      <div
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 40,
          background: 'rgba(250, 247, 240, 0.96)',
          backdropFilter: 'blur(6px)',
          borderTop: '1px solid #DEDCD3',
          padding: '12px 14px calc(12px + env(safe-area-inset-bottom, 0px))',
        }}
      >
        <div style={{ maxWidth: 680, margin: '0 auto', display: 'grid', gap: 8 }}>
          {phase === 'VERIFY' && priv.canVerify ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <button
                type="button"
                className="btn btn-pine"
                style={{ minHeight: 56, fontSize: 15.5, fontWeight: 700 }}
                disabled={busy}
                onClick={() => send('verify_vote', { valid: true })}
              >
                ✓ Đúng đề
              </button>
              <button
                type="button"
                className="btn btn-coral"
                style={{ minHeight: 56, fontSize: 15.5, fontWeight: 700 }}
                disabled={busy}
                onClick={() => send('verify_vote', { valid: false })}
              >
                ✕ Chưa đúng
              </button>
            </div>
          ) : phase === 'VERIFY' ? (
            <div
              style={{
                minHeight: 56,
                borderRadius: 16,
                background: '#EAF2EC',
                color: '#203B32',
                display: 'grid',
                placeItems: 'center',
                fontWeight: 700,
                fontSize: 14.5,
                padding: '0 12px',
                textAlign: 'center',
              }}
            >
              {priv.isMicHolder
                ? `Đang chờ cả hội xác nhận (${pub.votedCount}/${pub.eligibleListenerCount})…`
                : priv.myVote !== null
                ? `✓ Bạn đã chọn “${priv.myVote ? 'Đúng đề' : 'Chưa đúng'}” (${pub.votedCount}/${pub.eligibleListenerCount})`
                : 'Bạn vào giữa đề này — đề sau vào chơi liền nha!'}
            </div>
          ) : priv.isMicHolder && (phase === 'START_SING' || phase === 'SINGING') ? (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 10 }}>
              {phase === 'START_SING' ? (
                <button
                  type="button"
                  className="btn btn-pine"
                  style={{ minHeight: 56, fontSize: 16, fontWeight: 700 }}
                  disabled={busy}
                  onClick={() => send('start_singing')}
                >
                  🎤 Bắt đầu hát
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-coral"
                  style={{ minHeight: 56, fontSize: 16, fontWeight: 700 }}
                  disabled={busy}
                  onClick={() => send('finish_singing')}
                >
                  ✓ Xong rồi — mở xác nhận
                </button>
              )}
              <button
                type="button"
                className="btn btn-paper"
                style={{ minHeight: 56, padding: '0 16px', fontSize: 15, fontWeight: 700 }}
                disabled={busy}
                onClick={() => send('give_up')}
              >
                Bí rồi
              </button>
            </div>
          ) : (
            <button
              type="button"
              className={priv.canGrabMic ? 'btn btn-coral btn-block' : 'btn btn-paper btn-block'}
              style={{ minHeight: 56, fontSize: 17, fontWeight: 800 }}
              disabled={busy || !priv.canGrabMic}
              onClick={() => send('grab_mic')}
            >
              {micHolder
                ? `🎤 Mic của ${micHolder.name}`
                : phase === 'READY'
                ? 'Sẵn sàng giành mic…'
                : !priv.participating
                ? 'Bạn sẽ vào giành mic từ đề tiếp theo'
                : priv.alreadyTried
                ? 'Bạn đã thử đề này — chờ lượt sau'
                : phase === 'OPEN'
                ? '🎤 GIÀNH MIC!'
                : 'Đang chuyển đề…'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
