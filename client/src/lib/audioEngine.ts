/**
 * Bộ tổng hợp nhạc nền nhẹ nhàng ("Đêm ở căn nhà trên đồi") & hiệu ứng âm thanh riêng từng trò
 * sử dụng thuần Web Audio API — nhẹ, ấm áp, không cần tải file MP3 ngoài.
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
  | 'tick';

const PREFS_KEY = 'hoi_audio_prefs_v1';

export interface AudioPrefs {
  bgmEnabled: boolean;
  sfxEnabled: boolean;
}

export function loadAudioPrefs(): AudioPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return { bgmEnabled: false, sfxEnabled: true };
    const parsed = JSON.parse(raw) as Partial<AudioPrefs>;
    return {
      bgmEnabled: Boolean(parsed.bgmEnabled),
      sfxEnabled: parsed.sfxEnabled !== undefined ? Boolean(parsed.sfxEnabled) : true,
    };
  } catch {
    return { bgmEnabled: false, sfxEnabled: true };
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
  private prefs: AudioPrefs = loadAudioPrefs();
  private bgmTimer: number | null = null;
  private chordIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getPrefs(): AudioPrefs {
    return { ...this.prefs };
  }

  public setBgmEnabled(enabled: boolean): AudioPrefs {
    this.prefs = { ...this.prefs, bgmEnabled: enabled };
    saveAudioPrefs(this.prefs);
    if (enabled) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
    return this.getPrefs();
  }

  public setSfxEnabled(enabled: boolean): AudioPrefs {
    this.prefs = { ...this.prefs, sfxEnabled: enabled };
    saveAudioPrefs(this.prefs);
    return this.getPrefs();
  }

  /** Gọi khi có tương tác người dùng hoặc khi quay lại tab để khôi phục AudioContext & nhạc nền */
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
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);

    // Lọc mềm để âm thanh ấm như đàn gỗ / hộp nhạc
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(920, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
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
      // Rải nhẹ từng nốt hợp âm tạo cảm giác guitar mộc / hộp nhạc đêm khuya
      chord.forEach((freq, idx) => {
        this.playWarmPadNote(freq, idx * 0.28, 2.9, 0.018);
      });
      // Thêm 1 nốt giai điệu cao rất khẽ
      const melodyFreq = chord[(this.chordIndex + 1) % chord.length] * 2;
      this.playWarmPadNote(melodyFreq, 1.35, 1.5, 0.009);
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
    if (!this.prefs.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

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
      g.gain.linearRampToValueAtTime(vol, now + delay + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur + 0.02);
    };

    switch (id) {
      case 'join':
        tone(523.25, 523.25, 0.14, 0.07, 'triangle', 0);
        tone(659.25, 659.25, 0.18, 0.07, 'triangle', 0.09);
        break;
      case 'chat':
        tone(580, 720, 0.09, 0.05, 'sine', 0);
        break;
      case 'reaction':
        tone(440, 880, 0.13, 0.06, 'triangle', 0);
        tone(660, 990, 0.14, 0.04, 'sine', 0.06);
        break;
      case 'card_play':
        // Tiếng đánh bài "tách" giòn lên mặt bàn gỗ
        tone(220, 90, 0.07, 0.12, 'triangle', 0);
        tone(900, 420, 0.045, 0.05, 'square', 0.01);
        break;
      case 'card_deal':
        tone(340, 180, 0.06, 0.06, 'triangle', 0);
        tone(390, 200, 0.06, 0.05, 'triangle', 0.07);
        tone(440, 220, 0.06, 0.05, 'triangle', 0.14);
        break;
      case 'card_flip':
        tone(320, 520, 0.1, 0.06, 'triangle', 0);
        break;
      case 'vote_reveal':
        tone(392, 392, 0.12, 0.07, 'triangle', 0);
        tone(523.25, 523.25, 0.12, 0.07, 'triangle', 0.09);
        tone(659.25, 659.25, 0.24, 0.08, 'triangle', 0.18);
        break;
      case 'lantern_chime':
        // Tiếng chuông gió ấm áp cho Hộp thư giấu tên & Chuyện chưa từng kể
        tone(523.25, 523.25, 0.55, 0.045, 'sine', 0);
        tone(783.99, 783.99, 0.65, 0.035, 'sine', 0.12);
        break;
      case 'secret_ping':
        // Tiếng báo mật lệnh / từ bí mật
        tone(620, 480, 0.12, 0.055, 'sine', 0);
        tone(480, 620, 0.16, 0.05, 'sine', 0.11);
        break;
      case 'win':
        tone(523.25, 523.25, 0.16, 0.08, 'triangle', 0);
        tone(659.25, 659.25, 0.16, 0.08, 'triangle', 0.1);
        tone(783.99, 783.99, 0.18, 0.08, 'triangle', 0.2);
        tone(1046.5, 1046.5, 0.38, 0.09, 'triangle', 0.3);
        break;
      case 'tick':
        tone(820, 620, 0.05, 0.04, 'sine', 0);
        break;
    }
  }
}

export const audioEngine = new HoiAudioEngine();
