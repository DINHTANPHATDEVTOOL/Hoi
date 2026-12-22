import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconEye, IconEyeOff, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface PartyVoiceGamesScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

const CUNG_TAO_META: Record<string, { title: string; callout: string; desc: string; color: string }> = {
  fist_bump: {
    title: 'Cụng Nắm Đấm!',
    callout: '“Ai cụng nắm đấm?”',
    desc: 'Cụng nắm đấm vào nhau rồi cùng kêu “Bùm!”',
    color: '#B9462E',
  },
  heart_pose: {
    title: 'Ghép Trái Tim!',
    callout: '“Tao cần trái tim!”',
    desc: 'Hai đứa cùng giơ tay ghép thành một trái tim bự',
    color: '#AF3442',
  },
  chot_don: {
    title: 'Đập Tay Chốt Đơn!',
    callout: '“Ai chốt đơn nào?”',
    desc: 'Đập tay thật kêu rồi cùng hô to “Chốt đơn!”',
    color: '#285847',
  },
  trung_so: {
    title: 'Ăn Mừng Trúng Số!',
    callout: '“Ai trúng số với tao?”',
    desc: 'Giơ hai tay reo hò nhảy cẫng như vừa trúng độc đắc',
    color: '#C89B2D',
  },
  doi_cho: {
    title: 'Chạm Vai Thần Thái!',
    callout: '“Ai chạm vai thần thái?”',
    desc: 'Chạm vai nhau rồi cùng gật đầu mặt cực ngầu',
    color: '#3B76A8',
  },
  cheers_cup: {
    title: 'Cụng Ly Ảo Dzô!',
    callout: '“Ai cụng ly dzô nào?”',
    desc: 'Giơ ly hoặc tay cụng nhau hô “Một hai ba dzô!”',
    color: '#7A4E8C',
  },
};

