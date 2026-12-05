import { useEffect, useState } from 'react';
import { GameHistoryPanel } from './components/GameHistoryPanel';
import { GamePhaseScreen } from './components/GamePhaseScreen';
import { NightOneRolesScreen } from './components/NightOneRolesScreen';
import { PresetsScreen } from './components/PresetsScreen';
import {
  completeDayOne,
  completeNightOne,
  finishGame,
  pickRandomHost,
  resolveDayVote,
  resolveNightToDay,
  setNightChoice,
  setPlayerRole,
  startNewGame,
  toggleNightDeath,
  togglePlayerAliveManual,
} from './gameEngine';
import {
  loadActiveGame,
  loadPresets,
  saveActiveGame,
  savePresets,
} from './storage';
import type { ActionCardKey, ActiveGame, PlayerPreset, PresetPlayer, RoleId } from './types';

type AppView = 'setup' | 'game';

export default function App() {
  const [presets, setPresets] = useState<PlayerPreset[]>(() => loadPresets());
  const [activeGame, setActiveGame] = useState<ActiveGame | null>(() =>
    loadActiveGame()
  );
  const [view, setView] = useState<AppView>(() =>
    loadActiveGame() ? 'game' : 'setup'
  );

  useEffect(() => {
    savePresets(presets);
  }, [presets]);

  useEffect(() => {
    saveActiveGame(activeGame);
  }, [activeGame]);

  const handleSavePresets = (next: PlayerPreset[]) => {
    setPresets(next);
  };

  const handleStartGame = (
    presetTitle: string,
    players: PresetPlayer[],
    pickHostRandomly = false
  ) => {
    const freshGame = startNewGame(presetTitle, players);
    setActiveGame(pickHostRandomly ? pickRandomHost(freshGame) : freshGame);
    setView('game');
  };

  const handleResumeActiveGame = () => {
    if (activeGame) {
      setView('game');
    }
  };

  const handleSetRole = (playerId: string, role: RoleId) => {
    setActiveGame((prev) => (prev ? setPlayerRole(prev, playerId, role) : prev));
  };

  const handlePickRandomHost = () => {
    setActiveGame((prev) => (prev ? pickRandomHost(prev) : prev));
  };

  const handleConfirmNightOne = () => {
    setActiveGame((prev) => (prev ? completeNightOne(prev) : prev));
  };

  const handleCompleteDayOne = () => {
    setActiveGame((prev) => (prev ? completeDayOne(prev) : prev));
  };

  const handleSetNightChoice = (
    cardKey: ActionCardKey,
    targetPlayerId: string | null
  ) => {
    setActiveGame((prev) =>
      prev ? setNightChoice(prev, cardKey, targetPlayerId) : prev
    );
  };

  const handleToggleNightDeath = (playerId: string) => {
    setActiveGame((prev) =>
      prev ? toggleNightDeath(prev, playerId) : prev
    );
  };

  const handleResolveNightToDay = () => {
    setActiveGame((prev) => (prev ? resolveNightToDay(prev) : prev));
  };

  const handleResolveDayVote = (jailedPlayerId: string | null) => {
    setActiveGame((prev) =>
      prev ? resolveDayVote(prev, jailedPlayerId) : prev
    );
  };

  const handleToggleAliveManual = (playerId: string) => {
    setActiveGame((prev) =>
      prev ? togglePlayerAliveManual(prev, playerId) : prev
    );
  };

  const handleFinishGame = (winnerNote: string) => {
    setActiveGame((prev) => (prev ? finishGame(prev, winnerNote) : prev));
  };

  const handleStartNewFromSetup = () => {
    setActiveGame(null);
    setView('setup');
  };

  const showingGame = view === 'game' && activeGame !== null;
  const hostPlayer = activeGame?.players.find((p) => p.role === 'host') ?? null;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-brand">
            <span className="app-brand-mark" aria-hidden="true">
              ♠
            </span>
            <div>
              <h1 className="app-title">Мафия · Пульт ведущего</h1>
              {showingGame && activeGame && (
                <div className="app-subtitle muted">
                  Набор: {activeGame.presetTitle}
                  {hostPlayer ? ` · Ведущий: ${hostPlayer.name}` : ''}
                </div>
              )}
            </div>
          </div>

          <nav className="app-nav" aria-label="Навигация">
            {showingGame ? (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => setView('setup')}
              >
                ← К наборам
              </button>
            ) : (
              activeGame && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleResumeActiveGame}
                >
                  К текущей игре →
                </button>
              )
            )}
          </nav>
        </div>
      </header>

      <main className="app-main">
        {!showingGame ? (
          <PresetsScreen
            presets={presets}
            onSavePresets={handleSavePresets}
            onStartGame={handleStartGame}
            hasSavedActiveGame={activeGame !== null}
            onResumeActiveGame={handleResumeActiveGame}
          />
        ) : activeGame.phase === 'night_intro' ? (
          <NightOneRolesScreen
            game={activeGame}
            onSetRole={handleSetRole}
            onPickRandomHost={handlePickRandomHost}
            onConfirmNightOne={handleConfirmNightOne}
            onAbortToSetup={() => setView('setup')}
          />
        ) : (
          <div className="screen game-layout">
            <GamePhaseScreen
              game={activeGame}
              onCompleteDayOne={handleCompleteDayOne}
              onSetNightChoice={handleSetNightChoice}
              onToggleNightDeath={handleToggleNightDeath}
              onResolveNightToDay={handleResolveNightToDay}
              onResolveDayVote={handleResolveDayVote}
              onToggleAliveManual={handleToggleAliveManual}
              onFinishGame={handleFinishGame}
              onStartNewFromSetup={handleStartNewFromSetup}
            />
            <GameHistoryPanel
              history={activeGame.history}
              presetTitle={activeGame.presetTitle}
            />
          </div>
        )}
      </main>
    </div>
  );
}
