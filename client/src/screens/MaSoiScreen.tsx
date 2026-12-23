import React, { useEffect, useRef, useState } from 'react';
import { PlayerAvatar, type AvatarId } from '../components/illustrations/Avatars';
import { HoiCardBack, HoiFlipCard3D } from '../components/HoiCard3D';
import { PostGameActions } from '../components/PostGameActions';
import { IconCheck, IconClock, IconClose, IconEye, IconEyeOff, IconPause, IconShuffle } from '../components/icons/HoiIcons';
import { GameGuideButton } from '../components/GameGuideModal';
import { GameDialog } from '../components/ui/HoiGameUI';
import { audioEngine } from '../lib/audioEngine';
import type { ClientRoomSnapshot } from '../lib/types';

interface MaSoiScreenProps {
  snapshot: ClientRoomSnapshot;
  busy: boolean;
  errorMessage: string | null;
  onAction: (type: string, payload?: Record<string, unknown>) => Promise<boolean> | void;
  onHostControl: (command: 'pause' | 'resume' | 'end_game' | 'skip_turn') => void;
}

type MaSoiRole =
  | 'wolf'
  | 'villager'
  | 'seer'
  | 'guard'
  | 'witch'
  | 'hunter'
  | 'cupid'
  | 'medium'
  | 'elder'
  | 'jester';

const ROLE_META: Record<
  MaSoiRole,
  { name: string; team: string; art: string; desc: string; example: string; badgeBg: string }
> = {
  wolf: {
    name: 'Sói',
    team: 'Phe Sói',
    art: '/art/cards/ma-soi/role-wolf.jpg',
    desc: 'Ban đêm cùng đồng đội Sói chọn 1 người ngoài phe Sói để cắn. Ban ngày hòa vào hội để đánh lạc hướng.',
    example: 'Cách chơi: Thống nhất cùng 1 mục tiêu với Sói khác; chọn lệch nhau sẽ không cắn được ai.',
    badgeBg: '#B9462E',
  },
  villager: {
    name: 'Dân làng',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-villager.jpg',
    desc: 'Không có kỹ năng ban đêm. Ban ngày lắng nghe, suy luận và bỏ phiếu tìm ra tất cả Sói.',
    example: 'Cách chơi: Chú ý ai hay né câu hỏi, bảo vệ nhau bất thường hoặc đổi hướng bỏ phiếu phút chót.',
    badgeBg: '#285847',
  },
  seer: {
    name: 'Tiên tri',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-seer.jpg',
    desc: 'Mỗi đêm soi 1 người còn sống để biết người đó là “Sói” hay “Không phải Sói”.',
    example: 'Cách chơi: Soi trúng Sói rồi hãy khéo léo dẫn dắt hội, đừng vội lộ danh tính sớm quá kẻo bị cắn.',
    badgeBg: '#3B76A8',
  },
  guard: {
    name: 'Bảo vệ',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-guard.jpg',
    desc: 'Mỗi đêm chọn 1 người để che chở khỏi đòn Sói cắn. Được tự bảo vệ nhưng không chọn trùng 2 đêm liên tiếp.',
    example: 'Cách chơi: Đêm 1 bảo vệ An thì đêm 2 phải đổi sang người khác (ưu tiên bảo vệ người dễ bị Sói nhắm).',
    badgeBg: '#2E6F5E',
  },
  witch: {
    name: 'Phù thủy',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-witch.jpg',
    desc: 'Có 1 bình cứu và 1 bình độc cho cả ván. Mỗi đêm dùng tối đa 1 bình; được tự cứu mình.',
    example: 'Cách chơi: Còn bình cứu sẽ thấy ai vừa bị Sói cắn để quyết định cứu hay giữ bình cho đêm sau.',
    badgeBg: '#8B6FA8',
  },
  hunter: {
    name: 'Thợ săn',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-hunter.jpg',
    desc: 'Khi bị Sói cắn hoặc bị bỏ phiếu loại, bạn được chọn bắn kéo theo 1 người còn sống.',
    example: 'Cách chơi: Ghi nhớ người khả nghi nhất từ sớm. Lưu ý: chết vì bình độc Phù thủy sẽ không được bắn.',
    badgeBg: '#C89B2D',
  },
  cupid: {
    name: 'Thần Tình Yêu',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-villager.jpg',
    desc: 'Đêm 1 ghép đôi 2 người (có thể gồm cả mình). Hai người sẽ biết nhau; 1 người bị loại thì người kia đi theo 💔.',
    example: 'Cách chơi: Nếu ghép trúng 1 Sói + 1 Dân, cả 2 thành Phe Cặp Đôi — chỉ còn 2 người sống sót là thắng riêng!',
    badgeBg: '#C44D7D',
  },
  medium: {
    name: 'Thầy Đồng',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-seer.jpg',
    desc: 'Từ Đêm 2 trở đi, mỗi đêm cầu hồn xem 1 người ĐÃ BỊ LOẠI thuộc Phe Sói hay Không phải Sói.',
    example: 'Cách chơi: Xác nhận xem người vừa bị treo cổ hôm qua có đúng là Sói không để định hướng ngày tiếp theo.',
    badgeBg: '#5C6B9C',
  },
  elder: {
    name: 'Già Làng',
    team: 'Phe Dân',
    art: '/art/cards/ma-soi/role-guard.jpg',
    desc: 'Sở hữu 1 lớp khiên kiên cường: lần đầu bị Sói cắn ban đêm sẽ thoát chết (chỉ mất khiên).',
    example: 'Cách chơi: Đêm không ai chết có thể là nhờ khiên của bạn! Vẫn bị loại nếu trúng độc, bị cắn lần 2 hoặc bị treo cổ.',
    badgeBg: '#8C6239',
  },
  jester: {
    name: 'Kẻ Ngốc',
    team: 'Phe Độc Lập',
    art: '/art/cards/ma-soi/role-hunter.jpg',
    desc: 'Mục tiêu duy nhất: lừa cả làng bỏ phiếu treo cổ bạn vào ban ngày. Bị treo cổ → bạn thắng riêng ngay lập tức!',
    example: 'Cách chơi: Diễn thật đáng nghi để bị bầu loại ban ngày, nhưng đừng lộ quá lố kẻo bị Sói cắn ban đêm (sẽ thua).',
    badgeBg: '#D97706',
  },
};

