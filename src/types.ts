export type RoleId =
  | 'host'
  | 'civilian'
  | 'mafia'
  | 'don'
  | 'commissioner'
  | 'prostitute'
  | 'doctor'
  | 'maniac'
  | 'immortal';

export interface RoleMeta {
  id: RoleId;
  title: string;
  shortHint: string;
  team: 'city' | 'mafia' | 'solo' | 'host';
  hasNightCard: boolean;
}

export interface PresetPlayer {
  id: string;
  name: string;
}

export interface PlayerPreset {
  id: string;
  title: string;
  players: PresetPlayer[];
  updatedAt: number;
}

export interface GamePlayer {
  id: string;
  name: string;
  role: RoleId;
  alive: boolean;
  eliminatedReason?: 'night' | 'jail' | 'manual';
  eliminatedRound?: number;
}

export type GamePhase =
  | 'setup'
  | 'night_intro'
  | 'day_intro'
  | 'night_action'
  | 'day_vote'
  | 'finished';

export type ActionCardKey =
  | 'mafia_shot'
  | 'don_check'
  | 'prostitute'
  | 'commissioner'
  | 'doctor'
  | 'maniac';

export type NightChoices = Partial<Record<ActionCardKey, string | null>>;

export interface NightCardDescriptor {
  key: ActionCardKey;
  title: string;
  subtitle: string;
  actors: GamePlayer[];
  isAlive: boolean;
}

export interface HistoryEntry {
  id: string;
  round: number;
  phase: 'night' | 'day' | 'system';
  title: string;
  lines: string[];
  timestamp: number;
}

export interface ActiveGame {
  id: string;
  presetTitle: string;
  round: number;
  phase: Exclude<GamePhase, 'setup'>;
  players: GamePlayer[];
  currentNightChoices: NightChoices;
  currentNightDeaths: string[];
  lastDoctorTargetId?: string | null;
  winnerNote?: string;
  history: HistoryEntry[];
}
