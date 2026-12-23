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

function useServerCountdownSec(endsAt: number | null, serverNow?: number): number | null {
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
    const id = window.setInterval(tick, 500);
    return () => window.clearInterval(id);
  }, [endsAt, offset]);
  return rem;
}

function formatClock(sec: number | null): string {
  if (sec === null) return '--:--';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const NhiemVuTrongBanScreen: React.FC<Props> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const pub = snapshot.game?.public as Record<string, any>;
  const priv = snapshot.game?.private as Record<string, any>;
  const me = snapshot.me;

  // Mặc định nhiệm vụ BỊ ÚP (mảnh giấy gấp kín dưới ly nước)
  const [revealed, setRevealed] = useState(false);
  const [showClaimPicker, setShowClaimPicker] = useState(false);
  const [selectedTargets, setSelectedTargets] = useState<string[]>([]);
  const [showScores, setShowScores] = useState(false);

  // Tự động úp lại khi người chơi chuyển tab / khóa máy / đưa trang xuống nền
  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        setRevealed(false);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // Tự úp kín & reset picker khi đổi sang nhiệm vụ mới hoặc ván mới
  const myMissionId = priv?.myMission?.id ?? null;
  const matchId = pub?.matchId ?? null;
  useEffect(() => {
    setRevealed(false);
    setShowClaimPicker(false);
    setSelectedTargets([]);
  }, [myMissionId, matchId]);

  const remMatchSec = useServerCountdownSec(pub?.endsAt ?? null, pub?.serverNow);
  const cooldownSec = useServerCountdownSec(priv?.cooldownEndsAt ?? null, pub?.serverNow);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const phase = String(pub.phase ?? '');

  const send = (type: string, extra?: Record<string, any>) => {
    onAction(type, {
      matchId: pub.matchId,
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
            <div style={{ fontSize: 30 }}>🤫📜</div>
            <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32', marginTop: 4 }}>
              Khui toàn bộ Nhiệm Vụ Trong Bàn!
            </h2>
            <p style={{ fontSize: 14, color: '#68736C' }}>
              Giờ mới hiểu nãy giờ sao mấy đứa kia cứ hỏi mấy câu kỳ lạ…
            </p>
          </div>

          {/* Bảng điểm cuối ván */}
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
                      <span style={{ fontWeight: 700, color: '#285847', minWidth: 26 }}>
                        #{entry.rank}
                      </span>
                      {p && <PlayerAvatar avatarId={p.avatar} size={34} />}
                      <span style={{ fontWeight: 600 }}>{p?.name ?? 'Người chơi'}</span>
                    </div>
                    <span style={{ fontWeight: 700, color: '#285847' }}>
                      {entry.score} nhiệm vụ
                    </span>
                  </div>
                );
              }
            )}
          </div>

          {/* Khui các nhiệm vụ chưa hoàn thành */}
          {Array.isArray(pub.uncompletedReveals) && pub.uncompletedReveals.length > 0 && (
            <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
              <div style={{ fontSize: 13.5, fontWeight: 700, color: '#B9462E' }}>
                NHỮNG NHIỆM VỤ CHƯA KỊP HOÀN THÀNH
              </div>
              {pub.uncompletedReveals.map(
                (item: { playerId: string; mission: { id: string; prompt: string } }) => {
                  const p = playersById.get(item.playerId);
                  return (
                    <div
                      key={`${item.playerId}-${item.mission.id}`}
                      style={{
                        background: '#FAF7F0',
                        border: '1px dashed #DEDCD3',
                        borderRadius: 12,
                        padding: '10px 12px',
                        fontSize: 14,
                        color: '#203B32',
                      }}
                    >
                      <strong>{p?.name ?? 'Người chơi'}:</strong> {item.mission.prompt}
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>

        {me.isHost && (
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
          currentGameId="nhiem-vu-trong-ban"
          onBackToLobby={() => onHostControl('return_lobby')}
        />
      </div>
    );
  }

  const eligibleConfirmTargets = snapshot.players.filter(
    (p) => p.connected && p.participating && p.id !== me.playerId
  );
  const reqCount: number = priv.myMission?.requiredConfirmers ?? 1;
  const toggleTarget = (id: string) => {
    setSelectedTargets((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (reqCount === 1) return [id];
      if (prev.length >= reqCount) return [...prev.slice(1), id];
      return [...prev, id];
    });
  };

  return (
    <div
      className="screen-enter"
      style={{
        maxWidth: 680,
        margin: '0 auto',
        padding: '10px 14px 96px',
        display: 'grid',
        gap: 14,
      }}
    >
      {/* Thanh đầu nhẹ nhàng — đồng hồ nhỏ, không đếm ngược căng thẳng */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          padding: '8px 12px',
          background: '#FAF7F0',
          border: '1px solid #DEDCD3',
          borderRadius: 14,
        }}
      >
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#285847' }}>
            🤫 Nhiệm Vụ Trong Bàn
          </div>
          <div style={{ fontSize: 12.5, color: '#68736C' }}>
            {phase === 'ENDING_GRACE'
              ? 'Hết giờ — 20s chốt nốt các yêu cầu đang chờ'
              : 'Cứ nói chuyện tự nhiên như bình thường nha.'}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span
            style={{
              fontSize: 13.5,
              fontWeight: 700,
              color: phase === 'ENDING_GRACE' ? '#B9462E' : '#203B32',
              background: '#FFFFFF',
              border: '1px solid #DEDCD3',
              padding: '4px 10px',
              borderRadius: 999,
            }}
          >
            ⏱ {formatClock(remMatchSec)}
          </span>
          <GameGuideButton gameId="nhiem-vu-trong-ban" />
        </div>
      </div>

      {errorMessage && (
        <div className="alert-banner alert-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* Thông báo hoàn thành ngắn gọn 1 dòng — không bật âm thanh gây gián đoạn */}
      {pub.lastNotice && (
        <div
          style={{
            background: '#EAF2EC',
            border: '1px solid #285847',
            borderRadius: 12,
            padding: '9px 12px',
            fontSize: 13.5,
            color: '#203B32',
          }}
        >
          {pub.lastNotice}
        </div>
      )}

      {/* Yêu cầu xác nhận gửi TỚI BẠN */}
      {Array.isArray(priv.incomingClaims) && priv.incomingClaims.length > 0 && (
        <div style={{ display: 'grid', gap: 10 }}>
          {priv.incomingClaims.map(
            (c: {
              claimId: string;
              claimantName: string;
              question: string;
            }) => (
              <div
                key={c.claimId}
                style={{
                  background: '#FFF7E0',
                  border: '1.5px solid #B9462E',
                  borderRadius: 18,
                  padding: '14px 16px',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 12.5, fontWeight: 700, color: '#B9462E' }}>
                  CẦN BẠN XÁC NHẬN CHO {c.claimantName.toUpperCase()}
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 700, color: '#203B32', lineHeight: 1.45 }}>
                  {c.question}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-pine"
                    style={{ minHeight: 48, fontSize: 14.5 }}
                    disabled={busy}
                    onClick={() =>
                      send('respond_claim', { claimId: c.claimId, answer: 'yes' })
                    }
                  >
                    ✓ Có
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral"
                    style={{ minHeight: 48, fontSize: 14.5 }}
                    disabled={busy}
                    onClick={() =>
                      send('respond_claim', { claimId: c.claimId, answer: 'no' })
                    }
                  >
                    ✕ Không
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper"
                    style={{ minHeight: 48, fontSize: 13.5 }}
                    disabled={busy}
                    onClick={() =>
                      send('respond_claim', { claimId: c.claimId, answer: 'unsure' })
                    }
                  >
                    Không nhớ
                  </button>
                </div>
              </div>
            )
          )}
        </div>
      )}

      {/* Mảnh giấy gấp kín đặt dưới ly nước */}
      {!priv.participating || !priv.myMission ? (
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #DEDCD3',
            borderRadius: 20,
            padding: 20,
            textAlign: 'center',
            color: '#68736C',
            fontSize: 14.5,
          }}
        >
          Ván chỉ còn dưới 2 phút nên bạn đang ngồi xem — ván sau vào nhận nhiệm vụ ngay nha!
        </div>
      ) : (
        <div
          style={{
            background: revealed ? '#FFFFFF' : '#F3EFE4',
            border: revealed ? '2px solid #285847' : '1.5px dashed #285847',
            borderRadius: 20,
            padding: '20px 18px',
            display: 'grid',
            gap: 14,
          }}
        >
          {!revealed ? (
            <div style={{ textAlign: 'center', display: 'grid', gap: 12, padding: '14px 0' }}>
              <div style={{ fontSize: 38 }}>☕✉️</div>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#203B32' }}>
                Mảnh giấy nhiệm vụ đang úp kín
              </div>
              <p style={{ fontSize: 14, color: '#68736C' }}>
                Đảm bảo không ai nhìn màn hình rồi bấm mở xem nha.
              </p>
              <button
                type="button"
                className="btn btn-pine btn-block"
                style={{ minHeight: 52 }}
                onClick={() => setRevealed(true)}
              >
                Xem nhiệm vụ
              </button>
            </div>
          ) : (
            <>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: '#285847' }}>
                  🔒 NHIỆM VỤ BÍ MẬT CỦA BẠN
                </span>
                <button
                  type="button"
                  className="btn btn-paper"
                  style={{ minHeight: 36, padding: '4px 12px', fontSize: 13.5 }}
                  onClick={() => setRevealed(false)}
                >
                  Úp lại
                </button>
              </div>

              <div style={{ fontSize: 20, fontWeight: 700, color: '#203B32', lineHeight: 1.4 }}>
                {priv.myMission.prompt}
              </div>

              <div
                style={{
                  background: '#FAF7F0',
                  border: '1px solid #DEDCD3',
                  borderRadius: 12,
                  padding: '10px 12px',
                  fontSize: 13.5,
                  color: '#68736C',
                  lineHeight: 1.45,
                }}
              >
                <strong style={{ color: '#285847' }}>Điều kiện:</strong> {priv.myMission.condition}
              </div>

              {/* Trạng thái yêu cầu đang chờ xác nhận của mình */}
              {priv.myPendingClaim ? (
                <div
                  style={{
                    background: '#FFF7E0',
                    border: '1px solid #F2CB69',
                    borderRadius: 14,
                    padding: '12px 14px',
                    fontSize: 14,
                    color: '#203B32',
                  }}
                >
                  <strong>⏳ Chờ xác nhận:</strong> Đang đợi{' '}
                  {(priv.myPendingClaim.targetIds as string[])
                    .map((id) => playersById.get(id)?.name ?? 'bạn')
                    .join(' & ')}{' '}
                  xác nhận ({priv.myPendingClaim.respondedIds.length}/
                  {priv.myPendingClaim.targetIds.length})…
                </div>
              ) : showClaimPicker ? (
                <div
                  style={{
                    background: '#FAF7F0',
                    border: '1px solid #285847',
                    borderRadius: 16,
                    padding: 14,
                    display: 'grid',
                    gap: 10,
                  }}
                >
                  <div style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
                    Chọn đúng {reqCount} người vừa thực hiện hành động:
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {eligibleConfirmTargets.map((p) => {
                      const active = selectedTargets.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleTarget(p.id)}
                          style={{
                            minHeight: 46,
                            padding: '8px 12px',
                            borderRadius: 12,
                            border: active ? '2px solid #B9462E' : '1px solid #DEDCD3',
                            background: active ? '#FFF3EE' : '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            cursor: 'pointer',
                            fontWeight: 600,
                            fontSize: 14.5,
                            color: '#203B32',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <PlayerAvatar avatarId={p.avatar} size={28} />
                            {p.name}
                          </span>
                          <span>{active ? '✓ Đã chọn' : ''}</span>
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-coral"
                      style={{ minHeight: 48 }}
                      disabled={busy || selectedTargets.length !== reqCount}
                      onClick={() => {
                        send('submit_claim', { targetIds: selectedTargets });
                        setShowClaimPicker(false);
                        setSelectedTargets([]);
                      }}
                    >
                      Gửi xác nhận ({selectedTargets.length}/{reqCount})
                    </button>
                    <button
                      type="button"
                      className="btn btn-paper"
                      style={{ minHeight: 48 }}
                      onClick={() => {
                        setShowClaimPicker(false);
                        setSelectedTargets([]);
                      }}
                    >
                      Hủy
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    style={{ minHeight: 52 }}
                    disabled={
                      busy ||
                      phase !== 'ACTIVE' ||
                      (cooldownSec !== null && cooldownSec > 0)
                    }
                    onClick={() => setShowClaimPicker(true)}
                  >
                    {cooldownSec !== null && cooldownSec > 0
                      ? `Tôi làm được rồi (mở sau ${cooldownSec}s)`
                      : 'Tôi làm được rồi!'}
                  </button>

                  {priv.rerollsLeft > 0 && phase === 'ACTIVE' && (
                    <button
                      type="button"
                      className="btn btn-paper btn-block"
                      style={{ minHeight: 44, fontSize: 14 }}
                      disabled={busy}
                      onClick={() => send('reroll_mission')}
                    >
                      Đổi nhiệm vụ khác (còn {priv.rerollsLeft} lần miễn phí)
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Nút phụ: chủ động mở bảng điểm hoặc chủ phòng kết thúc sớm để khui */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between' }}>
        <button
          type="button"
          className="btn btn-paper"
          style={{ minHeight: 42, fontSize: 13.5 }}
          onClick={() => setShowScores((v) => !v)}
        >
          {showScores ? 'Ẩn bảng điểm' : 'Xem bảng điểm'}
        </button>

        {me.isHost && (
          <button
            type="button"
            className="btn btn-paper"
            style={{ minHeight: 42, fontSize: 13.5, color: '#B9462E' }}
            disabled={busy}
            onClick={() => send('finish_now')}
          >
            Kết thúc &amp; khui nhiệm vụ
          </button>
        )}
      </div>

      {showScores && (
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #DEDCD3',
            borderRadius: 16,
            padding: 14,
            display: 'grid',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 13.5, fontWeight: 700, color: '#285847' }}>
            BẢNG ĐIỂM HIỆN TẠI
          </div>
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
                    fontSize: 14.5,
                  }}
                >
                  <span>
                    #{entry.rank} {p?.name ?? 'Người chơi'}
                  </span>
                  <strong>{entry.score} đ</strong>
                </div>
              );
            }
          )}
        </div>
      )}
    </div>
  );
};
