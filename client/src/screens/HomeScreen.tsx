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

  // Tự mở hộp thoại Nhập mã khi truy cập qua link mời /r/XXXXXX và đã có tên
  useEffect(() => {
    if (initialInviteCode && profile) {
      setRoomCode(initialInviteCode);
      joinDialogRef.current?.showModal();
    }
  }, [initialInviteCode, profile]);

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nickname.trim()) return;
    onSaveProfile({ name: nickname.trim(), avatar: selectedAvatar });
    setEditingProfile(false);
  };

  const featuredGames = GAMES.filter((g) => g.featured);
  const visibleGames = showAllGames ? GAMES : featuredGames;

  const openCreate = () => {
    onClearError();
    createDialogRef.current?.showModal();
  };

  const openJoin = () => {
    onClearError();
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

      <div className="hoi-home-wrap" style={{ position: 'relative', zIndex: 2, paddingBottom: 8 }}>
        {/* Trạng thái kết nối gọn góc trên */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 10 }}>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 700,
              color: connected ? 'var(--pine)' : 'var(--terracotta-dark)',
              backgroundColor: 'rgba(250, 245, 236, 0.86)',
              border: '1px solid var(--border-ink)',
              borderRadius: 999,
              padding: '3px 11px',
            }}
          >
            <span className={`hoi-live-dot ${connected ? '' : 'warn'}`} />
            {connected ? 'Máy chủ sẵn sàng • Vào bàn ngay' : 'Đang kết nối máy chủ…'}
          </span>
        </div>

        {/* Tiêu đề Poster HỘI giống hệt tinh thần áp-phích in thủ công */}
        <header style={{ textAlign: 'center', marginBottom: 18 }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              marginBottom: 4,
            }}
          >
            <SunburstRays side="left" size={16} />
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 800,
                letterSpacing: '0.08em',
                color: 'var(--ink-primary)',
                textTransform: 'uppercase',
              }}
            >
              Một chiếc điện thoại • Cả hội cùng vui
            </span>
            <SunburstRays side="right" size={16} />
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 10,
              marginTop: 2,
            }}
          >
            <SunburstRays side="left" size={24} />
            <h1
              style={{
                fontSize: 'clamp(44px, 9vw, 60px)',
                lineHeight: 0.98,
                fontWeight: 800,
                letterSpacing: '0.01em',
                color: '#294C42',
                textShadow: '0 2px 0 rgba(214, 173, 84, 0.35)',
              }}
            >
              HỘI
            </h1>
            <TwinCardsEmblem size={46} />
          </div>

          {/* Nét gạch vàng mù tạt + câu slogan in nghiêng */}
          <div style={{ display: 'grid', justifyItems: 'center', gap: 4, marginTop: 6 }}>
            <span style={{ width: 128, height: 3, borderRadius: 99, backgroundColor: '#D6AD54' }} />
            <p
              className="font-display"
              style={{
                fontStyle: 'italic',
                fontWeight: 700,
                fontSize: 18.5,
                color: 'var(--ink-primary)',
              }}
            >
              Chơi một chút, gần nhau hơn.
            </p>
            <span style={{ width: 72, height: 2.5, borderRadius: 99, backgroundColor: '#C76B47', opacity: 0.85 }} />
          </div>
        </header>

        {/* Khung chính: Tranh minh họa gouache hòa liền vào giấy + Ruy-băng ôm sát chân tranh */}
        <div className="hoi-home-hero-grid" style={{ marginBottom: 20 }}>
          <div style={{ display: 'grid', gap: 0 }}>
            <div
              style={{
                position: 'relative',
                borderRadius: 16,
                overflow: 'hidden',
                boxShadow: '0 8px 22px rgba(41, 37, 31, 0.14)',
              }}
            >
              <img
                src="/art/hero-cabin-night.jpg"
                alt="Nhóm bạn quây quần chơi bài bên đèn dầu trong căn nhà gỗ trên đồi thông"
                style={{ display: 'block', width: '100%', height: 'auto' }}
              />
              {/* Mép giấy hòa mềm vào nền poster */}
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
            <div style={{ marginTop: -14, padding: '0 8px', position: 'relative', zIndex: 3 }}>
              <PosterRibbon>2–12 người • Không cần tải app • Không cần tài khoản</PosterRibbon>
            </div>
          </div>

          <div>
            {/* Bước đặt tên & chọn hình đại diện ngay khi mở app */}
            {editingProfile ? (
        <form
          onSubmit={handleProfileSave}
          style={{
            padding: '16px 15px',
            borderRadius: 'var(--radius-lg)',
            backgroundColor: 'var(--bg-card)',
            border: '1.5px solid var(--border-ink-strong)',
            boxShadow: 'var(--shadow-card)',
            display: 'grid',
            gap: 12,
            marginBottom: 18,
          }}
        >
          <div>
            <span className="stamp stamp-mustard">Bước 1 • Chọn danh tính</span>
            <h2 style={{ fontSize: 19, marginTop: 8 }}>Đặt tên &amp; chọn hình đại diện</h2>
            <p style={{ fontSize: 13.5, color: 'var(--ink-secondary)', marginTop: 2 }}>
              Để bạn bè nhận ra bạn ngay khi ngồi vào bàn chơi.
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

          <div>
            <span className="field-label">Hình đại diện</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
              {AVATAR_OPTIONS.map((av) => {
                const active = selectedAvatar === av.id;
                return (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setSelectedAvatar(av.id)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 4,
                      padding: '8px 4px',
                      borderRadius: 10,
                      border: active
                        ? '1.75px solid var(--border-ink-strong)'
                        : '1px solid var(--border-ink)',
                      backgroundColor: active ? 'var(--mustard-tint)' : 'var(--bg-paper-warm)',
                    }}
                  >
                    <PlayerAvatar avatarId={av.id} size={34} />
                    <span style={{ fontSize: 11.5, fontWeight: active ? 700 : 500 }}>
                      {av.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <button type="submit" className="btn btn-pine btn-block">
            Lưu tên &amp; tiếp tục
          </button>
        </form>
      ) : (
        <div
          style={{
            padding: '14px',
            borderRadius: 18,
            backgroundColor: 'rgba(250, 245, 236, 0.92)',
            border: '1.5px solid var(--border-ink-strong)',
            boxShadow: '0 6px 18px rgba(41, 37, 31, 0.08)',
            display: 'grid',
            gap: 12,
          }}
        >
          {/* Dải danh tính gọn gắn liền với 2 nút hành động */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              paddingBottom: 10,
              borderBottom: '1px dashed var(--border-ink-mid)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
              <PlayerAvatar avatarId={selectedAvatar} size={36} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 11, color: 'var(--ink-muted)', fontWeight: 700, letterSpacing: '0.04em' }}>
                  NGỒI BÀN VỚI TÊN
                </div>
                <div style={{ fontSize: 15.5, fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {nickname}
                </div>
              </div>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              style={{ minHeight: 34, padding: '0 10px', fontSize: 12.5 }}
              onClick={() => setEditingProfile(true)}
            >
              Đổi tên
            </button>
          </div>

          {/* Hai hành động chính nằm chung một khay thống nhất */}
          <section aria-label="Bắt đầu chơi" style={{ display: 'grid', gap: 9 }}>
            <button type="button" className="btn btn-pine btn-block" onClick={openCreate}>
              <IconPlusBox size={20} />
              Tạo phòng mới
            </button>

            <button type="button" className="btn btn-paper btn-block" onClick={openJoin}>
              <IconTicketKey size={20} />
              Nhập mã phòng
            </button>
          </section>
        </div>
      )}
        </div>
      </div>

      <hr className="rule-dashed" style={{ marginBottom: 18 }} />

      {/* Danh sách trò chơi kiểu mục lục poster: 12 TRÒ CHƠI — ĐỦ VUI, ĐỦ GẦN */}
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
          <SunburstRays side="left" size={18} />
          <h2 id="box-contents-heading" style={{ fontSize: 21, fontWeight: 800, letterSpacing: '0.01em' }}>
            {showAllGames ? '12 TRÒ CHƠI — ĐỦ VUI, ĐỦ GẦN' : '4 TRÒ NỔI BẬT — ĐỦ VUI, ĐỦ GẦN'}
          </h2>
          <SunburstRays side="right" size={18} />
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
            style={{ minWidth: 230 }}
            onClick={() => setShowAllGames((v) => !v)}
          >
            {showAllGames ? 'Thu gọn về 4 trò nổi bật' : 'Mở hộp xem đủ 12 trò chơi'}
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
            <h2 style={{ fontSize: 20 }}>Tạo phòng mới</h2>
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
              <span className="field-label">Chọn biểu tượng đại diện</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {AVATAR_OPTIONS.map((av) => {
                  const active = selectedAvatar === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        padding: '8px 4px',
                        borderRadius: 10,
                        border: active
                          ? '1.75px solid var(--border-ink-strong)'
                          : '1px solid var(--border-ink)',
                        backgroundColor: active ? 'var(--mustard-tint)' : 'var(--bg-card)',
                      }}
                    >
                      <PlayerAvatar avatarId={av.id} size={36} />
                      <span style={{ fontSize: 12, fontWeight: active ? 700 : 500 }}>
                        {av.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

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
              {busy ? 'Đang tạo phòng…' : 'Mở sảnh phòng'}
            </button>
          </div>
        </form>
      </dialog>

      {/* Dialog Nhập mã phòng 6 ký tự */}
      <dialog ref={joinDialogRef} className="hoi-dialog">
        <form className="dialog-inner" onSubmit={handleJoinSubmit}>
          <div className="dialog-header">
            <h2 style={{ fontSize: 20 }}>Nhập mã phòng</h2>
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
              <span className="field-label">Biểu tượng đại diện</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8 }}>
                {AVATAR_OPTIONS.map((av) => {
                  const active = selectedAvatar === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av.id)}
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: 4,
                        padding: '6px 4px',
                        borderRadius: 10,
                        border: active
                          ? '1.75px solid var(--border-ink-strong)'
                          : '1px solid var(--border-ink)',
                        backgroundColor: active ? 'var(--mustard-tint)' : 'var(--bg-card)',
                      }}
                    >
                      <PlayerAvatar avatarId={av.id} size={32} />
                      <span style={{ fontSize: 11.5, fontWeight: active ? 700 : 500 }}>
                        {av.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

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
              {busy ? 'Đang vào phòng…' : 'Vào sảnh phòng'}
            </button>
          </div>
        </form>
      </dialog>
    </div>
  );
};
