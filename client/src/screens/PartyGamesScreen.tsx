import React, { useEffect, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { GameGuideButton } from '../components/GameGuideModal';
import { GamePosterBanner } from '../components/PosterFlourishes';
import { PartyBoardStage } from '../components/ArtStages';
import { IconCheck, IconClose, IconCrown, IconPause } from '../components/icons/HoiIcons';
import type { GameId } from '../data/games';
import type { ClientRoomSnapshot } from '../lib/types';

interface ExtraGameProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

export const PartyGamesScreen: React.FC<ExtraGameProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const [stmt0, setStmt0] = useState('');
  const [stmt1, setStmt1] = useState('');
  const [stmt2, setStmt2] = useState('');
  const [lieIndex, setLieIndex] = useState<0 | 1 | 2>(2);

  const currentRound = (snapshot.game?.public as Record<string, any> | undefined)?.round;
  useEffect(() => {
    setStmt0('');
    setStmt1('');
    setStmt2('');
    setLieIndex(2);
  }, [currentRound]);

  if (!snapshot.game) return null;
  const pub = snapshot.game.public as Record<string, any>;
  const priv = snapshot.game.private as Record<string, any>;
  const isHost = snapshot.me.isHost;
  const gameId = pub.gameId as string;

  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const gameTitleMap: Record<string, string> = {
    'most-likely': 'Ai có khả năng nhất?',
    'how-well': 'Bạn hiểu tôi bao nhiêu?',
    'two-truths': 'Hai thật, một giả',
    'pick-dont-dodge': 'Chọn đi, đừng né!',
  };

  const progressPct = Math.min(100, ((pub.round ?? 1) / Math.max(1, pub.totalRounds ?? 1)) * 100);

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
            PHÒNG {snapshot.room.code} • VÒNG {pub.round}/{pub.totalRounds}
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

      {/* Thanh tiến độ vòng */}
      <div className="hoi-progress-track" style={{ height: 4, border: 'none', borderRadius: 0 }}>
        <div className="hoi-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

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

      {priv.waitingNextRound && pub.phase !== 'GAME_OVER' && (
        <div
          style={{
            padding: '10px 16px',
            backgroundColor: 'var(--pine-tint)',
            borderBottom: '1px solid var(--border-ink)',
            fontSize: 13.5,
            fontWeight: 600,
            color: 'var(--pine-dark)',
          }}
        >
          Bạn vừa vào giữa vòng — sẽ tự động tham gia từ vòng tiếp theo.
        </div>
      )}

      <main className="hoi-game-stage" style={{ flex: 1, padding: '18px 16px 28px', display: 'grid', gap: 16, alignContent: 'start' }}>
        <GamePosterBanner
          mood="party"
          title={
            gameId === 'most-likely'
              ? 'Ai có khả năng nhất?'
              : gameId === 'how-well'
                ? 'Bạn hiểu tôi bao nhiêu?'
                : gameId === 'two-truths'
                  ? 'Hai thật, một giả'
                  : 'Chọn đi, đừng né!'
          }
          subtitle={
            gameId === 'most-likely'
              ? 'Bình chọn kín xem ai là tâm điểm của những tình huống dở khóc dở cười.'
              : gameId === 'how-well'
                ? 'Đoán cùng lúc để xem ai hiểu nhân vật chính nhất bàn.'
                : gameId === 'two-truths'
                  ? 'Ba lời kể — chỉ có một câu là dựng chuyện. Đừng để bị lừa!'
                  : 'Hai phương án khó đỡ — phe thiểu số sẽ là tâm điểm đêm nay.'
          }
        />

        <PartyBoardStage>
        {/* 02. AI CÓ KHẢ NĂNG NHẤT? */}
        {gameId === 'most-likely' && (
          <>
            {pub.phase !== 'GAME_OVER' ? (
              <>
                <article className="hoi-printed-card">
                  <div className="hoi-printed-card-inner">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span className="stamp stamp-mustard">Bình chọn kín</span>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--ink-muted)' }}>
                        {pub.votedPlayerIds.length}/
                        {snapshot.players.filter((p) => p.connected && p.participating).length} đã bầu
                      </span>
                    </div>
                    <p className="font-display" style={{ fontSize: 23, fontWeight: 600, marginTop: 14, lineHeight: 1.38 }}>
                      “{pub.prompt}”
                    </p>
                  </div>
                </article>

                {pub.phase === 'VOTING' && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: snapshot.players.length >= 4 ? '1fr 1fr' : '1fr',
                        gap: 8,
                      }}
                    >
                      {snapshot.players.map((p) => {
                        const picked = priv.myVoteTargetId === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={busy || priv.waitingNextRound || pub.paused}
                            onClick={() => onAction('vote', { targetId: p.id })}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              padding: '10px 12px',
                              borderRadius: 12,
                              border: picked ? '1.75px solid var(--pine)' : '1px solid var(--border-ink-mid)',
                              backgroundColor: picked ? 'var(--pine-tint)' : 'var(--bg-card)',
                              boxShadow: picked ? 'var(--shadow-print-sm)' : 'none',
                              textAlign: 'left',
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                              <PlayerAvatar avatarId={p.avatar} size={32} />
                              <span
                                style={{
                                  fontWeight: 600,
                                  fontSize: 14,
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis',
                                  whiteSpace: 'nowrap',
                                }}
                              >
                                {p.name}
                              </span>
                            </span>
                            {picked && <IconCheck size={16} color="var(--pine)" />}
                          </button>
                        );
                      })}
                    </div>
                    {isHost && (
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        onClick={() => onAction('reveal_now')}
                      >
                        Mở kết quả ngay
                      </button>
                    )}
                  </div>
                )}

                {pub.phase === 'REVEAL' && pub.tally && (() => {
                  const totalVotes = Math.max(
                    1,
                    Object.values(pub.tally as Record<string, number>).reduce((a, b) => a + b, 0)
                  );
                  const ranked = snapshot.players
                    .map((p) => ({ player: p, count: (pub.tally[p.id] as number) ?? 0 }))
                    .sort((a, b) => b.count - a.count);
                  const maxCount = ranked[0]?.count ?? 0;

                  return (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {ranked.map(({ player, count }) => {
                        const pct = Math.round((count / totalVotes) * 100);
                        const isTop = count > 0 && count === maxCount;
                        return (
                          <div
                            key={player.id}
                            style={{
                              padding: '11px 14px',
                              borderRadius: 12,
                              backgroundColor: isTop ? 'var(--mustard-tint)' : 'var(--bg-card)',
                              border: isTop
                                ? '1.5px solid var(--mustard-dark)'
                                : '1px solid var(--border-ink)',
                              display: 'grid',
                              gap: 7,
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span style={{ display: 'flex', alignItems: 'center', gap: 9, fontWeight: 700, fontSize: 14.5 }}>
                                <PlayerAvatar avatarId={player.avatar} size={32} />
                                {player.name}
                                {isTop && <IconCrown size={15} color="var(--mustard-dark)" />}
                              </span>
                              <span style={{ fontSize: 13.5, fontWeight: 700, color: isTop ? 'var(--ink-primary)' : 'var(--ink-secondary)' }}>
                                {count} phiếu ({pct}%)
                              </span>
                            </div>
                            <div className="hoi-progress-track">
                              <div
                                className={`hoi-progress-fill ${isTop ? 'terracotta' : ''}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}

                      {isHost ? (
                        <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_round')}>
                          {pub.round >= pub.totalRounds ? 'Xem tổng kết danh hiệu' : 'Câu tiếp theo'}
                        </button>
                      ) : (
                        <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-muted)' }}>
                          Cả nhóm trò chuyện ngắn rồi chờ chủ phòng chuyển câu…
                        </p>
                      )}
                    </div>
                  );
                })()}
              </>
            ) : (
              <div className="hoi-printed-card">
                <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
                  <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>Danh hiệu cuối ván</span>
                  <h2 style={{ fontSize: 23 }}>Tổng kết Ai có khả năng nhất?</h2>
                  {snapshot.players
                    .slice()
                    .sort((a, b) => (pub.receivedCounts?.[b.id] ?? 0) - (pub.receivedCounts?.[a.id] ?? 0))
                    .map((p, i) => (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '8px 10px',
                          borderRadius: 10,
                          backgroundColor: i === 0 ? 'var(--mustard-tint)' : 'var(--bg-paper-warm)',
                          border: '1px solid var(--border-ink)',
                        }}
                      >
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                          <PlayerAvatar avatarId={p.avatar} size={30} />
                          {p.name}
                        </span>
                        <span style={{ fontSize: 13, color: 'var(--ink-secondary)', fontWeight: 600 }}>
                          {pub.receivedCounts?.[p.id] ?? 0} phiếu • trùng {pub.majorityHits?.[p.id] ?? 0}
                        </span>
                      </div>
                    ))}
                  {isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                      Về sảnh chọn trò khác
                    </button>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {/* 03. BẠN HIỂU TÔI BAO NHIÊU? */}
        {gameId === 'how-well' && (() => {
          const spotlight = playerMap.get(pub.spotlightId);
          return (
            <>
              {pub.phase !== 'GAME_OVER' ? (
                <>
                  <article className="hoi-printed-card">
                    <div className="hoi-printed-card-inner">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                        {spotlight && <PlayerAvatar avatarId={spotlight.avatar} size={40} />}
                        <div>
                          <span className={priv.isSpotlight ? 'stamp stamp-mustard' : 'stamp stamp-pine'}>
                            {priv.isSpotlight ? 'Bạn là nhân vật chính' : `Nhân vật chính: ${spotlight?.name ?? ''}`}
                          </span>
                        </div>
                      </div>
                      <p className="font-display" style={{ fontSize: 22, fontWeight: 600, lineHeight: 1.38 }}>
                        “{pub.question.prompt}”
                      </p>
                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 8 }}>
                        {priv.isSpotlight
                          ? 'Chọn đáp án đúng nhất với bản thân bạn.'
                          : `Đoán xem ${spotlight?.name ?? ''} sẽ chọn phương án nào!`}
                      </p>
                    </div>
                  </article>

                  <div style={{ display: 'grid', gap: 8 }}>
                    {(pub.question.options as string[]).map((opt, idx) => {
                      const picked = priv.myAnswer === idx;
                      const isTruth = pub.phase === 'REVEAL' && pub.revealedSpotlightAnswer === idx;
                      const guesserNames =
                        pub.phase === 'REVEAL' && pub.revealedAnswers
                          ? Object.entries(pub.revealedAnswers as Record<string, number>)
                              .filter(([pid, ans]) => pid !== pub.spotlightId && ans === idx)
                              .map(([pid]) => playerMap.get(pid)?.name)
                              .filter(Boolean)
                          : [];

                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={busy || pub.phase !== 'ANSWERING' || priv.waitingNextRound || pub.paused}
                          onClick={() => onAction('submit_answer', { optionIndex: idx })}
                          style={{
                            textAlign: 'left',
                            padding: '12px 14px',
                            borderRadius: 12,
                            border: isTruth
                              ? '2px solid var(--pine)'
                              : picked
                                ? '1.75px solid var(--terracotta)'
                                : '1px solid var(--border-ink-mid)',
                            backgroundColor: isTruth
                              ? 'var(--pine-tint)'
                              : picked
                                ? 'var(--terracotta-tint)'
                                : 'var(--bg-card)',
                            display: 'grid',
                            gap: 4,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontWeight: 600, fontSize: 14.5 }}>
                              <strong style={{ color: 'var(--ink-muted)', marginRight: 6 }}>
                                {['A', 'B', 'C', 'D'][idx]}.
                              </strong>
                              {opt}
                            </span>
                            {isTruth && <span className="stamp stamp-pine">Đáp án thật</span>}
                          </div>
                          {guesserNames.length > 0 && (
                            <div style={{ fontSize: 12.5, color: 'var(--ink-secondary)' }}>
                              Đoán chọn: {guesserNames.join(', ')}
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {pub.phase === 'ANSWERING' && isHost && (
                    <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_now')}>
                      Mở đáp án ngay ({pub.answeredPlayerIds.length} người đã chọn)
                    </button>
                  )}

                  {pub.phase === 'REVEAL' && isHost && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_round')}>
                      {pub.round >= pub.totalRounds ? 'Xem bảng điểm cuối ván' : 'Sang nhân vật chính tiếp theo'}
                    </button>
                  )}
                </>
              ) : (
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                    <h2 style={{ fontSize: 23, textAlign: 'center' }}>Ai hiểu cả nhóm nhất?</h2>
                    {snapshot.players
                      .slice()
                      .sort((a, b) => (pub.scores?.[b.id] ?? 0) - (pub.scores?.[a.id] ?? 0))
                      .map((p, i) => (
                        <div
                          key={p.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '9px 12px',
                            borderRadius: 10,
                            backgroundColor: i === 0 ? 'var(--mustard-tint)' : 'var(--bg-paper-warm)',
                            border: '1px solid var(--border-ink)',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700 }}>
                            <span style={{ width: 22, color: 'var(--terracotta-dark)' }}>#{i + 1}</span>
                            <PlayerAvatar avatarId={p.avatar} size={32} />
                            {p.name}
                          </span>
                          <span className="stamp stamp-pine">{pub.scores?.[p.id] ?? 0} điểm</span>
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
          );
        })()}

        {/* 04. HAI THẬT, MỘT GIẢ */}
        {gameId === 'two-truths' && (() => {
          const storyteller = playerMap.get(pub.storytellerId);
          return (
            <>
              {pub.phase === 'WRITING' && (
                priv.isStoryteller ? (
                  <form
                    className="hoi-printed-card"
                    onSubmit={(e) => {
                      e.preventDefault();
                      onAction('submit_statements', { statements: [stmt0, stmt1, stmt2], lieIndex });
                    }}
                  >
                    <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                      <span className="stamp stamp-mustard" style={{ justifySelf: 'start' }}>Lượt bạn kể chuyện</span>
                      <h2 style={{ fontSize: 20 }}>Viết 2 điều thật và 1 điều giả</h2>
                      <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                        Máy chủ sẽ tự xáo thứ tự 3 câu trước khi hiện cho cả nhóm đoán.
                      </p>
                      {[
                        [stmt0, setStmt0, 0],
                        [stmt1, setStmt1, 1],
                        [stmt2, setStmt2, 2],
                      ].map(([val, setter, idx]) => (
                        <div key={idx as number} style={{ display: 'grid', gap: 4 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <label className="field-label" style={{ margin: 0 }}>Câu {(idx as number) + 1}</label>
                            <label
                              style={{
                                fontSize: 12.5,
                                fontWeight: 700,
                                color: lieIndex === idx ? 'var(--terracotta-dark)' : 'var(--ink-muted)',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <input
                                type="radio"
                                name="lieIndex"
                                checked={lieIndex === idx}
                                onChange={() => setLieIndex(idx as 0 | 1 | 2)}
                              />
                              Đây là câu GIẢ
                            </label>
                          </div>
                          <input
                            className="input-paper"
                            value={val as string}
                            onChange={(e) => (setter as React.Dispatch<React.SetStateAction<string>>)(e.target.value)}
                            placeholder={`Nhập câu ${(idx as number) + 1}…`}
                            required
                          />
                        </div>
                      ))}
                      <button type="submit" className="btn btn-pine btn-block" disabled={busy}>
                        Gửi 3 câu cho cả nhóm đoán
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="hoi-printed-card">
                    <div className="hoi-printed-card-inner" style={{ textAlign: 'center', display: 'grid', justifyItems: 'center', gap: 10 }}>
                      {storyteller && <PlayerAvatar avatarId={storyteller.avatar} size={52} />}
                      <span className="stamp stamp-ink">Đang soạn chuyện</span>
                      <h2 style={{ fontSize: 21 }}>
                        {storyteller?.name} đang viết 2 điều thật, 1 điều giả…
                      </h2>
                    </div>
                  </div>
                )
              )}

              {(pub.phase === 'GUESSING' || pub.phase === 'REVEAL') && (
                <>
                  <div className="hoi-printed-card">
                    <div className="hoi-printed-card-inner" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                      {storyteller && <PlayerAvatar avatarId={storyteller.avatar} size={42} />}
                      <div>
                        <span className="stamp stamp-pine">{storyteller?.name} kể chuyện</span>
                        <h2 style={{ fontSize: 19, marginTop: 4 }}>
                          {pub.phase === 'GUESSING' ? 'Truy tìm câu GIẢ!' : 'Lật mở đáp án!'}
                        </h2>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gap: 9 }}>
                    {(pub.statements as string[]).map((text, idx) => {
                      const isLie = pub.phase === 'REVEAL' && pub.revealedLieIndex === idx;
                      const isTruth = pub.phase === 'REVEAL' && pub.revealedLieIndex !== idx;
                      const picked = priv.myGuess === idx;
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={busy || pub.phase !== 'GUESSING' || priv.isStoryteller || priv.waitingNextRound || pub.paused}
                          onClick={() => onAction('guess_lie', { guessIndex: idx })}
                          style={{
                            textAlign: 'left',
                            padding: '14px 15px',
                            borderRadius: 14,
                            border: isLie
                              ? '2px solid var(--terracotta)'
                              : picked
                                ? '1.75px solid var(--pine)'
                                : '1px solid var(--border-ink-mid)',
                            backgroundColor: isLie
                              ? 'var(--terracotta-tint)'
                              : picked
                                ? 'var(--pine-tint)'
                                : 'var(--bg-card)',
                            fontSize: 15.5,
                            fontWeight: 500,
                            lineHeight: 1.45,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--ink-muted)' }}>
                              LÁ {['A', 'B', 'C'][idx]}
                            </span>
                            {isLie && <span className="stamp stamp-terracotta">Câu giả</span>}
                            {isTruth && <span className="stamp stamp-pine">Sự thật</span>}
                          </div>
                          {text}
                        </button>
                      );
                    })}
                  </div>

                  {pub.phase === 'GUESSING' && (isHost || priv.isStoryteller) && (
                    <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_now')}>
                      Mở kết quả ({pub.votedPlayerIds.length} người đã đoán)
                    </button>
                  )}

                  {pub.phase === 'REVEAL' && (isHost || priv.isStoryteller) && (
                    <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_round')}>
                      {pub.round >= pub.totalRounds ? 'Xem tổng kết điểm' : 'Sang người kể tiếp theo'}
                    </button>
                  )}
                </>
              )}

              {pub.phase === 'GAME_OVER' && (
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                    <h2 style={{ fontSize: 23, textAlign: 'center' }}>Tổng kết Hai thật, một giả</h2>
                    {snapshot.players
                      .slice()
                      .sort((a, b) => (pub.scores?.[b.id] ?? 0) - (pub.scores?.[a.id] ?? 0))
                      .map((p, i) => (
                        <div
                          key={p.id}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 10px',
                            borderRadius: 10,
                            backgroundColor: i === 0 ? 'var(--mustard-tint)' : 'var(--bg-paper-warm)',
                            border: '1px solid var(--border-ink)',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                            <PlayerAvatar avatarId={p.avatar} size={30} />
                            {p.name}
                          </span>
                          <span className="stamp stamp-pine">{pub.scores?.[p.id] ?? 0} điểm</span>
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
          );
        })()}

        {/* 09. CHỌN ĐI, ĐỪNG NÉ! */}
        {gameId === 'pick-dont-dodge' && (() => {
          const rawTotal = (pub.sideAIds?.length ?? 0) + (pub.sideBIds?.length ?? 0);
          const pctA = rawTotal > 0 ? Math.round(((pub.sideAIds?.length ?? 0) / rawTotal) * 100) : 0;
          const pctB = rawTotal > 0 ? 100 - pctA : 0;

          return (
            <>
              {pub.phase !== 'GAME_OVER' ? (
                <>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {(['A', 'B'] as const).map((side, idx) => {
                      const text = side === 'A' ? pub.item.optionA : pub.item.optionB;
                      const picked = priv.myChoice === side;
                      const sideIds: string[] = side === 'A' ? pub.sideAIds : pub.sideBIds;
                      const pct = side === 'A' ? pctA : pctB;
                      return (
                        <React.Fragment key={side}>
                          {idx === 1 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '2px 0' }}>
                              <hr className="rule-dashed" style={{ flex: 1 }} />
                              <span className="stamp stamp-mustard" style={{ padding: '2px 10px' }}>HOẶC</span>
                              <hr className="rule-dashed" style={{ flex: 1 }} />
                            </div>
                          )}
                          <button
                            type="button"
                            disabled={busy || pub.phase !== 'CHOOSING' || priv.waitingNextRound || pub.paused}
                            onClick={() => onAction('choose_ab', { side })}
                            className="hoi-printed-card"
                            style={{
                              textAlign: 'left',
                              borderColor: picked
                                ? side === 'A'
                                  ? 'var(--pine)'
                                  : 'var(--terracotta)'
                                : 'var(--border-ink-strong)',
                              backgroundColor: picked
                                ? side === 'A'
                                  ? 'var(--pine-tint)'
                                  : 'var(--terracotta-tint)'
                                : 'var(--bg-card)',
                            }}
                          >
                            <div className="hoi-printed-card-inner" style={{ padding: '14px 14px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                                <span className={side === 'A' ? 'stamp stamp-pine' : 'stamp stamp-terracotta'}>
                                  Phương án {side}
                                </span>
                                {pub.phase === 'DEBATE_REVEAL' && (
                                  <strong style={{ fontSize: 14 }}>
                                    {sideIds.length} người ({pct}%)
                                  </strong>
                                )}
                              </div>
                              <p className="font-display" style={{ fontSize: 20, fontWeight: 600, lineHeight: 1.38 }}>
                                {text}
                              </p>
                              {pub.phase === 'DEBATE_REVEAL' && sideIds.length > 0 && (
                                <p style={{ fontSize: 13, color: 'var(--ink-secondary)', marginTop: 8 }}>
                                  {sideIds.map((id) => playerMap.get(id)?.name).filter(Boolean).join(', ')}
                                </p>
                              )}
                            </div>
                          </button>
                        </React.Fragment>
                      );
                    })}
                  </div>

                  {pub.phase === 'DEBATE_REVEAL' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {rawTotal === 0 ? (
                        <p style={{ fontSize: 14, textAlign: 'center', color: 'var(--ink-muted)', fontWeight: 600 }}>
                          Chưa có lựa chọn nào ở câu này.
                        </p>
                      ) : (
                        <>
                          {/* Thanh đối đầu tỷ lệ A / B */}
                          <div
                            style={{
                              display: 'flex',
                              height: 12,
                              borderRadius: 999,
                              overflow: 'hidden',
                              border: '1.25px solid var(--border-ink-strong)',
                            }}
                          >
                            <div style={{ width: `${pctA}%`, backgroundColor: 'var(--pine)' }} />
                            <div style={{ width: `${pctB}%`, backgroundColor: 'var(--terracotta)' }} />
                          </div>
                          <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-secondary)', fontWeight: 600 }}>
                            Mời phe thiểu số bảo vệ quan điểm trong 30 giây!
                          </p>
                        </>
                      )}
                      {isHost && (
                        <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_round')}>
                          {pub.round >= pub.totalRounds ? 'Xem thống kê cuối ván' : 'Tình huống tiếp theo'}
                        </button>
                      )}
                    </div>
                  )}

                  {pub.phase === 'CHOOSING' && isHost && (
                    <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_now')}>
                      Mở kết quả ({pub.chosenPlayerIds.length} người đã chọn)
                    </button>
                  )}
                </>
              ) : (
                <div className="hoi-printed-card">
                  <div className="hoi-printed-card-inner" style={{ display: 'grid', gap: 12 }}>
                    <h2 style={{ fontSize: 23, textAlign: 'center' }}>Người ngược dòng nhất hội</h2>
                    {snapshot.players
                      .slice()
                      .sort((a, b) => (pub.minorityCounts?.[b.id] ?? 0) - (pub.minorityCounts?.[a.id] ?? 0))
                      .map((p) => (
                        <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--border-ink)' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                            <PlayerAvatar avatarId={p.avatar} size={30} />
                            {p.name}
                          </span>
                          <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                            Phe thiểu số {pub.minorityCounts?.[p.id] ?? 0} lần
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
          );
        })()}

        {errorMessage && (
          <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600, textAlign: 'center' }}>
            {errorMessage}
          </p>
        )}
        </PartyBoardStage>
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
