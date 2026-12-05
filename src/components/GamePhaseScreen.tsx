import { useEffect, useMemo, useState } from 'react';
import { getAvailableNightCards, getBalanceHint } from '../gameEngine';
import { ROLE_MAP } from '../roles';
import type { ActionCardKey, ActiveGame, GamePlayer, NightCardDescriptor } from '../types';

export interface GamePhaseScreenProps {
  game: ActiveGame;
  onCompleteDayOne: () => void;
  onSetNightChoice: (cardKey: ActionCardKey, targetPlayerId: string | null) => void;
  onToggleNightDeath: (playerId: string) => void;
  onResolveNightToDay: () => void;
  onResolveDayVote: (jailedPlayerId: string | null) => void;
  onToggleAliveManual: (playerId: string) => void;
  onFinishGame: (winnerNote: string) => void;
  onStartNewFromSetup: () => void;
}

const FINISH_OPTIONS = [
  'Победа мирных',
  'Победа мафии',
  'Победа маньяка',
  'Завершить без итога',
];

const ELIMINATED_REASON_LABEL: Record<
  NonNullable<GamePlayer['eliminatedReason']>,
  string
> = {
  night: 'Убит ночью',
  jail: 'В тюрьме',
  manual: 'Снят ведущим',
};

function getPhaseLabel(game: ActiveGame): string {
  switch (game.phase) {
    case 'day_intro':
      return 'День 1 — Знакомство';
    case 'night_action':
      return `Ночь ${game.round}`;
    case 'day_vote':
      return `День ${game.round}`;
    case 'finished':
      return 'Игра завершена';
    default:
      return `Раунд ${game.round}`;
  }
}

function getPhaseBadgeClass(phase: ActiveGame['phase']): string {
  switch (phase) {
    case 'night_action':
      return 'badge-phase-night';
    case 'day_intro':
    case 'day_vote':
      return 'badge-phase-day';
    case 'finished':
      return 'badge-phase-finished';
    default:
      return 'badge-phase-system';
  }
}