const NIGHT_PHASES = new Set(['ROLE_REVEAL', 'NIGHT_GUARD', 'NIGHT_WOLF', 'NIGHT_SEER', 'NIGHT_WITCH']);

export const MaSoiScreen: React.FC<MaSoiScreenProps> = ({
  snapshot,
  busy,
  errorMessage,
  onAction,
  onHostControl,
}) => {
  const hostMenuRef = useRef<HTMLDialogElement>(null);

  const [roleRevealed, setRoleRevealed] = useState(false);
  const [showRoleTable, setShowRoleTable] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState<string>('');
  const [cupidPickA, setCupidPickA] = useState<string>('');
  const [cupidPickB, setCupidPickB] = useState<string>('');
  const [witchPickPoison, setWitchPickPoison] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const phase = String(snapshot.game?.public?.phase ?? 'ROLE_REVEAL');
  const endsAt = (snapshot.game?.public?.endsAt as number | null) ?? null;

  useEffect(() => {
    setSelectedTarget('');
    setWitchPickPoison(false);
    if (phase === 'NIGHT_GUARD') {
      audioEngine.playSfx('night_chime');
      audioEngine.haptic(16);
    } else if (phase === 'MORNING_REVEAL') {
      audioEngine.playSfx('morning_chime');
      audioEngine.haptic([14, 24, 14]);
    }
  }, [phase]);

  useEffect(() => {
    if (!endsAt || snapshot.game?.public?.paused) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [endsAt, snapshot.game?.public?.paused]);

  if (!snapshot.game) return null;

  const pub = snapshot.game.public as unknown as {
    phase: string;
    paused: boolean;
    endsAt: number | null;
    cycle: number;
    seatedIds: string[];
    aliveIds: string[];
    eliminatedInfo: Record<string, { role: MaSoiRole; cycle: number; causeLabel: string }>;
    roleDistribution: Record<MaSoiRole, number>;
    ackedCount: number;
    dayVotedCount: number;
    revoteCandidates: string[];
    morningHeadline: string;
    morningEliminatedIds: string[];
    pendingHunterId: string | null;
    lastVoteSummary: { tally: Record<string, number>; eliminatedId: string | null; note: string } | null;
    winnerTeam: 'villagers' | 'wolves' | 'lovers' | 'jester' | 'draw' | null;
    lastActionNote: string;
    revealedRoles: Record<string, MaSoiRole> | null;
    timeline: Array<{ cycle: number; period: 'night' | 'day'; text: string }> | null;
  };

  const priv = snapshot.game.private as unknown as {
    isSeated: boolean;
    waitingNextRound: boolean;
    isAlive: boolean;
    myRole: MaSoiRole | null;
    hasAckedRole: boolean;
    wolfTeammates: string[];
    wolfVotes: Record<string, string> | null;
    guardLastProtectedId: string | null;
    guardTargetChosen: string | null;
    guardDone: boolean;
    seerResult: { targetId: string; isWolf: boolean; cycle: number } | null;
    seerDone: boolean;
    witchHealLeft: number | null;
    witchPoisonLeft: number | null;
    witchSeesBittenId: string | null;
    witchDone: boolean;
    myDayVote: string | null;
    isMyHunterShot: boolean;
    cupidCanPair?: boolean;
    cupidDone?: boolean;
    loverPartnerId?: string | null;
    mediumResult?: { targetId: string; isWolf: boolean; cycle: number } | null;
    mediumDone?: boolean;
    elderShieldLeft?: number | null;
  };

  const isHost = snapshot.me.isHost;
  const isNight = NIGHT_PHASES.has(pub.phase);
  const secondsLeft =
    pub.endsAt && !pub.paused ? Math.max(0, Math.ceil((pub.endsAt - nowMs) / 1000)) : null;

  const playerMap = new Map(snapshot.players.map((p) => [p.id, p]));
  const nameOf = (pid: string) => playerMap.get(pid)?.name ?? 'Bạn';
  const myRoleInfo = priv.myRole ? ROLE_META[priv.myRole] : null;

  const bg = isNight ? '#172E2A' : '#FAF7F0';
  const ink = isNight ? '#FAF7F0' : '#203B32';
  const muted = isNight ? 'rgba(250, 247, 240, 0.72)' : '#68736C';
  const cardBg = isNight ? 'rgba(255, 255, 255, 0.07)' : '#FFFFFF';
  const cardBorder = isNight ? '1px solid rgba(250, 247, 240, 0.16)' : '1px solid #DEDCD3';

  const renderTargetGrid = (
    candidateIds: string[],
    disabledIds: string[] = [],
    subLabelFn?: (pid: string) => string | null
  ) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
      {candidateIds.map((pid) => {
        const pl = playerMap.get(pid);
        const disabled = disabledIds.includes(pid) || busy || pub.paused;
        const selected = selectedTarget === pid;
        const sub = subLabelFn?.(pid);
        return (
          <button
            key={pid}
            type="button"
            disabled={disabled}
            onClick={() => setSelectedTarget(pid)}
            style={{
              padding: '10px 6px',
              borderRadius: 14,
              cursor: disabled ? 'not-allowed' : 'pointer',
              opacity: disabled ? 0.42 : 1,
              background: selected
                ? isNight
                  ? 'rgba(242, 203, 105, 0.22)'
                  : '#EAF2EC'
                : cardBg,
              border: selected
                ? '2px solid #F2CB69'
                : cardBorder,
              display: 'grid',
              justifyItems: 'center',
              gap: 6,
              color: ink,
            }}
          >
            <PlayerAvatar avatarId={(pl?.avatar as AvatarId) ?? 'fox'} size={42} />
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                maxWidth: '100%',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {pl?.name ?? 'Bạn'}
            </span>
            {sub && (
              <span style={{ fontSize: 10.5, color: '#F2CB69', fontWeight: 600 }}>{sub}</span>
            )}
          </button>
        );
      })}
    </div>
  );

  // Xác định xem người dùng có hành động chủ động trong pha đêm hiện tại không
  const isMyGuardTurn = pub.phase === 'NIGHT_GUARD' && priv.isAlive && priv.myRole === 'guard' && !priv.guardDone;
  const isMyCupidTurn = Boolean(priv.cupidCanPair);
  const isMyWolfTurn = pub.phase === 'NIGHT_WOLF' && priv.isAlive && priv.myRole === 'wolf';
  const isMySeerTurn = pub.phase === 'NIGHT_SEER' && priv.isAlive && priv.myRole === 'seer' && !priv.seerDone;
  const eliminatedIds = Object.keys(pub.eliminatedInfo ?? {});
  const isMyMediumTurn =
    pub.phase === 'NIGHT_SEER' &&
    priv.isAlive &&
    priv.myRole === 'medium' &&
    !priv.mediumDone &&
    eliminatedIds.length > 0;
  const isMyWitchTurn = pub.phase === 'NIGHT_WITCH' && priv.isAlive && priv.myRole === 'witch' && !priv.witchDone;

  return (
    <div
      style={{
        minHeight: '100dvh',
        backgroundColor: bg,
        color: ink,
        transition: 'background-color 0.6s ease, color 0.6s ease',
        paddingBottom: 40,
        position: 'relative',
        overflowX: 'hidden',
      }}
    >
      {/* Trang trí mặt trăng & mây nhẹ ở mép trên khi ban đêm */}
      {isNight && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: 110,
            pointerEvents: 'none',
            overflow: 'hidden',
            opacity: 0.75,
          }}
        >
          <svg viewBox="0 0 400 90" width="100%" height="100%" preserveAspectRatio="xMidYMin slice">
            <path
              d="M332 22 A16 16 0 1 0 348 44 A12.5 12.5 0 1 1 332 22 Z"
              fill="#F2CB69"
            />
            <circle cx="80" cy="24" r="1.5" fill="#FAF7F0" opacity="0.6" />
            <circle cx="152" cy="18" r="1.2" fill="#FAF7F0" opacity="0.5" />
            <circle cx="240" cy="30" r="1.6" fill="#F2CB69" opacity="0.6" />
            <circle cx="290" cy="16" r="1.2" fill="#FAF7F0" opacity="0.5" />
          </svg>
        </div>
      )}

      <div style={{ maxWidth: 680, margin: '0 auto', padding: '14px 18px', position: 'relative', zIndex: 1, display: 'grid', gap: 14 }}>
        {/* Thanh đầu màn hình: Tên trò + Chu kỳ + Đồng hồ + Hướng dẫn / Điều khiển */}
        <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                fontSize: 12,
                fontWeight: 700,
                background: isNight ? 'rgba(242, 203, 105, 0.2)' : '#EAF2EC',
                color: isNight ? '#F2CB69' : '#285847',
              }}
            >
              {pub.phase === 'ROLE_REVEAL'
                ? 'Nhận vai kín'
                : pub.phase === 'GAME_OVER'
                ? 'Tổng kết'
                : isNight
                ? `Đêm ${pub.cycle}`
                : `Ngày ${pub.cycle}`}
            </span>
            {secondsLeft !== null && pub.phase !== 'GAME_OVER' && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 13,
                  fontWeight: 700,
                  color: secondsLeft <= 10 ? '#F2CB69' : ink,
                }}
              >
                <IconClock size={15} />
                {secondsLeft}s
              </span>
            )}
          </div>

          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <button
              type="button"
              onClick={() => setShowRoleTable(true)}
              style={{
                padding: '6px 10px',
                borderRadius: 10,
                border: cardBorder,
                background: cardBg,
                color: ink,
                fontSize: 12.5,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Bảng 10 vai
            </button>
            <div style={isNight ? { background: '#FAF7F0', borderRadius: 12, padding: 1 } : undefined}>
              <GameGuideButton gameId="dem-o-hoi" label="Luật chơi" />
            </div>
            {isHost && (
              <button
                type="button"
                onClick={() => hostMenuRef.current?.showModal()}
                style={{
                  padding: '6px 10px',
                  borderRadius: 10,
                  border: cardBorder,
                  background: cardBg,
                  color: ink,
                  fontSize: 12.5,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Điều khiển
              </button>
            )}
          </div>
        </header>

        {/* Thông báo lỗi hoặc chế độ khán giả / đã bị loại */}
        {errorMessage && (
          <div style={{ padding: '10px 14px', borderRadius: 12, background: '#FDF0F1', color: '#AF3442', fontSize: 13.5, fontWeight: 600 }}>
            {errorMessage}
          </div>
        )}

        {priv.waitingNextRound && pub.phase !== 'GAME_OVER' && (
          <div style={{ padding: '10px 14px', borderRadius: 12, background: cardBg, border: cardBorder, fontSize: 13, color: muted }}>
            Bạn đang xem ván này làm khán giả. Ván sau bạn sẽ tham gia ngay nha!
          </div>
        )}

        {priv.isSeated && !priv.isAlive && pub.phase !== 'GAME_OVER' && !priv.isMyHunterShot && (
          <div style={{ padding: '10px 14px', borderRadius: 12, background: 'rgba(185, 70, 46, 0.22)', border: '1px solid rgba(185, 70, 46, 0.5)', fontSize: 13, fontWeight: 600 }}>
            Bạn đã bị loại khỏi hội — Chat và Voice của bạn đang tách riêng với người còn sống để giữ bí mật.
          </div>
        )}

        {/* Thông báo riêng: Cặp đôi 💘 hoặc Khiên Già Làng */}
        {priv.loverPartnerId && pub.phase !== 'GAME_OVER' && (
          <div style={{ padding: '9px 14px', borderRadius: 12, background: 'rgba(196, 77, 125, 0.22)', border: '1px solid rgba(196, 77, 125, 0.6)', fontSize: 13, fontWeight: 700 }}>
            💘 Bạn được ghép đôi với <strong>{nameOf(priv.loverPartnerId)}</strong>! Nếu 1 trong 2 người bị loại, người kia cũng đi theo.
          </div>
        )}
        {priv.myRole === 'elder' && priv.isAlive && pub.phase !== 'GAME_OVER' && (
          <div style={{ padding: '8px 14px', borderRadius: 12, background: cardBg, border: cardBorder, fontSize: 12.5, fontWeight: 600 }}>
            🛡️ Khiên Già Làng: <strong>{priv.elderShieldLeft ? 'Còn 1 lần chống Sói cắn' : 'Đã dùng khiên'}</strong>
          </div>
        )}

        {/* === PHA A: NHẬN VAI (MẶC ĐỊNH ÚP KÍN, LẬT 3D TO RÕ KÈM CHỨC NĂNG & CÁCH CHƠI) === */}
        {pub.phase === 'ROLE_REVEAL' && priv.isSeated && myRoleInfo && (
          <div
            style={{
              padding: 20,
              borderRadius: 22,
              background: cardBg,
              border: cardBorder,
              display: 'grid',
              gap: 16,
              justifyItems: 'center',
              textAlign: 'center',
            }}
          >
            <h2 style={{ fontSize: 22, fontWeight: 700, color: ink }}>
              Vai của bạn ở đây. Xem kín nha.
            </h2>

            <HoiFlipCard3D
              width={254}
              height={364}
              radius={18}
              flipped={!roleRevealed}
              back={
                <HoiCardBack
                  width="100%"
                  height="100%"
                  radius={18}
                  badgeText="Chạm “Xem vai”"
                />
              }
              front={
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    background: '#FAF7F0',
                    color: '#203B32',
                    display: 'flex',
                    flexDirection: 'column',
                  }}
                >
                  <div style={{ position: 'relative', width: '100%', height: 176 }}>
                    <img
                      src={myRoleInfo.art}
                      alt={myRoleInfo.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                    />
                    <span
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        padding: '3px 10px',
                        borderRadius: 999,
                        background: myRoleInfo.badgeBg,
                        color: '#FFFFFF',
                        fontSize: 11.5,
                        fontWeight: 700,
                      }}
                    >
                      {myRoleInfo.team}
                    </span>
                  </div>
                  <div style={{ padding: '10px 12px', textAlign: 'left', display: 'grid', gap: 5, flex: 1 }}>
                    <div style={{ fontSize: 19, fontWeight: 800, textAlign: 'center' }}>{myRoleInfo.name}</div>
                    <div style={{ fontSize: 12, lineHeight: 1.4, color: '#203B32' }}>
                      <strong>Chức năng:</strong> {myRoleInfo.desc}
                    </div>
                    <div style={{ fontSize: 11.5, lineHeight: 1.38, color: '#68736C' }}>
                      {myRoleInfo.example}
                    </div>
                  </div>
                </div>
              }
            />

            {roleRevealed && (
              <div style={{ display: 'grid', gap: 6, maxWidth: 420, fontSize: 14, lineHeight: 1.5 }}>
                <p>{myRoleInfo.desc}</p>
                <p style={{ fontSize: 12.5, color: '#F2CB69' }}>{myRoleInfo.example}</p>
              </div>
            )}

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, width: '100%' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setRoleRevealed((v) => !v)}
              >
                {roleRevealed ? <IconEyeOff size={17} /> : <IconEye size={17} />}
                <span>{roleRevealed ? 'Che lại' : 'Xem vai'}</span>
              </button>
              <button
                type="button"
                className="btn btn-coral"
                disabled={busy || priv.hasAckedRole}
                onClick={() => {
                  setRoleRevealed(false);
                  void onAction('ack_role');
                }}
              >
                <IconCheck size={17} />
                <span>{priv.hasAckedRole ? 'Đã sẵn sàng' : 'Đã hiểu vai'}</span>
              </button>
            </div>

            <div style={{ fontSize: 12.5, color: muted }}>
              Đã hiểu vai: {pub.ackedCount}/{pub.seatedIds.length} người
            </div>
          </div>
        )}

        {/* === PHA B: BAN ĐÊM === */}
        {['NIGHT_GUARD', 'NIGHT_WOLF', 'NIGHT_SEER', 'NIGHT_WITCH'].includes(pub.phase) && (
          <div style={{ padding: 18, borderRadius: 22, background: cardBg, border: cardBorder, display: 'grid', gap: 16 }}>
            <div style={{ textAlign: 'center', display: 'grid', gap: 4 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: '#F2CB69', letterSpacing: '0.04em' }}>
                ĐÊM {pub.cycle} · GIỮ KÍN MÀN HÌNH
              </span>
              <h2 style={{ fontSize: 20, fontWeight: 700, color: ink }}>
                Đêm rồi. Ai cũng giữ máy, thao tác kín nha.
              </h2>
            </div>

            {/* 1. Lượt Bảo vệ */}
            {isMyGuardTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <p style={{ fontSize: 14, color: muted, textAlign: 'center' }}>
                  Chọn 1 người để che chở đêm nay (không chọn trùng đêm trước).
                </p>
                {renderTargetGrid(
                  pub.aliveIds,
                  priv.guardLastProtectedId ? [priv.guardLastProtectedId] : [],
                  (pid) => (pid === priv.guardLastProtectedId ? 'Đêm trước' : null)
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={busy || !selectedTarget}
                    onClick={() => onAction('guard_protect', { targetId: selectedTarget })}
                  >
                    Chốt người này
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => onAction('guard_protect', { targetId: 'skip' })}
                  >
                    Bỏ qua đêm nay
                  </button>
                </div>
              </div>
            )}

            {/* 1b. Lượt Thần Tình Yêu ghép đôi (Đêm 1) */}
            {isMyCupidTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <p style={{ fontSize: 14, color: muted, textAlign: 'center' }}>
                  💘 Chọn <strong>2 người</strong> để ghép đôi suốt ván (có thể chọn cả chính mình):
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 8 }}>
                  {pub.aliveIds.map((pid) => {
                    const pl = playerMap.get(pid);
                    const picked = pid === cupidPickA || pid === cupidPickB;
                    return (
                      <button
                        key={pid}
                        type="button"
                        onClick={() => {
                          if (pid === cupidPickA) setCupidPickA('');
                          else if (pid === cupidPickB) setCupidPickB('');
                          else if (!cupidPickA) setCupidPickA(pid);
                          else if (!cupidPickB) setCupidPickB(pid);
                          else setCupidPickB(pid);
                        }}
                        style={{
                          padding: '10px 8px',
                          borderRadius: 14,
                          border: picked ? '2px solid #F2CB69' : cardBorder,
                          background: picked ? 'rgba(196, 77, 125, 0.35)' : cardBg,
                          color: ink,
                          display: 'grid',
                          justifyItems: 'center',
                          gap: 6,
                          cursor: 'pointer',
                        }}
                      >
                        <PlayerAvatar avatarId={(pl?.avatar ?? 'fox') as AvatarId} size={36} />
                        <span style={{ fontSize: 13, fontWeight: 700 }}>{pl?.name ?? 'Bạn'}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || !cupidPickA || !cupidPickB || cupidPickA === cupidPickB}
                  onClick={() => onAction('cupid_pair', { targetA: cupidPickA, targetB: cupidPickB })}
                >
                  💘 Chốt ghép đôi {cupidPickA && cupidPickB ? `(${nameOf(cupidPickA)} & ${nameOf(cupidPickB)})` : ''}
                </button>
              </div>
            )}

            {/* 2. Lượt Sói */}
            {isMyWolfTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(185, 70, 46, 0.2)', fontSize: 13 }}>
                  <strong>Đồng đội Sói còn sống:</strong>{' '}
                  {priv.wolfTeammates.length > 0
                    ? priv.wolfTeammates.map(nameOf).join(', ')
                    : 'Chỉ còn một mình bạn'}
                </div>
                {renderTargetGrid(
                  pub.aliveIds.filter((id) => id !== snapshot.me.playerId && !priv.wolfTeammates.includes(id)),
                  [],
                  (pid) => {
                    const voters = Object.entries(priv.wolfVotes ?? {})
                      .filter(([, tid]) => tid === pid)
                      .map(([wid]) => nameOf(wid));
                    return voters.length > 0 ? `Chọn: ${voters.join(', ')}` : null;
                  }
                )}
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || !selectedTarget}
                  onClick={() => onAction('wolf_vote', { targetId: selectedTarget })}
                >
                  Chốt người này
                </button>
              </div>
            )}

            {/* 3. Lượt Tiên tri */}
            {isMySeerTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <p style={{ fontSize: 14, color: muted, textAlign: 'center' }}>
                  Chọn 1 người còn sống để soi xem họ có phải Sói không.
                </p>
                {renderTargetGrid(pub.aliveIds.filter((id) => id !== snapshot.me.playerId))}
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || !selectedTarget}
                  onClick={() => onAction('seer_inspect', { targetId: selectedTarget })}
                >
                  Chốt người này
                </button>
              </div>
            )}

            {/* Kết quả soi riêng của Tiên tri */}
            {priv.myRole === 'seer' && priv.seerResult && priv.seerResult.cycle === pub.cycle && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: priv.seerResult.isWolf ? 'rgba(185, 70, 46, 0.28)' : 'rgba(40, 88, 71, 0.45)',
                  border: '1px solid #F2CB69',
                  textAlign: 'center',
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                Kết quả soi {nameOf(priv.seerResult.targetId)}:{' '}
                <span style={{ color: '#F2CB69' }}>
                  {priv.seerResult.isWolf ? 'LÀ SÓI!' : 'KHÔNG PHẢI SÓI'}
                </span>
              </div>
            )}

            {/* 3b. Lượt Thầy Đồng cầu hồn người đã bị loại (Đêm 2+) */}
            {isMyMediumTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <p style={{ fontSize: 14, color: muted, textAlign: 'center' }}>
                  🔮 Chọn 1 người đã bị loại để cầu hồn xem họ có phải Sói không:
                </p>
                {renderTargetGrid(eliminatedIds)}
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy || !selectedTarget}
                  onClick={() => onAction('medium_inspect', { targetId: selectedTarget })}
                >
                  Cầu hồn người này
                </button>
              </div>
            )}

            {priv.myRole === 'medium' && priv.mediumResult && priv.mediumResult.cycle === pub.cycle && (
              <div
                style={{
                  padding: 14,
                  borderRadius: 14,
                  background: priv.mediumResult.isWolf ? 'rgba(185, 70, 46, 0.28)' : 'rgba(40, 88, 71, 0.45)',
                  border: '1px solid #F2CB69',
                  textAlign: 'center',
                  fontSize: 15,
                  fontWeight: 700,
                }}
              >
                🔮 Cầu hồn {nameOf(priv.mediumResult.targetId)}:{' '}
                <span style={{ color: '#F2CB69' }}>
                  {priv.mediumResult.isWolf ? 'TỪNG LÀ SÓI!' : 'KHÔNG PHẢI SÓI'}
                </span>
              </div>
            )}

            {/* 4. Lượt Phù thủy */}
            {isMyWitchTurn && (
              <div style={{ display: 'grid', gap: 12 }}>
                <div style={{ padding: '10px 12px', borderRadius: 12, background: 'rgba(242, 203, 105, 0.14)', fontSize: 13.5 }}>
                  Bình cứu còn: <strong>{priv.witchHealLeft ?? 0}</strong> · Bình độc còn:{' '}
                  <strong>{priv.witchPoisonLeft ?? 0}</strong>
                  {priv.witchSeesBittenId && (
                    <div style={{ marginTop: 6, color: '#F2CB69', fontWeight: 700 }}>
                      Đêm nay Sói đang nhắm tới: {nameOf(priv.witchSeesBittenId)}
                    </div>
                  )}
                </div>

                {!witchPickPoison ? (
                  <div style={{ display: 'grid', gap: 8 }}>
                    {Boolean(priv.witchHealLeft) && priv.witchSeesBittenId && (
                      <button
                        type="button"
                        className="btn btn-coral btn-block"
                        disabled={busy}
                        onClick={() => onAction('witch_act', { mode: 'heal' })}
                      >
                        Dùng bình cứu {nameOf(priv.witchSeesBittenId)}
                      </button>
                    )}
                    {Boolean(priv.witchPoisonLeft) && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-block"
                        disabled={busy}
                        onClick={() => setWitchPickPoison(true)}
                      >
                        Dùng bình độc lên 1 người
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-secondary btn-block"
                      disabled={busy}
                      onClick={() => onAction('witch_act', { mode: 'skip' })}
                    >
                      Bỏ qua đêm nay
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <p style={{ fontSize: 13.5, color: muted }}>Chọn 1 người để dùng bình độc:</p>
                    {renderTargetGrid(pub.aliveIds)}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        type="button"
                        className="btn btn-coral"
                        disabled={busy || !selectedTarget}
                        onClick={() => onAction('witch_act', { mode: 'poison', targetId: selectedTarget })}
                      >
                        Chốt người này
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => setWitchPickPoison(false)}
                      >
                        Quay lại
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Màn hình chờ kín cho những người không có hành động trong bước đêm này */}
            {!isMyGuardTurn && !isMyCupidTurn && !isMyWolfTurn && !isMySeerTurn && !isMyMediumTurn && !isMyWitchTurn && (
              <div style={{ textAlign: 'center', padding: '18px 8px', display: 'grid', gap: 8 }}>
                <p style={{ fontSize: 15, color: muted }}>
                  Căn nhà trên đồi đang yên tĩnh… Giữ nguyên tư thế cầm máy và chờ trời sáng nhé.
                </p>
              </div>
            )}
          </div>
        )}

        {/* === PHA C: TRỜI SÁNG === */}
        {pub.phase === 'MORNING_REVEAL' && (
          <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 14 }}>
            <span className="stamp stamp-mustard" style={{ justifySelf: 'center' }}>
              Sáng ngày {pub.cycle}
            </span>
            <h2 style={{ fontSize: 22, fontWeight: 700 }}>{pub.morningHeadline}</h2>
            {pub.morningEliminatedIds.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
                {pub.morningEliminatedIds.map((pid) => {
                  const info = pub.eliminatedInfo[pid];
                  return (
                    <div
                      key={pid}
                      style={{
                        padding: '8px 14px',
                        borderRadius: 14,
                        background: '#FDF0F1',
                        border: '1px solid #E5B4BA',
                        fontSize: 14,
                        fontWeight: 700,
                        color: '#203B32',
                      }}
                    >
                      {nameOf(pid)} — {info ? ROLE_META[info.role].name : ''}
                    </div>
                  );
                })}
              </div>
            )}
            {isHost && (
              <button
                type="button"
                className="btn btn-coral btn-block"
                disabled={busy}
                onClick={() => onAction('advance_phase')}
              >
                Vào phần thảo luận
              </button>
            )}
          </div>
        )}

        {/* === LƯỢT THỢ SĂN BẮN === */}
        {pub.phase === 'HUNTER_SHOT' && (
          <div className="hoi-printed-card" style={{ display: 'grid', gap: 14 }}>
            <span className="stamp stamp-terracotta" style={{ justifySelf: 'center' }}>
              Phát súng cuối của Thợ săn
            </span>
            <h2 style={{ fontSize: 20, fontWeight: 700, textAlign: 'center' }}>
              {priv.isMyHunterShot
                ? 'Bạn là Thợ săn! Chọn 1 người còn sống để kéo theo.'
                : `Đang chờ Thợ săn ${pub.pendingHunterId ? nameOf(pub.pendingHunterId) : ''} quyết định…`}
            </h2>
            {priv.isMyHunterShot && (
              <>
                {renderTargetGrid(pub.aliveIds)}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={busy || !selectedTarget}
                    onClick={() => onAction('hunter_shoot', { targetId: selectedTarget })}
                  >
                    Chốt người này
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => onAction('hunter_shoot', { targetId: 'skip' })}
                  >
                    Không bắn ai
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* === PHA D: THẢO LUẬN BAN NGÀY === */}
        {pub.phase === 'DAY_DISCUSS' && (
          <div style={{ display: 'grid', gap: 14 }}>
            <div className="hoi-printed-card" style={{ display: 'grid', gap: 12, textAlign: 'center' }}>
              <span className="stamp stamp-pine" style={{ justifySelf: 'center' }}>
                Thảo luận ngày {pub.cycle}
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700 }}>
                Ai có gì đáng nghi thì nói coi.
              </h2>
              <p style={{ fontSize: 14, color: muted }}>
                Đặt máy xuống và tranh luận trực tiếp (hoặc nói qua Voice).
              </p>
              {isHost && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    disabled={busy}
                    onClick={() => onAction('extend_discuss')}
                  >
                    +30 giây
                  </button>
                  <button
                    type="button"
                    className="btn btn-coral"
                    disabled={busy}
                    onClick={() => onAction('advance_phase')}
                  >
                    Bỏ phiếu ngay
                  </button>
                </div>
              )}
            </div>

            {/* Danh sách người còn sống & người đã bị loại (có nhãn rõ ràng, không chỉ làm mờ) */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
              {pub.seatedIds.map((pid) => {
                const pl = playerMap.get(pid);
                const alive = pub.aliveIds.includes(pid);
                const elim = pub.eliminatedInfo[pid];
                return (
                  <div
                    key={pid}
                    style={{
                      padding: '10px 6px',
                      borderRadius: 14,
                      background: alive ? '#FFFFFF' : '#EFECE3',
                      border: alive ? '1px solid #DEDCD3' : '1px dashed #B5B0A4',
                      display: 'grid',
                      justifyItems: 'center',
                      gap: 5,
                      textAlign: 'center',
                    }}
                  >
                    <PlayerAvatar avatarId={(pl?.avatar as AvatarId) ?? 'fox'} size={42} />
                    <span style={{ fontSize: 12.5, fontWeight: 700, color: '#203B32' }}>
                      {pl?.name ?? 'Bạn'}
                    </span>
                    <span
                      style={{
                        fontSize: 10.5,
                        fontWeight: 700,
                        padding: '2px 7px',
                        borderRadius: 999,
                        background: alive ? '#EAF2EC' : '#FDF0F1',
                        color: alive ? '#285847' : '#AF3442',
                      }}
                    >
                      {alive ? 'Còn sống' : `Đã bị loại · ${elim ? ROLE_META[elim.role].name : ''}`}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* === PHA E: BỎ PHIẾU / BỎ PHIẾU LẠI === */}
        {(pub.phase === 'DAY_VOTE' || pub.phase === 'DAY_REVOTE') && (
          <div className="hoi-printed-card" style={{ display: 'grid', gap: 14 }}>
            <div style={{ textAlign: 'center', display: 'grid', gap: 4 }}>
              <span className="stamp stamp-terracotta" style={{ justifySelf: 'center' }}>
                {pub.phase === 'DAY_REVOTE' ? 'Bỏ phiếu lại (Hòa phiếu)' : `Bỏ phiếu ngày ${pub.cycle}`}
              </span>
              <h2 style={{ fontSize: 20, fontWeight: 700 }}>{pub.lastActionNote}</h2>
              <div style={{ fontSize: 13, color: muted }}>
                Đã gửi phiếu kín: {pub.dayVotedCount}/{pub.aliveIds.length} người
              </div>
            </div>

            {priv.isAlive ? (
              priv.myDayVote ? (
                <div
                  style={{
                    padding: 14,
                    borderRadius: 14,
                    background: '#EAF2EC',
                    color: '#285847',
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                >
                  Đã gửi phiếu kín ({priv.myDayVote === 'none' ? 'Không loại ai' : nameOf(priv.myDayVote)}). Chờ mọi người hoàn tất…
                </div>
              ) : (
                <>
                  {renderTargetGrid(
                    (pub.phase === 'DAY_REVOTE' ? pub.revoteCandidates : pub.aliveIds).filter(
                      (id) => id !== snapshot.me.playerId
                    )
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                      type="button"
                      className="btn btn-coral"
                      disabled={busy || !selectedTarget}
                      onClick={() => onAction('day_vote', { targetId: selectedTarget })}
                    >
                      Chốt người này
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={busy}
                      onClick={() => onAction('day_vote', { targetId: 'none' })}
                    >
                      Không loại ai
                    </button>
                  </div>
                </>
              )
            ) : (
              <p style={{ fontSize: 14, color: muted, textAlign: 'center' }}>
                Đang chờ các thành viên còn sống bỏ phiếu…
              </p>
            )}
          </div>
        )}

        {/* === KẾT QUẢ & DÒNG THỜI GIAN BÍ MẬT === */}
        {pub.phase === 'GAME_OVER' && (
          <div style={{ display: 'grid', gap: 16 }}>
            <div className="hoi-printed-card" style={{ textAlign: 'center', display: 'grid', gap: 12 }}>
              <span className="stamp stamp-mustard" style={{ justifySelf: 'center' }}>
                {pub.winnerTeam === 'villagers'
                  ? 'Phe Dân thắng!'
                  : pub.winnerTeam === 'wolves'
                  ? 'Phe Sói thắng!'
                  : 'Hòa cả làng!'}
              </span>
              <h2 style={{ fontSize: 22, fontWeight: 700 }}>{pub.lastActionNote}</h2>

              {/* Lật toàn bộ vai với tranh vẽ tay */}
              {pub.revealedRoles && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 8, textAlign: 'center' }}>
                  {pub.seatedIds.map((pid) => {
                    const r = pub.revealedRoles![pid];
                    const info = ROLE_META[r];
                    return (
                      <div
                        key={pid}
                        style={{
                          borderRadius: 12,
                          overflow: 'hidden',
                          background: '#FAF7F0',
                          border: r === 'wolf' ? '2px solid #B9462E' : '1px solid #DEDCD3',
                        }}
                      >
                        <img
                          src={info.art}
                          alt={info.name}
                          style={{ width: '100%', aspectRatio: '1 / 1', objectFit: 'cover', display: 'block' }}
                        />
                        <div style={{ padding: '6px 4px' }}>
                          <div style={{ fontSize: 12, fontWeight: 700 }}>{nameOf(pid)}</div>
                          <div style={{ fontSize: 11, color: info.badgeBg, fontWeight: 700 }}>{info.name}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Dòng thời gian ngắn từng đêm/ngày */}
              {pub.timeline && pub.timeline.length > 0 && (
                <div style={{ display: 'grid', gap: 6, textAlign: 'left', marginTop: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#68736C' }}>
                    Dòng thời gian vụ án
                  </div>
                  {pub.timeline.map((ev, idx) => (
                    <div
                      key={idx}
                      style={{
                        padding: '8px 10px',
                        borderRadius: 10,
                        background: ev.period === 'night' ? '#EAF2EC' : '#FAF7F0',
                        fontSize: 12.5,
                        color: '#203B32',
                      }}
                    >
                      <strong>{ev.period === 'night' ? `Đêm ${ev.cycle}:` : `Ngày ${ev.cycle}:`}</strong> {ev.text}
                    </div>
                  ))}
                </div>
              )}

              {isHost && (
                <button
                  type="button"
                  className="btn btn-coral btn-block"
                  disabled={busy}
                  onClick={() => onAction('new_round')}
                >
                  <IconShuffle size={18} />
                  <span>Chơi ván Đêm Ở Hội mới</span>
                </button>
              )}

              <PostGameActions
                snapshot={snapshot}
                currentGameId="dem-o-hoi"
                awards={[
                  {
                    label: 'Chiến thắng Đêm Ở Hội',
                    playerName:
                      pub.winnerTeam === 'villagers'
                        ? 'Phe Dân làng'
                        : pub.winnerTeam === 'wolves'
                        ? 'Phe Sói'
                        : 'Cả hội hòa',
                  },
                ]}
                onBackToLobby={() => onHostControl('end_game')}
              />
            </div>
          </div>
        )}
      </div>

      {/* Bảng tra cứu đủ 10 vai trò Ma Sói kèm chức năng & cách chơi chi tiết */}
      <GameDialog
        open={showRoleTable}
        title="Bảng 10 vai trò — Đêm Ở Hội"
        onClose={() => setShowRoleTable(false)}
      >
        <div style={{ display: 'grid', gap: 10 }}>
          {(Object.keys(ROLE_META) as MaSoiRole[]).map((roleKey) => {
            const r = ROLE_META[roleKey];
            const countInMatch = pub.roleDistribution?.[roleKey] ?? 0;
            return (
              <div
                key={roleKey}
                style={{
                  display: 'grid',
                  gap: 4,
                  padding: '10px 12px',
                  borderRadius: 14,
                  background: countInMatch > 0 ? '#FFFFFF' : '#F4F1E8',
                  border: countInMatch > 0 ? '1.5px solid #285847' : '1px solid #DEDCD3',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 15, fontWeight: 800, color: '#203B32' }}>{r.name}</span>
                    <span
                      style={{
                        fontSize: 11,
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: 999,
                        background: r.badgeBg,
                        color: '#FFFFFF',
                      }}
                    >
                      {r.team}
                    </span>
                  </div>
                  {countInMatch > 0 && (
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: '#285847' }}>
                      Có trong ván ({countInMatch})
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 13, color: '#203B32', lineHeight: 1.45 }}>{r.desc}</div>
                <div style={{ fontSize: 12, color: '#68736C', lineHeight: 1.4 }}>{r.example}</div>
              </div>
            );
          })}
        </div>
      </GameDialog>

      {/* Menu điều khiển chủ phòng (chỉ thời gian/tiến trình, không lộ bí mật) */}
      <dialog ref={hostMenuRef} className="hoi-dialog">
        <div className="hoi-dialog-header">
          <h3 className="hoi-dialog-title">Điều khiển quản trò</h3>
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
              void onAction('advance_phase');
              hostMenuRef.current?.close();
            }}
          >
            Chuyển nhanh sang pha tiếp theo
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
