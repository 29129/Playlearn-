import { applyAction, initialState, meetsTarget, missionComplete, validateGame } from './lib/game.js';
import { demo } from './lib/demo.js';
import { createWorld } from './lib/world.js';
import { deliverAt, newMechanicState, stationsFor, surfaces, tryExperiment } from './lib/mechanics.js';
import { MAX_PDF_BYTES, MAX_SOURCE_CHARS, MAX_TEXT_BYTES } from './lib/source-limits.js';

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

let game, state, world, stations, pdfFile;
let experimentOpen = false;
let trialRunning = false;
let nearby = -1;
let finished = false;
let missionRevision = 0;

 // Optional synthesized sound and visual feedback; no external assets.
 let audioEnabled = false, audioContext;
 const audioToggle = document.createElement('button');
 audioToggle.type = 'button';
 audioToggle.className = 'secondary playlearn-audio';
 audioToggle.setAttribute('aria-pressed', 'false');
 audioToggle.textContent = '♪ Sonido: no';
 const header = gamePanel.querySelector('.game-header');
 header.append(audioToggle);
 audioToggle.addEventListener('click', () => {
  if (audioEnabled) {
   audioEnabled = false;
   audioToggle.setAttribute('aria-pressed', 'false');
   audioToggle.textContent = '♪ Sonido: no';
   return;
  }
  try {
   const Context = window.AudioContext || window.webkitAudioContext;
   if (!Context) return;
   audioContext ??= new Context();
   audioContext.resume().catch(() => {});
   audioEnabled = true;
   audioToggle.setAttribute('aria-pressed', 'true');
   audioToggle.textContent = '♪ Sonido: sí';
   playCue('step');
  } catch { /* Sound must never block gameplay. */ }
 });
 function playCue(kind) {
  if (!audioEnabled || !audioContext) return;
  try {
   if (audioContext.state !== 'running') { audioContext.resume().catch(() => {}); return; }
   const notes = { step: [440, 587], good: [523, 659, 784], retry: [330, 247], win: [523, 659, 784, 1047] }[kind] || [440];
   const start = audioContext.currentTime;
   notes.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const t = start + index * .11;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(.0001, t);
    gain.gain.exponentialRampToValueAtTime(.085, t + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, t + .17);
    oscillator.connect(gain); gain.connect(audioContext.destination);
    oscillator.start(t); oscillator.stop(t + .18);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
   });
  } catch { /* Audio is optional. */ }
 }
 const polishStyle = document.createElement('style');
 polishStyle.textContent = `
 .game-header { flex-wrap: wrap; align-items: center; }
 .game-header > div { flex: 1 1 150px; }
 .game-header .playlearn-audio { font-size: .72rem; padding: 6px 9px; white-space: nowrap; }
 .feedback.pl-feedback-good { border-left: 3px solid #a8eab7; padding-left: 10px; color: #caffd7; }
 .feedback.pl-feedback-retry { border-left: 3px solid #ffca77; padding-left: 10px; color: #ffe1b7; }
 .feedback.pl-feedback-step { border-left: 3px solid #78caff; padding-left: 10px; }
 .result-content { position: relative; overflow: hidden; }
 #result[data-victory="true"] .result-icon { box-shadow: 0 0 38px #a8eab777; }
 #result[data-victory="true"] .result-content > :not(.pl-confetti) { position: relative; z-index: 1; }
 .pl-confetti { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
 .pl-confetti i { position: absolute; top: -12px; width: 7px; height: 12px; border-radius: 2px; animation: pl-fall 1.7s ease-in both; }
 @keyframes pl-fall { from { transform: translateY(-15px) rotate(0deg); opacity: 1; } to { transform: translateY(430px) rotate(530deg); opacity: 0; } }
 @media (prefers-reduced-motion: reduce) { .pl-confetti { display: none; } }
 `;
 document.head.append(polishStyle);
 function feedbackCue(kind) {
  const feedback = $('feedback');
  feedback.classList.remove('pl-feedback-good', 'pl-feedback-retry', 'pl-feedback-step');
  feedback.classList.add('pl-feedback-' + kind);
  playCue(kind);
 }
 function celebrate(won) {
  result.dataset.victory = String(won);
  result.querySelector('.pl-confetti')?.remove();
  playCue(won ? 'win' : 'retry');
  if (!won || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const confetti = document.createElement('div');
  confetti.className = 'pl-confetti';
  confetti.setAttribute('aria-hidden', 'true');
  const colors = ['#a8eab7', '#78caff', '#ffca77', '#d6afff'];
  for (let i = 0; i < 24; i++) {
   const piece = document.createElement('i');
   piece.style.left = (i * 37 % 100) + '%';
   piece.style.background = colors[i % colors.length];
   piece.style.animationDelay = (i % 7 * .08) + 's';
   confetti.append(piece);
  }
  result.querySelector('.result-content')?.prepend(confetti);
 }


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
  : nearby < 0 ? 'Acércate a una estación' : stations[nearby].name;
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
 const mechanic = game.mechanic;
 const next = game.route?.[state.progress];
 const experiment = mechanic?.type === 'experiment';
 $('turn').textContent = (experiment ? 'Ensayo ' : 'Turno ') + state.turns + ' / ' + game.turns;
 if (mechanic?.type === 'delivery') {
  $('route-count').textContent = state.delivered.length + ' / 2';
  $('route-step').textContent = 'Lee las pistas de las estaciones. Para devolver un objeto, acciona otra vez su punto de recogida.';
  $('route-cargo').textContent = state.held === null ? 'Inventario vacío' : 'En mano: ' + mechanic.jobs[state.held].item;
 } else if (game.route) {
  $('route-count').textContent = state.progress + ' / ' + game.route.length;
  $('route-step').textContent = next
   ? 'Estación ' + (next.station + 1) + ' · ' + next.instruction
   : 'Ruta completa. Comprueba las metas del mundo.';
  $('route-cargo').textContent = state.progress ? game.route[state.progress - 1].result : '';
 }
 if (experiment) {
  const nearBench = !world || nearby === 0;
  $('experiment').hidden = false;
  $('experiment-goal').textContent = 'Detén el carro entre ' + mechanic.min + ' y ' + mechanic.max
   + ' m simulados. Cambia una variable por ensayo para comparar resultados.'
   + (nearBench ? '' : ' Acércate al banco de pruebas para ensayar.');
  for (const id of ['ramp-height', 'track-surface', 'launch-trial']) {
   $(id).disabled = !experimentOpen || !nearBench || finished || trialRunning;
  }
  if ($('trial-log').childElementCount !== state.trials.length) {
   $('trial-log').replaceChildren(...state.trials.map(({ height, resistance, distance }) => {
    const row = document.createElement('li');
    row.textContent = 'Altura ' + height + ' · superficie ' + surfaces[resistance - 1].label.toLowerCase() + ' → ' + distance + ' m';
    return row;
   }));
  }
 }
 Array.from($('actions').children).forEach((item, index) => {
  item.toggleAttribute('data-next', next?.station === index);
  const action = item.querySelector('button');
  if (action) action.disabled = finished;
 });
 if (mechanic) {
  world?.syncMechanic(state);
 } else {
  world?.sync(state.values, state.progress, next?.station, game.route?.length ?? 0);
  showStats();
 }
 showInteraction();
}

