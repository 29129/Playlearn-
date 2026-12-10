import { applyAction, initialState, meetsTarget, missionComplete, validateGame } from './lib/game.js';
import { demo } from './lib/demo.js';
import { createWorld } from './lib/world.js';

const $ = id => document.getElementById(id);
const gamePanel = document.querySelector('.game');
const movement = $('movement');
const touchButtons = [...movement.querySelectorAll('button')];
const result = $('result');
const directions = {
 up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0]
};
const movementKeys = {
 w: 'up', arrowup: 'up', s: 'down', arrowdown: 'down',
 a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right'
};
const stationColors = ['#79efb7', '#78caff', '#ffca77', '#d6afff'];
const heldKeys = new Map();
const heldPointers = new Map();

let game, state, world;
let nearby = -1;
let finished = false;
let missionRevision = 0;

function updateMovement() {
 const pressed = new Set([...heldKeys.values(), ...heldPointers.values()]);
 let x = 0;
 let z = 0;
 for (const direction of pressed) {
  x += directions[direction][0];
  z += directions[direction][1];
 }
 for (const button of touchButtons) {
  button.classList.toggle('is-pressed', pressed.has(button.dataset.direction));
 }
 world?.move(x, z);
}

function clearMovement() {
 heldKeys.clear();
 heldPointers.clear();
 updateMovement();
}

function showInteraction() {
 const button = $('interact');
 button.disabled = finished || nearby < 0;
 button.textContent = finished ? 'Misión finalizada'
  : nearby < 0 ? 'Acércate a una estación' : game.actions[nearby].name;
}

function showStats() {
 $('stats').replaceChildren(...game.metrics.map((metric, index) => {
  const value = state.values[index];
  const card = document.createElement('div');
  card.className = 'stat';
  card.classList.toggle('is-met', meetsTarget(metric, value));
  const name = document.createElement('span');
  name.textContent = metric.name;
  const number = document.createElement('b');
  number.textContent = String(value);
  const progress = document.createElement('progress');
  progress.max = 100;
  progress.value = value;
  progress.setAttribute('aria-label', metric.name);
  const goal = document.createElement('span');
  goal.textContent = 'Meta ' + (metric.direction === 'min' ? '≥ ' : '≤ ') + metric.target;
  card.append(name, number, progress, goal);
  return card;
 }));
}

function showState() {
 const next = game.route?.[state.progress];
 $('turn').textContent = 'Turno ' + state.turns + ' / ' + game.turns;
 if (game.route) {
  $('route-count').textContent = state.progress + ' / ' + game.route.length;
  $('route-step').textContent = next
   ? 'Estación ' + (next.station + 1) + ' · ' + next.instruction
   : 'Ruta completa. Comprueba las metas del mundo.';
  $('route-cargo').textContent = state.progress ? game.route[state.progress - 1].result : '';
 }
 Array.from($('actions').children).forEach((item, index) => {
  item.toggleAttribute('data-next', next?.station === index);
  const action = item.querySelector('button');
  if (action) action.disabled = finished;
 });
 world?.sync(state.values, state.progress, next?.station, game.route?.length ?? 0);
 showInteraction();
 showStats();
}

function start(spec) {
 missionRevision++;
 game = spec;
 state = initialState(game);
 nearby = -1;
 finished = false;
 clearMovement();
 $('title').textContent = game.title;
 $('mission').textContent = game.mission;
 $('mission-mode').textContent = game === demo ? 'Misión de demostración' : 'Misión generada';
 $('route').hidden = !game.route;
 $('feedback').textContent = world
  ? 'Explora el mapa y acércate a una estación para actuar.'
  : 'Vista 3D no disponible. Usa el listado de estaciones para jugar.';
 $('actions').replaceChildren(...game.actions.map((action, index) => {
  const item = document.createElement('li');
  item.className = 'station';
  item.style.setProperty('--station-color', stationColors[index]);
  const number = document.createElement('span');
  number.className = 'station-number';
  number.textContent = String(index + 1);
  const text = document.createElement('div');
  const name = document.createElement(world ? 'strong' : 'button');
  name.textContent = action.name;
  if (!world) {
   name.type = 'button';
   name.onclick = () => interact(index);
  }
  const description = document.createElement('small');
  description.textContent = action.description;
  text.append(name, description);
  item.append(number, text);
  return item;
 }));
 world?.build(game);
 showState();
}

