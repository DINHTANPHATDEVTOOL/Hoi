import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { HoiCardBack } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface CaDaoTucNguScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

interface CaDaoPair {
  id: string;
  name: string;
  memberIds: string[];
  score: number;
}

export const CaDaoTucNguScreen: React.FC<CaDaoTucNguScreenProps> = ({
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
    const t = window.setInterval(() => setNowMs(Date.now()), 200);
    return () => window.clearInterval(t);
  }, []);

  const pub = (snapshot.game?.public ?? {}) as {
    phase: 'READY' | 'PLAYING' | 'REVEAL' | 'GAME_OVER';
    paused: boolean;
    endsAt: number | null;
    puzzleNumber: number;
    totalPuzzles: number;
    turnSeconds: number;
    maxAttempts: number;
    attemptsUsed: number;
    pairs: CaDaoPair[];
    rankedPairs: CaDaoPair[];
    activePairId: string | null;
    activeDescriberId: string;
    activeGuesserId: string;
    proverbTopic: string;
    wordCount: number;
    hint: string | null;
    revealedProverb: string | null;
    lastGuessText: string | null;
    lastOutcome: {
      status: 'solved' | 'draw';
      winnerPairId: string | null;
      reasonText: string;
    } | null;
    lastActionNote: string;
  };

  const priv = (snapshot.game?.private ?? {}) as {
    myPairId: string | null;
    isDescriber: boolean;
    isGuesser: boolean;
    canStartTurn: boolean;
    canNextPuzzle: boolean;
    secretProverb: string | null;
    secretHint: string | null;
  };

  useEffect(() => {
    setGuessText('');
  }, [pub.puzzleNumber, pub.attemptsUsed, pub.phase]);

  const isHost = snapshot.me.isHost;
  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );
  const playerName = (pid?: string | null) => (pid ? playerMap.get(pid)?.name ?? 'Bạn' : 'Bạn');

  const activePair = (pub.pairs ?? []).find((p) => p.id === pub.activePairId) ?? null;
  const remainMs = useMemo(() => {
    if (pub.phase !== 'PLAYING' || !pub.endsAt || pub.paused) return null;
    const serverNow = nowMs + clockOffsetRef.current;
    return Math.max(0, pub.endsAt - serverNow);
  }, [pub.phase, pub.endsAt, pub.paused, nowMs]);

  const remainSec = remainMs !== null ? Math.ceil(remainMs / 1000) : null;
  const progressPct =
    remainMs !== null ? Math.min(100, (remainMs / ((pub.turnSeconds || 45) * 1000)) * 100) : 100;
  const urgent = remainSec !== null && remainSec <= 10;

  const badges: TablePlayerBadge[] = (pub.pairs ?? []).flatMap((pair) =>
    pair.memberIds
      .map((pid) => playerMap.get(pid))
      .filter((p): p is NonNullable<typeof p> => Boolean(p))
      .map((pl) => ({
        player: pl,
        isActive: pub.phase !== 'GAME_OVER' && pair.id === pub.activePairId,
        subLabel:
          pub.phase !== 'GAME_OVER' && pl.id === pub.activeDescriberId
            ? `${pair.name} · Mô tả`
            : pub.phase !== 'GAME_OVER' && pl.id === pub.activeGuesserId
              ? `${pair.name} · Đoán`
              : `${pair.name} · ${pair.score}đ`,
      }))
  );

  const topPair = pub.rankedPairs?.[0] ?? null;
  const topPairMembers = topPair
    ? topPair.memberIds.map((id) => playerName(id)).join(' & ')
    : '';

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
        gameId="ca-dao-tuc-ngu"
        title="Đoán Ca Dao Tục Ngữ"
        roundLabel={`Câu ${pub.puzzleNumber}/${pub.totalPuzzles} · Lượt ${Math.min(pub.attemptsUsed + 1, pub.maxAttempts)}/${pub.maxAttempts}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        <div style={{ display: 'grid', gap: 14 }}>
          {/* Bảng điểm các cặp gọn gàng */}
          {pub.phase !== 'GAME_OVER' && (pub.pairs ?? []).length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {(pub.pairs ?? []).map((pair) => {
                const isAct = pair.id === pub.activePairId;
                const isMine = pair.id === priv.myPairId;
                return (
                  <div
                    key={pair.id}
                    style={{
                      padding: '6px 12px',
                      borderRadius: 14,
                      background: isAct ? '#EAF2EC' : '#FFFFFF',
                      border: isAct ? '1.5px solid #285847' : '1px solid #DEDCD3',
                      fontSize: 12.5,
                      fontWeight: 700,
                      color: '#203B32',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <span>
                      {pair.name}
                      {isMine ? ' (Bạn)' : ''}
                    </span>
                    <span style={{ color: '#B9462E' }}>{pair.score}đ</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* PHA 1: CHUẨN BỊ LƯỢT CẶP HIỆN TẠI (READY) */}
          {pub.phase === 'READY' && activePair && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center', justifyItems: 'center' }}>
              <HoiCardBack width={90} height={126} radius={16} stacked badgeText={`Câu #${pub.puzzleNumber}`} />

              <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                {pub.proverbTopic} · {pub.wordCount} chữ · Lượt {pub.attemptsUsed + 1}/{pub.maxAttempts}
              </span>

              <div style={{ display: 'grid', gap: 6 }}>
                <h2 style={{ fontSize: 21, fontWeight: 700, color: '#203B32', lineHeight: 1.3 }}>
                  Tới lượt {activePair.name}!
                </h2>
                <div
                  style={{
                    background: '#FAF7F0',
                    border: '1px solid #DEDCD3',
                    borderRadius: 14,
                    padding: '10px 14px',
                    display: 'grid',
                    gap: 4,
                    fontSize: 14,
                  }}
                >
                  <div>
                    Người mô tả (random): <strong>{playerName(pub.activeDescriberId)}</strong>
                  </div>
                  <div>
                    Người đoán (random): <strong>{playerName(pub.activeGuesserId)}</strong>
                  </div>
                  <div style={{ fontSize: 12, color: '#68736C', marginTop: 2 }}>
                    Vai đã được khóa cố định cho đến khi chơi xong câu đố này.
                  </div>
                </div>
              </div>

              {pub.lastActionNote && (
                <p style={{ fontSize: 13.5, color: '#68736C' }}>{pub.lastActionNote}</p>
              )}

              {priv.canStartTurn ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('start_turn')}
                >
                  Bắt đầu lượt đoán ({pub.turnSeconds}s)
                </button>
              ) : (
                <p style={{ fontSize: 14, fontWeight: 600, color: '#68736C' }}>
                  Đang chờ {activePair.name} bắt đầu lượt…
                </p>
              )}
            </div>
          )}

          {/* PHA 2: ĐANG MÔ TẢ & ĐOÁN (PLAYING) */}
          {pub.phase === 'PLAYING' && activePair && (
            <div style={{ display: 'grid', gap: 14 }}>
              {/* Thanh đồng hồ đếm ngược */}
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 13.5, fontWeight: 700, color: urgent ? '#B9462E' : '#203B32' }}>
                    {activePair.name} · Lượt {pub.attemptsUsed + 1}/{pub.maxAttempts}
                  </span>
                  <span
                    style={{
                      fontSize: 18,
                      fontWeight: 800,
                      color: urgent ? '#B9462E' : '#285847',
                      fontVariantNumeric: 'tabular-nums',
                    }}
                  >
                    {remainSec !== null ? `${remainSec}s` : `${pub.turnSeconds}s`}
                  </span>
                </div>
                <div style={{ height: 8, borderRadius: 999, background: '#EAE5DA', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: '100%',
                      background: urgent ? '#B9462E' : '#285847',
                      transition: 'width 200ms linear',
                    }}
                  />
                </div>
              </div>

              {/* NGƯỜI MÔ TẢ: Thấy câu ca dao bí mật */}
              {priv.isDescriber && priv.secretProverb ? (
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
                      border: '2px solid #285847',
                      borderRadius: 16,
                      padding: '20px 16px',
                      background: '#FFFFFF',
                      display: 'grid',
                      gap: 12,
                      textAlign: 'center',
                    }}
                  >
                    <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                      CHỈ BẠN THẤY · MÔ TẢ CHO {playerName(pub.activeGuesserId).toUpperCase()}
                    </span>
                    <h2 style={{ fontSize: 25, fontWeight: 800, color: '#203B32', lineHeight: 1.38 }}>
                      “{priv.secretProverb}”
                    </h2>
                    {priv.secretHint && (
                      <p style={{ fontSize: 13.5, color: '#68736C' }}>Ý nghĩa: {priv.secretHint}</p>
                    )}
                    <p style={{ fontSize: 12.5, color: '#B9462E', fontWeight: 600 }}>
                      Diễn tả ý nghĩa hoặc hành động — không đọc nguyên từ trong câu nha!
                    </p>
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
                      {!pub.hint && (
                        <button
                          type="button"
                          className="btn btn-paper btn-sm"
                          disabled={busy || pub.paused}
                          onClick={() => onAction('reveal_hint')}
                        >
                          Mở gợi ý cho đồng đội
                        </button>
                      )}
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('pass_turn')}
                      >
                        Bỏ lượt (chuyển cặp sau)
                      </button>
                    </div>
                  </div>
                </div>
              ) : priv.isGuesser ? (
                /* NGƯỜI ĐOÁN: Nhập đáp án! */
                <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                  <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                    BẠN LÀ NGƯỜI ĐOÁN · {pub.wordCount} CHỮ
                  </span>
                  <h2 style={{ fontSize: 20, fontWeight: 700, color: '#203B32' }}>
                    Nghe {playerName(pub.activeDescriberId)} mô tả rồi nhập câu ca dao!
                  </h2>
                  <div style={{ fontSize: 13.5, color: '#68736C' }}>
                    Chủ đề: <strong>{pub.proverbTopic}</strong>
                    {pub.hint ? ` · Gợi ý: ${pub.hint}` : ''}
                  </div>

                  <form onSubmit={handleSubmitGuess} style={{ display: 'grid', gap: 10 }}>
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Nhập câu ca dao, tục ngữ (có dấu hoặc không dấu đều được)…"
                      value={guessText}
                      onChange={(e) => setGuessText(e.target.value)}
                      disabled={busy || pub.paused}
                      autoComplete="off"
                    />
                    <div style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 8 }}>
                      <button
                        type="submit"
                        className="btn btn-coral"
                        disabled={busy || pub.paused || !guessText.trim()}
                      >
                        <IconCheck size={17} />
                        Gửi đáp án
                      </button>
                      <button
                        type="button"
                        className="btn btn-paper"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('pass_turn')}
                      >
                        Bỏ lượt
                      </button>
                    </div>
                  </form>
                  <p style={{ fontSize: 12, color: '#68736C' }}>
                    Lưu ý: Nhập sai sẽ chuyển ngay lượt đoán câu này sang cặp tiếp theo!
                  </p>
                </div>
              ) : (
                /* CÁC CẶP KHÁC: Ngồi theo dõi, giữ kín đáp án để còn lượt nếu cặp này sai! */
                <div className="hoi-printed-card" style={{ display: 'grid', gap: 10, textAlign: 'center' }}>
                  <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                    {pub.proverbTopic} · {pub.wordCount} chữ
                  </span>
                  <h2 style={{ fontSize: 19, fontWeight: 700, color: '#203B32' }}>
                    {playerName(pub.activeDescriberId)} đang mô tả cho {playerName(pub.activeGuesserId)}…
                  </h2>
                  {pub.hint && (
                    <div
                      style={{
                        background: '#FEF7E7',
                        borderRadius: 12,
                        padding: '8px 12px',
                        fontSize: 13.5,
                        color: '#203B32',
                      }}
                    >
                      Gợi ý: {pub.hint}
                    </div>
                  )}
                  <p style={{ fontSize: 13.5, color: '#68736C' }}>
                    Lắng nghe kỹ nha! Nếu {activePair.name} đoán sai hoặc hết giờ, lượt sẽ chuyển sang cặp tiếp theo.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* PHA 3: MỞ ĐÁP ÁN CÂU CA DAO (REVEAL) */}
          {pub.phase === 'REVEAL' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span
                className={`stamp ${pub.lastOutcome?.status === 'solved' ? 'stamp-pine' : 'stamp-mustard'}`}
                style={{ margin: '0 auto' }}
              >
                {pub.lastOutcome?.status === 'solved' ? 'Giải chuẩn · +1 điểm!' : `Hòa nhau sau ${pub.maxAttempts} lượt`}
              </span>

              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ fontSize: 13, color: '#68736C', fontWeight: 600 }}>Câu ca dao / tục ngữ gốc:</div>
                <h2 style={{ fontSize: 24, fontWeight: 800, color: '#203B32', lineHeight: 1.35 }}>
                  “{pub.revealedProverb}”
                </h2>
                {pub.hint && (
                  <p style={{ fontSize: 13.5, color: '#68736C' }}>Ý nghĩa: {pub.hint}</p>
                )}
              </div>

              {pub.lastOutcome?.reasonText && (
                <p style={{ fontSize: 14.5, fontWeight: 600, color: '#285847' }}>
                  {pub.lastOutcome.reasonText}
                </p>
              )}

              {priv.canNextPuzzle ? (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || pub.paused}
                  onClick={() => onAction('next_puzzle')}
                >
                  {pub.puzzleNumber >= pub.totalPuzzles
                    ? 'Xem bảng tổng kết'
                    : 'Câu đố tiếp theo (Random vai mới)'}
                </button>
              ) : (
                <p style={{ fontSize: 13.5, color: '#68736C' }}>
                  Chờ cặp giữ lượt hoặc chủ phòng chuyển sang câu tiếp theo…
                </p>
              )}
            </div>
          )}

          {/* PHA 4: TỔNG KẾT (GAME_OVER) */}
          {pub.phase === 'GAME_OVER' && (
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
              <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                Hết {pub.totalPuzzles} câu ca dao rồi!
              </span>
              <h2 style={{ fontSize: 23, fontWeight: 700, color: '#203B32' }}>
                {topPair ? `${topPair.name} (${topPairMembers}) dẫn đầu!` : 'Khép lại ván Đoán Ca Dao Tục Ngữ'}
              </h2>

              <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
                {(pub.rankedPairs ?? []).map((pair, idx) => (
                  <div
                    key={pair.id}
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
                      #{idx + 1} · {pair.name} ({pair.memberIds.map((id) => playerName(id)).join(' & ')})
                    </span>
                    <span style={{ color: '#B9462E' }}>{pair.score} điểm</span>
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
                  Chơi lại ván Ca Dao mới
                </button>
              )}

              <div style={{ textAlign: 'left' }}>
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="ca-dao-tuc-ngu"
                  awards={topPair ? [{ label: 'Cặp Đôi Hiểu Ý Ca Dao', playerName: topPairMembers }] : []}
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
                Bỏ qua lượt / câu hiện tại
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
