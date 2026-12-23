/**
 * Hệ thống âm thanh tập trung duy nhất cho HỘI (phong cách Việt Nam, ưu tiên nhóm bạn ngồi cùng 1 bàn).
 *
 * Nguyên tắc cốt lõi:
 * - Chỉ MỘT hệ thống quản lý nhạc nền (HTMLAudioElement crossfade tập trung) + hiệu ứng SFX Web Audio.
 * - Chỉ thiết bị đang giữ quyền phụ trách nhạc của phòng (musicControllerId) mới được phát nhạc nền,
 *   và người dùng trên thiết bị đó phải chủ động bấm Bật nhạc.
 * - 5 danh mục nhạc Việt Nam (tên thiết kế, tải file MP3 cùng domain khi người dùng bật;
 *   thiếu file thì bỏ qua an toàn, không báo lỗi chặn game và không tự gán nhạc ngẫu nhiên).
 * - Crossfade 1000ms, hủy fade cũ ngay khi đổi trạng thái nhanh, không chồng nhiều bản.
 * - Đổi màn hình cùng danh mục nhạc không phát lại từ đầu; tự dừng khi ẩn tab/khóa máy/mất quyền/rời phòng.
 * - Nhiều tab trình duyệt phối hợp qua BroadcastChannel để không phát nhạc chồng nhau.
 */

export type SoundEffectId =
  | 'join'
  | 'chat'
  | 'reaction'
  | 'card_deal'
  | 'card_play'
  | 'card_flip'
  | 'vote_reveal'
  | 'lantern_chime'
  | 'secret_ping'
  | 'win'
  | 'tick'
  | 'dice_roll'
  | 'night_chime'
  | 'morning_chime'
  | 'bluff_call';

export type MusicCategory = 'lobby' | 'playful' | 'secret' | 'heart' | 'result';

export interface MusicCategoryMeta {
  id: MusicCategory;
  title: string;
  subtitle: string;
  /** Đường dẫn MP3 phục vụ từ cùng domain (tải lười khi người dùng bật nhạc) */
  mp3Url: string;
  /** Tùy chọn định dạng phụ (ví dụ OGG/Opus) nếu có */
  oggUrl?: string;
  loop: boolean;
}

export const MUSIC_CATALOG: Record<MusicCategory, MusicCategoryMeta> = {
  lobby: {
    id: 'lobby',
    title: 'Hẹn Nhau Đầu Ngõ / Cà Phê Vỉa Hè',
    subtitle: 'Nhạc sảnh phòng ấm áp, thư giãn',
    mp3Url: '/audio/lobby.mp3',
    loop: true,
  },
  playful: {
    id: 'playful',
    title: 'Chợ Chiều Rộn Ràng',
    subtitle: 'Nhịp vui tươi cho trò khởi động & đánh bài',
    mp3Url: '/audio/playful.mp3',
    loop: true,
  },
  secret: {
    id: 'secret',
    title: 'Có Gì Đó Sai Sai',
    subtitle: 'Nhạc nhẹ hồi hộp cho trò ẩn vai & suy luận',
    mp3Url: '/audio/secret.mp3',
    loop: true,
  },
  heart: {
    id: 'heart',
    title: 'Chuyện Ở Hiên Nhà',
    subtitle: 'Nhạc rất nhẹ cho trò tâm sự (mặc định tắt)',
    mp3Url: '/audio/heart.mp3',
    loop: true,
  },
  result: {
    id: 'result',
    title: 'Hội Này Vui Ghê',
    subtitle: 'Đoạn nhạc ngắn khui kết quả cuối ván',
    mp3Url: '/audio/result.mp3',
    loop: false,
  },
};

export const MUSIC_CATEGORIES: MusicCategoryMeta[] = [
  MUSIC_CATALOG.lobby,
  MUSIC_CATALOG.playful,
  MUSIC_CATALOG.secret,
  MUSIC_CATALOG.heart,
  MUSIC_CATALOG.result,
];

