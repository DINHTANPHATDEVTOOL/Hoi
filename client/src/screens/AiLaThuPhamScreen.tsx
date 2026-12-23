import React, { useMemo, useRef, useState } from 'react';
import { BoardTableShell, type TablePlayerBadge } from '../components/BoardTableShell';
import { PostGameActions } from '../components/PostGameActions';
import { GameDialog } from '../components/ui/HoiGameUI';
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
type ClueMapId = 'quan-ca-phe' | 'nha-tren-doi' | 'chuyen-tau-dem';

interface ClueItemMeta {
  id: string;
  category: ClueCategory;
  name: string;
  hint: string;
}

interface BoardRoomZone {
  id: string;
  name: string;
  hint: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  doorTiles: Array<{ x: number; y: number }>;
  secretPassageTo: string | null;
  tint: string;
}

interface ClueMapConfig {
  id: ClueMapId;
  name: string;
  mysteryTitle: string;
  gridCols: number;
  gridRows: number;
  rooms: BoardRoomZone[];
}

const SUSPECTS: ClueItemMeta[] = [
  { id: 'sus-meo', category: 'suspect', name: 'Bạn Mèo', hint: 'Hay ngủ gật nhưng rất nhanh tay' },
  { id: 'sus-cho', category: 'suspect', name: 'Bạn Chó', hint: 'Đeo khăn đỏ, chạy khắp nơi' },
  { id: 'sus-ech', category: 'suspect', name: 'Bạn Ếch', hint: 'Ôm ly trà sữa suốt cả buổi' },
  { id: 'sus-cao', category: 'suspect', name: 'Bạn Cáo', hint: 'Ánh mắt lúc nào cũng tò mò' },
  { id: 'sus-vit', category: 'suspect', name: 'Bạn Vịt', hint: 'Mặt tỉnh bơ không biến sắc' },
  { id: 'sus-gau', category: 'suspect', name: 'Bạn Gấu', hint: 'Ngơ ngác nhưng ăn siêu nhanh' },
];

const ITEMS: ClueItemMeta[] = [
  { id: 'itm-muong-vang', category: 'item', name: 'Chân nến đồng', hint: 'Nặng tay, còn hơi ấm sáp nến' },
  { id: 'itm-khan-giay', category: 'item', name: 'Dây thừng gai', hint: 'Thắt nút vội vàng, còn sờn sợi' },
  { id: 'itm-nia-go', category: 'item', name: 'Dao gọt trái cây', hint: 'Lưỡi sắc gọn, giấu sau khay gỗ' },
  { id: 'itm-nap-hop', category: 'item', name: 'Cờ lê sắt', hint: 'Nặng trịch, bỏ quên cạnh cửa sổ' },
  { id: 'itm-vien-dau', category: 'item', name: 'Lọ thuốc ngủ', hint: 'Nắp mở hé, còn vài giọt đọng lại' },
  { id: 'itm-hoa-don', category: 'item', name: 'Tượng đá nặng', hint: 'Đế đá sứt nhẹ một góc' },
  { id: 'itm-chan-nen', category: 'item', name: 'Gậy đánh golf', hint: 'Cán dài, hơi trầy ở đầu gậy' },
];

const CLUE_ART_SRC: Record<string, string> = {
  'sus-meo': '/art/cards/clue/sus-meo.jpg',
  'sus-cho': '/art/cards/clue/sus-cho.jpg',
  'sus-ech': '/art/cards/clue/sus-ech.jpg',
  'sus-cao': '/art/cards/clue/sus-cao.jpg',
  'sus-vit': '/art/cards/clue/sus-vit.jpg',
  'sus-gau': '/art/cards/clue/sus-gau.jpg',
  'itm-muong-vang': '/art/cards/clue/itm-muong-vang.jpg',
  'itm-khan-giay': '/art/cards/clue/itm-khan-giay.jpg',
  'itm-nia-go': '/art/cards/clue/itm-nia-go.jpg',
  'itm-nap-hop': '/art/cards/clue/itm-nap-hop.jpg',
  'itm-vien-dau': '/art/cards/clue/itm-vien-dau.jpg',
  'itm-hoa-don': '/art/cards/clue/itm-hoa-don.jpg',
};

const MAP_IMAGE_SRC: Record<ClueMapId, string> = {
  'quan-ca-phe': '/art/maps/map-quan-ca-phe.jpg',
  'nha-tren-doi': '/art/maps/map-nha-tren-doi.jpg',
  'chuyen-tau-dem': '/art/maps/map-chuyen-tau-dem.jpg',
};

