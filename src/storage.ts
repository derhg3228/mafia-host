import type { ActiveGame, PlayerPreset } from './types.ts';

const PRESETS_KEY = 'mafia_host_presets_v1';
const ACTIVE_GAME_KEY = 'mafia_host_active_game_v1';

function getStorage(): Storage | null {
  try {
    if (typeof globalThis !== 'undefined' && 'localStorage' in globalThis && globalThis.localStorage) {
      return globalThis.localStorage;
    }
    return null;
  } catch {
    return null;
  }
}

export function loadPresets(): PlayerPreset[] {
  const storage = getStorage();
  if (!storage) return [];

  try {
    const raw = storage.getItem(PRESETS_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlayerPreset =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as PlayerPreset).id === 'string' &&
        typeof (item as PlayerPreset).title === 'string' &&
        Array.isArray((item as PlayerPreset).players),
    );
  } catch {
    return [];
  }
}

export function savePresets(presets: PlayerPreset[]): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    storage.setItem(PRESETS_KEY, JSON.stringify(presets));
  } catch {
    // Ignore quota or storage access errors
  }
}

export function loadActiveGame(): ActiveGame | null {
  const storage = getStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(ACTIVE_GAME_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      typeof (parsed as ActiveGame).id === 'string' &&
      Array.isArray((parsed as ActiveGame).players) &&
      Array.isArray((parsed as ActiveGame).history)
    ) {
      return parsed as ActiveGame;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveActiveGame(game: ActiveGame | null): void {
  const storage = getStorage();
  if (!storage) return;

  try {
    if (game === null) {
      storage.removeItem(ACTIVE_GAME_KEY);
    } else {
      storage.setItem(ACTIVE_GAME_KEY, JSON.stringify(game));
    }
  } catch {
    // Ignore quota or storage access errors
  }
}
