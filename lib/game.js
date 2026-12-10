import { validateMechanic } from './mechanics.js';

const str = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const int = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export function initialState(game) {
 return { values: game.metrics.map(metric => metric.initial), progress: 0, turns: 0 };
}

export function meetsTarget(metric, value) {
 return metric.direction === 'min' ? value >= metric.target : value <= metric.target;
}

export function missionComplete(game, state) {
 return state.progress === (game.route?.length ?? 0)
  && game.metrics.every((metric, i) => meetsTarget(metric, state.values[i]));
}

export function applyAction(game, state, actionIndex) {
 const action = game.actions[actionIndex];
 const advancesRoute = game.route?.[state.progress]?.station === actionIndex;
 return {
  values: state.values.map((value, i) => Math.max(0, Math.min(100, value + action.effects[i]))),
  progress: state.progress + Number(advancesRoute),
  turns: state.turns + 1
 };
}

export function validateGame(game) {
 if (!game || !str(game.title, 100) || !str(game.mission, 500) || !str(game.lesson, 500)
  || !['forest', 'city', 'space', 'lab'].includes(game.theme)) return false;
 if (game.mechanic !== undefined) {
  return game.route === undefined && game.actions === undefined && game.metrics === undefined
   && validateMechanic(game);
 }
 if (!int(game.turns, 4, 8)) return false;
 if (!Array.isArray(game.metrics) || game.metrics.length !== 3 || !game.metrics.every(metric =>
  metric && str(metric.name, 35) && int(metric.initial, 0, 100) && int(metric.target, 0, 100)
  && ['min', 'max'].includes(metric.direction))) return false;
 if (!Array.isArray(game.actions) || game.actions.length !== 4 || !game.actions.every(action =>
  action && str(action.name, 60) && str(action.description, 180) && str(action.explanation, 300)
  && Array.isArray(action.effects) && action.effects.length === 3
  && action.effects.every(value => int(value, -30, 30)))) return false;
 if (game.route !== undefined) {
  if (!Array.isArray(game.route) || !int(game.route.length, 2, 4) || !game.route.every(step =>
   step && int(step.station, 0, 3) && str(step.instruction, 110) && str(step.result, 100))) return false;
  if (new Set(game.route.map(step => step.station)).size !== game.route.length) return false;
 }

 const initial = initialState(game);
 if (missionComplete(game, initial)) return false;
 let states = [initial];
 for (let turn = 1; turn <= game.turns; turn++) {
  const next = new Map();
  for (const state of states) {
   for (let index = 0; index < game.actions.length; index++) {
    const candidate = applyAction(game, state, index);
    if (missionComplete(game, candidate)) return turn > 1;
    next.set([candidate.progress, ...candidate.values].join(','), candidate);
   }
  }
  states = [...next.values()];
 }
 return false;
}
