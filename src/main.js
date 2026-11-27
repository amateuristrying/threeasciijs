import * as THREE from 'three';
import gsap from 'gsap';
import { Observer } from 'gsap/Observer';
import './style.css';

gsap.registerPlugin(Observer);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const settings = { speed: 1, density: 32000, force: 1, paused: reducedMotion.matches };
const maxParticles = 48000;
const themeButton = document.querySelector('#theme-toggle');
let light = false;
try { light = localStorage.getItem('threeascii-theme') === 'light'; } catch {}
function setTheme(value) {
  light = value;
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  document.querySelector('meta[name="theme-color"]').content = light ? '#ffffff' : '#090909';
  themeButton.setAttribute('aria-label', `Switch to ${light ? 'night' : 'day'} mode`);
  themeButton.title = themeButton.getAttribute('aria-label');
  try { localStorage.setItem('threeascii-theme', light ? 'light' : 'dark'); } catch {}
}
setTheme(light);
themeButton.addEventListener('click', () => setTheme(!light));

// Every point is a textured ASCII glyph. The geometry stays on the GPU as it
// morphs between the five forms; the last chapter returns to the first form.
function glyphAtlas() {
  const chars = '.:;+=*ox%#@/<>[]';
  const canvas = document.createElement('canvas');
  canvas.width = 64 * 16; canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '48px "Courier New", monospace';
  for (let i = 0; i < 16; i++) ctx.fillText(chars[i], i * 64 + 32, 34);
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}
let seed = 74219;
function random() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
function sphere(r) {
  const y = random() * 2 - 1, a = random() * Math.PI * 2;
  const w = Math.sqrt(1 - y * y);
  return [r * w * Math.cos(a), r * y, r * w * Math.sin(a)];
}
function molecule() {
  const chance = random();
  if (chance < .86) {
    const p = sphere(.91); p[0] += chance < .43 ? -1.5 : 1.5;
    return p;
  }
  const a = random() * Math.PI * 2;
  return [(random() - .5) * 2.7, .16 * Math.cos(a), .16 * Math.sin(a)];
}
const attributes = { aSeed: [], aCapsule: [], aSphere: [], aMolecule: [], aSystem: [] };
for (let i = 0; i < maxParticles; i++) {
  attributes.aSeed.push(random(), random(), random());
  if (random() < .58) {
    const a = random() * Math.PI * 2;
    attributes.aCapsule.push(.83 * Math.cos(a), (random() - .5) * 2.55, .83 * Math.sin(a));
  } else {
    const p = sphere(.83); p[1] += Math.sign(p[1]) * 1.275;
    attributes.aCapsule.push(...p);
  }
  attributes.aSphere.push(...sphere(1.75));
  attributes.aMolecule.push(...molecule());
  const m = molecule(), cluster = i % 7;
  const a = cluster / 6 * Math.PI * 2;
  const center = cluster === 6 ? [0, 0, .6] : [Math.cos(a) * 2.1, Math.sin(a) * 2.2, Math.sin(a * 2) * .7];
  const turn = a + .5, x = m[0] * Math.cos(turn) - m[1] * Math.sin(turn), y = m[0] * Math.sin(turn) + m[1] * Math.cos(turn);
  attributes.aSystem.push(x * .36 + center[0], y * .36 + center[1], m[2] * .36 + center[2]);
}
const uniforms = {
  uTime: { value: 0 }, uProgress: { value: 0 }, uEnergy: { value: 0 },
  uMouse: { value: new THREE.Vector2(100, 100) }, uForce: { value: 1 },
  uSystemScale: { value: 1 },
  uCenter: { value: new THREE.Vector2(2.7, 0) }, uScale: { value: 1 },
  uResolution: { value: new THREE.Vector2(1440, 900) },
  uPixelRatio: { value: 1 }, uLight: { value: light ? 1 : 0 },
  uAtlas: { value: glyphAtlas() },
};
const vertexShader = `
attribute vec3 aSeed;
attribute vec3 aCapsule;
attribute vec3 aSphere;
attribute vec3 aMolecule;
attribute vec3 aSystem;
uniform float uTime, uProgress, uEnergy, uForce, uScale, uPixelRatio, uSystemScale;
uniform vec2 uMouse, uCenter, uResolution;
varying float vAlpha, vGlyph;
mat3 rotY(float a) { return mat3(cos(a),0.,sin(a), 0.,1.,0., -sin(a),0.,cos(a)); }
mat3 rotZ(float a) { return mat3(cos(a),sin(a),0., -sin(a),cos(a),0., 0.,0.,1.); }
vec3 vortex(float contraction) {
  float radius = 2.85 + pow(aSeed.y, .78) * 4.1;
  float a = aSeed.x * 6.283185 + uTime * .095 + radius * .34;
  float wave = sin(a * 5. - radius * 1.55 + uTime * .1);
  radius += wave * .29 + sin(a * 9. + radius * 1.7) * .1;
  radius *= contraction;
  return vec3(cos(a) * radius * 1.12, sin(a) * radius * .92, sin(a * 5. - radius * .7) * .48 + (aSeed.z - .5) * .6);
}
void main() {
  float t = clamp(uProgress, 0., 5.);
  float spin = uTime * .15;
  mat3 rotation = rotY(spin);
  vec3 capsule = rotZ(-.12) * rotation * aCapsule;
  vec3 ball = rotation * aSphere;
  vec3 bond = rotZ(.43 + sin(uTime*.12)*.1) * rotY(sin(spin*.6)*.45) * aMolecule;
  vec3 system = rotY(sin(spin*.35)*.35) * rotZ(uTime*.025) * aSystem;
  capsule = capsule*uScale + vec3(uCenter,0.);
  ball = ball*uScale + vec3(uCenter,0.);
  bond = bond*uScale + vec3(uCenter,0.);
  system = system*uScale*uSystemScale + vec3(uCenter,0.);
  vec3 p;
  if(t<1.) {
    float f=smoothstep(.12,1.,t);
    p=mix(vortex(1.-smoothstep(0.,.68,t)*.53),capsule,f);
  } else if(t<2.) p=mix(capsule,ball,smoothstep(.12,.88,t-1.));
  else if(t<3.) p=mix(ball,bond,smoothstep(.12,.88,t-2.));
  else if(t<4.) p=mix(bond,system,smoothstep(.12,.88,t-3.));
  else p=mix(system,vortex(1.),smoothstep(.1,.95,t-4.));
  float organic = sin(aSeed.x*50.+uTime*.9) * cos(aSeed.y*30.+uTime*.7);
  p += vec3(organic*.016, sin(uTime+aSeed.z*70.)*.016, 0.);
  vec2 delta=p.xy-uMouse;
  float d=length(delta);
  float repel=exp(-d*d*2.4)*uForce;
  p.xy += delta/max(d,.05)*repel*.55;
  p.z += repel*.3;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  vec2 cell = floor((gl_Position.xy * .5 + .5) * uResolution / 7.);
  gl_Position.xy = ((cell + .5) * 7. / uResolution - .5) * 2.;
  float hero = 1.-smoothstep(0.,.95,t) + smoothstep(4.,5.,t);
  float surface = .32 + .5 * smoothstep(-1.3,1.5,p.z);
  float ring = .13 + .32 * pow(.5+.5*sin(aSeed.x*31.4-aSeed.y*5.+uTime*.1),2.);
  vAlpha = mix(surface,ring,clamp(hero,0.,1.)) * (.5 + aSeed.z*.5);
  vAlpha += repel*.23;
  vGlyph = floor(fract(sin(dot(cell,vec2(12.9898,78.233)) + floor(uTime*.4)) * 43758.5453) * 16.);
  gl_PointSize = 7. * uPixelRatio;
}
`;
const fragmentShader = `
uniform sampler2D uAtlas;
uniform float uLight;
varying float vAlpha, vGlyph;
void main() {
  vec2 uv=vec2((gl_PointCoord.x+vGlyph)/16.,1.-gl_PointCoord.y);
  float ink=texture2D(uAtlas,uv).a;
  if(ink<.05) discard;
  vec3 color=mix(vec3(.81,.82,.78),vec3(.035),uLight);
  gl_FragColor=vec4(color,ink*vAlpha*mix(1.,1.27,uLight));
}
`;
let renderer, geometry, material;
try {
  renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  document.querySelector('#field').append(renderer.domElement);
} catch (error) {
  document.querySelector('#render-error').hidden = false;
  console.error('Unable to start the ASCII renderer:', error);
}
const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-8, 8, 4.5, -4.5, .1, 100);
camera.position.z = 15;
geometry = new THREE.BufferGeometry();
geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(maxParticles * 3), 3));
for (const [name, values] of Object.entries(attributes)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
geometry.setDrawRange(0, settings.density);
material = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: false, depthTest: false });
const points = new THREE.Points(geometry, material);
points.frustumCulled = false;
scene.add(points);
let viewWidth = 16;
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  viewWidth = 9 * w / h;
  camera.left = -viewWidth / 2; camera.right = viewWidth / 2;
  camera.updateProjectionMatrix();
  const dpr = Math.min(window.devicePixelRatio, 1.75);
  renderer?.setPixelRatio(dpr); renderer?.setSize(w, h);
  uniforms.uPixelRatio.value = dpr;
  uniforms.uResolution.value.set(w, h);
  const mobile = w <= 600;
  // Every form sits dead centre; captions live below it.
  uniforms.uCenter.value.set(0, mobile ? .35 : .25);
  uniforms.uSystemScale.value = mobile ? .8 : 1;
  uniforms.uScale.value = mobile ? .7 : Math.min(1, viewWidth / 9);
}
resize();
window.addEventListener('resize', resize);
const mouseTarget = new THREE.Vector2(100, 100);
window.addEventListener('pointermove', (e) => {
  mouseTarget.set((e.clientX / window.innerWidth - .5) * viewWidth, (.5 - e.clientY / window.innerHeight) * 9);
}, { passive: true });
document.addEventListener('pointerleave', () => mouseTarget.set(100, 100));
window.addEventListener('blur', () => mouseTarget.set(100, 100));

