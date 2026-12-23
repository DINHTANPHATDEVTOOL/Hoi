import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { BoardTableShell } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import { BrassCompassMedallion, HeartWaxSeal } from '../components/ArtStages';
import {
  IconCheck,
  IconClock,
  IconClose,
  IconEyeOff,
  IconLamp,
  IconPause,
  IconShuffle,
  IconSkip,
} from '../components/icons/HoiIcons';
import type { GameId } from '../data/games';
import type { ClientRoomSnapshot } from '../lib/types';

interface SecretGameProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

export const SecretAndHeartGamesScreen: React.FC<SecretGameProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [noteContent, setNoteContent] = useState('');
  const [noteTarget, setNoteTarget] = useState('');
  const [sendingEnvelope, setSendingEnvelope] = useState(false);
  const [hideSecret, setHideSecret] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const pubRaw = snapshot.game?.public as Record<string, any> | undefined;
  const endsAt = pubRaw?.endsAt as number | null | undefined;
  const isPaused = Boolean(pubRaw?.paused);
  const roundKey = `${pubRaw?.gameId ?? ''}:${pubRaw?.roundNumber ?? 0}`;

  // Animation mở phong bì đúng 1 lần khi sang lá thư mới (không phát lại sau mỗi snapshot / reconnect)
  const currentNoteKey =
    pubRaw?.gameId === 'anonymous-box' && pubRaw?.phase === 'READING' && pubRaw?.currentNote
      ? `${pubRaw.currentIndex}:${pubRaw.currentNote.id ?? pubRaw.currentNote.content}`
      : null;
  const seenNoteKeyRef = useRef<string | null>(currentNoteKey);
  const [animateNoteKey, setAnimateNoteKey] = useState<string | null>(null);

  useEffect(() => {
    if (currentNoteKey && currentNoteKey !== seenNoteKeyRef.current) {
      seenNoteKeyRef.current = currentNoteKey;
      setAnimateNoteKey(currentNoteKey);
    } else if (!currentNoteKey) {
      seenNoteKeyRef.current = null;
      setAnimateNoteKey(null);
    }
  }, [currentNoteKey]);

  // Mặc định úp kín từ khóa khi bắt đầu ván/đợt mới; giữ nguyên lựa chọn che/mở xuyên suốt các giai đoạn trong ván!
  useEffect(() => {
    setHideSecret(true);
  }, [roundKey]);

  useEffect(() => {
    if (!endsAt || isPaused) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [endsAt, isPaused]);

  const clockSync = useMemo(
    () => ({
      receivedAt: Date.now(),
      offset: snapshot.serverTime - Date.now(),
    }),
    [snapshot.serverTime, snapshot.version]
  );

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as string;
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const effectiveNow = Math.max(nowMs, clockSync.receivedAt);
  const remainingSec =
    pub.paused && typeof pub.pausedRemainingMs === 'number'
      ? Math.max(0, Math.ceil(pub.pausedRemainingMs / 1000))
      : pub.endsAt
        ? Math.max(0, Math.ceil((pub.endsAt - (effectiveNow + clockSync.offset)) / 1000))
        : null;
  const teamCipherTurnSec = Math.max(
    20,
    Math.min(180, Number(snapshot.room.gameSettings?.turnSeconds) || 60)
  );
  const formatClock = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  const gameTitleMap: Record<string, string> = {
    'anonymous-box': 'Hộp thư giấu tên',
    'untold-stories': 'Chuyện chưa từng kể',
    'team-cipher': 'Mật mã đồng đội',
    'odd-one-out': 'Kẻ lạc quẻ',
    'trip-missions': 'Nhiệm vụ chuyến đi',
  };

  const isHeartGame = gameId === 'anonymous-box' || gameId === 'untold-stories';
  const boardBadges = snapshot.players
    .filter((p) => p.participating)
    .map((p) => {
      const turnId =
        pub.activePlayerId ?? pub.describerId ?? pub.currentSpeakerId ?? pub.revealPlayerId ?? null;
      const doneIds: string[] =
        pub.submittedPlayerIds ?? pub.ackedPlayerIds ?? pub.votedPlayerIds ?? [];
      const eliminated = Array.isArray(pub.aliveIds) && !pub.aliveIds.includes(p.id);
      return {
        player: p,
        isTurn: turnId === p.id,
        isDone: doneIds.includes(p.id),
        dimmed: eliminated,
        subLabel: eliminated
          ? 'Đã loại'
          : turnId === p.id
            ? 'Đang lượt'
            : pub.teamA?.includes(p.id)
              ? 'Đội A'
              : pub.teamB?.includes(p.id)
                ? 'Đội B'
                : undefined,
      };
    });

  return (
    <>
      <BoardTableShell
        theme={isHeartGame ? 'heart' : 'secret'}
        gameId={gameId as GameId}
        title={gameTitleMap[gameId] ?? gameId}
        roundLabel={
          gameId === 'untold-stories'
            ? `Tầng ${pub.layer ?? 1}/3`
            : pub.round
              ? `Vòng ${pub.round}`
              : undefined
        }
        isHost={isHost}
        paused={pub.paused}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={boardBadges}
        errorMessage={errorMessage}
      >
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -4 }}>
          {isHeartGame ? <HeartWaxSeal size={36} /> : <BrassCompassMedallion size={38} />}
        </div>

        {/* 05. HỘP THƯ GIẤU TÊN (Tâm sự — Không bảng xếp hạng, có bỏ qua, dấu sáp) */}
        {gameId === 'anonymous-box' && (
          <>
            {pub.phase === 'COMPOSING' && (
              <form
                className={`hoi-printed-card ${sendingEnvelope ? 'envelope-fold-out' : ''}`}
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAction('submit_note', { content: noteContent, targetName: noteTarget });
                  // Chỉ xóa bản nháp khi máy chủ xác nhận đã lưu lá thư thành công
                  if (ok) {
                    setSendingEnvelope(true);
                    window.setTimeout(() => {
                      setNoteContent('');
                      setNoteTarget('');
                      setSendingEnvelope(false);
                    }, 300);
                  }
                }}
              >
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <span className="stamp stamp-pine">Ẩn danh • Không xếp hạng</span>
                    <span style={{ fontSize: 13, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Trong hòm: {pub.totalNotes} lá
                    </span>
                  </div>

                  <h2 style={{ fontSize: 21 }}>Bỏ thư vào hòm chung</h2>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Bạn đã gửi <strong>{priv.myNotesCount}/3</strong> lá. Chỉ hiện nội dung khi mở chung, không hiện tên người gửi và không lưu lại sau buổi chơi.
                  </p>

                  {/* Gợi ý mở lời bấm 1 chạm */}
                  {Array.isArray(pub.suggestions) && pub.suggestions.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {(pub.suggestions as string[]).slice(0, 2).map((s, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setNoteContent(s)}
                          style={{
                            fontSize: 12,
                            textAlign: 'left',
                            padding: '5px 10px',
                            borderRadius: 10,
                            backgroundColor: 'var(--bg-paper-warm)',
                            border: '1px dashed var(--border-ink-mid)',
                            color: 'var(--ink-secondary)',
                          }}
                        >
                          Gợi ý: “{s.slice(0, 48)}…”
                        </button>
                      ))}
                    </div>
                  )}

                  <div>
                    <label className="field-label">Gửi tới (tùy chọn)</label>
                    <input
                      className="input-paper"
                      value={noteTarget}
                      onChange={(e) => setNoteTarget(e.target.value)}
                      placeholder="Để trống để gửi chung cho cả nhóm"
                      maxLength={30}
                    />
                  </div>

                  <div>
                    <label className="field-label">Nội dung lá thư</label>
                    <textarea
                      className="input-paper"
                      rows={3}
                      value={noteContent}
                      onChange={(e) => setNoteContent(e.target.value)}
                      placeholder="Viết câu hỏi, lời cảm ơn hoặc điều muốn nói…"
                      maxLength={280}
                      required
                    />
                  </div>

                  <button type="submit" className="btn btn-pine btn-block" disabled={busy || priv.myNotesCount >= 3}>
                    Bỏ thư vào hòm
                  </button>

                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-paper btn-block"
                      disabled={pub.totalNotes === 0}
                      onClick={() => onAction('close_box')}
                    >
                      Đóng hòm &amp; bắt đầu đọc ({pub.totalNotes} lá)
                    </button>
                  )}
                </div>
              </form>
            )}

            {pub.phase === 'READING' && pub.currentNote && (
              <div style={{ display: 'grid', gap: 14 }}>
                <article
                  key={currentNoteKey ?? pub.currentIndex}
                  className={`hoi-printed-card ${animateNoteKey === currentNoteKey ? 'envelope-open-in' : ''}`}
                >
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 16 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="stamp stamp-pine">
                        Lá thư {pub.currentIndex + 1}/{pub.totalNotes}
                      </span>
                      {/* Biểu tượng phong bì mở nhỏ ở góc — không lộ tác giả */}
                      <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M3 9.5L12 4L21 9.5V18.5C21 19.6 20.1 20.5 19 20.5H5C3.9 20.5 3 19.6 3 18.5V9.5Z"
                          fill="#FBECE8"
                          stroke="#B9462E"
                          strokeWidth="1.8"
                          strokeLinejoin="round"
                        />
                        <path
                          d="M3.5 10L12 15L20.5 10"
                          stroke="#B9462E"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>

                    <div style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
                      Gửi tới:{' '}
                      <strong style={{ color: 'var(--ink-primary)' }}>
                        {pub.currentNote.targetName ?? 'Cả hội'}
                      </strong>
                    </div>

                    <p
                      style={{
                        fontSize: String(pub.currentNote.content).length > 110 ? 22 : 25,
                        lineHeight: 1.46,
                        fontWeight: 600,
                        padding: '4px 0',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {pub.currentNote.content}
                    </p>
                  </div>
                </article>

                {(() => {
                  const meName = playerMap.get(snapshot.me.playerId)?.name?.trim().toLowerCase();
                  const isRecipient =
                    Boolean(pub.currentNote.targetName) &&
                    String(pub.currentNote.targetName).trim().toLowerCase() === meName;
                  const canSkip = isHost || isRecipient;

                  if (!isHost && !canSkip) {
                    return (
                      <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-muted)' }}>
                        Cả nhóm cùng đọc &amp; chia sẻ, chờ chủ phòng chuyển sang lá thư tiếp theo…
                      </p>
                    );
                  }

                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: isHost ? '1fr 1fr' : '1fr', gap: 10 }}>
                      {canSkip && (
                        <button type="button" className="btn btn-ghost" onClick={() => onAction('skip_note')}>
                          <IconSkip size={16} />
                          Câu khác nha
                        </button>
                      )}
                      {isHost && (
                        <button type="button" className="btn btn-pine" onClick={() => onAction('next_note')}>
                          Lá tiếp theo
                        </button>
                      )}
                    </div>
                  );
                })()}
              </div>
            )}

            {pub.phase === 'CLOSING' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>Khép lại hòm thư</span>
                  <h2 style={{ fontSize: 23 }}>Cảm ơn cả nhóm đã lắng nghe nhau.</h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Hôm nay có {pub.totalNotes} lá thư được gửi đi — không điểm số, chỉ có sự gần gũi ở lại.
                  </p>
                  <div style={{ textAlign: 'left' }}>
                    <PostGameActions
                      snapshot={snapshot}
                      currentGameId="anonymous-box"
                      onBackToLobby={() => onHostControl('end_game')}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* 06. CHUYỆN CHƯA TỪNG KỂ (Tâm sự — Tầng 3 đèn dầu đêm sâu, không bảng xếp hạng) */}
        {gameId === 'untold-stories' && (() => {
          const activeActor = playerMap.get(pub.activePlayerId);
          const isDeepLayer = pub.layer === 3;

          return (
            <>
              {pub.phase === 'STORY_TURN' && pub.currentCard && (
                <div style={{ display: 'grid', gap: 14 }}>
                  {isHost && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      {(
                        [
                          [1, 'Tầng 1 • Gõ cửa'],
                          [2, 'Tầng 2 • Ngồi xuống'],
                          [3, 'Tầng 3 • Mở lòng'],
                        ] as const
                      ).map(([l, label]) => (
                        <button
                          key={l}
                          type="button"
                          onClick={() => onAction('set_layer', { layer: l })}
                          style={{
                            padding: '8px 6px',
                            borderRadius: 10,
                            fontSize: 12,
                            fontWeight: 700,
                            border: pub.layer === l ? '1.5px solid var(--border-ink-strong)' : '1px solid var(--border-ink)',
                            backgroundColor:
                              pub.layer === l
                                ? l === 3
                                  ? 'var(--ink-primary)'
                                  : l === 2
                                    ? 'var(--mustard-tint)'
                                    : 'var(--pine-tint)'
                                : 'var(--bg-card)',
                            color: pub.layer === l && l === 3 ? '#FAF5EC' : 'var(--ink-primary)',
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  )}

                  <article className={isDeepLayer ? 'hoi-lantern-card' : 'hoi-printed-card'}>
                    <div
                      className={isDeepLayer ? 'hoi-lantern-card-inner' : 'hoi-printed-card-inner'}
                      style={{ display: 'grid', gap: 16 }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <span
                          className={
                            isDeepLayer
                              ? 'stamp stamp-mustard'
                              : pub.layer === 2
                                ? 'stamp stamp-terracotta'
                                : 'stamp stamp-pine'
                          }
                        >
                          <IconLamp size={13} />
                          {pub.currentCard.layerLabel}
                        </span>

                        {activeActor && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13.5, fontWeight: 600 }}>
                            <PlayerAvatar avatarId={activeActor.avatar} size={26} />
                            {activeActor.name}
                          </span>
                        )}
                      </div>

                      <p
                        className="font-display"
                        style={{
                          fontSize: 23,
                          lineHeight: 1.44,
                          fontWeight: 600,
                          color: isDeepLayer ? '#FAF5EC' : 'var(--ink-primary)',
                        }}
                      >
                        “{pub.currentCard.prompt}”
                      </p>

                      <p
                        style={{
                          fontSize: 13.5,
                          color: isDeepLayer ? 'rgba(250, 245, 236, 0.78)' : 'var(--ink-secondary)',
                          borderTop: isDeepLayer
                            ? '1px dashed rgba(214, 173, 84, 0.35)'
                            : '1px dashed var(--border-ink-mid)',
                          paddingTop: 12,
                        }}
                      >
                        Không giới hạn thời gian. Bạn luôn có quyền đổi lá khác mà không cần giải thích.
                      </p>
                    </div>
                  </article>

                  {(priv.isMyTurn || isHost) && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button type="button" className="btn btn-paper" onClick={() => onAction('skip_card')}>
                        <IconShuffle size={16} />
                        Câu khác nha
                      </button>
                      <button type="button" className="btn btn-pine" onClick={() => onAction('finish_turn')}>
                        <IconCheck size={16} />
                        {priv.isMyTurn ? 'Mình kể xong rồi' : 'Xác nhận xong lượt'}
                      </button>
                    </div>
                  )}

                  {isHost && (
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAction('close_session')}>
                      Khép lại buổi tâm sự
                    </button>
                  )}
                </div>
              )}

              {pub.phase === 'CLOSING' && (
                <div className="hoi-lantern-card">
                  <div className="hoi-lantern-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                    <h2 style={{ fontSize: 23, color: '#FAF5EC' }}>Một đêm trò chuyện thật ấm áp.</h2>
                    <p style={{ fontSize: 14, color: 'rgba(250, 245, 236, 0.82)' }}>
                      Nhóm đã cùng lắng nghe {pub.turnsShared} câu chuyện chưa từng kể.
                    </p>
                    <div style={{ textAlign: 'left' }}>
                      <PostGameActions
                        snapshot={snapshot}
                        currentGameId="untold-stories"
                        onBackToLobby={() => onHostControl('end_game')}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          );
        })()}

        {/* 07. MẬT MÃ ĐỒNG ĐỘI (Diễn tả lời/động tác — từ bí mật CHỈ hiện cho người diễn tả) */}
        {gameId === 'team-cipher' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: 'var(--pine-tint)',
                  border: pub.activeTeam === 'A' ? '2px solid var(--pine)' : '1px solid rgba(41, 76, 66, 0.35)',
                  boxShadow: pub.activeTeam === 'A' ? 'var(--shadow-print-sm)' : 'none',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--pine)' }}>ĐỘI THÔNG XANH</div>
                <div className="font-display" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>
                  {pub.scores.A}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {(pub.teamA as string[]).map((id) => playerMap.get(id)?.name).join(', ')}
                </div>
              </div>
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  backgroundColor: 'var(--terracotta-tint)',
                  border: pub.activeTeam === 'B' ? '2px solid var(--terracotta)' : '1px solid rgba(199, 107, 71, 0.35)',
                  boxShadow: pub.activeTeam === 'B' ? 'var(--shadow-print-sm)' : 'none',
                }}
              >
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--terracotta-dark)' }}>ĐỘI ĐẤT NUNG</div>
                <div className="font-display" style={{ fontSize: 26, fontWeight: 700, lineHeight: 1.15 }}>
                  {pub.scores.B}
                </div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
                  {(pub.teamB as string[]).map((id) => playerMap.get(id)?.name).join(', ')}
                </div>
              </div>
            </div>

            {pub.phase === 'TEAM_SETUP' && (
              <div style={{ display: 'grid', gap: 10 }}>
                <button type="button" className="btn btn-paper btn-block" onClick={() => onAction('switch_team')}>
                  Đổi sang đội kia (Bạn đang ở Đội {priv.myTeam === 'A' ? 'Thông Xanh' : 'Đất Nung'})
                </button>
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('begin_turns')}>
                    Chốt đội &amp; bắt đầu lượt 1
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'TURN_READY' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 12 }}>
                  <span className="stamp stamp-mustard">
                    Lượt {pub.turnNumber}/{pub.totalTurns} • {pub.mode === 'verbal' ? 'Diễn tả bằng lời' : 'Diễn tả bằng động tác'}
                  </span>
                  {playerMap.get(pub.describerId) && (
                    <PlayerAvatar avatarId={playerMap.get(pub.describerId)!.avatar} size={52} />
                  )}
                  <h2 style={{ fontSize: 22 }}>
                    Người diễn tả: {playerMap.get(pub.describerId)?.name}
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    {priv.isDescriber
                      ? 'Chỉ màn hình của bạn sẽ thấy từ khóa bí mật khi bấm bắt đầu!'
                      : 'Đội còn lại giữ yên lặng, đồng đội sẵn sàng đoán!'}
                  </p>
                  {(priv.isDescriber || isHost) && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('start_turn')}>
                      Bắt đầu lượt ({teamCipherTurnSec} giây)
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'DESCRIBING' && (
              <>
                {remainingSec !== null && (
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 16px',
                        borderRadius: 999,
                        backgroundColor: remainingSec <= 10 ? 'var(--terracotta-tint)' : 'var(--mustard-tint)',
                        color: remainingSec <= 10 ? 'var(--terracotta-dark)' : 'var(--ink-primary)',
                        border: '1.5px solid var(--border-ink-strong)',
                        fontWeight: 700,
                        fontSize: 16,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <IconClock size={17} />
                      {formatClock(remainingSec)}
                    </span>
                  </div>
                )}

                {priv.isDescriber && priv.currentWord ? (
                  <div style={{ display: 'grid', gap: 12 }}>
                    <div className="hoi-printed-card">
                      <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
                        <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                          {pub.mode === 'verbal' ? 'Nói mô tả — tránh từ cấm' : 'Chỉ dùng động tác'}
                        </span>
                        <div className="font-display" style={{ fontSize: 32, fontWeight: 700, lineHeight: 1.2 }}>
                          {priv.currentWord.word}
                        </div>
                        {pub.mode === 'verbal' && (
                          <div style={{ display: 'grid', gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                              KHÔNG ĐƯỢC NHẮC CÁC TỪ SAU
                            </span>
                            <div style={{ display: 'flex', justifyContent: 'center', flexWrap: 'wrap', gap: 6 }}>
                              {(priv.currentWord.forbidden as string[]).map((fw, i) => (
                                <span key={i} className="forbidden-chip">
                                  {fw}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-paper"
                        disabled={priv.skipsLeft <= 0 || pub.paused}
                        onClick={() => onAction('word_skip')}
                      >
                        Bỏ qua ({priv.skipsLeft})
                      </button>
                      <button
                        type="button"
                        className="btn btn-pine"
                        disabled={pub.paused}
                        onClick={() => onAction('word_correct')}
                      >
                        Đoán đúng (+1)
                      </button>
                    </div>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAction('end_turn')}>
                      Kết thúc lượt này
                    </button>
                  </div>
                ) : (
                  <div className="hoi-printed-card">
                    <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 10 }}>
                      {playerMap.get(pub.describerId) && (
                        <PlayerAvatar avatarId={playerMap.get(pub.describerId)!.avatar} size={50} />
                      )}
                      <span className="stamp stamp-ink">Đang diễn tả…</span>
                      <h2 style={{ fontSize: 22 }}>
                        {playerMap.get(pub.describerId)?.name} đang diễn tả từ bí mật!
                      </h2>
                      <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                        Đã đoán đúng trong lượt: <strong>{pub.correctInTurn}</strong> từ.
                      </p>
                      {isHost && (
                        <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('end_turn')}>
                          Hết giờ / Kết thúc lượt
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}

            {pub.phase === 'TURN_SUMMARY' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                  <h2 style={{ fontSize: 21 }}>Kết quả lượt {pub.turnNumber}</h2>
                  {(pub.turnResults as Array<{ word: string; status: string }>).length === 0 ? (
                    <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>Chưa có từ nào được ghi nhận trong lượt này.</p>
                  ) : (
                    (pub.turnResults as Array<{ word: string; status: string }>).map((r, i) => (
                      <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-ink)' }}>
                        <span style={{ fontWeight: 600 }}>{r.word}</span>
                        <span className={r.status === 'correct' ? 'stamp stamp-pine' : 'stamp stamp-ink'}>
                          {r.status === 'correct' ? 'Đúng' : 'Bỏ qua'}
                        </span>
                      </div>
                    ))
                  )}
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_team_turn')}>
                      {pub.turnNumber >= pub.totalTurns ? 'Công bố đội thắng' : 'Chuyển sang đội kia'}
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>Kết thúc trận đấu</span>
                  <h2 style={{ fontSize: 24 }}>
                    {pub.scores.A === pub.scores.B
                      ? 'Hai đội hòa nhau!'
                      : pub.scores.A > pub.scores.B
                        ? 'Đội Thông Xanh chiến thắng!'
                        : 'Đội Đất Nung chiến thắng!'}
                  </h2>
                  <div style={{ textAlign: 'left' }}>
                    <PostGameActions
                      snapshot={snapshot}
                      currentGameId="team-cipher"
                      awards={[
                        {
                          label: 'Đội dẫn đầu ván này',
                          playerName:
                            pub.scores.A === pub.scores.B
                              ? 'Cả 2 đội hòa nhau'
                              : pub.scores.A > pub.scores.B
                                ? 'Đội Thông Xanh'
                                : 'Đội Đất Nung',
                        },
                      ]}
                      onBackToLobby={() => onHostControl('end_game')}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* 08. KẺ LẠC QUẺ */}
        {gameId === 'odd-one-out' && (
          <>
            {/* Thẻ từ bí mật CẦM XUYÊN SUỐT VÁN CHƠI (chạm mở/che kín bất cứ lúc nào để không quên từ!) */}
            {pub.phase !== 'ROLE_REVEAL' && pub.phase !== 'GAME_OVER' && priv.isAlive && priv.secretWord && (
              <div
                style={{
                  backgroundColor: '#FFFFFF',
                  border: '1.5px solid #DEDCD3',
                  borderRadius: 16,
                  padding: '10px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                }}
              >
                <div style={{ display: 'grid', gap: 2, minWidth: 0 }}>
                  <span style={{ fontSize: 11.5, fontWeight: 700, color: '#68736C' }}>
                    TỪ KHÓA CỦA BẠN · {pub.category}
                  </span>
                  <span
                    className="font-display"
                    style={{
                      fontSize: 18,
                      fontWeight: 700,
                      color: '#203B32',
                      letterSpacing: hideSecret ? '0.16em' : 'normal',
                    }}
                  >
                    {hideSecret ? '••••••••' : priv.secretWord}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-paper btn-sm"
                  style={{ flexShrink: 0, minHeight: 38 }}
                  onClick={() => setHideSecret((v) => !v)}
                >
                  <IconEyeOff size={15} />
                  {hideSecret ? 'Xem từ' : 'Che lại'}
                </button>
              </div>
            )}

            {pub.phase === 'ROLE_REVEAL' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                    Chủ đề: {pub.category}
                  </span>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Thẻ từ này sẽ đi theo bạn suốt cả ván (có nút che lại tránh nhìn trộm). Ngay cả Kẻ lạc quẻ cũng không biết mình có lạc quẻ hay không!
                  </p>
                  <div
                    style={{
                      padding: '22px 14px',
                      borderRadius: 14,
                      backgroundColor: 'var(--bg-paper-deep)',
                      border: '1.25px dashed var(--border-ink-strong)',
                    }}
                  >
                    <div className="font-display" style={{ fontSize: 30, fontWeight: 700 }}>
                      {hideSecret ? '••••••••' : priv.secretWord ?? 'Đang theo dõi'}
                    </div>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHideSecret((v) => !v)}>
                    <IconEyeOff size={16} />
                    {hideSecret ? 'Hiện lại từ của tôi' : 'Che màn hình tránh nhìn trộm'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-pine btn-block"
                    disabled={priv.hasAcked}
                    onClick={() => onAction('ack_word')}
                  >
                    {priv.hasAcked
                      ? `Đã sẵn sàng (${pub.ackedIds.length}/${pub.aliveIds.length} người)`
                      : 'Tôi đã cầm thẻ từ'}
                  </button>
                </div>
              </div>
            )}

            {pub.phase === 'DESCRIBING' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 12 }}>
                  <span className="stamp stamp-pine">
                    Đợt #{pub.roundNumber} · Lượt nói vòng {(pub.speakCycleCount ?? 0) + 1}
                  </span>
                  {pub.lastConsensusNote && (
                    <p
                      role="status"
                      style={{
                        fontSize: 13,
                        color: '#285847',
                        background: '#EAF2EC',
                        padding: '7px 12px',
                        borderRadius: 12,
                        fontWeight: 600,
                      }}
                    >
                      {pub.lastConsensusNote}
                    </p>
                  )}
                  {playerMap.get(pub.currentSpeakerId) && (
                    <PlayerAvatar avatarId={playerMap.get(pub.currentSpeakerId)!.avatar} size={54} />
                  )}
                  <h2 style={{ fontSize: 22 }}>
                    Lượt nói: {playerMap.get(pub.currentSpeakerId)?.name}
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Nói 1 cụm từ ngắn mô tả từ khóa của bạn. Cả hội có thể nói nhiều vòng cho tới khi muốn biểu quyết vào phòng Vote!
                  </p>
                  {(pub.currentSpeakerId === snapshot.me.playerId || isHost) && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('finish_describe')}>
                      {pub.currentSpeakerId === snapshot.me.playerId ? 'Đã nói xong lượt này' : 'Chủ phòng xác nhận xong lượt'}
                    </button>
                  )}
                  {(priv.isAlive || isHost) && (
                    <button
                      type="button"
                      className="btn btn-paper btn-block"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('propose_vote')}
                    >
                      Biểu quyết vào phòng Vote
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'VOTE_CONSENSUS' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                    Biểu quyết vào phòng Vote
                  </span>
                  <h2 style={{ fontSize: 21 }}>
                    {playerMap.get(pub.voteCallProposerId)?.name ?? 'Một bạn'} đề xuất mở phòng Vote!
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Mọi người có đồng ý vào phòng bỏ phiếu loại ngay bây giờ không? (Cần đa số đồng ý mới vào Vote; nếu hòa hoặc không đồng ý sẽ nói tiếp!)
                  </p>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: '#203B32' }}>
                    Đã biểu quyết: {pub.consensusVotedIds?.length ?? 0}/{pub.aliveIds.length} · Đồng ý: {pub.consensusYes ?? 0} · Nói tiếp: {pub.consensusNo ?? 0}
                  </div>
                  {priv.isAlive ? (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className={priv.myConsensusVote === 'yes' ? 'btn btn-coral' : 'btn btn-pine'}
                        disabled={busy || pub.paused}
                        onClick={() => onAction('vote_consensus', { agree: true })}
                      >
                        <IconCheck size={16} />
                        {priv.myConsensusVote === 'yes' ? 'Đã chọn Đồng ý' : 'Đồng ý vào Vote'}
                      </button>
                      <button
                        type="button"
                        className={priv.myConsensusVote === 'no' ? 'btn btn-coral' : 'btn btn-paper'}
                        disabled={busy || pub.paused}
                        onClick={() => onAction('vote_consensus', { agree: false })}
                      >
                        {priv.myConsensusVote === 'no' ? 'Đã chọn Nói tiếp' : 'Chưa, nói tiếp'}
                      </button>
                    </div>
                  ) : (
                    <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                      Đang chờ những người còn lại biểu quyết…
                    </p>
                  )}
                  {isHost && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => onAction('finalize_consensus')}
                    >
                      Chủ phòng chốt biểu quyết ngay
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'VOTING' && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner">
                    <h2 style={{ fontSize: 20 }}>Phòng Vote tìm Kẻ lạc quẻ</h2>
                    <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                      Đã bỏ phiếu: {pub.votedPlayerIds.length}/{pub.aliveIds.length} người · Nếu phiếu <strong>Không vote</strong> bằng hoặc nhiều hơn phiếu loại thì chơi tiếp!
                    </p>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {(pub.aliveIds as string[])
                    .filter((id) => id !== snapshot.me.playerId)
                    .map((id) => {
                      const p = playerMap.get(id);
                      if (!p) return null;
                      const picked = priv.myVoteTargetId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          disabled={!priv.isAlive || pub.paused}
                          onClick={() => onAction('vote_suspect', { targetId: id })}
                          style={{
                            padding: '10px 12px',
                            borderRadius: 12,
                            border: picked ? '1.75px solid var(--terracotta)' : '1px solid var(--border-ink-mid)',
                            backgroundColor: picked ? 'var(--terracotta-tint)' : 'var(--bg-card)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            fontWeight: 600,
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <PlayerAvatar avatarId={p.avatar} size={32} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14 }}>
                              {p.name}
                            </span>
                          </span>
                          {picked && <IconCheck size={16} color="var(--terracotta-dark)" />}
                        </button>
                      );
                    })}
                </div>
                {/* Nút phiếu Không vote (Bỏ qua) */}
                {priv.isAlive && (
                  <button
                    type="button"
                    disabled={pub.paused}
                    onClick={() => onAction('vote_suspect', { targetId: 'skip' })}
                    style={{
                      minHeight: 46,
                      padding: '10px 14px',
                      borderRadius: 12,
                      border: priv.myVoteTargetId === 'skip' ? '2px solid #285847' : '1px solid var(--border-ink-mid)',
                      backgroundColor: priv.myVoteTargetId === 'skip' ? '#EAF2EC' : '#FFFFFF',
                      color: '#203B32',
                      fontWeight: 700,
                      fontSize: 14.5,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      cursor: 'pointer',
                    }}
                  >
                    {priv.myVoteTargetId === 'skip' && <IconCheck size={16} color="#285847" />}
                    Không vote ai (Bỏ qua)
                  </button>
                )}
                {isHost && (
                  <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_vote')}>
                    Chốt phiếu ngay
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'ELIMINATION' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                  <h2 style={{ fontSize: 22 }}>
                    {pub.lastEliminatedId
                      ? `${playerMap.get(pub.lastEliminatedId)?.name} bị loại!`
                      : pub.lastVoteSummary?.reason === 'skip_wins_or_tie'
                        ? 'Không vote bằng/hơn phiếu loại — chưa ai bị loại!'
                        : 'Phiếu hòa — chưa ai bị loại!'}
                  </h2>
                  {pub.lastVoteSummary && (
                    <p style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                      Phiếu loại cao nhất: <strong>{pub.lastVoteSummary.maxPlayerVotes}</strong> · Phiếu Không vote:{' '}
                      <strong>{pub.lastVoteSummary.skipCount}</strong>
                    </p>
                  )}
                  {pub.lastEliminatedId && (
                    <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                      Người này <strong>{pub.lastEliminatedWasImpostor ? 'LÀ Kẻ lạc quẻ' : 'KHÔNG phải Kẻ lạc quẻ'}</strong>. Trò chơi vẫn tiếp tục!
                    </p>
                  )}
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_cycle')}>
                      Tiếp tục vòng nói mới
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>Kết thúc ván</span>
                  <h2 style={{ fontSize: 24 }}>
                    {pub.winner === 'civilians' ? 'Dân thường chiến thắng!' : 'Kẻ lạc quẻ chiến thắng!'}
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Từ dân thường: <strong>{pub.revealedPair?.civilian}</strong> • Từ kẻ lạc quẻ:{' '}
                    <strong>{pub.revealedPair?.impostor}</strong>
                  </p>
                  <p style={{ fontSize: 14 }}>
                    Kẻ lạc quẻ:{' '}
                    <strong>
                      {(pub.revealedImpostorIds as string[])?.map((id) => playerMap.get(id)?.name).join(', ')}
                    </strong>
                  </p>
                  <div style={{ textAlign: 'left' }}>
                    <PostGameActions
                      snapshot={snapshot}
                      currentGameId="odd-one-out"
                      awards={[
                        {
                          label: 'Phe chiến thắng',
                          playerName: pub.winner === 'civilians' ? 'Dân thường' : 'Kẻ lạc quẻ',
                        },
                      ]}
                      onBackToLobby={() => onHostControl('end_game')}
                    />
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {/* 10. NHIỆM VỤ CHUYẾN ĐI */}
        {gameId === 'trip-missions' && (
          <>
            {pub.phase === 'ACTIVE_TRIP' && (
              <div style={{ display: 'grid', gap: 14 }}>
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="stamp stamp-mustard">Nhiệm vụ bí mật của bạn</span>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setHideSecret((v) => !v)}>
                        <IconEyeOff size={15} /> {hideSecret ? 'Hiện' : 'Che'}
                      </button>
                    </div>

                    <div style={{ display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: 'var(--ink-secondary)' }}>
                        <span>Tiến độ bí mật cả nhóm</span>
                        <strong>{pub.reportedDoneCount}/{pub.totalMissions}</strong>
                      </div>
                      <div className="hoi-progress-track">
                        <div
                          className="hoi-progress-fill mustard"
                          style={{
                            width: `${Math.min(100, (pub.reportedDoneCount / Math.max(1, pub.totalMissions)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>

                    {(priv.myMissions as Array<{ id: string; text: string; done: boolean }>).map((m, idx) => (
                      <div
                        key={m.id}
                        style={{
                          padding: 14,
                          borderRadius: 12,
                          backgroundColor: m.done ? 'var(--pine-tint)' : 'var(--bg-paper-warm)',
                          border: m.done ? '1.5px solid var(--pine)' : '1px dashed var(--border-ink-strong)',
                          display: 'grid',
                          gap: 10,
                        }}
                      >
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)', letterSpacing: '0.06em' }}>
                          MẬT LỆNH #{idx + 1}
                        </div>
                        <p className="font-display" style={{ fontSize: 17.5, fontWeight: 600, lineHeight: 1.4 }}>
                          {hideSecret ? '••••••••••••••••••••••' : m.text}
                        </p>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button
                            type="button"
                            className={`btn btn-sm ${m.done ? 'btn-paper' : 'btn-pine'}`}
                            style={{ flex: 1 }}
                            onClick={() => onAction('mark_mission_done', { missionId: m.id })}
                          >
                            <IconCheck size={15} />
                            {m.done ? 'Đã báo hoàn thành' : 'Báo đã hoàn thành'}
                          </button>
                          {!m.done && priv.rerollsLeft > 0 && (
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              onClick={() => onAction('reroll_mission', { missionId: m.id })}
                            >
                              Đổi ({priv.rerollsLeft})
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {isHost && (
                  <button type="button" className="btn btn-terracotta btn-block" onClick={() => onAction('start_reveal')}>
                    Khui nhiệm vụ thôi
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'REVEAL_AND_VERIFY' && pub.currentRevealPlayerId && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-pine" style={{ justifySelf: 'start' }}>Khui nhiệm vụ</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {playerMap.get(pub.currentRevealPlayerId) && (
                      <PlayerAvatar avatarId={playerMap.get(pub.currentRevealPlayerId)!.avatar} size={40} />
                    )}
                    <h2 style={{ fontSize: 21 }}>
                      Nhiệm vụ của {playerMap.get(pub.currentRevealPlayerId)?.name}
                    </h2>
                  </div>
                  {(pub.currentRevealMissions as Array<{ id: string; text: string; done: boolean }>).map((m) => (
                    <div key={m.id} style={{ padding: 12, borderRadius: 10, backgroundColor: 'var(--bg-paper-warm)', border: '1px solid var(--border-ink)' }}>
                      <p style={{ fontSize: 15, fontWeight: 500 }}>{m.text}</p>
                      <span style={{ fontSize: 12.5, color: m.done ? 'var(--pine)' : 'var(--ink-muted)', fontWeight: 700 }}>
                        {m.done ? 'Đã báo hoàn thành' : 'Chưa hoàn thành'}
                      </span>
                    </div>
                  ))}
                  {pub.currentRevealPlayerId !== snapshot.me.playerId && (
                    <button
                      type="button"
                      className="btn btn-pine btn-block"
                      disabled={priv.hasVerifiedCurrent}
                      onClick={() => onAction('verify_player')}
                    >
                      {priv.hasVerifiedCurrent
                        ? `Đã xác nhận (${pub.currentRevealVerifiers.length} người)`
                        : 'Xác nhận hoàn thành thuyết phục!'}
                    </button>
                  )}
                  {isHost && (
                    <button type="button" className="btn btn-paper btn-block" onClick={() => onAction('next_reveal')}>
                      Mở người tiếp theo
                    </button>
                  )}
                </div>
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                  <h2 style={{ fontSize: 23, textAlign: 'center' }}>Kỷ niệm Nhiệm vụ chuyến đi</h2>
                  {(pub.finalSummary as Array<{ playerId: string; missions: Array<{ done: boolean }>; verifiersCount: number }>)?.map((row) => (
                    <div key={row.playerId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-ink)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                        {playerMap.get(row.playerId) && (
                          <PlayerAvatar avatarId={playerMap.get(row.playerId)!.avatar} size={30} />
                        )}
                        {playerMap.get(row.playerId)?.name}
                      </span>
                      <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        Xong {row.missions.filter((m) => m.done).length}/{row.missions.length} • {row.verifiersCount} xác nhận
                      </span>
                    </div>
                  ))}
                  <PostGameActions
                    snapshot={snapshot}
                    currentGameId="trip-missions"
                    onBackToLobby={() => onHostControl('end_game')}
                  />
                </div>
              </div>
            )}
          </>
        )}
      </BoardTableShell>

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
              {pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng ván chơi'}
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
