import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { PlayerAvatar } from '../components/illustrations/Avatars';
import { GameCoverArt } from '../components/illustrations/GameCovers';
import { RoomTableSeating } from '../components/RoomTableSeating';
import { GameGuideButton } from '../components/GameGuideModal';
import {
  IconArrowLeft,
  IconCheck,
  IconClose,
  IconCopy,
  IconCrown,
  IconLock,
  IconQrCode,
  IconSliders,
  IconWifi,
} from '../components/icons/HoiIcons';
import { GAMES, type GameId } from '../data/games';
import { GAME_GUIDES } from '../data/gameGuides';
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
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const { room, players, me } = snapshot;
  const isHost = me.isHost;
  const mePlayer = players.find((p) => p.id === me.playerId);
  const hostPlayer = players.find((p) => p.id === room.hostId);
  const selectedGame = GAMES.find((g) => g.id === room.selectedGameId) ?? GAMES[0];

  const connectedPlayers = players.filter((p) => p.connected);
  const readyCount = players.filter((p) => p.connected && p.isReady).length;
  const inviteUrl = `${window.location.origin}/r/${room.code}`;

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(inviteUrl, {
      width: 240,
      margin: 1,
      color: {
        dark: '#29251F',
        light: '#FAF5EC',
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

  const canStart =
    isHost &&
    selectedGame.playableNow &&
    connectedPlayers.length >= selectedGame.minPlayers &&
    !busy;

  return (
    <div className="hoi-board-canvas hoi-board-lobby">
      {/* Thanh trên sảnh phòng */}
      <header
        style={{
          padding: '10px 16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: '1px solid rgba(41, 37, 31, 0.14)',
          backgroundColor: 'rgba(250, 245, 236, 0.84)',
        }}
      >
        <button
          type="button"
          className="btn-ghost btn-sm"
          onClick={onLeaveRoom}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, border: 'none', padding: '0 4px' }}
        >
          <IconArrowLeft size={18} />
          <span>Rời phòng</span>
        </button>

        <span className={isHost ? 'stamp stamp-mustard' : 'stamp stamp-ink'}>
          {isHost ? (
            <>
              <IconCrown size={13} />
              Chủ phòng
            </>
          ) : (
            'Thành viên'
          )}
        </span>
      </header>

      <div className="hoi-lobby-grid">
        <div className="hoi-lobby-col hoi-lobby-sticky">
        {/* Vé phòng gọn — bỏ khung hộp dày, phân tách bằng đường kẻ mảnh */}
        <section
          aria-label="Thông tin mã phòng"
          style={{
            padding: '4px 2px 12px',
            borderBottom: '1px solid var(--border-ink)',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 2, flexWrap: 'wrap' }}>
                <span style={{ fontSize: 11.5, fontWeight: 700, letterSpacing: '0.07em', color: 'var(--ink-muted)' }}>
                  MÃ PHÒNG
                </span>
                {room.hasPassword && (
                  <span className="stamp stamp-mustard" style={{ padding: '1px 7px', fontSize: 10.5 }}>
                    <IconLock size={11} />
                    Có mật khẩu
                  </span>
                )}
              </div>
              <div
                className="font-display"
                style={{ fontSize: 25, fontWeight: 700, letterSpacing: '0.13em', lineHeight: 1.1 }}
              >
                {room.code}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
              <button
                type="button"
                className="btn btn-paper btn-sm"
                onClick={handleCopyInvite}
                style={{ minHeight: 36, padding: '0 10px', fontSize: 12.5, boxShadow: 'none' }}
              >
                {copyState === 'copied' ? <IconCheck size={14} /> : <IconCopy size={14} />}
                {copyState === 'copied' ? 'Đã chép' : 'Link mời'}
              </button>
              <button
                type="button"
                className="btn btn-pine btn-sm"
                onClick={() => qrDialogRef.current?.showModal()}
                style={{ minHeight: 36, padding: '0 10px', fontSize: 12.5, boxShadow: 'none' }}
              >
                <IconQrCode size={15} />
                QR
              </button>
            </div>
          </div>
          {copyState === 'failed' && (
            <div style={{ paddingTop: 6, fontSize: 12, color: 'var(--terracotta-dark)' }}>
              Không sao chép tự động được — hãy gửi mã <strong>{room.code}</strong> hoặc mở mã QR.
            </div>
          )}
        </section>

        {/* Sơ đồ ngồi quanh bàn chơi + thông báo ai vào / ai rời */}
        <RoomTableSeating
          players={players}
          myPlayerId={me.playerId}
          maxPlayers={room.maxPlayers}
          lastEventMessage={lastEventMessage}
        />

        {/* Danh sách chi tiết người chơi */}
        <section aria-labelledby="players-heading">
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <h2 id="players-heading" style={{ fontSize: 18, fontWeight: 700 }}>
              Trong phòng ({players.length}/{room.maxPlayers})
            </h2>
            <span style={{ fontSize: 13.5, color: 'var(--pine)', fontWeight: 600 }}>
              {readyCount}/{connectedPlayers.length} sẵn sàng
            </span>
          </div>

          <div
            style={{
              borderTop: '1px solid var(--border-ink-mid)',
              borderBottom: '1px solid var(--border-ink)',
            }}
          >
            {players.map((player, idx) => {
              const isMeRow = player.id === me.playerId;

              return (
                <div
                  key={player.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 10,
                    padding: '10px 4px',
                    borderBottom: idx < players.length - 1 ? '1px solid var(--border-ink)' : 'none',
                    opacity: player.connected ? 1 : 0.62,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <PlayerAvatar avatarId={player.avatar} size={36} />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                        <span
                          title={player.name}
                          style={{
                            fontWeight: 600,
                            fontSize: 14.5,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {player.name}
                        </span>
                        {isMeRow && (
                          <span style={{ fontSize: 12.5, color: 'var(--ink-muted)', fontWeight: 600, flexShrink: 0 }}>
                            (Bạn)
                          </span>
                        )}
                        {player.isHost && (
                          <span
                            title="Chủ phòng"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              color: 'var(--mustard-dark)',
                              flexShrink: 0,
                            }}
                          >
                            <IconCrown size={14} />
                          </span>
                        )}
                      </div>

                      {!player.connected && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            fontSize: 12.5,
                            color: 'var(--terracotta-dark)',
                          }}
                        >
                          <IconWifi size={13} />
                          Rớt mạng xíu — tụi mình vẫn giữ chỗ cho bạn.
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                    {isHost && !isMeRow && player.connected && (
                      <button
                        type="button"
                        onClick={() => onTransferHost(player.id)}
                        style={{
                          fontSize: 12.5,
                          fontWeight: 600,
                          color: 'var(--ink-muted)',
                          padding: '4px 8px',
                          borderRadius: 8,
                          border: '1px solid var(--border-ink)',
                        }}
                      >
                        Chuyển quyền
                      </button>
                    )}

                    {player.connected && (
                      <span
                        className={player.isReady ? 'stamp stamp-pine' : 'stamp stamp-ink'}
                        style={{ padding: '2px 9px', fontSize: 11.5 }}
                      >
                        {player.isReady ? (
                          <>
                            <IconCheck size={12} />
                            Sẵn sàng
                          </>
                        ) : (
                          'Đang đợi'
                        )}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
        </div>

        <div className="hoi-lobby-col">
        {/* Chọn trò chơi trong hộp */}
        <section aria-labelledby="pick-game-heading" style={{ minWidth: 0 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              marginBottom: 10,
            }}
          >
            <h2 id="pick-game-heading" style={{ fontSize: 18, fontWeight: 700 }}>
              {isHost ? 'Chọn trò để bắt đầu' : 'Trò chủ phòng đã chọn'}
            </h2>
            <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
              {selectedGame.number}/{GAMES.length}
            </span>
          </div>

          <div
            style={{
              display: 'flex',
              gap: 10,
              overflowX: 'auto',
              paddingBottom: 8,
              scrollSnapType: 'x mandatory',
            }}
          >
            {GAMES.map((game) => {
              const isSelected = game.id === room.selectedGameId;
              return (
                <button
                  key={game.id}
                  type="button"
                  disabled={!isHost && !isSelected}
                  onClick={() => isHost && onSelectGame(game.id)}
                  style={{
                    flex: '0 0 138px',
                    scrollSnapAlign: 'start',
                    textAlign: 'left',
                    borderRadius: 12,
                    border: isSelected
                      ? '1.75px solid var(--border-ink-strong)'
                      : '1px solid var(--border-ink)',
                    backgroundColor: isSelected ? 'var(--bg-card)' : 'var(--bg-paper-warm)',
                    boxShadow: isSelected ? 'var(--shadow-print-sm)' : 'none',
                    overflow: 'hidden',
                    opacity: !isHost && !isSelected ? 0.52 : 1,
                  }}
                >
                  <div style={{ position: 'relative' }}>
                    <GameCoverArt gameId={game.id} />
                    <span
                      style={{
                        position: 'absolute',
                        top: 6,
                        left: 6,
                        padding: '2px 7px',
                        borderRadius: 6,
                        fontSize: 11,
                        fontWeight: 700,
                        backgroundColor: isSelected ? 'var(--mustard)' : 'rgba(250, 245, 236, 0.94)',
                        color: 'var(--ink-primary)',
                        border: '1px solid var(--border-ink-strong)',
                      }}
                    >
                      {game.number}
                    </span>
                  </div>
                  <div style={{ padding: '8px 10px 10px' }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 13.5,
                        lineHeight: 1.28,
                        marginBottom: 3,
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {game.name}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ink-muted)' }}>{game.players}</div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Cấu hình trò đã chọn — nhẹ viền, dùng nền giấy ấm & khoảng trắng */}
          <div
            style={{
              marginTop: 12,
              padding: '14px 12px',
              borderRadius: 'var(--radius-md)',
              backgroundColor: 'rgba(250, 245, 236, 0.72)',
              borderTop: '1px solid var(--border-ink)',
              display: 'grid',
              gap: 12,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <IconSliders size={15} />
                  <span style={{ fontSize: 14.5, fontWeight: 700 }}>
                    {selectedGame.name}
                  </span>
                </div>
                <GameGuideButton gameId={selectedGame.id} label="Hướng dẫn chơi" />
              </div>
              <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)' }}>
                {selectedGame.tagline}
              </p>
              {/* Luật ngắn 3 bước đọc trong 10 giây ngay trước ván */}
              {GAME_GUIDES[selectedGame.id]?.steps?.length > 0 && (
                <ol
                  style={{
                    margin: '10px 0 0',
                    padding: '10px 0 0',
                    listStyle: 'none',
                    borderTop: '1px dashed var(--border-ink)',
                    display: 'grid',
                    gap: 5,
                  }}
                >
                  {GAME_GUIDES[selectedGame.id].steps.slice(0, 3).map((step, i) => (
                    <li
                      key={i}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '18px 1fr',
                        gap: 6,
                        fontSize: 12.5,
                        color: 'var(--ink-secondary)',
                        lineHeight: 1.4,
                      }}
                    >
                      <span style={{ fontWeight: 700, color: 'var(--pine)' }}>{i + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              )}
            </div>

            {selectedGame.id === 'truth-or-dare' ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <div>
                  <span className="field-label" style={{ marginBottom: 5 }}>
                    Mức độ câu hỏi
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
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
                        disabled={!isHost}
                        onClick={() => onSelectGame('truth-or-dare', { level: key })}
                        style={{
                          padding: '8px 6px',
                          borderRadius: 8,
                          fontSize: 13,
                          fontWeight: 600,
                          border:
                            room.todConfig.level === key
                              ? '1.5px solid var(--border-ink-strong)'
                              : '1px solid var(--border-ink-mid)',
                          backgroundColor:
                            room.todConfig.level === key ? 'var(--bg-card)' : 'transparent',
                          color: 'var(--ink-primary)',
                        }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <span className="field-label" style={{ marginBottom: 5 }}>
                      Đồng hồ mỗi lượt
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {([60, 90, 0] as const).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onSelectGame('truth-or-dare', { timerSeconds: sec })}
                          style={{
                            flex: 1,
                            padding: '7px 4px',
                            borderRadius: 8,
                            fontSize: 12.5,
                            fontWeight: 600,
                            border:
                              room.todConfig.timerSeconds === sec
                                ? '1.5px solid var(--border-ink-strong)'
                                : '1px solid var(--border-ink-mid)',
                            backgroundColor:
                              room.todConfig.timerSeconds === sec ? 'var(--bg-card)' : 'transparent',
                          }}
                        >
                          {sec === 0 ? 'Tự do' : `${sec}s`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="field-label" style={{ marginBottom: 5 }}>
                      Số vòng
                    </span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      {([6, 8, 12] as const).map((r) => (
                        <button
                          key={r}
                          type="button"
                          disabled={!isHost}
                          onClick={() => onSelectGame('truth-or-dare', { totalRounds: r })}
                          style={{
                            flex: 1,
                            padding: '7px 4px',
                            borderRadius: 8,
                            fontSize: 12.5,
                            fontWeight: 600,
                            border:
                              room.todConfig.totalRounds === r
                                ? '1.5px solid var(--border-ink-strong)'
                                : '1px solid var(--border-ink-mid)',
                            backgroundColor:
                              room.todConfig.totalRounds === r ? 'var(--bg-card)' : 'transparent',
                          }}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 13, color: 'var(--ink-muted)' }}>
                {selectedGame.players} • {selectedGame.duration}
              </p>
            )}
          </div>
        </section>

        {errorMessage && (
          <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
            {errorMessage}
          </p>
        )}
        </div>
      </div>

      {/* Thanh hành động cố định dưới cùng (fixed đúng chuẩn iOS Safari) */}
      <footer className="hoi-lobby-footer-bar">
        {isHost ? (
          <div style={{ display: 'grid', gap: 6 }}>
            <button
              type="button"
              className="btn btn-pine btn-block"
              disabled={!canStart}
              onClick={onStartGame}
            >
              {selectedGame.playableNow
                ? `Bắt đầu • ${selectedGame.name}`
                : `${selectedGame.name} (Sắp mở)`}
            </button>
            <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--ink-secondary)' }}>
              {connectedPlayers.length < selectedGame.minPlayers
                ? `Gọi thêm ít nhất ${selectedGame.minPlayers - connectedPlayers.length} người nữa rồi chơi nha.`
                : 'Ai vào sau vẫn tự động chơi tiếp từ vòng kế nha.'}
            </p>
          </div>
        ) : (
          <div style={{ display: 'grid', gap: 8 }}>
            <button
              type="button"
              className={`btn btn-block ${mePlayer?.isReady ? 'btn-paper' : 'btn-pine'}`}
              disabled={busy}
              onClick={() => onToggleReady(!mePlayer?.isReady)}
            >
              <IconCheck size={18} />
              {mePlayer?.isReady ? 'Đã sẵn sàng (Bấm để hủy)' : 'Tôi đã sẵn sàng'}
            </button>
            <p style={{ fontSize: 13, textAlign: 'center', color: 'var(--ink-secondary)' }}>
              Chờ <strong>{hostPlayer?.name ?? 'chủ bàn'}</strong> bấm bắt đầu…
            </p>
          </div>
        )}
      </footer>

      {/* Dialog Mã QR mời bạn (QR thật mã hóa link phòng) */}
      <dialog ref={qrDialogRef} className="hoi-dialog">
        <div className="dialog-inner" style={{ textAlign: 'center' }}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 19 }}>Quét để vào phòng</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999 }}
              onClick={() => qrDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={18} />
            </button>
          </div>

          <div
            style={{
              width: 224,
              height: 224,
              margin: '0 auto 14px',
              padding: 12,
              backgroundColor: '#FAF5EC',
              border: '1.5px solid var(--border-ink-strong)',
              borderRadius: 14,
              display: 'grid',
              placeItems: 'center',
            }}
          >
            {qrDataUrl ? (
              <img
                src={qrDataUrl}
                alt={`Mã QR vào phòng ${room.code}`}
                width={196}
                height={196}
                style={{ display: 'block', borderRadius: 6 }}
              />
            ) : (
              <span style={{ fontSize: 13, color: 'var(--ink-muted)' }}>Đang tạo mã QR…</span>
            )}
          </div>

          <div className="font-display" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '0.16em' }}>
            {room.code}
          </div>
          <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 4 }}>
            {room.hasPassword
              ? 'Phòng có bật mật khẩu • Nhắn mật khẩu cho bạn bè để vào'
              : 'Phòng mở • Quét QR hoặc nhập mã 6 ký tự là vào ngay'}
          </p>
        </div>
      </dialog>
    </div>
  );
};