// ---------------------------------------------------------------------------
// Full-page chapters. One gesture = one screen. The shape morph is driven by a
// GSAP tween on `state.stage`; text leaves word by word, then the next line
// arrives once the new form has mostly settled, and stays until the next move.
const sections = gsap.utils.toArray('.scene');
const labels = ['VORTEX FIELD', 'CAPSULE STUDY', 'SPHERICAL FORM', 'MOLECULAR BOND', 'CONNECTED SYSTEM', 'VORTEX / RETURN'];
const state = { stage: 0 };
const rm = () => reducedMotion.matches;

function splitWords(el) {
  for (const node of [...el.childNodes]) {
    if (node.nodeType === Node.ELEMENT_NODE) { splitWords(node); continue; }
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const frag = document.createDocumentFragment();
    for (const part of node.textContent.split(/(\s+)/)) {
      if (!part) continue;
      if (/^\s+$/.test(part)) { frag.append(' '); continue; }
      const word = document.createElement('span'), inner = document.createElement('span');
      word.className = 'word'; inner.textContent = part; word.append(inner); frag.append(word);
    }
    node.replaceWith(frag);
  }
}
document.querySelectorAll('.caption h2, .final-copy h2').forEach(splitWords);

const parts = sections.map(section => ({
  section,
  words: section.querySelectorAll('h1 .line > span, .word > span'),
  extras: section.querySelectorAll('.explore, .restart-button, footer'),
}));
parts.forEach(({ section, words, extras }) => {
  gsap.set(section, { autoAlpha: 0 });
  gsap.set(words, { yPercent: 120, opacity: 0 });
  gsap.set(extras, { opacity: 0, y: 18 });
});

