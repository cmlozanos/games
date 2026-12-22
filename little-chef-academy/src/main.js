// Keep touch holds inside the game; preserve desktop menus and editable fields.
(function () {
  var lastTouch = -Infinity;
  function rememberTouch(event) {
    if (event.type === 'touchstart' || event.pointerType === 'touch') lastTouch = Date.now();
  }
  document.addEventListener('touchstart', rememberTouch, { capture: true, passive: true });
  document.addEventListener('pointerdown', rememberTouch, { capture: true, passive: true });
  document.addEventListener('contextmenu', function (event) {
    var editable = event.target && event.target.closest && event.target.closest('input,textarea,select,[contenteditable]:not([contenteditable="false"])');
    if (!editable && (event.pointerType === 'touch' || Date.now() - lastTouch < 2000)) event.preventDefault();
  }, true);
}());

import * as THREE from 'three';
import { buildChef } from './chef.js';
import { drawFood } from './food.js';
import { kitchenFloor, cabinetMaterial, counterTop, backsplash } from './kitchen.js';
import { translate } from './locales.js?v=2.0.0-r5';
import { COLORS, INGREDIENTS, RECIPES } from './recipes.js';

const STORAGE_KEY = 'littleChefAcademyState';
const WORLD_LIMIT_X = 14.0;
const WORLD_LIMIT_Z = 9.5;
const PLAYER_RADIUS = 0.42;
const ITEM_RADIUS = 0.72;

const canvas = document.getElementById('game-canvas');
const menuScreen = document.getElementById('menu-screen');
const gameScreen = document.getElementById('game-screen');
const summaryScreen = document.getElementById('summary-screen');
const languageSelect = document.getElementById('language-select');
const modeCards = document.querySelectorAll('[data-mode]');
const characterButtons = document.querySelectorAll('[data-character]');
const roundLabel = document.getElementById('round-label');
const scoreLabel = document.getElementById('score-label');
const instructionLabel = document.getElementById('instruction-label');
const progressLabel = document.getElementById('progress-label');
const feedbackLabel = document.getElementById('feedback-label');
const pauseButton = document.getElementById('pause-button');
const soundButton = document.getElementById('sound-button');
const speakButton = document.getElementById('speak-button');
const menuButton = document.getElementById('menu-button');
const nextButton = document.getElementById('next-button');
const replayButton = document.getElementById('replay-button');
const summaryTitle = document.getElementById('summary-title');
const summaryMessage = document.getElementById('summary-message');
const summaryRecipe = document.getElementById('summary-recipe');
const touchButtons = document.querySelectorAll('[data-direction]');

const savedState = loadSavedState();
const clock = new THREE.Clock();
const obstacleBoxes = [];

const CHARACTER_OPTIONS = {
  pepper: {
    shirt: 0xf97316,
    overalls: 0x0ea5e9,
    cap: 0x22c55e,
    scarf: 0x8b5cf6,
    shoes: 0x7c2d12,
    badge: 0xfacc15,
    scale: 1
  },
  mint: {
    shirt: 0x22c55e,
    overalls: 0x2563eb,
    cap: 0x0ea5e9,
    scarf: 0xf97316,
    shoes: 0x164e63,
    badge: 0xfef08a,
    scale: 1.03
  },
  berry: {
    shirt: 0xec4899,
    overalls: 0x7c3aed,
    cap: 0xa855f7,
    scarf: 0x22c55e,
    shoes: 0x701a75,
    badge: 0xfde047,
    scale: 0.97
  }
};

const state = {
  locale: savedState.locale || 'es',
  mode: 'word',
  roundIndex: 0,
  stars: 0,
  collectedCount: 0,
  expectedIndex: 0,
  paused: false,
  completed: false,
  finalSummary: false,
  soundEnabled: false,
  selectedCharacter: CHARACTER_OPTIONS[savedState.selectedCharacter] ? savedState.selectedCharacter : 'pepper',
  keys: new Set(),
  player: { x: 0, z: 4.9, face: 0 },
  items: [],
  itemMeshes: [],
  particles: [],
  tosses: [],
  collectionCooldown: 0,
  collectedIngredientIds: new Set(),
  feedback: ''
};

let familyFrozen = false, familyWasPaused = false, familyRoundId = 0;
const gameTimers = LearningGate.createTimers();
let summaryTimer;
let educationLocked = true;
const activeAudio = new Set();
const pointers = new Map();
const taps = new Set();
const graphicsNotice = document.getElementById('graphics-notice');
let graphicsLost = false;
let redraw = true;

function clearInput() {
  state.keys.clear();
  pointers.clear();
  taps.clear();
}

function suspendGame() {
  gameTimers.pause();
  clearInput();
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  activeAudio.forEach(context => context.close().catch(() => {}));
  activeAudio.clear();
}

function resumeGame() {
  clock.getDelta();
  if (!familyFrozen && !educationLocked && !graphicsLost) gameTimers.resume();
}

const educationGate = LearningGate.mount({
  gameId: 'little-chef-academy',
  onLock() {
    educationLocked = true;
    suspendGame();
  },
  onUnlock() {
    educationLocked = false;
    resumeGame();
  }
});

function createRenderer() {
  try {
    const view = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'low-power' });
    view.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1));
    view.shadowMap.enabled = false;
    view.shadowMap.type = THREE.PCFSoftShadowMap;
    view.toneMapping = THREE.ACESFilmicToneMapping;
    view.toneMappingExposure = 1.08;
    return view;
  } catch (error) {
    console.error(error);
    return null;
  }
}

const renderer = createRenderer();
function setGraphicsLost(lost) {
  graphicsLost = lost;
  modeCards.forEach(card => { card.disabled = lost; });
  nextButton.disabled = lost;
  graphicsNotice.hidden = !lost;
  if (lost) {
    suspendGame();
    document.getElementById('graphics-message').textContent = t(renderer ? 'graphicsLost' : 'graphicsUnavailable');
  } else {
    resizeRenderer();
    resumeGame();
  }
}

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xfff1d6);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100);
camera.position.set(0, 9.0, 13.0);
camera.lookAt(0, 0.5, 0);

const world = new THREE.Group();
const itemLayer = new THREE.Group();
const particleLayer = new THREE.Group();
scene.add(world, itemLayer, particleLayer);

const materials = createMaterials();
const appearanceLights = {};
const windowSkies = [];
let chef = createChef();
const pot = createCookingPot();
const steam = createSteamParticles();
world.add(chef, pot, steam);