function start(spec) {
 missionRevision++;
 $('feedback').classList.remove('pl-feedback-good', 'pl-feedback-retry', 'pl-feedback-step');
 game = spec;
 stations = stationsFor(game);
 state = game.mechanic ? newMechanicState() : initialState(game);
 experimentOpen = trialRunning = false;
 $('experiment').hidden = true;
 $('trial-log').replaceChildren();
 $('ramp-height').value = '1';
 $('track-surface').value = '1';
 $('stats').hidden = Boolean(game.mechanic);
 nearby = -1;
 finished = false;
 clearMovement();
 $('title').textContent = game.title;
 $('mission').textContent = game.mission;
 $('mission-mode').textContent = game === demo ? 'Misión de demostración' : 'Misión generada';
 $('route').hidden = !game.route && game.mechanic?.type !== 'delivery';
 $('route').querySelector('.eyebrow').textContent = game.mechanic?.type === 'delivery' ? 'Entregas' : 'Ruta de misión';
 $('feedback').textContent = world
  ? 'Explora el mapa y acércate a una estación para actuar.'
  : 'Vista 3D no disponible. Usa el listado de estaciones para jugar.';
 $('actions').replaceChildren(...stations.map((action, index) => {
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
 if (finished || !stations[index]) return;
 if (world && nearby !== index) {
  $('feedback').textContent = 'Acércate a la estación ' + (index + 1) + ' para interactuar.';
  return;
 }
 if (game.mechanic?.type === 'delivery') {
  const previous = state;
  const update = deliverAt(game, state, index);
  state = update.state;
  if (update.feedback) $('feedback').textContent = update.feedback;
  if (state.delivered.length > previous.delivered.length) { world?.activate(index); feedbackCue('good'); }
  else if (state.turns > previous.turns) feedbackCue(previous.held === null && state.held !== null ? 'step' : 'retry');
  updateResult();
  return;
 }
 if (game.mechanic?.type === 'experiment') {
  experimentOpen = true;
  showState();
  $('ramp-height').scrollIntoView({ block: 'nearest' });
  $('ramp-height').focus({ preventScroll: true });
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
 feedbackCue(routeResult ? 'good' : 'step');
 updateResult();
}

function updateResult() {
 const won = game.mechanic ? state.won : missionComplete(game, state);
 finished = won || state.turns === game.turns;
 showState();
 if (finished) {
  clearMovement();
  $('result-icon').textContent = won ? '✓' : '↻';
  $('result-turns').textContent = state.turns + ' / ' + game.turns + (game.mechanic?.type === 'experiment' ? ' ensayos' : ' turnos');
  $('result-title').textContent = won ? '¡Misión completada!'
   : game.mechanic?.type === 'experiment' ? 'Se agotaron los ensayos' : 'Se agotaron los turnos';
  $('result-lesson').textContent = game.mechanic
   ? $('feedback').textContent + ' ' + game.lesson
   : won ? game.lesson : 'Revisa la ruta y las metas del mundo para probar otra estrategia.';
  result.returnValue = '';
  result.showModal();
  celebrate(won);
 }
}

$('launch-trial').onclick = () => {
 if (finished || trialRunning || !experimentOpen || (world && nearby !== 0)) return;
 const update = tryExperiment(game, state, Number($('ramp-height').value), Number($('track-surface').value));
 if (!update.trial) return;
 const revision = missionRevision;
 state = update.state;
 $('feedback').textContent = update.trial.distance + ' m. ' + update.feedback;
 feedbackCue(state.won ? 'good' : 'retry');
 if (world) {
  trialRunning = true;
  world.runTrial(update.trial, () => {
   if (revision !== missionRevision) return;
   trialRunning = false;
   updateResult();
  });
  // The world can finish immediately when reduced motion is enabled.
  if (trialRunning) showState();
 } else {
  updateResult();
 }
};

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
 pdfFile = null;
 if (!file) {
  $('status').textContent = '';
  return;
 }
 const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name);
 if (file.size > (isPdf ? MAX_PDF_BYTES : MAX_TEXT_BYTES)) {
  $('status').textContent = isPdf ? 'Máximo 2 MiB por PDF.' : 'Máximo 20 KB de texto.';
  $('file').value = '';
  return;
 }
 if (isPdf) {
  pdfFile = file;
  $('status').textContent = 'PDF adjunto. Se extraerá el texto al generar la misión (máximo 20 páginas).';
  return;
 }
 if (!/\.(txt|md)$/i.test(file.name) && !['text/plain', 'text/markdown'].includes(file.type)) {
  $('status').textContent = 'Adjunta un PDF, TXT o Markdown.';
  $('file').value = '';
  return;
 }
 try {
  const content = (await file.text()).slice(0, MAX_SOURCE_CHARS);
  if ($('file').files[0] !== file) return;
  $('topic').value = content;
  $('status').textContent = 'Apuntes cargados.';
 } catch {
  $('status').textContent = 'No se pudo leer el archivo.';
 }
};

async function pdfAsBase64(file) {
 return new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result.split(',')[1]);
  reader.onerror = () => reject(Error('No se pudo leer el PDF.'));
  reader.readAsDataURL(file);
 });
}

