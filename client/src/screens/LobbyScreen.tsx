import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { HoiLogo } from '../components/HoiLogo';
import { CafeLobbyScene } from '../components/CafeLobbyScene';
import { GameCoverArt } from '../components/illustrations/GameCovers';
import { GameGuideButton } from '../components/GameGuideModal';
import {
  IconCheck,
  IconClose,
  IconCopy,
  IconLock,
  IconQrCode,
  IconShuffle,
  IconSliders,
} from '../components/icons/HoiIcons';
import { GAMES, type GameId } from '../data/games';
import {
  loadMotionLevel,
  saveMotionLevel,
  subscribeMotionLevel,
  type MotionLevel,
} from '../lib/motionPrefs';
import type { ClientRoomSnapshot, GameRoomSettings, TodConfig } from '../lib/types';

interface LobbyScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  lastEventMessage: string | null;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onSelectGame: (
    gameId: GameId,
    config?: Partial<TodConfig>,
    gameSettings?: Partial<GameRoomSettings>
  ) => void;
  onTransferHost: (targetPlayerId: string) => void;
  onStartGame: () => void;
}

const LEVEL_LABELS: Record<TodConfig['level'], string> = {
  'nhe-nhang': 'Nhẹ nhàng',
  'sau-sac': 'Sâu sắc',
  'lay-loi': 'Lầy lội',
};

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  lastEventMessage,
  onLeaveRoom,
  onToggleReady,
  onSelectGame,
  onTransferHost,
  onStartGame,
}) => {
  const qrDialogRef = useRef<HTMLDialogElement>(null);
  const menuDialogRef = useRef<HTMLDialogElement>(null);
  const configDialogRef = useRef<HTMLDialogElement>(null);

  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [showAllGames, setShowAllGames] = useState(false);
  const [gameFilter, setGameFilter] = useState<
    'all' | 'quick' | 'fun' | 'heart' | 'deduction' | 'cards' | 'board'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [motionLevel, setMotionLevel] = useState<MotionLevel>(() => loadMotionLevel());

  useEffect(() => subscribeMotionLevel(setMotionLevel), []);

  const { room, players, me } = snapshot;
  const isHost = me.isHost;
  const mePlayer = players.find((p) => p.id === me.playerId);
  const hostPlayer = players.find((p) => p.id === room.hostId);
  const selectedGame = GAMES.find((g) => g.id === room.selectedGameId) ?? GAMES[0];

  const connectedPlayers = players.filter((p) => p.connected);
  const inviteUrl = `${window.location.origin}/r/${room.code}`;

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      color: {
        dark: '#203B32',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        // ignore
      });
    return () => {
      cancelled = true;
    };
  }, [inviteUrl]);

  const handleCopyInvite = async () => {
    let ok = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(inviteUrl);
        ok = true;
      } else {
        const area = document.createElement('textarea');
        area.value = inviteUrl;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand('copy');
        document.body.removeChild(area);
      }
    } catch {
      ok = false;
    }
    setCopyState(ok ? 'copied' : 'failed');
    window.setTimeout(() => setCopyState('idle'), 2200);
  };

  const handlePickRandomGame = () => {
    if (!isHost) return;
    const eligible = GAMES.filter(
      (g) =>
        g.playableNow &&
        connectedPlayers.length >= g.minPlayers &&
        connectedPlayers.length <= g.maxPlayers
    );
    const pool = eligible.length > 0 ? eligible : GAMES;
    const others = pool.filter((g) => g.id !== room.selectedGameId);
    const list = others.length > 0 ? others : pool;
    const pick = list[Math.floor(Math.random() * list.length)];
    if (pick) onSelectGame(pick.id);
  };

  const QUICK_GAME_IDS = new Set(['truth-or-dare', 'most-likely', 'pick-dont-dodge', 'lu-ngon-tu', 'noi-lien-coi', 'cung-tao-khong', 'gianh-mic-di']);
  const HEART_GAME_IDS = new Set(['how-well', 'anonymous-box', 'untold-stories', 'trip-missions', 'nhiem-vu-trong-ban']);
  const CARD_GAME_IDS = new Set(['tien-len', 'xi-dach', 'doi-sac', 'tin-hay-xao', 'meo-quay']);
  const DEDUCTION_GAME_IDS = new Set(['odd-one-out', 'two-truths-one-lie', 'ai-la-thu-pham', 'mat-thu-quan-nho', 'dem-o-hoi']);
  const BOARD_GAME_IDS = new Set(['co-ty-phu', 'co-ca-ngua', 'ai-la-thu-pham']);

  const featuredIds = new Set(GAMES.filter((g) => g.featured).map((g) => g.id));
  const normalizedQ = searchQuery.trim().toLowerCase();
  const filteredByTab = GAMES.filter((g) => {
    if (normalizedQ && !g.name.toLowerCase().includes(normalizedQ) && !g.tagline.toLowerCase().includes(normalizedQ)) {
      return false;
    }
    if (gameFilter === 'all') return true;
    if (gameFilter === 'quick') return QUICK_GAME_IDS.has(g.id);
    if (gameFilter === 'cards') return CARD_GAME_IDS.has(g.id);
    if (gameFilter === 'deduction') return DEDUCTION_GAME_IDS.has(g.id);
    if (gameFilter === 'heart') return HEART_GAME_IDS.has(g.id);
    if (gameFilter === 'board') return BOARD_GAME_IDS.has(g.id);
    return !CARD_GAME_IDS.has(g.id) && !BOARD_GAME_IDS.has(g.id) && !HEART_GAME_IDS.has(g.id);
  });
  // Sắp xếp ưu tiên trò đủ người chơi hiện tại lên trước
  const sortedGames = [...filteredByTab].sort((a, b) => {
    const aOk = connectedPlayers.length >= a.minPlayers ? 0 : 1;
    const bOk = connectedPlayers.length >= b.minPlayers ? 0 : 1;
    return aOk - bOk;
  });
  const visibleGames =
    showAllGames || gameFilter !== 'all' || normalizedQ.length > 0
      ? sortedGames
      : GAMES.filter((g) => featuredIds.has(g.id) || g.id === room.selectedGameId);

  const canStart =
    isHost &&
    selectedGame.playableNow &&
    connectedPlayers.length >= selectedGame.minPlayers &&
    !busy;

  const missingPlayers = Math.max(0, selectedGame.minPlayers - connectedPlayers.length);

  return (
    <div className="hoi-board-canvas hoi-board-lobby">
      {/* Thanh trên sảnh hợp nhất 1 dòng gọn: Logo + Bàn AB7K9P + Sao chép + QR + Menu ba chấm */}
      <header
        aria-label="Thông tin mã phòng"
        style={{
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          backgroundColor: '#F3EEE1',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <HoiLogo height={28} compact />
          <span style={{ color: 'var(--border-ink-mid)' }}>·</span>
          <span
            className="font-display"
            style={{ fontSize: 18, fontWeight: 700, letterSpacing: '0.07em', lineHeight: 1 }}
          >
            {room.code}
          </span>
          {room.hasPassword && (
            <IconLock size={14} color="var(--mustard-dark)" />
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
          <button
            type="button"
            className="btn btn-paper btn-sm"
            onClick={handleCopyInvite}
            style={{ minHeight: 36, padding: '0 10px', fontSize: 13 }}
          >
            {copyState === 'copied' ? <IconCheck size={14} /> : <IconCopy size={14} />}
            {copyState === 'copied' ? 'Đã chép' : 'Mã mời'}
          </button>
          <button
            type="button"
            className="btn-icon"
            onClick={() => qrDialogRef.current?.showModal()}
            aria-label="Mở mã QR mời bạn"
            style={{ width: 38, height: 38, minWidth: 38, minHeight: 38 }}
          >
            <IconQrCode size={18} />
          </button>
          <button
            type="button"
            className="btn-icon"
            aria-label="Mở menu phòng"
            onClick={() => menuDialogRef.current?.showModal()}
            style={{ width: 38, height: 38, minWidth: 38, minHeight: 38 }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="2" />
              <circle cx="12" cy="12" r="2" />
              <circle cx="19" cy="12" r="2" />
            </svg>
          </button>
        </div>
      </header>

      <div className="hoi-lobby-grid" style={{ paddingTop: 0 }}>
        {/* Cột trái: Không gian quán cà phê + 1 bàn duy nhất */}
        <div className="hoi-lobby-col hoi-lobby-sticky" style={{ margin: '0 -14px' }}>
          <CafeLobbyScene
            players={players}
            myPlayerId={me.playerId}
            maxPlayers={room.maxPlayers}
            selectedGameId={room.selectedGameId}
            isHost={isHost}
            lastEventMessage={lastEventMessage}
            onTransferHost={onTransferHost}
          />
        </div>

        {/* Cột phải: Chọn trò chơi trực tiếp trên nền kem liền mạch */}
        <div className="hoi-lobby-col" style={{ paddingTop: 6 }}>
          <section aria-labelledby="pick-game-heading" style={{ display: 'grid', gap: 14, minWidth: 0 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <h2 id="pick-game-heading" style={{ fontSize: 20, fontWeight: 700 }}>
                {isHost ? 'Chơi gì giờ?' : 'Trò chủ bàn chọn'}
              </h2>
              {isHost && (
                <button
                  type="button"
                  className="btn btn-soft btn-sm"
                  onClick={handlePickRandomGame}
                  style={{ minHeight: 38 }}
                >
                  <IconShuffle size={15} />
                  Chọn hộ hội
                </button>
              )}
            </div>

            {/* Thẻ tóm tắt & Chỉnh luật trò đang chọn đặt ngay đầu khu chọn trò — luôn thấy ngay cả khi mở đủ 25 trò */}
            <div
              style={{
                background: '#FFFFFF',
                border: '1.5px solid var(--pine)',
                borderRadius: 16,
                padding: '12px 14px',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 15.5, fontWeight: 700, color: 'var(--pine)' }}>
                  Đang chọn: {selectedGame.name}
                </span>
                <GameGuideButton gameId={selectedGame.id} label="Hướng dẫn" />
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                {selectedGame.tagline}
              </p>
              {(() => {
                const gs = room.gameSettings ?? {};
                const cfgSummary =
                  selectedGame.id === 'truth-or-dare'
                    ? `${LEVEL_LABELS[room.todConfig.level]} · ${
                        room.todConfig.timerSeconds === 0 ? 'Không đếm giờ' : `${room.todConfig.timerSeconds} giây`
                      } · ${room.todConfig.totalRounds} lượt`
                    : selectedGame.id === 'ca-dao-tuc-ngu'
                      ? `${gs.roundCount || 8} câu · ${gs.turnSeconds || 45} giây/lượt · Tối đa ${gs.maxAttempts || 3} lượt/câu`
                      : selectedGame.id === 'lu-ngon-tu'
                        ? `${gs.roundCount || 12} thẻ · ${gs.turnSeconds || 10} giây/thẻ`
                        : selectedGame.id === 'team-cipher'
                          ? `${gs.turnSeconds || 60} giây/lượt`
                          : selectedGame.id === 'most-likely'
                            ? `${gs.roundCount || 8} vòng bầu chọn`
                            : selectedGame.id === 'pick-dont-dodge'
                              ? `${gs.roundCount || 6} vòng chọn A/B`
                              : selectedGame.id === 'dien-toi-ben'
                                ? `${gs.roundCount || 6} vòng diễn xuất`
                                : selectedGame.id === 'cung-tao-khong'
                                  ? `${gs.roundCount || 6} thẻ hành động/người`
                                  : selectedGame.id === 'noi-lien-coi'
                                    ? `${gs.roundCount || 10} vòng · ${gs.turnSeconds || 5} giây/vòng`
                                    : selectedGame.id === 'chot-don-cai-nay'
                                      ? `Quảng cáo & hỏi xoáy: ${gs.turnSeconds || 30} giây`
                                      : selectedGame.id === 'gianh-mic-di'
                                        ? `${gs.roundCount || 10} đề mỗi ván`
                                        : selectedGame.id === 'nhiem-vu-trong-ban'
                                          ? `${gs.turnSeconds || 20} phút${gs.disableActionMissions ? ' · Tắt hành động' : ''}`
                                          : selectedGame.id === 'co-ty-phu'
                                            ? `Classic 40 ô · ${gs.tyPhuAutoRent === false ? 'Chủ đất bấm đòi thuê' : 'Hỗ trợ web tự thu thuê'}`
                                            : selectedGame.id === 'co-ca-ngua'
                                              ? `1 xúc xắc · 1/6 ra quân · ${gs.caNguaPlayForRanking === false ? 'Về nhất thắng ngay' : 'Chơi phân hạng'}${gs.caNguaMandatoryKick ? ' · Bắt buộc đá' : ''}`
                                              : null;

                if (!cfgSummary) return null;
                return (
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      paddingTop: 4,
                      borderTop: '1px dashed var(--border-ink)',
                      fontSize: 13.5,
                    }}
                  >
                    <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>{cfgSummary}</span>
                    {isHost && (
                      <button
                        type="button"
                        className="btn-text"
                        style={{ minHeight: 34, fontSize: 13.5 }}
                        onClick={() => configDialogRef.current?.showModal()}
                      >
                        <IconSliders size={15} />
                        Chỉnh luật
                      </button>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Tìm kiếm + 6 bộ lọc trò chơi trực quan */}
            <div style={{ display: 'grid', gap: 8 }}>
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (e.target.value.trim()) setShowAllGames(true);
                }}
                placeholder="🔍 Tìm tên trò trong 30 trò HỘI…"
                aria-label="Tìm trò chơi"
                className="input"
                style={{ minHeight: 42, fontSize: 14, borderRadius: 14 }}
              />
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {(
                  [
                    { id: 'all', label: `Tất cả (${GAMES.length})` },
                    { id: 'quick', label: 'Chơi nhanh' },
                    { id: 'fun', label: 'Cười cho vui' },
                    { id: 'heart', label: 'Tâm sự' },
                    { id: 'deduction', label: 'Suy luận' },
                    { id: 'cards', label: 'Đánh bài' },
                    { id: 'board', label: 'Bàn cờ' },
                  ] as const
                ).map((tab) => {
                  const active = gameFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      className={`hoi-3d-chip-btn ${active ? 'active' : ''}`}
                      style={{ minHeight: 32, padding: '0 11px', fontSize: 12 }}
                      onClick={() => {
                        setGameFilter(tab.id);
                        if (tab.id !== 'all') setShowAllGames(true);
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Danh sách trò gọn: ảnh bìa nhỏ gọn bên trái + tên, số người & 1 câu mô tả để lướt nhanh 30 trò */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))',
                gap: 8,
              }}
            >
              {visibleGames.map((game) => {
                const isSelected = game.id === room.selectedGameId;
                const notEnough = connectedPlayers.length < game.minPlayers;
                return (
                  <button
                    key={game.id}
                    type="button"
                    disabled={!isHost && !isSelected}
                    onClick={() => isHost && onSelectGame(game.id)}
                    style={{
                      position: 'relative',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 10,
                      padding: 8,
                      borderRadius: 14,
                      background: isSelected ? '#EAF2EC' : '#FFFFFF',
                      border: isSelected ? '2px solid var(--pine)' : '1px solid #DEDCD3',
                      opacity: !isHost && !isSelected ? 0.55 : 1,
                      cursor: isHost ? 'pointer' : 'default',
                      minWidth: 0,
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        position: 'relative',
                        width: 62,
                        height: 62,
                        borderRadius: 10,
                        overflow: 'hidden',
                        flexShrink: 0,
                      }}
                    >
                      <GameCoverArt gameId={game.id} />
                      {isSelected && (
                        <span
                          aria-label="Đang chọn"
                          style={{
                            position: 'absolute',
                            top: 4,
                            right: 4,
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            backgroundColor: 'var(--pine)',
                            color: '#FFFFFF',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <IconCheck size={11} />
                        </span>
                      )}
                    </div>
                    <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 2 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: 14,
                            lineHeight: 1.25,
                            color: isSelected ? 'var(--pine)' : 'var(--ink-primary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {game.name}
                        </span>
                        <span
                          style={{
                            fontSize: 11,
                            color: notEnough ? 'var(--coral)' : '#285847',
                            fontWeight: 700,
                            whiteSpace: 'nowrap',
                            flexShrink: 0,
                          }}
                        >
                          {notEnough ? `Cần ${game.minPlayers}+` : game.players}
                        </span>
                      </div>
                      <span
                        style={{
                          fontSize: 12,
                          color: 'var(--ink-muted)',
                          lineHeight: 1.3,
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        }}
                      >
                        {game.tagline}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <button
                type="button"
                className="btn-text"
                onClick={() => setShowAllGames((v) => !v)}
              >
                {showAllGames ? 'Thu gọn lại' : `Xem hết ${GAMES.length} trò`}
              </button>
            </div>
          </section>

          {errorMessage && (
            <p role="alert" style={{ fontSize: 14, color: 'var(--danger)', fontWeight: 600 }}>
              {errorMessage}
            </p>
          )}
        </div>
      </div>

      {/* Thanh hành động cố định dưới cùng */}
      <footer className="hoi-lobby-footer-bar">
        {isHost ? (
          <div style={{ display: 'grid', gap: 6 }}>
            <button
              type="button"
              className="btn btn-coral btn-block"
              disabled={!canStart}
              onClick={onStartGame}
            >
              {selectedGame.id === 'ua-ve-gi-vay' ? 'Chuyền nét thôi' : `Chơi ${selectedGame.name}`}
            </button>
            {missingPlayers > 0 && (
              <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-muted)', fontWeight: 600 }}>
                Rủ thêm {missingPlayers} người nữa nha.
              </p>
            )}
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 6 }}>
            <button
              type="button"
              className={`btn btn-block ${mePlayer?.isReady ? 'btn-soft' : 'btn-coral'}`}
              disabled={busy}
              onClick={() => onToggleReady(!mePlayer?.isReady)}
            >
              <IconCheck size={18} />
              {mePlayer?.isReady ? 'Đã sẵn sàng (Bấm để hủy)' : 'Tôi đã sẵn sàng'}
            </button>
            <p style={{ fontSize: 13.5, textAlign: 'center', color: 'var(--ink-muted)' }}>
              Chờ <strong>{hostPlayer?.name ?? 'chủ bàn'}</strong> bấm bắt đầu…
            </p>
          </div>
        )}
      </footer>

      {/* Bottom Sheet: Menu ba chấm (Hiệu ứng Đầy đủ/Nhẹ/Tắt + Rời phòng) */}
      <dialog ref={menuDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 16 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Tùy chọn bàn</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => menuDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 8 }}>
            <span className="field-label" style={{ marginBottom: 0 }}>
              Hiệu ứng chuyển động
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {(
                [
                  ['full', 'Đầy đủ'],
                  ['light', 'Nhẹ'],
                  ['off', 'Tắt'],
                ] as const
              ).map(([lvl, label]) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => saveMotionLevel(lvl)}
                  style={{
                    minHeight: 44,
                    borderRadius: 12,
                    fontSize: 14,
                    fontWeight: 600,
                    border:
                      motionLevel === lvl
                        ? '2px solid var(--pine)'
                        : '1px solid var(--border-ink)',
                    backgroundColor: motionLevel === lvl ? 'var(--pine-tint)' : '#FFFFFF',
                    color: 'var(--ink-primary)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
            <p style={{ fontSize: 12.5, color: 'var(--ink-muted)' }}>
              Chế độ Nhẹ tắt chuyển động nền quán cà phê, chỉ giữ hiệu ứng lật bài và mở kết quả.
            </p>
          </div>

          <button
            type="button"
            className="btn btn-paper btn-block"
            style={{ color: 'var(--danger)' }}
            onClick={() => {
              menuDialogRef.current?.close();
              onLeaveRoom();
            }}
          >
            Rời khỏi bàn này
          </button>
        </div>
      </dialog>

      {/* Bottom Sheet: Chỉnh cấu hình Thật hay Thách */}
      <dialog ref={configDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ display: 'grid', gap: 16 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Chỉnh luật · {selectedGame.name}</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => configDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
            {selectedGame.id === 'truth-or-dare' ? (
              <>
                <div>
                  <span className="field-label">Mức độ câu hỏi</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {(
                      [
                        ['nhe-nhang', 'Nhẹ nhàng'],
                        ['sau-sac', 'Sâu sắc'],
                        ['lay-loi', 'Lầy lội'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onSelectGame('truth-or-dare', { level: key })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border:
                            room.todConfig.level === key
                              ? '2px solid var(--pine)'
                              : '1px solid var(--border-ink)',
                          backgroundColor:
                            room.todConfig.level === key ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="field-label">Đồng hồ mỗi lượt</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([60, 90, 0] as const).map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onSelectGame('truth-or-dare', { timerSeconds: sec })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border:
                            room.todConfig.timerSeconds === sec
                              ? '2px solid var(--pine)'
                              : '1px solid var(--border-ink)',
                          backgroundColor:
                            room.todConfig.timerSeconds === sec ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {sec === 0 ? 'Tự do' : `${sec} giây`}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="field-label">Số lượt chơi</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([6, 8, 12] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => onSelectGame('truth-or-dare', { totalRounds: r })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border:
                            room.todConfig.totalRounds === r
                              ? '2px solid var(--pine)'
                              : '1px solid var(--border-ink)',
                          backgroundColor:
                            room.todConfig.totalRounds === r ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {r} lượt
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : selectedGame.id === 'ca-dao-tuc-ngu' ? (
              <>
                <div>
                  <span className="field-label">Số câu ca dao trong ván</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {([6, 8, 10, 12] as const).map((cnt) => {
                      const active = (room.gameSettings?.roundCount || 8) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => onSelectGame('ca-dao-tuc-ngu', undefined, { roundCount: cnt })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {cnt} câu
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Thời gian mô tả & đoán mỗi lượt</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {([30, 45, 60, 90] as const).map((sec) => {
                      const active = (room.gameSettings?.turnSeconds || 45) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onSelectGame('ca-dao-tuc-ngu', undefined, { turnSeconds: sec })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {sec}s
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Số lượt thử tối đa trước khi hòa câu</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
                    {([2, 3] as const).map((att) => {
                      const active = (room.gameSettings?.maxAttempts || 3) === att;
                      return (
                        <button
                          key={att}
                          type="button"
                          onClick={() => onSelectGame('ca-dao-tuc-ngu', undefined, { maxAttempts: att })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {att} lượt
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : selectedGame.id === 'lu-ngon-tu' ? (
              <>
                <div>
                  <span className="field-label">Số thẻ câu lú trong ván</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([8, 12, 16] as const).map((cnt) => {
                      const active = (room.gameSettings?.roundCount || 12) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => onSelectGame('lu-ngon-tu', undefined, { roundCount: cnt })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {cnt} thẻ
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Thời gian giải mã mỗi thẻ</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([10, 15, 20] as const).map((sec) => {
                      const active = (room.gameSettings?.turnSeconds || 10) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onSelectGame('lu-ngon-tu', undefined, { turnSeconds: sec })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {sec} giây
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : selectedGame.id === 'noi-lien-coi' ? (
              <>
                <div>
                  <span className="field-label">Số vòng chơi</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([8, 10, 16] as const).map((cnt) => {
                      const active = (room.gameSettings?.roundCount || 10) === cnt;
                      return (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => onSelectGame('noi-lien-coi', undefined, { roundCount: cnt })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {cnt} vòng
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Đồng hồ đếm ngược</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {([5, 7, 10] as const).map((sec) => {
                      const active = (room.gameSettings?.turnSeconds || 5) === sec;
                      return (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onSelectGame('noi-lien-coi', undefined, { turnSeconds: sec })}
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {sec} giây
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : selectedGame.id === 'chot-don-cai-nay' ? (
              <div>
                <span className="field-label">Thời gian quảng cáo &amp; hỏi xoáy</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {([20, 30, 45] as const).map((sec) => {
                    const active = (room.gameSettings?.turnSeconds || 30) === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onSelectGame('chot-don-cai-nay', undefined, { turnSeconds: sec })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {sec} giây
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : selectedGame.id === 'gianh-mic-di' ? (
              <div>
                <span className="field-label">Số đề mỗi ván</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                  {([6, 10, 12, 15] as const).map((cnt) => {
                    const active = (room.gameSettings?.roundCount || 10) === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onSelectGame('gianh-mic-di', undefined, { roundCount: cnt })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {cnt} đề
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : selectedGame.id === 'nhiem-vu-trong-ban' ? (
              <>
                <div>
                  <span className="field-label">Thời lượng trò chuyện</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                    {([15, 20, 25, 30] as const).map((mins) => {
                      const active = (room.gameSettings?.turnSeconds || 20) === mins;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() =>
                            onSelectGame('nhiem-vu-trong-ban', undefined, { turnSeconds: mins })
                          }
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 14,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {mins} phút
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Không gian ngồi chơi</span>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectGame('nhiem-vu-trong-ban', undefined, {
                        disableActionMissions: !room.gameSettings?.disableActionMissions,
                      })
                    }
                    style={{
                      width: '100%',
                      minHeight: 46,
                      borderRadius: 12,
                      padding: '8px 12px',
                      fontSize: 14,
                      fontWeight: 600,
                      border: room.gameSettings?.disableActionMissions
                        ? '2px solid var(--pine)'
                        : '1px solid var(--border-ink)',
                      backgroundColor: room.gameSettings?.disableActionMissions
                        ? 'var(--pine-tint)'
                        : '#FFFFFF',
                      textAlign: 'left',
                    }}
                  >
                    {room.gameSettings?.disableActionMissions
                      ? '✓ Đã tắt nhiệm vụ hành động (hợp quán nhỏ)'
                      : 'Bật đủ cả nhiệm vụ hành động (bấm để tắt nếu ngồi quán nhỏ)'}
                  </button>
                </div>
              </>
            ) : selectedGame.id === 'co-ty-phu' ? (
              <div>
                <span className="field-label">Chế độ thu tiền thuê</span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {[
                    { val: true, label: 'Hỗ trợ web (Tự thu)' },
                    { val: false, label: 'Classic (Chủ đất đòi)' },
                  ].map((opt) => {
                    const active = (room.gameSettings?.tyPhuAutoRent ?? true) === opt.val;
                    return (
                      <button
                        key={String(opt.val)}
                        type="button"
                        onClick={() =>
                          onSelectGame('co-ty-phu', undefined, { tyPhuAutoRent: opt.val })
                        }
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 13.5,
                          fontWeight: 600,
                          border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : selectedGame.id === 'co-ca-ngua' ? (
              <>
                <div>
                  <span className="field-label">Điều kiện kết thúc</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[
                      { val: true, label: 'Chơi phân hạng' },
                      { val: false, label: 'Về nhất thắng ngay' },
                    ].map((opt) => {
                      const active = (room.gameSettings?.caNguaPlayForRanking ?? true) === opt.val;
                      return (
                        <button
                          key={String(opt.val)}
                          type="button"
                          onClick={() =>
                            onSelectGame('co-ca-ngua', undefined, { caNguaPlayForRanking: opt.val })
                          }
                          style={{
                            minHeight: 44,
                            borderRadius: 12,
                            fontSize: 13.5,
                            fontWeight: 600,
                            border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                            backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                          }}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div>
                  <span className="field-label">Giao kèo đá quân</span>
                  <button
                    type="button"
                    onClick={() =>
                      onSelectGame('co-ca-ngua', undefined, {
                        caNguaMandatoryKick: !room.gameSettings?.caNguaMandatoryKick,
                      })
                    }
                    style={{
                      width: '100%',
                      minHeight: 44,
                      borderRadius: 12,
                      padding: '8px 12px',
                      fontSize: 13.5,
                      fontWeight: 600,
                      border: room.gameSettings?.caNguaMandatoryKick
                        ? '2px solid var(--pine)'
                        : '1px solid var(--border-ink)',
                      backgroundColor: room.gameSettings?.caNguaMandatoryKick
                        ? 'var(--pine-tint)'
                        : '#FFFFFF',
                      textAlign: 'left',
                    }}
                  >
                    {room.gameSettings?.caNguaMandatoryKick
                      ? '✓ Bắt buộc đá nếu có nước đá'
                      : 'Tùy chọn đá (không bắt buộc đá)'}
                  </button>
                </div>
              </>
            ) : selectedGame.id === 'team-cipher' ? (
              <div>
                <span className="field-label">Thời gian mỗi lượt diễn tả</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {([45, 60, 90] as const).map((sec) => {
                    const active = (room.gameSettings?.turnSeconds || 60) === sec;
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onSelectGame('team-cipher', undefined, { turnSeconds: sec })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {sec} giây
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div>
                <span className="field-label">Số vòng chơi</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {([6, 8, 12] as const).map((cnt) => {
                    const def = selectedGame.id === 'pick-dont-dodge' ? 6 : 8;
                    const active = (room.gameSettings?.roundCount || def) === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onSelectGame(selectedGame.id, undefined, { roundCount: cnt })}
                        style={{
                          minHeight: 44,
                          borderRadius: 12,
                          fontSize: 14,
                          fontWeight: 600,
                          border: active ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                          backgroundColor: active ? 'var(--pine-tint)' : '#FFFFFF',
                        }}
                      >
                        {cnt} vòng
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            className="btn btn-coral btn-block"
            onClick={() => configDialogRef.current?.close()}
          >
            Xong
          </button>
        </div>
      </dialog>

      {/* Bottom Sheet: Mã QR mời bạn */}
      <dialog ref={qrDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
          <div className="dialog-header" style={{ marginBottom: 0 }}>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Quét để vào bàn</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => qrDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div
            style={{
              width: 224,
              height: 224,
              margin: '0 auto',
              padding: 12,
              backgroundColor: '#FFFFFF',
              border: '1px solid var(--border-ink)',
              borderRadius: 16,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Mã QR vào bàn ${room.code}`}
                width={196}
                height={196}
                style={{ display: 'block', borderRadius: 6 }}
              />
            ) : (
              <span style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}>Đang tạo mã QR…</span>
            )}
          </div>

          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.14em' }}>
            {room.code}
          </div>
          <p style={{ fontSize: 14, color: 'var(--ink-muted)' }}>
            {room.hasPassword
              ? 'Bàn có bật mật khẩu — nhắn mật khẩu cho bạn bè để vào nha.'
              : 'Quét mã QR hoặc nhập mã 6 ký tự là ngồi vào bàn ngay.'}
          </p>
        </div>
      </dialog>
    </div>
  );
};