function showText(i) {
  const { section, words, extras } = parts[i];
  gsap.killTweensOf([section, words, extras]);
  gsap.set(section, { autoAlpha: 1 });
  const tl = gsap.timeline();
  if (rm()) return tl.fromTo([words, extras], { opacity: 0, yPercent: 0, y: 0 }, { opacity: 1, duration: .4 });
  tl.fromTo(words, { yPercent: 120, rotate: 4, opacity: 0, filter: 'blur(6px)' },
    { yPercent: 0, rotate: 0, opacity: 1, filter: 'blur(0px)', duration: 1.3, ease: 'expo.out', stagger: .075 })
    .fromTo(extras, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 1, ease: 'power3.out', stagger: .12 }, .45);
  return tl;
}
function hideText(i) {
  const { section, words, extras } = parts[i];
  gsap.killTweensOf([words, extras]);
  const tl = gsap.timeline({ onComplete: () => gsap.set(section, { autoAlpha: 0 }) });
  if (rm()) return tl.to([words, extras], { opacity: 0, duration: .2 });
  tl.to(words, { yPercent: -120, rotate: -3, opacity: 0, filter: 'blur(6px)', duration: .65, ease: 'power3.in', stagger: .035 })
    .to(extras, { opacity: 0, y: -14, duration: .45, ease: 'power2.in' }, 0);
  return tl;
}