$('form').onsubmit = async event => {
 event.preventDefault();
 const topic = $('topic').value.trim();
 const source = pdfFile;
 if (!source && topic.length < 10) {
  $('status').textContent = 'Describe el tema con al menos 10 caracteres o adjunta un PDF.';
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
   body: JSON.stringify(source ? { topic, pdf: await pdfAsBase64(source) } : { topic })
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !validateGame(data?.game)) {
   throw Error(data?.error || 'No se pudo generar una misión jugable.');
  }
  const savedMessage = data.sourceFormat === 'text'
   ? 'Misión guardada con el texto extraído. El almacenamiento aún no admite el PDF original.'
   : 'Misión generada y guardada en Supabase.';
  if (missionRevision !== requestedDuring || state !== stateAtRequest || result.open) {
   // Keep the active mission if the player continued while generation was pending.
   const load = document.createElement('button');
   load.type = 'button';
   load.textContent = 'Jugar la misión generada';
   load.onclick = () => {
    start(data.game);
    $('status').textContent = savedMessage;
    gamePanel.scrollIntoView({ block: 'start' });
   };
   $('status').replaceChildren(load);
   return;
  }
  start(data.game);
  $('status').textContent = savedMessage;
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
   if (game.mechanic?.type === 'experiment') showState();
   else showInteraction();
  },
  onSelect: interact
 });
} catch {
 gamePanel.classList.add('no-webgl');
 $('stage').textContent = 'Vista 3D no disponible';
}
start(demo);
