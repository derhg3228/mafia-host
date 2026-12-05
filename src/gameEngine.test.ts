import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clonePreset,
  completeDayOne,
  completeNightOne,
  createPreset,
  finishGame,
  getAvailableNightCards,
  getBalanceHint,
  pickRandomHost,
  resolveDayVote,
  resolveNightToDay,
  setNightChoice,
  setPlayerRole,
  startNewGame,
  toggleNightDeath,
  togglePlayerAliveManual,
  updatePreset,
} from './gameEngine.ts';

test('preset create, update, and clone', () => {
  const preset = createPreset('  Пятничная компания  ', ['Аня', '  ', 'Борис', 'Вика']);
  assert.equal(preset.title, 'Пятничная компания');
  assert.equal(preset.players.length, 3);
  assert.deepEqual(
    preset.players.map((p) => p.name),
    ['Аня', 'Борис', 'Вика'],
  );

  const updated = updatePreset(preset, 'Субботняя', ['Аня', 'Борис', 'Вика', 'Глеб']);
  assert.equal(updated.id, preset.id);
  assert.equal(updated.title, 'Субботняя');
  assert.equal(updated.players.length, 4);
  assert.equal(updated.players[0].id, preset.players[0].id);

  const cloned = clonePreset(updated);
  assert.notEqual(cloned.id, updated.id);
  assert.equal(cloned.title, 'Субботняя (копия)');
  assert.equal(cloned.players.length, 4);
  assert.notEqual(cloned.players[0].id, updated.players[0].id);
  assert.deepEqual(
    cloned.players.map((p) => p.name),
    ['Аня', 'Борис', 'Вика', 'Глеб'],
  );
});

test('getAvailableNightCards excludes civilian/immortal and tracks dead actors', () => {
  const preset = createPreset('Тест', ['Аня', 'Борис', 'Вика', 'Глеб', 'Дима', 'Ева']);
  let game = startNewGame(preset.title, preset.players);

  assert.equal(getAvailableNightCards(game).length, 0);

  game = setPlayerRole(game, game.players[0].id, 'don');
  game = setPlayerRole(game, game.players[1].id, 'mafia');
  game = setPlayerRole(game, game.players[2].id, 'commissioner');
  game = setPlayerRole(game, game.players[3].id, 'doctor');
  game = setPlayerRole(game, game.players[4].id, 'immortal');
  // players[5] stays civilian

  const cards = getAvailableNightCards(game);
  assert.deepEqual(
    cards.map((c) => c.key),
    ['mafia_shot', 'don_check', 'commissioner', 'doctor'],
  );
  assert.equal(cards[0].actors.length, 2); // don + mafia
  assert.equal(cards[0].isAlive, true);

  // Kill don manually -> don_check becomes dead, mafia_shot stays alive because mafia is alive
  game = togglePlayerAliveManual(game, game.players[0].id);
  const cardsAfterDonDeath = getAvailableNightCards(game);
  const mafiaShot = cardsAfterDonDeath.find((c) => c.key === 'mafia_shot');
  const donCheck = cardsAfterDonDeath.find((c) => c.key === 'don_check');
  assert.equal(mafiaShot?.isAlive, true);
  assert.equal(donCheck?.isAlive, false);
});

test('full game flow: Night 1 -> Day 1 -> Night 2 -> Day 2 (skip) -> Night 3 -> Day 3 (jail) + manual toggle', () => {
  const preset = createPreset('Классика', ['Аня', 'Борис', 'Вика', 'Глеб', 'Дима', 'Ева']);
  let game = startNewGame(preset.title, preset.players);

  assert.equal(game.round, 1);
  assert.equal(game.phase, 'night_intro');
  assert.equal(getBalanceHint(game), null);

  const [anya, boris, vika, gleb, dima, eva] = game.players;
  game = setPlayerRole(game, anya.id, 'mafia');
  game = setPlayerRole(game, boris.id, 'commissioner');
  game = setPlayerRole(game, vika.id, 'doctor');
  game = setPlayerRole(game, gleb.id, 'immortal');

  // Complete Night 1 -> Day 1
  game = completeNightOne(game);
  assert.equal(game.round, 1);
  assert.equal(game.phase, 'day_intro');
  assert.equal(game.history.length, 1);
  assert.match(game.history[0].title, /Ночь 1/);

  // Complete Day 1 -> Night 2
  game = completeDayOne(game);
  assert.equal(game.round, 2);
  assert.equal(game.phase, 'night_action');
  assert.equal(game.history.length, 2);
  assert.match(game.history[1].title, /День 1/);

  // Night 2 choices & host selects dima as dead (toggle on, off, on)
  game = setNightChoice(game, 'mafia_shot', dima.id);
  game = setNightChoice(game, 'commissioner', anya.id);
  game = setNightChoice(game, 'doctor', boris.id);
  game = toggleNightDeath(game, dima.id);
  assert.deepEqual(game.currentNightDeaths, [dima.id]);
  game = toggleNightDeath(game, dima.id);
  assert.deepEqual(game.currentNightDeaths, []);
  game = toggleNightDeath(game, dima.id);

  game = resolveNightToDay(game);
  assert.equal(game.phase, 'day_vote');
  assert.equal(game.round, 2);
  assert.equal(game.lastDoctorTargetId, boris.id);
  const dimaAfterNight2 = game.players.find((p) => p.id === dima.id);
  assert.equal(dimaAfterNight2?.alive, false);
  assert.equal(dimaAfterNight2?.eliminatedReason, 'night');
  assert.equal(dimaAfterNight2?.eliminatedRound, 2);
  assert.equal(game.history.length, 3);
  assert.equal(game.history[2].title, 'Ночь 2');
  assert.ok(game.history[2].lines.some((line) => line.includes('Дима')));

  // Day 2: skip vote -> Night 3
  game = resolveDayVote(game, null);
  assert.equal(game.phase, 'night_action');
  assert.equal(game.round, 3);
  assert.deepEqual(game.currentNightChoices, {});
  assert.deepEqual(game.currentNightDeaths, []);
  assert.equal(game.history[3].title, 'День 2');
  assert.ok(game.history[3].lines.some((line) => line.includes('пропущено')));

  // Night 3: no deaths -> Day 3
  game = setNightChoice(game, 'mafia_shot', gleb.id);
  game = setNightChoice(game, 'doctor', eva.id);
  game = resolveNightToDay(game);
  assert.equal(game.phase, 'day_vote');
  assert.equal(game.lastDoctorTargetId, eva.id);
  assert.ok(game.history[4].lines.includes('Ночь прошла без жертв'));

  // Day 3: jail Anya (the only mafia) -> Night 4 + balance hint says city won
  game = resolveDayVote(game, anya.id);
  assert.equal(game.round, 4);
  assert.equal(game.phase, 'night_action');
  const anyaAfterDay3 = game.players.find((p) => p.id === anya.id);
  assert.equal(anyaAfterDay3?.alive, false);
  assert.equal(anyaAfterDay3?.eliminatedReason, 'jail');
  assert.equal(anyaAfterDay3?.eliminatedRound, 3);
  assert.ok(getBalanceHint(game)?.includes('город'));

  // Manual toggle: bring Anya back, then kill again
  game = togglePlayerAliveManual(game, anya.id);
  const anyaRevived = game.players.find((p) => p.id === anya.id);
  assert.equal(anyaRevived?.alive, true);
  assert.equal(anyaRevived?.eliminatedReason, undefined);
  assert.equal(getBalanceHint(game), null);

  game = togglePlayerAliveManual(game, anya.id);
  const anyaManualOut = game.players.find((p) => p.id === anya.id);
  assert.equal(anyaManualOut?.alive, false);
  assert.equal(anyaManualOut?.eliminatedReason, 'manual');

  // Finish game
  game = finishGame(game, 'Победа города');
  assert.equal(game.phase, 'finished');
  assert.equal(game.winnerNote, 'Победа города');
});

