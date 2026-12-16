import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import {
  IconCheck,
  IconClock,
  IconClose,
  IconEyeOff,
  IconPause,
  IconShuffle,
  IconSkip,
} from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface SecretGameProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const cardStyle: React.CSSProperties = {
  backgroundColor: 'var(--bg-card)',
  border: '1.5px solid var(--border-ink-strong)',
  borderRadius: 'var(--radius-lg)',
  boxShadow: 'var(--shadow-card)',
  padding: '20px 18px',
};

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
  const [hideSecret, setHideSecret] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const endsAt = (snapshot.game?.public as Record<string, any> | undefined)?.endsAt as number | null | undefined;
  const isPaused = Boolean((snapshot.game?.public as Record<string, any> | undefined)?.paused);
  const phaseKey = (snapshot.game?.public as Record<string, any> | undefined)?.phase as string | undefined;

  useEffect(() => {
    setHideSecret(false);
  }, [phaseKey]);

  useEffect(() => {
    if (!endsAt || isPaused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [endsAt, isPaused]);

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as string;
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const clockOffset = useMemo(
    () => snapshot.serverTime - Date.now(),
    [snapshot.serverTime, snapshot.version]
  );
  const remainingSec =
    pub.paused && typeof pub.pausedRemainingMs === 'number'
      ? Math.max(0, Math.ceil(pub.pausedRemainingMs / 1000))
      : pub.endsAt
        ? Math.max(0, Math.ceil((pub.endsAt - (nowMs + clockOffset)) / 1000))
        : null;

  const gameTitleMap: Record<string, string> = {
    'anonymous-box': 'Hộp thư giấu tên',
    'untold-stories': 'Chuyện chưa từng kể',
    'team-cipher': 'Mật mã đồng đội',
    'odd-one-out': 'Kẻ lạc quẻ',
    'trip-missions': 'Nhiệm vụ chuyến đi',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100dvh' }}>
      <header
        style={{
          padding: '12px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-ink)',
        }}
      >
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
            PHÒNG {snapshot.room.code}
          </div>
          <h1 style={{ fontSize: 18, fontWeight: 700 }}>{gameTitleMap[gameId] ?? gameId}</h1>
        </div>
        {isHost && (
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => hostMenuRef.current?.showModal()}
          >
            <IconPause size={15} />
            Điều khiển
          </button>
        )}
      </header>

      {pub.paused && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--terracotta-tint)',
            borderBottom: '1px solid var(--border-ink)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--terracotta-dark)',
          }}
        >
          <span>Ván chơi đang tạm dừng</span>
          {isHost && (
            <button type="button" className="btn btn-pine btn-sm" onClick={() => onHostControl('resume')}>
              Tiếp tục
            </button>
          )}
        </div>
      )}

      <main style={{ flex: 1, padding: '18px 16px 28px', display: 'grid', gap: 16, alignContent: 'start' }}>
        {/* 05. HỘP THƯ GIẤU TÊN (Tâm sự — Không bảng xếp hạng, có bỏ qua) */}
        {gameId === 'anonymous-box' && (
          <>
            {pub.phase === 'COMPOSING' && (
              <form
                style={{ ...cardStyle, display: 'grid', gap: 12 }}
                onSubmit={(e) => {
                  e.preventDefault();
                  onAction('submit_note', { content: noteContent, targetName: noteTarget });
                  setNoteContent('');
                  setNoteTarget('');
                }}
              >
                <span className="stamp stamp-pine">Ẩn danh hoàn toàn • Không xếp hạng</span>
                <h2 style={{ fontSize: 21 }}>Gửi lá thư vào hòm chung</h2>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Hòm thư hiện có <strong>{pub.totalNotes}</strong> lá (bạn đã gửi {priv.myNotesCount}/3).
                </p>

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
                    placeholder={pub.suggestions?.[0] ?? 'Viết điều bạn muốn gửi…'}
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
              </form>
            )}

            {pub.phase === 'READING' && pub.currentNote && (
              <div style={{ display: 'grid', gap: 14 }}>
                <article style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                    <span className="stamp stamp-pine">
                      Lá thư {pub.currentIndex + 1}/{pub.totalNotes}
                    </span>
                    <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                      Gửi tới: <strong>{pub.currentNote.targetName ?? 'Cả nhóm'}</strong>
                    </span>
                  </div>
                  <p className="font-display" style={{ fontSize: 23, lineHeight: 1.42, fontWeight: 600 }}>
                    “{pub.currentNote.content}”
                  </p>
                </article>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button type="button" className="btn btn-ghost" onClick={() => onAction('skip_note')}>
                    <IconSkip size={16} />
                    Bỏ qua êm ái
                  </button>
                  <button type="button" className="btn btn-pine" onClick={() => onAction('next_note')}>
                    Lá tiếp theo
                  </button>
                </div>
              </div>
            )}

            {pub.phase === 'CLOSING' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>Khép lại hòm thư</span>
                <h2 style={{ fontSize: 23 }}>Cảm ơn cả nhóm đã lắng nghe nhau.</h2>
                <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                  Hôm nay có {pub.totalNotes} lá thư được gửi đi — không điểm số, chỉ có sự gần gũi ở lại.
                </p>
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh phòng
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* 06. CHUYỆN CHƯA TỪNG KỂ (Tâm sự — Không điểm số, không đồng hồ, luôn có bỏ qua) */}
        {gameId === 'untold-stories' && (
          <>
            {pub.phase === 'STORY_TURN' && pub.currentCard && (
              <div style={{ display: 'grid', gap: 14 }}>
                {isHost && (
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {[1, 2, 3].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => onAction('set_layer', { layer: l })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: 10,
                          fontSize: 12.5,
                          fontWeight: 600,
                          border: pub.layer === l ? '1.5px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: pub.layer === l ? 'var(--pine-tint)' : 'var(--bg-card)',
                        }}
                      >
                        Tầng {l}
                      </button>
                    ))}
                  </div>
                )}

                <article style={cardStyle}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                    <span className="stamp stamp-pine">{pub.currentCard.layerLabel}</span>
                    <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                      Lượt: <strong>{playerMap.get(pub.activePlayerId)?.name}</strong>
                    </span>
                  </div>
                  <p className="font-display" style={{ fontSize: 23, lineHeight: 1.42, fontWeight: 600 }}>
                    “{pub.currentCard.prompt}”
                  </p>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 14 }}>
                    Không giới hạn thời gian. Bạn luôn có quyền đổi lá khác mà không cần giải thích.
                  </p>
                </article>

                {(priv.isMyTurn || isHost) && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button type="button" className="btn btn-paper" onClick={() => onAction('skip_card')}>
                      <IconShuffle size={16} />
                      Đổi lá / Bỏ qua
                    </button>
                    <button type="button" className="btn btn-pine" onClick={() => onAction('finish_turn')}>
                      <IconCheck size={16} />
                      Xong chia sẻ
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
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 23 }}>Một đêm trò chuyện thật ấm áp.</h2>
                <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                  Nhóm đã cùng lắng nghe {pub.turnsShared} câu chuyện chưa từng kể.
                </p>
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh phòng
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* 07. MẬT MÃ ĐỒNG ĐỘI (Diễn tả bằng lời / động tác — từ bí mật CHỈ hiện cho người diễn tả) */}
        {gameId === 'team-cipher' && (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--pine-tint)', border: '1px solid var(--pine)' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--pine)' }}>ĐỘI THÔNG XANH</div>
                <div className="font-display" style={{ fontSize: 24, fontWeight: 700 }}>{pub.scores.A} điểm</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                  {(pub.teamA as string[]).map((id) => playerMap.get(id)?.name).join(', ')}
                </div>
              </div>
              <div style={{ padding: 12, borderRadius: 12, backgroundColor: 'var(--terracotta-tint)', border: '1px solid var(--terracotta)' }}>
                <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--terracotta-dark)' }}>ĐỘI ĐẤT NUNG</div>
                <div className="font-display" style={{ fontSize: 24, fontWeight: 700 }}>{pub.scores.B} điểm</div>
                <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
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
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                  Lượt {pub.turnNumber}/{pub.totalTurns} • {pub.mode === 'verbal' ? 'Diễn tả bằng lời' : 'Diễn tả bằng động tác'}
                </span>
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
                    Bắt đầu lượt (60 giây)
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'DESCRIBING' && (
              <>
                {remainingSec !== null && (
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '6px 14px',
                        borderRadius: 999,
                        backgroundColor: remainingSec <= 10 ? 'var(--terracotta-tint)' : 'var(--mustard-tint)',
                        border: '1.25px solid var(--border-ink-strong)',
                        fontWeight: 700,
                        fontSize: 15,
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      <IconClock size={16} />
                      00:{String(remainingSec).padStart(2, '0')}
                    </span>
                  </div>
                )}
                {priv.isDescriber && priv.currentWord ? (
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ ...cardStyle, textAlign: 'center' }}>
                    <span className="stamp stamp-terracotta">
                      {pub.mode === 'verbal' ? 'Nói mô tả (tránh từ cấm)' : 'Chỉ dùng động tác'}
                    </span>
                    <div className="font-display" style={{ fontSize: 30, fontWeight: 700, margin: '16px 0 10px' }}>
                      {priv.currentWord.word}
                    </div>
                    {pub.mode === 'verbal' && (
                      <div style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                        Từ cấm: {(priv.currentWord.forbidden as string[]).join(' • ')}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-paper"
                      disabled={priv.skipsLeft <= 0}
                      onClick={() => onAction('word_skip')}
                    >
                      Bỏ qua ({priv.skipsLeft})
                    </button>
                    <button type="button" className="btn btn-pine" onClick={() => onAction('word_correct')}>
                      Đoán đúng (+1)
                    </button>
                  </div>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => onAction('end_turn')}>
                    Kết thúc lượt này
                  </button>
                </div>
              ) : (
                <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 10 }}>
                  <span className="stamp stamp-ink" style={{ margin: '0 auto' }}>Đang diễn tả…</span>
                  <h2 style={{ fontSize: 22 }}>
                    {playerMap.get(pub.describerId)?.name} đang diễn tả từ bí mật!
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                    Đã đoán đúng trong lượt: <strong>{pub.correctInTurn}</strong> từ.
                  </p>
                  {isHost && (
                    <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('end_turn')}>
                      Hết giờ / Kết thúc lượt
                    </button>
                  )}
                </div>
              )}
              </>
            )}

            {pub.phase === 'TURN_SUMMARY' && (
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 21 }}>Kết quả lượt {pub.turnNumber}</h2>
                {(pub.turnResults as Array<{ word: string; status: string }>).map((r, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid var(--border-ink)' }}>
                    <span>{r.word}</span>
                    <span className={r.status === 'correct' ? 'stamp stamp-pine' : 'stamp stamp-ink'}>
                      {r.status === 'correct' ? 'Đúng' : 'Bỏ qua'}
                    </span>
                  </div>
                ))}
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_team_turn')}>
                    {pub.turnNumber >= pub.totalTurns ? 'Công bố đội thắng' : 'Chuyển sang đội kia'}
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 24 }}>
                  {pub.scores.A === pub.scores.B
                    ? 'Hai đội hòa nhau!'
                    : pub.scores.A > pub.scores.B
                      ? 'Đội Thông Xanh chiến thắng!'
                      : 'Đội Đất Nung chiến thắng!'}
                </h2>
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh phòng
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* 08. KẺ LẠC QUẺ (Từ khóa bí mật từng người, không gửi cờ isImpostor) */}
        {gameId === 'odd-one-out' && (
          <>
            {pub.phase === 'ROLE_REVEAL' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 14 }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                  Chủ đề: {pub.category}
                </span>
                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                  Giữ bí mật từ khóa của riêng bạn. Ngay cả Kẻ lạc quẻ cũng không biết mình có lạc quẻ hay không!
                </p>
                <div
                  style={{
                    padding: '20px 14px',
                    borderRadius: 14,
                    backgroundColor: 'var(--bg-paper-deep)',
                    border: '1.25px dashed var(--border-ink-strong)',
                  }}
                >
                  <div className="font-display" style={{ fontSize: 28, fontWeight: 700 }}>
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
                    ? `Đã nhớ (${pub.ackedIds.length}/${pub.aliveIds.length} người)`
                    : 'Tôi đã nhớ từ khóa'}
                </button>
              </div>
            )}

            {pub.phase === 'DESCRIBING' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>Vòng mô tả #{pub.roundNumber}</span>
                <h2 style={{ fontSize: 22 }}>
                  Lượt mô tả: {playerMap.get(pub.currentSpeakerId)?.name}
                </h2>
                <p style={{ fontSize: 14, color: 'var(--ink-secondary)' }}>
                  Nói 1 cụm từ ngắn mô tả từ khóa của bạn mà không làm lộ quá rõ.
                </p>
                {(pub.currentSpeakerId === snapshot.me.playerId || isHost) && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('finish_describe')}>
                    Đã mô tả xong
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'VOTING' && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={cardStyle}>
                  <h2 style={{ fontSize: 20 }}>Bỏ phiếu tìm Kẻ lạc quẻ</h2>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                    Đã bỏ phiếu: {pub.votedPlayerIds.length}/{pub.aliveIds.length}
                  </p>
                </div>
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
                        disabled={!priv.isAlive}
                        onClick={() => onAction('vote_suspect', { targetId: id })}
                        style={{
                          padding: '10px 14px',
                          borderRadius: 12,
                          border: picked ? '1.75px solid var(--terracotta)' : '1px solid var(--border-ink-mid)',
                          backgroundColor: picked ? 'var(--terracotta-tint)' : 'var(--bg-card)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontWeight: 600,
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <PlayerAvatar avatarId={p.avatar} size={34} />
                          {p.name}
                        </span>
                        {picked && <IconCheck size={18} color="var(--terracotta-dark)" />}
                      </button>
                    );
                  })}
                {isHost && (
                  <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_vote')}>
                    Chốt phiếu ngay
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'ELIMINATION' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 22 }}>
                  {pub.lastEliminatedId
                    ? `${playerMap.get(pub.lastEliminatedId)?.name} bị loại!`
                    : 'Phiếu hòa — chưa ai bị loại!'}
                </h2>
                {pub.lastEliminatedId && (
                  <p style={{ fontSize: 14.5, color: 'var(--ink-secondary)' }}>
                    Người này <strong>{pub.lastEliminatedWasImpostor ? 'LÀ Kẻ lạc quẻ' : 'KHÔNG phải Kẻ lạc quẻ'}</strong>. Trò chơi vẫn tiếp tục!
                  </p>
                )}
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_cycle')}>
                    Vào vòng mô tả tiếp theo
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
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
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh phòng
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* 10. NHIỆM VỤ CHUYẾN ĐI (Nhiệm vụ cá nhân bí mật suốt buổi) */}
        {gameId === 'trip-missions' && (
          <>
            {pub.phase === 'ACTIVE_TRIP' && (
              <div style={{ display: 'grid', gap: 14 }}>
                <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="stamp stamp-mustard">Nhiệm vụ bí mật của bạn</span>
                    <button type="button" className="btn-ghost btn-sm" onClick={() => setHideSecret((v) => !v)}>
                      <IconEyeOff size={15} /> {hideSecret ? 'Hiện' : 'Che'}
                    </button>
                  </div>

                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Tiến độ ẩn danh cả nhóm: <strong>{pub.reportedDoneCount}/{pub.totalMissions}</strong> nhiệm vụ đã báo xong.
                  </p>

                  {(priv.myMissions as Array<{ id: string; text: string; done: boolean }>).map((m, idx) => (
                    <div
                      key={m.id}
                      style={{
                        padding: 14,
                        borderRadius: 12,
                        backgroundColor: m.done ? 'var(--pine-tint)' : 'var(--bg-paper-warm)',
                        border: '1px solid var(--border-ink-mid)',
                        display: 'grid',
                        gap: 10,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                        NHIỆM VỤ #{idx + 1}
                      </div>
                      <p className="font-display" style={{ fontSize: 17, fontWeight: 600 }}>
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

                {isHost && (
                  <button type="button" className="btn btn-terracotta btn-block" onClick={() => onAction('start_reveal')}>
                    Tổng kết chuyến đi &amp; mở nhiệm vụ
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'REVEAL_AND_VERIFY' && pub.currentRevealPlayerId && (
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <span className="stamp stamp-pine">Lật mở nhiệm vụ</span>
                <h2 style={{ fontSize: 21 }}>
                  Nhiệm vụ của {playerMap.get(pub.currentRevealPlayerId)?.name}
                </h2>
                {(pub.currentRevealMissions as Array<{ id: string; text: string; done: boolean }>).map((m) => (
                  <div key={m.id} style={{ padding: 12, borderRadius: 10, backgroundColor: 'var(--bg-paper-warm)', border: '1px solid var(--border-ink)' }}>
                    <p style={{ fontSize: 15, fontWeight: 500 }}>{m.text}</p>
                    <span style={{ fontSize: 12.5, color: m.done ? 'var(--pine)' : 'var(--ink-muted)', fontWeight: 600 }}>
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
            )}

            {pub.phase === 'GAME_OVER' && (
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 23, textAlign: 'center' }}>Kỷ niệm Nhiệm vụ chuyến đi</h2>
                {(pub.finalSummary as Array<{ playerId: string; missions: Array<{ done: boolean }>; verifiersCount: number }>)?.map((row) => (
                  <div key={row.playerId} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-ink)' }}>
                    <span style={{ fontWeight: 600 }}>{playerMap.get(row.playerId)?.name}</span>
                    <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                      Xong {row.missions.filter((m) => m.done).length}/{row.missions.length} • {row.verifiersCount} xác nhận
                    </span>
                  </div>
                ))}
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh phòng
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {errorMessage && (
          <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600, textAlign: 'center' }}>
            {errorMessage}
          </p>
        )}
      </main>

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
    </div>
  );
};
