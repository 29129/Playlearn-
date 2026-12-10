import test from 'node:test';
import assert from 'node:assert/strict';
import { validateGame } from '../lib/game.js';
import { deliverAt, newMechanicState, stationsFor, tryExperiment } from '../lib/mechanics.js';

const common = { title: 'Laboratorio', mission: 'Prueba un sistema.', lesson: 'Explicación causal.', theme: 'lab' };
const delivery = {
 ...common, turns: 6, mechanic: { type: 'delivery', jobs: [
  { kind: 'drive', item: 'Disco', pickup: 'Almacén', destination: 'Servidor', clue: 'Necesita memoria persistente.', effect: 'El servidor conserva los datos.' },
  { kind: 'battery', item: 'Batería', pickup: 'Taller', destination: 'Respaldo', clue: 'Necesita energía durante cortes.', effect: 'El respaldo suministra energía.' }
 ] }
};
const experiment = { ...common, turns: 3, mechanic: { type: 'experiment', min: 14, max: 16 } };

test('delivery preserves the load at the wrong destination and installs both objects to win', () => {
 assert.equal(validateGame(delivery), true);
 const initial = newMechanicState();
 assert.equal(deliverAt(delivery, initial, 1).state, initial);
 const loaded = deliverAt(delivery, initial, 0).state;
 assert.equal(loaded.held, 0);
 assert.equal(deliverAt(delivery, loaded, 2).state, loaded);
 const mistake = deliverAt(delivery, loaded, 3).state;
 assert.equal(mistake.held, 0);
 assert.equal(mistake.turns, 2);
 const first = deliverAt(delivery, mistake, 1).state;
 assert.deepEqual(first.delivered, [0]);
 assert.equal(first.held, null);
 assert.equal(deliverAt(delivery, first, 0).state, first);
 const second = deliverAt(delivery, deliverAt(delivery, first, 2).state, 3).state;
 assert.equal(second.won, true);
 assert.equal(second.turns, 5);
 assert.equal(stationsFor(delivery).length, 4);
});

test('returning a held object frees the slot, and used turns remain spent', () => {
 const loaded = deliverAt(delivery, newMechanicState(), 2).state;
 const returned = deliverAt(delivery, loaded, 2).state;
 assert.equal(returned.held, null);
 assert.equal(returned.turns, loaded.turns);
});

test('experiment measures a causal difference and stops at a successful target or the limit', () => {
 assert.equal(validateGame(experiment), true);
 assert.equal(stationsFor(experiment).length, 1);
 const initial = newMechanicState();
 assert.equal(tryExperiment(experiment, initial, 4, 2).state, initial);
 const overshoot = tryExperiment(experiment, initial, 3, 1);
 assert.equal(overshoot.trial.distance, 30);
 assert.equal(overshoot.state.won, false);
 const success = tryExperiment(experiment, overshoot.state, 3, 2).state;
 assert.equal(success.trials[1].distance, 15);
 assert.equal(success.won, true);
 const exhausted = { ...overshoot.state, turns: 3 };
 assert.equal(tryExperiment(experiment, exhausted, 3, 2).state, exhausted);
});

test('invalid object kinds, duplicate jobs, mixed formats and trivial or impossible bands are rejected', () => {
 const [first, second] = delivery.mechanic.jobs;
 for (const jobs of [[first, { ...second, kind: 'unknown' }], [first, first]]) {
  assert.equal(validateGame({ ...delivery, mechanic: { ...delivery.mechanic, jobs } }), false);
 }
 assert.equal(validateGame({ ...delivery, actions: [] }), false);
 for (const [min, max] of [[11, 13], [3, 30], [21, 20]]) {
  assert.equal(validateGame({ ...experiment, mechanic: { ...experiment.mechanic, min, max } }), false);
 }
});

test('delivery destinations can swap without breaking the object-to-destination rule', () => {
 const swapped = { ...delivery, title: 'Circuito' };
 assert.equal(stationsFor(swapped)[1].name, 'Respaldo');
 const loaded = deliverAt(swapped, newMechanicState(), 0).state;
 assert.equal(deliverAt(swapped, loaded, 1).state.held, 0);
 assert.deepEqual(deliverAt(swapped, loaded, 3).state.delivered, [0]);
});