export function GamePhaseScreen({
  game,
  onCompleteDayOne,
  onSetNightChoice,
  onToggleNightDeath,
  onResolveNightToDay,
  onResolveDayVote,
  onToggleAliveManual,
  onFinishGame,
  onStartNewFromSetup,
}: GamePhaseScreenProps) {
  const [hideRoles, setHideRoles] = useState(false);
  const [showFinishPicker, setShowFinishPicker] = useState(false);
  const [rosterOpen, setRosterOpen] = useState(false);
  const [selectedJailId, setSelectedJailId] = useState<string | null>(null);

  useEffect(() => {
    setSelectedJailId(null);
    setShowFinishPicker(false);
  }, [game.round, game.phase]);

  const playersById = useMemo(() => {
    const map = new Map<string, GamePlayer>();
    for (const p of game.players) {
      map.set(p.id, p);
    }
    return map;
  }, [game.players]);

  const hostPlayer = useMemo(
    () => game.players.find((p) => p.role === 'host') ?? null,
    [game.players]
  );

  const inGamePlayers = useMemo(
    () => game.players.filter((p) => p.role !== 'host'),
    [game.players]
  );

  const alivePlayers = useMemo(
    () => inGamePlayers.filter((p) => p.alive),
    [inGamePlayers]
  );

  const balanceHint = useMemo(() => getBalanceHint(game), [game]);

  const nightCards: NightCardDescriptor[] = useMemo(
    () => (game.phase === 'night_action' ? getAvailableNightCards(game) : []),
    [game]
  );

  const latestNightEntry = useMemo(() => {
    for (let i = game.history.length - 1; i >= 0; i -= 1) {
      if (game.history[i].phase === 'night') {
        return game.history[i];
      }
    }
    return null;
  }, [game.history]);

  const lastDoctorTargetName = game.lastDoctorTargetId
    ? playersById.get(game.lastDoctorTargetId)?.name ?? null
    : null;

  const renderRoleBadge = (player: GamePlayer, forceReveal = false) => {
    if (hideRoles && !forceReveal && player.role !== 'host') {
      return <span className="badge badge-masked">Роль скрыта</span>;
    }
    const meta = ROLE_MAP[player.role];
    return (
      <span className={`badge role-badge team-${meta.team}`}>
        {meta.title}
      </span>
    );
  };

  const renderVerificationBadge = (
    cardKey: ActionCardKey,
    target: GamePlayer | undefined
  ) => {
    if (!target) return null;

    if (cardKey === 'commissioner') {
      const isMafia = target.role === 'mafia' || target.role === 'don';
      const exactRole = hideRoles ? '' : ` (${ROLE_MAP[target.role].title})`;
      return (
        <div
          className={`verify-badge ${isMafia ? 'verify-mafia' : 'verify-clean'}`}
        >
          Проверка комиссара:{' '}
          <strong>
            {isMafia ? 'Мафия' : 'Не мафия'}
            {exactRole}
          </strong>
        </div>
      );
    }

    if (cardKey === 'don_check') {
      const isCommissioner = target.role === 'commissioner';
      return (
        <div
          className={`verify-badge ${isCommissioner ? 'verify-hit' : 'verify-miss'}`}
        >
          Проверка Дона:{' '}
          <strong>{isCommissioner ? 'Комиссар!' : 'Не комиссар'}</strong>
        </div>
      );
    }

    return null;
  };

  const selectedDeathsCount = game.currentNightDeaths.length;
  const aliveNightCards = nightCards.filter((c) => c.isAlive);

  return (
    <div className="game-main">
      {/* Top status bar */}
      <section className="panel status-bar" aria-label="Статус партии">
        <div className="status-bar-left">
          <span className={`badge phase-pill ${getPhaseBadgeClass(game.phase)}`}>
            {getPhaseLabel(game)}
          </span>
          {hostPlayer && (
            <span className="badge role-badge team-host">
              Ведущий: {hostPlayer.name}
            </span>
          )}
          <span className="badge badge-alive">
            Живых: {alivePlayers.length} / {inGamePlayers.length}
          </span>
        </div>

        <div className="status-bar-actions">
          {game.phase !== 'finished' && (
            <>
              <button
                type="button"
                className={`btn btn-sm ${hideRoles ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setHideRoles((prev) => !prev)}
                aria-pressed={hideRoles}
              >
                {hideRoles ? 'Показать роли' : 'Скрыть роли'}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowFinishPicker((prev) => !prev)}
                aria-expanded={showFinishPicker}
              >
                Завершить игру
              </button>
            </>
          )}
        </div>

        {showFinishPicker && game.phase !== 'finished' && (
          <div className="finish-picker" role="region" aria-label="Завершение игры">
            <span className="finish-picker-label">Выберите итог партии:</span>
            <div className="actions-row">
              {FINISH_OPTIONS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="btn btn-sm btn-secondary"
                  onClick={() => {
                    setShowFinishPicker(false);
                    onFinishGame(option);
                  }}
                >
                  {option}
                </button>
              ))}
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setShowFinishPicker(false)}
              >
                Отмена
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Non-blocking balance hint banner */}
      {balanceHint && game.phase !== 'finished' && (
        <div className="banner banner-hint" role="status">
          <strong>Подсказка по балансу:</strong> {balanceHint}
        </div>
      )}

      {/* PHASE: DAY 1 INTRO */}
      {game.phase === 'day_intro' && (
        <section className="panel phase-panel">
          <div className="panel-header">
            <div>
              <h2>День 1 — Знакомство</h2>
              <p className="muted">
                День 1 — ознакомительный. Игроки знакомятся и общаются, голосования и
                посадки в тюрьму нет.
              </p>
            </div>
          </div>

          <div className="roster-grid">
            {game.players.map((player, index) => (
              <div key={player.id} className="player-row">
                <div className="player-row-info">
                  <span className="player-seat muted">#{index + 1}</span>
                  <span className="player-name">{player.name}</span>
                </div>
                {renderRoleBadge(player)}
              </div>
            ))}
          </div>

          <div className="actions-row phase-cta">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={onCompleteDayOne}
            >
              Перейти к Ночи 2 →
            </button>
          </div>
        </section>
      )}

      {/* PHASE: NIGHT ACTION (NIGHT 2+) */}
      {game.phase === 'night_action' && (
        <>
          <section className="panel phase-panel">
            <div className="panel-header">
              <div>
                <h2>Ночь {game.round} — Ходы ролей</h2>
                <p className="muted">
                  Отмечайте цели просыпающихся ролей. Ведущий сам решает, кто выбыл
                  утром.
                </p>
              </div>
            </div>

            {nightCards.length === 0 ? (
              <div className="banner">
                В этой партии нет активных ночных ролей. Переходите к итогу ночи ниже.
              </div>
            ) : (
              <div className="night-cards-grid">
                {nightCards.map((card) => {
                  if (!card.isAlive) {
                    return (
                      <article
                        key={card.key}
                        className={`night-card night-card-dead card-${card.key}`}
                      >
                        <div className="night-card-head">
                          <h3>{card.title}</h3>
                          <span className="badge badge-dead">Выбыл</span>
                        </div>
                        <p className="muted night-card-bluff">
                          {card.title} — выбыл (назовите роль для вида)
                        </p>
                      </article>
                    );
                  }

                  const selectedId = game.currentNightChoices[card.key];
                  const selectedTarget =
                    typeof selectedId === 'string'
                      ? playersById.get(selectedId)
                      : undefined;
                  const actorsText = card.actors.map((a) => a.name).join(', ');

                  return (
                    <article
                      key={card.key}
                      className={`night-card card-${card.key}`}
                    >
                      <div className="night-card-head">
                        <div>
                          <h3>{card.title}</h3>
                          <p className="muted night-card-subtitle">{card.subtitle}</p>
                        </div>
                        <span className="badge badge-actor">
                          {hideRoles ? 'Роль скрыта' : actorsText}
                        </span>
                      </div>

                      {card.key === 'doctor' && lastDoctorTargetName && (
                        <div className="doctor-last-hint">
                          В прошлую ночь лечил: <strong>{lastDoctorTargetName}</strong>
                        </div>
                      )}

                      <div className="target-chips" role="group" aria-label={`Выбор: ${card.title}`}>
                        {alivePlayers.map((player) => {
                          const isSelected = selectedId === player.id;
                          return (
                            <button
                              key={player.id}
                              type="button"
                              className={`target-chip ${isSelected ? 'active' : ''}`}
                              onClick={() =>
                                onSetNightChoice(
                                  card.key,
                                  isSelected ? null : player.id
                                )
                              }
                              aria-pressed={isSelected}
                            >
                              {player.name}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          className={`target-chip target-chip-skip ${selectedId === null ? 'active' : ''}`}
                          onClick={() => onSetNightChoice(card.key, null)}
                          aria-pressed={selectedId === null}
                        >
                          Пропуск / нет выбора
                        </button>
                      </div>

                      {renderVerificationBadge(card.key, selectedTarget)}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Night Resolution Panel */}
          <section className="panel night-summary-panel">
            <div className="panel-header">
              <div>
                <h2>Итог ночи (решение ведущего)</h2>
                <p className="muted">
                  Сверьте ночные действия и отметьте игроков, которые выбывают утром.
                </p>
              </div>
            </div>

            {aliveNightCards.length > 0 && (
              <div className="night-choices-recap">
                <div className="recap-label muted">Записанные действия этой ночи:</div>
                <div className="summary-chips">
                  {aliveNightCards.map((card) => {
                    const targetId = game.currentNightChoices[card.key];
                    const target =
                      typeof targetId === 'string'
                        ? playersById.get(targetId)
                        : undefined;
                    const isImmortal = target?.role === 'immortal';

                    return (
                      <div key={card.key} className="recap-chip">
                        <span className="recap-role">{card.title}</span>
                        <span className="muted">→</span>
                        <strong>{target ? target.name : 'пропуск'}</strong>
                        {isImmortal && (
                          <span className="badge badge-immortal">[Бессмертный]</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="night-deaths-picker">
              <div className="recap-label">
                Кто погиб этой ночью? (можно выбрать 0, 1 или несколько)
              </div>
              <div className="target-chips" role="group" aria-label="Выбывшие ночью">
                {alivePlayers.map((player) => {
                  const isDeadSelected = game.currentNightDeaths.includes(player.id);
                  return (
                    <button
                      key={player.id}
                      type="button"
                      className={`death-chip ${isDeadSelected ? 'selected' : ''}`}
                      onClick={() => onToggleNightDeath(player.id)}
                      aria-pressed={isDeadSelected}
                    >
                      {isDeadSelected ? `✕ ${player.name}` : player.name}
                      {player.role === 'immortal' && (
                        <span className="chip-tag">Бессмертный</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="actions-row phase-cta">
              <button
                type="button"
                className="btn btn-primary btn-lg"
                onClick={onResolveNightToDay}
              >
                {selectedDeathsCount > 0
                  ? `Объявить утро → День ${game.round} (выбыло: ${selectedDeathsCount})`
                  : `Объявить утро → День ${game.round} (без жертв)`}
              </button>
            </div>
          </section>
        </>
      )}

      {/* PHASE: DAY VOTE (DAY 2+) */}
      {game.phase === 'day_vote' && (
        <section className="panel phase-panel">
          <div className="panel-header">
            <div>
              <h2>День {game.round} — Обсуждение и голосование</h2>
              <p className="muted">
                Выберите игрока для посадки в тюрьму или пропустите дневное
                голосование.
              </p>
            </div>
          </div>

          <div className="banner morning-summary">
            <div className="morning-summary-title">
              <strong>Итоги утра ({latestNightEntry?.title ?? `Ночь ${game.round}`}):</strong>
            </div>
            {latestNightEntry && latestNightEntry.lines.length > 0 ? (
              <ul className="morning-summary-lines">
                {latestNightEntry.lines.map((line, idx) => (
                  <li key={`morning-${idx}`}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="muted">Никто не погиб.</p>
            )}
          </div>

          <div className="day-vote-section">
            <div className="recap-label">Кого посадить в тюрьму?</div>
            <div className="target-chips" role="group" aria-label="Кандидаты в тюрьму">
              {alivePlayers.map((player) => {
                const isSelected = selectedJailId === player.id;
                return (
                  <button
                    key={player.id}
                    type="button"
                    className={`target-chip jail-chip ${isSelected ? 'active' : ''}`}
                    onClick={() =>
                      setSelectedJailId((prev) =>
                        prev === player.id ? null : player.id
                      )
                    }
                    aria-pressed={isSelected}
                  >
                    <span>{player.name}</span>
                    {!hideRoles && (
                      <span className="chip-role-muted">
                        {ROLE_MAP[player.role].title}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="actions-row phase-cta">
            <button
              type="button"
              className="btn btn-danger btn-lg"
              disabled={!selectedJailId}
              onClick={() => {
                if (!selectedJailId) return;
                onResolveDayVote(selectedJailId);
                setSelectedJailId(null);
              }}
            >
              {selectedJailId
                ? `Посадить в тюрьму (${playersById.get(selectedJailId)?.name ?? ''})`
                : 'Посадить в тюрьму'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-lg"
              onClick={() => {
                setSelectedJailId(null);
                onResolveDayVote(null);
              }}
            >
              Скип хода (никого не посадили)
            </button>
          </div>
        </section>
      )}

      {/* PHASE: FINISHED */}
      {game.phase === 'finished' && (
        <section className="panel phase-panel finished-panel">
          <div className="banner banner-finished">
            <h2>Игра завершена</h2>
            <p className="finished-winner">
              {game.winnerNote || 'Партия завершена ведущим'}
            </p>
          </div>

          <div className="panel-header">
            <h3>Итоговый состав и роли</h3>
          </div>

          <div className="roster-grid">
            {game.players.map((player, index) => (
              <div
                key={player.id}
                className={`player-row ${player.alive ? '' : 'player-row-dead'}`}
              >
                <div className="player-row-info">
                  <span className="player-seat muted">#{index + 1}</span>
                  <span className="player-name">{player.name}</span>
                  {!player.alive && (
                    <span className="badge badge-dead">
                      {player.eliminatedReason
                        ? ELIMINATED_REASON_LABEL[player.eliminatedReason]
                        : 'Выбыл'}
                      {player.eliminatedRound ? ` · Р${player.eliminatedRound}` : ''}
                    </span>
                  )}
                </div>
                {renderRoleBadge(player, true)}
              </div>
            ))}
          </div>

          <div className="actions-row phase-cta">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              onClick={onStartNewFromSetup}
            >
              Новая игра (к наборам)
            </button>
          </div>
        </section>
      )}

      {/* Collapsible Roster & Manual Override Drawer (during active game) */}
      {game.phase !== 'finished' && (
        <section className="panel roster-drawer" aria-label="Состав игроков и ручные правки">
          <button
            type="button"
            className="roster-drawer-toggle"
            onClick={() => setRosterOpen((prev) => !prev)}
            aria-expanded={rosterOpen}
          >
            <span>
              <strong>Состав игроков и ручной статус</strong>{' '}
              <span className="muted">
                ({alivePlayers.length} живых / {inGamePlayers.length})
              </span>
            </span>
            <span className="muted">{rosterOpen ? 'Свернуть ▲' : 'Развернуть ▼'}</span>
          </button>

          {rosterOpen && (
            <div className="roster-drawer-body">
              <p className="muted roster-help">
                На случай фола, удаления или случайного нажатия вы можете вручную
                изменить статус любого игрока.
              </p>
              <div className="roster-list">
                {game.players.map((player, index) => (
                  <div
                    key={player.id}
                    className={`player-row ${player.alive ? '' : 'player-row-dead'}`}
                  >
                    <div className="player-row-info">
                      <span className="player-seat muted">#{index + 1}</span>
                      <span className="player-name">{player.name}</span>
                      {renderRoleBadge(player)}
                      {!player.alive && (
                        <span className="badge badge-dead">
                          {player.eliminatedReason
                            ? ELIMINATED_REASON_LABEL[player.eliminatedReason]
                            : 'Выбыл'}
                          {player.eliminatedRound
                            ? ` · Р${player.eliminatedRound}`
                            : ''}
                        </span>
                      )}
                    </div>

                    {player.role !== 'host' && (
                      <button
                        type="button"
                        className={`btn btn-sm ${player.alive ? 'btn-ghost' : 'btn-secondary'}`}
                        onClick={() => onToggleAliveManual(player.id)}
                      >
                        {player.alive ? 'Снять' : 'Вернуть'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