buildKitchen();
const floor = kitchenFloor(obstacleBoxes);
world.add(floor);
buildDecorations();
buildLighting();
applyNativeAppearance();
window.addEventListener('familyv2:appearance', applyNativeAppearance);

languageSelect.value = state.locale;
applyTranslations();
bindEvents();
updateCharacterSelection();
document.getElementById('graphics-retry').addEventListener('click', () => location.reload());
if (renderer) {
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    setGraphicsLost(true);
  });
  canvas.addEventListener('webglcontextrestored', () => setGraphicsLost(false));
  renderer.setAnimationLoop(loop);
} else {
  setGraphicsLost(true);
}

function bindEvents() {
  window.addEventListener('resize', resizeRenderer);
  window.addEventListener('blur', clearInput);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });

  window.addEventListener('keydown', (event) => {
    if(event.composedPath&&event.composedPath().some(node=>node.tagName==='FAMILY-V2-SHELL'))return;
    if (gameScreen.hidden || state.paused || state.completed || educationLocked || familyFrozen || graphicsLost) return;
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', ' '].includes(key)) {
      event.preventDefault();
    }
    if (key === ' ') {
      speakCurrentInstruction();
      return;
    }
    state.keys.add(key);
  });

  window.addEventListener('keyup', (event) => state.keys.delete(event.key.toLowerCase()));

  languageSelect.addEventListener('change', () => {
    state.locale = languageSelect.value;
    saveState();
    applyTranslations();
    updateHud();
    rebuildItemLabels();
    speakCurrentInstruction();
  });

  modeCards.forEach((card) => card.addEventListener('click', () => startMode(card.dataset.mode)));

  characterButtons.forEach((button) => {
    button.addEventListener('click', () => {
      state.selectedCharacter = button.dataset.character;
      saveState();
      updateCharacterSelection();
      rebuildChef();
    });
  });

  pauseButton.addEventListener('click', () => {
    clearInput();
    clock.getDelta();
    state.paused = !state.paused;
    pauseButton.textContent = state.paused ? t('resume') : t('pause');
  });

  soundButton.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    saveState();
    updateSoundButton();
  });

  speakButton.addEventListener('click', speakCurrentInstruction);
  menuButton.addEventListener('click', showMenu);
  replayButton.addEventListener('click', showMenu);
  nextButton.addEventListener('click', () => state.finalSummary ? startMode(state.mode) : startNextRound());

  touchButtons.forEach((button) => {
    const direction = button.dataset.direction;
    button.addEventListener('pointerdown', event => {
      if (state.paused || state.completed || educationLocked || familyFrozen || graphicsLost) return;
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      pointers.set(event.pointerId, { direction, sampled: false });
    });
    const end = event => {
      const held = pointers.get(event.pointerId);
      if (!held) return;
      // A complete tap can land between two animation frames. Never replay a cancellation.
      if (event.type === 'pointerup' && !held.sampled) taps.add(held.direction);
      pointers.delete(event.pointerId);
    };
    button.addEventListener('pointerup', end);
    button.addEventListener('pointercancel', end);
    button.addEventListener('lostpointercapture', end);
  });
}

function startMode(mode) {
  document.body.classList.add('is-playing');
  state.mode = mode;
  state.roundIndex = 0;
  state.stars = 0;
  state.paused = false;
  pauseButton.textContent = t('pause');
  state.finalSummary = false;
  menuScreen.hidden = true;
  summaryScreen.hidden = true;
  gameScreen.hidden = false;
  resizeRenderer();
  startRound();
}

function updateCharacterSelection() {
  characterButtons.forEach((button) => {
    button.classList.toggle('is-selected', button.dataset.character === state.selectedCharacter);
  });
}

function rebuildChef() {
  const x = state.player.x;
  const z = state.player.z;
  const rotation = chef.rotation.y;
  world.remove(chef);
  disposeObject(chef);
  chef = createChef();
  chef.position.set(x, 0, z);
  chef.rotation.y = rotation;
  world.add(chef);
}

function startRound() {
  gameTimers.clear(summaryTimer);
  clock.getDelta();
  familyRoundId++;
  state.completed = false;
  state.collectedCount = 0;
  state.expectedIndex = 0;
  state.collectedIngredientIds = new Set();
  state.feedback = '';
  feedbackLabel.textContent = '';
  state.collectionCooldown = 0;
  clearInput();
  state.player.x = 0;
  state.player.z = 8.5;
  chef.position.set(0, 0, 8.5);
  chef.rotation.y = state.player.face = 0;
  updateCamera(1);
  state.items = createRoundItems(getCurrentRecipe());
  createItemMeshes();
  updateHud();
  speakCurrentInstruction();
}

function startNextRound() {
  if (state.roundIndex >= RECIPES.length - 1) {
    showFinalSummary();
    return;
  }
  state.roundIndex += 1;
  document.body.classList.add('is-playing');
  summaryScreen.hidden = true;
  gameScreen.hidden = false;
  resizeRenderer();
  startRound();
}

function showMenu() {
  gameTimers.clear(summaryTimer);
  document.body.classList.remove('is-playing');
  state.paused = false;
  clearInput();
  menuScreen.hidden = false;
  gameScreen.hidden = true;
  summaryScreen.hidden = true;
}

function loop() {
  educationGate.check();
  const delta = Math.min(clock.getDelta(), 0.15);
  if (educationLocked || familyFrozen || document.hidden || graphicsLost || gameScreen.hidden) return;
  const celebrating = state.completed && (state.tosses.length || state.particles.length);
  if ((state.paused || (state.completed && !celebrating)) && !redraw) return;

  if (!state.paused && !state.completed) {
    // Bound catch-up to five collision checks; never replay a long suspension.
    let remaining = delta;
    while (remaining > 0 && !state.completed) {
      const step = Math.min(remaining, 0.033);
      state.collectionCooldown = Math.max(0, state.collectionCooldown - step);
      updatePlayer(step, clock.elapsedTime);
      taps.clear();
      checkCollections();
      remaining -= step;
    }
    updateItems(clock.elapsedTime);
    updateParticles(delta);
    updateTosses(delta);
    updateSteam(clock.elapsedTime);
    updateCamera(delta);
  } else if (celebrating && !state.paused) {
    updateParticles(delta);
    updateTosses(delta);
    const lift = Math.sin((state.tosses[0]?.progress ?? 0) * Math.PI);
    chef.userData.leftArm.rotation.x = -2.6 * lift;
    chef.userData.rightArm.rotation.x = -2.6 * lift;
  }
  renderer.render(scene, camera);
  redraw = false;
}

