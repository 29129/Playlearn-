import { stationsFor } from './mechanics.js';
import * as THREE from 'three';

const SIZE = 9;
const REACH = 1.85;
const COLORS = [0x79efb7, 0x78caff, 0xffca77, 0xd6afff];
const mapCoordinate = coordinate => (50 + coordinate / SIZE * 43) + '%';
const POSITIONS = [[-4.7, -4.4], [4.7, -4.4], [-4.7, 3.6], [4.7, 3.6]];
const THEMES = {
 forest: { sky: 0x234654, ground: 0x487c55, edge: 0x243d3a, path: 0xaaa47f },
 city: { sky: 0x374c69, ground: 0x586c82, edge: 0x303e56, path: 0x859aab },
 space: { sky: 0x1e2248, ground: 0x56517c, edge: 0x302944, path: 0x877f9f },
 lab: { sky: 0x214a53, ground: 0x487779, edge: 0x274549, path: 0x83a4a1 }
};

export function createWorld(view, radar, { onNearby, onSelect }) {
 const markers = POSITIONS.map(([x, z], index) => {
  const marker = document.createElement('span');
  marker.textContent = String(index + 1);
  marker.style.left = mapCoordinate(x);
  marker.style.top = mapCoordinate(z);
  return marker;
 });
 const position = document.createElement('i');
 radar.replaceChildren(...markers, position);

 const renderer = new THREE.WebGLRenderer({ antialias: true });
 renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
 renderer.shadowMap.enabled = true;
 renderer.shadowMap.type = THREE.PCFSoftShadowMap;
 view.append(renderer.domElement);
 const scene = new THREE.Scene();
 const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 90);
 const cameraTarget = new THREE.Vector3();
 const ray = new THREE.Raycaster();
 const pointer = new THREE.Vector2();
 const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
 scene.add(new THREE.HemisphereLight(0xd9efff, 0x66756a, 2));
 const sun = new THREE.DirectionalLight(0xffebc3, 2.7);
 sun.position.set(-7, 14, 7);
 sun.castShadow = true;
 sun.shadow.mapSize.set(1024, 1024);
 Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13 });
 sun.shadow.normalBias = 0.04;
 scene.add(sun);

 let level, avatar, body, feet, trail, stations, scenery, materials;
 let nearby = -1, target = -1, lastTime = 0, time = 0, stride = 0, pulse = 0;
 let dx = 0, dz = 0, routeProgress = 0, burst;
 let rule, stops, carried, bench, trial;

 const observer = new ResizeObserver(() => {
  const { clientWidth: width, clientHeight: height } = view;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
 });
 observer.observe(view);

 function surface(color) {
  if (!materials.has(color)) {
   materials.set(color, new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.86 }));
  }
  return materials.get(color);
 }

 function mesh(parent, geometry, color, x, y, z) {
  const object = new THREE.Mesh(geometry, surface(color));
  object.position.set(x, y, z);
  object.castShadow = y > 0.12;
  object.receiveShadow = true;
  parent.add(object);
  return object;
 }

 function box(parent, w, h, d, color, x, y, z) {
  return mesh(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z);
 }

 function cylinder(parent, top, bottom, h, sides, color, x, y, z) {
  return mesh(parent, new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y, z);
 }

 function group(parent, x = 0, z = 0) {
  const object = new THREE.Group();
  object.position.set(x, 0, z);
  parent.add(object);
  return object;
 }

 function tree(parent, variation) {
  cylinder(parent, .12, .20, 1, 5, 0x614835, 0, .5, 0);
  cylinder(parent, 0, .75, 1.4, 6, [0x285e46, 0x307858, 0x458b51][variation % 3], 0, 1.24, 0);
  cylinder(parent, 0, .52, 1.1, 6, 0x6ba65d, 0, 1.95, 0);
 }

 function deer(parent) {
  box(parent, .42, .38, .76, 0xca9a66, 0, .55, 0);
  box(parent, .27, .32, .35, 0xe6ba87, 0, .75, .42);
  for (const x of [-.15, .15]) {
   for (const z of [-.25, .25]) box(parent, .09, .38, .09, 0x8c6653, x, .23, z);
   cylinder(parent, 0, .085, .28, 4, 0xf0c99b, x, 1, .41);
  }
 }

 function prop(theme, parent, variation) {
  const color = COLORS[variation % COLORS.length];
  if (theme === 'forest') {
   if (rule && variation % 6 === 1) deer(parent);
   else tree(parent, variation);
  } else if (theme === 'city' && rule && variation % 3 === 0) {
   box(parent, .95, 1.55, .75, 0x283a48, 0, .78, 0);
   for (let index = 0; index < 4; index++) {
    const y = .28 + index * .31;
    box(parent, .8, .22, .045, 0x6b8598, 0, y, .39);
    box(parent, .08, .065, .045, 0x87ffb9, .25, y, .42);
   }
   const cable = mesh(parent, new THREE.TorusGeometry(.22, .025, 6, 12, Math.PI), 0xf8b66c, .44, .35, .15);
   cable.rotation.y = Math.PI / 2;
  } else if (theme === 'city') {
   const h = 1.1 + variation % 5 * .55;
   box(parent, 1, h, .85, 0x536683, 0, h / 2, 0);
   box(parent, 1.08, .11, .92, color, 0, h, 0);
   for (let y = .55; y < h - .12; y += .44) {
    for (const x of [-.24, .24]) box(parent, .19, .16, .03, 0xd5edf3, x, y, .43);
   }
  } else if (theme === 'space' && rule && variation === 5) {
   const planet = mesh(parent, new THREE.IcosahedronGeometry(1.1, 1), 0xad97fa, 0, 2.05, 0);
   const rings = mesh(planet, new THREE.TorusGeometry(1.55, .052, 5, 28), 0xbad3ff, 0, 0, 0);
   rings.rotation.set(1.13, -.37, .3);
  } else if (theme === 'space') {
   const crystal = cylinder(parent, 0, .52, 1.1 + variation % 4 * .22, 5, color, 0, .72, 0);
   crystal.rotation.z = variation % 2 ? .24 : -.18;
   mesh(parent, new THREE.DodecahedronGeometry(.54, 0), 0x403c63, 0, .19, 0);
  } else {
   box(parent, .94, .29, .82, 0x2a4249, 0, .15, 0);
   cylinder(parent, .23, .32, .76, 8, color, 0, .58, 0);
   cylinder(parent, .28, .28, .12, 8, 0xdef5e9, 0, 1, 0);
  }
 }

 function themedObject(parent, kind, color) {
  const object = group(parent);
  if (kind === 'seed') {
   cylinder(object, .3, .21, .34, 6, 0xb67a53, 0, .17, 0);
   cylinder(object, .045, .05, .51, 5, 0x6ab87a, 0, .52, 0);
   for (const side of [-1, 1]) {
    const leaf = mesh(object, new THREE.IcosahedronGeometry(.24, 0), 0x9dec8e, side * .16, .69, 0);
    leaf.scale.set(1.15, .34, .55);
    leaf.rotation.z = side * .45;
   }
  } else if (kind === 'water' || kind === 'specimen') {
   cylinder(object, .24, .24, .6, 7, kind === 'water' ? 0x67d5fa : 0x9edeb2, 0, .35, 0);
   cylinder(object, .27, .27, .12, 7, 0x385568, 0, .68, 0);
   box(object, .27, .17, .035, 0xe0f6e7, 0, .39, .23);
  } else if (kind === 'drive') {
   box(object, .62, .4, .54, 0x263842, 0, .27, 0);
   box(object, .42, .075, .03, 0xc4dcec, 0, .31, .276);
   box(object, .12, .05, .03, 0x89faa7, .16, .18, .276);
  } else if (kind === 'battery') {
   box(object, .56, .55, .45, color, 0, .29, 0);
   for (const x of [-.14, .14]) box(object, .1, .09, .1, 0xc3d5da, x, .6, 0);
   box(object, .13, .24, .025, 0x273a43, 0, .29, .23);
  } else if (kind === 'satellite') {
   box(object, .32, .48, .35, 0xe4bf7a, 0, .34, 0);
   box(object, 1.33, .06, .07, 0x9fcce3, 0, .36, 0);
   for (const x of [-.45, .45]) {
    box(object, .45, .09, .4, 0x597fe4, x, .36, 0);
    for (const z of [-.12, 0, .12]) box(object, .43, .018, .025, 0x91bafd, x, .415, z);
   }
   cylinder(object, .21, .07, .16, 8, 0xe0edf0, 0, .65, 0);
  } else {
   const rim = mesh(object, new THREE.TorusGeometry(.22, .095, 5, 12), color, 0, .38, 0);
   for (let i = 0; i < 8; i++) {
    const angle = Math.PI * i / 4;
    const tooth = box(rim, .115, .13, .14, color, Math.cos(angle) * .31, Math.sin(angle) * .31, 0);
    tooth.rotation.z = angle;
   }
  }
  return object;
 }

 function buildBench(station, goal) {
  const root = group(station, 1.5, .4);
  const track = box(root, 3.05, .09, .53, 0x536d79, 1.525, .15, 0);
  const wheelTrack = box(root, 3.05, .035, .25, 0x96cacc, 1.525, .21, 0);
  const start = 3.05 * (goal.min - .45) / 30;
  const end = 3.05 * Math.min(30, goal.max + .45) / 30;
  box(root, end - start, .036, .52, 0x82efa0, (start + end) / 2, .23, 0);
  for (let step = 1; step <= 6; step++) {
   box(root, .015, .042, .5, 0xbbd7d9, 3.05 * step / 6, .228, 0);
  }
  const ramp = box(root, 1, .09, .53, 0x98bbd8, 0, .2, 0);
  const cart = group(root);
  box(cart, .25, .16, .36, 0xffbe62, 0, .18, 0);
  for (const x of [-.095, .095]) for (const z of [-.18, .18]) {
   const wheel = cylinder(cart, .059, .059, .035, 8, 0x1b2935, x, .075, z);
   wheel.rotation.x = Math.PI / 2;
  }
  return { cart, ramp, track, wheelTrack };
 }

 function setBench(height, resistance) {
  const rise = .38 * height;
  const rampLength = 1.36;
  bench.ramp.scale.x = Math.hypot(rampLength, rise);
  bench.ramp.rotation.z = -Math.atan2(rise, rampLength);
  bench.ramp.position.set(-rampLength / 2, .22 + rise / 2, 0);
  bench.track.material = surface([0x536d79, 0x68747d, 0x896e64][resistance - 1]);
  bench.wheelTrack.material = surface([0x96cacc, 0x96afb3, 0xb3957b][resistance - 1]);
  bench.cart.position.set(-rampLength, .23 + rise, 0);
  return rise;
 }

 function animateTrial(delta) {
  if (!trial) return;
  trial.elapsed += delta;
  const progress = Math.min(1, trial.elapsed / 1.35);
  const slope = Math.min(1, progress / .34);
  if (slope < 1) {
   bench.cart.position.set(-1.36 * (1 - slope ** 2), .23 + trial.rise * (1 - slope ** 2), 0);
  } else {
   const flat = (progress - .34) / .66;
   bench.cart.position.set(trial.distance / 30 * 3.05 * (1 - (1 - flat) ** 2), .23, 0);
  }
  if (progress === 1) {
   const done = trial.done;
   trial = null;
   done();
  }
 }

 function label(number) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#14262d';
  ctx.beginPath();
  ctx.arc(48, 48, 40, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f0ffe8';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#f0ffe8';
  ctx.font = 'bold 51px system-ui';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(number, 48, 48);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false }));
  sprite.position.y = 2.48;
  sprite.scale.set(1, 1, 1);
  return sprite;
 }

 function build(game) {
  if (level) {
   level.traverse(object => {
    object.geometry?.dispose();
    if (object.isSprite) {
     object.material.map.dispose();
     object.material.dispose();
    }
   });
   for (const material of materials.values()) material.dispose();
   scene.remove(level);
  }
  materials = new Map();
  level = group(scene);
  nearby = target = -1;
  dx = dz = stride = pulse = routeProgress = 0;
  rule = game.mechanic;
  stops = stationsFor(game);
  bench = trial = carried = null;
  markers.forEach((marker, index) => { marker.hidden = rule?.type === 'experiment' && index !== 0; });
  const theme = THEMES[game.theme];
  scene.background = new THREE.Color(theme.sky);
  scene.fog = new THREE.Fog(theme.sky, 25, 59);
  box(level, 18.6, 1.4, 18.6, theme.edge, 0, -.82, 0);
  box(level, 18.15, .2, 18.15, theme.ground, 0, -.1, 0);
  box(level, 12.7, .025, 1.16, theme.path, 0, .015, -4.4);
  box(level, 12.7, .025, 1.16, theme.path, 0, .015, 3.6);
  for (const x of [-4.7, 0, 4.7]) box(level, .96, .024, 11.6, theme.path, x, .016, -.4);

  for (let i = 0; i < 13; i++) {
   const x = -8.1 + i * 1.35;
   const back = group(level, x, -7.65 - Math.sin(i * 2) * .46);
   back.scale.setScalar(.75 + (i % 4) * .14);
   prop(game.theme, back, i);
   if (i % 2 === 0) {
    prop(game.theme, group(level, -8, -6 + i), i + 2);
    prop(game.theme, group(level, 8, -6 + i), i + 4);
   }
  }
  for (let i = 0; i < 24; i++) {
   const rock = mesh(level, new THREE.DodecahedronGeometry(.17 + i % 3 * .08, 0), theme.edge,
    Math.cos(i * 2.4) * 7.6, .14, Math.sin(i * 2.4) * 7.3);
   rock.rotation.y = i;
  }

  scenery = rule ? [] : Array.from({ length: 3 }, (_, metric) => Array.from({ length: 5 }, (_, index) => {
   const x = (metric - 1) * 2.55 + (index % 2 ? .72 : -.72);
   const object = group(level, x, -2.4 + index * .93);
   object.scale.setScalar(.69);
   if (game.theme === 'forest' && /agua|humedal|riego/i.test(game.metrics[metric].name)) {
    cylinder(object, .68, .74, .14, 9, 0x366968, 0, .055, 0);
    cylinder(object, .55, .57, .07, 9, 0x70d3ed, 0, .15, 0);
   } else if (game.theme === 'forest' && /herb[ií]v|animal|fauna/i.test(game.metrics[metric].name)) {
    deer(object);
    object.rotation.y = index * .86;
   } else {
    prop(game.theme, object, metric + index);
   }
   return object;
  }));

  stations = POSITIONS.slice(0, rule?.type === 'experiment' ? 1 : 4).map(([x, z], index) => {
   const station = group(level, x, z);
   const color = COLORS[index];
   cylinder(station, 1.3, 1.4, .22, 8, theme.edge, 0, .11, 0);
   cylinder(station, 1.19, 1.24, .11, 8, color, 0, .24, 0);
   cylinder(station, .37, .51, .7, 6, theme.edge, 0, .63, 0);
   const stop = rule?.type === 'delivery' ? stops[index] : null;
   let beacon;
   if (rule?.type === 'experiment') {
    bench = buildBench(station, rule);
    setBench(1, 1);
    beacon = mesh(station, new THREE.OctahedronGeometry(.32), color, 0, 1.38, 0);
   } else if (stop) {
    beacon = stop.pickup ? themedObject(station, stop.kind, color) : group(station);
    if (!stop.pickup) {
     box(beacon, .72, .21, .68, 0x304858, 0, -.13, 0);
     const sockets = mesh(beacon, new THREE.TorusGeometry(.23, .04, 5, 14), color, 0, 0, 0);
     sockets.rotation.x = -Math.PI / 2;
     const installed = themedObject(beacon, stop.kind, color);
     installed.visible = false;
     beacon.userData.installed = installed;
    }
   } else {
    beacon = mesh(station, new THREE.OctahedronGeometry(.5), color, 0, 1.38, 0);
   }
   const ring = mesh(station, new THREE.TorusGeometry(1.45, .052, 6, 32), color, 0, .12, 0);
   ring.rotation.x = -Math.PI / 2;
   station.add(label(index + 1));
   return { station, beacon, ring, active: false };
  });

  avatar = group(level, 0, 5.9);
  body = group(avatar);
  box(body, .55, .57, .38, 0xf38858, 0, .67, 0);
  box(body, .48, .39, .36, 0x2b5363, 0, .68, -.34);
  mesh(body, new THREE.IcosahedronGeometry(.33, 1), 0xffe1a2, 0, 1.14, 0);
  box(body, .42, .14, .16, 0x25434f, 0, 1.14, .27);
  feet = [-.16, .16].map(x => box(body, .19, .35, .26, 0xe9f4db, x, .2, 0));
  trail = mesh(body, new THREE.OctahedronGeometry(.22), 0xffe496, 0, 1.79, 0);
  trail.visible = false;
  if (rule?.type === 'delivery') {
   carried = rule.jobs.map((job, i) => {
    const item = themedObject(body, job.kind, COLORS[i * 2]);
    item.position.set(.27, .57, .43);
    item.scale.setScalar(.65);
    item.visible = false;
    return item;
   });
  }
  burst = Array.from({ length: 12 }, (_, index) =>
   mesh(level, new THREE.OctahedronGeometry(.075), COLORS[index % 4], 0, 0, 0));
  burst.forEach(particle => { particle.visible = false; });
  cameraTarget.copy(avatar.position);
  updateCamera(1);
  updateRadar();
 }

 function updateRadar() {
  position.style.left = mapCoordinate(avatar.position.x);
  position.style.top = mapCoordinate(avatar.position.z);
 }

 function sync(values, progress, nextStation, routeLength) {
  scenery.forEach((objects, metric) => objects.forEach((object, index) => {
   object.visible = values[metric] >= (index + 1) * 17;
  }));
  routeProgress = progress;
  trail.visible = progress > 0 && progress < routeLength;
  target = nextStation ?? -1;
  markers.forEach((marker, index) => marker.classList.toggle('is-target', index === target));
 }

 function updateCamera(blend) {
  cameraTarget.lerp(avatar.position, blend);
  const distance = camera.aspect < .85 ? 1.25 : 1;
  camera.position.set(cameraTarget.x * .63, 11 * distance, cameraTarget.z * .63 + 11 * distance);
  camera.lookAt(cameraTarget.x * .63, 0, cameraTarget.z * .63 - .7);
 }

 function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, .05);
  lastTime = now;
  time += dt;
  if (!avatar) return;
  const moving = dx !== 0 || dz !== 0;
  const motion = !reducedMotion.matches;
  if (moving) {
   const length = Math.hypot(dx, dz);
   const x = avatar.position.x + dx / length * dt * 5.8;
   const z = avatar.position.z + dz / length * dt * 5.8;
   avatar.position.x = THREE.MathUtils.clamp(x, -SIZE + .44, SIZE - .44);
   avatar.position.z = THREE.MathUtils.clamp(z, -SIZE + .44, SIZE - .44);
   avatar.rotation.y = Math.atan2(dx, dz);
   if (motion) stride += dt * 14;
  }
  body.position.y = moving && motion ? Math.abs(Math.sin(stride)) * .14 : 0;
  feet.forEach((foot, i) => { foot.position.z = moving && motion ? Math.sin(stride + i * Math.PI) * .15 : 0; });
  trail.rotation.y = motion ? time * 2 + routeProgress : 0;
  const close = stations.findIndex(({ station }) =>
   station.position.distanceToSquared(avatar.position) <= REACH ** 2);
  if (nearby !== close) {
   nearby = close;
   onNearby(nearby);
  }
  stations.forEach(({ ring, beacon, active }, index) => {
   ring.visible = index === nearby || index === target || active;
   ring.scale.setScalar(index === target && motion ? 1 + .06 * Math.sin(time * 5) : 1);
   const anchored = rule?.type === 'delivery' && !stops[index].pickup;
   beacon.rotation.y = motion && !anchored ? time * (active ? 2.5 : .7) + index : 0;
   beacon.position.y = 1.04 + (motion && !anchored ? .13 * Math.sin(time * 2.6 + index) : 0)
    + (rule?.type === 'delivery' ? 0 : .33);
  });
  if (pulse > 0) {
   pulse = Math.max(0, pulse - dt);
   burst.forEach((particle, i) => {
    const spread = (1 - pulse) * 2.15;
    particle.position.set(particle.userData.x + Math.cos(i * Math.PI / 6) * spread,
     .3 + Math.sin((1 - pulse) * Math.PI) * 1.7, particle.userData.z + Math.sin(i * Math.PI / 6) * spread);
    particle.visible = pulse > 0 && motion;
   });
  }
  animateTrial(dt);
  if (moving) updateRadar();
  updateCamera(motion ? 1 - Math.exp(-dt * 6) : 1);
  renderer.render(scene, camera);
 }

 renderer.domElement.addEventListener('click', event => {
  if (!stations) return;
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set((event.clientX - rect.left) / rect.width * 2 - 1, 1 - (event.clientY - rect.top) / rect.height * 2);
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(stations.map(item => item.station), true)[0];
  if (!hit) return;
  let object = hit.object;
  while (object.parent !== level) object = object.parent;
  onSelect(stations.findIndex(item => item.station === object));
 });
 requestAnimationFrame(animate);

 return {
  build, sync,
  syncMechanic(state) {
   if (rule.type === 'experiment') {
    target = 0;
    markers[0].classList.add('is-target');
    return;
   }
   stops.forEach(({ jobIndex, pickup }, index) => {
    const delivered = state.delivered.includes(jobIndex);
    const { beacon } = stations[index];
    if (pickup) beacon.visible = state.held !== jobIndex && !delivered;
    else beacon.userData.installed.visible = delivered;
    markers[index].classList.toggle('is-target', !delivered && pickup === (state.held === null));
   });
   carried.forEach((item, index) => { item.visible = state.held === index; });
  },
  runTrial({ height, resistance, distance }, done) {
   const rise = setBench(height, resistance);
   trial = { rise, distance, done, elapsed: 0 };
   if (reducedMotion.matches) animateTrial(1.35);
  },
  move(x, z) { dx = x; dz = z; },
  activate(index) {
   const item = stations[index];
   item.active = true;
   pulse = 1;
   burst.forEach(particle => {
    particle.userData.x = item.station.position.x;
    particle.userData.z = item.station.position.z;
   });
  }
 };
}
