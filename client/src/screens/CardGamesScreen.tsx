import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { CardHandFan } from '../components/CardHandFan';
import { PostGameActions } from '../components/PostGameActions';
import { PlayingCardView, type PlayingCardData } from '../components/PlayingCard';
import { IconCheck, IconClose, IconCrown, IconPause, IconSkip } from '../components/icons/HoiIcons';
import type { GameId } from '../data/games';
import {
  canBeatClient,
  evaluateClientCombo,
  smartAutoSelectOnTap,
  sortTienLenHandByMode,
  suggestBestPlay,
  type TienLenSortMode,
} from '../lib/tienLenAssist';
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
  const [sortMode, setSortMode] = useState<TienLenSortMode>('asc');
  const [autoSelectCombo, setAutoSelectCombo] = useState<boolean>(true);
  const [assistHint, setAssistHint] = useState<string | null>(null);

  const pub = snapshot.game?.public as Record<string, any> | undefined;
  const priv = snapshot.game?.private as Record<string, any> | undefined;

  // Bỏ chọn bài khi sang ván mới hoặc đổi lượt
  useEffect(() => {
    setSelectedCardIds([]);
    setAssistHint(null);
  }, [pub?.roundNumber, pub?.phase, pub?.activePlayerId]);

  const myHandRaw = (priv?.myHand ?? []) as PlayingCardData[];
  const sortedTienLenHand = useMemo(
    () => (pub?.gameId === 'tien-len' ? sortTienLenHandByMode(myHandRaw, sortMode) : myHandRaw),
    [pub?.gameId, myHandRaw, sortMode]
  );

  if (!snapshot.game || !pub || !priv) return null;

  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as 'tien-len' | 'xi-dach';
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));

  const toggleCard = (card: PlayingCardData) => {
    setAssistHint(null);
    setSelectedCardIds((prev) => {
      if (prev.includes(card.id)) {
        return prev.filter((x) => x !== card.id);
      }
      // Khi chưa chọn lá nào và đang bật Chọn tự động: tự gom Đôi / Sảnh / Sám / Chặt khớp với bàn hoặc chế độ sắp bài
      if (gameId === 'tien-len' && autoSelectCombo && prev.length === 0) {
        const lastCombo = pub.lastPlay?.combo ?? null;
        return smartAutoSelectOnTap(sortedTienLenHand, card, lastCombo, sortMode);
      }
      return [...prev, card.id];
    });
  };

  const handleSuggestPlay = () => {
    const lastCombo = pub.lastPlay?.combo ?? null;
    const suggested = suggestBestPlay(sortedTienLenHand, lastCombo);
    if (suggested.length === 0) {
      setSelectedCardIds([]);
      setAssistHint('Không có bộ nào chặn được bài trên bàn — bạn nên Bỏ lượt.');
    } else {
      setSelectedCardIds(suggested);
      setAssistHint(null);
    }
  };

  const rankLabels = ['Về Nhất', 'Về Nhì', 'Về Ba', 'Bét'];

  // Tạo hàng người ngồi quanh chiếu bài (hiển thị số lá / bỏ lượt / đang rút)
  const cardPlayerBadges: TablePlayerBadge[] =
    gameId === 'tien-len'
      ? (pub.seatedIds as string[])
          .map((pid) => {
            const p = playerMap.get(pid);
            if (!p) return null;
            const count = (pub.cardCounts?.[pid] as number) ?? 0;
            const isTurn = pub.phase === 'PLAYING' && pub.activePlayerId === pid;
            const passed = (pub.passedIds as string[])?.includes(pid);
            const finishIdx = (pub.finishOrder as string[])?.indexOf(pid);
            return {
              player: p,
              isTurn,
              isDone: finishIdx >= 0,
              dimmed: passed,
              subLabel:
                finishIdx >= 0
                  ? rankLabels[finishIdx] ?? 'Đã về'
                  : passed
                    ? 'Bỏ lượt'
                    : `${count} lá`,
            } as TablePlayerBadge;
          })
          .filter((x): x is TablePlayerBadge => Boolean(x))
      : [pub.dealerId, ...(pub.playerIds as string[])]
          .map((pid) => {
            const p = playerMap.get(pid);
            if (!p) return null;
            const isDealerSeat = pid === pub.dealerId;
            const status = pub.playerStatuses?.[pid] as string;
            const isTurn = pub.activePlayerId === pid;
            return {
              player: p,
              isTurn,
              isDone: status === 'stood' || status === 'settled',
              subLabel: isDealerSeat
                ? `Nhà Cái • ${pub.cardCounts?.[pid] ?? 2} lá`
                : `${pub.cardCounts?.[pid] ?? 2} lá`,
            } as TablePlayerBadge;
          })
          .filter((x): x is TablePlayerBadge => Boolean(x));

  return (
    <>
      <BoardTableShell
        theme="cards"
        gameId={gameId as GameId}
        title={gameId === 'tien-len' ? 'Tiến Lên Miền Nam' : 'Xì Dách'}
        roundLabel={`Ván ${pub.roundNumber ?? 1}`}
        isHost={isHost}
        paused={pub.paused}
        waitingNextRound={Boolean(priv.waitingNextRound)}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={cardPlayerBadges}
        errorMessage={errorMessage}
      >
        {/* ================= 11. TIẾN LÊN MIỀN NAM ================= */}
        {gameId === 'tien-len' && (
          <>
            {/* Khu vực trung tâm chiếu bài — nằm trực tiếp trên mặt bàn nỉ xanh vẽ tay */}
            <section
              aria-label="Mặt bàn đánh bài"
              style={{
                padding: '18px 14px',
                minHeight: 168,
                borderRadius: 16,
                backgroundColor: 'rgba(18, 36, 31, 0.44)',
                border: '1.5px solid rgba(214, 173, 84, 0.45)',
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
                  <div
                    key={`${pub.lastPlay.playerId}-${(pub.lastPlay.combo.cards as PlayingCardData[]).map((c) => c.id).join('_')}`}
                    className="hoi-card-3d-stage"
                    style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}
                  >
                    {(pub.lastPlay.combo.cards as PlayingCardData[]).map((c) => (
                      <PlayingCardView key={c.id} card={c} compact playAnim="land" />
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
            </section>

            {/* Bài trên tay của riêng bạn — đặt trên khay gỗ ấm ngay mép dưới bàn chơi */}
            {priv.isSeated && pub.phase === 'PLAYING' && (
              <div
                style={{
                  display: 'grid',
                  gap: 12,
                  padding: '14px 12px',
                  borderRadius: 16,
                  backgroundColor: 'rgba(250, 245, 236, 0.94)',
                  color: 'var(--ink-primary)',
                  border: '1.5px solid #29251F',
                  boxShadow: '0 6px 18px rgba(15, 24, 21, 0.25)',
                }}
              >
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

                {/* Thanh công cụ sắp bài (Tăng dần / Theo đôi / Theo sảnh) & chọn tự động */}
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                  <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                    {(
                      [
                        { id: 'asc', label: 'Tăng dần' },
                        { id: 'pairs', label: 'Theo đôi' },
                        { id: 'straight', label: 'Theo sảnh' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSortMode(m.id)}
                        className={`hoi-3d-chip-btn ${sortMode === m.id ? 'active' : ''}`}
                        style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setAutoSelectCombo((v) => !v)}
                      className={`hoi-3d-chip-btn ${autoSelectCombo ? 'active' : ''}`}
                      style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                      title="Chạm 1 lá sẽ tự chọn luôn Đôi/Sảnh phù hợp"
                    >
                      ⚡ Tự chọn bộ
                    </button>
                    {priv.isMyTurn && (
                      <button
                        type="button"
                        onClick={handleSuggestPlay}
                        className="hoi-3d-chip-btn"
                        style={{ minHeight: 34, padding: '0 10px', fontSize: 12 }}
                      >
                        💡 Gợi ý
                      </button>
                    )}
                  </div>
                </div>

                {assistHint && (
                  <div style={{ fontSize: 12.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                    {assistHint}
                  </div>
                )}

                {/* Giải thích nhanh bộ bài đang chọn (lẻ / đôi / sám / sảnh / tứ quý / chặn được hay chưa) */}
                {selectedCardIds.length > 0 && (() => {
                  const chosen = sortedTienLenHand.filter((c) => selectedCardIds.includes(c.id));
                  const ev = evaluateClientCombo(chosen);
                  const lastCombo = pub.lastPlay?.combo ?? null;
                  const typeNames: Record<string, string> = {
                    single: 'Lá lẻ',
                    pair: 'Đôi',
                    triple: 'Sám cô',
                    quad: 'Tứ quý (chặt Heo/Đôi Heo)',
                    straight: `Sảnh ${ev?.length ?? chosen.length} lá`,
                    double_seq: `${ev?.length ?? 3} đôi thông`,
                  };
                  const canBeat = ev ? (lastCombo ? canBeatClient(lastCombo, ev) : true) : false;
                  return (
                    <div
                      style={{
                        padding: '6px 10px',
                        borderRadius: 10,
                        fontSize: 12.5,
                        fontWeight: 700,
                        background: canBeat ? '#EAF2EC' : '#FDF0F1',
                        color: canBeat ? '#285847' : '#AF3442',
                        border: canBeat ? '1px solid #285847' : '1px solid #E5B4BA',
                      }}
                    >
                      {ev
                        ? canBeat
                          ? `✓ ${typeNames[ev.type] ?? ev.type} · ${lastCombo ? 'Chặn được bài trên bàn!' : 'Hợp lệ, sẵn sàng đánh!'}`
                          : `⚠ ${typeNames[ev.type] ?? ev.type} chưa đủ lớn để chặn bài trên bàn.`
                        : '⚠ Các lá đang chọn chưa tạo thành bộ hợp lệ (lẻ, đôi, sám, sảnh, đôi thông hoặc tứ quý).'}
                    </div>
                  );
                })()}

                {/* Quạt xòe bài thông minh 1–2 tầng: thẻ bài lớn rõ, nhìn trọn cả 13 lá */}
                <CardHandFan
                  items={sortedTienLenHand}
                  getKey={(card) => card.id}
                  isSelected={(card) => selectedCardIds.includes(card.id)}
                  cardWidth={76}
                  cardHeight={112}
                  minStep={32}
                  renderCard={(card) => (
                    <PlayingCardView
                      card={card}
                      selected={selectedCardIds.includes(card.id)}
                      onClick={() => toggleCard(card)}
                    />
                  )}
                />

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

            {pub.phase === 'GAME_OVER' && (
              <div style={{ display: 'grid', gap: 10 }}>
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('new_round')}>
                    Chia ván Tiến Lên mới
                  </button>
                )}
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="tien-len"
                  awards={
                    pub.finishOrder?.[0] && playerMap.get(pub.finishOrder[0])
                      ? [{ label: 'Về Nhất ván Tiến Lên', playerName: playerMap.get(pub.finishOrder[0])!.name }]
                      : []
                  }
                  onBackToLobby={() => onHostControl('end_game')}
                />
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
              {/* Khu vực Nhà Cái trực tiếp trên mặt bàn nỉ xanh thống nhất */}
              <section
                aria-label="Bài Nhà Cái"
                style={{
                  padding: '14px 16px',
                  borderRadius: 16,
                  backgroundColor: 'rgba(18, 36, 31, 0.5)',
                  border: '1.5px solid rgba(214, 173, 84, 0.45)',
                  color: '#FAF5EC',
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
                      <div style={{ display: 'grid', gap: 6 }}>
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
                        {myEval?.category === 'normal' && myEval.score < 16 && (
                          <div style={{ fontSize: 12, color: 'var(--terracotta-dark)', textAlign: 'center', fontWeight: 600 }}>
                            Chưa đủ 16 điểm (hiện {myEval.score} điểm) — rút thêm lá để mở khóa nút Dằn bài.
                          </div>
                        )}
                      </div>
                    )}

                    {priv.isMyTurn && pub.phase === 'DEALER_TURN' && (
                      <div style={{ display: 'grid', gap: 6 }}>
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
                        {myEval?.category === 'normal' && myEval.score < 15 && (
                          <div style={{ fontSize: 12, color: 'var(--terracotta-dark)', textAlign: 'center', fontWeight: 600 }}>
                            Nhà Cái chưa đủ 15 điểm (hiện {myEval.score} điểm) — cần rút thêm lá trước khi xét bài.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {pub.phase === 'SETTLEMENT' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('new_round')}>
                      Chia ván Xì Dách mới
                    </button>
                  )}
                  <PostGameActions
                    snapshot={snapshot}
                    currentGameId="xi-dach"
                    awards={dealer ? [{ label: 'Nhà Cái ván Xì Dách', playerName: dealer.name }] : []}
                    onBackToLobby={() => onHostControl('end_game')}
                  />
                </div>
              )}
            </>
          );
        })()}

      </BoardTableShell>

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
    </>
  );
};