function markChapter(i) {
  document.querySelector('#shape-label').textContent = labels[i];
  history.replaceState(null, '', i === 0 ? location.pathname : `#${sections[i].id}`);
}

let current = Math.max(0, sections.findIndex(s => `#${s.id}` === location.hash));
let animating = false, unlockedAt = 0, transition;
state.stage = current;
function goTo(index) {
  index = gsap.utils.clamp(0, sections.length - 1, index);
  if (index === current || animating) return;
  animating = true;
  const from = current; current = index;
  markChapter(index);
  const distance = Math.abs(index - from);
  const morph = rm() ? 0 : 1.5 + (distance - 1) * .3;
  transition?.kill();
  transition = gsap.timeline()
    .add(hideText(from), 0)
    .to(state, { stage: index, duration: morph, ease: 'power2.inOut' }, rm() ? 0 : .2)
    .add(showText(index), rm() ? .1 : .2 + morph * .62)
    // Input reopens once the new form has landed; the text keeps easing in.
    .call(() => { animating = false; unlockedAt = performance.now(); }, null, rm() ? .3 : .2 + morph);
}

// Trackpads keep emitting wheel events after a flick; only a gesture that
// starts after the last transition finished may trigger the next one.
let lastWheel = 0, gestureStart = 0;
window.addEventListener('wheel', () => { const now = performance.now(); if (now - lastWheel > 180) gestureStart = now; lastWheel = now; }, { passive: true, capture: true });
Observer.create({
  target: window, type: 'wheel,touch', wheelSpeed: -1, tolerance: 12, preventDefault: true, allowClicks: true, ignore: '.playground',
  onUp: self => advance(self, 1),
  onDown: self => advance(self, -1),
});
function advance(self, dir) {
  if (self.event?.type === 'wheel' && gestureStart < unlockedAt) return;
  goTo(current + dir);
}
document.addEventListener('keydown', e => {
  if (e.target.closest?.('input, textarea, .playground')) return;
  const onControl = e.target.closest?.('button, a');
  const next = ['ArrowDown', 'PageDown'].includes(e.key) || (e.key === ' ' && !e.shiftKey && !onControl);
  const prev = ['ArrowUp', 'PageUp'].includes(e.key) || (e.key === ' ' && e.shiftKey && !onControl);
  if (next || prev || e.key === 'Home' || e.key === 'End') e.preventDefault();
  if (next) goTo(current + 1); else if (prev) goTo(current - 1);
  else if (e.key === 'Home') goTo(0); else if (e.key === 'End') goTo(sections.length - 1);
});
function scrollToSection(id) {
  const i = sections.findIndex(s => `#${s.id}` === id);
  if (i >= 0) goTo(i);
}
document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); scrollToSection(a.getAttribute('href')); }));
document.querySelector('#restart').addEventListener('click', () => goTo(0));
window.addEventListener('hashchange', () => scrollToSection(location.hash || '#origin'));

