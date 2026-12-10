const text = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.length <= max;
const range = (value, min, max) => Number.isInteger(value) && value >= min && value <= max;

export const objectKinds = ['seed', 'water', 'specimen', 'drive', 'battery', 'gear', 'satellite'];
export const heights = [1, 2, 3];
export const surfaces = [
 { label: 'Lisa', resistance: 1 },
 { label: 'Intermedia', resistance: 2 },
 { label: 'Rugosa', resistance: 3 }
];

// Energy at the top is proportional to height. On the flat track, friction
// dissipates proportional energy per metre. The model uses relative units.
export function stoppingDistance(height, resistance) {
 return Math.round(10 * height / resistance);
}

export function validateMechanic(game) {
 const rule = game.mechanic;
 if (rule?.type === 'delivery') {
  return range(game.turns, 4, 8) && Array.isArray(rule.jobs) && rule.jobs.length === 2
   && rule.jobs.every(job => job && objectKinds.includes(job.kind) && text(job.item, 45)
    && text(job.pickup, 50) && text(job.destination, 50) && text(job.clue, 150) && text(job.effect, 180))
   && new Set(rule.jobs.map(job => job.item.trim().toLowerCase())).size === 2
   && new Set(rule.jobs.map(job => job.destination.trim().toLowerCase())).size === 2;
 }
 if (rule?.type === 'experiment') {
  if (!range(game.turns, 3, 6) || !range(rule.min, 3, 30) || !range(rule.max, rule.min, 30)) return false;
  const outcomes = heights.flatMap(height => surfaces.map(({ resistance }) => stoppingDistance(height, resistance)));
  const successes = outcomes.filter(distance => distance >= rule.min && distance <= rule.max);
  return successes.length > 0 && successes.length < outcomes.length;
 }
 return false;
}

// The receiving stations swap positions across missions, so their number
// is not a reliable shortcut for matching a component to a need.
function deliveryStops(game) {
 const alternate = game.title.trim().length % 2 === 0;
 return [
  { jobIndex: 0, pickup: true },
  { jobIndex: alternate ? 1 : 0, pickup: false },
  { jobIndex: 1, pickup: true },
  { jobIndex: alternate ? 0 : 1, pickup: false }
 ];
}

export function stationsFor(game) {
 const rule = game.mechanic;
 if (rule?.type === 'delivery') {
  return deliveryStops(game).map(stop => {
   const job = rule.jobs[stop.jobIndex];
   return {
    ...stop,
    kind: job.kind,
    name: stop.pickup ? job.pickup : job.destination,
    description: stop.pickup ? 'Recoge ' + job.item + '.' : job.clue
   };
  });
 }
 if (rule?.type === 'experiment') {
  return [{ name: 'Banco de pruebas', description: 'Ajusta la altura y la superficie antes de soltar el carro.' }];
 }
 return game.actions;
}

export function newMechanicState() {
 return { turns: 0, held: null, delivered: [], trials: [], won: false };
}

export function deliverAt(game, state, station) {
 if (state.won || state.turns >= game.turns || !range(station, 0, 3)) return { state };
 const { jobIndex: index, pickup } = deliveryStops(game)[station];
 const job = game.mechanic.jobs[index];
 if (state.delivered.includes(index)) return { state, feedback: 'Este encargo ya está completado.' };

 if (pickup) {
  if (state.held === index) {
   return { state: { ...state, held: null }, feedback: 'Devolviste ' + job.item + ' a su punto de recogida.' };
  }
  // Returning the carried object to its origin frees up the inventory.
  if (state.held !== null) {
   return { state, feedback: 'Solo puedes llevar un objeto. Regresa a su punto de recogida para soltarlo.' };
  }
  return {
   state: { ...state, held: index, turns: state.turns + 1 },
   feedback: 'Recogiste ' + job.item + '. Usa las pistas para encontrar dónde se necesita.'
  };
 }

 if (state.held === null) return { state, feedback: 'Tu inventario está vacío. Recoge un objeto primero.' };
 if (state.held !== index) {
  return {
   state: { ...state, turns: state.turns + 1 },
   feedback: 'Aquí no se puede usar ' + game.mechanic.jobs[state.held].item + '. ' + job.clue
  };
 }
 const delivered = [...state.delivered, index];
 return {
  state: { ...state, held: null, delivered, turns: state.turns + 1, won: delivered.length === 2 },
  feedback: job.effect
 };
}

export function tryExperiment(game, state, height, resistance) {
 if (state.won || state.turns >= game.turns || !heights.includes(height)
  || !surfaces.some(surface => surface.resistance === resistance)) return { state };

 const distance = stoppingDistance(height, resistance);
 const { min, max } = game.mechanic;
 const won = distance >= min && distance <= max;
 const feedback = won ? 'El carro se detuvo en la zona objetivo.'
  : distance < min ? 'Se detuvo antes de la meta. Más altura o menos rozamiento aumentan el recorrido.'
  : 'Sobrepasó la meta. Menos altura o más rozamiento reducen el recorrido.';
 const trial = { height, resistance, distance };
 return {
  state: { ...state, trials: [...state.trials, trial], turns: state.turns + 1, won },
  trial, feedback
 };
}
