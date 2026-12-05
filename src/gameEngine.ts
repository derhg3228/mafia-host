import { ACTION_CARD_ORDER, ROLE_MAP, ROLES } from './roles.ts';
import type {
  ActionCardKey,
  ActiveGame,
  GamePlayer,
  HistoryEntry,
  NightCardDescriptor,
  PlayerPreset,
  PresetPlayer,
  RoleId,
} from './types.ts';

let idCounter = 0;

function generateId(prefix: string): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return `${prefix}_${globalThis.crypto.randomUUID()}`;
  }
  idCounter += 1;
  return `${prefix}_${Date.now()}_${idCounter}`;
}

function normalizeNames(names: string[]): string[] {
  return names.map((name) => name.trim()).filter((name) => name.length > 0);
}

export function createPreset(title: string, names: string[]): PlayerPreset {
  const cleanTitle = title.trim() || 'Новый состав';
  const players: PresetPlayer[] = normalizeNames(names).map((name) => ({
    id: generateId('pl'),
    name,
  }));

  return {
    id: generateId('preset'),
    title: cleanTitle,
    players,
    updatedAt: Date.now(),
  };
}

export function updatePreset(preset: PlayerPreset, title: string, names: string[]): PlayerPreset {
  const cleanTitle = title.trim() || preset.title || 'Новый состав';
  const cleanNames = normalizeNames(names);

  const players: PresetPlayer[] = cleanNames.map((name, index) => {
    const existing = preset.players[index];
    return {
      id: existing ? existing.id : generateId('pl'),
      name,
    };
  });

  return {
    ...preset,
    title: cleanTitle,
    players,
    updatedAt: Date.now(),
  };
}

export function clonePreset(preset: PlayerPreset): PlayerPreset {
  return {
    id: generateId('preset'),
    title: `${preset.title} (копия)`,
    players: preset.players.map((player) => ({
      id: generateId('pl'),
      name: player.name,
    })),
    updatedAt: Date.now(),
  };
}

export function startNewGame(presetTitle: string, players: PresetPlayer[]): ActiveGame {
  return {
    id: generateId('game'),
    presetTitle: presetTitle.trim() || 'Партия',
    round: 1,
    phase: 'night_intro',
    players: players.map((player) => ({
      id: player.id,
      name: player.name,
      role: 'civilian',
      alive: true,
    })),
    currentNightChoices: {},
    lastDoctorTargetId: null,
    history: [],
  };
}

export function setPlayerRole(game: ActiveGame, playerId: string, role: RoleId): ActiveGame {
  return {
    ...game,
    players: game.players.map((player) => {
      if (player.id === playerId) {
        return { ...player, role };
      }
      if (role === 'host' && player.role === 'host') {
        return { ...player, role: 'civilian' };
      }
      return player;
    }),
  };
}

export function pickRandomHost(game: ActiveGame): ActiveGame {
  if (game.players.length === 0) return game;

  const currentHost = game.players.find((player) => player.role === 'host');
  const candidates =
    game.players.length > 1 && currentHost
      ? game.players.filter((player) => player.id !== currentHost.id)
      : game.players;
  const chosen = candidates[Math.floor(Math.random() * candidates.length)];

  return {
    ...game,
    players: game.players.map((player) => {
      if (player.id === chosen.id) {
        return { ...player, role: 'host', alive: true };
      }
      if (player.role === 'host') {
        return { ...player, role: 'civilian', alive: true };
      }
      return player;
    }),
  };
}

export function completeNightOne(game: ActiveGame): ActiveGame {
  const lines: string[] = [];

  for (const roleMeta of ROLES) {
    if (roleMeta.id === 'civilian') continue;
    const holders = game.players.filter((p) => p.role === roleMeta.id);
    if (holders.length > 0) {
      lines.push(`${roleMeta.title}: ${holders.map((p) => p.name).join(', ')}`);
    }
  }

  const civiliansCount = game.players.filter((p) => p.role === 'civilian').length;
  lines.push(`Мирных жителей: ${civiliansCount}`);

  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: 1,
    phase: 'night',
    title: 'Ночь 1 — Знакомство и роли',
    lines,
    timestamp: Date.now(),
  };

  return {
    ...game,
    round: 1,
    phase: 'day_intro',
    history: [...game.history, entry],
  };
}

export function completeDayOne(game: ActiveGame): ActiveGame {
  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: 1,
    phase: 'day',
    title: 'День 1 — Знакомство',
    lines: ['Игроки познакомились. Голосование не проводилось.'],
    timestamp: Date.now(),
  };

  return {
    ...game,
    round: 2,
    phase: 'night_action',
    currentNightChoices: {},
    history: [...game.history, entry],
  };
}

