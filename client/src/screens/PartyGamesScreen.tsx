import React, { useEffect, useRef, useState } from 'react';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { IconCheck, IconClose, IconPause } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface ExtraGameProps {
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
            PHÒNG {snapshot.room.code} • VÒNG {pub.round}/{pub.totalRounds}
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

      <main style={{ flex: 1, padding: '18px 16px 28px', display: 'grid', gap: 16, alignContent: 'start' }}>
        {/* 02. AI CÓ KHẢ NĂNG NHẤT? */}
        {gameId === 'most-likely' && (
          <>
            {pub.phase !== 'GAME_OVER' ? (
              <>
                <div style={cardStyle}>
                  <span className="stamp stamp-mustard">Bình chọn kín</span>
                  <p className="font-display" style={{ fontSize: 23, fontWeight: 600, marginTop: 12, lineHeight: 1.38 }}>
                    “{pub.prompt}”
                  </p>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 10 }}>
                    Đã bỏ phiếu: {pub.votedPlayerIds.length}/{snapshot.players.filter((p) => p.connected && p.participating).length} người
                  </p>
                </div>

                {pub.phase === 'VOTING' && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {snapshot.players.map((p) => {
                      const picked = priv.myVoteTargetId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          disabled={busy || priv.waitingNextRound}
                          onClick={() => onAction('vote', { targetId: p.id })}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '10px 14px',
                            borderRadius: 12,
                            border: picked ? '1.75px solid var(--pine)' : '1px solid var(--border-ink-mid)',
                            backgroundColor: picked ? 'var(--pine-tint)' : 'var(--bg-card)',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600, fontSize: 15 }}>
                            <PlayerAvatar avatarId={p.avatar} size={34} />
                            {p.name}
                          </span>
                          {picked && <IconCheck size={18} color="var(--pine)" />}
                        </button>
                      );
                    })}
                    {isHost && (
                      <button
                        type="button"
                        className="btn btn-paper btn-sm"
                        style={{ marginTop: 6 }}
                        onClick={() => onAction('reveal_now')}
                      >
                        Mở kết quả ngay
                      </button>
                    )}
                  </div>
                )}

                {pub.phase === 'REVEAL' && pub.tally && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    {snapshot.players
                      .map((p) => ({ player: p, count: (pub.tally[p.id] as number) ?? 0 }))
                      .sort((a, b) => b.count - a.count)
                      .map(({ player, count }) => (
                        <div
                          key={player.id}
                          style={{
                            padding: '10px 14px',
                            borderRadius: 12,
                            backgroundColor: count > 0 ? 'var(--bg-card)' : 'var(--bg-paper-warm)',
                            border: '1px solid var(--border-ink)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                          }}
                        >
                          <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                            <PlayerAvatar avatarId={player.avatar} size={32} />
                            {player.name}
                          </span>
                          <span className="stamp stamp-pine">{count} phiếu</span>
                        </div>
                      ))}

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
                )}
              </>
            ) : (
              <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 12 }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>Danh hiệu cuối ván</span>
                <h2 style={{ fontSize: 24 }}>Tổng kết Ai có khả năng nhất?</h2>
                {snapshot.players.map((p) => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-ink)' }}>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                      Được gọi tên {pub.receivedCounts?.[p.id] ?? 0} lần • Trùng đa số {pub.majorityHits?.[p.id] ?? 0}
                    </span>
                  </div>
                ))}
                {isHost && (
                  <button type="button" className="btn btn-pine btn-block" onClick={() => onHostControl('end_game')}>
                    Về sảnh chọn trò khác
                  </button>
                )}
              </div>
            )}
          </>
        )}

        {/* 03. BẠN HIỂU TÔI BAO NHIÊU? */}
        {gameId === 'how-well' && (
          <>
            {pub.phase !== 'GAME_OVER' ? (
              <>
                <div style={cardStyle}>
                  <span className={priv.isSpotlight ? 'stamp stamp-mustard' : 'stamp stamp-pine'}>
                    {priv.isSpotlight
                      ? 'Bạn là nhân vật chính'
                      : `Nhân vật chính: ${playerMap.get(pub.spotlightId)?.name ?? ''}`}
                  </span>
                  <p className="font-display" style={{ fontSize: 22, fontWeight: 600, marginTop: 12, lineHeight: 1.38 }}>
                    “{pub.question.prompt}”
                  </p>
                  <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 8 }}>
                    {priv.isSpotlight
                      ? 'Chọn đáp án đúng nhất với bạn.'
                      : `Đoán xem ${playerMap.get(pub.spotlightId)?.name ?? ''} sẽ chọn đáp án nào!`}
                  </p>
                </div>

                <div style={{ display: 'grid', gap: 8 }}>
                  {(pub.question.options as string[]).map((opt, idx) => {
                    const picked = priv.myAnswer === idx;
                    const isTruth = pub.phase === 'REVEAL' && pub.revealedSpotlightAnswer === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={busy || pub.phase !== 'ANSWERING' || priv.waitingNextRound}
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
                          fontWeight: 600,
                          fontSize: 14.5,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                        }}
                      >
                        <span>{opt}</span>
                        {isTruth && <span className="stamp stamp-pine">Đáp án thật</span>}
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
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 23, textAlign: 'center' }}>Ai hiểu cả nhóm nhất?</h2>
                {snapshot.players
                  .slice()
                  .sort((a, b) => (pub.scores?.[b.id] ?? 0) - (pub.scores?.[a.id] ?? 0))
                  .map((p, i) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 0', borderBottom: '1px solid var(--border-ink)' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 600 }}>
                        <span>#{i + 1}</span>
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
            )}
          </>
        )}

        {/* 04. HAI THẬT, MỘT GIẢ */}
        {gameId === 'two-truths' && (
          <>
            {pub.phase === 'WRITING' && (
              priv.isStoryteller ? (
                <form
                  style={{ ...cardStyle, display: 'grid', gap: 12 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    onAction('submit_statements', { statements: [stmt0, stmt1, stmt2], lieIndex });
                  }}
                >
                  <span className="stamp stamp-mustard">Lượt bạn kể chuyện</span>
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
                        <label style={{ fontSize: 12.5, fontWeight: 600, color: lieIndex === idx ? 'var(--terracotta-dark)' : 'var(--ink-muted)', display: 'flex', alignItems: 'center', gap: 5 }}>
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
                </form>
              ) : (
                <div style={{ ...cardStyle, textAlign: 'center', display: 'grid', gap: 10 }}>
                  <span className="stamp stamp-ink" style={{ margin: '0 auto' }}>Đang soạn chuyện</span>
                  <h2 style={{ fontSize: 21 }}>
                    {playerMap.get(pub.storytellerId)?.name} đang viết 2 điều thật, 1 điều giả…
                  </h2>
                </div>
              )
            )}

            {(pub.phase === 'GUESSING' || pub.phase === 'REVEAL') && (
              <>
                <div style={cardStyle}>
                  <span className="stamp stamp-pine">
                    {playerMap.get(pub.storytellerId)?.name} kể chuyện
                  </span>
                  <h2 style={{ fontSize: 20, marginTop: 10 }}>
                    {pub.phase === 'GUESSING' ? 'Đâu là câu GIẢ?' : 'Lật mở câu GIẢ!'}
                  </h2>
                </div>

                <div style={{ display: 'grid', gap: 8 }}>
                  {(pub.statements as string[]).map((text, idx) => {
                    const isLie = pub.phase === 'REVEAL' && pub.revealedLieIndex === idx;
                    const picked = priv.myGuess === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={busy || pub.phase !== 'GUESSING' || priv.isStoryteller || priv.waitingNextRound}
                        onClick={() => onAction('guess_lie', { guessIndex: idx })}
                        style={{
                          textAlign: 'left',
                          padding: '14px',
                          borderRadius: 12,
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
                          fontSize: 15,
                          fontWeight: 500,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                          <strong style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>CÂU {idx + 1}</strong>
                          {isLie && <span className="stamp stamp-terracotta">Câu giả</span>}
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
                  <button
                    type="button"
                    className="btn btn-pine btn-block"
                    onClick={() => {
                      setStmt0('');
                      setStmt1('');
                      setStmt2('');
                      onAction('next_round');
                    }}
                  >
                    {pub.round >= pub.totalRounds ? 'Xem tổng kết điểm' : 'Sang người kể tiếp theo'}
                  </button>
                )}
              </>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 23, textAlign: 'center' }}>Tổng kết Hai thật, một giả</h2>
                {snapshot.players
                  .slice()
                  .sort((a, b) => (pub.scores?.[b.id] ?? 0) - (pub.scores?.[a.id] ?? 0))
                  .map((p) => (
                    <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-ink)' }}>
                      <span style={{ fontWeight: 600 }}>{p.name}</span>
                      <span className="stamp stamp-pine">{pub.scores?.[p.id] ?? 0} điểm</span>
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

        {/* 09. CHỌN ĐI, ĐỪNG NÉ! */}
        {gameId === 'pick-dont-dodge' && (
          <>
            {pub.phase !== 'GAME_OVER' ? (
              <>
                <div style={{ display: 'grid', gap: 12 }}>
                  {(['A', 'B'] as const).map((side) => {
                    const text = side === 'A' ? pub.item.optionA : pub.item.optionB;
                    const picked = priv.myChoice === side;
                    const sideIds: string[] = side === 'A' ? pub.sideAIds : pub.sideBIds;
                    return (
                      <button
                        key={side}
                        type="button"
                        disabled={busy || pub.phase !== 'CHOOSING' || priv.waitingNextRound}
                        onClick={() => onAction('choose_ab', { side })}
                        style={{
                          ...cardStyle,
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
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                          <span className={side === 'A' ? 'stamp stamp-pine' : 'stamp stamp-terracotta'}>
                            Phương án {side}
                          </span>
                          {pub.phase === 'DEBATE_REVEAL' && (
                            <strong>{sideIds.length} người</strong>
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
                      </button>
                    );
                  })}
                </div>

                {pub.phase === 'CHOOSING' && isHost && (
                  <button type="button" className="btn btn-paper btn-sm" onClick={() => onAction('reveal_now')}>
                    Mở kết quả ({pub.chosenPlayerIds.length} người đã chọn)
                  </button>
                )}

                {pub.phase === 'DEBATE_REVEAL' && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-secondary)' }}>
                      Mời phe thiểu số bảo vệ quan điểm của mình trong 30 giây!
                    </p>
                    {isHost && (
                      <button type="button" className="btn btn-pine btn-block" onClick={() => onAction('next_round')}>
                        {pub.round >= pub.totalRounds ? 'Xem thống kê cuối ván' : 'Tình huống tiếp theo'}
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div style={{ ...cardStyle, display: 'grid', gap: 12 }}>
                <h2 style={{ fontSize: 23, textAlign: 'center' }}>Người ngược dòng nhất hội</h2>
                {snapshot.players.map((p) => (
                  <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid var(--border-ink)' }}>
                    <span style={{ fontWeight: 600 }}>{p.name}</span>
                    <span style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                      Ở phe thiểu số {pub.minorityCounts?.[p.id] ?? 0} lần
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
