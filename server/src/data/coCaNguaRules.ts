/**
 * Quy chuẩn bàn cờ & preset giao kèo cho #30 CỜ CÁ NGỰA — NGỰA VỀ HỘI.
 *
 * Quy ước đánh số 56 ô đường chạy + 4 dãy chuồng 1..6 (NGƯỢC CHIỀU KIM ĐỒNG HỒ):
 * - Đường chạy vòng tròn 56 ô (chỉ số vật lý 0..55), đi ngược chiều kim đồng hồ chuẩn Cá Ngựa Việt Nam.
 * - 4 màu ngồi 4 góc theo đúng chiều di chuyển ngược kim đồng hồ:
 *   - red    (Đỏ · ★ — góc Trên-Trái)   : startIndex = 0  (cửa chuồng tại progress = 55 -> ô vật lý 55)
 *   - green  (Xanh · ▲ — góc Dưới-Trái) : startIndex = 14 (cửa chuồng tại progress = 55 -> ô vật lý 13)
 *   - yellow (Vàng · ● — góc Dưới-Phải) : startIndex = 28 (cửa chuồng tại progress = 55 -> ô vật lý 27)
 *   - blue   (Lam · ◆ — góc Trên-Phải)  : startIndex = 42 (cửa chuồng tại progress = 55 -> ô vật lý 41)
 * - 2 người chơi mặc định ngồi 2 góc đối diện: red (0) và yellow (28).
 */

export type HorseColor = 'red' | 'blue' | 'yellow' | 'green';

export interface ColorSeatMeta {
  color: HorseColor;
  label: string;
  symbol: string;
  hex: string;
  softHex: string;
  startIndex: number; // 0, 14, 28, 42
}

export const TRACK_LENGTH = 56;
export const HORSES_PER_PLAYER = 4;

export const HORSE_COLORS: Record<HorseColor, ColorSeatMeta> = {
  red: {
    color: 'red',
    label: 'Đỏ',
    symbol: '★',
    hex: '#B9462E',
    softHex: '#FBEAE6',
    startIndex: 0,
  },
  blue: {
    color: 'blue',
    label: 'Lam',
    symbol: '◆',
    hex: '#2F6C9E',
    softHex: '#E7F1FA',
    startIndex: 42,
  },
  yellow: {
    color: 'yellow',
    label: 'Vàng',
    symbol: '●',
    hex: '#C48A12',
    softHex: '#FFF6DE',
    startIndex: 28,
  },
  green: {
    color: 'green',
    label: 'Xanh',
    symbol: '▲',
    hex: '#285847',
    softHex: '#EAF2EC',
    startIndex: 14,
  },
};

export const CLOCKWISE_COLORS: HorseColor[] = ['red', 'green', 'yellow', 'blue'];

/** Thứ tự chọn màu mặc định theo số người (ngược chiều kim đồng hồ): 2 người ngồi đối diện (Đỏ - Vàng) */
export function defaultColorsForPlayerCount(count: number): HorseColor[] {
  if (count <= 2) return ['red', 'yellow'];
  if (count === 3) return ['red', 'green', 'yellow'];
  return ['red', 'green', 'yellow', 'blue'];
}

export type HorsePosition =
  | { zone: 'yard' }
  | { zone: 'track'; progress: number } // 0..55 (0 = ô xuất phát, 55 = cửa chuồng)
  | { zone: 'home'; rank: 1 | 2 | 3 | 4 | 5 | 6 }
  | { zone: 'finished'; rank: 3 | 4 | 5 | 6 };

export interface HorsePiece {
  id: string; // vd: 'red-1'
  ownerId: string;
  color: HorseColor;
  number: 1 | 2 | 3 | 4;
  pos: HorsePosition;
}

export interface CaNguaRulePreset {
  /** Số xúc xắc: bản đầu cố định 1 viên */
  diceCount: 1;
  /** Số được xuất quân từ bãi chờ: mặc định [1, 6] */
  deployRolls: number[];
  /** Số được tung thêm lượt: mặc định [6] */
  bonusRolls: number[];
  /** Bắt buộc đá nếu có nước đá: mặc định false */
  mandatoryKick: boolean;
  /** Chơi tiếp phân hạng hay dừng ngay khi có người nhất: mặc định true (phân hạng) */
  playForRanking: boolean;
}

export const DEFAULT_CA_NGUA_PRESET: CaNguaRulePreset = {
  diceCount: 1,
  deployRolls: [1, 6],
  bonusRolls: [6],
  mandatoryKick: false,
  playForRanking: true,
};

export function summarizeCaNguaPreset(preset: CaNguaRulePreset): string {
  const deployText = preset.deployRolls.join('/') + ' ra quân';
  const bonusText = preset.bonusRolls.join('/') + ' tung tiếp';
  const kickText = preset.mandatoryKick ? 'Bắt buộc đá' : 'Không nhảy qua quân';
  const endText = preset.playForRanking ? 'Phân hạng' : 'Về nhất là thắng';
  return `Một xúc xắc · ${deployText} · ${bonusText} · ${kickText} · Xếp chuồng 6–5–4–3 · ${endText}`;
}

/** Tính ô vật lý trên vòng 56 ô từ màu và tiến độ 0..55 */
export function getPhysicalTile(color: HorseColor, progress: number): number {
  return (HORSE_COLORS[color].startIndex + progress) % TRACK_LENGTH;
}

export interface LegalMove {
  id: string;
  horseId: string;
  kind: 'deploy' | 'advance' | 'enter_home' | 'climb_home';
  destination: HorsePosition;
  capturedHorseId: string | null;
  willFinish: boolean;
  label: string;
}
