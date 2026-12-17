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
  IconCrown,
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
import type { ClientRoomSnapshot, TodConfig } from '../lib/types';

interface LobbyScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  lastEventMessage: string | null;
  onLeaveRoom: () => void;
  onToggleReady: (ready: boolean) => void;
  onSelectGame: (gameId: GameId, config?: Partial<TodConfig>) => void;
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

  const featuredIds = new Set(GAMES.filter((g) => g.featured).map((g) => g.id));
  const visibleGames = showAllGames
    ? GAMES
    : GAMES.filter((g) => featuredIds.has(g.id) || g.id === room.selectedGameId);

  const canStart =
    isHost &&
    selectedGame.playableNow &&
    connectedPlayers.length >= selectedGame.minPlayers &&
    !busy;

  const missingPlayers = Math.max(0, selectedGame.minPlayers - connectedPlayers.length);

  return (
    <div className="hoi-board-canvas hoi-board-lobby">
      {/* Thanh trên sảnh: Trái logo nhỏ, Phải nút ba chấm (menu phòng) */}
      <header
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid var(--border-ink)',
          backgroundColor: 'var(--bg-paper)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <HoiLogo height={30} compact />
          {isHost && (
            <span className="stamp stamp-mustard" style={{ padding: '2px 9px' }}>
              <IconCrown size={12} />
              Chủ bàn
            </span>
          )}
        </div>

        <button
          type="button"
          className="btn-icon"
          aria-label="Mở menu phòng"
          onClick={() => menuDialogRef.current?.showModal()}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="2" />
            <circle cx="12" cy="12" r="2" />
            <circle cx="19" cy="12" r="2" />
          </svg>
        </button>
      </header>

      <div className="hoi-lobby-grid">
        {/* Cột trái: Mã mời gọn 1 hàng + Cảnh quán cà phê & Thành viên */}
        <div className="hoi-lobby-col hoi-lobby-sticky">
          {/* Khu mã mời 1 hàng gọn: Bàn AB7K9P — sao chép — QR */}
          <section
            aria-label="Thông tin mã phòng"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingBottom: 12,
              borderBottom: '1px solid var(--border-ink)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 14, color: 'var(--ink-muted)', fontWeight: 600 }}>Bàn</span>
              <span
                className="font-display"
                style={{ fontSize: 22, fontWeight: 700, letterSpacing: '0.08em', lineHeight: 1.1 }}
              >
                {room.code}
              </span>
              {room.hasPassword && (
                <span className="stamp stamp-mustard" style={{ padding: '2px 7px', fontSize: 11 }}>
                  <IconLock size={11} />
                  Khóa
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-paper btn-sm"
                onClick={handleCopyInvite}
                style={{ minHeight: 40 }}
              >
                {copyState === 'copied' ? <IconCheck size={15} /> : <IconCopy size={15} />}
                {copyState === 'copied' ? 'Đã chép mã' : 'Sao chép'}
              </button>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => qrDialogRef.current?.showModal()}
                aria-label="Mở mã QR mời bạn"
                style={{ minHeight: 40, padding: '0 12px' }}
              >
                <IconQrCode size={16} />
                QR
              </button>
            </div>
          </section>

          {/* Cảnh Sảnh “Bàn quen của hội” + Avatar bạn bè (không lặp danh sách bên dưới) */}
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

        {/* Cột phải: Chọn trò chơi (“Chơi gì giờ?” + “Chọn hộ hội”) + cấu hình 1 dòng */}
        <div className="hoi-lobby-col">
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

            {/* Lưới 2 cột bìa trò (không bắt kéo ngang qua 12 trò!) */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 10,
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
                      borderRadius: 16,
                      border: isSelected ? '2px solid var(--pine)' : '1px solid var(--border-ink)',
                      backgroundColor: isSelected ? 'var(--pine-tint)' : '#FFFFFF',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column',
                      opacity: !isHost && !isSelected ? 0.55 : 1,
                    }}
                  >
                    <div style={{ position: 'relative', width: '100%', aspectRatio: '16 / 10', overflow: 'hidden' }}>
                      <GameCoverArt gameId={game.id} />
                      {isSelected && (
                        <span
                          aria-label="Đang chọn"
                          style={{
                            position: 'absolute',
                            top: 8,
                            right: 8,
                            width: 24,
                            height: 24,
                            borderRadius: '50%',
                            backgroundColor: 'var(--pine)',
                            color: '#FFFFFF',
                            display: 'grid',
                            placeItems: 'center',
                          }}
                        >
                          <IconCheck size={14} />
                        </span>
                      )}
                    </div>
                    <div style={{ padding: '9px 10px 11px', display: 'grid', gap: 3 }}>
                      <span
                        style={{
                          fontWeight: 700,
                          fontSize: 14,
                          lineHeight: 1.3,
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {game.name}
                      </span>
                      <span
                        style={{
                          fontSize: 12,
                          color: notEnough ? 'var(--coral)' : 'var(--ink-muted)',
                          fontWeight: notEnough ? 600 : 400,
                        }}
                      >
                        {notEnough ? `Cần ${game.minPlayers}+ người` : game.players}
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

            {/* Thông tin trò đang chọn + cấu hình 1 dòng gọn (“Nhẹ nhàng · 60 giây · 8 lượt — Chỉnh”) */}
            <div
              style={{
                padding: '16px',
                borderRadius: 16,
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border-ink)',
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <span style={{ fontSize: 16, fontWeight: 700 }}>{selectedGame.name}</span>
                <GameGuideButton gameId={selectedGame.id} label="Hướng dẫn" />
              </div>
              <p style={{ fontSize: 14, color: 'var(--ink-muted)', lineHeight: 1.45 }}>
                {selectedGame.tagline}
              </p>

              {selectedGame.id === 'truth-or-dare' && (
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    paddingTop: 10,
                    borderTop: '1px solid var(--border-ink)',
                    fontSize: 14,
                  }}
                >
                  <span style={{ fontWeight: 600, color: 'var(--ink-primary)' }}>
                    {LEVEL_LABELS[room.todConfig.level]} ·{' '}
                    {room.todConfig.timerSeconds === 0 ? 'Không đếm giờ' : `${room.todConfig.timerSeconds} giây`} ·{' '}
                    {room.todConfig.totalRounds} lượt
                  </span>
                  {isHost && (
                    <button
                      type="button"
                      className="btn-text"
                      style={{ minHeight: 36, fontSize: 14 }}
                      onClick={() => configDialogRef.current?.showModal()}
                    >
                      <IconSliders size={15} />
                      Chỉnh
                    </button>
                  )}
                </div>
              )}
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
              Chơi {selectedGame.name}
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
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Chỉnh Thật hay Thách</h2>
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