export const PartyVoiceGamesScreen: React.FC<PartyVoiceGamesScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const gameId = String(snapshot.game?.public.gameId ?? '');
  const isHost = snapshot.me.isHost;

  const playerMap = useMemo(
    () => new Map(snapshot.players.map((p) => [p.id, p])),
    [snapshot.players]
  );
  const playerName = (pid?: string | null) => (pid ? playerMap.get(pid)?.name ?? 'Bạn' : 'Bạn');

  // State riêng cho Không Phải Tại Tao
  const [selectedExcuseId, setSelectedExcuseId] = useState<string | null>(null);
  // State riêng cho Diễn Tới Bến
  const [hideNumber, setHideNumber] = useState(false);
  const [actorNote, setActorNote] = useState('');
  const [rankList, setRankList] = useState<string[]>([]);

  const pub = (snapshot.game?.public ?? {}) as Record<string, any>;
  const priv = (snapshot.game?.private ?? {}) as Record<string, any>;

  const actorIdsKey = Array.isArray(pub.actorIds) ? (pub.actorIds as string[]).join(',') : '';
  useEffect(() => {
    if (gameId === 'dien-toi-ben' && Array.isArray(pub.actorIds)) {
      setRankList(pub.actorIds as string[]);
      setActorNote('');
      setHideNumber(false);
    }
  }, [gameId, pub.roundNumber, actorIdsKey]);

  const moveRank = (idx: number, delta: -1 | 1) => {
    setRankList((prev) => {
      const nextIdx = idx + delta;
      if (nextIdx < 0 || nextIdx >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
      return copy;
    });
  };

  const titleMap: Record<string, string> = {
    'khong-phai-tai-tao': 'Không Phải Tại Tao!',
    'dien-toi-ben': 'Diễn Tới Bến!',
    'cung-tao-khong': 'Ê, Đứa Nào Cùng Tao?',
  };

  const roundLabel =
    gameId === 'khong-phai-tai-tao'
      ? `Ván ${pub.roundNumber ?? 1} · Hỏi tội`
      : gameId === 'dien-toi-ben'
        ? `Vòng ${pub.roundNumber ?? 1}/${pub.totalRounds ?? 6} · ${pub.totalTeamScore ?? 0}đ`
        : `Ván ${pub.roundNumber ?? 1} · Xả hết thẻ`;

  const badges: TablePlayerBadge[] = ((pub.playerOrder as string[]) ?? [])
    .map((pid) => playerMap.get(pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      if (gameId === 'khong-phai-tai-tao') {
        const isBoss = pl.id === pub.bossId;
        const isAccused = pl.id === pub.accusedId;
        const st = (pub.strikes as Record<string, number>)?.[pl.id] ?? 0;
        return {
          player: pl,
          isActive: isAccused || (pub.phase === 'ACCUSING' && isBoss),
          subLabel: isBoss ? 'Hỏi tội' : st > 0 ? `${st}/${pub.maxStrikes ?? 2} gậy` : 'Vô tội',
        };
      }
      if (gameId === 'dien-toi-ben') {
        const isDir = pl.id === pub.directorId;
        const done = Array.isArray(pub.performedIds) && pub.performedIds.includes(pl.id);
        return {
          player: pl,
          isActive: (pub.phase === 'RANKING' && isDir) || (pub.phase === 'PERFORMING' && !isDir && !done),
          subLabel: isDir ? 'Đạo Diễn' : done ? 'Đã diễn' : 'Diễn viên',
        };
      }
      const rem = (pub.remainingCounts as Record<string, number>)?.[pl.id] ?? 0;
      return {
        player: pl,
        isActive: rem <= 2 && pub.phase !== 'GAME_OVER',
        subLabel: `Còn ${rem} thẻ`,
      };
    });

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="party"
        gameId={gameId as any}
        title={titleMap[gameId] ?? 'HỘI'}
        roundLabel={roundLabel}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        {/* ============================================================ */}
        {/* TRÒ #22 — KHÔNG PHẢI TẠI TAO!                                */}
        {/* ============================================================ */}
        {gameId === 'khong-phai-tai-tao' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {/* Thẻ sự cố nhóm bạn */}
            <div
              style={{
                background: '#FAF7F0',
                border: '2.5px solid #203B32',
                borderRadius: 20,
                padding: 6,
              }}
            >
              <div
                style={{
                  border: '2px solid #B9462E',
                  borderRadius: 15,
                  padding: '16px 14px',
                  background: '#FFFFFF',
                  display: 'grid',
                  gap: 8,
                  textAlign: 'center',
                }}
              >
                <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                  Người Hỏi Tội: {playerName(pub.bossId)}
                </span>
                <h2 style={{ fontSize: 20, fontWeight: 800, color: '#203B32', lineHeight: 1.38 }}>
                  “{pub.mishap}”
                </h2>
              </div>
            </div>

            {pub.phase === 'ACCUSING' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
                <h3 style={{ fontSize: 17, fontWeight: 700, color: '#203B32' }}>
                  {priv.canBossAct
                    ? 'Chọn 1 đứa để hỏi tội đầu tiên!'
                    : `Chờ ${playerName(pub.bossId)} chỉ mặt đứa giải thích đầu tiên…`}
                </h3>
                {priv.canBossAct && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {((pub.playerOrder as string[]) ?? [])
                      .filter((pid) => pid !== pub.bossId)
                      .map((pid) => (
                        <button
                          key={pid}
                          type="button"
                          className="btn btn-coral btn-sm"
                          disabled={busy || pub.paused}
                          onClick={() => onAction('accuse_player', { targetPlayerId: pid })}
                        >
                          Hỏi {playerName(pid)}
                        </button>
                      ))}
                  </div>
                )}
              </div>
            )}

            {pub.phase === 'DEFENDING' && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div
                  style={{
                    background: '#FEF7E7',
                    border: '1.5px solid #F2CB69',
                    borderRadius: 16,
                    padding: '12px 14px',
                    textAlign: 'center',
                    fontSize: 15,
                    fontWeight: 700,
                    color: '#203B32',
                  }}
                >
                  Đang bị hỏi tội: <span style={{ color: '#B9462E' }}>{playerName(pub.accusedId)}</span> — Giải thích đi coi!
                </div>

                {/* Nạn nhân: Chọn thẻ Cớ & có thể Đẩy Kèo sang đứa khác */}
                {priv.isAccused && (
                  <div className="hoi-printed-card" style={{ display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#285847' }}>
                      Thẻ Cớ của bạn (chạm 1 thẻ để lồng vào lời giải thích):
                    </div>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {((priv.myHand as Array<{ id: string; kind: string; text: string }>) ?? [])
                        .filter((c) => c.kind === 'excuse')
                        .map((c) => {
                          const sel = selectedExcuseId === c.id;
                          return (
                            <button
                              key={c.id}
                              type="button"
                              className={`btn btn-block ${sel ? 'btn-pine' : 'btn-paper'}`}
                              style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
                              onClick={() => setSelectedExcuseId(sel ? null : c.id)}
                            >
                              {c.text}
                            </button>
                          );
                        })}
                    </div>
                    {selectedExcuseId && (
                      <div style={{ display: 'grid', gap: 8, paddingTop: 4 }}>
                        <button
                          type="button"
                          className="btn btn-pine btn-block"
                          disabled={busy || pub.paused}
                          onClick={() => {
                            onAction('play_excuse', { cardId: selectedExcuseId });
                            setSelectedExcuseId(null);
                          }}
                        >
                          Dùng thẻ Cớ này để biện minh
                        </button>
                        <div style={{ fontSize: 12.5, fontWeight: 700, color: '#68736C', textAlign: 'center' }}>
                          Hoặc dùng thẻ Cớ này rồi ĐẨY KÈO sang:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                          {((pub.playerOrder as string[]) ?? [])
                            .filter((pid) => pid !== pub.bossId && pid !== snapshot.me.playerId)
                            .map((pid) => (
                              <button
                                key={pid}
                                type="button"
                                className="btn btn-coral btn-sm"
                                disabled={busy || pub.paused}
                                onClick={() => {
                                  onAction('play_excuse', { cardId: selectedExcuseId, passToPlayerId: pid });
                                  setSelectedExcuseId(null);
                                }}
                              >
                                Đẩy sang {playerName(pid)}
                              </button>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Những đứa còn lại (không phải Boss & không phải Accused): Tung thẻ Chen Chuyện! */}
                {!priv.isBoss && !priv.isAccused && (
                  <div className="hoi-printed-card" style={{ display: 'grid', gap: 8 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#B9462E' }}>
                      Muốn phá đám? Bấm 1 thẻ để CHEN TÌNH TIẾT ngay!
                    </div>
                    {((priv.myHand as Array<{ id: string; kind: string; text: string }>) ?? [])
                      .filter((c) => c.kind === 'interrupt')
                      .map((c) => (
                        <button
                          key={c.id}
                          type="button"
                          className="btn btn-paper btn-block"
                          style={{ justifyContent: 'flex-start', textAlign: 'left', padding: '10px 14px' }}
                          disabled={busy || pub.paused}
                          onClick={() => onAction('play_interrupt', { cardId: c.id })}
                        >
                          “{c.text}”
                        </button>
                      ))}
                  </div>
                )}

                {/* Quyền tối thượng của Người Hỏi Tội */}
                {priv.canBossAct && (
                  <div className="hoi-printed-card" style={{ display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                      Nghe {playerName(pub.accusedId)} giải thích có lọt tai không?
                    </div>
                    <button
                      type="button"
                      className="btn btn-coral btn-block"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('give_strike', { targetPlayerId: pub.accusedId })}
                    >
                      Ánh mắt phán xét! (+1 gậy cho {playerName(pub.accusedId)})
                    </button>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center' }}>
                      {((pub.playerOrder as string[]) ?? [])
                        .filter((pid) => pid !== pub.bossId && pid !== pub.accusedId)
                        .map((pid) => (
                          <button
                            key={pid}
                            type="button"
                            className="btn btn-paper btn-sm"
                            disabled={busy || pub.paused}
                            onClick={() => onAction('accuse_player', { targetPlayerId: pid })}
                          >
                            Quay sang hỏi {playerName(pid)}
                          </button>
                        ))}
                    </div>
                  </div>
                )}

                {/* Dòng diễn biến câu chuyện */}
                {Array.isArray(pub.storyFeed) && pub.storyFeed.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    {(pub.storyFeed as Array<{ id: string; kind: string; text: string }>).map((ev) => (
                      <div
                        key={ev.id}
                        style={{
                          padding: '8px 12px',
                          borderRadius: 12,
                          fontSize: 13,
                          fontWeight: 600,
                          background:
                            ev.kind === 'interrupt'
                              ? '#FFF2EE'
                              : ev.kind === 'strike'
                                ? '#FEF7E7'
                                : '#EAF2EC',
                          color: '#203B32',
                        }}
                      >
                        {ev.text}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                <span className="stamp stamp-terracotta" style={{ margin: '0 auto' }}>
                  Hết cãi rồi nha!
                </span>
                <h2 style={{ fontSize: 23, fontWeight: 800, color: '#203B32' }}>
                  {playerName(pub.loserId)} chính thức nhận tội!
                </h2>
                <p style={{ fontSize: 14, color: '#68736C' }}>{pub.lastActionNote}</p>
                {priv.canBossAct && (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy}
                    onClick={() => onAction('new_round')}
                  >
                    <IconShuffle size={18} />
                    Đổi Người Hỏi Tội · Chơi ván mới
                  </button>
                )}
                <div style={{ textAlign: 'left' }}>
                  <PostGameActions
                    snapshot={snapshot}
                    currentGameId="khong-phai-tai-tao"
                    awards={[{ label: 'Thủ phạm hết đường chối', playerName: playerName(pub.loserId) }]}
                    onBackToLobby={() => onHostControl('end_game')}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TRÒ #23 — DIỄN TỚI BẾN!                                      */}
        {/* ============================================================ */}
        {gameId === 'dien-toi-ben' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {/* Đề bài tình huống + thang đo 1..10 */}
            {pub.prompt && pub.phase !== 'GAME_OVER' && (
              <div
                style={{
                  background: '#FAF7F0',
                  border: '2.5px solid #203B32',
                  borderRadius: 20,
                  padding: 6,
                }}
              >
                <div
                  style={{
                    border: '2px solid #7A4E8C',
                    borderRadius: 15,
                    padding: '16px 14px',
                    background: '#FFFFFF',
                    display: 'grid',
                    gap: 10,
                    textAlign: 'center',
                  }}
                >
                  <span className="stamp stamp-pine" style={{ margin: '0 auto' }}>
                    Đạo Diễn: {playerName(pub.directorId)}
                  </span>
                  <h2 style={{ fontSize: 20, fontWeight: 800, color: '#203B32', lineHeight: 1.38 }}>
                    {pub.prompt.prompt}
                  </h2>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      gap: 10,
                      fontSize: 12.5,
                      fontWeight: 700,
                      background: '#FAF7F0',
                      padding: '8px 12px',
                      borderRadius: 12,
                    }}
                  >
                    <span style={{ color: '#285847' }}>1 · {pub.prompt.low}</span>
                    <span style={{ color: '#B9462E' }}>{pub.maxScale ?? 10} · {pub.prompt.high}</span>
                  </div>
                </div>
              </div>
            )}

            {/* PHA 1: DIỄN XUẤT */}
            {pub.phase === 'PERFORMING' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                {priv.isActor ? (
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                        Số bí mật của bạn (đừng cho Đạo Diễn thấy!)
                      </span>
                      <button
                        type="button"
                        className="btn-text"
                        onClick={() => setHideNumber((v) => !v)}
                        style={{ minHeight: 32, fontSize: 12.5 }}
                      >
                        {hideNumber ? <IconEye size={15} /> : <IconEyeOff size={15} />}
                        {hideNumber ? 'Hiện số' : 'Che số'}
                      </button>
                    </div>
                    <div
                      style={{
                        fontSize: 54,
                        fontWeight: 800,
                        color: '#B9462E',
                        background: '#FFF2EE',
                        borderRadius: 18,
                        padding: '12px 0',
                        lineHeight: 1.1,
                      }}
                    >
                      {hideNumber ? '••' : priv.mySecretNumber}
                    </div>
                    {!priv.hasPerformed ? (
                      <div style={{ display: 'grid', gap: 8 }}>
                        <input
                          type="text"
                          className="field-input"
                          placeholder="Ghi chú ngắn câu nói / hành động (không bắt buộc)…"
                          value={actorNote}
                          onChange={(e) => setActorNote(e.target.value)}
                          maxLength={80}
                        />
                        <button
                          type="button"
                          className="btn btn-coral btn-block"
                          disabled={busy || pub.paused}
                          onClick={() => onAction('mark_performed', { note: actorNote })}
                        >
                          <IconCheck size={17} />
                          Mình diễn xong rồi!
                        </button>
                      </div>
                    ) : (
                      <p style={{ fontSize: 14, fontWeight: 700, color: '#285847' }}>
                        Bạn đã diễn xong! Chờ cả hội rồi Đạo Diễn xếp hạng nha.
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <h3 style={{ fontSize: 18, fontWeight: 700, color: '#203B32' }}>
                      Bạn là Đạo Diễn! Quan sát cả hội diễn trực tiếp ({(pub.performedIds ?? []).length}/{(pub.actorIds ?? []).length} xong)
                    </h3>
                    {priv.canDirectorAct && (
                      <button
                        type="button"
                        className="btn btn-coral btn-block"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('go_ranking')}
                      >
                        Mọi người diễn xong rồi — Bắt đầu xếp hạng!
                      </button>
                    )}
                  </>
                )}
              </div>
            )}

            {/* PHA 2: XẾP HẠNG */}
            {pub.phase === 'RANKING' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 12 }}>
                <h3 style={{ fontSize: 18, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                  {priv.canDirectorAct
                    ? 'Xếp từ Nhẹ nhất (trên) → Tới bến nhất (dưới):'
                    : `${playerName(pub.directorId)} đang xếp hạng màn diễn của cả hội…`}
                </h3>

                <div style={{ display: 'grid', gap: 8 }}>
                  {rankList.map((aid, idx) => (
                    <div
                      key={aid}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: '#FAF7F0',
                        border: '1px solid #DEDCD3',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 14.5, fontWeight: 700, color: '#203B32' }}>
                          #{idx + 1} · {playerName(aid)}
                        </div>
                        {pub.actorNotes?.[aid] && (
                          <div style={{ fontSize: 12, color: '#68736C' }}>“{pub.actorNotes[aid]}”</div>
                        )}
                      </div>
                      {priv.canDirectorAct && (
                        <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn btn-paper btn-sm"
                            disabled={idx === 0}
                            onClick={() => moveRank(idx, -1)}
                            style={{ minWidth: 36, padding: '4px 8px' }}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            className="btn btn-paper btn-sm"
                            disabled={idx === rankList.length - 1}
                            onClick={() => moveRank(idx, 1)}
                            style={{ minWidth: 36, padding: '4px 8px' }}
                          >
                            ↓
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {priv.canDirectorAct && (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('submit_ranking', { orderedIds: rankList })}
                  >
                    Chốt bảng xếp hạng & Mở số bí mật!
                  </button>
                )}
              </div>
            )}

            {/* PHA 3: MỞ SỐ */}
            {pub.phase === 'REVEAL' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                  +{pub.roundScore} điểm ăn ý!
                </span>
                <p style={{ fontSize: 14.5, fontWeight: 700, color: '#203B32' }}>{pub.lastActionNote}</p>
                <div style={{ display: 'grid', gap: 8, textAlign: 'left' }}>
                  {((pub.rankedOrder as string[]) ?? []).map((aid, idx, arr) => {
                    const num = pub.revealedNumbers?.[aid] ?? 0;
                    const prevNum = idx > 0 ? (pub.revealedNumbers?.[arr[idx - 1]] ?? 0) : -1;
                    const ok = idx === 0 || num > prevNum;
                    return (
                      <div
                        key={aid}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '10px 14px',
                          borderRadius: 14,
                          background: ok ? '#EAF2EC' : '#FFF2EE',
                          border: ok ? '1.5px solid #285847' : '1.5px solid #B9462E',
                          fontWeight: 700,
                        }}
                      >
                        <span>
                          #{idx + 1} · {playerName(aid)}
                        </span>
                        <span style={{ fontSize: 18, color: ok ? '#285847' : '#B9462E' }}>Số {num}</span>
                      </div>
                    );
                  })}
                </div>
                {priv.canDirectorAct && (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy || pub.paused}
                    onClick={() => onAction('next_round')}
                  >
                    {pub.roundNumber >= pub.totalRounds ? 'Tổng kết điểm ăn ý' : 'Vòng tiếp theo (Đổi Đạo Diễn)'}
                  </button>
                )}
              </div>
            )}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                  Diễn xuất đỉnh cao!
                </span>
                <h2 style={{ fontSize: 24, fontWeight: 800, color: '#203B32' }}>
                  Tổng điểm ăn ý: {pub.totalTeamScore} điểm!
                </h2>
                {isHost && (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy}
                    onClick={() => onAction('new_round')}
                  >
                    <IconShuffle size={18} />
                    Chơi lại ván Diễn Tới Bến mới
                  </button>
                )}
                <div style={{ textAlign: 'left' }}>
                  <PostGameActions
                    snapshot={snapshot}
                    currentGameId="dien-toi-ben"
                    awards={[{ label: 'Đoàn diễn ăn ý nhất quán', playerName: `${pub.totalTeamScore} điểm` }]}
                    onBackToLobby={() => onHostControl('end_game')}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================ */}
        {/* TRÒ #24 — Ê, ĐỨA NÀO CÙNG TAO?                               */}
        {/* ============================================================ */}
        {gameId === 'cung-tao-khong' && (
          <div style={{ display: 'grid', gap: 14 }}>
            {pub.phase === 'PLAYING' && priv.myTopCard && (() => {
              const cardMeta = CUNG_TAO_META[String(priv.myTopCard)] ?? CUNG_TAO_META.chot_don;
              const incoming = (priv.incomingOfferIds as string[]) ?? [];
              return (
                <>
                  {/* Thẻ hành động hiện tại cỡ siêu lớn */}
                  <div
                    style={{
                      background: '#FAF7F0',
                      border: `3px solid ${cardMeta.color}`,
                      borderRadius: 22,
                      padding: '20px 16px',
                      textAlign: 'center',
                      display: 'grid',
                      gap: 8,
                      boxShadow: '0 8px 20px rgba(32, 59, 50, 0.14)',
                    }}
                  >
                    <span
                      className="stamp"
                      style={{ margin: '0 auto', background: cardMeta.color, color: '#FAF7F0' }}
                    >
                      Còn {priv.myRemaining} thẻ trên tay
                    </span>
                    <h2 style={{ fontSize: 27, fontWeight: 800, color: cardMeta.color, lineHeight: 1.2 }}>
                      {cardMeta.title}
                    </h2>
                    <div style={{ fontSize: 16, fontWeight: 700, color: '#203B32' }}>
                      {cardMeta.callout}
                    </div>
                    <p style={{ fontSize: 13.5, color: '#68736C' }}>{cardMeta.desc}</p>
                  </div>

                  {incoming.length > 0 && (
                    <div
                      style={{
                        background: '#FEF7E7',
                        border: '2px solid #F2CB69',
                        borderRadius: 16,
                        padding: '10px 14px',
                        fontSize: 13.5,
                        fontWeight: 700,
                        color: '#203B32',
                        textAlign: 'center',
                      }}
                    >
                      {incoming.map((id) => playerName(id)).join(', ')} đang bấm chọn bạn! Nếu cùng thẻ thì bấm lại tên họ ngay!
                    </div>
                  )}

                  {/* Chọn tên bạn cùng thẻ để xác nhận khớp */}
                  <div className="hoi-printed-card" style={{ display: 'grid', gap: 10 }}>
                    <div style={{ fontSize: 13.5, fontWeight: 700, color: '#203B32', textAlign: 'center' }}>
                      Làm hành động xong rồi chạm tên đứa vừa làm cùng bạn:
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                      {((pub.playerOrder as string[]) ?? [])
                        .filter((pid) => pid !== snapshot.me.playerId)
                        .map((pid) => {
                          const isOffered = priv.myOfferTargetId === pid;
                          const isIncoming = incoming.includes(pid);
                          return (
                            <button
                              key={pid}
                              type="button"
                              className={`btn btn-sm ${
                                isIncoming ? 'btn-coral' : isOffered ? 'btn-pine' : 'btn-paper'
                              }`}
                              disabled={busy || pub.paused}
                              onClick={() => onAction('offer_match', { targetPlayerId: pid })}
                              style={{ minHeight: 46 }}
                            >
                              {isIncoming
                                ? `Chốt với ${playerName(pid)}!`
                                : isOffered
                                  ? `Đang chờ ${playerName(pid)}…`
                                  : playerName(pid)}
                            </button>
                          );
                        })}
                    </div>

                    <button
                      type="button"
                      className="btn btn-paper btn-block btn-sm"
                      disabled={busy || pub.paused || priv.myRemaining <= 1}
                      onClick={() => onAction('cycle_card')}
                    >
                      <IconShuffle size={15} />
                      Gọi mãi không ai trùng? Đảo thẻ này xuống đáy!
                    </button>
                  </div>

                  {pub.lastMatchNote && (
                    <p style={{ fontSize: 13.5, fontWeight: 600, color: '#285847', textAlign: 'center' }}>
                      {pub.lastMatchNote}
                    </p>
                  )}
                </>
              );
            })()}

            {pub.phase === 'GAME_OVER' && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                <span className="stamp stamp-mustard" style={{ margin: '0 auto' }}>
                  Xả sạch thẻ rồi!
                </span>
                <h2 style={{ fontSize: 24, fontWeight: 800, color: '#203B32' }}>
                  {Array.isArray(pub.winnerIds) && pub.winnerIds.length >= 2
                    ? `${(pub.winnerIds as string[]).map((id) => playerName(id)).join(' & ')} — Đồng chiến thắng!`
                    : `${playerName(pub.winnerId)} nhanh tay nhất hội — Chiến thắng!`}
                </h2>
                {isHost && (
                  <button
                    type="button"
                    className="btn btn-coral btn-block"
                    disabled={busy}
                    onClick={() => onAction('new_round')}
                  >
                    <IconShuffle size={18} />
                    Chơi tiếp ván mới
                  </button>
                )}
                <div style={{ textAlign: 'left' }}>
                  <PostGameActions
                    snapshot={snapshot}
                    currentGameId="cung-tao-khong"
                    awards={[{ label: 'Tay nhanh nhất homestay', playerName: playerName(pub.winnerId) }]}
                    onBackToLobby={() => onHostControl('end_game')}
                  />
                </div>
              </div>
            )}
          </div>
        )}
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
                Bỏ qua lượt / bước hiện tại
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
