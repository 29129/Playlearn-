import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGame} from '../lib/game.js';
const game={title:'Test',mission:'Objetivo',lesson:'Concepto',theme:'lab',turns:4,metrics:[{name:'A',initial:0,target:50,direction:'min'},{name:'B',initial:0,target:40,direction:'min'},{name:'C',initial:100,target:60,direction:'max'}],actions:Array.from({length:4},()=>({name:'Acción',description:'Efecto',explanation:'Causa',effects:[20,20,-20]}))};
test('accepts a solvable mission',()=>assert.equal(validateGame(game),true));
test('rejects impossible mission',()=>assert.equal(validateGame({...game,actions:game.actions.map(a=>({...a,effects:[0,0,0]}))}),false));
test('rejects invalid data',()=>assert.equal(validateGame({...game,turns:999}),false));
