import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { GameGuideButton } from '../components/GameGuideModal';
import { GamePosterBanner } from '../components/PosterFlourishes';
import {
  BrassCompassMedallion,
  HeartNightStage,
  HeartWaxSeal,
  SecretMapStage,
} from '../components/ArtStages';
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
  const [hideSecret, setHideSecret] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const endsAt = (snapshot.game?.public as Record<string, any> | undefined)?.endsAt as
    | number
    | null
    | undefined;
  const isPaused = Boolean((snapshot.game?.public as Record<string, any> | undefined)?.paused);
  const phaseKey = (snapshot.game?.public as Record<string, any> | undefined)?.phase as
    | string
    | undefined;

  useEffect(() => {
    setHideSecret(false);
  }, [phaseKey]);

  useEffect(() => {
    if (!endsAt || isPaused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [endsAt, isPaused]);

  const clockOffset = useMemo(
    () => snapshot.serverTime - Date.now(),
    [snapshot.serverTime, snapshot.version]
  );

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as string;
  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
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
          padding: '12px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          borderBottom: '1px solid var(--border-ink)',
          backgroundColor: 'var(--bg-paper)',
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--ink-muted)', letterSpacing: '0.04em' }}>
            PHÒNG {snapshot.room.code}
          </div>
          <h1 style={{ fontSize: 17, fontWeight: 700, lineHeight: 1.25 }}>
            {gameTitleMap[gameId] ?? gameId}
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <GameGuideButton gameId={gameId as GameId} />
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
        </div>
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

      <main className="hoi-game-stage" style={{ flex: 1, padding: '18px 16px 28px', display: 'grid', gap: 16, alignContent: 'start' }}>
        <GamePosterBanner
          mood={gameId === 'anonymous-box' || gameId === 'untold-stories' ? 'heart' : 'secret'}
          title={
            gameId === 'anonymous-box'
              ? 'Hộp thư giấu tên'
              : gameId === 'untold-stories'
                ? 'Chuyện chưa từng kể'
                : gameId === 'team-cipher'
                  ? 'Mật mã đồng đội'
                  : gameId === 'odd-one-out'
                    ? 'Kẻ lạc quẻ'
                    : 'Nhiệm vụ chuyến đi'
          }
          subtitle={
            gameId === 'anonymous-box'
              ? 'Những lời chưa kịp nói gửi vào hòm chung — không tên tác giả, không xếp hạng.'
              : gameId === 'untold-stories'
                ? 'Ngồi lại quanh đèn bão, mở từng tầng chuyện cũ và lắng nghe nhau.'
                : gameId === 'team-cipher'
                  ? 'Diễn tả thật nhanh trong 60 giây — tuyệt đối đừng chạm từ cấm!'
                  : gameId === 'odd-one-out'
                    ? 'Mỗi người một từ khóa riêng — tìm ra kẻ đang lạc quẻ giữa bàn.'
                    : 'Mật lệnh bí mật chạy xuyên suốt chuyến đi — giữ kín đến phút chót.'
          }
        />

        {(gameId === 'anonymous-box' || gameId === 'untold-stories') ? (
          <HeartNightStage>
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: -8 }}>
              <HeartWaxSeal size={36} />
            </div>
        {/* 05. HỘP THƯ GIẤU TÊN (Tâm sự — Không bảng xếp hạng, có bỏ qua, dấu sáp) */}
        {gameId === 'anonymous-box' && (
          <>
            {pub.phase === 'COMPOSING' && (
              <form
                className="hoi-printed-card"
                onSubmit={async (e) => {
                  e.preventDefault();
                  const ok = await onAction('submit_note', { content: noteContent, targetName: noteTarget });
                  // Chỉ xóa bản nháp khi máy chủ xác nhận đã lưu lá thư thành công
                  if (ok) {
                    setNoteContent('');
                    setNoteTarget('');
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

                  <h2 style={{ fontSize: 21 }}>Gửi lá thư vào hòm chung</h2>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Bạn đã gửi <strong>{priv.myNotesCount}/3</strong> lá. Người đọc sẽ không bao giờ biết ai viết.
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
                <article className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 14 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="stamp stamp-pine">
                        Lá thư {pub.currentIndex + 1}/{pub.totalNotes}
                      </span>
                      {/* Dấu sáp phong bì nhỏ */}
                      <span
                        aria-hidden="true"
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: '50%',
                          backgroundColor: 'var(--terracotta)',
                          border: '1.5px solid var(--border-ink-strong)',
                          display: 'grid',
                          placeItems: 'center',
                        }}
                      >
                        <span style={{ width: 10, height: 10, borderRadius: '50%', backgroundColor: 'var(--mustard)' }} />
                      </span>
                    </div>

                    <div style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>
                      Gửi tới: <strong style={{ color: 'var(--ink-primary)' }}>{pub.currentNote.targetName ?? 'Cả nhóm'}</strong>
                    </div>

                    <p className="font-display" style={{ fontSize: 23, lineHeight: 1.44, fontWeight: 600, padding: '6px 0' }}>
                      “{pub.currentNote.content}”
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
                          Bỏ qua êm ái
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
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                      Về sảnh phòng
                    </button>
                  )}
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
                <div className="hoi-lantern-card">
                  <div className="hoi-lantern-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
                    <h2 style={{ fontSize: 23, color: '#FAF5EC' }}>Một đêm trò chuyện thật ấm áp.</h2>
                    <p style={{ fontSize: 14, color: 'rgba(250, 245, 236, 0.82)' }}>
                      Nhóm đã cùng lắng nghe {pub.turnsShared} câu chuyện chưa từng kể.
                    </p>
                    {isHost && (
                      <button type="button" className="btn btn-paper btn-block" onClick={() => onHostControl('end_game')}>
                        Về sảnh phòng
                      </button>
                    )}
                  </div>
                </div>
              )}
            </>
          );
        })()}
          </HeartNightStage>
        ) : (
          <SecretMapStage>
            <div style={{ display: 'flex', justifyContent: 'center', marginBottom: -4 }}>
              <BrassCompassMedallion size={38} />
            </div>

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
                      Bắt đầu lượt (60 giây)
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
                      00:{String(remainingSec).padStart(2, '0')}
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
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                      Về sảnh phòng
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* 08. KẺ LẠC QUẺ */}
        {gameId === 'odd-one-out' && (
          <>
            {pub.phase === 'ROLE_REVEAL' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                    Chủ đề: {pub.category}
                  </span>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                    Giữ bí mật từ khóa của riêng bạn. Ngay cả Kẻ lạc quẻ cũng không biết mình có lạc quẻ hay không!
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
                      ? `Đã nhớ (${pub.ackedIds.length}/${pub.aliveIds.length} người)`
                      : 'Tôi đã nhớ từ khóa'}
                  </button>
                </div>
              </div>
            )}

            {pub.phase === 'DESCRIBING' && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 12 }}>
                  <span className="stamp stamp-pine">Vòng mô tả #{pub.roundNumber}</span>
                  {playerMap.get(pub.currentSpeakerId) && (
                    <PlayerAvatar avatarId={playerMap.get(pub.currentSpeakerId)!.avatar} size={54} />
                  )}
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
              </div>
            )}

            {pub.phase === 'VOTING' && (
              <div style={{ display: 'grid', gap: 10 }}>
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner">
                    <h2 style={{ fontSize: 20 }}>Bỏ phiếu tìm Kẻ lạc quẻ</h2>
                    <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
                      Đã bỏ phiếu: {pub.votedPlayerIds.length}/{pub.aliveIds.length} người còn lại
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
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                      Về sảnh phòng
                    </button>
                  )}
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
                    Tổng kết chuyến đi &amp; mở nhiệm vụ
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'REVEAL_AND_VERIFY' && pub.currentRevealPlayerId && (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                  <span className="stamp stamp-pine" style={{ justifySelf: 'start' }}>Lật mở mật lệnh</span>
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
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                      Về sảnh phòng
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}
          </SecretMapStage>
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