function resizeRenderer() {
  if (!renderer || graphicsLost || gameScreen.hidden) return;
  redraw = true;
  const width = canvas.clientWidth || 960;
  const height = canvas.clientHeight || 620;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function updatePlayer(delta, elapsed) {
  for (const held of pointers.values()) held.sampled = true;
  const up = hasInput('arrowup', 'w', 'up');
  const down = hasInput('arrowdown', 's', 'down');
  const left = hasInput('arrowleft', 'a', 'left');
  const right = hasInput('arrowright', 'd', 'right');
  const moveX = (right ? 1 : 0) - (left ? 1 : 0);
  const moveZ = (down ? 1 : 0) - (up ? 1 : 0);
  const length = Math.hypot(moveX, moveZ) || 1;
  const speed = 3.7;
  const velocityX = (moveX / length) * speed * delta;
  const velocityZ = (moveZ / length) * speed * delta;
  const nextX = clamp(state.player.x + velocityX, -WORLD_LIMIT_X, WORLD_LIMIT_X);
  const nextZ = clamp(state.player.z + velocityZ, -WORLD_LIMIT_Z, WORLD_LIMIT_Z);

  if (!isPositionBlocked(nextX, state.player.z)) state.player.x = nextX;
  if (!isPositionBlocked(state.player.x, nextZ)) state.player.z = nextZ;

  chef.position.set(state.player.x, 0, state.player.z);
  if (moveX !== 0 || moveZ !== 0) {
    state.player.face = Math.atan2(moveX, moveZ);
    chef.rotation.y = THREE.MathUtils.lerp(chef.rotation.y, state.player.face, 0.22);
    animateChefWalk(elapsed);
  } else {
    animateChefIdle(elapsed);
  }
}

function addObstacleBox(x, z, width, depth, padding = 0.06) {
  obstacleBoxes.push({
    minX: x - width / 2 - padding,
    maxX: x + width / 2 + padding,
    minZ: z - depth / 2 - padding,
    maxZ: z + depth / 2 + padding
  });
}

function isPositionBlocked(x, z) {
  return obstacleBoxes.some((box) => (
    x + PLAYER_RADIUS > box.minX
    && x - PLAYER_RADIUS < box.maxX
    && z + PLAYER_RADIUS > box.minZ
    && z - PLAYER_RADIUS < box.maxZ
  ));
}

function decorativeMotionAllowed() {
  return window.FamilyV2 && FamilyV2.motionAllowed ? FamilyV2.motionAllowed() : !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function updateItems(elapsed) {
  const motion = decorativeMotionAllowed();
  state.itemMeshes.forEach((entry, index) => {
    if (entry.item.collected) return;
    const bob = Math.sin(elapsed * 2.4 + index) * 0.12;
    // Lift clues clear of the toque when the chef walks beneath them.
    const dx = entry.item.x - state.player.x;
    const dz = entry.item.z - state.player.z;
    const near = Math.max(0, 1 - Math.abs(dx) / 1.8);
    entry.label.position.y = (motion ? bob : 0) + near * Math.max(0, 3.2 - Math.abs(dz) * 1.05);
  });
}

function updateParticles(delta) {
  for (const particle of state.particles) {
    particle.life -= delta;
    particle.mesh.position.addScaledVector(particle.velocity, delta);
    particle.velocity.y -= delta * 1.5;
    particle.mesh.material.opacity = Math.max(particle.life * 1.8, 0);
    particle.mesh.scale.multiplyScalar(0.992);
  }
  state.particles = state.particles.filter((particle) => {
    if (particle.life > 0) return true;
    particleLayer.remove(particle.mesh);
    particle.mesh.geometry.dispose();
    particle.mesh.material.dispose();
    return false;
  });
}

function updateTosses(delta) {
  for (const toss of state.tosses) {
    toss.progress = Math.min(toss.progress + delta * 2.8, 1);
    const curved = toss.start.clone().lerp(toss.target, toss.progress);
    curved.y += Math.sin(toss.progress * Math.PI) * 1.3;
    toss.mesh.position.copy(curved);
    toss.mesh.material.rotation += delta * 5;
    toss.mesh.material.opacity = 0.85 * (1 - Math.max(0, toss.progress - 0.72) / 0.28);
  }

  state.tosses = state.tosses.filter((toss) => {
    if (toss.progress < 1) return true;
    particleLayer.remove(toss.mesh);
    toss.mesh.material.dispose();
    return false;
  });
}

const cameraTarget = new THREE.Vector3();
function updateCamera(delta) {
  const x = state.player.x * (camera.aspect < 1 ? 0.96 : 0.82);
  const z = Math.max(-4, state.player.z);
  cameraTarget.set(x, 10.5, z + 9.6);
  camera.position.lerp(cameraTarget, Math.min(1, delta * 6));
  camera.lookAt(x, 0.7, z - (camera.aspect < 1 ? 3 : 4.6));
}

function updateSteam(elapsed) {
  steam.visible = decorativeMotionAllowed();
  if (!steam.visible) return;
  steam.children.forEach((puff, index) => {
    puff.position.y = 1.25 + ((elapsed * 0.35 + index * 0.22) % 1.4);
    puff.position.x = Math.sin(elapsed + index) * 0.12;
    puff.position.z = -2.95 + Math.cos(elapsed * 0.8 + index) * 0.08;
    puff.material.opacity = 0.18 * (1 - (puff.position.y - 1.25) / 1.4);
  });
}

function checkCollections() {
  if (state.collectionCooldown > 0) return;

  for (const entry of state.itemMeshes) {
    if (entry.item.collected) continue;
    const distance = Math.hypot(entry.item.x - state.player.x, entry.item.z - state.player.z);
    if (distance <= PLAYER_RADIUS + ITEM_RADIUS) {
      collectItem(entry, entry.group.position.clone());
      break;
    }
  }
}

function collectItem(entry, position) {
  const { item } = entry;
  const expected = getExpectedTarget();
  const correct = isCorrectItem(item, expected);
  state.collectionCooldown = 0.22;

  if (!correct) {
    const message = pickMessage('wrongMessages', { target: expected.label });
    showFeedback(message, '#dc2626');
    playTone(160, 0.12, 'triangle');
    speak(message);
    pulseWrongItem(item);
    return;
  }

  item.collected = true;
  state.collectedCount += 1;
  if (state.mode === 'word') state.expectedIndex += 1;
  if (state.mode === 'recipe') state.collectedIngredientIds.add(item.id);
  hideItemMesh(item);
  spawnSparkles(position, expected.color);
  tossToPot(position, entry.label);
  showFeedback(pickMessage('correctMessages'), '#16a34a');
  playTone(620 + state.collectedCount * 45, 0.16, 'sine');

  if (isRoundComplete()) {
    completeRound();
    return;
  }

  updateHud();
}

function completeRound() {
  if(state.completed)return;
  if(window.FamilyV2)FamilyV2.award('recipe-'+familyRoundId,1);
  clearInput();
  state.completed = true;
  state.stars += 3;
  updateHud();
  playSuccessMelody();
  summaryTimer = gameTimers.set(showRoundSummary, 800);
}

function showRoundSummary() {
  document.body.classList.remove('is-playing');
  const recipe = getCurrentRecipe();
  summaryTitle.textContent = t('completedTitle');
  summaryMessage.textContent = t('completedMessage', { recipe: getRecipeName(recipe) });
  summaryRecipe.textContent = buildSummaryLine(recipe);
  nextButton.textContent = state.roundIndex >= RECIPES.length - 1 ? t('playAgain') : t('next');
  replayButton.textContent = t('backToMenu');
  state.finalSummary = false;
  gameScreen.hidden = true;
  summaryScreen.hidden = false;
  speak(summaryMessage.textContent);
}

function showFinalSummary() {
  document.body.classList.remove('is-playing');
  summaryTitle.textContent = t('finalTitle');
  summaryMessage.textContent = t('finalMessage');
  summaryRecipe.textContent = `${t('score')}: ${state.stars} ⭐`;
  nextButton.textContent = t('playAgain');
  replayButton.textContent = t('backToMenu');
  state.roundIndex = 0;
  state.finalSummary = true;
  gameScreen.hidden = true;
  summaryScreen.hidden = false;
  speak(summaryMessage.textContent);
}

function createMaterials() {
  const grain = document.createElement('canvas');
  grain.width = grain.height = 128;
  const paint = grain.getContext('2d');
  paint.fillStyle = '#e6ba85'; paint.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 32; i++) {
    paint.strokeStyle = i % 3 ? '#b9844a' : '#f6d5a1';
    paint.globalAlpha = 0.25; paint.beginPath();
    paint.moveTo(0, i * 4); paint.bezierCurveTo(40, i * 4 - 4, 88, i * 4 + 6, 128, i * 4); paint.stroke();
  }
  const woodMap = new THREE.CanvasTexture(grain);
  woodMap.colorSpace = THREE.SRGBColorSpace;
  return {
    cabinets: cabinetMaterial(2),
    drawer: cabinetMaterial(1),
    longCabinets: cabinetMaterial(12),
    sideCabinets: cabinetMaterial(6),
    wall: backsplash(),
    wood: new THREE.MeshStandardMaterial({ color: 0xa9784f, map: woodMap, roughness: 0.58 }),
    woodLight: new THREE.MeshStandardMaterial({ color: 0xe7bf88, map: woodMap, roughness: 0.55 }),
    counter: new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.38 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.35, roughness: 0.28 }),
    glass: new THREE.MeshStandardMaterial({ color: 0xb8d9df, roughness: 0.24, metalness: 0.18 }),
    mascotCap: new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 }),
    chefWhite: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.6 })
  };
}

