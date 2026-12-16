import type { AvatarId } from '../components/illustrations/Avatars';

const PROFILE_KEY = 'hoi_player_profile_v1';

export interface PlayerProfile {
  name: string;
  avatar: AvatarId;
}

export function loadProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    if (typeof parsed.name === 'string' && parsed.name.trim() && typeof parsed.avatar === 'string') {
      return { name: parsed.name.trim().slice(0, 20), avatar: parsed.avatar as AvatarId };
    }
    return null;
  } catch {
    return null;
  }
}

export function saveProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(
      PROFILE_KEY,
      JSON.stringify({ name: profile.name.trim().slice(0, 20), avatar: profile.avatar })
    );
  } catch {
    // ignore
  }
}
