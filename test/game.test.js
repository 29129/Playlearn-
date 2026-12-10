import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction, initialState, missionComplete, validateGame} from '../lib/game.js';
const game={title:'Test',mission:'Objetivo',lesson:'Concepto',theme:'lab',turns:4,metrics:[{name:'A',initial:0,target:50,direction:'min'},{name:'B',initial:0,target:40,direction:'min'},{name:'C',initial:100,target:60,direction:'max'}],actions:Array.from({length:4},()=>({name:'Acción',description:'Efecto',explanation:'Causa',effects:[20,20,-20]}))};
test('accepts a solvable mission',()=>assert.equal(validateGame(game),true));
test('rejects impossible mission',()=>assert.equal(validateGame({...game,actions:game.actions.map(a=>({...a,effects:[0,0,0]}))}),false));
test('rejects invalid data',()=>assert.equal(validateGame({...game,turns:999}),false));

test('route advances only at the expected station and participates in victory', () => {
 const routed = {...game, route: [
  {station: 1, instruction: 'Recoge la muestra', result: 'Muestra recogida'},
  {station: 0, instruction: 'Entrega la muestra', result: 'Análisis terminado'}
 ]};
 assert.equal(validateGame(routed), true);
 let state = initialState(routed);
 for (let i = 0; i < 3; i++) state = applyAction(routed, state, 0);
 assert.equal(state.progress, 0);
 assert.equal(missionComplete(routed, state), false);
 state = applyAction(routed, applyAction(routed, state, 1), 0);
 assert.equal(missionComplete(routed, state), true);
 assert.equal(validateGame({...routed, route: [routed.route[0], routed.route[0]]}), false);
});

test('solver accounts for turns spent on route steps', () => {
 const routed = {...game, actions: game.actions.map((action, index) =>
  index === 0 ? action : {...action, effects: [0, 0, 0]}
 ), route: [
  {station: 1, instruction: 'Recoge la muestra', result: 'Muestra recogida'},
  {station: 2, instruction: 'Entrega la muestra', result: 'Análisis terminado'}
 ]};
 assert.equal(validateGame(routed), false);
 assert.equal(validateGame({...routed, turns: 5}), true);
});