function buildKitchen() {
  // Back wall
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(30, 5.5, 0.25), materials.wall);
  backWall.position.set(0, 2.75, -10.15);
  backWall.receiveShadow = true;
  world.add(backWall);
  addObstacleBox(0, -10.15, 30, 0.3, 0.12);

  // Left wall
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(22, 5.5, 0.25), materials.wall);
  leftWall.rotation.y = Math.PI / 2;
  leftWall.position.set(-14.15, 2.75, 0);
  leftWall.receiveShadow = true;
  world.add(leftWall);
  addObstacleBox(-14.15, 0, 0.3, 22, 0.12);

  // Right wall
  const rightWall = leftWall.clone();
  rightWall.position.x = 14.15;
  world.add(rightWall);
  addObstacleBox(14.15, 0, 0.3, 22, 0.12);

  // Back wall counter (full width)
  createCounter(0, -9.15, 26, 1.0);

  // Left side counter
  createCounter(-12.4, -2.5, 1.0, 13);

  // Right side counter
  createCounter(12.4, -2.5, 1.0, 13);

  // Pantry divider — creates a sheltered alcove on the back left
  const pantryDiv = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.3), materials.cabinets);
  pantryDiv.position.set(-9.8, 1.2, -5.5);
  pantryDiv.castShadow = true;
  world.add(pantryDiv);
  addObstacleBox(-9.8, -5.5, 4.8, 0.4, 0.18);

  // Prep area divider — symmetrical on the right
  const prepDiv = new THREE.Mesh(new THREE.BoxGeometry(4.8, 2.4, 0.3), materials.cabinets);
  prepDiv.position.set(9.8, 1.2, -5.5);
  prepDiv.castShadow = true;
  world.add(prepDiv);
  addObstacleBox(9.8, -5.5, 4.8, 0.4, 0.18);

  // Main central island (larger)
  createIsland(0, -1.5);

  // Second island (upper area)
  createIsland(0, -6.5);

  // Small side prep stations
  createSmallIsland(-5.5, 3.8);
  createSmallIsland(5.5, 3.8);
}

function createSmallIsland(x, z) {
  const island = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.4), materials.drawer);
  island.position.set(x, 0.45, z);
  island.castShadow = true;
  island.receiveShadow = true;
  world.add(island);

  const top = counterTop(2.4, 1.6, materials.counter);
  top.position.set(x, 0.95, z);
  top.castShadow = true;
  world.add(top);

  addObstacleBox(x, z, 2.4, 1.6, 0.18);
}

function createCounter(x, z, width, depth) {
  const side = depth > width;
  const base = new THREE.Mesh(new THREE.BoxGeometry(Math.max(width, depth), 0.95, Math.min(width, depth)),
    side ? materials.sideCabinets : materials.longCabinets);
  if (side) base.rotation.y = Math.PI / 2;
  base.position.set(x, 0.46, z);
  base.castShadow = true;
  base.receiveShadow = true;
  world.add(base);
  addObstacleBox(x, z, width, depth, 0.16);

  const top = new THREE.Mesh(new THREE.BoxGeometry(width + 0.18, 0.16, depth + 0.18), materials.counter);
  top.position.set(x, 1.02, z);
  top.castShadow = true;
  top.receiveShadow = true;
  world.add(top);
}