test('host role: single-host uniqueness, pickRandomHost re-roll, Night 1 log, and exclusion from deaths/jail/balance', () => {
  const preset = createPreset('С ведущим', ['Аня', 'Борис', 'Вика', 'Глеб', 'Дима']);
  let game = startNewGame(preset.title, preset.players);

  // pickRandomHost assigns exactly one host
  game = pickRandomHost(game);
  const firstHost = game.players.find((p) => p.role === 'host');
  assert.ok(firstHost);
  assert.equal(game.players.filter((p) => p.role === 'host').length, 1);

  // Re-rolling with >1 players always picks someone else and resets previous host to civilian
  for (let i = 0; i < 10; i += 1) {
    const prevHostId = game.players.find((p) => p.role === 'host')?.id;
    game = pickRandomHost(game);
    const nextHosts = game.players.filter((p) => p.role === 'host');
    assert.equal(nextHosts.length, 1);
    assert.notEqual(nextHosts[0].id, prevHostId);
    const prevHost = game.players.find((p) => p.id === prevHostId);
    assert.equal(prevHost?.role, 'civilian');
    assert.equal(prevHost?.alive, true);
  }

  // setPlayerRole(..., 'host') enforces single-host uniqueness
  const [anya, boris, vika, gleb, dima] = game.players;
  game = setPlayerRole(game, anya.id, 'host');
  assert.equal(game.players.filter((p) => p.role === 'host').length, 1);
  assert.equal(game.players.find((p) => p.id === anya.id)?.role, 'host');

  game = setPlayerRole(game, boris.id, 'host');
  assert.equal(game.players.filter((p) => p.role === 'host').length, 1);
  assert.equal(game.players.find((p) => p.id === boris.id)?.role, 'host');
  assert.equal(game.players.find((p) => p.id === anya.id)?.role, 'civilian');

  // Set mafia + maniac/civilians: Boris is host, Vika is mafia, Anya & Gleb & Dima are civilians
  game = setPlayerRole(game, vika.id, 'mafia');

  // Night 1 logs Ведущий first and excludes host from Мирных жителей
  game = completeNightOne(game);
  assert.equal(game.history[0].lines[0], 'Ведущий: Борис');
  assert.ok(game.history[0].lines.includes('Мирных жителей: 3'));

  // Move to Night 2 and attempt to kill host at night -> ignored
  game = completeDayOne(game);
  game = toggleNightDeath(game, boris.id);
  game = toggleNightDeath(game, gleb.id);
  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === boris.id)?.alive, true);
  assert.equal(game.players.find((p) => p.id === gleb.id)?.alive, false);

  // Attempt to jail host on Day 2 -> ignored
  game = resolveDayVote(game, boris.id);
  assert.equal(game.players.find((p) => p.id === boris.id)?.alive, true);
  assert.ok(game.history[game.history.length - 1].lines.some((line) => line.includes('пропущено')));

  // Kill another civilian (Dima) -> remaining in-game players: Vika (mafia) vs Anya (civilian) = 1 vs 1 -> Mafia win hint!
  // Host (Boris) must NOT skew the balance hint.
  game = toggleNightDeath(game, dima.id);
  game = resolveNightToDay(game);
  assert.ok(getBalanceHint(game)?.includes('мафия'));
});