const intro = gsap.timeline({ defaults: { ease: 'power3.out' } });
if (!rm()) {
  intro.from('.header', { opacity: 0, y: -12, duration: 1 }, .1)
    .from('.field-status', { opacity: 0, duration: 1 }, 1.3);
}
markChapter(current);
intro.add(showText(current), .35);

// ---------------------------------------------------------------------------
// Matrix rain on the flanks of the capsule and sphere chapters. A plain 2D
// canvas behind the copy; the centre stays clear so the form keeps the stage.
const rainCanvas = document.querySelector('#rain');
const rainCtx = rainCanvas.getContext('2d');
const rainChars = '.:;+=*ox%#@/<>[]01{}|~^';
const rainMouse = { x: -9999, y: -9999 };
window.addEventListener('pointermove', e => { rainMouse.x = e.clientX; rainMouse.y = e.clientY; }, { passive: true });
document.addEventListener('pointerleave', () => { rainMouse.x = rainMouse.y = -9999; });
let rainCols = [], rainW = 0, rainH = 0, rainCell = 15, rainAmount = 0;
const pick = () => rainChars[(Math.random() * rainChars.length) | 0];
function sizeRain() {
  const dpr = Math.min(window.devicePixelRatio, 1.75);
  rainW = window.innerWidth; rainH = window.innerHeight;
  rainCell = rainW <= 600 ? 12 : 15;
  rainCanvas.width = rainW * dpr; rainCanvas.height = rainH * dpr;
  rainCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const rows = Math.ceil(rainH / rainCell) + 2;
  rainCols = Array.from({ length: Math.ceil(rainW / rainCell) }, (_, i) => ({
    x: i * rainCell + rainCell / 2,
    head: Math.random() * rows * 1.6 - rows * .3,
    speed: 7 + Math.random() * 16,
    length: 12 + (Math.random() * 26 | 0),
    glyphs: Array.from({ length: rows }, pick),
  }));
}
sizeRain();
window.addEventListener('resize', sizeRain);
function rainMask(x) {
  // Clear band scales with the rendered form so it never crowds the shape.
  const formRadius = 2.05 * uniforms.uScale.value * rainH / 9;
  const clear = formRadius + (rainW <= 600 ? 18 : 70);
  const ramp = rainW <= 600 ? 40 : 170;
  const d = Math.abs(x - rainW / 2) - clear;
  if (d <= 0) return 0;
  const t = Math.min(d / ramp, 1);
  return t * t * (3 - 2 * t) * (.55 + .45 * Math.min((d - ramp) / (rainW * .25), 1) * (d > ramp));
}
function drawRain(dt, stage, motion) {
  // Fully on for stages 1–2 (capsule, sphere), fading out on either side.
  const outside = stage < 1 ? 1 - stage : stage > 2 ? stage - 2 : 0;
  const target = Math.max(0, 1 - outside / .55);
  rainAmount += (target - rainAmount) * (1 - Math.exp(-dt * 6));
  rainCtx.clearRect(0, 0, rainW, rainH);
  if (rainAmount < .005) return;
  const rows = Math.ceil(rainH / rainCell) + 2;
  const trail = light ? '9,9,9' : '207,209,199';
  const head = light ? '49,78,21' : '217,244,163';
  rainCtx.font = `${rainCell - 2}px "IBM Plex Mono", "Courier New", monospace`;
  rainCtx.textAlign = 'center'; rainCtx.textBaseline = 'middle';
  for (const col of rainCols) {
    const mask = rainMask(col.x);
    if (mask <= 0) continue;
    col.head += col.speed * motion * dt;
    if (col.head - col.length > rows) {
      col.head = -Math.random() * rows * .5; col.speed = 7 + Math.random() * 16; col.length = 12 + (Math.random() * 26 | 0);
    }
    if (Math.random() < .35 * motion) col.glyphs[(Math.random() * rows) | 0] = pick();
    const headRow = Math.floor(col.head);
    for (let k = 0; k < col.length; k++) {
      const row = headRow - k;
      if (row < 0 || row >= rows) continue;
      const y = row * rainCell;
      // Soft fade under the header and above the caption / status line.
      const edge = Math.min(1, Math.max(0, (y - 90) / 140), Math.max(0, (rainH - 70 - y) / 160));
      const dx = col.x - rainMouse.x, dy = y - rainMouse.y;
      const near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / 140);
      let alpha = Math.pow(1 - k / col.length, 1.4) * .7 * mask * edge * rainAmount * (1 + near * 1.6);
      if (alpha < .01) continue;
      rainCtx.fillStyle = k === 0 ? `rgba(${head},${Math.min(1, alpha * 1.9)})` : `rgba(${trail},${Math.min(1, alpha)})`;
      rainCtx.fillText(col.glyphs[row], col.x, y);
    }
  }
}

