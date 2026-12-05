import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { clonePreset, createPreset, updatePreset } from '../gameEngine';
import type { PlayerPreset, PresetPlayer } from '../types';

export interface PresetsScreenProps {
  presets: PlayerPreset[];
  onSavePresets: (next: PlayerPreset[]) => void;
  onStartGame: (
    presetTitle: string,
    players: PresetPlayer[],
    pickHostRandomly?: boolean,
  ) => void;
  hasSavedActiveGame?: boolean;
  onResumeActiveGame?: () => void;
}

function makeDraftId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `draft-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function parsePlayerNames(raw: string): string[] {
  return raw
    .split(/[\r\n,;]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

function formatPlayersCount(count: number): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return `${count} игрок`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return `${count} игрока`;
  }
  return `${count} игроков`;
}

export function PresetsScreen({
  presets,
  onSavePresets,
  onStartGame,
  hasSavedActiveGame = false,
  onResumeActiveGame,
}: PresetsScreenProps): React.JSX.Element {
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null);
  const [title, setTitle] = useState<string>('');
  const [players, setPlayers] = useState<PresetPlayer[]>([]);
  const [newPlayerInput, setNewPlayerInput] = useState<string>('');
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const noticeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current !== null) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  const showNotice = (message: string) => {
    setSaveNotice(message);
    if (noticeTimerRef.current !== null) {
      window.clearTimeout(noticeTimerRef.current);
    }
    noticeTimerRef.current = window.setTimeout(() => {
      setSaveNotice(null);
      noticeTimerRef.current = null;
    }, 2600);
  };

  const validPlayers = useMemo<PresetPlayer[]>(
    () =>
      players
        .map((p) => ({ id: p.id, name: p.name.trim() }))
        .filter((p) => p.name.length > 0),
    [players],
  );

  const canStartGame = validPlayers.length >= 4;
  const canSavePreset = validPlayers.length > 0;

  const handleSelectPreset = (preset: PlayerPreset) => {
    setSelectedPresetId(preset.id);
    setTitle(preset.title);
    setPlayers(preset.players.map((p) => ({ id: p.id, name: p.name })));
    setNewPlayerInput('');
    setSaveNotice(null);
  };

  const handleNewPreset = () => {
    setSelectedPresetId(null);
    setTitle('');
    setPlayers([]);
    setNewPlayerInput('');
    setSaveNotice(null);
  };

  const handleClonePreset = (preset: PlayerPreset) => {
    const cloned = clonePreset(preset);
    onSavePresets([cloned, ...presets]);
    setSelectedPresetId(cloned.id);
    setTitle(cloned.title);
    setPlayers(cloned.players.map((p) => ({ id: p.id, name: p.name })));
    setNewPlayerInput('');
    showNotice(`Создана копия «${cloned.title}»`);
  };

  const handleDeletePreset = (presetId: string) => {
    onSavePresets(presets.filter((p) => p.id !== presetId));
    if (selectedPresetId === presetId) {
      setSelectedPresetId(null);
    }
  };

  const appendNames = (names: string[]) => {
    if (names.length === 0) return;
    setPlayers((prev) => [
      ...prev,
      ...names.map((name) => ({ id: makeDraftId(), name })),
    ]);
  };

  const handleAddPlayerSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const parsed = parsePlayerNames(newPlayerInput);
    if (parsed.length === 0) return;
    appendNames(parsed);
    setNewPlayerInput('');
  };

  const handleQuickInputPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (/[\r\n,;]/.test(pasted)) {
      const parsed = parsePlayerNames(pasted);
      if (parsed.length > 0) {
        e.preventDefault();
        appendNames(parsed);
        setNewPlayerInput('');
      }
    }
  };

  const handleUpdatePlayerName = (playerId: string, nextName: string) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === playerId ? { ...p, name: nextName } : p)),
    );
  };

  const handleRemovePlayer = (playerId: string) => {
    setPlayers((prev) => prev.filter((p) => p.id !== playerId));
  };

  const handleSavePreset = () => {
    if (!canSavePreset) return;
    const names = validPlayers.map((p) => p.name);
    const finalTitle = title.trim() || 'Без названия';
    const existing = selectedPresetId
      ? presets.find((p) => p.id === selectedPresetId)
      : undefined;

    if (existing) {
      const updated = updatePreset(existing, finalTitle, names);
      onSavePresets(presets.map((p) => (p.id === existing.id ? updated : p)));
      setSelectedPresetId(updated.id);
      setTitle(updated.title);
      setPlayers(updated.players.map((p) => ({ id: p.id, name: p.name })));
      showNotice(`Набор «${updated.title}» обновлён`);
    } else {
      const created = createPreset(finalTitle, names);
      onSavePresets([created, ...presets]);
      setSelectedPresetId(created.id);
      setTitle(created.title);
      setPlayers(created.players.map((p) => ({ id: p.id, name: p.name })));
      showNotice(`Набор «${created.title}» сохранён`);
    }
  };

  const handleLaunchGame = (pickHostRandomly = false) => {
    if (!canStartGame) return;
    const gameTitle = title.trim() || 'Быстрая игра';
    onStartGame(gameTitle, validPlayers, pickHostRandomly);
  };

  return (
    <div className="screen">
      {hasSavedActiveGame && onResumeActiveGame && (
        <div className="banner">
          <div>
            <strong>Есть активная партия</strong>
            <div className="muted">
              Текущая игра сохранена в браузере — можно вернуться в любой момент.
            </div>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={onResumeActiveGame}
          >
            Продолжить текущую игру
          </button>
        </div>
      )}

      <div className="grid-2">
        <section className="panel" aria-label="Сохранённые наборы">
          <div className="panel-header">
            <div>
              <h2>Сохранённые наборы</h2>
              <p className="muted">
                Выберите компанию или клонируйте набор для новой встречи
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleNewPreset}
            >
              + Новый набор
            </button>
          </div>

          {presets.length === 0 ? (
            <p className="muted">
              Пока нет сохранённых наборов. Добавьте участников справа и нажмите
              «Сохранить набор».
            </p>
          ) : (
            <div className="presets-list">
              {presets.map((preset) => {
                const isActive = preset.id === selectedPresetId;
                const previewNames = preset.players
                  .slice(0, 6)
                  .map((p) => p.name)
                  .join(', ');
                const extraCount = preset.players.length - 6;

                return (
                  <article
                    key={preset.id}
                    className={`preset-card${isActive ? ' active' : ''}`}
                  >
                    <div className="panel-header">
                      <strong>{preset.title}</strong>
                      <span className="badge">
                        {formatPlayersCount(preset.players.length)}
                      </span>
                    </div>
                    <p className="muted">
                      {previewNames || 'Нет участников'}
                      {extraCount > 0 ? ` и ещё ${extraCount}` : ''}
                    </p>
                    <div className="actions-row">
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => handleSelectPreset(preset)}
                      >
                        Выбрать / Редактировать
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        onClick={() => handleClonePreset(preset)}
                      >
                        Клонировать
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => handleDeletePreset(preset.id)}
                      >
                        Удалить
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <section className="panel" aria-label="Редактор участников">
          <div className="panel-header">
            <div>
              <h2>Редактор участников</h2>
              <p className="muted">
                {selectedPresetId
                  ? 'Редактирование выбранного набора'
                  : 'Новый набор участников'}
              </p>
            </div>
            <span className="badge">
              {formatPlayersCount(validPlayers.length)}
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="preset-title-input" className="muted">
              Название набора
            </label>
            <input
              id="preset-title-input"
              type="text"
              className="input"
              placeholder="Например: Пятничная компания"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <form className="actions-row" onSubmit={handleAddPlayerSubmit}>
            <input
              type="text"
              className="input"
              aria-label="Добавить участника"
              placeholder="Имя игрока (Enter) или список через запятую / перенос"
              value={newPlayerInput}
              onChange={(e) => setNewPlayerInput(e.target.value)}
              onPaste={handleQuickInputPaste}
            />
            <button
              type="submit"
              className="btn btn-secondary"
              disabled={parsePlayerNames(newPlayerInput).length === 0}
            >
              Добавить
            </button>
          </form>

          {players.length === 0 ? (
            <p className="muted">
              Список пуст. Добавьте хотя бы 4 игроков, чтобы начать игру.
            </p>
          ) : (
            <div className="players-list">
              {players.map((player, index) => (
                <div key={player.id} className="player-row">
                  <span className="badge">{index + 1}</span>
                  <input
                    type="text"
                    className="input"
                    aria-label={`Имя игрока ${index + 1}`}
                    value={player.name}
                    placeholder="Имя игрока"
                    onChange={(e) =>
                      handleUpdatePlayerName(player.id, e.target.value)
                    }
                  />
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label={`Удалить игрока ${player.name || index + 1}`}
                    onClick={() => handleRemovePlayer(player.id)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          )}

          {saveNotice && (
            <div className="banner" role="status" aria-live="polite">
              <span>{saveNotice}</span>
            </div>
          )}

          {!canStartGame && (
            <p className="muted">
              Для старта игры нужно минимум 4 участника с непустыми именами
              (сейчас: {validPlayers.length}).
            </p>
          )}

          <div className="actions-row">
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!canSavePreset}
              onClick={handleSavePreset}
            >
              Сохранить набор
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!canStartGame}
              onClick={() => handleLaunchGame(false)}
            >
              Начать игру (Ночь 1)
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!canStartGame}
              onClick={() => handleLaunchGame(true)}
            >
              🎲 Начать со случайным ведущим
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
