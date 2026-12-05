import { useState } from 'react';
import type { HistoryEntry } from '../types';

export interface GameHistoryPanelProps {
  history: HistoryEntry[];
  presetTitle?: string;
}

const PHASE_LABELS: Record<HistoryEntry['phase'], string> = {
  night: 'Ночь',
  day: 'День',
  system: 'Ведущий',
};

function formatTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function GameHistoryPanel({ history, presetTitle }: GameHistoryPanelProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const reversed = [...history].reverse();

  return (
    <aside className="history-sidebar" aria-label="История текущей игры">
      <div className="panel history-panel">
        <div className="history-header">
          <div className="history-header-title">
            <h2>История игры</h2>
            <span className="badge badge-count">{history.length}</span>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm history-mobile-toggle"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? 'Скрыть ▲' : 'Показать ▼'}
          </button>
        </div>

        {presetTitle && (
          <p className="muted history-subtitle">Партия: {presetTitle}</p>
        )}

        <div className={`history-body ${mobileOpen ? 'is-open' : ''}`}>
          {reversed.length === 0 ? (
            <div className="history-empty muted">
              История текущей игры появится после Ночи 1
            </div>
          ) : (
            <ol className="history-list">
              {reversed.map((entry) => (
                <li
                  key={entry.id}
                  className={`history-entry history-phase-${entry.phase}`}
                >
                  <div className="history-entry-head">
                    <span className={`badge badge-phase-${entry.phase}`}>
                      {PHASE_LABELS[entry.phase]}
                    </span>
                    <strong className="history-entry-title">{entry.title}</strong>
                    <span className="history-entry-time muted">
                      {formatTime(entry.timestamp)}
                    </span>
                  </div>
                  {entry.lines.length > 0 && (
                    <ul className="history-entry-lines">
                      {entry.lines.map((line, idx) => (
                        <li key={`${entry.id}-line-${idx}`}>{line}</li>
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </aside>
  );
}