let lastStage = state.stage, energy = 0, progress = state.stage;
let previousTime = performance.now(), elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden) { previousTime = now; return; }
  const dt = Math.min((now - previousTime) / 1000, .05); previousTime = now;
  // Morph speed feeds the same "energy" the old scroll velocity did.
  energy += (Math.min(Math.abs(state.stage - lastStage) / Math.max(dt, .001) * 1.1, 5) - energy) * .09;
  lastStage = state.stage;
  progress = state.stage;
  if (!settings.paused) elapsed += dt * settings.speed * (1 + energy * 4);
  uniforms.uTime.value = elapsed;
  uniforms.uProgress.value = progress;
  uniforms.uEnergy.value = energy;
  uniforms.uForce.value = settings.force;
  uniforms.uLight.value += ((light ? 1 : 0) - uniforms.uLight.value) * .12;
  if (mouseTarget.x > 50) uniforms.uMouse.value.copy(mouseTarget);
  else if (uniforms.uMouse.value.x > 50) uniforms.uMouse.value.copy(mouseTarget);
  else uniforms.uMouse.value.lerp(mouseTarget, 1 - Math.exp(-dt * 10));
  drawRain(dt, progress, settings.paused ? 0 : settings.speed * (1 + energy * 1.5));
  renderer?.render(scene, camera);
}
requestAnimationFrame(frame);

const panel = document.querySelector('#playground');
const panelToggle = document.querySelector('#playground-toggle');
function togglePanel(open) {
  panel.classList.toggle('open', open); panel.inert = !open;
  panelToggle.setAttribute('aria-expanded', String(open));
  if (open) document.querySelector('#close-playground').focus();
  else panelToggle.focus();
}
panelToggle.addEventListener('click', () => togglePanel(!panel.classList.contains('open')));
document.querySelector('#close-playground').addEventListener('click', () => togglePanel(false));
document.addEventListener('keydown', e => { if (e.key === 'Escape' && panel.classList.contains('open')) togglePanel(false); });
document.addEventListener('pointerdown', e => { if (panel.classList.contains('open') && !panel.contains(e.target) && !panelToggle.contains(e.target)) togglePanel(false); });
function updateControls() {
  for (const key of ['speed', 'density', 'force']) {
    document.querySelector(`#${key}`).value = settings[key];
    document.querySelector(`#${key}-value`).value = key === 'density' ? settings[key].toLocaleString('en-US') : `${settings[key].toFixed(1)}×`;
  }
  geometry.setDrawRange(0, settings.density);
  document.querySelector('#particle-label').textContent = `${settings.density.toLocaleString('en-US')} CHARACTERS`;
  const pause = document.querySelector('#pause');
  pause.textContent = settings.paused ? 'Resume motion' : 'Pause motion';
  pause.setAttribute('aria-pressed', String(settings.paused));
}
for (const key of ['speed', 'density', 'force']) document.querySelector(`#${key}`).addEventListener('input', e => { settings[key] = Number(e.target.value); updateControls(); });
document.querySelector('#pause').addEventListener('click', () => { settings.paused = !settings.paused; updateControls(); });
document.querySelector('#reset').addEventListener('click', () => { Object.assign(settings, { speed: 1, density: 32000, force: 1, paused: reducedMotion.matches }); updateControls(); });
reducedMotion.addEventListener('change', e => { settings.paused = e.matches; updateControls(); });
updateControls();

