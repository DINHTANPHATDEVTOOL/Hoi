/**
 * Cài đặt mức độ hiệu ứng chuyển động cho HỘI:
 * - 'full' (Đầy đủ): nền quán cà phê chuyển động nhẹ + animation lật bài/mở thư.
 * - 'light' (Nhẹ): tắt chuyển động nền, chỉ giữ animation hành động quan trọng.
 * - 'off' (Tắt): đứng yên hoàn toàn (tự động kích hoạt nếu thiết bị bật prefers-reduced-motion).
 */

export type MotionLevel = 'full' | 'light' | 'off';

const STORAGE_KEY = 'hoi_motion_level_v1';
const EVENT_NAME = 'hoi-motion-change';

export function getSystemPrefersReduced(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function loadMotionLevel(): MotionLevel {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === 'full' || raw === 'light' || raw === 'off') return raw;
  } catch {
    // ignore
  }
  return getSystemPrefersReduced() ? 'off' : 'full';
}

export function applyMotionToDom(level: MotionLevel): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.motion = level;
}

export function saveMotionLevel(level: MotionLevel): void {
  try {
    localStorage.setItem(STORAGE_KEY, level);
  } catch {
    // ignore
  }
  applyMotionToDom(level);
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: level }));
}

export function subscribeMotionLevel(cb: (level: MotionLevel) => void): () => void {
  const handler = (ev: Event) => {
    const custom = ev as CustomEvent<MotionLevel>;
    cb(custom.detail ?? loadMotionLevel());
  };
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

/**
 * Khởi tạo 1 lần khi app mount: áp data-motion và tự dừng animation khi người dùng chuyển tab.
 */
export function initMotionSystem(): void {
  applyMotionToDom(loadMotionLevel());
  if (typeof document === 'undefined') return;
  const syncVisibility = () => {
    document.documentElement.dataset.tabHidden = document.hidden ? 'true' : 'false';
  };
  syncVisibility();
  document.addEventListener('visibilitychange', syncVisibility);
}
