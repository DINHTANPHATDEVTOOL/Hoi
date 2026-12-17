import React, { useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClose, IconEye, IconEyeOff, IconPause, IconSearch } from '../components/icons/HoiIcons';
import type { ClientRoomSnapshot } from '../lib/types';

interface AiLaThuPhamScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

type ClueCategory = 'suspect' | 'location' | 'item';
type NoteState = 'unknown' | 'eliminated' | 'suspected';

interface ClueItemMeta {
  id: string;
  category: ClueCategory;
  name: string;
  hint: string;
}

const CLUE_CATALOG: ClueItemMeta[] = [
  // 6 Nghi phạm
  { id: 'sus-meo', category: 'suspect', name: 'Bạn Mèo', hint: 'Hay ngủ gật cạnh quầy bánh' },
  { id: 'sus-cho', category: 'suspect', name: 'Bạn Chó', hint: 'Đeo khăn đỏ, chạy khắp quán' },
  { id: 'sus-ech', category: 'suspect', name: 'Bạn Ếch', hint: 'Ôm ly trà sữa suốt cả buổi' },
  { id: 'sus-cao', category: 'suspect', name: 'Bạn Cáo', hint: 'Ánh mắt lúc nào cũng tò mò' },
  { id: 'sus-vit', category: 'suspect', name: 'Bạn Vịt', hint: 'Mặt tỉnh bơ không biến sắc' },
  { id: 'sus-gau', category: 'suspect', name: 'Bạn Gấu', hint: 'Ngơ ngác nhưng ăn siêu nhanh' },
  // 6 Địa điểm
  { id: 'loc-ban-cong', category: 'location', name: 'Ngoài ban công', hint: 'Gió mát, ít ai để ý' },
  { id: 'loc-quay-pha', category: 'location', name: 'Quầy pha chế', hint: 'Ngay sát tủ bánh kem' },
  { id: 'loc-goc-sach', category: 'location', name: 'Góc kệ sách', hint: 'Kín đáo sau giá gỗ' },
  { id: 'loc-ban-cua-so', category: 'location', name: 'Bàn cạnh cửa sổ', hint: 'Nắng chiếu rõ từng vụn bánh' },
  { id: 'loc-san-vuon', category: 'location', name: 'Sân vườn sau', hint: 'Có tiếng chim và chậu cây' },
  { id: 'loc-gac-xep', category: 'location', name: 'Gác xép gỗ', hint: 'Lên xuống hơi cót két' },
  // 6 Vật chứng
  { id: 'itm-muong-vang', category: 'item', name: 'Chiếc muỗng vàng', hint: 'Còn vương chút kem bơ' },
  { id: 'itm-khan-giay', category: 'item', name: 'Khăn giấy dính kem', hint: 'Vo tròn vội vàng' },
  { id: 'itm-nia-go', category: 'item', name: 'Chiếc nĩa gỗ', hint: 'Gãy mất một răng nhỏ' },
  { id: 'itm-nap-hop', category: 'item', name: 'Nắp hộp bánh rỗng', hint: 'Mở hé một bên góc' },
  { id: 'itm-vien-dau', category: 'item', name: 'Miếng dâu tây sót', hint: 'Rơi ngay cạnh chân ghế' },
  { id: 'itm-hoa-don', category: 'item', name: 'Tờ hóa đơn nhàu', hint: 'Ghi đúng 1 phần bánh cuối' },
];

const CLUE_BY_ID = new Map(CLUE_CATALOG.map((c) => [c.id, c]));
const SUSPECTS = CLUE_CATALOG.filter((c) => c.category === 'suspect');
const LOCATIONS = CLUE_CATALOG.filter((c) => c.category === 'location');
const ITEMS = CLUE_CATALOG.filter((c) => c.category === 'item');

function clueName(id: string): string {
  return CLUE_BY_ID.get(id)?.name ?? id;
}

