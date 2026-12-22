import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface LuNgonTuScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

interface LuTwist {
  id: string;
  kind: string;
  title: string;
  desc: string;
  needsTarget?: boolean;
}

export const LuNgonTuScreen: React.FC<LuNgonTuScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [guessText, setGuessText] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);

  useEffect(() => {
    clockOffsetRef.current = snapshot.serverTime - Date.now();
  }, [snapshot.version, snapshot.serverTime]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 120);
    return () => window.clearInterval(t);
  }, []);

  const pub = (snapshot.game?.public ?? {}) as {
    phase: 'READY' | 'PLAYING' | 'REVEAL' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    roundNumber: number;
    totalRounds: number;
    baseTurnSeconds: number;
    playerOrder: string[];
    activePlayerId: string;
    solverId: string;
    partnerId: string | null;
    currentTwist: LuTwist | null;
    cardTopic: string;
    gibberish: string | null;
    hint: string | null;
    revealedAnswer: string | null;
    lastOutcome: {
      solved: boolean;
      winnerIds: string[];
      pointsAwarded: number;
      stolenFromId: string | null;
      reasonText: string;
    } | null;
    scores: Record<string, number>;
    scoreboard: Array<{ playerId: string; score: number }>;
    lastActionNote: string;
  };

  const priv = (snapshot.game?.private ?? {}) as {
    isMyTurn: boolean;
    isSolver: boolean;
    canJudge: boolean;
    canFlip: boolean;
    canNext: boolean;
    judgeAnswer: string | null;
  };

  // Clear typed guess whenever round or phase changes
  useEffect(() => {
    setGuessText('');
  }, [pub.roundNumber, pub.phase]);

  const isHost = snapshot.me.isHost;
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );
  const playerName = (pid?: string | null) => (pid ? playerMap.get(pid)?.name ?? 'Bạn' : 'Bạn');

  const isFreeForAll = pub.currentTwist?.kind === 'free_for_all';
  const totalSec = useMemo(() => {
    const base = pub.baseTurnSeconds || 10;
    if (pub.currentTwist?.kind === 'five_seconds') return 5;
    if (pub.currentTwist?.kind === 'extra_five_seconds') return base + 5;
    return base;
  }, [pub.baseTurnSeconds, pub.currentTwist?.kind]);

  const remainMs = useMemo(() => {
    if (pub.phase !== 'PLAYING' || !pub.endsAt || pub.paused) return null;
    const serverNow = nowMs + clockOffsetRef.current;
    return Math.max(0, pub.endsAt - serverNow);
  }, [pub.phase, pub.endsAt, pub.paused, nowMs]);

  const remainSec = remainMs !== null ? Math.ceil(remainMs / 1000) : null;
  const progressPct = remainMs !== null ? Math.min(100, (remainMs / (totalSec * 1000)) * 100) : 100;
  const urgent = remainSec !== null && remainSec <= 3;

  const badges: TablePlayerBadge[] = (pub.playerOrder ?? [])
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => ({
      player: pl,
      isActive:
        pub.phase !== 'GAME_OVER' &&
        (pub.solverId === pl.id || pub.partnerId === pl.id || isFreeForAll),
      subLabel: `${pub.scores?.[pl.id] ?? 0}đ`,
    }));

  const otherPlayers = (pub.playerOrder ?? []).filter((id) => id !== pub.activePlayerId);
  const topWinnerId = pub.scoreboard?.[0]?.playerId ?? null;
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : null;

  const handleSubmitGuess = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = guessText.trim();
    if (!cleaned || busy || pub.paused) return;
    onAction('submit_guess', { guess: cleaned });
  };

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId="lu-ngon-tu"
        title="Lú Hết Nước Chấm!"
        roundLabel={`Thẻ ${pub.roundNumber}/${pub.totalRounds} · ${totalSec}s`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Thẻ chức năng đặc biệt (nếu vòng này có) */}
          {pub.currentTwist && pub.phase !== 'GAME_OVER' && (
            <div
              style={{
                background: '#FEF7E7',
                border: '2px solid #F2CB69',
                borderRadius: 18,
                padding: '12px 14px',
                display: 'grid',
                gap: 4,
                textAlign: 'center',
              }}
            >
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Thẻ Chức Năng · {pub.currentTwist.title}
              </span>
              <p style={{ fontSize: 13.5, color: '#203B32', fontWeight: 600 }}>
                {pub.currentTwist.desc}
              </p>
            </div>
          )}

          {/* PHA 1: CHUẨN BỊ LẬT THẺ (READY) */}
          {pub.phase === 'READY' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 16, textAlign: 'center', justifyItems: 'center' }}>
              <HoiCardBack width={96} height={134} radius={16} stacked badgeText={`Thẻ #${pub.roundNumber}`} />

              <div style={{ display: 'grid', gap: 6 }}>
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                  {pub.cardTopic}
                </span>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32', lineHeight: 1.3 }}>
                  {isFreeForAll
                    ? 'Cả hội sẵn sàng cướp lượt!'
                    : pub.partnerId
                      ? `${playerName(pub.solverId)} & ${playerName(pub.partnerId)} cùng giải mã!`
                      : `Tới lượt ${playerName(pub.solverId)} giải mã!`}
                </h2>
                <p style={{ fontSize: 14, color: '#68736C' }}>
                  Đọc to dòng chữ lú lên thành tiếng — bạn có đúng {totalSec} giây!
                </p>
              </div>

              {/* Nếu có thẻ chức năng cần chọn Nạn Nhân hoặc Đồng Đội */}
              {pub.currentTwist?.needsTarget && (snapshot.me.playerId === pub.activePlayerId || isHost) && otherPlayers.length > 0 && (
                <div style={{ width: '100%', display: 'grid', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#203B32' }}>
                    {pub.currentTwist.kind === 'pick_victim'
                      ? 'Chọn 1 nạn nhân phải giải thay bạn:'
                      : 'Chọn 1 đồng đội cùng đoán chung:'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    {otherPlayers.map((pid) => {
                      const picked =
                        pub.currentTwist?.kind === 'pick_victim'
                          ? pub.solverId === pid
                          : pub.partnerId === pid;
                      return (
                        <button
                          key={pid}
                          type="button"
                          className={`btn btn-sm ${picked ? 'btn-pine' : 'btn-paper'}`}
                          disabled={busy || pub.paused}
                          onClick={() => onAction('pick_twist_target', { targetPlayerId: pid })}
                        >
                          {playerName(pid)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {priv.canFlip ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('flip_card')}
                >
                  Lật thẻ câu lú ({totalSec}s)!
                </button>
              ) : (
                <p style={{ fontSize: 14, fontWeight: 600, color: '#68736C' }}>
                  Đang chờ {playerName(pub.activePlayerId)} lật thẻ…
                </p>
              )}
            </div>
          )}

          {/* PHA 2: ĐANG GIẢI MÃ 10 GIÂY (PLAYING) */}
          {pub.phase === 'PLAYING' && (
            <div style={{ display: 'grid', gap: 14 }}>
              {/* Thanh đồng hồ đếm ngược cực căng */}
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: urgent ? '#B9462E' : '#203B32' }}>
                    {isFreeForAll
                      ? 'CẢ BÀN CƯỚP LƯỢT!'
                      : `Đang giải: ${playerName(pub.solverId)}${pub.partnerId ? ` & ${playerName(pub.partnerId)}` : ''}`}
                  </span>
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: urgent ? '#B9462E' : '#285847',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {remainSec !== null ? `${remainSec}s` : `${totalSec}s`}
                  </span>
                </div>
                <div
                  style={{
                    height: 8,
                    borderRadius: 999,
                    background: '#EAE5DA',
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      background: urgent ? '#B9462E' : '#285847',
                      transition: 'width 120ms linear',
                    }}
                  />
                </div>
              </div>

              {/* Lá bài câu lú trung tâm */}
              <div
                style={{
                  background: '#FAF7F0',
                  border: '2.5px solid #203B32',
                  borderRadius: 22,
                  padding: 7,
                  boxShadow: '0 8px 20px rgba(32, 59, 50, 0.14)',
                }}
              >
                <div
                  style={{
                    border: '2px solid #B9462E',
                    borderRadius: 16,
                    padding: '22px 16px',
                    background: '#FFFFFF',
                    display: 'grid',
                    gap: 12,
                    textAlign: 'center',
                  }}
                >
                  <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                    {pub.cardTopic}
                  </span>
                  <h2
                    style={{
                      fontSize: 26,
                      fontWeight: 800,
                      color: '#203B32',
                      lineHeight: 1.38,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    “{pub.gibberish}”
                  </h2>
                  {pub.hint ? (
                    <div
                      style={{
                        background: '#FEF7E7',
                        borderRadius: 12,
                        padding: '8px 12px',
                        fontSize: 13.5,
                        color: '#203B32',
                        fontWeight: 600,
                      }}
                    >
                      Gợi ý: {pub.hint}
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-paper btn-sm"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('reveal_hint')}
                      style={{ margin: '0 auto' }}
                    >
                      Xem gợi ý chủ đề
                    </button>
                  )}
                </div>
              </div>

              {/* Khu vực cho người giải (hoặc cả bàn ở vòng Free-For-All): gõ đáp án nhanh hoặc đọc to */}
              {(priv.isSolver || isFreeForAll) && (
                <form onSubmit={handleSubmitGuess} style={{ display: 'grid', gap: 8 }}>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Đọc to lên hoặc gõ câu gốc vào đây…"
                      value={guessText}
                      onChange={(e) => setGuessText(e.target.value)}
                      disabled={busy || pub.paused}
                      autoComplete="off"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="submit"
                      className="btn btn-coral"
                      disabled={busy || pub.paused || !guessText.trim()}
                    >
                      Chốt
                    </button>
                  </div>
                  <p style={{ fontSize: 12.5, color: '#68736C', textAlign: 'center' }}>
                    Ngồi cùng bàn cứ đọc to thành tiếng — cả hội nghe đúng là bấm chấm điểm ngay!
                  </p>
                </form>
              )}

              {/* Khu vực Ban Giám Khảo (những người còn lại thấy đáp án bí mật để chấm!) */}
              {priv.judgeAnswer && (
                <div
                  style={{
                    background: '#EAF2EC',
                    border: '1.5px solid #285847',
                    borderRadius: 18,
                    padding: '14px 16px',
                    display: 'grid',
                    gap: 10,
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#285847', textTransform: 'uppercase' }}>
                    Đáp án bí mật để hội chấm (đừng đọc to!)
                  </div>
                  <div style={{ fontSize: 20, fontWeight: 800, color: '#203B32' }}>
                    {priv.judgeAnswer}
                  </div>
                  {priv.canJudge && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-pine"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('judge_result', { verdict: 'correct' })}
                      >
                        <IconCheck size={17} />
                        Chuẩn rồi!
                      </button>
                      <button
                        type="button"
                        className="btn btn-paper"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('judge_result', { verdict: 'fail' })}
                      >
                        Bị lú / Trượt
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Vòng Free-For-All: Chủ phòng có thể bấm chọn người đọc ra trước */}
              {isFreeForAll && isHost && (
                <div
                  style={{
                    background: '#FFFFFF',
                    border: '1.5px solid #DEDCD3',
                    borderRadius: 16,
                    padding: '12px 14px',
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ fontSize: 12.5, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                    Chủ phòng chấm nhanh — ai đọc to trúng trước?
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
                    {(pub.playerOrder ?? []).map((pid) => (
                      <button
                        key={pid}
                        type="button"
                        className="btn btn-pine btn-sm"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('judge_result', { verdict: 'correct', winnerId: pid })}
                      >
                        {playerName(pid)}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* PHA 3: KHUI ĐÁP ÁN (REVEAL) */}
          {pub.phase === 'REVEAL' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span
                className={`stamp ${pub.lastOutcome?.solved ? 'stamp-pine' : 'stamp-terracotta'}`}
                style={{ margin: '0 auto' }}
              >
                {pub.lastOutcome?.solved
                  ? `Giải chuẩn · +${pub.lastOutcome.pointsAwarded} điểm`
                  : 'Lú thật sự rồi!'}
              </span>

              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 15, color: '#68736C', fontWeight: 600 }}>
                  “{pub.gibberish}”
                </div>
                <div style={{ fontSize: 13, color: '#68736C' }}>↓ dịch sang tiếng Việt chuẩn ↓</div>
                <h2 style={{ fontSize: 25, fontWeight: 800, color: '#203B32', lineHeight: 1.3 }}>
                  {pub.revealedAnswer}
                </h2>
              </div>

              {pub.lastOutcome?.reasonText && (
                <p style={{ fontSize: 14.5, fontWeight: 600, color: '#285847' }}>
                  {pub.lastOutcome.reasonText}
                  {pub.lastOutcome.stolenFromId
                    ? ` (Cướp -1đ của ${playerName(pub.lastOutcome.stolenFromId)}!)`
                    : ''}
                </p>
              )}

              {priv.canNext ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('next_card')}
                >
                  {pub.roundNumber >= pub.totalRounds ? 'Xem bảng tổng kết' : 'Lá tiếp theo'}
                </button>
              ) : (
                <p style={{ fontSize: 13.5, color: '#68736C' }}>
                  Chờ {playerName(pub.activePlayerId)} hoặc chủ phòng chuyển thẻ tiếp…
                </p>
              )}
            </div>
          )}

          {/* PHA 4: TỔNG KẾT (GAME_OVER) */}
          {pub.phase === 'GAME_OVER' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Hết bộ thẻ lú rồi!
              </span>
              <h2 style={{ fontSize: 23, fontWeight: 700, color: '#203B32' }}>
                {topWinner ? `${topWinner.name} là Vua Giải Lú của hội!` : 'Khép lại ván Lú Hết Nước Chấm!'}
              </h2>

              <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
                {(pub.scoreboard ?? []).map((row, idx) => (
                  <div
                    key={row.playerId}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 14px',
                      borderRadius: 14,
                      background: idx === 0 ? '#FEF7E7' : '#FAF7F0',
                      border: idx === 0 ? '1.5px solid #F2CB69' : '1px solid #DEDCD3',
                      fontWeight: 700,
                      color: '#203B32',
                    }}
                  >
                    <span>
                      #{idx + 1} · {playerName(row.playerId)}
                    </span>
                    <span style={{ color: '#B9462E' }}>{row.score} điểm</span>
                  </div>
                ))}
              </div>

              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy}
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  Chơi lại ván Lú mới
                </button>
              )}

              <div style={{ textAlign: 'left' }}>
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="lu-ngon-tu"
                  awards={topWinner ? [{ label: 'Vua Giải Lú Tiếng Việt', playerName: topWinner.name }] : []}
                  onBackToLobby={() => onHostControl('end_game')}
                />
              </div>
            </div>
          )}
        </div>
      </BoardTableShell>

      {/* Menu điều khiển Chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 12 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Điều khiển ván chơi</h2>
            <button
              type="button"
              className="btn-icon"
              aria-label="Đóng"
              onClick={() => hostMenuRef.current?.close()}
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
                Bỏ qua thẻ hiện tại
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
    </div>
  );
};
