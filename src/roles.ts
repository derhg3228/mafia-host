import type { ActionCardKey, RoleId, RoleMeta } from './types.ts';

export const ROLES: RoleMeta[] = [
  {
    id: 'host',
    title: 'Ведущий',
    shortHint: 'Ведёт игру, не участвует в ночных ходах и голосовании',
    team: 'host',
    hasNightCard: false,
  },
  {
    id: 'mafia',
    title: 'Мафия',
    shortHint: 'Участвует в ночном выстреле мафии',
    team: 'mafia',
    hasNightCard: true,
  },
  {
    id: 'don',
    title: 'Дон мафии',
    shortHint: 'Стреляет с мафией и ищет комиссара ночью',
    team: 'mafia',
    hasNightCard: true,
  },
  {
    id: 'commissioner',
    title: 'Комиссар',
    shortHint: 'Проверяет игроков ночью на принадлежность к мафии',
    team: 'city',
    hasNightCard: true,
  },
  {
    id: 'prostitute',
    title: 'Шлюха',
    shortHint: 'Выбирает игрока ночью (блокировка / алиби по правилам стола)',
    team: 'city',
    hasNightCard: true,
  },
  {
    id: 'doctor',
    title: 'Доктор',
    shortHint: 'Лечит одного игрока за ночь',
    team: 'city',
    hasNightCard: true,
  },
  {
    id: 'maniac',
    title: 'Маньяк',
    shortHint: 'Играет за себя и выбирает жертву каждую ночь',
    team: 'solo',
    hasNightCard: true,
  },
  {
    id: 'immortal',
    title: 'Бессмертный',
    shortHint: 'Не умирает от ночных атак (без ночной карточки)',
    team: 'city',
    hasNightCard: false,
  },
  {
    id: 'civilian',
    title: 'Мирный',
    shortHint: 'Ищет мафию на дневном обсуждении и голосовании',
    team: 'city',
    hasNightCard: false,
  },
];

export const ROLE_MAP: Record<RoleId, RoleMeta> = ROLES.reduce(
  (acc, role) => {
    acc[role.id] = role;
    return acc;
  },
  {} as Record<RoleId, RoleMeta>,
);

export const ACTION_CARD_ORDER: ActionCardKey[] = [
  'mafia_shot',
  'don_check',
  'prostitute',
  'commissioner',
  'doctor',
  'maniac',
];
