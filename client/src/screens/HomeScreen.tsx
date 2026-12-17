import React, { useEffect, useRef, useState } from 'react';
import { AVATAR_OPTIONS, PlayerAvatar, type AvatarId } from '../components/illustrations/Avatars';
import { GameCoverArt } from '../components/illustrations/GameCovers';
import {
  PineBranchCorner,
  PineForestFooter,
  PosterRibbon,
  SunburstRays,
  TwinCardsEmblem,
} from '../components/PosterFlourishes';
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
}

interface AvatarCirclePickerProps {
  selected: AvatarId;
  onSelect: (id: AvatarId) => void;
  size?: number;
}

const AvatarCirclePicker: React.FC<AvatarCirclePickerProps> = ({
  selected,
  onSelect,
  size = 44,
}) => (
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
          <span style={{ fontSize: 11.5, fontWeight: active ? 700 : 500, lineHeight: 1.2 }}>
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
}) => {
  const createDialogRef = useRef<HTMLDialogElement>(null);
  const joinDialogRef = useRef<HTMLDialogElement>(null);

  const [nickname, setNickname] = useState(profile?.name ?? '');
  const [selectedAvatar, setSelectedAvatar] = useState<AvatarId>(profile?.avatar ?? 'fox');
  const [editingProfile, setEditingProfile] = useState<boolean>(!profile);
  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [roomCode, setRoomCode] = useState(initialInviteCode ?? '');
  const [joinPassword, setJoinPassword] = useState('');
  const [showAllGames, setShowAllGames] = useState(false);
  const [showQuickAvatarPicker, setShowQuickAvatarPicker] = useState(false);
  const [editIdentityInDialog, setEditIdentityInDialog] = useState(false);

  const isQuickInviteJoin = Boolean(initialInviteCode && !profile && editingProfile);

  // Tự mở hộp thoại Nhập mã khi truy cập qua link mời /r/XXXXXX và đã có tên
  useEffect(() => {
    if (initialInviteCode && profile) {
      setRoomCode(initialInviteCode);
      joinDialogRef.current?.showModal();
    }
  }, [initialInviteCode, profile]);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) return;
    onSaveProfile({ name: trimmed, avatar: selectedAvatar });
    if (isQuickInviteJoin && initialInviteCode) {
      const ok = await onJoinRoom({
        roomCode: initialInviteCode,
        name: trimmed,
        avatar: selectedAvatar,
        password: joinPassword || undefined,
      });
      if (ok) {
        setEditingProfile(false);
      }
      return;
    }
    setEditingProfile(false);
  };

  const featuredGames = GAMES.filter((g) => g.featured);
  const visibleGames = showAllGames ? GAMES : featuredGames;

  const openCreate = () => {
    onClearError();
    setEditIdentityInDialog(!nickname.trim());
    createDialogRef.current?.showModal();
  };

  const openJoin = () => {
    onClearError();
    setEditIdentityInDialog(!nickname.trim());
    joinDialogRef.current?.showModal();
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onCreateRoom({
      name: nickname,
      avatar: selectedAvatar,
      password: usePassword ? password : undefined,
    });
    if (ok) createDialogRef.current?.close();
  };

  const handleJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await onJoinRoom({
      roomCode,
      name: nickname,
      avatar: selectedAvatar,
      password: joinPassword || undefined,
    });
    if (ok) joinDialogRef.current?.close();
  };

  return (
    <div style={{ position: 'relative', overflow: 'hidden' }}>
      {/* Cành thông & quả thông vẽ tay trang trí 2 góc trên kiểu poster */}
      <PineBranchCorner />
      <PineBranchCorner flip />

      <div className="hoi-home-wrap" style={{ position: 'relative', zIndex: 2, paddingBottom: 12 }}>
        {/* Chỉ hiển thị khi đang nối lại máy chủ để đầu trang luôn gọn nhẹ */}
        {!connected && (
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 12,
                fontWeight: 600,
                color: 'var(--terracotta-dark)',
              }}
            >
              <span className="hoi-live-dot warn" />
              Đang kết nối máy chủ…
            </span>
          </div>
        )}

        {/* Bố cục Hero: Mobile xếp gọn hành động lên sớm; Desktop 2 cột cân đỉnh (trái: thương hiệu + tranh, phải: form/hành động) */}
        <div className="hoi-home-hero-grid" style={{ marginBottom: 26 }}>
          {/* Cột trái: Thương hiệu + Tranh minh họa nhóm bạn bên đèn dầu */}
          <div>
            <header className="hoi-home-brand">
              <div className="hoi-home-brand-title">
                <h1
                  style={{
                    fontSize: 'clamp(38px, 8.5vw, 54px)',
                    lineHeight: 0.96,
                    fontWeight: 800,
                    letterSpacing: '0.01em',
                    color: '#294C42',
                  }}
                >
                  HỘI
                </h1>
                <TwinCardsEmblem size={40} />
              </div>

              <div className="hoi-home-brand-slogan">
                <p
                  className="font-display"
                  style={{
                    fontStyle: 'italic',
                    fontWeight: 700,
                    fontSize: 'clamp(16px, 4vw, 19px)',
                    color: 'var(--ink-primary)',
                  }}
                >
                  Chơi một chút, gần nhau hơn.
                </p>
              </div>
            </header>

            <div style={{ display: 'grid', gap: 0 }}>
              <div
                style={{
                  position: 'relative',
                  borderRadius: 16,
                  overflow: 'hidden',
                }}
              >
                <img
                  src="/art/hero-cabin-night.jpg"
                  alt="Nhóm bạn quây quần chơi bài bên đèn dầu trong căn nhà gỗ trên đồi thông"
                  style={{
                    display: 'block',
                    width: '100%',
                    aspectRatio: '16 / 9',
                    objectFit: 'cover',
                    objectPosition: 'center 35%',
                  }}
                />
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    boxShadow: 'inset 0 0 18px rgba(243, 235, 221, 0.45)',
                    pointerEvents: 'none',
                  }}
                />
              </div>
              <div style={{ marginTop: -12, padding: '0 6px', position: 'relative', zIndex: 3 }}>
                <PosterRibbon>2–12 người • Không cần tải app • Không cần tài khoản</PosterRibbon>
              </div>
            </div>
          </div>

          {/* Cột phải: Đặt tên & chọn avatar tròn (không card bao) hoặc 2 hành động chính */}
          <div className="hoi-home-action-col">
            {editingProfile ? (
              <form onSubmit={handleProfileSave} style={{ display: 'grid', gap: 14 }}>
                <div>
                  {isQuickInviteJoin && (
                    <span className="stamp stamp-mustard" style={{ marginBottom: 8 }}>
                      Bàn {initialInviteCode}
                    </span>
                  )}
                  <h2 style={{ fontSize: 22, lineHeight: 1.2 }}>
                    {isQuickInviteJoin ? 'Nhập tên để vào thẳng bàn' : 'Cho hội biết bạn là ai'}
                  </h2>
                  <p style={{ fontSize: 14, color: 'var(--ink-secondary)', marginTop: 4 }}>
                    {isQuickInviteJoin
                      ? 'Hình đại diện tụi mình chọn sẵn rồi, vào bàn đổi sau cũng được.'
                      : 'Tên quen hay biệt danh đều được nha.'}
                  </p>
                </div>

                <div>
                  <label className="field-label" htmlFor="onboard-nickname">
                    Tên của bạn
                  </label>
                  <input
                    id="onboard-nickname"
                    className="input-paper"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ví dụ: Minh Anh, Quốc Bảo…"
                    maxLength={20}
                    required
                  />
                </div>

                {isQuickInviteJoin ? (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <PlayerAvatar avatarId={selectedAvatar} size={34} />
                        <span style={{ fontSize: 13, color: 'var(--ink-secondary)' }}>
                          Hình đại diện hiện tại
                        </span>
                      </div>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ minHeight: 32, padding: '0 8px', fontSize: 12.5, border: 'none' }}
                        onClick={() => setShowQuickAvatarPicker((v) => !v)}
                      >
                        {showQuickAvatarPicker ? 'Thu gọn' : 'Đổi hình'}
                      </button>
                    </div>
                    {showQuickAvatarPicker && (
                      <AvatarCirclePicker
                        selected={selectedAvatar}
                        onSelect={setSelectedAvatar}
                        size={40}
                      />
                    )}
                    <div>
                      <label className="field-label" htmlFor="quick-join-pass">
                        Mật khẩu bàn (bỏ trống nếu bàn mở)
                      </label>
                      <input
                        id="quick-join-pass"
                        className="input-paper"
                        type="password"
                        value={joinPassword}
                        onChange={(e) => setJoinPassword(e.target.value)}
                        placeholder="Để trống nếu không có"
                      />
                    </div>
                    {errorMessage && (
                      <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                        {errorMessage}
                      </p>
                    )}
                  </>
                ) : (
                  <div>
                    <span className="field-label" style={{ marginBottom: 8 }}>
                      Chọn hình đại diện
                    </span>
                    <AvatarCirclePicker
                      selected={selectedAvatar}
                      onSelect={setSelectedAvatar}
                      size={44}
                    />
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-pine btn-block"
                  disabled={isQuickInviteJoin && (busy || !connected)}
                >
                  {isQuickInviteJoin
                    ? busy
                      ? 'Đang vào bàn…'
                      : 'Vào bàn ngay'
                    : 'Xong, vào thôi'}
                </button>
              </form>
            ) : (
              <div style={{ display: 'grid', gap: 16 }}>
                {/* Dải danh tính nhẹ không khung hộp */}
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
                    <PlayerAvatar avatarId={selectedAvatar} size={40} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: 12, color: 'var(--ink-muted)', fontWeight: 600 }}>
                        Ngồi bàn với tên
                      </div>
                      <div
                        style={{
                          fontSize: 16.5,
                          fontWeight: 700,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {nickname}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    style={{ minHeight: 34, padding: '0 10px', fontSize: 12.5, border: 'none' }}
                    onClick={() => setEditingProfile(true)}
                  >
                    Đổi tên
                  </button>
                </div>

                {/* Hai hành động chính trực tiếp trên nền giấy */}
                <section aria-label="Bắt đầu chơi" style={{ display: 'grid', gap: 10 }}>
                  <button type="button" className="btn btn-pine btn-block" onClick={openCreate}>
                    <IconPlusBox size={20} />
                    Mở bàn
                  </button>

                  <button type="button" className="btn btn-paper btn-block" onClick={openJoin}>
                    <IconTicketKey size={20} />
                    Vào bàn của bạn
                  </button>
                </section>
              </div>
            )}
          </div>
        </div>

        <hr className="rule-solid" style={{ marginBottom: 20 }} />

        {/* Danh sách trò chơi: chỉ dùng khoảng trắng, kiểu chữ và đường kẻ mảnh */}
        <section aria-labelledby="box-contents-heading">
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              marginBottom: 14,
              textAlign: 'center',
            }}
          >
            <SunburstRays side="left" size={16} />
            <h2 id="box-contents-heading" style={{ fontSize: 21, fontWeight: 800 }}>
              {showAllGames ? 'Đủ 12 trò trong hộp' : 'Chơi gì giờ?'}
            </h2>
            <SunburstRays side="right" size={16} />
          </div>

        <ol className="hoi-games-catalog">
          {visibleGames.map((game) => (
            <li
              key={game.id}
              style={{
                display: 'grid',
                gridTemplateColumns: '68px 1fr',
                gap: 12,
                alignItems: 'center',
                padding: '12px 0',
                borderBottom: '1px solid var(--border-ink)',
              }}
            >
              <div
                style={{
                  borderRadius: 8,
                  overflow: 'hidden',
                  border: '1.25px solid var(--border-ink-mid)',
                  backgroundColor: 'var(--bg-card)',
                }}
              >
                <GameCoverArt gameId={game.id} />
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    flexWrap: 'wrap',
                    marginBottom: 3,
                  }}
                >
                  <span
                    style={{
                      fontFamily: 'var(--font-display)',
                      fontSize: 13,
                      fontWeight: 700,
                      color: 'var(--terracotta-dark)',
                    }}
                  >
                    {game.number}
                  </span>
                  <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--ink-primary)' }}>
                    {game.name}
                  </span>
                  {game.isHeartToHeart && (
                    <span className="stamp stamp-pine" style={{ padding: '1px 7px', fontSize: 11 }}>
                      Tâm sự
                    </span>
                  )}
                  {game.hasSecretData && !game.isHeartToHeart && (
                    <span className="stamp stamp-mustard" style={{ padding: '1px 7px', fontSize: 11 }}>
                      Bí mật
                    </span>
                  )}
                </div>

                <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', lineHeight: 1.42 }}>
                  {game.tagline}
                </p>
                <p style={{ fontSize: 12.5, color: 'var(--ink-muted)', marginTop: 3 }}>
                  {game.players} • {game.duration}
                </p>
              </div>
            </li>
          ))}
        </ol>

        <div style={{ marginTop: 16, display: 'flex', justifyContent: 'center' }}>
          <button
            type="button"
            className="btn btn-paper btn-sm"
            style={{ minWidth: 200 }}
            onClick={() => setShowAllGames((v) => !v)}
          >
            {showAllGames ? 'Thu gọn lại' : 'Xem hết các trò'}
          </button>
        </div>
      </section>
      </div>

      {/* Chân trang rừng thông đồi đêm giống poster HỘI */}
      <PineForestFooter onOpenDesignSystem={onOpenDesignSystem} />

      {/* Dialog Tạo phòng */}
      <dialog ref={createDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleCreateSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20 }}>Mở bàn</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999 }}
              onClick={() => createDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={18} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            {/* Dòng danh tính gọn — không bắt nhập lại tên/avatar khi đã lưu ở trang chủ */}
            {!editIdentityInDialog && nickname.trim() ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  paddingBottom: 10,
                  borderBottom: '1px solid var(--border-ink)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <PlayerAvatar avatarId={selectedAvatar} size={36} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Ngồi bàn với tên
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {nickname}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: 32, padding: '0 8px', fontSize: 12.5, border: 'none' }}
                  onClick={() => setEditIdentityInDialog(true)}
                >
                  Sửa
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label className="field-label" htmlFor="create-nickname">
                    Tên hiển thị của bạn
                  </label>
                  <input
                    id="create-nickname"
                    className="input-paper"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ví dụ: Minh Anh"
                    maxLength={20}
                    required
                  />
                </div>

                <div>
                  <span className="field-label" style={{ marginBottom: 8 }}>Chọn hình đại diện</span>
                  <AvatarCirclePicker
                    selected={selectedAvatar}
                    onSelect={setSelectedAvatar}
                    size={40}
                  />
                </div>
              </>
            )}

            <div
              style={{
                padding: 12,
                borderRadius: 10,
                backgroundColor: 'var(--bg-paper-deep)',
                border: '1px solid var(--border-ink)',
              }}
            >
              <label
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  cursor: 'pointer',
                  fontSize: 14,
                  fontWeight: 600,
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <IconLock size={16} />
                  Đặt mật khẩu phòng (tùy chọn)
                </span>
                <input
                  type="checkbox"
                  checked={usePassword}
                  onChange={(e) => setUsePassword(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: 'var(--pine)' }}
                />
              </label>

              {usePassword && (
                <input
                  className="input-paper"
                  style={{ marginTop: 10 }}
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Nhập mật khẩu 4–16 ký tự"
                  minLength={4}
                  maxLength={16}
                  required
                />
              )}
            </div>

            {errorMessage && (
              <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-pine btn-block"
              disabled={busy || !connected}
              style={{ marginTop: 4 }}
            >
              {busy ? 'Đang mở bàn…' : 'Mở bàn ngay'}
            </button>
          </div>
        </form>
      </dialog>

      {/* Dialog Nhập mã phòng 6 ký tự */}
      <dialog ref={joinDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleJoinSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20 }}>Vào bàn của bạn</h2>
            <button
              type="button"
              className="btn-ghost"
              style={{ minHeight: 34, width: 34, padding: 0, borderRadius: 999 }}
              onClick={() => joinDialogRef.current?.close()}
              aria-label="Đóng"
            >
              <IconClose size={18} />
            </button>
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            <div>
              <label className="field-label" htmlFor="join-code">
                Mã phòng 6 ký tự
              </label>
              <input
                id="join-code"
                className="input-paper input-code"
                value={roomCode}
                onChange={(e) =>
                  setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6))
                }
                placeholder="H7KP4M"
                minLength={6}
                maxLength={6}
                required
              />
            </div>

            {!editIdentityInDialog && nickname.trim() ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '6px 0 10px',
                  borderBottom: '1px solid var(--border-ink)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <PlayerAvatar avatarId={selectedAvatar} size={34} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 11.5, color: 'var(--ink-muted)', fontWeight: 600 }}>
                      Vào bàn với tên
                    </div>
                    <div style={{ fontSize: 15, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {nickname}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  style={{ minHeight: 32, padding: '0 8px', fontSize: 12.5, border: 'none' }}
                  onClick={() => setEditIdentityInDialog(true)}
                >
                  Sửa
                </button>
              </div>
            ) : (
              <>
                <div>
                  <label className="field-label" htmlFor="join-nickname">
                    Tên của bạn trong phòng
                  </label>
                  <input
                    id="join-nickname"
                    className="input-paper"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="Ví dụ: Quốc Bảo"
                    maxLength={20}
                    required
                  />
                </div>

                <div>
                  <span className="field-label" style={{ marginBottom: 8 }}>Hình đại diện</span>
                  <AvatarCirclePicker
                    selected={selectedAvatar}
                    onSelect={setSelectedAvatar}
                    size={38}
                  />
                </div>
              </>
            )}

            <div>
              <label className="field-label" htmlFor="join-pass">
                Mật khẩu phòng (nếu chủ phòng có đặt)
              </label>
              <input
                id="join-pass"
                className="input-paper"
                type="password"
                value={joinPassword}
                onChange={(e) => setJoinPassword(e.target.value)}
                placeholder="Để trống nếu phòng mở"
              />
            </div>

            {errorMessage && (
              <p style={{ fontSize: 13.5, color: 'var(--terracotta-dark)', fontWeight: 600 }}>
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              className="btn btn-pine btn-block"
              disabled={busy || !connected}
              style={{ marginTop: 4 }}
            >
              {busy ? 'Đang vào bàn…' : 'Vào bàn'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
