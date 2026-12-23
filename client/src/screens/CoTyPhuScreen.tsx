import React, { useEffect, useState } from 'react';
import { Dice3D } from '../components/Dice3D';
import { GameGuideButton } from '../components/GameGuideModal';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { PostGameActions } from '../components/PostGameActions';
import { GameDialog } from '../components/ui/HoiGameUI';
import {
  TyPhuBoard,
  type OwnedAssetView,
  type TyPhuPlayerView,
} from '../components/TyPhuBoard';
import { createActionId } from '../lib/socket';
import type { ClientRoomSnapshot, PublicPlayer } from '../lib/types';

interface Props {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, any>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'return_lobby') => void;
}

const _UNUSED_DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
void _UNUSED_DIE_FACES;

const SPACE_NAMES: string[] = [
  'Xuất phát (+200 ₫H)', 'Ngõ Trà Đá (60)', 'Quỹ cộng đồng', 'Hẻm Bánh Mì (60)', 'Thuế thu nhập (-200)',
  'Ga Phố Bắc (200)', 'Phố Cà Phê Vợt (100)', 'Cơ hội', 'Đường Sách Cũ (100)', 'Góc Bún Bò (120)',
  'Nhà giam / Ghé thăm', 'Phố Đèn Lồng (140)', 'Điện Lực Phố Hội (150)', 'Xóm Gốm Mộc (140)', 'Vườn Hoa Nhỏ (160)',
  'Ga Chợ Lớn (200)', 'Chợ Chiều Phố Hội (180)', 'Quỹ cộng đồng', 'Hẻm Ốc Đêm (180)', 'Bến Nước Cũ (200)',
  'Đỗ xe miễn phí', 'Dốc Thông Reo (220)', 'Cơ hội', 'Đồi Săn Mây (220)', 'Quảng Trường Gió (240)',
  'Ga Đồi Thông (200)', 'Bờ Kè Hoàng Hôn (260)', 'Phố Đi Bộ (260)', 'Nước Sạch Phố Hội (150)', 'Cầu Ánh Sao (280)',
  'Đi thẳng vào nhà giam', 'Khu Homestay Đồi (300)', 'Đại Lộ Bằng Lăng (300)', 'Quỹ cộng đồng', 'Biệt Thự Ven Hồ (320)',
  'Ga Bến Cảng (200)', 'Cơ hội', 'Bán Đảo Hoàng Hôn (350)', 'Thuế xa xỉ (-100)', 'Tháp Chuông Phố Hội (400)',
];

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
    const tick = () => setRem(Math.max(0, Math.ceil((endsAt - (Date.now() + offset)) / 1000)));
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endsAt, offset]);
  return rem;
}

