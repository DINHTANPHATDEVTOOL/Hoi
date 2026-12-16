import { io, type Socket } from 'socket.io-client';

const SESSION_KEY = 'hoi_active_session_v1';

export interface SavedSession {
  roomCode: string;
  sessionToken: string;
  playerId: string;
}

function resolveServerUrl(): string {
  const envUrl = import.meta.env.VITE_SOCKET_URL as string | undefined;
  if (envUrl && envUrl.trim()) return envUrl.trim();
  // Trong môi trường dev Vite (cổng 5173), trỏ sang server cổng 3101;
  // Khi deploy production (chung một server), kết nối trực tiếp cùng origin.
  if (window.location.port === '5173') {
    const protocol = window.location.protocol === 'https:' ? 'https:' : 'http:';
    return `${protocol}//${window.location.hostname}:3101`;
  }
  return window.location.origin;
}

let socketInstance: Socket | null = null;

export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(resolveServerUrl(), {
      transports: ['websocket', 'polling'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 800,
    });
  }
  return socketInstance;
}

export function saveSession(session: SavedSession): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Bỏ qua nếu trình duyệt chặn storage
  }
}

export function loadSession(): SavedSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedSession>;
    if (parsed.roomCode && parsed.sessionToken && parsed.playerId) {
      return {
        roomCode: parsed.roomCode,
        sessionToken: parsed.sessionToken,
        playerId: parsed.playerId,
      };
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSession(): void {
  try {
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}

export function createActionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `act_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function extractRoomCodeFromUrl(): string | null {
  const pathMatch = window.location.pathname.match(/^\/r\/([A-Za-z0-9]{6})\/?$/);
  if (pathMatch) return pathMatch[1].toUpperCase();
  const queryCode = new URLSearchParams(window.location.search).get('room');
  if (queryCode && /^[A-Za-z0-9]{6}$/.test(queryCode.trim())) {
    return queryCode.trim().toUpperCase();
  }
  return null;
}
