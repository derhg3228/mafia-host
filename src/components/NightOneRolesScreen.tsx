import type React from 'react';
import { useMemo } from 'react';
import { ROLE_MAP, ROLES } from '../roles';
import type { ActiveGame, RoleId } from '../types';

export interface NightOneRolesScreenProps {
  game: ActiveGame;
  onSetRole: (playerId: string, role: RoleId) => void;
  onPickRandomHost: () => void;
  onConfirmNightOne: () => void;
  onAbortToSetup: () => void;
}

interface RoleCounts {
  host: number;
  mafiaTotal: number;
  don: number;
  commissioner: number;
  prostitute: number;
  doctor: number;
  maniac: number;
  immortal: number;
  civilian: number;
}

export function NightOneRolesScreen({
  game,
  onSetRole,
  onPickRandomHost,
  onConfirmNightOne,
  onAbortToSetup,
}: NightOneRolesScreenProps): React.JSX.Element {
  const hostPlayer = useMemo(
    () => game.players.find((player) => player.role === 'host') ?? null,
    [game.players],
  );

  const counts = useMemo<RoleCounts>(() => {
    const result: RoleCounts = {
      host: 0,
      mafiaTotal: 0,
      don: 0,
      commissioner: 0,
      prostitute: 0,
      doctor: 0,
      maniac: 0,
      immortal: 0,
      civilian: 0,
    };

    for (const player of game.players) {
      switch (player.role) {
        case 'host':
          result.host += 1;
          break;
        case 'mafia':
          result.mafiaTotal += 1;
          break;
        case 'don':
          result.mafiaTotal += 1;
          result.don += 1;
          break;
        case 'commissioner':
          result.commissioner += 1;
          break;
        case 'prostitute':
          result.prostitute += 1;
          break;
        case 'doctor':
          result.doctor += 1;
          break;
        case 'maniac':
          result.maniac += 1;
          break;
        case 'immortal':
          result.immortal += 1;
          break;
        case 'civilian':
          result.civilian += 1;
          break;
      }
    }

    return result;
  }, [game.players]);

  const summaryItems: Array<{
    key: string;
    label: string;
    count: number;
    team: 'host' | 'mafia' | 'city' | 'solo';
  }> = [
    {
      key: 'host',
      label: `Ведущий: ${counts.host}`,
      count: counts.host,
      team: 'host',
    },
    {
      key: 'mafia',
      label:
        counts.don > 0
          ? `Мафия + Дон: ${counts.mafiaTotal} (Дон: ${counts.don})`
          : `Мафия + Дон: ${counts.mafiaTotal}`,
      count: counts.mafiaTotal,
      team: 'mafia',
    },
    {
      key: 'commissioner',
      label: `Комиссар: ${counts.commissioner}`,
      count: counts.commissioner,
      team: 'city',
    },
    {
      key: 'prostitute',
      label: `Шлюха: ${counts.prostitute}`,
      count: counts.prostitute,
      team: 'city',
    },
    {
      key: 'doctor',
      label: `Доктор: ${counts.doctor}`,
      count: counts.doctor,
      team: 'city',
    },
    {
      key: 'maniac',
      label: `Маньяк: ${counts.maniac}`,
      count: counts.maniac,
      team: 'solo',
    },
    {
      key: 'immortal',
      label: `Бессмертный: ${counts.immortal}`,
      count: counts.immortal,
      team: 'city',
    },
    {
      key: 'civilian',
      label: `Мирные: ${counts.civilian}`,
      count: counts.civilian,
      team: 'city',
    },
  ];

  return (
    <div className="screen">
      <section className="panel">
        <div className="panel-header">
          <div>
            <h2>Ночь 1 — Знакомство и раздача ролей</h2>
            <p className="muted">
              На первой ночи и первом дне никто не выбывает. Отметьте роли
              игроков (по умолчанию все Мирные).
            </p>
          </div>
          <span className="badge">
            {game.presetTitle} · {game.players.length} игр.
          </span>
        </div>

        <div className={`banner host-picker-banner${hostPlayer ? ' has-host' : ''}`}>
          <div className="host-picker-info">
            {hostPlayer ? (
              <>
                <span className="badge role-badge team-host">Ведущий</span>
                <strong>Ведущий партии: {hostPlayer.name}</strong>
              </>
            ) : (
              <span className="muted">
                Ведущий не выбран (выберите ниже или случайно)
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onPickRandomHost}
          >
            {hostPlayer ? '🎲 Перевыбрать ведущего' : '🎲 Выбрать ведущего случайно'}
          </button>
        </div>

        <div className="summary-chips" aria-label="Сводка ролей">
          {summaryItems.map((item) => (
            <span
              key={item.key}
              className={`badge role-pill team-${item.team}${
                item.count > 0 ? ' active' : ''
              }`}
            >
              {item.label}
            </span>
          ))}
        </div>
      </section>

      <section className="panel" aria-label="Назначение ролей игрокам">
        <div className="players-list">
          {game.players.map((player, index) => {
            const assignedMeta = ROLE_MAP[player.role];
            const isSpecialRole = player.role !== 'civilian';

            return (
              <div key={player.id} className="player-row">
                <div className="panel-header">
                  <div>
                    <span className="badge">{index + 1}</span>{' '}
                    <strong>{player.name}</strong>
                  </div>
                  <span
                    className={`badge role-pill team-${assignedMeta.team}${
                      isSpecialRole ? ' active' : ''
                    }`}
                  >
                    {assignedMeta.title}
                  </span>
                </div>

                <div
                  className="role-pills"
                  role="group"
                  aria-label={`Роль игрока ${player.name}`}
                >
                  {ROLES.map((role) => {
                    const isSelected = player.role === role.id;
                    return (
                      <button
                        key={role.id}
                        type="button"
                        className={`role-pill team-${role.team}${
                          isSelected ? ' active' : ''
                        }`}
                        aria-pressed={isSelected}
                        title={role.shortHint}
                        onClick={() => onSetRole(player.id, role.id)}
                      >
                        {role.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {counts.mafiaTotal === 0 && (
        <div className="banner" role="alert">
          <span>
            Внимание: пока не назначена ни одна роль Мафии или Дона мафии. Вы
            можете продолжить и так, если это задумано.
          </span>
        </div>
      )}

      <div className="actions-row">
        <button
          type="button"
          className="btn btn-ghost"
          onClick={onAbortToSetup}
        >
          ← К наборам
        </button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={onConfirmNightOne}
        >
          Завершить Ночь 1 → День 1
        </button>
      </div>
    </div>
  );
}