function interact(index = nearby) {
 if (finished || !game.actions[index]) return;
 if (world && nearby !== index) {
  $('feedback').textContent = 'Acércate a la estación ' + (index + 1) + ' para interactuar.';
  return;
 }
 const before = state;
 const action = game.actions[index];
 state = applyAction(game, state, index);
 world?.activate(index);
 const deltas = state.values.flatMap((value, i) => {
  const delta = value - before.values[i];
  return delta ? [game.metrics[i].name + ' ' + (delta > 0 ? '+' : '') + delta] : [];
 });
 const routeResult = state.progress > before.progress ? game.route[before.progress].result : null;
 $('feedback').textContent = [action.explanation, routeResult, ...deltas].filter(Boolean).join(' · ');
 const won = missionComplete(game, state);
 finished = won || state.turns === game.turns;
 showState();
 if (finished) {
  clearMovement();
  $('result-icon').textContent = won ? '✓' : '↻';
  $('result-turns').textContent = state.turns + ' / ' + game.turns + ' turnos';
  $('result-title').textContent = won ? '¡Misión completada!' : 'Se agotaron los turnos';
  $('result-lesson').textContent = won ? game.lesson : 'Revisa la ruta y las metas del mundo para probar otra estrategia.';
  result.returnValue = '';
  result.showModal();
 }
}

function inGame(event) {
 if (event.target.closest('input, textarea, select, [contenteditable]')) return false;
 const viewport = $('stage').getBoundingClientRect();
 return viewport.bottom > 0 && viewport.top < innerHeight;
}

document.addEventListener('keydown', event => {
 if (!world || finished || !inGame(event) || event.altKey || event.ctrlKey || event.metaKey) return;
 const key = event.key.toLowerCase();
 if (movementKeys[key]) {
  event.preventDefault();
  heldKeys.set(key, movementKeys[key]);
  updateMovement();
 } else if (key === 'e' && !event.repeat) {
  event.preventDefault();
  interact();
 }
});
document.addEventListener('keyup', event => {
 if (heldKeys.delete(event.key.toLowerCase())) updateMovement();
});
window.addEventListener('blur', clearMovement);
document.addEventListener('visibilitychange', () => {
 if (document.hidden) clearMovement();
});
document.addEventListener('focusin', event => {
 if (event.target.closest('input, textarea, select, [contenteditable]')) clearMovement();
});

for (const button of touchButtons) {
 button.addEventListener('pointerdown', event => {
  if (event.button !== 0 || finished) return;
  event.preventDefault();
  button.setPointerCapture(event.pointerId);
  heldPointers.set(event.pointerId, button.dataset.direction);
  updateMovement();
 });
 for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  button.addEventListener(type, event => {
   if (heldPointers.delete(event.pointerId)) updateMovement();
  });
 }
}

$('interact').onclick = () => interact();
$('reset').onclick = () => start(game);
result.addEventListener('close', () => {
 if (result.returnValue === 'retry') start(game);
 $('reset').focus({ preventScroll: true });
});

$('demo').onclick = () => {
 start(demo);
 $('status').textContent = 'Demo integrada cargada.';
 gamePanel.scrollIntoView({ block: 'start' });
};

$('file').onchange = async () => {
 const file = $('file').files[0];
 if (!file) return;
 if (file.size > 20000) {
  $('status').textContent = 'Máximo 20 KB de texto.';
  $('file').value = '';
  return;
 }
 try {
  const content = (await file.text()).slice(0, 12000);
  if ($('file').files[0] !== file) return;
  $('topic').value = content;
  $('status').textContent = 'Apuntes cargados.';
 } catch {
  $('status').textContent = 'No se pudo leer el archivo.';
 }
};

$('form').onsubmit = async event => {
 event.preventDefault();
 const topic = $('topic').value.trim();
 if (topic.length < 10) {
  $('status').textContent = 'Describe el tema con al menos 10 caracteres.';
  return;
 }
 const requestedDuring = missionRevision;
 const stateAtRequest = state;
 $('generate').disabled = true;
 $('status').textContent = 'Creando tu misión…';
 try {
  const response = await fetch('/api/generate', {
   method: 'POST',
   headers: { 'Content-Type': 'application/json' },
   body: JSON.stringify({ topic })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !validateGame(data?.game)) {
   throw Error(data?.error || 'No se pudo generar una misión jugable.');
  }
  if (missionRevision !== requestedDuring || state !== stateAtRequest || result.open) {
   // Keep the active mission if the player continued while generation was pending.
   const load = document.createElement('button');
   load.type = 'button';
   load.textContent = 'Jugar la misión generada';
   load.onclick = () => {
    start(data.game);
    $('status').textContent = 'Misión cargada.';
    gamePanel.scrollIntoView({ block: 'start' });
   };
   $('status').replaceChildren(load);
   return;
  }
  start(data.game);
  $('status').textContent = 'Misión generada y guardada en Supabase.';
  gamePanel.scrollIntoView({ block: 'start' });
 } catch (error) {
  $('status').textContent = error.message + ' Puedes jugar la demo.';
 } finally {
  $('generate').disabled = false;
 }
};

try {
 world = createWorld($('stage'), $('radar'), {
  onNearby(index) {
   nearby = index;
   showInteraction();
  },
  onSelect: interact
 });
} catch {
 gamePanel.classList.add('no-webgl');
 $('stage').textContent = 'Vista 3D no disponible';
}
start(demo);