function createIsland(x, z) {
  const island = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.9, 1.8), materials.cabinets);
  island.position.set(x, 0.45, z);
  island.castShadow = true;
  island.receiveShadow = true;
  world.add(island);

  const top = counterTop(4.35, 2.05, materials.counter);
  top.position.set(x, 0.95, z);
  top.castShadow = true;
  world.add(top);

  addObstacleBox(x, z, 4.35, 2.05, 0.18);
}

function buildDecorations() {
  createWindow(-6, -10.03);
  createWindow(6, -10.03);
  createShelf(-5.8, -9.98, ['apple', 'banana', 'carrot']);
  createShelf(5.8, -9.98, ['milk', 'cheese', 'grape']);
  createShelf(0, -9.98, ['tomato', 'blueberry', 'orange']);
  createHangingLamps();
  createRecipeBoard();
  createPlants();
  createKitchenDetails();
}

function createWindow(x, z) {
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.65, 0.12), materials.woodLight);
  frame.position.set(x, 2.95, z);
  frame.castShadow = true;
  world.add(frame);

  const glass = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.36, 0.14), materials.glass);
  glass.position.set(x, 2.95, z + 0.03);
  world.add(glass);

  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 1.29), new THREE.MeshBasicMaterial({color: 0xb7e1eb}));
  sky.position.set(x, 2.95, z + 0.12);
  const sun = new THREE.Mesh(new THREE.CircleGeometry(0.19, 16), new THREE.MeshBasicMaterial({color: 0xffe4a1}));
  sun.position.set(x + 0.55, 3.18, z + 0.14);
  world.add(sky, sun);
  windowSkies.push({sky, sun});
  const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.35, 0.04), materials.chefWhite);
  mullion.position.set(x, 2.95, z + 0.16); world.add(mullion);
}

function createShelf(x, z, foods) {
  const plank = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.16, 0.42), materials.wood);
  plank.position.set(x, 2.45, z);
  plank.castShadow = true;
  world.add(plank);

  foods.forEach((id, index) => {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.42, 18), materials.glass);
    jar.position.set(x - 0.75 + index * 0.75, 2.78, z + 0.03);
    jar.castShadow = true;
    world.add(jar);
    const label = foodSprite(id, 64);
    label.position.set(jar.position.x, 2.81, z + 0.28);
    label.scale.set(0.28, 0.28, 0.28);
    world.add(label);
  });
}

function createHangingLamps() {
  [-5.5, -1.5, 2.5, 6.5].forEach((x) => {
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 10), materials.dark);
    cable.position.set(x, 4.4, -2.5);
    world.add(cable);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.38, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 }));
    shade.position.set(x, 3.72, -2.5);
    shade.castShadow = true;
    world.add(shade);
  });
}

function createRecipeBoard() {
  const board = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.25, 0.12), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 }));
  board.position.set(-8.15, 2.8, -10.0);
  board.castShadow = true;
  world.add(board);
  const title = createTextSprite('ABC 123', 64, '#fef3c7', 'rgba(0,0,0,0)');
  title.position.set(-8.15, 2.86, -9.86);
  title.scale.set(0.72, 0.42, 0.42);
  world.add(title);
}

function createPlants() {
  [-13.2, 13.2].forEach((x) => {
    const potMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.26, 0.55, 18), new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.65 }));
    potMesh.position.set(x, 0.28, 9.2);
    potMesh.castShadow = true;
    world.add(potMesh);
    for (let i = 0; i < 7; i += 1) {
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8), new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.8 }));
      leaf.position.set(x + Math.sin(i) * 0.26, 0.68 + (i % 3) * 0.12, 9.2 + Math.cos(i) * 0.22);
      leaf.scale.set(1.1, 0.45, 0.72);
      leaf.castShadow = true;
      world.add(leaf);
    }
  });
}

function createKitchenDetails() {
  // Fixed props stay on existing worktops: no new collision or collection zones.
  const trim = new THREE.Mesh(new THREE.BoxGeometry(27.8, 0.12, 0.12), materials.wood);
  trim.position.set(0, 1.45, -9.95); world.add(trim);
  [-5.5, 5.5].forEach(x => {
    const board = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.07, 0.72), materials.wood);
    board.position.set(x, 1.14, 3.8); world.add(board);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.26, 0.055, 24), materials.chefWhite);
    plate.position.set(x + 0.65, 1.15, 3.7); world.add(plate);
    const tomato = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8), new THREE.MeshStandardMaterial({color:0xd84c38,roughness:0.35}));
    tomato.position.set(x - 0.2, 1.34, 3.8); world.add(tomato);
    const stem = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.1, 5), materials.mascotCap);
    stem.position.set(x - 0.2, 1.51, 3.8); world.add(stem);
  });
  [-1.5, -6.5].forEach(z => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.06, 0.06), materials.metal);
    rail.position.set(0, 0.65, z + 0.94); world.add(rail);
    [-1.35, 1.35].forEach(x => {
      const mount = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.08, 0.12), materials.metal);
      mount.position.set(x, 0.65, z + 0.89); world.add(mount);
    });
  });
}

function buildLighting() {
  appearanceLights.fill = new THREE.HemisphereLight(0xfff7ed, 0x936343, 1.5);
  appearanceLights.key = new THREE.DirectionalLight(0xfff2da, 2.3);
  appearanceLights.key.position.set(-4, 8, 5);
  appearanceLights.warm = new THREE.PointLight(0xffbd80, 45, 12, 2);
  appearanceLights.warm.position.set(0, 3.3, -0.7);
  scene.add(appearanceLights.fill, appearanceLights.key, appearanceLights.warm);
}

function applyNativeAppearance() {
  redraw = true;
  const dark = window.FamilyV2 && FamilyV2.theme ? FamilyV2.theme() === 'dark' : document.documentElement.dataset.familyTheme === 'dark';
  scene.background.set(dark ? 0x17283d : 0xfff1d6);
  materials.wall.color.set(dark ? 0x647486 : 0xfff4df);
  floor.material.color.set(dark ? 0x8b9dbd : 0xffffff);
  appearanceLights.fill.color.set(dark ? 0x9dbce5 : 0xfff7ed);
  appearanceLights.fill.intensity = dark ? 1.1 : 1.5;
  appearanceLights.key.color.set(dark ? 0xb2ceff : 0xfff2da);
  appearanceLights.key.intensity = dark ? 1.5 : 2.3;
  appearanceLights.warm.intensity = dark ? 60 : 45;
  windowSkies.forEach(({sky, sun}) => {
    sky.material.color.set(dark ? 0x193350 : 0xb7e1eb);
    sun.material.color.set(dark ? 0xe2edff : 0xffe4a1);
  });
  steam.visible = decorativeMotionAllowed();
  if (!decorativeMotionAllowed()) {
    updateItems(0);
    [...state.particles, ...state.tosses].forEach(effect => {
      particleLayer.remove(effect.mesh);
      if (!effect.mesh.isSprite) effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
    });
    state.particles = []; state.tosses = [];
  }
}