function categoryLabel(cat: ClueCategory): string {
  if (cat === 'suspect') return 'Nghi phạm';
  if (cat === 'location') return 'Địa điểm';
  return 'Vật chứng';
}

export const AiLaThuPhamScreen: React.FC<AiLaThuPhamScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);
  const sheetRef = useRef<HTMLDialogElement>(null);

  const [activeTab, setActiveTab] = useState<'board' | 'notebook'>('board');
  const [sheetMode, setSheetMode] = useState<'suggest' | 'accuse'>('suggest');
  const [pickSuspect, setPickSuspect] = useState<string>(SUSPECTS[0].id);
  const [pickLocation, setPickLocation] = useState<string>(LOCATIONS[0].id);
  const [pickItem, setPickItem] = useState<string>(ITEMS[0].id);
  const [hideSecrets, setHideSecrets] = useState<boolean>(false);
  const [manualNotes, setManualNotes] = useState<Record<string, NoteState>>({});

  if (!snapshot.game) return null;

  const pub = snapshot.game.public as unknown as {
    phase: 'TURN_CHOICE' | 'REFUTING' | 'TURN_END' | 'GAME_OVER';
    paused: boolean;
    playerOrder: string[];
    activePlayerId: string;
    turnNumber: number;
    handCounts: Record<string, number>;
    publicCards: string[];
    eliminatedAccusers: string[];
    currentSuggestion: {
      askerId: string;
      suspectId: string;
      locationId: string;
      itemId: string;
      passedPlayerIds: string[];
      refuterId: string | null;
      hasRefuted: boolean;
    } | null;
    publicLogs: Array<{ id: string; text: string; turnNumber: number }>;
    winnerId: string | null;
    lastActionNote: string;
    solution: { suspectId: string; locationId: string; itemId: string } | null;
  };

  const priv = snapshot.game.private as unknown as {
    isSeated: boolean;
    waitingNextRound: boolean;
    myHand: string[];
    latestPrivateClue: { fromPlayerId: string; cardId: string } | null;
    myReceipts: Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>;
    matchingCardsToRefute: string[];
    canAccuse: boolean;
  };

  const isHost = snapshot.me.isHost;
  const isMyTurn = snapshot.me.playerId === pub.activePlayerId && priv.isSeated;
  const isMyRefute =
    pub.phase === 'REFUTING' &&
    pub.currentSuggestion?.refuterId === snapshot.me.playerId;

  const activePlayer = snapshot.players.find((p) => p.id === pub.activePlayerId);
  const refuterPlayer = snapshot.players.find((p) => p.id === pub.currentSuggestion?.refuterId);
  const winnerPlayer = snapshot.players.find((p) => p.id === pub.winnerId);

  // Tự động loại các lá đã biết chắc chắn (trên tay mình, bằng chứng chung, bằng chứng đã nhận)
  const knownEliminatedSet = useMemo(() => {
    const s = new Set<string>();
    for (const id of priv.myHand ?? []) s.add(id);
    for (const id of pub.publicCards ?? []) s.add(id);
    for (const r of priv.myReceipts ?? []) s.add(r.cardId);
    return s;
  }, [priv.myHand, pub.publicCards, priv.myReceipts]);

  const getNoteState = (id: string): NoteState => {
    if (manualNotes[id]) return manualNotes[id];
    if (knownEliminatedSet.has(id)) return 'eliminated';
    return 'unknown';
  };

  const cycleNote = (id: string) => {
    const cur = getNoteState(id);
    const next: NoteState =
      cur === 'unknown' ? 'eliminated' : cur === 'eliminated' ? 'suspected' : 'unknown';
    setManualNotes((prev) => ({ ...prev, [id]: next }));
  };

  const openTripleSheet = (mode: 'suggest' | 'accuse', presetLoc?: string) => {
    setSheetMode(mode);
    if (presetLoc) setPickLocation(presetLoc);
    sheetRef.current?.showModal();
  };

  const submitTriple = async () => {
    const ok = await onAction(sheetMode, {
      suspectId: pickSuspect,
      locationId: pickLocation,
      itemId: pickItem,
    });
    if (ok !== false) {
      sheetRef.current?.close();
    }
  };

  const badges: TablePlayerBadge[] = pub.playerOrder
    .map((pid) => snapshot.players.find((x) => x.id === pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      const isElim = pub.eliminatedAccusers.includes(pl.id);
      const isRef = pub.phase === 'REFUTING' && pub.currentSuggestion?.refuterId === pl.id;
      return {
        player: pl,
        isActive: isRef || (pub.phase !== 'REFUTING' && pub.activePlayerId === pl.id),
        subLabel: isElim ? 'Hết quyền phá án' : `${pub.handCounts[pl.id] ?? 0} lá`,
      };
    });

  const turnStatus =
    pub.phase === 'GAME_OVER'
      ? winnerPlayer
        ? `${winnerPlayer.name} đã phá án thành công!`
        : 'Hồ sơ bí mật đã mở!'
      : pub.phase === 'REFUTING'
      ? isMyRefute
        ? 'Tới lượt bạn đưa 1 bằng chứng kín'
        : `Đang chờ ${refuterPlayer?.name ?? 'bạn cùng bàn'} bác bỏ kín…`
      : isMyTurn
      ? pub.phase === 'TURN_END'
        ? 'Ghi sổ xong thì kết thúc lượt hoặc chốt thủ phạm'
        : 'Tới lượt bạn đặt nghi vấn hoặc chốt thủ phạm'
      : `Đang chờ ${activePlayer?.name ?? 'bạn cùng bàn'} điều tra…`;

  const playerName = (pid: string | null | undefined) =>
    snapshot.players.find((p) => p.id === pid)?.name ?? 'Bạn cùng bàn';

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="secret"
        gameId="ai-la-thu-pham"
        title="Ai Là Thủ Phạm?"
        roundLabel={`Lượt ${pub.turnNumber}`}
        isHost={isHost}
        paused={Boolean(pub.paused)}
        waitingNextRound={Boolean(priv.waitingNextRound) && pub.phase !== 'GAME_OVER'}
        onResume={() => onHostControl('resume')}
        onOpenHostMenu={() => hostMenuRef.current?.showModal()}
        playerBadges={badges}
        errorMessage={errorMessage}
      >
        <div
          style={{
            fontSize: 13,
            fontWeight: 700,
            color: isMyTurn || isMyRefute ? '#B9462E' : '#285847',
            marginBottom: 10,
            textAlign: 'center',
          }}
        >
          {turnStatus}
        </div>

        {/* Thanh chuyển nhanh Bàn điều tra / Sổ nghi vấn */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginBottom: 14,
            background: '#EFECE3',
            padding: 4,
            borderRadius: 14,
          }}
        >
          <button
            type="button"
            onClick={() => setActiveTab('board')}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 10,
              border: 'none',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              background: activeTab === 'board' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'board' ? '#203B32' : '#68736C',
            }}
          >
            Vụ án & Sơ đồ quán
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('notebook')}
            style={{
              flex: 1,
              height: 40,
              borderRadius: 10,
              border: 'none',
              fontWeight: 600,
              fontSize: 14,
              cursor: 'pointer',
              background: activeTab === 'notebook' ? '#FFFFFF' : 'transparent',
              color: activeTab === 'notebook' ? '#203B32' : '#68736C',
            }}
          >
            Sổ nghi vấn riêng
          </button>
        </div>

        {/* === TAB 1: BÀN ĐIỀU TRA === */}
        {activeTab === 'board' && (
          <div style={{ display: 'grid', gap: 16 }}>
            {/* Kết thúc ván */}
            {pub.phase === 'GAME_OVER' && pub.solution && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                <span className="stamp stamp-mustard" style={{ justifySelf: 'center' }}>
                  Hồ sơ bí mật đã mở
                </span>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                  {winnerPlayer ? `${winnerPlayer.name} phá án chuẩn xác!` : 'Thủ phạm đã cao chạy xa bay!'}
                </h2>
                <p style={{ fontSize: 14, color: '#68736C' }}>
                  Miếng bánh cuối cùng đã bị ăn bởi:
                </p>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(3, 1fr)',
                    gap: 8,
                    textAlign: 'center',
                  }}
                >
                  {[
                    { label: 'Thủ phạm', id: pub.solution.suspectId },
                    { label: 'Địa điểm', id: pub.solution.locationId },
                    { label: 'Vật chứng', id: pub.solution.itemId },
                  ].map((x) => (
                    <div
                      key={x.label}
                      style={{
                        padding: '10px 8px',
                        borderRadius: 14,
                        background: '#EAF2EC',
                      }}
                    >
                      <div style={{ fontSize: 11, color: '#68736C', marginBottom: 4 }}>{x.label}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>{clueName(x.id)}</div>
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
                    Mở vụ án mới
                  </button>
                )}
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="ai-la-thu-pham"
                  awards={
                    winnerPlayer ? [{ label: 'Thám tử phá án', playerName: winnerPlayer.name }] : []
                  }
                  onBackToLobby={() => onHostControl('end_game')}
                />
              </div>
            )}

            {/* Đang trong ván */}
            {pub.phase !== 'GAME_OVER' && (
              <>
                {/* Thẻ trạng thái trung tâm & Bằng chứng kín */}
                <div className="hoi-printed-card" style={{ display: 'grid', gap: 14 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="stamp stamp-pine">Vụ án miếng bánh cuối</span>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      style={{ minHeight: 36, padding: '4px 10px', fontSize: 13 }}
                      onClick={() => setHideSecrets((v) => !v)}
                    >
                      {hideSecrets ? <IconEye size={16} /> : <IconEyeOff size={16} />}
                      <span>{hideSecrets ? 'Hiện bài riêng' : 'Che bài riêng'}</span>
                    </button>
                  </div>

                  <p style={{ fontSize: 15, lineHeight: 1.5, color: '#203B32', fontWeight: 600 }}>
                    {pub.lastActionNote}
                  </p>

                  {/* Nếu đang có nghi vấn trong lượt */}
                  {pub.currentSuggestion && (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: 14,
                        background: '#FAF7F0',
                        border: '1px solid #DEDCD3',
                        display: 'grid',
                        gap: 8,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 600, color: '#68736C' }}>
                        Nghi vấn của {playerName(pub.currentSuggestion.askerId)}:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {[
                          pub.currentSuggestion.suspectId,
                          pub.currentSuggestion.locationId,
                          pub.currentSuggestion.itemId,
                        ].map((cid) => (
                          <span
                            key={cid}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              background: '#FFFFFF',
                              border: '1px solid #DEDCD3',
                              fontSize: 13,
                              fontWeight: 600,
                              color: '#203B32',
                            }}
                          >
                            {clueName(cid)}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pha REFUTING dành riêng cho người phải bác bỏ */}
                  {isMyRefute && (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        background: '#FFF7E5',
                        border: '1px solid #F2CB69',
                        display: 'grid',
                        gap: 10,
                      }}
                    >
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
                        Chỉ bạn thấy · Chọn 1 lá để bác bỏ kín cho {playerName(pub.currentSuggestion?.askerId)}:
                      </div>
                      <div style={{ display: 'grid', gap: 8 }}>
                        {priv.matchingCardsToRefute.map((cid) => (
                          <button
                            key={cid}
                            type="button"
                            className="btn btn-coral btn-block"
                            disabled={busy || pub.paused}
                            onClick={() => onAction('refute', { cardId: cid })}
                          >
                            Đưa kín: {clueName(cid)}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Bằng chứng kín vừa nhận (chỉ người hỏi / người bác bỏ thấy) */}
                  {priv.latestPrivateClue && (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        background: '#EAF2EC',
                        border: '1px solid #285847',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#285847' }}>
                        CHỈ BẠN THẤY · Bằng chứng kín từ {playerName(priv.latestPrivateClue.fromPlayerId)}
                      </div>
                      {hideSecrets ? (
                        <div style={{ fontSize: 14, color: '#68736C' }}>
                          Đang che bằng chứng. Bấm “Hiện bài riêng” để xem.
                        </div>
                      ) : (
                        <div style={{ fontSize: 17, fontWeight: 700, color: '#203B32' }}>
                          {clueName(priv.latestPrivateClue.cardId)}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Hành động chính theo lượt */}
                  {isMyTurn && pub.phase === 'TURN_CHOICE' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-coral"
                        disabled={busy || pub.paused}
                        onClick={() => openTripleSheet('suggest')}
                      >
                        <IconSearch size={18} />
                        <span>Đặt nghi vấn</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy || pub.paused || !priv.canAccuse}
                        onClick={() => openTripleSheet('accuse')}
                      >
                        <IconCheck size={18} />
                        <span>Chốt thủ phạm</span>
                      </button>
                    </div>
                  )}

                  {isMyTurn && pub.phase === 'TURN_END' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-coral"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('end_turn')}
                      >
                        Kết thúc lượt
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={busy || pub.paused || !priv.canAccuse}
                        onClick={() => openTripleSheet('accuse')}
                      >
                        Chốt thủ phạm
                      </button>
                    </div>
                  )}
                </div>

                {/* Sơ đồ quán cà phê 6 khu vực (chạm khu vực để hỏi nhanh khi tới lượt) */}
                <div style={{ display: 'grid', gap: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                    Sơ đồ quán nhỏ {isMyTurn && pub.phase === 'TURN_CHOICE' ? '· Chạm khu vực để đặt nghi vấn nhanh' : ''}
                  </div>
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, 1fr)',
                      gap: 8,
                    }}
                  >
                    {LOCATIONS.map((loc) => {
                      const note = getNoteState(loc.id);
                      const isAsked = pub.currentSuggestion?.locationId === loc.id;
                      return (
                        <button
                          key={loc.id}
                          type="button"
                          onClick={() => {
                            if (isMyTurn && pub.phase === 'TURN_CHOICE' && !busy && !pub.paused) {
                              openTripleSheet('suggest', loc.id);
                            } else {
                              setActiveTab('notebook');
                            }
                          }}
                          style={{
                            padding: '12px 10px',
                            borderRadius: 14,
                            textAlign: 'left',
                            cursor: 'pointer',
                            background: isAsked ? '#FFF7E5' : note === 'eliminated' ? '#F2F0E9' : '#FFFFFF',
                            border: isAsked
                              ? '2px solid #F2CB69'
                              : note === 'suspected'
                              ? '2px solid #B9462E'
                              : '1px solid #DEDCD3',
                            display: 'grid',
                            gap: 4,
                          }}
                        >
                          <span
                            style={{
                              fontSize: 13,
                              fontWeight: 700,
                              color: note === 'eliminated' ? '#8A938D' : '#203B32',
                              textDecoration: note === 'eliminated' ? 'line-through' : 'none',
                            }}
                          >
                            {loc.name}
                          </span>
                          <span style={{ fontSize: 11, color: '#68736C', lineHeight: 1.3 }}>
                            {note === 'eliminated' ? 'Đã loại' : note === 'suspected' ? 'Đang nghi' : 'Chưa rõ'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Tay bài bằng chứng riêng của mình */}
                {priv.isSeated && (
                  <div style={{ display: 'grid', gap: 8 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                      Bằng chứng trên tay bạn (chỉ bạn thấy · {priv.myHand.length} lá)
                    </div>
                    {hideSecrets ? (
                      <div
                        style={{
                          padding: 14,
                          borderRadius: 14,
                          background: '#FFFFFF',
                          border: '1px dashed #DEDCD3',
                          fontSize: 14,
                          color: '#68736C',
                          textAlign: 'center',
                        }}
                      >
                        Đã che tay bài để tránh nhìn lén.
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                        {priv.myHand.map((cid) => {
                          const meta = CLUE_BY_ID.get(cid);
                          return (
                            <div
                              key={cid}
                              style={{
                                padding: '8px 12px',
                                borderRadius: 12,
                                background: '#FFFFFF',
                                border: '1px solid #DEDCD3',
                                display: 'grid',
                                gap: 2,
                              }}
                            >
                              <span style={{ fontSize: 11, color: '#68736C' }}>
                                {meta ? categoryLabel(meta.category) : ''}
                              </span>
                              <span style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
                                {clueName(cid)}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {/* Bằng chứng chung (lá dư / người rời phòng) */}
                {pub.publicCards.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                      Bằng chứng chung trên bàn (chắc chắn không phải đáp án)
                    </div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {pub.publicCards.map((cid) => (
                        <span
                          key={cid}
                          style={{
                            padding: '5px 10px',
                            borderRadius: 999,
                            background: '#EAF2EC',
                            fontSize: 13,
                            fontWeight: 600,
                            color: '#285847',
                          }}
                        >
                          {clueName(cid)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Lịch sử ngắn */}
                {pub.publicLogs.length > 0 && (
                  <div style={{ display: 'grid', gap: 6 }}>
                    <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                      Diễn biến gần đây
                    </div>
                    <div style={{ display: 'grid', gap: 6 }}>
                      {pub.publicLogs.slice(0, 5).map((entry) => (
                        <div
                          key={entry.id}
                          style={{
                            fontSize: 13,
                            color: '#203B32',
                            padding: '8px 12px',
                            borderRadius: 10,
                            background: '#FFFFFF',
                            border: '1px solid #EBE8DF',
                          }}
                        >
                          {entry.text}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* === TAB 2: SỔ NGHI VẤN RIÊNG === */}
        {activeTab === 'notebook' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <p style={{ fontSize: 13, color: '#68736C' }}>
              Chạm từng mục để đổi trạng thái: <strong>Chưa rõ</strong> → <strong>Đã loại</strong> →{' '}
              <strong style={{ color: '#B9462E' }}>Đang nghi</strong>. Bài trên tay bạn và bằng chứng đã nhận được tự động loại sẵn.
            </p>

            {[
              { title: 'Nghi phạm (6)', items: SUSPECTS },
              { title: 'Địa điểm trong quán (6)', items: LOCATIONS },
              { title: 'Vật chứng (6)', items: ITEMS },
            ].map((group) => (
              <div key={group.title} style={{ display: 'grid', gap: 8 }}>
                <h3 style={{ fontSize: 15, fontWeight: 700, color: '#203B32' }}>{group.title}</h3>
                <div style={{ display: 'grid', gap: 6 }}>
                  {group.items.map((item) => {
                    const state = getNoteState(item.id);
                    const autoKnown = knownEliminatedSet.has(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => cycleNote(item.id)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 10,
                          padding: '10px 14px',
                          borderRadius: 12,
                          cursor: 'pointer',
                          textAlign: 'left',
                          background:
                            state === 'suspected'
                              ? '#FFF2EE'
                              : state === 'eliminated'
                              ? '#F3F1EA'
                              : '#FFFFFF',
                          border:
                            state === 'suspected'
                              ? '1.5px solid #B9462E'
                              : '1px solid #DEDCD3',
                        }}
                      >
                        <div>
                          <div
                            style={{
                              fontSize: 14,
                              fontWeight: 600,
                              color: state === 'eliminated' ? '#8A938D' : '#203B32',
                              textDecoration: state === 'eliminated' ? 'line-through' : 'none',
                            }}
                          >
                            {item.name}
                          </div>
                          <div style={{ fontSize: 12, color: '#68736C' }}>
                            {autoKnown ? 'Đã xác nhận vô can' : item.hint}
                          </div>
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background:
                              state === 'suspected'
                                ? '#B9462E'
                                : state === 'eliminated'
                                ? '#DEDCD3'
                                : '#EAF2EC',
                            color:
                              state === 'suspected'
                                ? '#FFFFFF'
                                : state === 'eliminated'
                                ? '#68736C'
                                : '#285847',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {state === 'suspected'
                            ? 'Đang nghi'
                            : state === 'eliminated'
                            ? 'Đã loại'
                            : 'Chưa rõ'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </BoardTableShell>

      {/* Bottom sheet chọn bộ 3: Đặt nghi vấn / Chốt thủ phạm */}
      <dialog ref={sheetRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">
            {sheetMode === 'suggest' ? 'Đặt nghi vấn mới' : 'Chốt thủ phạm cuối cùng'}
          </h3>
          <button
            type="button"
            className="btn-icon"
            aria-label="Đóng"
            onClick={() => sheetRef.current?.close()}
          >
            <IconClose size={20} />
          </button>
        </div>

        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 14 }}>
          {sheetMode === 'accuse' && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#FFF7E5',
                color: '#203B32',
                fontSize: 13,
              }}
            >
              Chốt đúng bạn thắng ngay! Nếu chốt sai, bạn mất quyền phá án nhưng vẫn giữ bài để bác bỏ giúp hội.
            </div>
          )}

          {[
            { label: '1. Ai gây chuyện?', list: SUSPECTS, value: pickSuspect, setter: setPickSuspect },
            { label: '2. Ở khu vực nào?', list: LOCATIONS, value: pickLocation, setter: setPickLocation },
            { label: '3. Bằng vật chứng gì?', list: ITEMS, value: pickItem, setter: setPickItem },
          ].map((sec) => (
            <div key={sec.label} style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#203B32' }}>{sec.label}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {sec.list.map((opt) => {
                  const selected = sec.value === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => sec.setter(opt.id)}
                      style={{
                        padding: '10px 10px',
                        borderRadius: 12,
                        fontSize: 13,
                        fontWeight: 600,
                        textAlign: 'left',
                        cursor: 'pointer',
                        background: selected ? '#EAF2EC' : '#FFFFFF',
                        color: '#203B32',
                        border: selected ? '2px solid #285847' : '1px solid #DEDCD3',
                      }}
                    >
                      {opt.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="hoi-dialog-footer">
          <button
            type="button"
            className="btn btn-coral btn-block"
            disabled={busy || pub.paused}
            onClick={submitTriple}
          >
            {sheetMode === 'suggest' ? 'Gửi nghi vấn cho cả bàn' : 'Xác nhận chốt thủ phạm'}
          </button>
        </div>
      </dialog>

      {/* Menu chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">Điều khiển bàn chơi</h3>
          <button
            type="button"
            className="btn-icon"
            aria-label="Đóng"
            onClick={() => hostMenuRef.current?.close()}
          >
            <IconClose size={20} />
          </button>
        </div>
        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 10 }}>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              onHostControl(pub.paused ? 'resume' : 'pause');
              hostMenuRef.current?.close();
            }}
          >
            <IconPause size={18} />
            <span>{pub.paused ? 'Tiếp tục ván chơi' : 'Tạm dừng ván chơi'}</span>
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-block"
            onClick={() => {
              onHostControl('skip_turn');
              hostMenuRef.current?.close();
            }}
          >
            Bỏ qua lượt đang bị kẹt
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            style={{ color: '#AF3442' }}
            onClick={() => {
              onHostControl('end_game');
              hostMenuRef.current?.close();
            }}
          >
            Kết thúc ván về sảnh
          </button>
        </div>
      </dialog>
    </div>
  );
};