export type MusicPlaybackStatus =
  | 'off'
  | 'no_permission'
  | 'muted_by_phase'
  | 'paused_hidden'
  | 'missing_file'
  | 'blocked_autoplay'
  | 'playing';

export interface MusicRuntimeState {
  status: MusicPlaybackStatus;
  activeCategory: MusicCategory | null;
  targetCategory: MusicCategory | null;
  hasPermission: boolean;
  duckedForGuide: boolean;
  sfxMutedByPhase: boolean;
  missingCategories: MusicCategory[];
}

export interface AudioPrefs {
  /** Người dùng trên thiết bị này đã chủ động bật nhạc nền hay chưa */
  bgmEnabled: boolean;
  /** Cho phép bật nhạc 'heart' rất nhẹ trong các trò tâm sự (mặc định tắt) */
  allowHeartMusic: boolean;
  sfxEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceInputGain: number; // 0..2
  voiceOutputVolume: number; // 0..1.5
}

const PREFS_KEY = 'hoi_audio_prefs_v3';
const FADE_DURATION_MS = 1000; // 800–1200ms theo đặc tả
const GUIDE_DUCK_FACTOR = 0.35;
const CHANNEL_NAME = 'hoi_audio_lock_v1';

const DEFAULT_PREFS: AudioPrefs = {
  bgmEnabled: false,
  allowHeartMusic: false,
  sfxEnabled: true,
  bgmVolume: 0.65,
  sfxVolume: 0.85,
  voiceInputGain: 1.0,
  voiceOutputVolume: 1.0,
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function loadAudioPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      bgmEnabled: p.bgmEnabled !== undefined ? Boolean(p.bgmEnabled) : DEFAULT_PREFS.bgmEnabled,
      allowHeartMusic:
        p.allowHeartMusic !== undefined ? Boolean(p.allowHeartMusic) : DEFAULT_PREFS.allowHeartMusic,
      sfxEnabled: p.sfxEnabled !== undefined ? Boolean(p.sfxEnabled) : DEFAULT_PREFS.sfxEnabled,
      bgmVolume: typeof p.bgmVolume === 'number' ? clamp(p.bgmVolume, 0, 1) : DEFAULT_PREFS.bgmVolume,
      sfxVolume: typeof p.sfxVolume === 'number' ? clamp(p.sfxVolume, 0, 1) : DEFAULT_PREFS.sfxVolume,
      voiceInputGain:
        typeof p.voiceInputGain === 'number'
          ? clamp(p.voiceInputGain, 0, 2)
          : DEFAULT_PREFS.voiceInputGain,
      voiceOutputVolume:
        typeof p.voiceOutputVolume === 'number'
          ? clamp(p.voiceOutputVolume, 0, 1.5)
          : DEFAULT_PREFS.voiceOutputVolume,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveAudioPrefs(prefs: AudioPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

// =====================================================================
// ÁNH XẠ NHẠC & SFX THEO TRÒ CHƠI VÀ PHASE (HÀM THUẦN ĐỂ DỄ TEST)
// =====================================================================

export interface RoomAudioContextInput {
  inRoom: boolean;
  roomStatus?: 'lobby' | 'playing';
  gameId?: string;
  phase?: string;
  allowHeartMusic: boolean;
}

export interface RoomAudioDirective {
  category: MusicCategory | null;
  volumeFactor: number; // 0..1
  sfxMuted: boolean;
}

const HEART_GAMES = new Set(['untold-stories', 'anonymous-box']);
const SECRET_GAMES = new Set([
  'dem-o-hoi',
  'odd-one-out',
  'ai-la-thu-pham',
  'mat-thu-quan-nho',
  'trip-missions',
  'two-truths',
]);

export function resolveRoomAudioDirective(input: RoomAudioContextInput): RoomAudioDirective {
  // Rời phòng / ở trang chủ -> dừng nhạc của phòng
  if (!input.inRoom) {
    return { category: null, volumeFactor: 0, sfxMuted: false };
  }

  // Sảnh phòng -> lobby
  if (input.roomStatus !== 'playing' || !input.gameId) {
    return { category: 'lobby', volumeFactor: 1.0, sfxMuted: false };
  }

  const gameId = input.gameId;
  const phase = input.phase ?? '';

  // 1) Giành Mic Đi!: tắt TOÀN BỘ nhạc nền và hiệu ứng trong mở đề, giành mic, hát và xác nhận
  if (gameId === 'gianh-mic-di') {
    if (phase === 'GAME_OVER' || phase === 'RESULT') {
      return { category: 'result', volumeFactor: 0.85, sfxMuted: false };
    }
    return { category: null, volumeFactor: 0, sfxMuted: true };
  }

  // 2) Nhiệm Vụ Trong Bàn: mặc định không phát nền (tránh ngắt lời trò chuyện), chỉ result cuối ván
  if (gameId === 'nhiem-vu-trong-ban') {
    if (phase === 'GAME_OVER') {
      return { category: 'result', volumeFactor: 0.85, sfxMuted: false };
    }
    return { category: null, volumeFactor: 0, sfxMuted: true };
  }

  // 3) Chốt Đơn Cái Này!: playful ở chuẩn bị/bình chọn; tắt khi đang nói (PITCH/GRILL/BUY_DECISION); result ở kết quả
  if (gameId === 'chot-don-cai-nay') {
    if (phase === 'ASSIGN_ROLES' || phase === 'PREPARE') {
      return { category: 'playful', volumeFactor: 0.85, sfxMuted: false };
    }
    if (phase === 'PITCH' || phase === 'GRILL' || phase === 'BUY_DECISION') {
      return { category: null, volumeFactor: 0, sfxMuted: false };
    }
    if (phase === 'AUDIENCE_VOTE') {
      return { category: 'playful', volumeFactor: 0.6, sfxMuted: false };
    }
    if (phase === 'REVEAL' || phase === 'GAME_OVER') {
      return { category: 'result', volumeFactor: 0.85, sfxMuted: false };
    }
    return { category: null, volumeFactor: 0, sfxMuted: false };
  }

  // 4) Trò tâm sự: mặc định tắt, chỉ bật heart rất nhẹ nếu người phụ trách nhạc chủ động chọn
  if (HEART_GAMES.has(gameId)) {
    if (phase === 'GAME_OVER' || phase === 'CLOSING') {
      return input.allowHeartMusic
        ? { category: 'heart', volumeFactor: 0.25, sfxMuted: false }
        : { category: null, volumeFactor: 0, sfxMuted: false };
    }
    if (input.allowHeartMusic) {
      return { category: 'heart', volumeFactor: 0.28, sfxMuted: false };
    }
    return { category: null, volumeFactor: 0, sfxMuted: false };
  }

  // 5) Kết quả cuối ván chung cho các trò còn lại
  if (phase === 'GAME_OVER' || phase === 'SETTLEMENT') {
    return { category: 'result', volumeFactor: 0.85, sfxMuted: false };
  }

  // 6) Nhóm suy luận / ẩn vai -> secret
  if (SECRET_GAMES.has(gameId)) {
    return { category: 'secret', volumeFactor: 0.72, sfxMuted: false };
  }

  // 7) Nhóm khởi động / đánh bài -> playful
  return { category: 'playful', volumeFactor: 0.78, sfxMuted: false };
}

// =====================================================================
// ENGINE TẬP TRUNG DUY NHẤT (QUẢN LÝ CROSSFADE + SFX + MULTI-TAB + VISIBILITY)
// =====================================================================

interface ActiveDeck {
  category: MusicCategory;
  audio: HTMLAudioElement;
  fadeRaf: number | null;
}

type RuntimeListener = (state: MusicRuntimeState) => void;

class HoiAudioEngine {
  private prefs: AudioPrefs = loadAudioPrefs();
  private ctx: AudioContext | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;

  private currentDeck: ActiveDeck | null = null;
  private fadingOutDecks: Set<ActiveDeck> = new Set();
  private missingCategories: Set<MusicCategory> = new Set();
  private transitionSeq = 0;

  private hasPermission = false;
  private guideOpen = false;
  private hiddenByVisibility = false;
  private status: MusicPlaybackStatus = 'off';
  private lastDirective: RoomAudioDirective = {
    category: null,
    volumeFactor: 0,
    sfxMuted: false,
  };
  private lastRoomInput: RoomAudioContextInput = {
    inRoom: false,
    allowHeartMusic: false,
  };

  private tabId = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  private channel: BroadcastChannel | null = null;
  private listeners: Set<RuntimeListener> = new Set();

  constructor() {
    if (typeof window !== 'undefined') {
      this.setupMultiTabGuard();
      this.setupVisibilityGuard();
    }
  }

  private setupMultiTabGuard(): void {
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (ev) => {
          const data = ev.data as { type?: string; tabId?: string } | null;
          if (data?.type === 'claim_audio' && data.tabId && data.tabId !== this.tabId) {
            // Một tab khác của HỘI vừa phát nhạc -> dừng ngay tab này để tránh chồng nhạc
            this.stopAllMusicImmediate();
            if (this.prefs.bgmEnabled) {
              this.prefs = { ...this.prefs, bgmEnabled: false };
              saveAudioPrefs(this.prefs);
            }
            this.status = 'off';
            this.emitRuntime();
          }
        };
      }
    } catch {
      // ignore if BroadcastChannel unavailable
    }
  }

  private claimMultiTabLock(): void {
    try {
      this.channel?.postMessage({ type: 'claim_audio', tabId: this.tabId });
    } catch {
      // ignore
    }
  }

  private setupVisibilityGuard(): void {
    const pauseForBackground = () => {
      this.hiddenByVisibility = true;
      if (this.currentDeck) {
        this.cancelDeckFade(this.currentDeck);
        try {
          this.currentDeck.audio.pause();
        } catch {
          // ignore
        }
        this.status = 'paused_hidden';
        this.emitRuntime();
      }
      this.clearAllFadingOut();
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        pauseForBackground();
      } else if (document.visibilityState === 'visible') {
        this.hiddenByVisibility = false;
        // Chỉ tiếp tục nếu người dùng đã bật nhạc VÀ thiết bị vẫn còn quyền phát
        if (this.prefs.bgmEnabled && this.hasPermission) {
          this.applyAudioState();
        } else {
          this.stopAllMusicImmediate();
          this.emitRuntime();
        }
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', pauseForBackground);
  }

  public subscribe(listener: RuntimeListener): () => void {
    this.listeners.add(listener);
    listener(this.getRuntimeState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  public getRuntimeState(): MusicRuntimeState {
    return {
      status: this.status,
      activeCategory: this.currentDeck?.category ?? null,
      targetCategory: this.lastDirective.category,
      hasPermission: this.hasPermission,
      duckedForGuide: this.guideOpen,
      sfxMutedByPhase: this.lastDirective.sfxMuted,
      missingCategories: Array.from(this.missingCategories),
    };
  }

  private emitRuntime(): void {
    const state = this.getRuntimeState();
    for (const fn of this.listeners) {
      try {
        fn(state);
      } catch {
        // ignore subscriber errors
      }
    }
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public updatePrefs(patch: Partial<AudioPrefs>): AudioPrefs {
    const next: AudioPrefs = {
      ...this.prefs,
      ...patch,
      bgmVolume:
        patch.bgmVolume !== undefined ? clamp(patch.bgmVolume, 0, 1) : this.prefs.bgmVolume,
      sfxVolume:
        patch.sfxVolume !== undefined ? clamp(patch.sfxVolume, 0, 1) : this.prefs.sfxVolume,
      voiceInputGain:
        patch.voiceInputGain !== undefined
          ? clamp(patch.voiceInputGain, 0, 2)
          : this.prefs.voiceInputGain,
      voiceOutputVolume:
        patch.voiceOutputVolume !== undefined
          ? clamp(patch.voiceOutputVolume, 0, 1.5)
          : this.prefs.voiceOutputVolume,
    };
    const enablingBgm = !this.prefs.bgmEnabled && next.bgmEnabled;
    this.prefs = next;
    saveAudioPrefs(next);

    if (enablingBgm) {
      // Cho phép thử tải lại file nếu trước đó người dùng mới thêm file vào server
      this.missingCategories.clear();
      this.claimMultiTabLock();
    }

    // Re-evaluate directive (vì allowHeartMusic có thể vừa đổi)
    this.lastRoomInput = {
      ...this.lastRoomInput,
      allowHeartMusic: next.allowHeartMusic,
    };
    this.lastDirective = resolveRoomAudioDirective(this.lastRoomInput);
    this.applyAudioState();
    return this.getPrefs();
  }

  public setBgmEnabled(enabled: boolean): AudioPrefs {
    return this.updatePrefs({ bgmEnabled: enabled });
  }

  public setSfxEnabled(enabled: boolean): AudioPrefs {
    return this.updatePrefs({ sfxEnabled: enabled });
  }

  /** Cập nhật đồng bộ trạng thái phòng, game, phase và quyền phát nhạc từ snapshot duy nhất ở App.tsx */
  public syncRoomState(params: {
    inRoom: boolean;
    hasPermission: boolean;
    roomStatus?: 'lobby' | 'playing';
    gameId?: string;
    phase?: string;
  }): void {
    const prevPerm = this.hasPermission;
    this.hasPermission = params.inRoom && params.hasPermission;
    this.lastRoomInput = {
      inRoom: params.inRoom,
      roomStatus: params.roomStatus,
      gameId: params.gameId,
      phase: params.phase,
      allowHeartMusic: this.prefs.allowHeartMusic,
    };
    this.lastDirective = resolveRoomAudioDirective(this.lastRoomInput);

    // Thiết bị vừa mất quyền phát hoặc rời phòng -> DỪNG NGAY LẬP TỨC (không chờ fade dài)
    if (!params.inRoom || (prevPerm && !this.hasPermission)) {
      this.stopAllMusicImmediate();
    }

    this.applyAudioState();
  }

  /** Giảm âm lượng mượt khi người chơi đang mở hộp thoại Hướng dẫn */
  public setGuideOpen(open: boolean): void {
    if (this.guideOpen === open) return;
    this.guideOpen = open;
    this.applyAudioState();
  }

  /** Gọi trong user gesture (click/tap) để mở khóa Web Audio / HTMLAudio trên iOS Safari */
  public unlock(): void {
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
    if (
      this.status === 'blocked_autoplay' &&
      this.prefs.bgmEnabled &&
      this.hasPermission &&
      !this.hiddenByVisibility
    ) {
      this.applyAudioState();
    }
  }

  /** Dừng nhạc nền ngay lập tức (dùng khi rời phòng, mất quyền, hoặc chuyển tab) */
  public stopBgm(): void {
    this.stopAllMusicImmediate();
    this.emitRuntime();
  }

  private computeTargetVolume(): number {
    if (!this.prefs.bgmEnabled || !this.hasPermission) return 0;
    if (!this.lastDirective.category || this.lastDirective.volumeFactor <= 0) return 0;
    const guideFactor = this.guideOpen ? GUIDE_DUCK_FACTOR : 1.0;
    return clamp(this.prefs.bgmVolume * this.lastDirective.volumeFactor * guideFactor, 0, 1);
  }

  private cancelDeckFade(deck: ActiveDeck): void {
    if (deck.fadeRaf !== null) {
      cancelAnimationFrame(deck.fadeRaf);
      deck.fadeRaf = null;
    }
  }

  private destroyDeck(deck: ActiveDeck): void {
    this.cancelDeckFade(deck);
    try {
      deck.audio.pause();
      deck.audio.removeAttribute('src');
      deck.audio.load();
    } catch {
      // ignore
    }
  }

  private clearAllFadingOut(): void {
    for (const d of this.fadingOutDecks) {
      this.destroyDeck(d);
    }
    this.fadingOutDecks.clear();
  }

  private stopAllMusicImmediate(): void {
    this.transitionSeq += 1;
    if (this.currentDeck) {
      this.destroyDeck(this.currentDeck);
      this.currentDeck = null;
    }
    this.clearAllFadingOut();
  }

  private fadeDeckVolume(
    deck: ActiveDeck,
    toVol: number,
    durationMs: number,
    seq: number,
    onDone?: () => void
  ): void {
    this.cancelDeckFade(deck);
    const startVol = clamp(deck.audio.volume, 0, 1);
    const target = clamp(toVol, 0, 1);

    if (durationMs <= 16 || Math.abs(startVol - target) < 0.005) {
      try {
        deck.audio.volume = target;
      } catch {
        // ignore iOS read-only volume quirk
      }
      onDone?.();
      return;
    }

    const startTime = performance.now();
    const step = (now: number) => {
      if (seq !== this.transitionSeq) {
        deck.fadeRaf = null;
        return;
      }
      const t = clamp((now - startTime) / durationMs, 0, 1);
      try {
        deck.audio.volume = clamp(startVol + (target - startVol) * t, 0, 1);
      } catch {
        // ignore
      }
      if (t < 1) {
        deck.fadeRaf = requestAnimationFrame(step);
      } else {
        deck.fadeRaf = null;
        onDone?.();
      }
    };
    deck.fadeRaf = requestAnimationFrame(step);
  }

  private applyAudioState(): void {
    const seq = ++this.transitionSeq;

    // 1) Chưa bật nhạc trên thiết bị này
    if (!this.prefs.bgmEnabled) {
      this.stopAllMusicImmediate();
      this.status = 'off';
      this.emitRuntime();
      return;
    }

    // 2) Không có quyền phát nhạc của bàn (chỉ 1 máy phát/phòng)
    if (!this.hasPermission) {
      this.stopAllMusicImmediate();
      this.status = 'no_permission';
      this.emitRuntime();
      return;
    }

    // 3) Đang ẩn tab / khóa màn hình
    if (this.hiddenByVisibility) {
      if (this.currentDeck) {
        this.cancelDeckFade(this.currentDeck);
        try {
          this.currentDeck.audio.pause();
        } catch {
          // ignore
        }
      }
      this.clearAllFadingOut();
      this.status = 'paused_hidden';
      this.emitRuntime();
      return;
    }

    const targetCategory = this.lastDirective.category;
    const targetVol = this.computeTargetVolume();

    // 4) Phase hiện tại yêu cầu tắt nhạc (Giành Mic, Chốt Đơn lúc nói, Nhiệm Vụ Trong Bàn, Tâm sự mặc định tắt)
    if (!targetCategory || targetVol <= 0.005) {
      if (this.currentDeck) {
        const outgoing = this.currentDeck;
        this.currentDeck = null;
        this.fadingOutDecks.add(outgoing);
        // Nếu là Giành Mic (sfxMuted) -> tắt nhanh 200ms để không lấn tiếng hát; các pha khác fade 900ms
        const fadeOutMs = this.lastDirective.sfxMuted ? 200 : 900;
        this.fadeDeckVolume(outgoing, 0, fadeOutMs, seq, () => {
          this.destroyDeck(outgoing);
          this.fadingOutDecks.delete(outgoing);
        });
      }
      this.status = 'muted_by_phase';
      this.emitRuntime();
      return;
    }

    // 5) Nếu đang phát đúng danh mục nhạc đó -> KHÔNG phát lại từ đầu, chỉ chỉnh âm lượng mượt!
    if (this.currentDeck && this.currentDeck.category === targetCategory) {
      this.clearAllFadingOut();
      if (this.currentDeck.audio.paused) {
        this.currentDeck.audio
          .play()
          .then(() => {
            if (seq !== this.transitionSeq || !this.currentDeck) return;
            this.status = 'playing';
            this.fadeDeckVolume(this.currentDeck, targetVol, 500, seq);
            this.emitRuntime();
          })
          .catch(() => {
            if (seq !== this.transitionSeq) return;
            this.status = 'blocked_autoplay';
            this.emitRuntime();
          });
      } else {
        this.status = 'playing';
        this.fadeDeckVolume(this.currentDeck, targetVol, 450, seq);
        this.emitRuntime();
      }
      return;
    }

    // 6) Đổi sang danh mục nhạc mới -> hủy các fade cũ đang chạy dở để tránh chồng nhạc
    this.clearAllFadingOut();

    // Thiếu file đã biết trước -> bỏ qua an toàn, không spam lỗi, fade out nhạc cũ nếu có
    if (this.missingCategories.has(targetCategory)) {
      if (this.currentDeck) {
        const outgoing = this.currentDeck;
        this.currentDeck = null;
        this.fadingOutDecks.add(outgoing);
        this.fadeDeckVolume(outgoing, 0, FADE_DURATION_MS, seq, () => {
          this.destroyDeck(outgoing);
          this.fadingOutDecks.delete(outgoing);
        });
      }
      this.status = 'missing_file';
      this.emitRuntime();
      return;
    }

    // Fade out bản cũ (1000ms)
    if (this.currentDeck) {
      const outgoing = this.currentDeck;
      this.currentDeck = null;
      this.fadingOutDecks.add(outgoing);
      this.fadeDeckVolume(outgoing, 0, FADE_DURATION_MS, seq, () => {
        this.destroyDeck(outgoing);
        this.fadingOutDecks.delete(outgoing);
      });
    }

    // Tải lười bản mới từ cùng domain (chỉ khi người dùng đã bật nhạc)
    if (typeof Audio === 'undefined') {
      this.status = 'missing_file';
      this.emitRuntime();
      return;
    }

    const meta = MUSIC_CATALOG[targetCategory];
    const audio = new Audio();
    audio.preload = 'auto';
    audio.loop = meta.loop;
    try {
      audio.volume = 0;
    } catch {
      // ignore iOS read-only volume
    }
    audio.src = meta.mp3Url;

    const incoming: ActiveDeck = {
      category: targetCategory,
      audio,
      fadeRaf: null,
    };
    this.currentDeck = incoming;

    audio.onerror = () => {
      // Thiếu file / mạng lỗi -> bỏ qua an toàn, không crash hay chặn game
      this.missingCategories.add(targetCategory);
      if (this.currentDeck === incoming) {
        this.destroyDeck(incoming);
        this.currentDeck = null;
        this.status = 'missing_file';
        this.emitRuntime();
      }
    };

    audio.onended = () => {
      if (!meta.loop && this.currentDeck === incoming) {
        this.destroyDeck(incoming);
        this.currentDeck = null;
        this.emitRuntime();
      }
    };

    this.claimMultiTabLock();
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          if (seq !== this.transitionSeq || this.currentDeck !== incoming) {
            this.destroyDeck(incoming);
            return;
          }
          this.status = 'playing';
          this.fadeDeckVolume(incoming, targetVol, FADE_DURATION_MS, seq);
          this.emitRuntime();
        })
        .catch((err: any) => {
          if (seq !== this.transitionSeq) {
            this.destroyDeck(incoming);
            return;
          }
          // Phân biệt lỗi thiếu file/không hỗ trợ với lỗi trình duyệt chặn autoplay (NotAllowedError)
          if (err && err.name === 'NotAllowedError') {
            this.status = 'blocked_autoplay';
          } else {
            this.missingCategories.add(targetCategory);
            if (this.currentDeck === incoming) {
              this.destroyDeck(incoming);
              this.currentDeck = null;
            }
            this.status = 'missing_file';
          }
          this.emitRuntime();
        });
    }
  }

  // =====================================================================
  // HIỆU ỨNG ÂM THANH (SFX) & RUNG NHẸ (WEB AUDIO API)
  // =====================================================================

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -10;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.15;
      comp.connect(this.ctx.destination);
      this.masterLimiter = comp;
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playSfx(id: SoundEffectId): void {
    // Tôn trọng tắt tiếng của người dùng VÀ quy tắc tắt toàn bộ âm thanh của phase (Giành Mic, Nhiệm Vụ Trong Bàn)
    if (!this.prefs.sfxEnabled || this.prefs.sfxVolume <= 0.01 || this.lastDirective.sfxMuted) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const scale = this.prefs.sfxVolume * 4.5;
    const out = this.masterLimiter ?? ctx.destination;

    const tone = (
      freq: number,
      endFreq: number,
      dur: number,
      vol: number,
      type: OscillatorType = 'sine',
      delay = 0
    ) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      if (endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + delay + dur);
      }
      g.gain.setValueAtTime(0.0001, now + delay);
      g.gain.linearRampToValueAtTime(
        Math.min(0.68, Math.max(0.0002, vol * scale)),
        now + delay + 0.012
      );
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(out);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (id) {
      case 'join':
        tone(523.25, 523.25, 0.14, 0.08, 'triangle', 0);
        tone(659.25, 659.25, 0.18, 0.08, 'triangle', 0.09);
        break;
      case 'chat':
        tone(580, 720, 0.09, 0.055, 'sine', 0);
        break;
      case 'reaction':
        tone(440, 880, 0.13, 0.065, 'triangle', 0);
        tone(660, 990, 0.14, 0.045, 'sine', 0.06);
        break;
      case 'card_play':
        tone(220, 90, 0.07, 0.13, 'triangle', 0);
        tone(900, 420, 0.045, 0.055, 'square', 0.01);
        break;
      case 'card_deal':
        tone(340, 180, 0.06, 0.065, 'triangle', 0);
        tone(390, 200, 0.06, 0.055, 'triangle', 0.07);
        tone(440, 220, 0.06, 0.055, 'triangle', 0.14);
        break;
      case 'card_flip':
        tone(320, 520, 0.1, 0.065, 'triangle', 0);
        break;
      case 'vote_reveal':
        tone(392, 392, 0.12, 0.075, 'triangle', 0);
        tone(523.25, 523.25, 0.12, 0.075, 'triangle', 0.09);
        tone(659.25, 659.25, 0.24, 0.085, 'triangle', 0.18);
        break;
      case 'lantern_chime':
        tone(523.25, 523.25, 0.55, 0.05, 'sine', 0);
        tone(783.99, 783.99, 0.65, 0.04, 'sine', 0.12);
        break;
      case 'secret_ping':
        tone(620, 480, 0.12, 0.06, 'sine', 0);
        tone(480, 620, 0.16, 0.055, 'sine', 0.11);
        break;
      case 'win':
        tone(523.25, 523.25, 0.16, 0.085, 'triangle', 0);
        tone(659.25, 659.25, 0.16, 0.085, 'triangle', 0.1);
        tone(783.99, 783.99, 0.18, 0.085, 'triangle', 0.2);
        tone(1046.5, 1046.5, 0.38, 0.095, 'triangle', 0.3);
        break;
      case 'tick':
        tone(820, 620, 0.05, 0.045, 'sine', 0);
        break;
      case 'dice_roll':
        tone(340, 220, 0.045, 0.08, 'triangle', 0);
        tone(460, 290, 0.045, 0.075, 'triangle', 0.06);
        tone(390, 250, 0.045, 0.075, 'triangle', 0.12);
        tone(540, 310, 0.06, 0.085, 'triangle', 0.19);
        break;
      case 'night_chime':
        tone(392, 349.23, 0.45, 0.055, 'sine', 0);
        tone(293.66, 261.63, 0.65, 0.05, 'sine', 0.18);
        break;
      case 'morning_chime':
        tone(523.25, 587.33, 0.2, 0.06, 'triangle', 0);
        tone(659.25, 783.99, 0.35, 0.065, 'triangle', 0.12);
        break;
      case 'bluff_call':
        tone(440, 620, 0.1, 0.09, 'triangle', 0);
        tone(620, 880, 0.16, 0.085, 'triangle', 0.09);
        break;
    }
  }

  /** Rung phản hồi nhẹ trên thiết bị hỗ trợ (Android/mobile) */
  public haptic(pattern: number | number[] = 16): void {
    if (this.lastDirective.sfxMuted) return;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // ignore unsupported
    }
  }
}

export const audioEngine = new HoiAudioEngine();