function createChef() {
  const palette = CHARACTER_OPTIONS[state.selectedCharacter] || CHARACTER_OPTIONS.pepper;
  const group = buildChef(THREE, palette);
  group.position.set(0, 0, 8.5);
  group.scale.setScalar(palette.scale);
  return group;
}

function animateChefWalk(elapsed) {
  const swing = Math.sin(elapsed * 9) * 0.55;
  chef.userData.leftArm.rotation.x = swing;
  chef.userData.rightArm.rotation.x = -swing;
  chef.userData.leftLeg.rotation.x = -swing * 0.65;
  chef.userData.rightLeg.rotation.x = swing * 0.65;
  chef.position.y = Math.abs(Math.sin(elapsed * 9)) * 0.035;
}

function animateChefIdle(elapsed) {
  if (!decorativeMotionAllowed()) elapsed = 0;
  chef.userData.leftArm.rotation.x = Math.sin(elapsed * 2) * 0.08;
  chef.userData.rightArm.rotation.x = -Math.sin(elapsed * 2) * 0.08;
  chef.userData.leftLeg.rotation.x = 0;
  chef.userData.rightLeg.rotation.x = 0;
  chef.position.y = Math.sin(elapsed * 2.2) * 0.018;
}

function createCookingPot() {
  const group = new THREE.Group();
  group.position.set(0, 0, -2.9);
  addObstacleBox(0, -2.9, 1.9, 1.35, 0.1);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.68, 0.72, 36), materials.metal);
  body.position.y = 0.52;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);
  const soup = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.05, 36), new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.4 }));
  soup.position.y = 0.9;
  group.add(soup);
  const leftHandle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.035, 8, 18), materials.metal);
  leftHandle.position.set(-0.83, 0.56, 0);
  leftHandle.rotation.y = Math.PI / 2;
  const rightHandle = leftHandle.clone();
  rightHandle.position.x = 0.83;
  group.add(leftHandle, rightHandle);
  return group;
}

function createSteamParticles() {
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, depthWrite: false });
  for (let i = 0; i < 8; i += 1) {
    const puff = new THREE.Mesh(new THREE.SphereGeometry(0.13 + i * 0.008, 8, 5), material.clone());
    group.add(puff);
  }
  return group;
}

function createRoundItems(recipe) {
  const positions = [
    // Back row (near back counter)
    [-10.5, -7.5], [-5.5, -8.0], [-3.5, -8.0], [5.5, -8.0], [10.5, -7.5],
    // Upper mid (around second island)
    [-8.5, -5.0], [-3.5, -5.0], [3.5, -5.0], [8.5, -5.0],
    // Center (around main island, sides)
    [-11.5, -1.5], [-4.5, -2.5], [4.5, -2.5], [11.5, -1.5],
    // Lower mid (around small side stations)
    [-8.5, 3.5], [8.5, 3.5],
    // Near front
    [-4.0, 6.5], [4.0, 6.5], [0, 7.0]
  ];
  const required = getRequiredItems(recipe);
  let extras;
  if (state.mode === 'word') {
    const usedLetters = new Set(recipe.word.split(''));
    const alphabet = 'ABCDEFGHIJKLMNOPRSTUVZ'.split('').filter((l) => !usedLetters.has(l));
    extras = shuffle(alphabet).slice(0, Math.max(0, positions.length - required.length)).map((letter, i) => ({
      id: `decoy-${letter}-${i}`,
      emoji: letter,
      color: 'orange',
      letter
    }));
  } else {
    const requiredIds = new Set(required.map((r) => r.id));
    extras = shuffle([...INGREDIENTS]).filter((ing) => !requiredIds.has(ing.id)).slice(0, Math.max(0, positions.length - required.length));
  }
  const allItems = shuffle([...required, ...extras]).slice(0, positions.length);
  return allItems.map((ingredient, index) => ({
    ...ingredient,
    x: positions[index][0],
    z: positions[index][1],
    collected: false,
    meshId: crypto.randomUUID?.() || `${ingredient.id}-${index}-${Date.now()}`
  }));
}

function getRequiredItems(recipe) {
  if (state.mode === 'word') {
    return recipe.word.split('').map((letter, index) => ({
      id: `letter-${letter}-${index}`,
      emoji: letter,
      color: getIngredient(recipe.ingredients[index % recipe.ingredients.length]).color,
      letter
    }));
  }
  if (state.mode === 'count') {
    return Array.from({ length: recipe.count }, () => ({ ...getIngredient(recipe.countIngredient) }));
  }
  if (state.mode === 'color') {
    const colorItems = INGREDIENTS.filter((ingredient) => ingredient.color === recipe.color);
    return Array.from({ length: recipe.colorCount }, (_, index) => ({ ...colorItems[index % colorItems.length] }));
  }
  if (state.mode === 'recipe') {
    return recipe.ingredients.map((id) => ({ ...getIngredient(id) }));
  }
  if (state.mode === 'math') {
    const total = recipe.mathA + recipe.mathB;
    return Array.from({ length: total }, () => ({ ...getIngredient(recipe.countIngredient) }));
  }
  return [];
}

function foodSprite(id, size) {
  const image = document.createElement('canvas');
  image.width = image.height = size;
  drawFood(image.getContext('2d'), id, size);
  const map = new THREE.CanvasTexture(image);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Sprite(new THREE.SpriteMaterial({map, toneMapped:false}));
}

function createItemMeshes() {
  clearItems();
  for (const item of state.items) {
    if (item.collected) continue;
    const group = new THREE.Group();
    group.position.set(item.x, 0.86, item.z);
    // A flat enamel marker carries the colour clue without lighting the whole room.
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.63, 24),
      new THREE.MeshBasicMaterial({color:COLORS[item.color], toneMapped:false}));
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -0.82;
    const label = item.letter
      ? createTextSprite(item.letter, 120, '#1e3a8a', '#fff6dc', 256)
      : foodSprite(item.id, 128);
    label.scale.setScalar(1.52);
    label.material.depthTest = false;
    label.material.depthWrite = false;
    label.renderOrder = 10;
    group.add(ring, label);
    itemLayer.add(group);
    state.itemMeshes.push({ item, group, label });
  }
  updateItems(clock.elapsedTime);
}

