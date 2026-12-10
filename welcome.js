const welcome = document.querySelector('#welcome');
const app = document.querySelector('#playlearn-app');
const play = document.querySelector('#welcome-play');
const demo = document.querySelector('#welcome-demo');
const status = document.querySelector('#welcome-status');

let entering = false;
let stopScene;

async function enter(destination) {
 if (entering) return;
 entering = true;
 play.disabled = demo.disabled = true;
 status.textContent = '';
 stopScene?.();

 try {
  await import('./src.js');
 } catch {
  entering = false;
  play.disabled = demo.disabled = false;
  status.textContent = 'No se pudo abrir el juego. Inténtalo de nuevo.';
  return;
 }

 if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  welcome.classList.add('is-leaving');
  await new Promise(resolve => setTimeout(resolve, 240));
 }
 welcome.hidden = true;
 app.hidden = false;
 app.classList.add('is-entering');
 const target = document.querySelector(destination === 'demo' ? '#title' : '#creator-title');
 target.scrollIntoView({ block: 'start' });
 target.focus({ preventScroll: true });
}

play.addEventListener('click', () => enter('create'));
demo.addEventListener('click', () => enter('demo'));

requestAnimationFrame(() => {
 import('./lib/welcome-scene.js').then(({ mountWelcomeScene }) => {
  if (!entering) stopScene = mountWelcomeScene(document.querySelector('#welcome-scene'));
 }).catch(() => {
  // The illustrated background remains visible when WebGL or the scene is unavailable.
 });
});
