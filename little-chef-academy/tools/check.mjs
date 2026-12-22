import {readFileSync, existsSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const sw = readFileSync('sw.js', 'utf8');
const files = sw.slice(sw.indexOf('const ASSETS'), sw.indexOf('];')).matchAll(/['"]([^'"]+)['"]/g);
for (const [,file] of files) assert.ok(existsSync(file.split('?')[0]), file);
assert.match(sw, /startsWith\('little-chef-academy-'\)/);
assert.match(readFileSync('index.html','utf8'), /https:\/\/cmlozanos.github.io\/games\//);
assert.ok(!readFileSync('styles.css','utf8').includes(':has('));
console.log('Chef: assets, cache isolation, navigation and legacy CSS verified');

// Execute the production binding function; reproduce releasing a key outside
// the browser before the educational deadline expires, without creating WebGL.
const source = readFileSync('src/main.js', 'utf8');
const bindings = source.slice(source.indexOf('function clearInput()'), source.indexOf('function suspendGame()')) + source.slice(source.indexOf('function bindEvents()'), source.indexOf('function startMode('));
function eventTarget() {
  const handlers = new Map();
  return {
    addEventListener(type, callback) { const list = handlers.get(type) || []; list.push(callback); handlers.set(type, list); },
    emit(type, event = {}) { for (const callback of handlers.get(type) || []) callback(event); }
  };
}
const testWindow = eventTarget(), testDocument = eventTarget(), touch = eventTarget();
touch.setPointerCapture = () => {};
touch.dataset = {direction: 'right'};
const fixture = {
  pointers: new Map(), taps: new Set(), gameScreen: {hidden:false},
  educationLocked:false, familyFrozen:false, graphicsLost:false,
  state: {keys: new Set()}, modeCards: [], characterButtons: [], touchButtons: [touch],
  window: testWindow, document: testDocument,
  resizeRenderer() {}, speakCurrentInstruction() {}, showMenu() {}
};
for (const name of ['languageSelect', 'pauseButton', 'soundButton', 'speakButton', 'menuButton', 'replayButton', 'nextButton']) fixture[name] = eventTarget();
vm.runInNewContext(bindings + '\nbindEvents();', fixture);
for (const interruption of ['blur', 'visibilitychange']) {
  testWindow.emit('keydown', {key: 'ArrowRight', preventDefault() {}});
  touch.emit('pointerdown', {pointerId:1,preventDefault() {}});
  assert.deepEqual([...fixture.state.keys], ['arrowright']);
  assert.equal(fixture.pointers.get(1).direction, 'right');
  if (interruption === 'blur') testWindow.emit('blur');
  else { testDocument.hidden = true; testDocument.emit('visibilitychange'); }
  assert.equal(fixture.pointers.size, 0);
  assert.equal(fixture.state.keys.size, 0, interruption + ' must clear keyboard and touch input');
}
console.log('Chef: real keyboard/touch handlers release held input on blur and hidden document');

// Real loop + movement, fixed cadences; isolate from GPU scheduling and decoration.
const simulation = {
  ...fixture, document: {hidden:false}, educationGate: {check() {}},
  clock: {getDelta: () => simulation.dt}, renderer: {render() {}},
  scene: {}, camera: {}, redraw:false, obstacleBoxes: [],
  WORLD_LIMIT_X:14, WORLD_LIMIT_Z:9.5, PLAYER_RADIUS:0.42,
  chef:{position:{set() {}},rotation:{}}, THREE:{MathUtils:{lerp() {}}},
  state:{keys:new Set(['arrowright']),player:{x:0,z:0},collectionCooldown:1},
  animateChefWalk() {}, animateChefIdle() {}, checkCollections() {}, updateItems() {},
  updateParticles() {}, updateTosses() {}, updateSteam() {}, updateCamera() {}
};
const functions = [['loop','resizeRenderer'],['updatePlayer','decorativeMotionAllowed'],
  ['hasInput','saveState'],['clamp','registerFamilyV2']];
vm.runInNewContext(functions.map(([start,end]) => source.slice(source.indexOf(`function ${start}(`),
  source.indexOf(`function ${end}(`))).join('\n'),simulation);
for (const fps of [10,15,20,30,60]) {
  simulation.dt=1/fps;
  simulation.state.player.x=0;
  simulation.state.collectionCooldown=1;
  for(let i=0;i<fps;i++) simulation.loop();
  assert.ok(Math.abs(simulation.state.player.x-3.7)<1e-8,`movement at ${fps} FPS`);
  assert.ok(simulation.state.collectionCooldown<1e-8);
}
simulation.dt=5;
simulation.state.player.x=0;
simulation.loop();
assert.ok(Math.abs(simulation.state.player.x-0.555)<1e-8,'bounded recovery');
simulation.addObstacleBox(1.2,0,0.2,2);
simulation.loop();
assert.ok(simulation.state.player.x<0.63,'no tunneling through obstacle');
console.log('Chef: movement and cooldown 10–60 FPS, bounded recovery and collision verified');