function rebuildItemLabels() {
  if (!state.items.length) return;
  createItemMeshes();
}

function clearItems() {
  // Toss sprites share their label texture until the round ends.
  for (const {mesh} of state.tosses) {
    particleLayer.remove(mesh);
    mesh.material.dispose();
  }
  state.tosses = [];
  for (const {mesh} of state.particles) {
    particleLayer.remove(mesh);
    mesh.geometry.dispose();
    mesh.material.dispose();
  }
  state.particles = [];
  for (const entry of state.itemMeshes) {
    disposeObject(entry.group);
    itemLayer.remove(entry.group);
  }
  state.itemMeshes = [];
}

function disposeObject(root) {
  root.traverse((object) => {
    if (object.geometry && !object.isSprite) object.geometry.dispose();
    const materialsToDispose = Array.isArray(object.material) ? object.material : [object.material];
    materialsToDispose.filter(Boolean).forEach((material) => {
      if (Object.values(materials).includes(material)) return;
      if (material.map) material.map.dispose();
      material.dispose();
    });
  });
}

function hideItemMesh(item) {
  const entry = state.itemMeshes.find((candidate) => candidate.item.meshId === item.meshId);
  if (!entry) return;
  entry.group.visible = false;
}

function pulseWrongItem(item) {
  const entry = state.itemMeshes.find((candidate) => candidate.item.meshId === item.meshId);
  if (!entry) return;
  entry.label.scale.setScalar(1.85);
  gameTimers.set(() => entry.label.scale.setScalar(1.52), 180);
}

function spawnSparkles(position, color) {
  if (!decorativeMotionAllowed()) return;
  for (let i = 0; i < 18; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.045 + Math.random() * 0.035, 8, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1 })
    );
    mesh.position.copy(position);
    const angle = Math.random() * Math.PI * 2;
    const speed = 1.2 + Math.random() * 2.4;
    const velocity = new THREE.Vector3(Math.cos(angle) * speed, 1.5 + Math.random() * 1.6, Math.sin(angle) * speed);
    particleLayer.add(mesh);
    state.particles.push({ mesh, velocity, life: 0.55 + Math.random() * 0.35 });
  }
}

function tossToPot(position, label) {
  if (!decorativeMotionAllowed()) return;
  const mesh = label.clone();
  mesh.material = label.material.clone();
  mesh.scale.setScalar(0.95);
  mesh.position.copy(position);
  particleLayer.add(mesh);
  state.tosses.push({
    mesh,
    start: mesh.position.clone(),
    target: new THREE.Vector3(0, 1.2, -2.9),
    progress: 0
  });
}

function getExpectedTarget() {
  const recipe = getCurrentRecipe();
  if (state.mode === 'word') {
    const letter = recipe.word[state.expectedIndex];
    return { type: 'letter', value: letter, label: letter, color: COLORS.blue };
  }
  if (state.mode === 'count' || state.mode === 'math') {
    const ingredient = getIngredient(recipe.countIngredient);
    return { type: 'ingredient', value: ingredient.id, label: `${ingredient.emoji} ${getItemName(ingredient.id)}`, color: COLORS[ingredient.color] };
  }
  if (state.mode === 'color') {
    return { type: 'color', value: recipe.color, label: getColorName(recipe.color), color: COLORS[recipe.color] };
  }
  if (state.mode === 'recipe') {
    const uncollected = recipe.ingredients.filter((id) => !state.collectedIngredientIds.has(id));
    if (!uncollected.length) return null;
    const ingredient = getIngredient(uncollected[0]);
    return { type: 'any-ingredient', value: uncollected, label: uncollected.map((id) => getItemName(id)).join(', '), color: COLORS[ingredient.color] };
  }
  return null;
}

function isCorrectItem(item, expected) {
  if (!expected) return false;
  if (expected.type === 'letter') return item.letter === expected.value;
  if (expected.type === 'any-ingredient') return Array.isArray(expected.value) && expected.value.includes(item.id) && !state.collectedIngredientIds.has(item.id);
  if (expected.type === 'ingredient') return item.id === expected.value;
  return item.color === expected.value;
}

function isRoundComplete() {
  const recipe = getCurrentRecipe();
  if (state.mode === 'word') return state.expectedIndex >= recipe.word.length;
  if (state.mode === 'count') return state.collectedCount >= recipe.count;
  if (state.mode === 'color') return state.collectedCount >= recipe.colorCount;
  if (state.mode === 'recipe') return state.collectedIngredientIds.size >= recipe.ingredients.length;
  if (state.mode === 'math') return state.collectedCount >= recipe.mathA + recipe.mathB;
  return false;
}

function updateHud() {
  if (!getCurrentRecipe()) return;
  const recipe = getCurrentRecipe();
  roundLabel.textContent = `${t('round')} ${state.roundIndex + 1}/${RECIPES.length}: ${getRecipeName(recipe)}`;
  scoreLabel.textContent = `${t('score')}: ${state.stars} ⭐`;
  instructionLabel.textContent = getInstructionText();
  progressLabel.textContent = buildProgressText(recipe);
}

function getInstructionText() {
  const recipe = getCurrentRecipe();
  if (!recipe) return '';
  if (state.mode === 'word') {
    return t('wordInstruction', { word: recipe.word, target: recipe.word[state.expectedIndex] || recipe.word.at(-1) });
  }
  if (state.mode === 'count') {
    return t('countInstruction', { count: recipe.count, ingredient: t(`countNames.${recipe.countIngredient}`), current: state.collectedCount });
  }
  if (state.mode === 'color') {
    return t('colorInstruction', { color: getColorName(recipe.color), current: state.collectedCount, count: recipe.colorCount });
  }
  if (state.mode === 'recipe') {
    const remaining = recipe.ingredients
      .filter((id) => !state.collectedIngredientIds.has(id))
      .map((id) => `${getIngredient(id).emoji} ${getItemName(id)}`)
      .join(', ');
    return t('recipeInstruction', { name: getRecipeName(recipe), remaining });
  }
  if (state.mode === 'math') {
    return t('mathInstruction', { a: recipe.mathA, b: recipe.mathB, ingredient: t(`countNames.${recipe.countIngredient}`), current: state.collectedCount, total: recipe.mathA + recipe.mathB });
  }
  return '';
}

