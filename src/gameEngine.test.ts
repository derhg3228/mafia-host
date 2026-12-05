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
  getPredictedNightDeaths,
  pickRandomHost,
  resolveDayVote,
  resolveNightToDay,
  setNightChoice,
  setPlayerRole,
  startNewGame,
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

test('getAvailableNightCards excludes civilian/immortal and completely omits dead/jailed actors', () => {
  const preset = createPreset('Тест', ['Аня', 'Борис', 'Вика', 'Глеб', 'Дима', 'Ева']);
  let game = startNewGame(preset.title, preset.players);

  assert.equal(getAvailableNightCards(game).length, 0);

  const [anya, boris, vika, gleb, dima] = game.players;
  game = setPlayerRole(game, anya.id, 'don');
  game = setPlayerRole(game, boris.id, 'mafia');
  game = setPlayerRole(game, vika.id, 'commissioner');
  game = setPlayerRole(game, gleb.id, 'doctor');
  game = setPlayerRole(game, dima.id, 'immortal');
  // players[5] stays civilian

  const cards = getAvailableNightCards(game);
  assert.deepEqual(
    cards.map((c) => c.key),
    ['mafia_shot', 'don_check', 'commissioner', 'doctor'],
  );
  assert.deepEqual(
    cards[0].actors.map((a) => a.id),
    [anya.id, boris.id],
  );

  // Kill don manually -> don_check disappears completely, mafia_shot keeps only alive mafia teammate
  game = togglePlayerAliveManual(game, anya.id);
  const cardsAfterDonDeath = getAvailableNightCards(game);
  assert.deepEqual(
    cardsAfterDonDeath.map((c) => c.key),
    ['mafia_shot', 'commissioner', 'doctor'],
  );
  const mafiaShot = cardsAfterDonDeath.find((c) => c.key === 'mafia_shot');
  assert.deepEqual(
    mafiaShot?.actors.map((a) => a.id),
    [boris.id],
  );

  // Jail remaining mafia -> mafia_shot disappears completely
  game = resolveDayVote(game, boris.id);
  const cardsAfterMafiaJailed = getAvailableNightCards(game);
  assert.deepEqual(
    cardsAfterMafiaJailed.map((c) => c.key),
    ['commissioner', 'doctor'],
  );
});

test('automatic night kills: mafia_shot + maniac, doctor save, and immortal survival', () => {
  const preset = createPreset('Автоубийства', [
    'Аня',
    'Борис',
    'Вика',
    'Глеб',
    'Дима',
    'Ева',
    'Женя',
  ]);
  let game = startNewGame(preset.title, preset.players);
  const [anya, boris, vika, gleb, dima, eva, zhenya] = game.players;

  game = setPlayerRole(game, anya.id, 'mafia');
  game = setPlayerRole(game, boris.id, 'maniac');
  game = setPlayerRole(game, vika.id, 'doctor');
  game = setPlayerRole(game, gleb.id, 'immortal');
  // dima, eva, zhenya are civilians

  game = completeNightOne(game);
  game = completeDayOne(game);

  // Night 2: mafia shoots dima, maniac kills eva, doctor heals zhenya -> dima & eva die
  game = setNightChoice(game, 'mafia_shot', dima.id);
  game = setNightChoice(game, 'maniac', eva.id);
  game = setNightChoice(game, 'doctor', zhenya.id);
  assert.deepEqual(
    getPredictedNightDeaths(game).map((p) => p.id),
    [dima.id, eva.id],
  );

  // Doctor switches heal to dima -> only eva dies
  game = setNightChoice(game, 'doctor', dima.id);
  assert.deepEqual(
    getPredictedNightDeaths(game).map((p) => p.id),
    [eva.id],
  );

  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === dima.id)?.alive, true);
  assert.equal(game.players.find((p) => p.id === eva.id)?.alive, false);
  assert.equal(game.players.find((p) => p.id === eva.id)?.eliminatedReason, 'night');
  assert.deepEqual(game.currentNightChoices, {});

  // Day 2 skip -> Night 3: both mafia and maniac attack immortal (gleb) -> no deaths
  game = resolveDayVote(game, null);
  game = setNightChoice(game, 'mafia_shot', gleb.id);
  game = setNightChoice(game, 'maniac', gleb.id);
  game = setNightChoice(game, 'doctor', zhenya.id);
  assert.deepEqual(getPredictedNightDeaths(game), []);

  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === gleb.id)?.alive, true);
  assert.ok(game.history[game.history.length - 1].lines.includes('Ночь прошла без жертв'));

  // Day 3 skip -> Night 4: mafia kills doctor (vika), maniac kills dima -> both die, doctor card disappears next night
  game = resolveDayVote(game, null);
  game = setNightChoice(game, 'mafia_shot', vika.id);
  game = setNightChoice(game, 'maniac', dima.id);
  game = setNightChoice(game, 'doctor', zhenya.id);
  assert.deepEqual(
    getPredictedNightDeaths(game).map((p) => p.id),
    [vika.id, dima.id],
  );
  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === vika.id)?.alive, false);
  assert.equal(game.players.find((p) => p.id === dima.id)?.alive, false);
  assert.deepEqual(
    getAvailableNightCards(game).map((c) => c.key),
    ['mafia_shot', 'maniac'],
  );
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

  // Night 2 choices: mafia shoots dima, doctor heals boris -> dima dies automatically
  game = setNightChoice(game, 'mafia_shot', dima.id);
  game = setNightChoice(game, 'commissioner', anya.id);
  game = setNightChoice(game, 'doctor', boris.id);
  assert.deepEqual(
    getPredictedNightDeaths(game).map((p) => p.id),
    [dima.id],
  );

  game = resolveNightToDay(game);
  assert.equal(game.phase, 'day_vote');
  assert.equal(game.round, 2);
  assert.deepEqual(game.currentNightChoices, {});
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
  assert.equal(game.history[3].title, 'День 2');
  assert.ok(game.history[3].lines.some((line) => line.includes('пропущено')));

  // Night 3: mafia shoots immortal (gleb) -> no deaths -> Day 3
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

  // Move to Night 2 and attempt to shoot host at night -> ignored
  game = completeDayOne(game);
  game = setNightChoice(game, 'mafia_shot', boris.id);
  assert.deepEqual(getPredictedNightDeaths(game), []);
  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === boris.id)?.alive, true);

  // Attempt to jail host on Day 2 -> ignored
  game = resolveDayVote(game, boris.id);
  assert.equal(game.players.find((p) => p.id === boris.id)?.alive, true);
  assert.ok(game.history[game.history.length - 1].lines.some((line) => line.includes('пропущено')));

  // Night 3: kill Gleb -> Day 3 skip -> Night 4: kill Dima -> remaining in-game players: Vika (mafia) vs Anya (civilian) = 1 vs 1 -> Mafia win hint!
  // Host (Boris) must NOT skew the balance hint.
  game = setNightChoice(game, 'mafia_shot', gleb.id);
  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === gleb.id)?.alive, false);

  game = resolveDayVote(game, null);
  game = setNightChoice(game, 'mafia_shot', dima.id);
  game = resolveNightToDay(game);
  assert.equal(game.players.find((p) => p.id === dima.id)?.alive, false);
  assert.ok(getBalanceHint(game)?.includes('мафия'));
});
