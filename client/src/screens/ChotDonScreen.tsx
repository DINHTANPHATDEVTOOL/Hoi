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
      const nowServer = Date.now() + offset;
      setRem(Math.max(0, Math.ceil((endsAt - nowServer) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endsAt, offset]);

  return rem;
}

const PHASE_LABEL: Record<string, string> = {
  ASSIGN_ROLES: 'Nhận vai tại quầy',
  PREPARE: 'Chuẩn bị bài nói',
  PITCH: 'Lên sóng quảng cáo!',
  GRILL: 'Khách hỏi xoáy!',
  BUY_DECISION: 'Khách chốt kín',
  AUDIENCE_VOTE: 'Hội chấm màn bán hàng',
  REVEAL: 'Khui kết quả gian hàng',
  GAME_OVER: 'Tổng kết phiên chợ',
};

export const ChotDonScreen: React.FC<Props> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const pub = snapshot.game?.public as Record<string, any>;
  const priv = snapshot.game?.private as Record<string, any>;
  const me = snapshot.me;

  const [hideRole, setHideRole] = useState(false);
  const [selectedVote, setSelectedVote] = useState<0 | 1 | 2 | null>(null);

  // Reset trạng thái chọn phiếu khi sang lượt mới
  useEffect(() => {
    setSelectedVote(null);
    setHideRole(false);
  }, [pub?.turnId]);

  const remSec = useServerCountdown(pub?.endsAt ?? null, pub?.serverNow);
  const graceSec = useServerCountdown(pub?.disconnectPause?.graceEndsAt ?? null, pub?.serverNow);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const seller = playersById.get(pub.sellerId);
  const buyer = playersById.get(pub.buyerId);
  const phase = String(pub.phase ?? '');
  const role = String(priv.role ?? 'audience') as 'seller' | 'buyer' | 'audience' | 'spectator';

  const send = (type: string, extra?: Record<string, any>) => {
    onAction(type, {
      matchId: pub.matchId,
      turnId: pub.turnId,
      actionId: createActionId(),
      ...extra,
    });
  };

  const statusLine = (() => {
    const sName = seller?.name ?? 'Người bán';
    const bName = buyer?.name ?? 'Người mua';
    switch (phase) {
      case 'ASSIGN_ROLES':
        return `${sName} (Bán) & ${bName} (Mua) đang nhận vai`;
      case 'PREPARE':
        return `${sName} xem hàng · ${bName} đọc yêu cầu bí mật`;
      case 'PITCH':
        return `${sName} đang quảng cáo món hàng!`;
      case 'GRILL':
        return `${bName} & ${sName} đang hỏi xoáy đáp xoay`;
      case 'BUY_DECISION':
        return `Chờ ${bName} chốt kín: Mua hay đi về?`;
      case 'AUDIENCE_VOTE':
        return `Khán giả chấm điểm (${pub.votedCount}/${pub.eligibleAudienceCount} phiếu)`;
      case 'REVEAL':
        return `Khui kết quả gian hàng của ${sName}!`;
      default:
        return 'Phiên chợ đã khép lại!';
    }
  })();

  const myRoleReady = Array.isArray(pub.roleReadyIds) && pub.roleReadyIds.includes(me.playerId);
  const myPrepareReady = Array.isArray(pub.prepareReadyIds) && pub.prepareReadyIds.includes(me.playerId);
  const myGrillReady = Array.isArray(pub.grillReadyIds) && pub.grillReadyIds.includes(me.playerId);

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
      {/* Thanh trên cố định — luôn thấy đồng hồ khi cuộn trên mobile */}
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
          boxShadow: '0 4px 12px rgba(32, 59, 50, 0.08)',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: '#285847', letterSpacing: 0.2 }}>
            🔔 GIAN HÀNG {pub.round}/{pub.totalRounds} · {PHASE_LABEL[phase] ?? phase}
          </div>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              color: '#203B32',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {statusLine}
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          {remSec !== null && !pub.disconnectPause && (
            <span
              style={{
                background: remSec <= 5 ? '#B9462E' : '#285847',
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
          <GameGuideButton gameId="chot-don-cai-nay" />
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
            background: '#EAF2EC',
            border: '1px solid #285847',
            borderRadius: 12,
            padding: '10px 12px',
            fontSize: 13.5,
            color: '#203B32',
          }}
        >
          {pub.lastNotice}
        </div>
      )}

      {/* Tạm dừng do vai chính mất kết nối */}
      {pub.disconnectPause && (
        <div
          style={{
            background: '#FFF7E0',
            border: '1.5px solid #B9462E',
            borderRadius: 16,
            padding: 16,
            display: 'grid',
            gap: 10,
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: 16, fontWeight: 700, color: '#B9462E' }}>
            Tạm dừng — đang chờ{' '}
            {(
              (pub.disconnectPause.disconnectedPlayerIds as string[] | undefined) ??
              (pub.disconnectPause.playerId ? [pub.disconnectPause.playerId] : [])
            )
              .map((pid) => playersById.get(pid)?.name ?? 'vai chính')
              .join(' & ')}{' '}
            kết nối lại
          </div>
          <div style={{ fontSize: 14, color: '#203B32' }}>
            Tự động hủy lượt (không phạt 0 điểm) sau <strong>{graceSec ?? 0}s</strong> nếu chưa quay lại.
          </div>
          {me.isHost && (
            <button
              type="button"
              className="btn btn-paper"
              disabled={busy}
              onClick={() => send('cancel_paused_turn')}
            >
              Hủy lượt này ngay &amp; sang gian hàng tiếp
            </button>
          )}
        </div>
      )}

      {/* Màn GAME OVER */}
      {phase === 'GAME_OVER' ? (
        <div style={{ display: 'grid', gap: 16 }}>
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
              <div style={{ fontSize: 30 }}>🔔🏆</div>
              <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32', marginTop: 4 }}>
                Tổng kết phiên chợ HỘI
              </h2>
              <p style={{ fontSize: 14, color: '#68736C' }}>
                Ai bán món hàng kỳ quặc thuyết phục cả hội nhất?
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
                        {entry.score} đ
                      </span>
                    </div>
                  );
                }
              )}
            </div>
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
            currentGameId="chot-don-cai-nay"
            onBackToLobby={() => onHostControl('return_lobby')}
          />
        </div>
      ) : (
        <>
          {/* Hai vai đối diện tại quầy hàng */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr auto 1fr',
              alignItems: 'center',
              gap: 8,
              background: '#FFFFFF',
              border: '1px solid #DEDCD3',
              borderRadius: 18,
              padding: '12px 14px',
            }}
          >
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  background: '#B9462E',
                  color: '#FAF7F0',
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                NGƯỜI BÁN
              </span>
              {seller && <PlayerAvatar avatarId={seller.avatar} size={46} />}
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#203B32',
                  textAlign: 'center',
                  wordBreak: 'break-word',
                }}
              >
                {seller?.name ?? '—'}
                {seller?.id === me.playerId ? ' (Bạn)' : ''}
              </span>
            </div>

            <div style={{ fontSize: 22, opacity: 0.7 }} aria-hidden="true">
              🔔
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  background: '#285847',
                  color: '#FAF7F0',
                  padding: '2px 8px',
                  borderRadius: 999,
                }}
              >
                NGƯỜI MUA
              </span>
              {buyer && <PlayerAvatar avatarId={buyer.avatar} size={46} />}
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: '#203B32',
                  textAlign: 'center',
                  wordBreak: 'break-word',
                }}
              >
                {buyer?.name ?? '—'}
                {buyer?.id === me.playerId ? ' (Bạn)' : ''}
              </span>
            </div>
          </div>

          {/* Quầy hàng & Món hàng nổi bật */}
          {pub.item && (
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #285847',
                borderRadius: 20,
                padding: '18px 16px',
                display: 'grid',
                gap: 10,
                textAlign: 'center',
                position: 'relative',
              }}
            >
              <div
                style={{
                  display: 'inline-block',
                  margin: '0 auto',
                  background: '#F2CB69',
                  color: '#203B32',
                  fontSize: 11.5,
                  fontWeight: 700,
                  padding: '3px 10px',
                  borderRadius: 999,
                  letterSpacing: 0.4,
                }}
              >
                NHÃN HÀNG HÔM NAY
              </div>

              <div style={{ fontSize: 52, lineHeight: 1.1 }}>{pub.item.emoji}</div>

              <h2
                style={{
                  fontSize: 23,
                  lineHeight: 1.3,
                  fontWeight: 700,
                  color: '#203B32',
                  wordBreak: 'break-word',
                }}
              >
                {pub.item.name}
              </h2>

              <p style={{ fontSize: 15, color: '#68736C', lineHeight: 1.5 }}>
                {pub.item.detail}
              </p>

              {/* Hoàn cảnh công khai của người mua */}
              <div
                style={{
                  marginTop: 4,
                  background: '#FAF7F0',
                  border: '1px dashed #DEDCD3',
                  borderRadius: 12,
                  padding: '10px 12px',
                  fontSize: 14,
                  color: '#203B32',
                  textAlign: 'left',
                }}
              >
                <strong style={{ color: '#285847' }}>Hoàn cảnh khách mua:</strong>{' '}
                {pub.buyerSituation}
              </div>
            </div>
          )}

          {/* Phiếu mua hàng BÍ MẬT — CHỈ hiển thị cho người mua (có nút Ẩn vai) */}
          {role === 'buyer' && priv.buyerRequirement && phase !== 'REVEAL' && (
            <div
              style={{
                background: '#EAF2EC',
                border: '1.5px solid #285847',
                borderRadius: 18,
                padding: '14px 16px',
                display: 'grid',
                gap: 8,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                }}
              >
                <span style={{ fontSize: 12.5, fontWeight: 700, color: '#285847' }}>
                  🔒 PHIẾU MUA HÀNG BÍ MẬT (CHỈ BẠN THẤY)
                </span>
                <button
                  type="button"
                  className="btn btn-paper"
                  style={{ minHeight: 34, padding: '4px 10px', fontSize: 13 }}
                  onClick={() => setHideRole((v) => !v)}
                >
                  {hideRole ? 'Hiện lại' : 'Ẩn vai'}
                </button>
              </div>
              {hideRole ? (
                <p style={{ fontSize: 14, color: '#68736C', fontStyle: 'italic' }}>
                  Đã úp phiếu mua hàng để tránh người bên cạnh nhìn thấy.
                </p>
              ) : (
                <p style={{ fontSize: 15.5, fontWeight: 600, color: '#203B32', lineHeight: 1.5 }}>
                  {priv.buyerRequirement}
                </p>
              )}
            </div>
          )}

          {/* Khung tương tác theo từng pha */}
          {phase === 'ASSIGN_ROLES' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 10,
                textAlign: 'center',
              }}
            >
              {role === 'seller' || role === 'buyer' ? (
                <>
                  <p style={{ fontSize: 15, color: '#203B32' }}>
                    {role === 'seller'
                      ? 'Bạn là NGƯỜI BÁN! Sẵn sàng giới thiệu món hàng này chưa?'
                      : 'Bạn là NGƯỜI MUA! Đọc kỹ phiếu bí mật ở trên nha.'}
                  </p>
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    style={{ minHeight: 52 }}
                    disabled={busy || myRoleReady}
                    onClick={() => send('ready_role')}
                  >
                    {myRoleReady ? '✓ Đã đọc vai — chờ người kia…' : 'Đã đọc vai'}
                  </button>
                </>
              ) : (
                <p style={{ fontSize: 14.5, color: '#68736C' }}>
                  Ngồi hóng chờ <strong>{seller?.name}</strong> và <strong>{buyer?.name}</strong> bấm Đã đọc vai…
                </p>
              )}
            </div>
          )}

          {phase === 'PREPARE' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 10,
                textAlign: 'center',
              }}
            >
              {role === 'seller' || role === 'buyer' ? (
                <>
                  <p style={{ fontSize: 14.5, color: '#68736C' }}>
                    Tranh thủ nghĩ vài ý hài hước trong lúc đếm ngược nhé!
                  </p>
                  <button
                    type="button"
                    className="btn btn-pine btn-block"
                    style={{ minHeight: 50 }}
                    disabled={busy || myPrepareReady}
                    onClick={() => send('ready_early')}
                  >
                    {myPrepareReady ? '✓ Đã sẵn sàng — chờ người kia…' : 'Xong sớm, lên sóng luôn'}
                  </button>
                </>
              ) : (
                <p style={{ fontSize: 14.5, color: '#68736C' }}>
                  Hai vai chính đang chuẩn bị kịch bản…
                </p>
              )}
            </div>
          )}

          {phase === 'PITCH' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 10,
                textAlign: 'center',
              }}
            >
              <p style={{ fontSize: 15, color: '#203B32', fontWeight: 600 }}>
                {role === 'seller'
                  ? 'Nói trực tiếp với cả bàn! Chào hàng sao cho thật thuyết phục nha.'
                  : `Lắng nghe ${seller?.name} trổ tài bán hàng nào!`}
              </p>
              {(role === 'seller' || me.isHost) && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 52 }}
                  disabled={busy}
                  onClick={() => send('finish_pitch')}
                >
                  Quảng cáo xong — sang màn Hỏi xoáy
                </button>
              )}
            </div>
          )}

          {phase === 'GRILL' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1px solid #DEDCD3',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 10,
                textAlign: 'center',
              }}
            >
              <p style={{ fontSize: 15, color: '#203B32', fontWeight: 600 }}>
                {role === 'buyer'
                  ? 'Hỏi xoáy ngay! Kiểm tra xem món hàng có đáp ứng điều kiện bí mật không.'
                  : role === 'seller'
                  ? 'Ứng biến thật duyên trước câu hỏi của khách nha!'
                  : `${buyer?.name} đang chất vấn ${seller?.name}…`}
              </p>
              {(role === 'seller' || role === 'buyer') && (
                <button
                  type="button"
                  className="btn btn-pine btn-block"
                  style={{ minHeight: 50 }}
                  disabled={busy || myGrillReady}
                  onClick={() => send('finish_grill')}
                >
                  {myGrillReady
                    ? '✓ Đã xong hỏi xoáy — chờ người kia xác nhận…'
                    : 'Xong phần hỏi xoáy'}
                </button>
              )}
            </div>
          )}

          {phase === 'BUY_DECISION' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #285847',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 12,
                textAlign: 'center',
              }}
            >
              {role === 'buyer' ? (
                <>
                  <p style={{ fontSize: 15.5, fontWeight: 700, color: '#203B32' }}>
                    Chốt kín nha! Lựa chọn của bạn chỉ khui sau khi cả hội chấm điểm xong.
                  </p>
                  <div style={{ display: 'grid', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-coral btn-block"
                      style={{ minHeight: 52 }}
                      disabled={busy}
                      onClick={() => send('buyer_decide', { decision: 'buy' })}
                    >
                      🛍️ Mua luôn!
                    </button>
                    <button
                      type="button"
                      className="btn btn-paper btn-block"
                      style={{ minHeight: 50 }}
                      disabled={busy}
                      onClick={() => send('buyer_decide', { decision: 'pass' })}
                    >
                      🚶 Xin phép đi về
                    </button>
                  </div>
                </>
              ) : (
                <p style={{ fontSize: 15, color: '#68736C' }}>
                  Đợi <strong>{buyer?.name}</strong> bấm chốt kín (giữ bí mật tới lúc khui)…
                </p>
              )}
            </div>
          )}

          {phase === 'AUDIENCE_VOTE' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #285847',
                borderRadius: 18,
                padding: 16,
                display: 'grid',
                gap: 12,
              }}
            >
              {priv.canVote ? (
                <>
                  <div style={{ fontSize: 15.5, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                    Bạn thấy {seller?.name} bán hàng thế nào?
                  </div>
                  <div style={{ display: 'grid', gap: 8 }}>
                    {(
                      [
                        { score: 0 as const, label: 'Chưa thuyết phục', sub: '0 điểm' },
                        { score: 1 as const, label: 'Cũng có lý', sub: '1 điểm' },
                        { score: 2 as const, label: 'Chốt đơn!', sub: '2 điểm' },
                      ] as const
                    ).map((opt) => {
                      const active = selectedVote === opt.score;
                      return (
                        <button
                          key={opt.score}
                          type="button"
                          onClick={() => setSelectedVote(opt.score)}
                          style={{
                            minHeight: 52,
                            padding: '10px 14px',
                            borderRadius: 14,
                            border: active ? '2px solid #B9462E' : '1.5px solid #DEDCD3',
                            background: active ? '#FFF3EE' : '#FAF7F0',
                            color: '#203B32',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            fontWeight: 700,
                            fontSize: 15,
                            cursor: 'pointer',
                          }}
                        >
                          <span>{opt.label}</span>
                          <span style={{ fontSize: 13, color: '#68736C' }}>{opt.sub}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    style={{ minHeight: 52 }}
                    disabled={busy || selectedVote === null}
                    onClick={() =>
                      selectedVote !== null && send('audience_vote', { score: selectedVote })
                    }
                  >
                    Gửi bình chọn
                  </button>
                </>
              ) : (
                <div style={{ textAlign: 'center', fontSize: 14.5, color: '#68736C' }}>
                  {priv.myVote !== null
                    ? `✓ Bạn đã gửi bình chọn (${pub.votedCount}/${pub.eligibleAudienceCount} người đã chấm).`
                    : role === 'spectator'
                    ? 'Bạn vào giữa ván nên đang xem — sẽ tham gia đầy đủ từ ván sau nha.'
                    : `Khán giả đang chấm màn bán hàng (${pub.votedCount}/${pub.eligibleAudienceCount})…`}
                </div>
              )}
            </div>
          )}

          {phase === 'REVEAL' && (
            <div
              style={{
                background: '#FFFFFF',
                border: '2px solid #285847',
                borderRadius: 20,
                padding: '18px 16px',
                display: 'grid',
                gap: 14,
              }}
            >
              {/* Con dấu CHỐT ĐƠN / CHƯA BÁN ĐƯỢC */}
              <div style={{ textAlign: 'center', display: 'grid', gap: 6 }}>
                <div
                  style={{
                    display: 'inline-block',
                    margin: '0 auto',
                    padding: '8px 18px',
                    borderRadius: 12,
                    border: `3px solid ${pub.buyerDecision === 'buy' ? '#285847' : '#B9462E'}`,
                    color: pub.buyerDecision === 'buy' ? '#285847' : '#B9462E',
                    background: pub.buyerDecision === 'buy' ? '#EAF2EC' : '#FFF3EE',
                    fontWeight: 800,
                    fontSize: 20,
                    letterSpacing: 1,
                    transform: 'rotate(-2deg)',
                  }}
                >
                  {pub.buyerDecision === 'buy' ? '✓ CHỐT ĐƠN!' : '✕ CHƯA BÁN ĐƯỢC'}
                </div>
                <div style={{ fontSize: 14, color: '#68736C' }}>
                  {pub.buyerDecision === 'buy'
                    ? `${buyer?.name} đã quyết định mua món hàng này!`
                    : `${buyer?.name} đã xin phép đi về.`}
                </div>
              </div>

              {/* Lật yêu cầu bí mật */}
              <div
                style={{
                  background: '#FAF7F0',
                  border: '1px solid #DEDCD3',
                  borderRadius: 14,
                  padding: '12px 14px',
                  fontSize: 14.5,
                  color: '#203B32',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: '#285847', marginBottom: 4 }}>
                  YÊU CẦU BÍ MẬT CỦA {buyer?.name?.toUpperCase()}
                </div>
                {pub.buyerRequirement}
              </div>

              {/* Điểm khán giả */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  background: '#EAF2EC',
                  borderRadius: 14,
                  padding: '12px 14px',
                }}
              >
                <div>
                  <div style={{ fontSize: 13, color: '#285847', fontWeight: 700 }}>
                    Điểm khán giả cho {seller?.name}
                  </div>
                  {pub.voteCounts && (
                    <div style={{ fontSize: 12.5, color: '#68736C', marginTop: 2 }}>
                      Chốt đơn: {pub.voteCounts[2]} · Có lý: {pub.voteCounts[1]} · Chưa thuyết phục:{' '}
                      {pub.voteCounts[0]}
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 26, fontWeight: 800, color: '#203B32' }}>
                  {pub.latestTurnScore ?? 0}
                  <span style={{ fontSize: 13, fontWeight: 600 }}>/100</span>
                </div>
              </div>

              {me.isHost ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 52 }}
                  disabled={busy}
                  onClick={() => send('next_turn')}
                >
                  {pub.round >= pub.totalRounds ? 'Xem bảng tổng kết' : 'Gian hàng tiếp theo →'}
                </button>
              ) : (
                <p style={{ textAlign: 'center', fontSize: 13.5, color: '#68736C' }}>
                  Chờ chủ phòng mở gian hàng tiếp theo…
                </p>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
};
