/**
 * Kho nhạc nền đậm chất Việt Nam (6 bản hòa tấu gốc: Đàn Tranh, Sáo Trúc, Đàn Bầu,
 * Đàn Nguyệt, Trống Cơm, Song Loan, Guitar Cà Phê) & hiệu ứng âm thanh riêng từng trò
 * sử dụng thuần Web Audio API — nhẹ, chạy mượt offline, có nén limiter rõ ràng trên điện thoại.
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

export type BgmTrackId =
  | 'dan-tranh-da-lat'
  | 'hoi-cho-xuan'
  | 'dem-trang-song-hoai'
  | 'ca-phe-sai-gon'
  | 'chieu-mien-tay'
  | 'dem-nha-go';

export interface BgmTrackMeta {
  id: BgmTrackId;
  name: string;
  subtitle: string;
  mood: string;
}

export const BGM_TRACKS: BgmTrackMeta[] = [
  {
    id: 'dan-tranh-da-lat',
    name: 'Đàn Tranh Đồi Thông',
    subtitle: 'Đàn tranh & sáo trúc ngũ cung',
    mood: 'Thư giãn',
  },
  {
    id: 'hoi-cho-xuan',
    name: 'Phiên Chợ Hội Quê',
    subtitle: 'Đàn nguyệt, trống cơm & phách tre',
    mood: 'Rộn ràng',
  },
  {
    id: 'dem-trang-song-hoai',
    name: 'Đêm Trăng Phố Cổ',
    subtitle: 'Đàn bầu luyến láy & chuông gió',
    mood: 'Sâu lắng',
  },
  {
    id: 'ca-phe-sai-gon',
    name: 'Cà Phê Sáng Phố Nhỏ',
    subtitle: 'Guitar thùng & sáo trúc lo-fi',
    mood: 'Quán quen',
  },
  {
    id: 'chieu-mien-tay',
    name: 'Chiều Gió Miền Tây',
    subtitle: 'Đàn kìm, đàn tranh & song loan',
    mood: 'Mộc mạc',
  },
  {
    id: 'dem-nha-go',
    name: 'Đêm Nhà Gỗ (Gốc)',
    subtitle: 'Hòa âm ấm áp nhẹ nhàng',
    mood: 'Êm dịu',
  },
];

const VALID_TRACK_IDS = new Set<BgmTrackId>(BGM_TRACKS.map((t) => t.id));
const PREFS_KEY = 'hoi_audio_prefs_v2';

export interface AudioPrefs {
  bgmEnabled: boolean;
  bgmTrackId: BgmTrackId;
  sfxEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceInputGain: number; // 0..2 (0%..200%)
  voiceOutputVolume: number; // 0..1.5 (0%..150%)
}

const DEFAULT_PREFS: AudioPrefs = {
  bgmEnabled: false,
  bgmTrackId: 'dan-tranh-da-lat',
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
    const trackId =
      typeof p.bgmTrackId === 'string' && VALID_TRACK_IDS.has(p.bgmTrackId as BgmTrackId)
        ? (p.bgmTrackId as BgmTrackId)
        : DEFAULT_PREFS.bgmTrackId;
    return {
      bgmEnabled: p.bgmEnabled !== undefined ? Boolean(p.bgmEnabled) : DEFAULT_PREFS.bgmEnabled,
      bgmTrackId: trackId,
      sfxEnabled: p.sfxEnabled !== undefined ? Boolean(p.sfxEnabled) : DEFAULT_PREFS.sfxEnabled,
      bgmVolume: typeof p.bgmVolume === 'number' ? clamp(p.bgmVolume, 0, 1) : DEFAULT_PREFS.bgmVolume,
      sfxVolume: typeof p.sfxVolume === 'number' ? clamp(p.sfxVolume, 0, 1) : DEFAULT_PREFS.sfxVolume,
      voiceInputGain:
        typeof p.voiceInputGain === 'number' ? clamp(p.voiceInputGain, 0, 2) : DEFAULT_PREFS.voiceInputGain,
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
    // ignore
  }
}

// =====================================================================
// CÁC TẦN SỐ NỐT NHẠC & HÒA ÂM NGŨ CUNG VIỆT NAM (Hò - Xự - Xang - Xê - Cống)
// =====================================================================
const N = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5,
};

// Vòng hợp âm ấm áp đêm nhà gỗ (bản gốc)
const CABIN_CHORDS: number[][] = [
  [N.C4, N.E4, N.G4, N.B4],
  [N.A3, N.C4, N.E4, N.G4],
  [N.F3, N.A3, N.C4, N.E4],
  [N.G3, N.B3, N.D4, N.E4],
];

// 1. Đàn Tranh Đồi Thông (Ngũ cung Rê trưởng: D - E - G - A - B)
const DAN_TRANH_MELODIES: Array<Array<{ f: number; t: number; d: number; bend?: number }>> = [
  [
    { f: N.D5, t: 0.0, d: 1.1 },
    { f: N.E5, t: 0.45, d: 0.85, bend: 1.02 },
    { f: N.G5, t: 0.9, d: 1.15 },
    { f: N.A5, t: 1.45, d: 1.3, bend: 1.015 },
    { f: N.G5, t: 2.1, d: 0.9 },
    { f: N.E5, t: 2.55, d: 1.0 },
  ],
  [
    { f: N.A4, t: 0.0, d: 1.0 },
    { f: N.B4, t: 0.45, d: 0.85 },
    { f: N.D5, t: 0.9, d: 1.25, bend: 1.02 },
    { f: N.E5, t: 1.5, d: 0.95 },
    { f: N.D5, t: 2.05, d: 1.35 },
  ],
  [
    { f: N.G5, t: 0.0, d: 1.0 },
    { f: N.E5, t: 0.45, d: 0.85 },
    { f: N.D5, t: 0.9, d: 1.0 },
    { f: N.B4, t: 1.4, d: 1.1, bend: 1.025 },
    { f: N.A4, t: 2.0, d: 1.4 },
  ],
  [
    { f: N.D5, t: 0.0, d: 0.9 },
    { f: N.G5, t: 0.45, d: 1.0 },
    { f: N.E5, t: 0.95, d: 0.9 },
    { f: N.D5, t: 1.45, d: 1.5, bend: 1.015 },
  ],
];

// 2. Phiên Chợ Hội Quê (Ngũ cung Đô trưởng rộn ràng: C - D - E - G - A)
const CHO_XUAN_BARS: Array<Array<{ f: number; step: number }>> = [
  [
    { f: N.C5, step: 0 }, { f: N.E5, step: 1 }, { f: N.G5, step: 2 }, { f: N.A5, step: 3 },
    { f: N.G5, step: 4 }, { f: N.E5, step: 5 }, { f: N.D5, step: 6 }, { f: N.E5, step: 7 },
  ],
  [
    { f: N.G5, step: 0 }, { f: N.A5, step: 1 }, { f: N.C6, step: 2 }, { f: N.A5, step: 3 },
    { f: N.G5, step: 4 }, { f: N.E5, step: 5 }, { f: N.G5, step: 6 },
  ],
  [
    { f: N.E5, step: 0 }, { f: N.D5, step: 1 }, { f: N.C5, step: 2 }, { f: N.D5, step: 3 },
    { f: N.E5, step: 4 }, { f: N.G5, step: 5 }, { f: N.E5, step: 6 }, { f: N.D5, step: 7 },
  ],
  [
    { f: N.D5, step: 0 }, { f: N.E5, step: 1 }, { f: N.G5, step: 2 }, { f: N.E5, step: 3 },
    { f: N.D5, step: 4 }, { f: N.C5, step: 6 },
  ],
];

// 3. Đêm Trăng Phố Cổ (Ngũ cung La thứ dịu: A - C - D - E - G)
const SONG_HOAI_PHRASES: Array<{
  drone: number;
  danBau: Array<{ f: number; toF: number; t: number; d: number }>;
  tranh: number[];
}> = [
  {
    drone: N.A3,
    danBau: [
      { f: N.E4, toF: N.G4, t: 0.2, d: 1.5 },
      { f: N.A4, toF: N.G4, t: 1.9, d: 1.4 },
    ],
    tranh: [N.A4, N.C5, N.E5],
  },
  {
    drone: N.D3,
    danBau: [
      { f: N.D5, toF: N.C5, t: 0.3, d: 1.4 },
      { f: N.A4, toF: N.G4, t: 1.85, d: 1.4 },
    ],
    tranh: [N.D5, N.A4, N.G4],
  },
  {
    drone: N.E3,
    danBau: [
      { f: N.G4, toF: N.A4, t: 0.25, d: 1.5 },
      { f: N.E4, toF: N.D4, t: 1.95, d: 1.35 },
    ],
    tranh: [N.E4, N.G4, N.C5],
  },
  {
    drone: N.A3,
    danBau: [
      { f: N.C5, toF: N.A4, t: 0.3, d: 1.7 },
      { f: N.A4, toF: N.A4, t: 2.1, d: 1.2 },
    ],
    tranh: [N.A4, N.E5, N.A4],
  },
];

// 4. Cà Phê Sáng Phố Nhỏ (Guitar acoustic + sáo trúc lo-fi Việt)
const CAFE_SAIGON_BARS: Array<{ bass: number; guitar: number[]; flute: Array<{ f: number; t: number; d: number }> }> = [
  {
    bass: N.F3,
    guitar: [N.A3, N.C4, N.E4, N.A4],
    flute: [{ f: N.C5, t: 0.4, d: 0.9 }, { f: N.D5, t: 1.4, d: 0.8 }, { f: N.E5, t: 2.2, d: 0.9 }],
  },
  {
    bass: N.E3,
    guitar: [N.G3, N.B3, N.D4, N.G4],
    flute: [{ f: N.G5, t: 0.35, d: 1.0 }, { f: N.E5, t: 1.5, d: 1.1 }],
  },
  {
    bass: N.D3,
    guitar: [N.A3, N.C4, N.F4, N.A4],
    flute: [{ f: N.D5, t: 0.4, d: 0.85 }, { f: N.C5, t: 1.3, d: 0.85 }, { f: N.A4, t: 2.2, d: 0.9 }],
  },
  {
    bass: N.C3,
    guitar: [N.G3, N.C4, N.E4, N.G4],
    flute: [{ f: N.E5, t: 0.4, d: 0.9 }, { f: N.C5, t: 1.45, d: 1.3 }],
  },
];

// 5. Chiều Gió Miền Tây (Ngũ cung Sol trưởng: G - A - B - D - E)
const MIEN_TAY_BARS: Array<Array<{ f: number; step: number; bend?: number }>> = [
  [
    { f: N.G4, step: 0 }, { f: N.B4, step: 1 }, { f: N.D5, step: 2, bend: 1.02 },
    { f: N.E5, step: 4 }, { f: N.D5, step: 5 }, { f: N.B4, step: 6 },
  ],
  [
    { f: N.D5, step: 0 }, { f: N.E5, step: 1 }, { f: N.G5, step: 2, bend: 1.025 },
    { f: N.E5, step: 4 }, { f: N.D5, step: 6 },
  ],
  [
    { f: N.E5, step: 0 }, { f: N.D5, step: 1 }, { f: N.B4, step: 2 },
    { f: N.A4, step: 3 }, { f: N.G4, step: 4 }, { f: N.B4, step: 6 },
  ],
  [
    { f: N.A4, step: 0 }, { f: N.B4, step: 1 }, { f: N.D5, step: 2 },
    { f: N.B4, step: 4 }, { f: N.G4, step: 6 },
  ],
];

class HoiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private bgmMasterGain: GainNode | null = null;
  private prefs: AudioPrefs = loadAudioPrefs();
  private bgmTimer: number | null = null;
  private barIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      // Bộ nén limiter giúp nhạc nền & hiệu ứng nghe to, ấm, rõ trên loa điện thoại mà không bị rè
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -8;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;
      comp.connect(this.ctx.destination);
      this.masterLimiter = comp;

      this.bgmMasterGain = this.ctx.createGain();
      this.bgmMasterGain.gain.value = this.prefs.bgmVolume;
      this.bgmMasterGain.connect(comp);
    }
    if (this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public updatePrefs(patch: Partial<AudioPrefs>): AudioPrefs {
    const nextTrack =
      patch.bgmTrackId && VALID_TRACK_IDS.has(patch.bgmTrackId)
        ? patch.bgmTrackId
        : this.prefs.bgmTrackId;
    const next: AudioPrefs = {
      ...this.prefs,
      ...patch,
      bgmTrackId: nextTrack,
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
    const bgmToggled = next.bgmEnabled !== this.prefs.bgmEnabled;
    const trackChanged = next.bgmTrackId !== this.prefs.bgmTrackId;
    this.prefs = next;
    saveAudioPrefs(next);

    if (this.bgmMasterGain && this.ctx) {
      this.bgmMasterGain.gain.setTargetAtTime(next.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (bgmToggled || (trackChanged && next.bgmEnabled)) {
      this.stopBgm();
      if (next.bgmEnabled) {
        this.barIndex = 0;
        this.startBgm();
      }
    }
    return this.getPrefs();
  }

  public setBgmEnabled(enabled: boolean): AudioPrefs {
    return this.updatePrefs({ bgmEnabled: enabled });
  }

  public setBgmTrack(trackId: BgmTrackId, autoEnable = true): AudioPrefs {
    return this.updatePrefs({
      bgmTrackId: trackId,
      ...(autoEnable ? { bgmEnabled: true } : {}),
    });
  }

  public setSfxEnabled(enabled: boolean): AudioPrefs {
    return this.updatePrefs({ sfxEnabled: enabled });
  }

  public unlock(): void {
    if (this.ctx && this.ctx.state !== 'running') {
      void this.ctx.resume().catch(() => {});
    }
    if (this.prefs.bgmEnabled && this.bgmTimer === null) {
      this.startBgm();
    }
  }

  // =====================================================================
  // CÁC BỘ TỔNG HỢP NHẠC CỤ TRUYỀN THỐNG VIỆT NAM
  // =====================================================================

  /** Đàn Tranh / Đàn Nguyệt / Guitar gảy dây sắc nét có nhấn dây (bend) */
  private playPluckString(
    freq: number,
    offset: number,
    duration: number,
    peakGain: number,
    brightHz = 2800,
    bendRatio?: number
  ) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain ?? ctx?.destination;
    if (!ctx || !out) return;
    const t0 = ctx.currentTime + offset;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq, t0);
    osc2.frequency.setValueAtTime(freq * 2, t0);

    if (bendRatio && bendRatio !== 1) {
      osc1.frequency.linearRampToValueAtTime(freq * bendRatio, t0 + 0.12);
      osc1.frequency.exponentialRampToValueAtTime(freq, t0 + Math.min(0.45, duration * 0.6));
      osc2.frequency.linearRampToValueAtTime(freq * 2 * bendRatio, t0 + 0.12);
      osc2.frequency.exponentialRampToValueAtTime(freq * 2, t0 + Math.min(0.45, duration * 0.6));
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(brightHz, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(420, freq * 1.6), t0 + duration * 0.85);
    filter.Q.value = 1.6;

    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    g1.gain.value = 0.78;
    g2.gain.value = 0.22;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(peakGain, t0 + 0.012);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.35, t0 + duration * 0.35);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc1.connect(g1);
    osc2.connect(g2);
    g1.connect(filter);
    g2.connect(filter);
    filter.connect(env);
    env.connect(out);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + duration + 0.04);
    osc2.stop(t0 + duration + 0.04);
  }

  /** Sáo Trúc Việt Nam ấm áp với rung hơi nhẹ (vibrato) */
  private playBambooFlute(freq: number, offset: number, duration: number, peakGain: number) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain ?? ctx?.destination;
    if (!ctx || !out) return;
    const t0 = ctx.currentTime + offset;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.985, t0);
    osc.frequency.linearRampToValueAtTime(freq, t0 + 0.09);

    // Rung hơi sáo trúc ~5.2 Hz
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.value = freq * 0.012;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1900;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(peakGain, t0 + 0.14);
    env.gain.setValueAtTime(peakGain * 0.85, t0 + Math.max(0.16, duration - 0.22));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(out);

    osc.start(t0);
    lfo.start(t0);
    osc.stop(t0 + duration + 0.05);
    lfo.stop(t0 + duration + 0.05);
  }

  /** Đàn Bầu luyến láy mượt mà (glissando + vibrato sâu lắng) */
  private playDanBau(fromFreq: number, toFreq: number, offset: number, duration: number, peakGain: number) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain ?? ctx?.destination;
    if (!ctx || !out) return;
    const t0 = ctx.currentTime + offset;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(fromFreq, t0);
    osc.frequency.exponentialRampToValueAtTime(toFreq, t0 + duration * 0.55);

    const overtone = ctx.createOscillator();
    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(fromFreq * 2, t0);
    overtone.frequency.exponentialRampToValueAtTime(toFreq * 2, t0 + duration * 0.55);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 4.6;
    lfoGain.gain.value = toFreq * 0.018;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(peakGain, t0 + 0.06);
    env.gain.exponentialRampToValueAtTime(peakGain * 0.55, t0 + duration * 0.5);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

    const gOver = ctx.createGain();
    gOver.gain.value = 0.16;

    osc.connect(env);
    overtone.connect(gOver);
    gOver.connect(env);
    env.connect(out);

    osc.start(t0);
    overtone.start(t0);
    lfo.start(t0);
    osc.stop(t0 + duration + 0.05);
    overtone.stop(t0 + duration + 0.05);
    lfo.stop(t0 + duration + 0.05);
  }

  /** Trống Cơm / Song Loan / Phách Tre gõ nhịp dân gian */
  private playFolkPercussion(kind: 'drum' | 'wood' | 'songloan', offset: number, peakGain: number) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain ?? ctx?.destination;
    if (!ctx || !out) return;
    const t0 = ctx.currentTime + offset;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    if (kind === 'drum') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(165, t0);
      osc.frequency.exponentialRampToValueAtTime(88, t0 + 0.14);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.2);
    } else if (kind === 'songloan') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, t0);
      osc.frequency.exponentialRampToValueAtTime(640, t0 + 0.045);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.075);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(760, t0);
      osc.frequency.exponentialRampToValueAtTime(480, t0 + 0.035);
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(peakGain, t0 + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
    }

    osc.connect(env);
    env.connect(out);
    osc.start(t0);
    osc.stop(t0 + 0.24);
  }

  /** Pad ấm nền dịu */
  private playWarmPadNote(freq: number, startOffset: number, duration: number, peakGain: number) {
    const ctx = this.ctx;
    const out = this.bgmMasterGain ?? ctx?.destination;
    if (!ctx || !out) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1250, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.26);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  public startBgm(): void {
    if (this.bgmTimer !== null) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const track = this.prefs.bgmTrackId;
    const barMs =
      track === 'hoi-cho-xuan'
        ? 2200
        : track === 'chieu-mien-tay'
          ? 2400
          : track === 'dem-trang-song-hoai'
            ? 3600
            : track === 'ca-phe-sai-gon'
              ? 3000
              : 3200;

    const triggerBar = () => {
      if (!this.prefs.bgmEnabled) {
        this.stopBgm();
        return;
      }
      const idx = this.barIndex;
      this.barIndex += 1;

      switch (this.prefs.bgmTrackId) {
        case 'dan-tranh-da-lat': {
          // Nền trầm ngũ cung Rê (D3 + A3)
          this.playWarmPadNote(N.D3, 0, 3.0, 0.13);
          this.playWarmPadNote(N.A3, 0.2, 2.8, 0.1);
          // Đàn Tranh rải giai điệu ngũ cung Việt
          const phrase = DAN_TRANH_MELODIES[idx % DAN_TRANH_MELODIES.length];
          for (const note of phrase) {
            this.playPluckString(note.f, note.t, note.d, 0.2, 3200, note.bend);
          }
          // Sáo trúc ngân dịu xen kẽ ở ô chẵn
          if (idx % 2 === 1) {
            const fluteNote = idx % 4 === 1 ? N.A5 : N.D5;
            this.playBambooFlute(fluteNote, 1.2, 1.65, 0.11);
          }
          break;
        }

        case 'hoi-cho-xuan': {
          const stepSec = 2.2 / 8;
          // Trống cơm & phách tre rộn ràng
          this.playFolkPercussion('drum', 0, 0.24);
          this.playFolkPercussion('wood', stepSec * 2, 0.14);
          this.playFolkPercussion('drum', stepSec * 4, 0.2);
          this.playFolkPercussion('drum', stepSec * 5, 0.15);
          this.playFolkPercussion('wood', stepSec * 6, 0.16);
          // Đệm bass ngũ cung
          this.playWarmPadNote(idx % 2 === 0 ? N.C3 : N.G3, 0, 2.0, 0.11);
          // Đàn Nguyệt gảy nhịp rộn ràng
          const bar = CHO_XUAN_BARS[idx % CHO_XUAN_BARS.length];
          for (const n of bar) {
            this.playPluckString(n.f, n.step * stepSec, 0.55, 0.21, 3400);
          }
          // Sáo trúc lảnh lót cuối câu
          if (idx % 2 === 0) {
            this.playBambooFlute(N.C6, stepSec * 6, 0.55, 0.085);
          }
          break;
        }

        case 'dem-trang-song-hoai': {
          const ph = SONG_HOAI_PHRASES[idx % SONG_HOAI_PHRASES.length];
          this.playWarmPadNote(ph.drone, 0, 3.4, 0.13);
          // Đàn Bầu ngân luyến láy đặc trưng
          for (const b of ph.danBau) {
            this.playDanBau(b.f, b.toF, b.t, b.d, 0.18);
          }
          // Đàn Tranh rải chấm phá
          ph.tranh.forEach((f, i) => {
            this.playPluckString(f, 0.15 + i * 0.75, 1.4, 0.13, 2400, 1.015);
          });
          // Chuông gió nhẹ cuối ô
          if (idx % 2 === 1) {
            this.playWarmPadNote(N.E5 * 2, 2.8, 0.9, 0.055);
          }
          break;
        }

        case 'ca-phe-sai-gon': {
          const b = CAFE_SAIGON_BARS[idx % CAFE_SAIGON_BARS.length];
          this.playWarmPadNote(b.bass, 0, 2.8, 0.14);
          // Guitar thùng rải đều tay
          b.guitar.forEach((f, i) => {
            this.playPluckString(f, i * 0.36, 1.3, 0.16, 2100);
          });
          b.guitar.slice(0, 3).forEach((f, i) => {
            this.playPluckString(f, 1.5 + i * 0.36, 1.1, 0.13, 1900);
          });
          // Sáo trúc lo-fi du dương
          for (const fl of b.flute) {
            this.playBambooFlute(fl.f, fl.t, fl.d, 0.1);
          }
          // Nhịp trống nhẹ quán cà phê
          this.playFolkPercussion('drum', 0, 0.16);
          this.playFolkPercussion('wood', 0.75, 0.08);
          this.playFolkPercussion('drum', 1.5, 0.13);
          this.playFolkPercussion('wood', 2.25, 0.08);
          break;
        }

        case 'chieu-mien-tay': {
          const stepSec = 2.4 / 8;
          this.playWarmPadNote(idx % 2 === 0 ? N.G3 : N.D3, 0, 2.2, 0.12);
          // Tiếng gõ Song Loan đờn ca tài tử (phách 1 và phách 5)
          this.playFolkPercussion('songloan', 0, 0.17);
          this.playFolkPercussion('songloan', stepSec * 4, 0.15);
          // Đàn Kìm & Đàn Tranh rải ngũ cung Sol trưởng
          const bar = MIEN_TAY_BARS[idx % MIEN_TAY_BARS.length];
          for (const n of bar) {
            this.playPluckString(n.f, n.step * stepSec, 0.85, 0.2, 2900, n.bend);
          }
          if (idx % 2 === 1) {
            this.playBambooFlute(N.G5, stepSec * 2, 1.0, 0.095);
          }
          break;
        }

        case 'dem-nha-go':
        default: {
          const chord = CABIN_CHORDS[idx % CABIN_CHORDS.length];
          chord.forEach((freq, i) => {
            this.playWarmPadNote(freq, i * 0.28, 2.9, 0.16);
          });
          const melodyFreq = chord[(idx + 2) % chord.length] * 2;
          this.playWarmPadNote(melodyFreq, 1.35, 1.5, 0.095);
          break;
        }
      }
    };

    triggerBar();
    this.bgmTimer = window.setInterval(triggerBar, barMs);
  }

  public stopBgm(): void {
    if (this.bgmTimer !== null) {
      window.clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public playSfx(id: SoundEffectId): void {
    if (!this.prefs.sfxEnabled || this.prefs.sfxVolume <= 0.01) return;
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
      g.gain.linearRampToValueAtTime(Math.min(0.68, Math.max(0.0002, vol * scale)), now + delay + 0.012);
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
  public haptic(pattern: number | number[] = 16) {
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