const CARD_META: Record<ActionCardKey, { title: string; subtitle: string }> = {
  mafia_shot: {
    title: 'Выстрел мафии',
    subtitle: 'Мафия и дон выбирают цель',
  },
  don_check: {
    title: 'Проверка дона',
    subtitle: 'Дон ищет комиссара',
  },
  prostitute: {
    title: 'Ход шлюхи',
    subtitle: 'Выбор игрока на ночь',
  },
  commissioner: {
    title: 'Проверка комиссара',
    subtitle: 'Комиссар проверяет игрока',
  },
  doctor: {
    title: 'Лечение доктора',
    subtitle: 'Доктор защищает выбранного игрока',
  },
  maniac: {
    title: 'Ход маньяка',
    subtitle: 'Маньяк выбирает цель',
  },
};

function getActorsForCard(players: GamePlayer[], key: ActionCardKey): GamePlayer[] {
  const alivePlayers = players.filter((p) => p.alive);
  switch (key) {
    case 'mafia_shot':
      return alivePlayers.filter((p) => p.role === 'mafia' || p.role === 'don');
    case 'don_check':
      return alivePlayers.filter((p) => p.role === 'don');
    case 'prostitute':
      return alivePlayers.filter((p) => p.role === 'prostitute');
    case 'commissioner':
      return alivePlayers.filter((p) => p.role === 'commissioner');
    case 'doctor':
      return alivePlayers.filter((p) => p.role === 'doctor');
    case 'maniac':
      return alivePlayers.filter((p) => p.role === 'maniac');
  }
}

export function getAvailableNightCards(game: ActiveGame): NightCardDescriptor[] {
  const descriptors: NightCardDescriptor[] = [];

  for (const key of ACTION_CARD_ORDER) {
    const actors = getActorsForCard(game.players, key);
    if (actors.length === 0) continue;

    const meta = CARD_META[key];
    descriptors.push({
      key,
      title: meta.title,
      subtitle: meta.subtitle,
      actors,
    });
  }

  return descriptors;
}

export function setNightChoice(
  game: ActiveGame,
  cardKey: ActionCardKey,
  targetPlayerId: string | null,
): ActiveGame {
  return {
    ...game,
    currentNightChoices: {
      ...game.currentNightChoices,
      [cardKey]: targetPlayerId,
    },
  };
}

export function getPredictedNightDeaths(game: ActiveGame): GamePlayer[] {
  const activeCards = getAvailableNightCards(game);
  const attackedIds = new Set<string>();

  if (activeCards.some((c) => c.key === 'mafia_shot')) {
    const mafiaTarget = game.currentNightChoices.mafia_shot;
    if (typeof mafiaTarget === 'string') {
      attackedIds.add(mafiaTarget);
    }
  }

  if (activeCards.some((c) => c.key === 'maniac')) {
    const maniacTarget = game.currentNightChoices.maniac;
    if (typeof maniacTarget === 'string') {
      attackedIds.add(maniacTarget);
    }
  }

  const healedId = activeCards.some((c) => c.key === 'doctor')
    ? (game.currentNightChoices.doctor ?? null)
    : null;

  return game.players.filter(
    (p) =>
      p.alive &&
      p.role !== 'host' &&
      attackedIds.has(p.id) &&
      p.id !== healedId &&
      p.role !== 'immortal',
  );
}

export function resolveNightToDay(game: ActiveGame): ActiveGame {
  const cards = getAvailableNightCards(game);
  const playerById = new Map(game.players.map((p) => [p.id, p]));
  const predictedDeaths = getPredictedNightDeaths(game);
  const deathSet = new Set(predictedDeaths.map((p) => p.id));

  const killedPlayers: GamePlayer[] = [];
  const nextPlayers = game.players.map((player) => {
    if (deathSet.has(player.id)) {
      const updated: GamePlayer = {
        ...player,
        alive: false,
        eliminatedReason: 'night',
        eliminatedRound: game.round,
      };
      killedPlayers.push(updated);
      return updated;
    }
    return player;
  });

  const lines: string[] = [];
  for (const card of cards) {
    const targetId = game.currentNightChoices[card.key] ?? null;
    const targetPlayer = targetId ? playerById.get(targetId) : undefined;
    lines.push(`${card.title}: ${targetPlayer ? targetPlayer.name : 'без выбора'}`);
  }

  if (killedPlayers.length > 0) {
    lines.push(`Выбыли ночью: ${killedPlayers.map((p) => p.name).join(', ')}`);
  } else {
    lines.push('Ночь прошла без жертв');
  }

  const hasDoctorCard = cards.some((c) => c.key === 'doctor');
  const nextLastDoctorTargetId = hasDoctorCard
    ? (game.currentNightChoices.doctor ?? null)
    : game.lastDoctorTargetId;

  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: game.round,
    phase: 'night',
    title: `Ночь ${game.round}`,
    lines,
    timestamp: Date.now(),
  };

  return {
    ...game,
    players: nextPlayers,
    phase: 'day_vote',
    currentNightChoices: {},
    lastDoctorTargetId: nextLastDoctorTargetId,
    history: [...game.history, entry],
  };
}