export const CoTyPhuScreen: React.FC<Props> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const pub = snapshot.game?.public as Record<string, any>;
  const priv = snapshot.game?.private as Record<string, any>;
  const me = snapshot.me;

  const [selectedSpace, setSelectedSpace] = useState<number | null>(null);
  const [drawer, setDrawer] = useState<'none' | 'assets' | 'trade'>('none');
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);
  const [customBid, setCustomBid] = useState('');
  // Trade form state
  const [tradeToId, setTradeToId] = useState('');
  const [offerCash, setOfferCash] = useState('0');
  const [requestCash, setRequestCash] = useState('0');
  const [offerSpaces, setOfferSpaces] = useState<number[]>([]);
  const [requestSpaces, setRequestSpaces] = useState<number[]>([]);

  const auctionSec = useServerCountdown(pub?.auction?.endsAt ?? null, pub?.serverNow);

  if (!pub || !priv) return null;

  const playersById = new Map<string, PublicPlayer>(snapshot.players.map((p) => [p.id, p]));
  const playerNames: Record<string, string> = {};
  snapshot.players.forEach((p) => {
    playerNames[p.id] = p.name;
  });

  const phase = String(pub.phase ?? '');
  const tpPlayers = (pub.players ?? {}) as Record<string, TyPhuPlayerView>;
  const playerOrder = (pub.playerOrder ?? []) as string[];
  const assets = (pub.assets ?? {}) as Record<number, OwnedAssetView>;
  const activePlayer = pub.activePlayerId ? playersById.get(pub.activePlayerId) : null;
  const myState = tpPlayers[me.playerId] ?? null;

  const send = (type: string, extra?: Record<string, any>) => {
    onAction(type, {
      matchId: pub.matchId,
      turnId: pub.turnId,
      actionId: createActionId(),
      ...extra,
    });
  };

  if (phase === 'GAME_OVER') {
    const winner = pub.winnerId ? playersById.get(pub.winnerId) : null;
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
            padding: '22px 16px',
            textAlign: 'center',
            display: 'grid',
            gap: 12,
          }}
        >
          <img
            src="/art/pieces/medal-1.webp"
            alt="Huy hiệu Tỷ Phú"
            style={{ width: 60, height: 60, objectFit: 'contain', margin: '0 auto' }}
          />
          <h2 style={{ fontSize: 22, fontWeight: 800, color: '#203B32' }}>
            {winner ? `${winner.name} là Tỷ Phú Phố Hội!` : 'Ván Cờ Tỷ Phú đã kết thúc!'}
          </h2>
          <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
            {playerOrder.map((pid) => {
              const p = playersById.get(pid);
              const st = tpPlayers[pid];
              const propCount = Object.values(assets).filter((a) => a.ownerId === pid).length;
              return (
                <div
                  key={pid}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    borderRadius: 14,
                    background: pid === pub.winnerId ? '#FFF7E0' : '#FAF7F0',
                    border: pid === pub.winnerId ? '1.5px solid #F2CB69' : '1px solid #DEDCD3',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {p && <PlayerAvatar avatarId={p.avatar} size={32} />}
                    <span style={{ fontWeight: 700 }}>{p?.name ?? 'Người chơi'}</span>
                  </div>
                  <span style={{ fontWeight: 700, color: st?.bankrupt ? '#B9462E' : '#285847' }}>
                    {st?.bankrupt ? 'Phá sản' : `${st?.cash ?? 0} ₫H · ${propCount} đất`}
                  </span>
                </div>
              );
            })}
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
          currentGameId="co-ty-phu"
          onBackToLobby={() => onHostControl('return_lobby')}
        />
      </div>
    );
  }

  const myAssets = Object.values(assets).filter((a) => a.ownerId === me.playerId);
  const myObligations = ((pub.pendingObligations ?? []) as Array<{
    obligationId: string;
    debtorId: string;
    creditorId: string;
    amount: number;
    reason: string;
  }>).filter((o) => o.debtorId === me.playerId);
  const incomingTrades = ((pub.trades ?? []) as Array<{
    tradeId: string;
    version: number;
    fromId: string;
    toId: string;
    offerCash: number;
    requestCash: number;
    offerSpaces: number[];
    requestSpaces: number[];
  }>).filter((t) => t.toId === me.playerId);

  const otherActivePlayers = playerOrder.filter(
    (pid) => pid !== me.playerId && tpPlayers[pid] && !tpPlayers[pid].bankrupt
  );

  return (
    <div className="screen-enter hoi-board-layout">
      {/* Cột trái (hoặc trên): Bàn Cờ Tỷ Phú 40 ô có zoom & kéo */}
      <div className="hoi-board-stage">
        <TyPhuBoard
          players={tpPlayers}
          playerOrder={playerOrder}
          playerNames={playerNames}
          assets={assets}
          activePlayerId={pub.activePlayerId}
          myPlayerId={me.playerId}
          selectedSpace={selectedSpace}
          onSelectSpace={(idx) => setSelectedSpace(idx)}
          lastDice={Array.isArray(pub.lastDice) ? (pub.lastDice as [number, number]) : null}
          turnId={pub.turnId ?? null}
        />
      </div>

      {/* Cột phải (hoặc dưới): Điều khiển lượt, Đấu giá, Tài sản, Giao dịch */}
      <div className="hoi-board-sidebar">
        {/* Thanh trạng thái lượt */}
        <div
          className="hoi-game-panel"
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            padding: '8px 12px',
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: '#285847' }}>
              🏙️ Phố Hội · Lượt {activePlayer?.name ?? '—'}
              {priv.isMyTurn ? ' (Bạn)' : ''}
            </div>
            <div style={{ fontSize: 11.5, color: '#68736C' }}>
              Kho: 🏠 {pub.bankHouses} · 🏨 {pub.bankHotels} · {pub.autoCollectRent ? 'Tự thu thuê' : 'Classic đòi thuê'}
            </div>
          </div>
          <GameGuideButton gameId="co-ty-phu" />
        </div>

        {errorMessage && (
          <div className="alert-banner alert-error" role="alert">
            {errorMessage}
          </div>
        )}

        {/* Dải tiền mặt các người chơi phong cách thẻ nổi khối thân thiện */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {playerOrder.map((pid) => {
            const p = playersById.get(pid);
            const st = tpPlayers[pid];
            const active = pid === pub.activePlayerId;
            return (
              <div
                key={pid}
                className={`hoi-player-pod ${active && !st?.bankrupt ? 'is-active' : ''}`}
                style={{
                  flex: '1 1 112px',
                  opacity: st?.bankrupt ? 0.55 : 1,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 800, color: '#203B32' }}>
                    {p?.name ?? '—'} {st?.jailState === 'IN_JAIL' ? '🔒' : ''}
                  </div>
                  <div style={{ fontSize: 13, fontWeight: 800, color: '#285847' }}>
                    {st?.bankrupt ? 'Phá sản' : `${st?.cash ?? 0} ₫H`}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Nhật ký + xúc xắc */}
        <div
          style={{
            background: '#FFFFFF',
            border: '1px solid #DEDCD3',
            borderRadius: 14,
            padding: '10px 12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <div style={{ fontSize: 13, color: '#203B32', lineHeight: 1.4 }}>{pub.lastActionNote}</div>
          {Array.isArray(pub.lastDice) && (
            <div style={{ flexShrink: 0 }}>
              <Dice3D
                values={pub.lastDice as number[]}
                rollKey={`${pub.turnId}-${pub.lastDice.join('-')}`}
                size={32}
                compact
              />
            </div>
          )}
        </div>

        {/* Đòi tiền thuê (chế độ Classic) */}
        {pub.pendingRentClaim && pub.pendingRentClaim.ownerId === me.playerId && (
          <button
            type="button"
            className="btn btn-coral btn-block"
            style={{ minHeight: 48 }}
            disabled={busy}
            onClick={() => send('claim_rent')}
          >
            💰 Đòi tiền thuê {pub.pendingRentClaim.amount} ₫H ngay!
          </button>
        )}

        {/* Thẻ vị trí hiện tại / ô đang chạm xem — luôn rõ chữ không cần nheo mắt đọc ô nhỏ */}
        {(() => {
          const focusSpace =
            selectedSpace !== null
              ? selectedSpace
              : pub.activePlayerId && tpPlayers[pub.activePlayerId]
              ? tpPlayers[pub.activePlayerId].position
              : 0;
          const isExplicit = selectedSpace !== null;
          const focusAsset = assets[focusSpace];
          return (
            <div
              style={{
                background: isExplicit ? '#FFF8E6' : '#FAF7F0',
                border: isExplicit ? '1.5px solid #C95435' : '1.5px solid #2E7059',
                borderRadius: 14,
                padding: '9px 12px',
                fontSize: 13.5,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: isExplicit ? '#C95435' : '#2E7059', textTransform: 'uppercase' }}>
                  {isExplicit ? `Thẻ đất đang xem · Ô #${focusSpace}` : `Vị trí lượt hiện tại · Ô #${focusSpace}`}
                </div>
                <div style={{ fontWeight: 800, color: '#203B32', fontSize: 14 }}>
                  {SPACE_NAMES[focusSpace]}
                </div>
                {focusAsset && (
                  <div style={{ fontSize: 12, color: '#285847', fontWeight: 600 }}>
                    Chủ: {playerNames[focusAsset.ownerId] ?? '—'} ·{' '}
                    {focusAsset.mortgaged
                      ? 'Đang thế chấp'
                      : focusAsset.level === 5
                      ? 'Khách sạn'
                      : `${focusAsset.level} nhà`}
                  </div>
                )}
              </div>
              {isExplicit && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, flexShrink: 0 }}
                  onClick={() => setSelectedSpace(null)}
                >
                  Đóng
                </button>
              )}
            </div>
          );
        })()}

        {/* Khung ĐẤU GIÁ chung cho cả phòng */}
        {phase === 'AUCTION' && pub.auction && (
          <div
            style={{
              background: '#FFF7E0',
              border: '2px solid #B9462E',
              borderRadius: 16,
              padding: 14,
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: 15, color: '#B9462E' }}>
                🔨 ĐẤU GIÁ: {SPACE_NAMES[pub.auction.spaceIndex]}
              </strong>
              <span
                style={{
                  background: '#B9462E',
                  color: '#FAF7F0',
                  fontWeight: 800,
                  padding: '2px 9px',
                  borderRadius: 999,
                  fontSize: 13,
                }}
              >
                {auctionSec ?? 0}s
              </span>
            </div>
            <div style={{ fontSize: 14, color: '#203B32' }}>
              Giá cao nhất: <strong>{pub.auction.highestBid} ₫H</strong>{' '}
              {pub.auction.highestBidderId
                ? `(${playerNames[pub.auction.highestBidderId] ?? '—'})`
                : '(chưa ai trả giá)'}
            </div>
            {priv.seated &&
              !priv.bankrupt &&
              !(pub.auction.passedPlayerIds as string[]).includes(me.playerId) && (
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {[10, 50, 100].map((inc) => {
                      const nextAmt = pub.auction.highestBid + inc;
                      return (
                        <button
                          key={inc}
                          type="button"
                          className="btn btn-pine btn-sm"
                          style={{ minHeight: 42 }}
                          disabled={busy || nextAmt > (myState?.cash ?? 0)}
                          onClick={() =>
                            send('place_bid', {
                              auctionId: pub.auction.auctionId,
                              amount: nextAmt,
                            })
                          }
                        >
                          +{inc} ({nextAmt})
                        </button>
                      );
                    })}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      type="number"
                      className="hoi-input"
                      placeholder="Nhập giá ₫H…"
                      value={customBid}
                      onChange={(e) => setCustomBid(e.target.value)}
                      style={{ flex: 1, minHeight: 42 }}
                    />
                    <button
                      type="button"
                      className="btn btn-coral btn-sm"
                      style={{ minHeight: 42 }}
                      disabled={busy || !customBid}
                      onClick={() => {
                        send('place_bid', {
                          auctionId: pub.auction.auctionId,
                          amount: Number(customBid),
                        });
                        setCustomBid('');
                      }}
                    >
                      Ra giá
                    </button>
                  </div>
                  {pub.auction.highestBidderId !== me.playerId && (
                    <button
                      type="button"
                      className="btn btn-paper btn-sm"
                      style={{ minHeight: 40 }}
                      disabled={busy}
                      onClick={() =>
                        send('pass_auction', { auctionId: pub.auction.auctionId })
                      }
                    >
                      Không đấu giá này
                    </button>
                  )}
                </div>
              )}
          </div>
        )}

        {/* Khung XỬ LÝ NỢ */}
        {phase === 'DEBT_RESOLUTION' && myObligations.length > 0 && (
          <div
            style={{
              background: '#FFF3EE',
              border: '2px solid #B9462E',
              borderRadius: 16,
              padding: 14,
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ fontWeight: 800, color: '#B9462E', fontSize: 15 }}>
              ⚠️ Khoản phải trả: {myObligations[0].amount} ₫H ({myObligations[0].reason})
            </div>
            <div style={{ fontSize: 13.5, color: '#203B32' }}>
              Tiền mặt hiện có: <strong>{myState?.cash ?? 0} ₫H</strong>. Hãy mở mục{' '}
              <strong>Tài sản</strong> hoặc <strong>Giao dịch</strong> để xoay tiền nếu chưa đủ.
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
              <button
                type="button"
                className="btn btn-pine"
                style={{ minHeight: 48 }}
                disabled={busy || (myState?.cash ?? 0) < myObligations[0].amount}
                onClick={() =>
                  send('pay_obligation', { obligationId: myObligations[0].obligationId })
                }
              >
                Thanh toán {myObligations[0].amount} ₫H
              </button>
              <button
                type="button"
                className="btn btn-paper"
                style={{ minHeight: 48, color: '#B9462E' }}
                disabled={busy}
                onClick={() => send('declare_bankruptcy')}
              >
                Phá sản
              </button>
            </div>
          </div>
        )}

        {/* Hành động chính theo lượt */}
        {priv.isMyTurn && phase !== 'AUCTION' && phase !== 'DEBT_RESOLUTION' && (
          <div style={{ display: 'grid', gap: 8 }}>
            {phase === 'JAIL_CHOICE' && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 13.5, fontWeight: 700, color: '#B9462E' }}>
                  🔒 Bạn đang trong Nhà giam (Lần thử {(myState?.jailTurns ?? 0) + 1}/3)
                </div>
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  style={{ minHeight: 50 }}
                  disabled={busy}
                  onClick={() => send('roll_dice')}
                >
                  🎲 Thử tung đôi để ra tù
                </button>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-pine"
                    style={{ minHeight: 46 }}
                    disabled={busy || (myState?.cash ?? 0) < 50}
                    onClick={() => send('jail_pay')}
                  >
                    Trả 50 ₫H
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper"
                    style={{ minHeight: 46 }}
                    disabled={busy || (priv.myJailCardsCount ?? 0) <= 0}
                    onClick={() => send('jail_use_card')}
                  >
                    Dùng Thẻ ra tù ({priv.myJailCardsCount ?? 0})
                  </button>
                </div>
              </div>
            )}

            {phase === 'AWAIT_ROLL' && (
              <button
                type="button"
                className="btn btn-coral btn-block"
                style={{ minHeight: 54, fontSize: 17, fontWeight: 800 }}
                disabled={busy}
                onClick={() => send('roll_dice')}
              >
                🎲 {pub.canRollAgain ? 'Tung tiếp (đôi)!' : 'Tung xúc xắc'}
              </button>
            )}

            {phase === 'PURCHASE_DECISION' && pub.pendingPurchaseSpace !== null && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
                  Đất chưa có chủ: {SPACE_NAMES[pub.pendingPurchaseSpace]}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-coral"
                    style={{ minHeight: 52 }}
                    disabled={busy}
                    onClick={() => send('buy_property')}
                  >
                    🏡 Mua ngay
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper"
                    style={{ minHeight: 52 }}
                    disabled={busy}
                    onClick={() => send('decline_purchase')}
                  >
                    🔨 Đưa ra đấu giá
                  </button>
                </div>
              </div>
            )}

            {phase === 'TURN_FINISH' && (
              <button
                type="button"
                className="btn btn-pine btn-block"
                style={{ minHeight: 52, fontSize: 16, fontWeight: 800 }}
                disabled={busy}
                onClick={() => send('end_turn')}
              >
                ✓ Xong lượt
              </button>
            )}
          </div>
        )}

        {/* Thanh mở nhanh Quản lý Tài sản & Giao dịch */}
        {priv.seated && !priv.bankrupt && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className={drawer === 'assets' ? 'btn btn-pine btn-sm' : 'btn btn-paper btn-sm'}
              style={{ minHeight: 44 }}
              onClick={() => setDrawer((d) => (d === 'assets' ? 'none' : 'assets'))}
            >
              🏘️ Tài sản ({myAssets.length})
            </button>
            <button
              type="button"
              className={drawer === 'trade' ? 'btn btn-pine btn-sm' : 'btn btn-paper btn-sm'}
              style={{ minHeight: 44 }}
              onClick={() => setDrawer((d) => (d === 'trade' ? 'none' : 'trade'))}
            >
              🤝 Giao dịch {incomingTrades.length > 0 ? `(${incomingTrades.length})` : ''}
            </button>
          </div>
        )}

        {/* Bảng Quản lý Tài sản (Xây / Bán / Thế chấp / Chuộc) */}
        {drawer === 'assets' && (
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #DEDCD3',
              borderRadius: 16,
              padding: 12,
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ fontSize: 13.5, fontWeight: 700, color: '#285847' }}>
              TÀI SẢN CỦA BẠN ({myState?.cash ?? 0} ₫H)
            </div>
            {myAssets.length === 0 ? (
              <div style={{ fontSize: 13, color: '#68736C' }}>Bạn chưa sở hữu bất động sản nào.</div>
            ) : (
              myAssets.map((a) => (
                <div
                  key={a.spaceIndex}
                  style={{
                    background: '#FAF7F0',
                    borderRadius: 12,
                    padding: '8px 10px',
                    display: 'grid',
                    gap: 6,
                  }}
                >
                  <div style={{ fontSize: 13, fontWeight: 700 }}>
                    {SPACE_NAMES[a.spaceIndex]}{' '}
                    <span style={{ color: '#68736C', fontWeight: 600 }}>
                      {a.mortgaged ? '(Thế chấp)' : a.level === 5 ? '(🏨)' : a.level > 0 ? `(🏠×${a.level})` : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <button
                      type="button"
                      className="btn btn-pine btn-sm"
                      style={{ minHeight: 32, fontSize: 12 }}
                      disabled={busy || a.mortgaged}
                      onClick={() => send('build_house', { spaceIndex: a.spaceIndex })}
                    >
                      + Xây
                    </button>
                    <button
                      type="button"
                      className="btn btn-paper btn-sm"
                      style={{ minHeight: 32, fontSize: 12 }}
                      disabled={busy || a.level <= 0}
                      onClick={() => send('sell_house', { spaceIndex: a.spaceIndex })}
                    >
                      − Bán nhà
                    </button>
                    {!a.mortgaged ? (
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        style={{ minHeight: 32, fontSize: 12 }}
                        disabled={busy || a.level > 0}
                        onClick={() => send('mortgage_property', { spaceIndex: a.spaceIndex })}
                      >
                        Thế chấp
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-coral btn-sm"
                        style={{ minHeight: 32, fontSize: 12 }}
                        disabled={busy}
                        onClick={() => send('unmortgage_property', { spaceIndex: a.spaceIndex })}
                      >
                        Chuộc (+10%)
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Bảng Giao dịch hai bên */}
        {drawer === 'trade' && (
          <div
            style={{
              background: '#FFFFFF',
              border: '1px solid #DEDCD3',
              borderRadius: 16,
              padding: 12,
              display: 'grid',
              gap: 10,
            }}
          >
            {incomingTrades.map((t) => (
              <div
                key={t.tradeId}
                style={{
                  background: '#FFF7E0',
                  border: '1.5px solid #F2CB69',
                  borderRadius: 12,
                  padding: 10,
                  display: 'grid',
                  gap: 6,
                  fontSize: 13,
                }}
              >
                <strong>Đề nghị từ {playerNames[t.fromId]}:</strong>
                <div>
                  Bạn nhận: {t.offerCash} ₫H
                  {t.offerSpaces.length > 0 && ` + ${t.offerSpaces.map((i) => SPACE_NAMES[i]).join(', ')}`}
                </div>
                <div>
                  Bạn đưa: {t.requestCash} ₫H
                  {t.requestSpaces.length > 0 && ` + ${t.requestSpaces.map((i) => SPACE_NAMES[i]).join(', ')}`}
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className="btn btn-pine btn-sm"
                    disabled={busy}
                    onClick={() =>
                      send('accept_trade', { tradeId: t.tradeId, version: t.version })
                    }
                  >
                    ✓ Chấp nhận
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper btn-sm"
                    disabled={busy}
                    onClick={() => send('reject_trade', { tradeId: t.tradeId })}
                  >
                    ✕ Từ chối
                  </button>
                </div>
              </div>
            ))}

            <div style={{ fontSize: 13, fontWeight: 700, color: '#285847' }}>GỬI ĐỀ NGHỊ MỚI</div>
            <select
              className="hoi-input"
              value={tradeToId}
              onChange={(e) => {
                setTradeToId(e.target.value);
                setRequestSpaces([]);
              }}
              style={{ minHeight: 40 }}
            >
              <option value="">Chọn người muốn giao dịch…</option>
              {otherActivePlayers.map((pid) => (
                <option key={pid} value={pid}>
                  {playerNames[pid]} ({tpPlayers[pid]?.cash ?? 0} ₫H)
                </option>
              ))}
            </select>

            {tradeToId && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <label style={{ fontSize: 12 }}>
                    Bạn đưa (₫H)
                    <input
                      type="number"
                      className="hoi-input"
                      value={offerCash}
                      onChange={(e) => setOfferCash(e.target.value)}
                      min={0}
                    />
                  </label>
                  <label style={{ fontSize: 12 }}>
                    Bạn nhận (₫H)
                    <input
                      type="number"
                      className="hoi-input"
                      value={requestCash}
                      onChange={(e) => setRequestCash(e.target.value)}
                      min={0}
                    />
                  </label>
                </div>
                {myAssets.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {myAssets.map((a) => {
                      const picked = offerSpaces.includes(a.spaceIndex);
                      return (
                        <button
                          key={a.spaceIndex}
                          type="button"
                          onClick={() =>
                            setOfferSpaces((prev) =>
                              picked ? prev.filter((x) => x !== a.spaceIndex) : [...prev, a.spaceIndex]
                            )
                          }
                          style={{
                            fontSize: 11.5,
                            padding: '4px 8px',
                            borderRadius: 999,
                            border: picked ? '1.5px solid #B9462E' : '1px solid #DEDCD3',
                            background: picked ? '#FFF3EE' : '#FAF7F0',
                            cursor: 'pointer',
                          }}
                        >
                          Đưa: {SPACE_NAMES[a.spaceIndex]}
                        </button>
                      );
                    })}
                  </div>
                )}
                {Object.values(assets).filter((a) => a.ownerId === tradeToId).length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {Object.values(assets)
                      .filter((a) => a.ownerId === tradeToId)
                      .map((a) => {
                        const picked = requestSpaces.includes(a.spaceIndex);
                        return (
                          <button
                            key={a.spaceIndex}
                            type="button"
                            onClick={() =>
                              setRequestSpaces((prev) =>
                                picked ? prev.filter((x) => x !== a.spaceIndex) : [...prev, a.spaceIndex]
                              )
                            }
                            style={{
                              fontSize: 11.5,
                              padding: '4px 8px',
                              borderRadius: 999,
                              border: picked ? '1.5px solid #285847' : '1px solid #DEDCD3',
                              background: picked ? '#EAF2EC' : '#FAF7F0',
                              cursor: 'pointer',
                            }}
                          >
                            Nhận: {SPACE_NAMES[a.spaceIndex]}
                          </button>
                        );
                      })}
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn-coral btn-sm"
                  style={{ minHeight: 44 }}
                  disabled={busy}
                  onClick={() => {
                    send('propose_trade', {
                      toId: tradeToId,
                      offerCash: Number(offerCash) || 0,
                      requestCash: Number(requestCash) || 0,
                      offerSpaces,
                      requestSpaces,
                    });
                    setOfferCash('0');
                    setRequestCash('0');
                    setOfferSpaces([]);
                    setRequestSpaces([]);
                  }}
                >
                  Gửi đề nghị giao dịch
                </button>
              </>
            )}
          </div>
        )}
        {/* Điều khiển chủ phòng thống nhất với Cờ Cá Ngựa (có xác nhận trước khi thoát) */}
        {me.isHost && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              padding: '6px 10px',
              borderRadius: 12,
              background: 'rgba(253, 248, 238, 0.92)',
              border: '1px solid #DEDCD3',
              fontSize: 12.5,
              fontWeight: 600,
              color: '#203B32',
            }}
          >
            <span>Chủ bàn</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                className="hoi-3d-chip-btn"
                style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                disabled={busy}
                onClick={() => onHostControl(pub.paused ? 'resume' : 'pause')}
              >
                {pub.paused ? 'Tiếp tục' : 'Tạm dừng'}
              </button>
              <button
                type="button"
                className="hoi-3d-chip-btn"
                style={{ minHeight: 38, padding: '0 12px', fontSize: 12 }}
                disabled={busy}
                onClick={() => setConfirmEndOpen(true)}
              >
                Về sảnh
              </button>
            </div>
          </div>
        )}
      </div>

      <GameDialog
        open={confirmEndOpen}
        title="Kết thúc ván cho cả bàn?"
        onClose={() => setConfirmEndOpen(false)}
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <p style={{ fontSize: 14, color: '#203B32', lineHeight: 1.5 }}>
            Ván Cờ Tỷ Phú đang chơi sẽ dừng lại và đưa cả nhóm về sảnh chọn trò. Bạn chắc chắn muốn thoát?
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 46 }}
              onClick={() => setConfirmEndOpen(false)}
            >
              Giữ ván đang chơi
            </button>
            <button
              type="button"
              className="btn btn-coral"
              style={{ minHeight: 46 }}
              disabled={busy}
              onClick={() => {
                setConfirmEndOpen(false);
                onHostControl('end_game');
              }}
            >
              Kết thúc &amp; về sảnh
            </button>
          </div>
        </div>
      </GameDialog>
    </div>
  );
};
