/**
 * Bộ tổng hợp nhạc nền nhẹ nhàng ("Đêm ở căn nhà trên đồi") & hiệu ứng âm thanh riêng từng trò
 * sử dụng thuần Web Audio API — hỗ trợ tăng/giảm âm lượng độc lập cho Nhạc nền & Hiệu ứng.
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

const PREFS_KEY = 'hoi_audio_prefs_v2';

export interface AudioPrefs {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceInputGain: number; // 0..2 (0%..200%)
  voiceOutputVolume: number; // 0..1.5 (0%..150%)
}

const DEFAULT_PREFS: AudioPrefs = {
  bgmEnabled: false,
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

// Vòng hợp âm ấm áp đêm nhà gỗ (Cmaj7 -> Am7 -> Fmaj7 -> G6)
const CABIN_CHORDS: number[][] = [
  [261.63, 329.63, 392.0, 493.88], // Cmaj7
  [220.0, 261.63, 329.63, 392.0], // Am7
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [196.0, 246.94, 293.66, 329.63], // G6
];

class HoiAudioEngine {
  private ctx: AudioContext | null = null;
  private masterLimiter: DynamicsCompressorNode | null = null;
  private bgmMasterGain: GainNode | null = null;
  private prefs: AudioPrefs = loadAudioPrefs();
  private bgmTimer: number | null = null;
  private chordIndex = 0;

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
    const bgmChanged = next.bgmEnabled !== this.prefs.bgmEnabled;
    this.prefs = next;
    saveAudioPrefs(next);

    if (this.bgmMasterGain && this.ctx) {
      this.bgmMasterGain.gain.setTargetAtTime(next.bgmVolume, this.ctx.currentTime, 0.05);
    }
    if (bgmChanged) {
      if (next.bgmEnabled) this.startBgm();
      else this.stopBgm();
    }
    return this.getPrefs();
  }

  public setBgmEnabled(enabled: boolean): AudioPrefs {
    return this.updatePrefs({ bgmEnabled: enabled });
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
    filter.frequency.setValueAtTime(1450, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.28);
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

    const triggerBar = () => {
      if (!this.prefs.bgmEnabled) {
        this.stopBgm();
        return;
      }
      const chord = CABIN_CHORDS[this.chordIndex % CABIN_CHORDS.length];
      this.chordIndex += 1;
      chord.forEach((freq, idx) => {
        this.playWarmPadNote(freq, idx * 0.28, 2.9, 0.16);
      });
      const melodyFreq = chord[(this.chordIndex + 1) % chord.length] * 2;
      this.playWarmPadNote(melodyFreq, 1.35, 1.5, 0.095);
    };

    triggerBar();
    this.bgmTimer = window.setInterval(triggerBar, 3200);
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