export function resolveDayVote(game: ActiveGame, jailedPlayerId: string | null): ActiveGame {
  let jailedPlayer: GamePlayer | null = null;

  const nextPlayers = game.players.map((player) => {
    if (jailedPlayerId && player.id === jailedPlayerId && player.alive && player.role !== 'host') {
      jailedPlayer = {
        ...player,
        alive: false,
        eliminatedReason: 'jail',
        eliminatedRound: game.round,
      };
      return jailedPlayer;
    }
    return player;
  });

  const lines = jailedPlayer
    ? [`Посажен(а) на голосовании: ${(jailedPlayer as GamePlayer).name}`]
    : ['Голосование пропущено — никто не посажен'];

  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: game.round,
    phase: 'day',
    title: `День ${game.round}`,
    lines,
    timestamp: Date.now(),
  };

  return {
    ...game,
    players: nextPlayers,
    round: game.round + 1,
    phase: 'night_action',
    currentNightChoices: {},
    history: [...game.history, entry],
  };
}

export function togglePlayerAliveManual(game: ActiveGame, playerId: string): ActiveGame {
  const target = game.players.find((p) => p.id === playerId);
  if (!target || target.role === 'host') return game;

  const willBeAlive = !target.alive;

  const nextPlayers = game.players.map((player) => {
    if (player.id !== playerId) return player;
    if (willBeAlive) {
      const { eliminatedReason: _r, eliminatedRound: _rd, ...rest } = player;
      return {
        ...rest,
        alive: true,
      };
    }
    return {
      ...player,
      alive: false,
      eliminatedReason: 'manual' as const,
      eliminatedRound: game.round,
    };
  });

  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: game.round,
    phase: 'system',
    title: 'Ручная правка статуса',
    lines: [
      willBeAlive
        ? `${target.name} возвращён(а) в игру вручную`
        : `${target.name} отмечен(а) выбывшим(ей) вручную`,
    ],
    timestamp: Date.now(),
  };

  return {
    ...game,
    players: nextPlayers,
    history: [...game.history, entry],
  };
}

export function finishGame(game: ActiveGame, winnerNote: string): ActiveGame {
  const note = winnerNote.trim() || 'Партия завершена';

  const entry: HistoryEntry = {
    id: generateId('hist'),
    round: game.round,
    phase: 'system',
    title: 'Игра завершена',
    lines: [note],
    timestamp: Date.now(),
  };

  return {
    ...game,
    phase: 'finished',
    winnerNote: note,
    history: [...game.history, entry],
  };
}

export function getBalanceHint(game: ActiveGame): string | null {
  if (game.phase === 'night_intro' || game.phase === 'finished') {
    return null;
  }

  const alivePlayers = game.players.filter((p) => p.role !== 'host' && p.alive);
  if (alivePlayers.length === 0) {
    return 'Не осталось живых игроков — можно завершить игру.';
  }

  const aliveMafia = alivePlayers.filter((p) => ROLE_MAP[p.role].team === 'mafia').length;
  const aliveManiac = alivePlayers.filter((p) => p.role === 'maniac').length;
  const aliveNonMafia = alivePlayers.length - aliveMafia;

  if (aliveMafia === 0 && aliveManiac === 0) {
    return 'Мафия и маньяк выбыли — похоже, победил город.';
  }

  if (aliveMafia > 0 && aliveManiac === 0 && aliveMafia >= aliveNonMafia) {
    return 'Живой мафии не меньше, чем остальных игроков — похоже, победила мафия.';
  }

  if (aliveManiac > 0 && aliveMafia === 0 && alivePlayers.length <= 2) {
    return 'Остался маньяк и не более одного соперника — похоже, победил маньяк.';
  }

  return null;
}
