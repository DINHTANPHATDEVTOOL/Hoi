import React, { useEffect, useRef, useState } from 'react';
import { HoiLogo } from '../components/HoiLogo';
import { AVATAR_OPTIONS, PlayerAvatar, type AvatarId } from '../components/illustrations/Avatars';
import { GameCoverArt } from '../components/illustrations/GameCovers';
import {
  IconCheck,
  IconClose,
  IconLock,
  IconPlusBox,
  IconTicketKey,
} from '../components/icons/HoiIcons';
import { GAMES } from '../data/games';
import type { PlayerProfile } from '../lib/profile';

interface HomeScreenProps {
  profile: PlayerProfile | null;
  onSaveProfile: (profile: PlayerProfile) => void;
  initialInviteCode: string | null;
  connected: boolean;
  busy: boolean;
  errorMessage: string | null;
  onClearError: () => void;
  onCreateRoom: (params: { name: string; avatar: AvatarId; password?: string }) => Promise<boolean>;
  onJoinRoom: (params: {
    roomCode: string;
    name: string;
    avatar: AvatarId;
    password?: string;
  }) => Promise<boolean>;
  onOpenDesignSystem: () => void;
  onOpenLegal: (tab: 'terms' | 'privacy') => void;
}

const AvatarCirclePicker: React.FC<{
  selected: AvatarId;
  onSelect: (id: AvatarId) => void;
  size?: number;
}> = ({ selected, onSelect, size = 44 }) => (
  <div className="hoi-avatar-circle-grid" role="radiogroup" aria-label="Chọn hình đại diện">
    {AVATAR_OPTIONS.map((av) => {
      const active = selected === av.id;
      return (
        <button
          key={av.id}
          type="button"
          role="radio"
          aria-checked={active}
          className={`hoi-avatar-circle-btn ${active ? 'is-active' : ''}`}
          onClick={() => onSelect(av.id)}
        >
          <span className="hoi-avatar-ring">
            <PlayerAvatar avatarId={av.id} size={size} />
            {active && (
              <span className="hoi-avatar-check" aria-hidden="true">
                <IconCheck size={10} />
              </span>
            )}
          </span>
          <span style={{ fontSize: 12, fontWeight: active ? 700 : 400, lineHeight: 1.2 }}>
            {av.label}
          </span>
        </button>
      );
    })}
  </div>
);

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  onSaveProfile,
  initialInviteCode,
  connected,
  busy,
  errorMessage,
  onClearError,
  onCreateRoom,
  onJoinRoom,
  onOpenDesignSystem,
  onOpenLegal,
}) => {
  const nameDialogRef = useRef<HTMLDialogElement>(null);
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const joinDialogRef = useRef<HTMLDialogElement>(null);

  const [nickname, setNickname] = useState(profile?.name ?? '');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarId>(profile?.avatar ?? 'fox');
  const [showAvatarGrid, setShowAvatarGrid] = useState(false);
  const [pendingAction, setPendingAction] = useState<'create' | 'join' | null>(null);

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [roomCode, setRoomCode] = useState(initialInviteCode ?? '');
  const [joinPassword, setJoinPassword] = useState('');
  const [showJoinPassword, setShowJoinPassword] = useState(false);
  const [showAllGames, setShowAllGames] = useState(false);
  const [homeFilter, setHomeFilter] = useState<
    'all' | 'quick' | 'fun' | 'heart' | 'deduction' | 'cards' | 'board'
  >('all');

  // Nếu vào từ link mời /r/XXXXXX, mở thẳng sheet Vào bàn (hoặc Nhập tên nếu chưa có tên)
  useEffect(() => {
    if (!initialInviteCode) return;
    setRoomCode(initialInviteCode);
    if (profile?.name) {
      joinDialogRef.current?.showModal();
    } else {
      setPendingAction('join');
      nameDialogRef.current?.showModal();
    }
  }, [initialInviteCode, profile]);

  const QUICK_IDS = new Set(['truth-or-dare', 'most-likely', 'pick-dont-dodge', 'lu-ngon-tu', 'noi-lien-coi', 'cung-tao-khong', 'gianh-mic-di']);
  const HEART_IDS = new Set(['how-well', 'anonymous-box', 'untold-stories', 'trip-missions', 'nhiem-vu-trong-ban']);
  const DEDUCTION_IDS = new Set(['odd-one-out', 'two-truths-one-lie', 'ai-la-thu-pham', 'mat-thu-quan-nho', 'dem-o-hoi']);
  const CARD_IDS = new Set(['tien-len', 'xi-dach', 'doi-sac', 'tin-hay-xao', 'meo-quay']);
  const BOARD_IDS = new Set(['co-ty-phu', 'co-ca-ngua', 'ai-la-thu-pham']);

  const featuredGames = GAMES.filter((g) => g.featured);
  const filteredGames = GAMES.filter((g) => {
    if (homeFilter === 'all') return true;
    if (homeFilter === 'quick') return QUICK_IDS.has(g.id);
    if (homeFilter === 'heart') return HEART_IDS.has(g.id);
    if (homeFilter === 'deduction') return DEDUCTION_IDS.has(g.id);
    if (homeFilter === 'cards') return CARD_IDS.has(g.id);
    if (homeFilter === 'board') return BOARD_IDS.has(g.id);
    return !HEART_IDS.has(g.id) && !CARD_IDS.has(g.id) && !BOARD_IDS.has(g.id);
  });
  const visibleGames = showAllGames || homeFilter !== 'all' ? filteredGames : featuredGames;

  const openNameSheet = (next: 'create' | 'join' | null) => {
    onClearError();
    setPendingAction(next);
    setShowAvatarGrid(false);
    nameDialogRef.current?.showModal();
  };

  const openCreate = () => {
    onClearError();
    if (!nickname.trim()) {
      openNameSheet('create');
      return;
    }
    createDialogRef.current?.showModal();
  };

  const openJoin = () => {
    onClearError();
    if (!nickname.trim()) {
      openNameSheet('join');
      return;
    }
    joinDialogRef.current?.showModal();
  };

  const handleNameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) return;
    onSaveProfile({ name: trimmed, avatar: selectedAvatar });
    nameDialogRef.current?.close();

    if (pendingAction === 'join' && initialInviteCode) {
      const ok = await onJoinRoom({
        roomCode: initialInviteCode,
        name: trimmed,
        avatar: selectedAvatar,
        password: joinPassword || undefined,
      });
      if (!ok) {
        joinDialogRef.current?.showModal();
      }
      setPendingAction(null);
      return;
    }

    if (pendingAction === 'create') {
      createDialogRef.current?.showModal();
    } else if (pendingAction === 'join') {
      joinDialogRef.current?.showModal();
    }
    setPendingAction(null);
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateRoom({
      name: nickname.trim(),
      avatar: selectedAvatar,
      password: usePassword ? password : undefined,
    });
    if (ok) createDialogRef.current?.close();
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onJoinRoom({
      roomCode,
      name: nickname.trim(),
      avatar: selectedAvatar,
      password: joinPassword || undefined,
    });
    if (ok) joinDialogRef.current?.close();
  };

  return (
    <div style={{ minHeight: '100dvh', backgroundColor: 'var(--bg-paper)' }}>
      <div className="hoi-home-wrap" style={{ maxWidth: 1120, margin: '0 auto' }}>
        {/* Hàng trên: Logo HỘI canh trái + Avatar nhỏ (nếu đã có danh tính) canh phải */}
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            marginBottom: 24,
          }}
        >
          <HoiLogo height={44} />

          {nickname.trim() ? (
            <button
              type="button"
              onClick={() => openNameSheet(null)}
              aria-label="Sửa tên và hình đại diện"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                minHeight: 44,
                padding: '4px 10px 4px 4px',
                borderRadius: 999,
                backgroundColor: '#FFFFFF',
                border: '1px solid var(--border-ink)',
                maxWidth: 185,
              }}
            >
              <PlayerAvatar avatarId={selectedAvatar} size={32} />
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 600,
                  color: 'var(--ink-primary)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {nickname}
              </span>
            </button>
          ) : !connected ? (
            <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--coral)' }}>
              Đang kết nối…
            </span>
          ) : null}
        </header>

        {/* Banner thân thiện khi máy chủ Render gói Free đang tỉnh giấc */}
        {!connected && (
          <div
            role="status"
            style={{
              marginBottom: 18,
              padding: '10px 14px',
              borderRadius: 14,
              background: '#FFF7E5',
              border: '1px solid #F2CB69',
              color: '#203B32',
              fontSize: 13.5,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <span
              aria-hidden="true"
              style={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                background: '#B9462E',
                flexShrink: 0,
              }}
            />
            <span>Đang đánh thức bàn HỘI (khoảng 20–40 giây nếu máy chủ vừa nghỉ)… Chờ chút xíu nha!</span>
          </div>
        )}

        {/* Khu Hero liền mạch: không khung viền hộp quanh tranh, chữ và nút nối thẳng vào cùng một không gian */}
        <section
          aria-label="Bắt đầu chơi HỘI"
          className="hoi-home-hero-grid"
          style={{ marginBottom: 36, alignItems: 'center' }}
        >
          <div style={{ display: 'grid', gap: 18 }}>
            <div style={{ display: 'grid', gap: 8 }}>
              <h1
                style={{
                  fontSize: 'clamp(30px, 5vw, 42px)',
                  lineHeight: 1.2,
                  fontWeight: 700,
                  color: 'var(--ink-primary)',
                }}
              >
                Có hội rồi, chơi thôi.
              </h1>
              <p
                style={{
                  fontSize: 16,
                  lineHeight: 1.5,
                  color: 'var(--ink-muted)',
                }}
              >
                Mở bàn, gửi mã, rủ bạn vào. Chơi 2–12 người trên điện thoại, không cần tài khoản.
              </p>
            </div>

            {/* Hai nút hành động chính trực tiếp trên nền kem */}
            <div style={{ display: 'grid', gap: 10, maxWidth: 380 }}>
              <button type="button" className="btn btn-coral btn-block" onClick={openCreate}>
                <IconPlusBox size={20} />
                Mở bàn
              </button>

              <button type="button" className="btn btn-paper btn-block" onClick={openJoin}>
                <IconTicketKey size={20} />
                Vào bàn
              </button>
            </div>

            {!connected && (
              <p style={{ fontSize: 13.5, color: 'var(--danger)', fontWeight: 600 }}>
                Đang nối lại với máy chủ… chờ một chút nha.
              </p>
            )}
          </div>

          {/* Minh họa nhóm bạn hòa mềm vào nền kem — KHÔNG đóng khung viền hộp */}
          <div style={{ position: 'relative', borderRadius: 24, overflow: 'hidden' }}>
            <img
              src="/art/hero-cabin-night.jpg"
              alt="Nhóm bạn quây quần chơi bài trên bàn"
              style={{
                display: 'block',
                width: '100%',
                aspectRatio: '16 / 10',
                objectFit: 'cover',
                objectPosition: 'center 35%',
              }}
            />
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                background:
                  'linear-gradient(180deg, rgba(250,247,240,0) 68%, rgba(250,247,240,0.88) 100%)',
                boxShadow: 'inset 0 0 28px 6px rgba(250, 247, 240, 0.55)',
                pointerEvents: 'none',
              }}
            />
          </div>
        </section>

        {/* Khu “Chơi gì giờ?” — thẻ hộp trò chơi gọn nhẹ + 6 bộ lọc dễ hiểu */}
        <section aria-labelledby="box-contents-heading" style={{ display: 'grid', gap: 14 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <h2 id="box-contents-heading" style={{ fontSize: 20, lineHeight: '28px', fontWeight: 800 }}>
              Chơi gì giờ?
            </h2>
            <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--ink-muted)' }}>
              {showAllGames || homeFilter !== 'all' ? `${visibleGames.length} trò` : '4 trò nổi bật'}
            </span>
          </div>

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
            ).map((chip) => {
              const active = homeFilter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  className={`hoi-3d-chip-btn ${active ? 'active' : ''}`}
                  style={{ minHeight: 34, padding: '0 12px', fontSize: 12.5 }}
                  onClick={() => {
                    setHomeFilter(chip.id);
                    if (chip.id !== 'all') setShowAllGames(true);
                  }}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(154px, 1fr))',
              gap: '14px 12px',
            }}
          >
            {visibleGames.map((game) => (
              <article
                key={game.id}
                className="hoi-game-panel"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  padding: 8,
                  borderRadius: 18,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    aspectRatio: '4 / 3',
                    borderRadius: 12,
                    overflow: 'hidden',
                  }}
                >
                  <GameCoverArt gameId={game.id} />
                </div>
                <div style={{ display: 'grid', gap: 3, padding: '0 2px 2px' }}>
                  <h3 style={{ fontSize: 14.5, fontWeight: 800, lineHeight: 1.3 }}>
                    {game.name}
                  </h3>
                  <p style={{ fontSize: 12, color: 'var(--ink-muted)', lineHeight: 1.35 }}>
                    {game.players}
                  </p>
                  <span
                    style={{
                      display: 'inline-block',
                      width: 'fit-content',
                      fontSize: 11,
                      fontWeight: 700,
                      color: 'var(--pine)',
                      background: 'var(--pine-tint)',
                      padding: '2px 8px',
                      borderRadius: 999,
                      marginTop: 2,
                    }}
                  >
                    {game.quickTag}
                  </span>
                </div>
              </article>
            ))}
          </div>

          {homeFilter === 'all' && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 4 }}>
              <button
                type="button"
                className="btn btn-paper"
                style={{ minHeight: 44, padding: '0 22px', fontSize: 14 }}
                onClick={() => setShowAllGames((v) => !v)}
              >
                {showAllGames ? 'Thu gọn lại' : `Xem tất cả ${GAMES.length} trò`}
              </button>
            </div>
          )}
        </section>

        {/* Chân trang tối giản — ẩn liên kết dev khỏi người chơi cuối */}
        <footer
          style={{
            marginTop: 32,
            paddingTop: 20,
            borderTop: '1px solid var(--border-ink)',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            fontSize: 13.5,
            color: 'var(--ink-muted)',
          }}
        >
          <span>HỘI — Chơi một chút, gần nhau hơn.</span>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
            <button
              type="button"
              className="btn-text"
              style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}
              onClick={() => onOpenLegal('terms')}
            >
              Điều khoản sử dụng
            </button>
            <span aria-hidden="true" style={{ opacity: 0.4 }}>·</span>
            <button
              type="button"
              className="btn-text"
              style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}
              onClick={() => onOpenLegal('privacy')}
            >
              Chính sách bảo mật
            </button>
            {import.meta.env.DEV && (
              <>
                <span aria-hidden="true" style={{ opacity: 0.4 }}>·</span>
                <button
                  type="button"
                  className="btn-text"
                  style={{ fontSize: 13.5, color: 'var(--ink-muted)' }}
                  onClick={onOpenDesignSystem}
                >
                  Hệ thống thiết kế
                </button>
              </>
            )}
          </div>
        </footer>
      </div>

      {/* Bottom Sheet 1: Nhập tên (“Hội gọi bạn là gì?”) — không bung cả lưới avatar ngay từ đầu */}
      <dialog ref={nameDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleNameSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Hội gọi bạn là gì?</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => nameDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <div>
              <label className="field-label" htmlFor="onboard-nickname">
                Tên của bạn
              </label>
              <input
                id="onboard-nickname"
                className="input-paper"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="Tên quen hay biệt danh đều được nha"
                maxLength={20}
                required
              />
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <PlayerAvatar avatarId={selectedAvatar} size={42} />
                <span style={{ fontSize: 14, color: 'var(--ink-muted)' }}>Hình đại diện</span>
              </div>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => setShowAvatarGrid((v) => !v)}
              >
                {showAvatarGrid ? 'Xong' : 'Đổi hình'}
              </button>
            </div>

            {showAvatarGrid && (
              <AvatarCirclePicker
                selected={selectedAvatar}
                onSelect={setSelectedAvatar}
                size={42}
              />
            )}

            <button type="submit" className="btn btn-coral btn-block">
              Vào thôi
            </button>
          </div>
        </form>
      </dialog>

      {/* Bottom Sheet 2: Mở bàn (gọn: dòng danh tính + công tắc mật khẩu + nút chính) */}
      <dialog ref={createDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleCreateSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Mở bàn</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => createDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingBottom: 12,
                borderBottom: '1px solid var(--border-ink)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <PlayerAvatar avatarId={selectedAvatar} size={38} />
                <span
                  style={{
                    fontSize: 16,
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nickname}
                </span>
              </div>
              <button
                type="button"
                className="btn-text"
                style={{ fontSize: 14 }}
                onClick={() => {
                  createDialogRef.current?.close();
                  openNameSheet('create');
                }}
              >
                Sửa
              </button>
            </div>

            <div style={{ display: 'grid', gap: 10 }}>
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: 15,
                  fontWeight: 600,
                  minHeight: 44,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <IconLock size={18} />
                  Đặt mật khẩu
                </span>
                <input
                  type="checkbox"
                  checked={usePassword}
                  onChange={(e) => setUsePassword(e.target.checked)}
                  style={{ width: 20, height: 20, accentColor: 'var(--pine)' }}
                />
              </label>

              {usePassword && (
                <div>
                  <label className="field-label" htmlFor="create-password">
                    Mật khẩu (4–16 ký tự)
                  </label>
                  <input
                    id="create-password"
                    className="input-paper"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu cho bàn"
                    minLength={4}
                    maxLength={16}
                    required
                  />
                </div>
              )}
            </div>

            {errorMessage && (
              <p role="alert" style={{ fontSize: 14, color: 'var(--danger)', fontWeight: 600 }}>
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-coral btn-block"
              disabled={busy || !connected}
            >
              {busy ? 'Đang mở bàn…' : 'Mở bàn ngay'}
            </button>
          </div>
        </form>
      </dialog>

      {/* Bottom Sheet 3: Vào bàn của bạn */}
      <dialog ref={joinDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleJoinSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Vào bàn của bạn</h2>
            <button
              type="button"
              className="btn-icon"
              onClick={() => joinDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={20} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                paddingBottom: 12,
                borderBottom: '1px solid var(--border-ink)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <PlayerAvatar avatarId={selectedAvatar} size={38} />
                <span
                  style={{
                    fontSize: 16,
                    fontWeight: 600,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {nickname}
                </span>
              </div>
              <button
                type="button"
                className="btn-text"
                style={{ fontSize: 14 }}
                onClick={() => {
                  joinDialogRef.current?.close();
                  openNameSheet('join');
                }}
              >
                Sửa
              </button>
            </div>

            <div>
              <label className="field-label" htmlFor="join-code">
                Mã bàn 6 ký tự
              </label>
              <input
                id="join-code"
                className="input-paper input-code"
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                }
                placeholder="AB7K9P"
                minLength={6}
                maxLength={6}
                required
              />
            </div>

            {showJoinPassword ? (
              <div>
                <label className="field-label" htmlFor="join-pass">
                  Mật khẩu bàn
                </label>
                <input
                  id="join-pass"
                  className="input-paper"
                  type="password"
                  value={joinPassword}
                  onChange={(e) => setJoinPassword(e.target.value)}
                  placeholder="Nhập mật khẩu nếu chủ bàn có đặt"
                />
              </div>
            ) : (
              <button
                type="button"
                className="btn-text"
                style={{ justifySelf: 'start', padding: '0 4px', fontSize: 14, color: 'var(--ink-muted)' }}
                onClick={() => setShowJoinPassword(true)}
              >
                Bàn có mật khẩu? Nhập ở đây
              </button>
            )}

            {errorMessage && (
              <p role="alert" style={{ fontSize: 14, color: 'var(--danger)', fontWeight: 600 }}>
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-coral btn-block"
              disabled={busy || !connected}
            >
              {busy ? 'Đang vào bàn…' : 'Vào bàn'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
