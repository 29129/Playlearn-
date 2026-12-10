import * as THREE from 'three';

const TAU = Math.PI * 2;

export function mountWelcomeScene(host) {
 const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
 renderer.setClearColor(0x000000, 0);
 renderer.toneMapping = THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure = 1.35;

 const scene = new THREE.Scene();
 const camera = new THREE.OrthographicCamera(-9, 9, 6, -6, .1, 80);
 camera.position.set(0, 9, 20);
 camera.lookAt(0, .8, 0);
 scene.add(new THREE.HemisphereLight(0xb6edff, 0x41375c, 2.1));
 const key = new THREE.DirectionalLight(0xffe5c0, 3.1);
 key.position.set(-6, 10, 5);
 scene.add(key);
 const rim = new THREE.DirectionalLight(0x9b91ff, 2.6);
 rim.position.set(6, 4, -9);
 scene.add(rim);

 const materials = new Map();
 const geometries = new Set();
 const facetedRock = new THREE.IcosahedronGeometry(1, 0);
 const moving = [];
 let seed = 143;
 function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
 }

 function surface(color, glow = false) {
  const id = color + ':' + glow;
  if (!materials.has(id)) {
   materials.set(id, new THREE.MeshStandardMaterial({
    color, flatShading: true, roughness: .83,
    emissive: glow ? color : 0, emissiveIntensity: glow ? .46 : 0
   }));
  }
  return materials.get(id);
 }

 function shape(parent, geometry, color, x, y, z, glow = false) {
  geometries.add(geometry);
  const item = new THREE.Mesh(geometry, surface(color, glow));
  item.position.set(x, y, z);
  parent.add(item);
  return item;
 }

 function box(parent, w, h, d, color, x, y, z, glow) {
  return shape(parent, new THREE.BoxGeometry(w, h, d), color, x, y, z, glow);
 }

 function cylinder(parent, top, base, height, sides, color, x, y, z, glow) {
  return shape(parent, new THREE.CylinderGeometry(top, base, height, sides), color, x, y, z, glow);
 }

 function rock(parent, color, x, y, z, scale, height, glow) {
  const item = shape(parent, facetedRock, color, x, y, z, glow);
  item.scale.set(scale, height, scale * .8);
  item.rotation.set(random(), random() * TAU, random());
  return item;
 }

 function float(parent, x, y, z, amplitude = .13) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  parent.add(group);
  moving.push({ group, y, amplitude, phase: random() * TAU });
  return group;
 }

 function island(x, y, z, radius, depth, top, edge) {
  const group = float(scene, x, y, z);
  const sides = 10;
  const geometry = new THREE.BufferGeometry();
  const vertices = [];
  const colors = [];
  const center = [0, .09, 0];
  const tip = [radius * .18, -depth, -.13];
  const upper = [];
  const lower = [];
  for (let i = 0; i < sides; i++) {
   const angle = i / sides * TAU;
   const r = radius * (.86 + random() * .22);
   upper.push([Math.cos(angle) * r, -.04, Math.sin(angle) * r * .83]);
   lower.push([Math.cos(angle + .14) * r * .81, -.45 - random() * .42, Math.sin(angle + .14) * r * .66]);
  }
  function face(a, b, c, shade) {
   vertices.push(...a, ...b, ...c);
   const color = new THREE.Color(shade).multiplyScalar(.75 + random() * .36);
   for (let k = 0; k < 3; k++) colors.push(color.r, color.g, color.b);
  }
  for (let i = 0; i < sides; i++) {
   const next = (i + 1) % sides;
   face(center, upper[next], upper[i], top);
   face(upper[i], upper[next], lower[i], edge);
   face(upper[next], lower[next], lower[i], edge);
   face(lower[i], lower[next], tip, edge);
  }
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  materials.set(geometry, material);
  geometries.add(geometry);
  group.add(new THREE.Mesh(geometry, material));
  return group;
 }

 const forest = island(-2.45, .2, 1.15, 3.05, 2.25, 0x69bf81, 0x265465);
 function pine(x, z, size, index) {
  cylinder(forest, .07 * size, .12 * size, .67 * size, 5, 0x665147, x, .33 * size, z);
  cylinder(forest, 0, .54 * size, 1.23 * size, 6, [0x23684e, 0x3b9e65, 0x4fb677][index % 3], x, .93 * size, z);
  cylinder(forest, 0, .38 * size, .98 * size, 6, 0x83cf82, x, 1.44 * size, z);
 }
 const grove = [[-1.8,.2],[-1.3,-.8],[-.7,-1.3],[.2,-1.45],[.92,-.88],[-1.23,.91],[1.56,.72],[-.64,.69],[.81,1.3]];
 grove.forEach(([x, z], i) => pine(x, z, .84 + random() * .7, i));
 const pond = cylinder(forest, .72, .72, .06, 10, 0x53e9db, .3, .065, .15, true);
 pond.scale.z = .68;
 rock(forest, 0x589e81, -2.1, .12, .12, .4, .31);
 rock(forest, 0x5aa58d, 1.55, .19, -.4, .5, .38);
 const waterfall = box(forest, .28, 1.45, .1, 0x64e8df, .5, -.65, 2.04, true);
 waterfall.rotation.x = -.16;

 const city = island(3.05, 1.35, -.9, 2.35, 1.8, 0x8b8ad9, 0x48487f);
 const blocks = [[-.98,.4,.98],[-.61,-.71,1.51],[.08,.13,2.36],[.87,-.45,1.81],[.91,.63,.83],[-.03,1.05,.54]];
 blocks.forEach(([x, z, height], i) => {
  box(city, .57, height, .57, i % 2 ? 0x6668a8 : 0x55549d, x, height / 2, z);
  box(city, .61, .08, .61, i % 2 ? 0x75e6f9 : 0xc2a7ff, x, height, z, true);
  for (let y = .24; y < height - .12; y += .27) {
   box(city, .35, .058, .012, 0x9ce1ff, x, y, z + .29, true);
  }
 });
 const aerial = cylinder(city, .02, .035, .63, 5, 0xb2f0ff, .08, 2.7, .13, true);
 aerial.rotation.z = -.12;
 rock(city, 0x987aff, 1.5, .23, .24, .22, .43, true);

 const lab = island(1.78, -1.42, 3.4, 1.95, 1.44, 0x5ebcbd, 0x235773);
 cylinder(lab, 1.04, 1.17, .2, 8, 0x438fa2, 0, .11, 0);
 const atom = float(lab, 0, 1.04, 0, .08);
 rock(atom, 0xffc480, 0, 0, 0, .26, .27, true);
 for (let i = 0; i < 3; i++) {
  const orbit = shape(atom, new THREE.TorusGeometry(.81, .017, 4, 36), 0xb4f8ff, 0, 0, 0, true);
  orbit.rotation.set(i % 2 ? .96 : 1.4, i * Math.PI / 3, i * .54);
  rock(orbit, 0x72eeff, .81, 0, 0, .09, .09, true);
 }
 rock(lab, 0x6bf4e5, -.88, .3, .45, .24, .49, true);
 rock(lab, 0x6bf4e5, .94, .19, -.27, .2, .32, true);

 const space = float(scene, .62, 4.12, -4.65, .17);
 const planet = shape(space, new THREE.IcosahedronGeometry(1.48, 2), 0xb7a2ff, 0, 0, 0);
 const rings = new THREE.Group();
 rings.rotation.set(1.16, -.3, -.48);
 space.add(rings);
 for (const [radius, color] of [[1.88, 0xdfc0f8], [2.09, 0xaba6ff], [2.27, 0x727fca]]) {
  shape(rings, new THREE.TorusGeometry(radius, .036, 5, 72), color, 0, 0, 0, true);
 }
 rock(space, 0xedc890, 2.35, .9, -.48, .31, .31, true);
 for (let i = 0; i < 15; i++) {
  const x = (random() - .5) * 15;
  const z = (random() - .5) * 10;
  const debris = float(scene, x, random() * 4 - 2.4, z, .06);
  const size = .06 + random() * .13;
  rock(debris, [0xa2cff9, 0x847bc5, 0xa6e9bd][i % 3], 0, 0, 0, size, size * 1.15);
 }

 const pointsGeometry = new THREE.BufferGeometry();
 const stars = [];
 for (let i = 0; i < 190; i++) stars.push((random() - .5) * 26, (random() - .48) * 17, -9 - random() * 5);
 pointsGeometry.setAttribute('position', new THREE.Float32BufferAttribute(stars, 3));
 const pointsMaterial = new THREE.PointsMaterial({ color: 0xc8e9ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .68 });
 scene.add(new THREE.Points(pointsGeometry, pointsMaterial));

 const motion = matchMedia('(prefers-reduced-motion: reduce)');
 let lastFrame = 0;
 let frame = 0;
 let disposed = false;
 let elapsed = 0;

 function render() {
  renderer.render(scene, camera);
 }

 function resize() {
  const { clientWidth: width, clientHeight: height } = host;
  if (!width || !height) return;
  const aspect = width / height;
  const vertical = Math.max(5.55, 7.65 / aspect);
  camera.left = -vertical * aspect;
  camera.right = vertical * aspect;
  camera.top = vertical;
  camera.bottom = -vertical;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.45, Math.sqrt(1700000 / (width * height))));
  renderer.setSize(width, height, false);
  render();
 }

 function loop(now) {
  frame = requestAnimationFrame(loop);
  if (now - lastFrame < 32) return;
  elapsed += Math.min((now - lastFrame) / 1000, .05);
  lastFrame = now;
  for (const { group, y, amplitude, phase } of moving) {
   group.position.y = y + Math.sin(elapsed * .9 + phase) * amplitude;
  }
  planet.rotation.y = elapsed * .15;
  atom.rotation.y = elapsed * .43;
  pointsMaterial.opacity = .59 + Math.sin(elapsed * .65) * .13;
  render();
 }

 function updateMotion() {
  cancelAnimationFrame(frame);
  if (!motion.matches && !document.hidden) {
   lastFrame = performance.now();
   frame = requestAnimationFrame(loop);
  }
 }

 const observer = new ResizeObserver(resize);
 function stop() {
  if (disposed) return;
  disposed = true;
  cancelAnimationFrame(frame);
  observer.disconnect();
  motion.removeEventListener('change', updateMotion);
  document.removeEventListener('visibilitychange', updateMotion);
  renderer.domElement.removeEventListener('webglcontextlost', stop);
  renderer.domElement.remove();
  geometries.forEach(geometry => geometry.dispose());
  materials.forEach(material => material.dispose());
  pointsGeometry.dispose();
  pointsMaterial.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
 }

 try {
  resize();
  host.append(renderer.domElement);
  observer.observe(host);
  renderer.domElement.addEventListener('webglcontextlost', stop);
  motion.addEventListener('change', updateMotion);
  document.addEventListener('visibilitychange', updateMotion);
  updateMotion();
 } catch (error) {
  stop();
  throw error;
 }
 return stop;
}