function buildProgressText(recipe) {
  if (state.mode === 'word') {
    const done = recipe.word.slice(0, state.expectedIndex).split('').join(' ');
    const pending = recipe.word.slice(state.expectedIndex).replace(/./g, '_').split('').join(' ');
    return `${t('target')}: ${done} ${pending}`.trim();
  }
  if (state.mode === 'recipe') {
    const done = recipe.ingredients.filter((id) => state.collectedIngredientIds.has(id)).map((id) => getIngredient(id).emoji).join(' ');
    const todo = recipe.ingredients.filter((id) => !state.collectedIngredientIds.has(id)).map((id) => getIngredient(id).emoji).join(' ');
    return `${done ? `✅ ${done}  ` : ''}➜ ${todo}`;
  }
  if (state.mode === 'math') {
    return `${recipe.mathA} + ${recipe.mathB} = ${recipe.mathA + recipe.mathB}  ·  ${state.collectedCount}/${recipe.mathA + recipe.mathB}`;
  }
  const target = state.mode === 'count' ? recipe.count : recipe.colorCount;
  return `${t('target')}: ${state.collectedCount}/${target}`;
}

function buildSummaryLine(recipe) {
  if (state.mode === 'word') return recipe.word;
  if (state.mode === 'count') return `${recipe.count} ${t(`countNames.${recipe.countIngredient}`)}`;
  if (state.mode === 'color') return getColorName(recipe.color);
  if (state.mode === 'recipe') return recipe.ingredients.map((id) => getIngredient(id).emoji).join(' + ');
  if (state.mode === 'math') return `${recipe.mathA} + ${recipe.mathB} = ${recipe.mathA + recipe.mathB}`;
  return '';
}

function applyTranslations() {
  document.querySelectorAll('[data-i18n]').forEach((element) => {
    element.textContent = t(element.dataset.i18n);
  });
  document.documentElement.lang = state.locale;
  updateSoundButton();
  pauseButton.textContent = state.paused ? t('resume') : t('pause');
}

function showFeedback(message, color) {
  state.feedback = message;
  feedbackLabel.textContent = message;
  feedbackLabel.style.color = color;
}

function pickMessage(key, replacements = {}) {
  const messages = translate(state.locale, key);
  const selected = Array.isArray(messages)
    ? messages[Math.floor(Math.random() * messages.length)]
    : String(messages);

  return selected.replace(/\{(\w+)\}/g, (_, name) => replacements[name] ?? '');
}

function createTextSprite(text, size = 64, color = '#111827', background = 'rgba(255,255,255,0.9)', canvasSize = 256) {
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = canvasSize;
  textureCanvas.height = canvasSize;
  const ctx = textureCanvas.getContext('2d');
  function paintText() {
    ctx.clearRect(0, 0, canvasSize, canvasSize);
    if (background !== 'rgba(255,255,255,0)' && background !== 'transparent') {
      ctx.fillStyle = background;
      roundedRect(ctx, canvasSize * 0.07, canvasSize * 0.07, canvasSize * 0.86, canvasSize * 0.86, canvasSize * 0.188);
      ctx.fill();
    }
    ctx.fillStyle = color;
    ctx.font = `400 ${size}px "${window.FamilyV2 ? FamilyV2.fontFamily : 'Family School'}", cursive`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, canvasSize / 2, canvasSize / 2 + canvasSize * 0.051);

  }
  paintText();
  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const material = new THREE.SpriteMaterial({ map: texture, transparent: true });
  const sprite = new THREE.Sprite(material);
  sprite.userData.refreshText = () => { paintText(); texture.needsUpdate = true; };
  return sprite;
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + width, y, x + width, y + height, radius);
  ctx.arcTo(x + width, y + height, x, y + height, radius);
  ctx.arcTo(x, y + height, x, y, radius);
  ctx.arcTo(x, y, x + width, y, radius);
  ctx.closePath();
}

function speakCurrentInstruction() {
  speak(getInstructionText());
}

function speak(message) {
  if (educationLocked || familyFrozen || graphicsLost || document.hidden || !state.soundEnabled || !('speechSynthesis' in window) || !message) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = state.locale === 'es' ? 'es-ES' : 'en-US';
  utterance.rate = 0.92;
  utterance.pitch = 1.08;
  window.speechSynthesis.speak(utterance);
}

function playTone(frequency, duration, type) {
  if (educationLocked || familyFrozen || graphicsLost || document.hidden || !state.soundEnabled) return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return;
  const audioContext = new AudioContext();
  activeAudio.add(audioContext);
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0.001, audioContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.11, audioContext.currentTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioContext.destination);
  oscillator.start();
  oscillator.stop(audioContext.currentTime + duration);
  oscillator.addEventListener('ended', () => { activeAudio.delete(audioContext); audioContext.close().catch(() => {}); });
}

function playSuccessMelody() {
  [520, 660, 780, 1040].forEach((frequency, index) => gameTimers.set(() => playTone(frequency, 0.12, 'sine'), index * 120));
}

function updateSoundButton() {
  soundButton.textContent = state.soundEnabled ? t('soundOn') : t('soundOff');
}

function getCurrentRecipe() {
  return RECIPES[state.roundIndex];
}

function getIngredient(id) {
  return INGREDIENTS.find((ingredient) => ingredient.id === id) || INGREDIENTS[0];
}

function getRecipeName(recipe) {
  return translate(state.locale, `recipeNames.${recipe.id}`);
}

function getItemName(id) {
  return translate(state.locale, `itemNames.${id}`);
}

function getColorName(color) {
  return translate(state.locale, `colorNames.${color}`);
}

function t(key, replacements) {
  return translate(state.locale, key, replacements);
}

function hasInput(...keys) {
  for (const held of pointers.values()) if (keys.includes(held.direction)) return true;
  return keys.some(key => state.keys.has(key) || taps.has(key));
}

function saveState() {
  try { window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
    locale: state.locale,
    soundEnabled: state.soundEnabled,
    selectedCharacter: state.selectedCharacter
  })); } catch (_) { /* Storage is optional; keep play state in memory. */ }
}

function loadSavedState() {
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function shuffle(values) {
  for (let index = values.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [values[index], values[swapIndex]] = [values[swapIndex], values[index]];
  }
  return values;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function registerFamilyV2() {
  if(!window.FamilyV2)return;
  FamilyV2.register({
    home: showMenu,
    pause() {
      familyWasPaused = state.paused;
      familyFrozen = true;
      suspendGame();
    },
    resume() {
      familyFrozen = false;
      state.paused = familyWasPaused;
      resumeGame();
    }
  });
  FamilyV2.fontReady.then(()=>{scene.traverse(node => { if(node.userData.refreshText) node.userData.refreshText(); });});
}
document.addEventListener('DOMContentLoaded',registerFamilyV2);registerFamilyV2();