function DiceFaceSvg({ value }: { value: number }) {
  const pips: Record<number, Array<[number, number]>> = {
    1: [[18, 18]],
    2: [[11, 11], [25, 25]],
    3: [[11, 11], [18, 18], [25, 25]],
    4: [[11, 11], [25, 11], [11, 25], [25, 25]],
    5: [[11, 11], [25, 11], [18, 18], [11, 25], [25, 25]],
    6: [[11, 10], [25, 10], [11, 18], [25, 18], [11, 26], [25, 26]],
  };
  return (
    <svg width="36" height="36" viewBox="0 0 36 36" aria-label={`Xúc xắc ${value}`}>
      <rect x="2" y="2" width="32" height="32" rx="8" fill="#FFFFFF" stroke="#203B32" strokeWidth="2.2" />
      {(pips[value] ?? pips[1]).map(([cx, cy], idx) => (
        <circle key={idx} cx={cx} cy={cy} r="3" fill={value === 1 || value === 6 ? '#B9462E' : '#203B32'} />
      ))}
    </svg>
  );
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
  const [drawer, setDrawer] = useState<'none' | 'hand' | 'case' | 'maps'>('none');
  const [sheetMode, setSheetMode] = useState<'suggest' | 'accuse'>('suggest');
  const [pickSuspect, setPickSuspect] = useState<string>('');
  const [pickLocation, setPickLocation] = useState<string>('');
  const [pickItem, setPickItem] = useState<string>('');
  const [hideSecrets, setHideSecrets] = useState<boolean>(false);
  const [manualNotes, setManualNotes] = useState<Record<string, NoteState>>({});
  const [pendingSwitchMap, setPendingSwitchMap] = useState<{ id: ClueMapId; name: string } | null>(null);

  if (!snapshot.game) return null;

  const pub = snapshot.game.public as unknown as {
    phase: 'ROLL_DICE' | 'MOVING' | 'TURN_ACTION' | 'REFUTING' | 'TURN_END' | 'GAME_OVER';
    paused: boolean;
    mapId: ClueMapId;
    mapConfig: ClueMapConfig;
    availableMaps: Array<{ id: ClueMapId; name: string; mysteryTitle: string }>;
    activeSuspects: ClueItemMeta[];
    activeLocations: ClueItemMeta[];
    activeItems: ClueItemMeta[];
    playerOrder: string[];
    activePlayerId: string;
    turnNumber: number;
    pawnColors: Record<string, string>;
    positions: Record<string, { x: number; y: number; roomId: string | null }>;
    dice: [number, number] | null;
    stepsRemaining: number;
    reachableTiles: Array<{ x: number; y: number }>;
    reachableRoomIds: string[];
    handCounts: Record<string, number>;
    publicCards: string[];
    eliminatedAccusers: string[];
    currentSuggestion: {
      askerId: string;
      targetPlayerId: string;
      roomIdWhereAsked: string;
      suspectId: string;
      locationId: string;
      itemId: string;
      matched: boolean;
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
    coOccupants: string[];
    currentRoomId: string | null;
    secretPassageRoomId: string | null;
    canAskNow: boolean;
    latestPrivateClue: { fromPlayerId: string; cardId: string } | null;
    myReceipts: Array<{ fromPlayerId: string; cardId: string; turnNumber: number }>;
    matchingCardsToRefute: string[];
    canAccuse: boolean;
  };

  const map = pub.mapConfig;
  const activeSuspects = pub.activeSuspects ?? SUSPECTS;
  const activeLocations = pub.activeLocations ?? map.rooms.map((r) => ({ id: r.id, category: 'location' as const, name: r.name, hint: r.hint }));
  const activeItems = pub.activeItems ?? ITEMS;

  const clueById = useMemo(() => {
    const m = new Map<string, ClueItemMeta>();
    for (const c of [...SUSPECTS, ...ITEMS, ...activeSuspects, ...activeLocations, ...activeItems]) {
      m.set(c.id, c);
    }
    for (const r of map.rooms) {
      if (!m.has(r.id)) m.set(r.id, { id: r.id, category: 'location', name: r.name, hint: r.hint });
    }
    return m;
  }, [activeSuspects, activeLocations, activeItems, map.rooms]);

  const clueName = (id: string) => clueById.get(id)?.name ?? id;
  const playerName = (pid: string | null | undefined) =>
    snapshot.players.find((p) => p.id === pid)?.name ?? 'Bạn';

  const isHost = snapshot.me.isHost;
  const isMyTurn = snapshot.me.playerId === pub.activePlayerId && priv.isSeated;
  const isMyRefute =
    pub.phase === 'REFUTING' &&
    pub.currentSuggestion?.refuterId === snapshot.me.playerId;

  const activePlayer = snapshot.players.find((p) => p.id === pub.activePlayerId);
  const refuterPlayer = snapshot.players.find((p) => p.id === pub.currentSuggestion?.refuterId);
  const winnerPlayer = snapshot.players.find((p) => p.id === pub.winnerId);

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

  const openSheet = (mode: 'suggest' | 'accuse') => {
    setSheetMode(mode);
    setPickSuspect(activeSuspects[0]?.id ?? '');
    setPickLocation(activeLocations[0]?.id ?? '');
    setPickItem(activeItems[0]?.id ?? '');
    sheetRef.current?.showModal();
  };

  const submitSheet = async () => {
    const payload = {
      suspectId: pickSuspect || activeSuspects[0]?.id,
      locationId: pickLocation || activeLocations[0]?.id,
      itemId: pickItem || activeItems[0]?.id,
    };
    const ok = await onAction(sheetMode, payload);
    if (ok !== false) sheetRef.current?.close();
  };

  const reachableTileSet = useMemo(
    () => new Set((pub.reachableTiles ?? []).map((t) => `${t.x},${t.y}`)),
    [pub.reachableTiles]
  );
  const reachableRoomSet = useMemo(
    () => new Set(pub.reachableRoomIds ?? []),
    [pub.reachableRoomIds]
  );

  // Xây dựng các ô hành lang (những ô không nằm bên trong 6 phòng)
  const hallwayCells = useMemo(() => {
    const list: Array<{ x: number; y: number }> = [];
    for (let y = 0; y < map.gridRows; y += 1) {
      for (let x = 0; x < map.gridCols; x += 1) {
        const insideRoom = map.rooms.some((r) => x >= r.x1 && x <= r.x2 && y >= r.y1 && y <= r.y2);
        if (!insideRoom) list.push({ x, y });
      }
    }
    return list;
  }, [map]);

  const badges: TablePlayerBadge[] = pub.playerOrder
    .map((pid) => snapshot.players.find((x) => x.id === pid))
    .filter((p): p is NonNullable<typeof p> => Boolean(p))
    .map((pl) => {
      const isElim = pub.eliminatedAccusers.includes(pl.id);
      const isRef = pub.phase === 'REFUTING' && pub.currentSuggestion?.refuterId === pl.id;
      const pos = pub.positions[pl.id];
      const roomLabel = pos?.roomId ? clueName(pos.roomId) : 'Hành lang';
      return {
        player: pl,
        isActive: isRef || (pub.phase !== 'REFUTING' && pub.activePlayerId === pl.id),
        subLabel: isElim ? 'Hết quyền phá án' : roomLabel,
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
        : `Đang chờ ${refuterPlayer?.name ?? 'bạn cùng phòng'} bác bỏ kín…`
      : isMyTurn
      ? pub.phase === 'ROLL_DICE'
        ? 'Tới lượt bạn — Tung 2 xúc xắc để di chuyển quân cờ!'
        : pub.phase === 'MOVING'
        ? `Bạn có ${pub.stepsRemaining} bước — Chạm ô hoặc phòng sáng trên bản đồ!`
        : pub.phase === 'TURN_ACTION'
        ? priv.coOccupants.length > 0
          ? `Đang chung phòng với ${priv.coOccupants.map(playerName).join(', ')} — Hỏi nghi vấn ngay!`
          : 'Di chuyển xong — Kết thúc lượt hoặc Chốt thủ phạm'
        : 'Ghi sổ xong thì kết thúc lượt hoặc chốt thủ phạm'
      : `Đang chờ ${activePlayer?.name ?? 'bạn cùng bàn'} đi lượt…`;

  const canAskInRoom = Boolean(priv.canAskNow);

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--paper)' }}>
      <BoardTableShell
        theme="secret"
        gameId="ai-la-thu-pham"
        title="Ai Là Thủ Phạm?"
        roundLabel={`${map.name} · Lượt ${pub.turnNumber}`}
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

        {/* Chuyển nhanh Bàn cờ & Sổ nghi vấn */}
        <div
          style={{
            display: 'flex',
            gap: 8,
            marginBottom: 12,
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
            Bàn cờ & Quân cờ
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

        {/* === TAB 1: BÀN CỜ & QUÂN CỜ === */}
        {activeTab === 'board' && (
          <div style={{ display: 'grid', gap: 8, minWidth: 0, width: '100%' }}>
            {/* Dòng tên bản đồ gọn + nút Đổi bản đồ cho chủ phòng */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, minWidth: 0 }}>
              <span style={{ fontSize: 12.5, fontWeight: 700, color: '#203B32', minWidth: 0, flex: 1, lineHeight: 1.3 }}>
                🗺️ {map.name}
              </span>
              {isHost && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 36, padding: '0 10px', fontSize: 12, flexShrink: 0 }}
                  disabled={busy}
                  onClick={() => setDrawer('maps')}
                >
                  Đổi bản đồ
                </button>
              )}
            </div>

            {/* Xác nhận đổi bản đồ giữa ván */}
            {isHost && pendingSwitchMap && pendingSwitchMap.id !== pub.mapId && (
              <div
                role="alert"
                style={{
                  background: '#FEF7E7',
                  border: '1.5px solid #D6AD54',
                  borderRadius: 14,
                  padding: '12px 14px',
                  display: 'grid',
                  gap: 10,
                }}
              >
                <div style={{ fontSize: 13.5, fontWeight: 600, color: '#203B32', lineHeight: 1.45 }}>
                  Đổi sang bản đồ <strong>{pendingSwitchMap.name}</strong> sẽ kết thúc ván hiện tại và chia lại bài mới. Bạn chắc chắn muốn đổi?
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    disabled={busy}
                    className="btn btn-terracotta"
                    style={{ height: 40, padding: '0 14px', fontSize: 13.5 }}
                    onClick={async () => {
                      const target = pendingSwitchMap;
                      setPendingSwitchMap(null);
                      await onAction('switch_map', { mapId: target.id, confirmReset: true });
                    }}
                  >
                    Đổi bản đồ &amp; chia ván mới
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ height: 40, padding: '0 14px', fontSize: 13.5 }}
                    onClick={() => setPendingSwitchMap(null)}
                  >
                    Giữ ván đang chơi
                  </button>
                </div>
              </div>
            )}

            {/* Kết thúc ván */}
            {pub.phase === 'GAME_OVER' && pub.solution && (
              <div className="hoi-printed-card" style={{ display: 'grid', gap: 14, textAlign: 'center' }}>
                <span className="stamp stamp-mustard" style={{ justifySelf: 'center' }}>
                  Hồ sơ bí mật đã mở
                </span>
                <h2 style={{ fontSize: 22, fontWeight: 700, color: '#203B32' }}>
                  {winnerPlayer ? `${winnerPlayer.name} phá án chuẩn xác!` : 'Thủ phạm đã cao chạy xa bay!'}
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { label: 'Thủ phạm', id: pub.solution.suspectId },
                    { label: 'Phòng', id: pub.solution.locationId },
                    { label: 'Vật chứng', id: pub.solution.itemId },
                  ].map((x) => (
                    <div key={x.label} style={{ padding: '10px 8px', borderRadius: 14, background: '#EAF2EC' }}>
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
                    onClick={() => onAction('new_round', { mapId: pub.mapId })}
                  >
                    Mở vụ án mới
                  </button>
                )}
                <PostGameActions
                  snapshot={snapshot}
                  currentGameId="ai-la-thu-pham"
                  awards={winnerPlayer ? [{ label: 'Thám tử phá án', playerName: winnerPlayer.name }] : []}
                  onBackToLobby={() => onHostControl('end_game')}
                />
              </div>
            )}

            {/* === BÀN CỜ LƯỚI 9×7 (TRÁI) + THAO TÁC CHÍNH (PHẢI TRÊN DESKTOP / DÍNH ĐÁY TRÊN MOBILE) === */}
            {pub.phase !== 'GAME_OVER' && (
              <div className="hoi-clue-layout">
                {/* === BÀN CỜ MINH HỌA NGHỆ THUẬT 9×7 === */}
                <div
                  style={{
                    background: '#F4EFE4',
                    padding: 8,
                    borderRadius: 20,
                    border: '1px solid #DEDCD3',
                    boxShadow: '0 6px 20px rgba(32, 59, 50, 0.08)',
                  }}
                >
                  <div
                    style={{
                      position: 'relative',
                      width: '100%',
                      aspectRatio: '4 / 3',
                      borderRadius: 14,
                      overflow: 'hidden',
                      background: '#FAF7F0',
                    }}
                  >
                    <img
                      src={MAP_IMAGE_SRC[pub.mapId]}
                      alt={`Bản đồ ${map.name}`}
                      style={{
                        position: 'absolute',
                        inset: 0,
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        display: 'block',
                        pointerEvents: 'none',
                      }}
                    />

                    {/* Lưới tương tác 9×7 phủ khớp trực tiếp lên bản đồ minh họa */}
                    <div
                      style={{
                        position: 'absolute',
                        inset: '5.5% 4.5%',
                        display: 'grid',
                        gridTemplateColumns: `repeat(${map.gridCols}, minmax(0, 1fr))`,
                        gridTemplateRows: `repeat(${map.gridRows}, minmax(0, 1fr))`,
                        gap: 2,
                      }}
                    >
                      {/* 6 Phòng trên bản đồ */}
                      {map.rooms.map((room) => {
                        const canEnter = isMyTurn && pub.phase === 'MOVING' && reachableRoomSet.has(room.id);
                        const pawnsHere = pub.playerOrder.filter((pid) => pub.positions[pid]?.roomId === room.id);
                        const isMyRoom = priv.currentRoomId === room.id;
                        return (
                          <button
                            key={room.id}
                            type="button"
                            disabled={!canEnter || busy || pub.paused}
                            onClick={() => canEnter && onAction('move_to', { roomId: room.id })}
                            style={{
                              gridColumn: `${room.x1 + 1} / ${room.x2 + 2}`,
                              gridRow: `${room.y1 + 1} / ${room.y2 + 2}`,
                              background: canEnter
                                ? 'rgba(242, 203, 105, 0.34)'
                                : isMyRoom
                                ? 'rgba(40, 88, 71, 0.12)'
                                : 'transparent',
                              border: canEnter
                                ? '2.5px solid #B9462E'
                                : isMyRoom
                                ? '2px solid #285847'
                                : '1px solid transparent',
                              borderRadius: 10,
                              padding: '3px 2px',
                              cursor: canEnter ? 'pointer' : 'default',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              textAlign: 'center',
                            }}
                          >
                            <span
                              style={{
                                fontSize: 9.5,
                                fontWeight: 700,
                                color: '#203B32',
                                lineHeight: 1.15,
                                background: 'rgba(250, 247, 240, 0.93)',
                                padding: '2px 5px',
                                borderRadius: 8,
                                boxShadow: '0 1px 3px rgba(0,0,0,0.16)',
                                maxWidth: '100%',
                              }}
                            >
                              {room.name}
                            </span>

                            {/* Quân cờ các người chơi đang ở trong phòng này */}
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 3, justifyContent: 'center' }}>
                              {pawnsHere.map((pid) => {
                                const pColor = pub.pawnColors[pid] ?? '#285847';
                                const pName = playerName(pid);
                                const isAct = pub.activePlayerId === pid;
                                return (
                                  <span
                                    key={pid}
                                    title={pName}
                                    style={{
                                      width: 24,
                                      height: 24,
                                      borderRadius: '50%',
                                      background: pColor,
                                      color: '#FFFFFF',
                                      fontSize: 11,
                                      fontWeight: 700,
                                      display: 'grid',
                                      placeItems: 'center',
                                      border: isAct ? '2.5px solid #F2CB69' : '2px solid #FFFFFF',
                                      boxShadow: '0 3px 6px rgba(0,0,0,0.42)',
                                    }}
                                  >
                                    {pName.slice(0, 1).toUpperCase()}
                                  </span>
                                );
                              })}
                            </div>

                            {pawnsHere.length >= 2 ? (
                              <span
                                style={{
                                  fontSize: 8.5,
                                  fontWeight: 700,
                                  color: '#FAF7F0',
                                  background: 'rgba(185, 70, 46, 0.9)',
                                  padding: '1px 5px',
                                  borderRadius: 999,
                                }}
                              >
                                Đủ 2/2
                              </span>
                            ) : room.secretPassageTo ? (
                              <span
                                style={{
                                  fontSize: 8.5,
                                  fontWeight: 700,
                                  color: '#FAF7F0',
                                  background: 'rgba(32, 59, 50, 0.82)',
                                  padding: '1px 5px',
                                  borderRadius: 999,
                                }}
                              >
                                Lối bí mật
                              </span>
                            ) : (
                              <span />
                            )}
                          </button>
                        );
                      })}

                      {/* Các ô hành lang trong suốt phủ lên sàn minh họa */}
                      {hallwayCells.map(({ x, y }) => {
                        const key = `${x},${y}`;
                        const canStep = isMyTurn && pub.phase === 'MOVING' && reachableTileSet.has(key);
                        const pawnsHere = pub.playerOrder.filter(
                          (pid) => !pub.positions[pid]?.roomId && pub.positions[pid]?.x === x && pub.positions[pid]?.y === y
                        );
                        return (
                          <button
                            key={key}
                            type="button"
                            disabled={!canStep || busy || pub.paused}
                            onClick={() => canStep && onAction('move_to', { x, y })}
                            aria-label={`Ô hành lang ${x},${y}`}
                            style={{
                              gridColumn: x + 1,
                              gridRow: y + 1,
                              background: canStep ? 'rgba(40, 88, 71, 0.24)' : 'transparent',
                              border: canStep
                                ? '1.5px solid #285847'
                                : '1px solid rgba(32, 59, 50, 0.08)',
                              borderRadius: 6,
                              cursor: canStep ? 'pointer' : 'default',
                              padding: 0,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              position: 'relative',
                            }}
                          >
                            {pawnsHere.length > 0 ? (
                              <div style={{ display: 'flex', gap: 1 }}>
                                {pawnsHere.map((pid) => {
                                  const pColor = pub.pawnColors[pid] ?? '#285847';
                                  const pName = playerName(pid);
                                  const isAct = pub.activePlayerId === pid;
                                  return (
                                    <span
                                      key={pid}
                                      title={pName}
                                      style={{
                                        width: pawnsHere.length > 1 ? 18 : 24,
                                        height: pawnsHere.length > 1 ? 18 : 24,
                                        borderRadius: '50%',
                                        background: pColor,
                                        color: '#FFFFFF',
                                        fontSize: pawnsHere.length > 1 ? 9 : 11,
                                        fontWeight: 700,
                                        display: 'grid',
                                        placeItems: 'center',
                                        border: isAct ? '2.5px solid #F2CB69' : '2px solid #FFFFFF',
                                        boxShadow: '0 3px 6px rgba(0,0,0,0.42)',
                                      }}
                                    >
                                      {pName.slice(0, 1).toUpperCase()}
                                    </span>
                                  );
                                })}
                              </div>
                            ) : canStep ? (
                              <span
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: '50%',
                                  background: '#285847',
                                  boxShadow: '0 0 0 2px rgba(255,255,255,0.85)',
                                }}
                              />
                            ) : null}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Chú thích màu quân cờ */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 8, justifyContent: 'center' }}>
                    {pub.playerOrder.map((pid) => (
                      <span
                        key={pid}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          fontSize: 12,
                          fontWeight: 600,
                          color: '#203B32',
                        }}
                      >
                        <span
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            background: pub.pawnColors[pid] ?? '#285847',
                            display: 'inline-block',
                            border: '1.5px solid #FFFFFF',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.25)',
                          }}
                        />
                        {playerName(pid)}
                      </span>
                    ))}
                  </div>
                </div>

                {/* === CỘT / KHAY THAO TÁC CHÍNH: XÚC XẮC, HÀNH ĐỘNG & NGĂN BÀI/SỔ === */}
                <div className="hoi-clue-sidebar">
                <div className="hoi-printed-card" style={{ display: 'grid', gap: 10, padding: '12px 14px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    {pub.dice ? (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <DiceFaceSvg value={pub.dice[0]} />
                        <DiceFaceSvg value={pub.dice[1]} />
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#203B32' }}>
                          = {pub.dice[0] + pub.dice[1]} bước
                        </span>
                      </div>
                    ) : (
                      <span className="stamp stamp-pine">Lượt {pub.turnNumber}</span>
                    )}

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

                  <p style={{ fontSize: 14, color: '#203B32', fontWeight: 600, lineHeight: 1.45 }}>
                    {pub.lastActionNote}
                  </p>

                  {/* Công khai câu nghi vấn & kết quả ĐÚNG / SAI cho cả bàn (tuyệt đối KHÔNG hiện trúng bao nhiêu lá!) */}
                  {pub.currentSuggestion && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 14,
                        background: pub.currentSuggestion.matched ? '#EAF2EC' : '#FDF0F1',
                        border: pub.currentSuggestion.matched ? '1px solid #285847' : '1px solid #E5B4BA',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12, fontWeight: 700, color: '#203B32' }}>
                          {playerName(pub.currentSuggestion.askerId)} hỏi {playerName(pub.currentSuggestion.targetPlayerId)}:
                        </span>
                        <span
                          style={{
                            fontSize: 11.5,
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            background: pub.currentSuggestion.matched ? '#285847' : '#AF3442',
                            color: '#FFFFFF',
                          }}
                        >
                          {pub.currentSuggestion.matched ? 'Kết quả: ĐÚNG (có lá khớp)' : 'Kết quả: SAI (không khớp)'}
                        </span>
                      </div>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#203B32' }}>
                        {clueName(pub.currentSuggestion.suspectId)} · tại {clueName(pub.currentSuggestion.locationId)} · dùng {clueName(pub.currentSuggestion.itemId)}
                      </div>
                    </div>
                  )}

                  {/* Pha ROLL_DICE */}
                  {isMyTurn && pub.phase === 'ROLL_DICE' && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      <button
                        type="button"
                        className="btn btn-coral btn-block"
                        disabled={busy || pub.paused}
                        onClick={() => onAction('roll_dice')}
                      >
                        Tung 2 xúc xắc
                      </button>
                      <div style={{ display: 'grid', gridTemplateColumns: priv.secretPassageRoomId ? '1fr 1fr' : '1fr', gap: 8 }}>
                        {priv.secretPassageRoomId && (
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busy || pub.paused}
                            onClick={() => onAction('use_passage')}
                          >
                            Đi lối bí mật → {clueName(priv.secretPassageRoomId)}
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={busy || pub.paused || !priv.canAccuse}
                          onClick={() => openSheet('accuse')}
                        >
                          <IconCheck size={18} />
                          <span>Chốt thủ phạm</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Pha TURN_ACTION (sau khi di chuyển) */}
                  {isMyTurn && pub.phase === 'TURN_ACTION' && (
                    <div style={{ display: 'grid', gap: 8 }}>
                      {canAskInRoom ? (
                        <button
                          type="button"
                          className="btn btn-coral btn-block"
                          disabled={busy || pub.paused}
                          onClick={() => openSheet('suggest')}
                        >
                          <IconSearch size={18} />
                          <span>Hỏi nghi vấn {playerName(priv.coOccupants[0])}</span>
                        </button>
                      ) : (
                        <div
                          style={{
                            padding: '10px 12px',
                            borderRadius: 12,
                            background: '#FAF7F0',
                            fontSize: 13,
                            color: '#68736C',
                          }}
                        >
                          Chỉ người vừa bước vào phòng gặp bạn khác (người vào sau) mới có quyền hỏi nghi vấn.
                        </div>
                      )}
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={busy || pub.paused}
                          onClick={() => onAction('end_turn')}
                        >
                          Kết thúc lượt
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary"
                          disabled={busy || pub.paused || !priv.canAccuse}
                          onClick={() => openSheet('accuse')}
                        >
                          Chốt thủ phạm
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Pha REFUTING dành riêng cho người bị hỏi trong phòng */}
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
                        Chỉ mình bạn biết: Bạn trùng {priv.matchingCardsToRefute.length} lá! Chọn 1 lá bất kỳ đưa kín cho {playerName(pub.currentSuggestion?.askerId)}:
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

                  {/* Bằng chứng kín vừa nhận */}
                  {priv.latestPrivateClue && (
                    <div
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        background: '#EAF2EC',
                        border: '1px solid #285847',
                        display: 'grid',
                        gap: 4,
                      }}
                    >
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#285847' }}>
                        CHỈ BẠN THẤY · Bằng chứng kín từ {playerName(priv.latestPrivateClue.fromPlayerId)}
                      </div>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#203B32' }}>
                        {hideSecrets ? 'Đang che bằng chứng.' : clueName(priv.latestPrivateClue.cardId)}
                      </div>
                    </div>
                  )}

                  {/* Chủ phòng có thể xác nhận xong lượt bất cứ lúc nào khi đang chờ người chơi kết thúc lượt */}
                  {!isMyTurn && isHost && (pub.phase === 'TURN_ACTION' || pub.phase === 'TURN_END') && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      disabled={busy || pub.paused}
                      onClick={() => onAction('end_turn')}
                    >
                      Chủ phòng xác nhận xong lượt ({activePlayer?.name})
                    </button>
                  )}

                  {/* Pha TURN_END */}
                  {isMyTurn && pub.phase === 'TURN_END' && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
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
                        onClick={() => openSheet('accuse')}
                      >
                        Chốt thủ phạm
                      </button>
                    </div>
                  )}
                </div>

                {/* Khay mở nhanh Bài trên tay, Hồ sơ vụ án & Sổ nghi vấn (ngăn riêng để bàn cờ + hành động nằm gọn 1 màn hình mobile) */}
                <div style={{ display: 'grid', gridTemplateColumns: priv.isSeated ? '1fr 1fr 1fr' : '1fr 1fr', gap: 8 }}>
                  {priv.isSeated && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ minHeight: 44, padding: '0 8px', fontSize: 13 }}
                      onClick={() => setDrawer('hand')}
                    >
                      🃏 Bài ({priv.myHand.length})
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: 44, padding: '0 8px', fontSize: 13 }}
                    onClick={() => setActiveTab('notebook')}
                  >
                    📋 Sổ ghi chú
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    style={{ minHeight: 44, padding: '0 8px', fontSize: 13 }}
                    onClick={() => setDrawer('case')}
                  >
                    📁 Hồ sơ ({activeSuspects.length})
                  </button>
                </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* === TAB 2: SỔ NGHI VẤN RIÊNG === */}
        {activeTab === 'notebook' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <p style={{ fontSize: 13, color: '#68736C' }}>
              Chạm từng mục để đổi: <strong>Chưa rõ</strong> → <strong>Đã loại</strong> →{' '}
              <strong style={{ color: '#B9462E' }}>Đang nghi</strong>.
            </p>
            {[
              { title: `Nhân vật trong vụ án (${activeSuspects.length})`, items: activeSuspects },
              { title: `Phòng gây án (${activeLocations.length})`, items: activeLocations },
              { title: `Hung khí gây án (${activeItems.length})`, items: activeItems },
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
                          background: state === 'suspected' ? '#FFF2EE' : state === 'eliminated' ? '#F3F1EA' : '#FFFFFF',
                          border: state === 'suspected' ? '1.5px solid #B9462E' : '1px solid #DEDCD3',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {CLUE_ART_SRC[item.id] && (
                            <img
                              src={CLUE_ART_SRC[item.id]}
                              alt={item.name}
                              loading="lazy"
                              style={{
                                width: 36,
                                height: 36,
                                borderRadius: 9,
                                objectFit: 'cover',
                                flexShrink: 0,
                                opacity: state === 'eliminated' ? 0.45 : 1,
                              }}
                            />
                          )}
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
                        </div>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 700,
                            padding: '4px 10px',
                            borderRadius: 999,
                            background: state === 'suspected' ? '#B9462E' : state === 'eliminated' ? '#DEDCD3' : '#EAF2EC',
                            color: state === 'suspected' ? '#FFFFFF' : state === 'eliminated' ? '#68736C' : '#285847',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {state === 'suspected' ? 'Đang nghi' : state === 'eliminated' ? 'Đã loại' : 'Chưa rõ'}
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

      {/* Ngăn riêng: Bài bằng chứng trên tay bạn */}
      <GameDialog
        open={drawer === 'hand'}
        title={`Bằng chứng trên tay bạn (${priv.myHand.length} lá)`}
        onClose={() => setDrawer('none')}
      >
        <div style={{ display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 13, color: '#68736C' }}>Chỉ mình bạn nhìn thấy các lá này.</span>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ minHeight: 38, padding: '0 12px', fontSize: 13 }}
              onClick={() => setHideSecrets((v) => !v)}
            >
              {hideSecrets ? 'Hiện bài' : 'Che bài'}
            </button>
          </div>
          {hideSecrets ? (
            <div style={{ padding: 16, borderRadius: 12, background: '#FFFFFF', border: '1px dashed #DEDCD3', fontSize: 13.5, color: '#68736C', textAlign: 'center' }}>
              Đã che tay bài để tránh bạn ngồi cạnh nhìn lén.
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {priv.myHand.map((cid) => {
                const art = CLUE_ART_SRC[cid];
                return (
                  <div
                    key={cid}
                    style={{
                      borderRadius: 12,
                      overflow: 'hidden',
                      background: '#FFFFFF',
                      border: '1px solid #DEDCD3',
                      display: 'flex',
                      flexDirection: 'column',
                      textAlign: 'center',
                    }}
                  >
                    {art ? (
                      <img
                        src={art}
                        alt={clueName(cid)}
                        loading="lazy"
                        style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <div
                        style={{
                          width: '100%',
                          aspectRatio: '1 / 1',
                          background: '#EAF2EC',
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: 12,
                          fontWeight: 700,
                          color: '#285847',
                          padding: 6,
                        }}
                      >
                        Phòng
                      </div>
                    )}
                    <div style={{ padding: '6px 4px', fontSize: 12, fontWeight: 700, color: '#203B32', lineHeight: 1.2 }}>
                      {clueName(cid)}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </GameDialog>

      {/* Ngăn riêng: Danh sách hồ sơ vụ án & bằng chứng chung */}
      <GameDialog
        open={drawer === 'case'}
        title={`Hồ sơ vụ án (${activeSuspects.length} mỗi loại)`}
        onClose={() => setDrawer('none')}
      >
        <div style={{ display: 'grid', gap: 12, fontSize: 13.5, color: '#203B32', lineHeight: 1.55 }}>
          <div style={{ color: '#68736C', fontSize: 13 }}>
            1 thẻ mỗi loại được niêm phong làm đáp án, các thẻ còn lại chia đều cho người chơi.
          </div>
          <div><strong>Nhân vật:</strong> {activeSuspects.map((c) => c.name).join(', ')}</div>
          <div><strong>Phòng gây án:</strong> {activeLocations.map((c) => c.name).join(', ')}</div>
          <div><strong>Hung khí:</strong> {activeItems.map((c) => c.name).join(', ')}</div>
          {pub.publicCards.length > 0 && (
            <div style={{ display: 'grid', gap: 6, paddingTop: 6, borderTop: '1px solid #DEDCD3' }}>
              <strong>Bằng chứng chung trên bàn:</strong>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {pub.publicCards.map((cid) => (
                  <span key={cid} style={{ padding: '5px 10px', borderRadius: 999, background: '#EAF2EC', fontSize: 12.5, fontWeight: 600, color: '#285847' }}>
                    {clueName(cid)}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </GameDialog>

      {/* Ngăn riêng: Đổi bản đồ cho chủ phòng */}
      <GameDialog
        open={drawer === 'maps'}
        title="Chọn bản đồ vụ án"
        onClose={() => setDrawer('none')}
      >
        <div style={{ display: 'grid', gap: 8 }}>
          {pub.availableMaps.map((m) => {
            const active = m.id === pub.mapId;
            const isFreshStart =
              pub.phase === 'GAME_OVER' ||
              (pub.phase === 'ROLL_DICE' && pub.turnNumber <= 1 && !pub.dice);
            return (
              <button
                key={m.id}
                type="button"
                disabled={busy || active}
                className={active ? 'btn btn-coral btn-block' : 'btn btn-secondary btn-block'}
                style={{ minHeight: 46, justifyContent: 'space-between' }}
                onClick={() => {
                  setDrawer('none');
                  if (isFreshStart) {
                    setPendingSwitchMap(null);
                    onAction('switch_map', { mapId: m.id });
                  } else {
                    setPendingSwitchMap({ id: m.id, name: m.name });
                  }
                }}
              >
                <span>{m.name}</span>
                <span style={{ fontSize: 12, opacity: 0.85 }}>{active ? 'Đang chơi' : 'Chọn'}</span>
              </button>
            );
          })}
        </div>
      </GameDialog>

      {/* Bottom sheet: Hỏi nghi vấn chung phòng / Chốt thủ phạm */}
      <dialog ref={sheetRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">
            {sheetMode === 'suggest'
              ? `Đặt nghi vấn hỏi ${playerName(priv.coOccupants[0])}`
              : 'Chốt kết luận vụ án'}
          </h3>
          <button type="button" className="btn-icon" aria-label="Đóng" onClick={() => sheetRef.current?.close()}>
            <IconClose size={20} />
          </button>
        </div>

        <div className="hoi-dialog-body" style={{ display: 'grid', gap: 14 }}>
          {[
            { label: '1. Ai là người gây án / bị hại?', list: activeSuspects, value: pickSuspect, setter: setPickSuspect },
            { label: '2. Ở phòng nào?', list: activeLocations, value: pickLocation, setter: setPickLocation },
            { label: '3. Dùng hung khí gì?', list: activeItems, value: pickItem, setter: setPickItem },
          ].map((sec) => (
            <div key={sec.label} style={{ display: 'grid', gap: 8 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: '#203B32' }}>{sec.label}</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                {sec.list.map((opt) => {
                  const sel = (sec.value || sec.list[0]?.id) === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => sec.setter(opt.id)}
                      style={{
                        padding: '10px',
                        borderRadius: 12,
                        fontSize: 13,
                        fontWeight: 600,
                        textAlign: 'left',
                        cursor: 'pointer',
                        background: sel ? '#EAF2EC' : '#FFFFFF',
                        color: '#203B32',
                        border: sel ? '2px solid #285847' : '1px solid #DEDCD3',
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
            onClick={submitSheet}
          >
            {sheetMode === 'suggest' ? 'Gửi câu hỏi ngay' : 'Xác nhận chốt thủ phạm'}
          </button>
        </div>
      </dialog>

      {/* Menu chủ phòng */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">Điều khiển bàn chơi</h3>
          <button type="button" className="btn-icon" aria-label="Đóng" onClick={() => hostMenuRef.current?.close()}>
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
