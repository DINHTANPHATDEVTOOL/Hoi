import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import { audioEngine } from '../lib/audioEngine';
import type { ClientRoomSnapshot } from '../lib/types';

interface NoiLienCoiScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

export const NoiLienCoiScreen: React.FC<NoiLienCoiScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const clockOffsetRef = useRef(0);
  const lastTickSecRef = useRef<number | null>(null);

  useEffect(() => {
    clockOffsetRef.current = snapshot.serverTime - Date.now();
  }, [snapshot.version, snapshot.serverTime]);

  useEffect(() => {
    const t = window.setInterval(() => setNowMs(Date.now()), 80);
    return () => window.clearInterval(t);
  }, []);

  const pub = (snapshot.game?.public ?? {}) as {
    phase: 'READING' | 'COUNTDOWN' | 'JUDGING' | 'REVEAL' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    roundNumber: number;
    totalRounds: number;
    timerSeconds: number;
    playerOrder: string[];
    activePlayerId: string;
    readerId: string;
    prompt: { id: string; text: string; topic: string };
    scores: Record<string, number>;
    scoreboard: Array<{ playerId: string; score: number }>;
    lastResult: { passed: boolean; note: string } | null;
    lastActionNote: string;
  };

  const priv = (snapshot.game?.private ?? {}) as {
    isActive: boolean;
    isReader: boolean;
    canStartTimer: boolean;
    canJudge: boolean;
    canNext: boolean;
  };

  const isHost = snapshot.me.isHost;
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );
  const playerName = (pid?: string | null) => (pid ? playerMap.get(pid)?.name ?? 'Bạn' : 'Bạn');

  const remainMs = useMemo(() => {
    if (pub.phase !== 'COUNTDOWN' || !pub.endsAt || pub.paused) return null;
    const serverNow = nowMs + clockOffsetRef.current;
    return Math.max(0, pub.endsAt - serverNow);
  }, [pub.phase, pub.endsAt, pub.paused, nowMs]);

  const remainSec = remainMs !== null ? Math.ceil(remainMs / 1000) : null;
  const progressPct =
    remainMs !== null ? Math.min(100, (remainMs / ((pub.timerSeconds || 5) * 1000)) * 100) : 100;

  // Tiếng tích tắc tạo áp lực 5 giây
  useEffect(() => {
    if (pub.phase !== 'COUNTDOWN' || remainSec === null) {
      lastTickSecRef.current = null;
      return;
    }
    if (remainSec > 0 && remainSec !== lastTickSecRef.current) {
      lastTickSecRef.current = remainSec;
      audioEngine.playSfx('tick');
    }
  }, [pub.phase, remainSec]);

  const badges: TablePlayerBadge[] = (pub.playerOrder ?? [])
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => ({
      player: pl,
      isActive: pub.phase !== 'GAME_OVER' && pl.id === pub.activePlayerId,
      subLabel:
        pub.phase !== 'GAME_OVER' && pl.id === pub.readerId
          ? `Đọc đề · ${pub.scores?.[pl.id] ?? 0}đ`
          : `${pub.scores?.[pl.id] ?? 0}đ`,
    }));

  const topWinnerId = pub.scoreboard?.[0]?.playerId ?? null;
  const topWinner = topWinnerId ? playerMap.get(topWinnerId) : null;

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId="noi-lien-coi"
        title="Nói Liền Coi!"
        roundLabel={`Vòng ${pub.roundNumber}/${pub.totalRounds} · ${pub.timerSeconds}s`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Thẻ câu hỏi trung tâm */}
          {pub.phase !== 'GAME_OVER' && pub.prompt && (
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
                  border: `2px solid ${pub.phase === 'COUNTDOWN' ? '#B9462E' : '#285847'}`,
                  borderRadius: 16,
                  padding: '20px 16px',
                  background: '#FFFFFF',
                  display: 'grid',
                  gap: 10,
                  textAlign: 'center',
                }}
              >
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                  {pub.prompt.topic} · Tới lượt {playerName(pub.activePlayerId)}
                </span>
                <h2 style={{ fontSize: 23, fontWeight: 800, color: '#203B32', lineHeight: 1.35 }}>
                  “{pub.prompt.text}”
                </h2>
              </div>
            </div>
          )}

          {/* PHA 1: NGƯỜI DẪN ĐỌC ĐỀ XONG MỚI BẤM BẮT ĐẦU (READING) */}
          {pub.phase === 'READING' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Người đọc đề: {playerName(pub.readerId)}
              </span>
              <p style={{ fontSize: 14.5, fontWeight: 600, color: '#203B32' }}>
                {priv.canStartTimer
                  ? `Đọc to đề bài cho ${playerName(pub.activePlayerId)} nghe xong rồi bấm Bắt đầu ${pub.timerSeconds} giây!`
                  : `Chờ ${playerName(pub.readerId)} đọc xong đề bài rồi bấm chạy đồng hồ ${pub.timerSeconds} giây…`}
              </p>
              {priv.canStartTimer && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('start_timer')}
                  style={{ minHeight: 54, fontSize: 17 }}
                >
                  BẮT ĐẦU {pub.timerSeconds} GIÂY!
                </button>
              )}
            </div>
          )}

          {/* PHA 2: ĐỒNG HỒ 5 GIÂY SIÊU TO (COUNTDOWN) */}
          {pub.phase === 'COUNTDOWN' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <div
                style={{
                  fontSize: 64,
                  fontWeight: 900,
                  color: '#B9462E',
                  lineHeight: 1,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {remainSec !== null ? `${remainSec}` : pub.timerSeconds}
              </div>
              <div style={{ height: 10, borderRadius: 999, background: '#EAE5DA', overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${progressPct}%`,
                    height: '100%',
                    background: '#B9462E',
                    transition: 'width 80ms linear',
                  }}
                />
              </div>
              <p style={{ fontSize: 15, fontWeight: 700, color: '#203B32' }}>
                {priv.isActive
                  ? 'NÓI LIỀN 3 CÂU TRẢ LỜI THÀNH TIẾNG!!'
                  : `${playerName(pub.activePlayerId)} đang kể 3 ý — cả hội nghe kỹ nha!`}
              </p>
              {priv.canJudge ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-pine"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('judge_turn', { verdict: 'pass' })}
                  >
                    <IconCheck size={17} />
                    Đủ 3 ý rồi! (+1đ)
                  </button>
                  <button
                    type="button"
                    className="btn btn-paper"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('stop_early')}
                  >
                    Dừng đồng hồ
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-paper btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('stop_early')}
                >
                  Mình kể xong rồi!
                </button>
              )}
            </div>
          )}

          {/* PHA 3: CẢ HỘI XÁC NHẬN KẾT QUẢ (JUDGING) */}
          {pub.phase === 'JUDGING' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                Hết {pub.timerSeconds} giây!
              </span>
              <h3 style={{ fontSize: 19, fontWeight: 700, color: '#203B32' }}>
                {playerName(pub.activePlayerId)} có kể kịp đủ 3 câu trả lời hợp lệ không?
              </h3>
              {priv.canJudge ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-pine"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('judge_turn', { verdict: 'pass' })}
                  >
                    <IconCheck size={17} />
                    Đạt! (+1 điểm)
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('judge_turn', { verdict: 'fail' })}
                  >
                    Hụt / Đứng hình!
                  </button>
                </div>
              ) : (
                <p style={{ fontSize: 14, color: '#68736C' }}>
                  Chờ cả hội xác nhận câu trả lời của bạn…
                </p>
              )}
            </div>
          )}

          {/* PHA 4: KẾT QUẢ VÒNG (REVEAL) */}
          {pub.phase === 'REVEAL' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span
                className={`stamp ${pub.lastResult?.passed ? 'stamp-pine' : 'stamp-terracotta'}`}
                style={{ margin: '0 auto' }}
              >
                {pub.lastResult?.passed ? 'Quá nhanh · +1 điểm!' : 'Đứng hình rồi!'}
              </span>
              <p style={{ fontSize: 15, fontWeight: 700, color: '#203B32' }}>
                {pub.lastResult?.note}
              </p>
              {priv.canNext ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('next_round')}
                >
                  {pub.roundNumber >= pub.totalRounds ? 'Xem bảng tổng kết' : 'Câu tiếp theo'}
                </button>
              ) : (
                <p style={{ fontSize: 13.5, color: '#68736C' }}>
                  Chờ {playerName(pub.readerId)} hoặc chủ phòng chuyển câu tiếp…
                </p>
              )}
            </div>
          )}

          {/* PHA 5: TỔNG KẾT (GAME_OVER) */}
          {pub.phase === 'GAME_OVER' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Hết {pub.totalRounds} vòng 5 giây!
              </span>
              <h2 style={{ fontSize: 23, fontWeight: 800, color: '#203B32' }}>
                {topWinner ? `${topWinner.name} là Thánh Phản Xạ 5 Giây!` : 'Khép lại ván Nói Liền Coi!'}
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
                  Chơi lại ván Nói Liền Coi mới
                </button>
              )}
              <div style={{ textAlign: 'left' }}>
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="noi-lien-coi"
                  awards={topWinner ? [{ label: 'Thánh Phản Xạ 5 Giây', playerName: topWinner.name }] : []}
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
                Bỏ qua vòng hiện tại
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
