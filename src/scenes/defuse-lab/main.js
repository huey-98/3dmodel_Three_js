import * as THREE from 'three';
import { createPerfStats } from '@shared/perfStats.js';
import { createDefuseRound } from '@shared/defuse/createDefuseRound.js';
import { createCarbine } from '@shared/weapons/createCarbine.js';
import { missShot } from '@shared/shotResult.js';
import { createLabArena, LAB_GROUND_Y, LAB_SITE, LAB_SPAWNS } from './arena.js';
import { createLabPlayer } from './player.js';
import { createLabCombat } from './combat.js';

const ROUND_SECONDS = 45;
const BOMB_SECONDS = 20;
const PLANT_SECONDS = 3;
const DEFUSE_SECONDS = 5;
const DEFUSE_RADIUS = 1.65;
const WIN_TARGET = 3;
const MOVE_STEP_LIMIT = 0.05;
const HOLD_GAP_LIMIT = 0.5;
const OTHER_SIDE = { attack: 'defense', defense: 'attack' };

const ui = {};
for (const id of [
  'viewport', 'round-number', 'phase', 'timer', 'attack-score', 'defense-score', 'side',
  'reticle', 'guidance', 'hint', 'interaction', 'interaction-label', 'progress', 'takeover-shortcut',
  'controls', 'status', 'primary-action', 'take-defense', 'restart',
  'setup', 'side-choice', 'duel', 'player-hp', 'player-hp-value', 'player-hp-label',
  'bot-hp', 'bot-hp-value', 'bot-hp-label', 'combat-feedback', 'observer-note',
]) {
  ui[id] = document.getElementById(id);
}

const params = new URLSearchParams(location.search);
let mode = params.get('mode') === '1v1' ? '1v1' : 'solo';
let playerSide = params.get('side') === 'defense' ? 'defense' : 'attack';
if (mode === 'solo') playerSide = 'attack';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8fabb7);
scene.fog = new THREE.Fog(0x8fabb7, 35, 90);
scene.add(new THREE.HemisphereLight(0xe2f2ff, 0x4c5559, 1.5));
const sun = new THREE.DirectionalLight(0xffead2, 2.1);
sun.position.set(-10, 20, 12);
scene.add(sun);

const camera = new THREE.PerspectiveCamera(74, 1, 0.05, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
ui.viewport.append(renderer.domElement);
const perf = createPerfStats({ renderer, name: 'defuse-lab' });

const arena = createLabArena(scene);
const player = createLabPlayer({ scene, camera, domElement: renderer.domElement, canOccupy: arena.canOccupy });
const combat = createLabCombat({ scene, arena });

function createRules() {
  return createDefuseRound({
    site: LAB_SITE,
    groundY: LAB_GROUND_Y,
    initialSide: playerSide,
    roundSeconds: ROUND_SECONDS,
    bombSeconds: BOMB_SECONDS,
    plantSeconds: PLANT_SECONDS,
    defuseSeconds: DEFUSE_SECONDS,
    defuseRadius: DEFUSE_RADIUS,
    winTarget: WIN_TARGET,
    combat: mode === '1v1',
  });
}

let rules = createRules();
let ruleAt = null;
let frameAt = performance.now();
let holding = false;
let lockError = false;
let opponentSample = { holding: false, grounded: false, position: null };

combat.setEnabled(mode === '1v1');
combat.reset(playerSide);
player.reset(LAB_SPAWNS[playerSide]);

const gunMotionFrom = new THREE.Vector3().copy(player.getPosition());
function syncGunMotionOrigin() {
  gunMotionFrom.copy(player.getPosition());
}

const beacon = new THREE.Group();
const ring = new THREE.Mesh(
  new THREE.RingGeometry(DEFUSE_RADIUS - 0.035, DEFUSE_RADIUS, 56),
  new THREE.MeshBasicMaterial({ color: 0xffc265 }),
);
ring.rotation.x = -Math.PI / 2;
ring.position.y = 0.025;
const core = new THREE.Mesh(
  new THREE.OctahedronGeometry(0.25),
  new THREE.MeshBasicMaterial({ color: 0xffba52 }),
);
beacon.add(ring, core);
beacon.visible = false;
scene.add(beacon);

const sideLabel = { attack: '攻方', defense: '守方' };
const resultLabel = {
  'round-timeout': '回合时间用尽，信标未放置',
  defused: '守方已解除信标',
  detonated: '信标倒计时完成',
  elimination: '对手被淘汰',
};

function hasLock() {
  return document.pointerLockElement === renderer.domElement;
}

function canUseGun() {
  if (mode !== '1v1' || ruleAt === null || !hasLock() || document.hidden || !document.hasFocus()) return false;
  const state = rules.getState();
  return state.phase !== 'ended' && state.alive?.[playerSide] !== false;
}

const gun = createCarbine({
  scene,
  camera,
  domElement: renderer.domElement,
  isFirstPerson: canUseGun,
  traceWorld: arena.traceWorld,
  hudRoot: document.body,
  getSound: () => true,
  onShot: (shot) => {
    if (!canUseGun()) return missShot();
    // 射击事件先推进真实时钟，再结算命中；长帧后失效的 E 长按不能补算。
    const now = performance.now();
    const recent = now - frameAt <= HOLD_GAP_LIMIT * 1000;
    advanceRound(now, recent && holding);
    const state = rules.getState();
    if (state.phase === 'ended' || state.alive?.[playerSide] === false) return missShot();
    const result = combat.resolveShot({ ...shot, state });
    if (result.eliminated) handleElimination(result.eliminated);
    return result;
  },
});

if (params.has('stats')) {
  window.__defuseLab = {
    scene,
    camera,
    combat,
    getState: () => rules.getState(),
    getPlayerPosition: () => player.getPosition(),
  };
}

function clearInteraction() {
  holding = false;
  rules.cancelInteraction();
}

function clearInputs() {
  clearInteraction();
  player.clearInput();
}

function clearPlayerInteraction() {
  holding = false;
  if (mode === 'solo') rules.cancelInteraction();
}

function finishRound() {
  clearInputs();
  if (hasLock()) document.exitPointerLock();
}

function advanceRound(now, allowHold = false) {
  if (ruleAt === null || now <= ruleAt) return;
  const dt = (now - ruleAt) / 1000;
  ruleAt = now;
  const before = rules.getState();
  const playerInput = {
    holding: allowHold && holding,
    grounded: player.isGrounded(),
    position: player.getPosition(),
  };
  if (mode === '1v1') rules.step(dt, { ...playerInput, opponent: opponentSample });
  else rules.step(dt, playerInput);
  const after = rules.getState();
  if (after.phase !== before.phase) clearInteraction();
  if (after.phase === 'ended' && before.phase !== 'ended') finishRound();
}

function canTakeDefense(state) {
  return mode === 'solo' && ruleAt !== null && state.phase === 'planted' && state.side === 'attack';
}

function instruction(state) {
  const { x, z } = player.getPosition();
  const grounded = player.isGrounded();
  const inSite = x >= LAB_SITE.minX && x <= LAB_SITE.maxX && z >= LAB_SITE.minZ && z <= LAB_SITE.maxZ;
  if (state.phase === 'live') {
    if (mode === '1v1' && playerSide === 'defense') return '守住信标区；机器人放置信标后进入圆环长按 E 解除';
    if (!inSite) return '前往地面标记区放置信标';
    return grounded ? `长按 E · 放置信标（${PLANT_SECONDS} 秒）` : '着地后可放置信标';
  }
  if (mode === '1v1') {
    if (playerSide === 'attack') return '信标已放置；左键射击机器人，阻止其解除';
    if (Math.hypot(x - state.bomb.x, z - state.bomb.z) > DEFUSE_RADIUS) return '进入信标周围的圆环';
    return grounded ? `长按 E · 解除信标（${DEFUSE_SECONDS} 秒）` : '着地后可解除信标';
  }
  if (state.side === 'attack') return '信标已放置；可等待倒计时，或接管守方测试解除';
  if (Math.hypot(x - state.bomb.x, z - state.bomb.z) > DEFUSE_RADIUS) return '进入信标周围的圆环';
  return grounded ? `长按 E · 解除信标（${DEFUSE_SECONDS} 秒）` : '着地后可解除信标';
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function updateDuel(state, started) {
  const show = mode === '1v1' && started;
  ui.duel.hidden = !show;
  if (!show) return;
  const info = combat.getState();
  const max = Math.max(1, Number.isFinite(info.maxHp) ? info.maxHp : 100);
  const playerHp = THREE.MathUtils.clamp(Number.isFinite(info.playerHp) ? info.playerHp : max, 0, max);
  const botHp = THREE.MathUtils.clamp(Number.isFinite(info.botHp) ? info.botHp : max, 0, max);
  ui['player-hp'].max = max;
  ui['player-hp'].value = playerHp;
  ui['bot-hp'].max = max;
  ui['bot-hp'].value = botHp;
  setText(ui['player-hp-value'], String(Math.round(playerHp)));
  setText(ui['bot-hp-value'], String(Math.round(botHp)));
  setText(ui['player-hp-label'], `你 · ${sideLabel[playerSide]}`);
  setText(ui['bot-hp-label'], `机器人 · ${sideLabel[OTHER_SIDE[playerSide]]}`);
  const feedback = info.feedback || '';
  setText(ui['combat-feedback'], feedback);
  ui['combat-feedback'].hidden = !feedback;
}

function updateSetup(state) {
  const locked = ruleAt !== null && state.phase !== 'ended';
  for (const button of ui.setup.querySelectorAll('[data-mode]')) {
    button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
    button.disabled = locked;
  }
  for (const button of ui.setup.querySelectorAll('[data-side]')) {
    button.setAttribute('aria-pressed', String(button.dataset.side === playerSide));
    button.disabled = locked || mode === 'solo';
  }
  ui['side-choice'].hidden = mode === 'solo';
}

function updateHud(state) {
  const started = ruleAt !== null;
  const ended = state.phase === 'ended';
  const playerAlive = state.alive ? state.alive[playerSide] !== false : true;
  const observing = mode === '1v1' && started && !ended && !playerAlive && playerSide === 'attack';
  const playing = started && !ended && hasLock();
  const takeDefense = canTakeDefense(state);
  const seconds = Math.ceil(state.timeLeft);
  const activeSide = mode === '1v1' ? playerSide : state.side;

  setText(ui['round-number'], `第 ${state.round} 回合`);
  setText(ui.phase, !started ? '等待开始' : state.matchOver ? '比赛结束' : ended ? '回合结束' : state.phase === 'planted' ? '信标倒计时' : '等待放置');
  setText(ui.timer, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  ui.timer.dataset.urgent = String(started && !ended && seconds <= 8);
  setText(ui['attack-score'], String(state.score.attack));
  setText(ui['defense-score'], String(state.score.defense));
  setText(ui.side, mode === '1v1'
    ? `你 · ${sideLabel[playerSide]} / 机器人 · ${sideLabel[OTHER_SIDE[playerSide]]}`
    : `当前阵营 · ${sideLabel[state.side]}`);
  ui.side.dataset.side = activeSide;

  ui.reticle.hidden = !playing || !playerAlive;
  ui.guidance.hidden = !playing;
  ui['takeover-shortcut'].hidden = !takeDefense;
  ui['observer-note'].hidden = !observing || !playing;
  ui.interaction.hidden = !state.interaction;
  if (playing) {
    setText(ui.hint, observing
      ? '你已被淘汰。可移动鼠标观察；机器人会继续走位并尝试解除信标。'
      : instruction(state));
  }
  if (state.interaction) {
    const { kind, progress } = state.interaction;
    ui.progress.value = progress;
    ui.progress.dataset.kind = kind;
    setText(ui['interaction-label'], kind === 'plant' ? '正在放置' : '正在解除');
  } else if (ui.progress.value !== 0) {
    ui.progress.value = 0;
  }

  updateDuel(state, started);
  updateSetup(state);

  ui.controls.hidden = playing;
  ui['take-defense'].hidden = !takeDefense;
  ui['take-defense'].disabled = !takeDefense;
  ui.restart.hidden = !started;
  ui['primary-action'].hidden = state.matchOver;
  if (!playing) {
    setText(ui['primary-action'], !started ? '开始测试' : ended ? '下一回合' : '继续控制');
    if (ended) {
      const outcome = state.matchOver ? '赢得比赛' : '赢得本回合';
      setText(ui.status, mode === '1v1'
        ? `${state.winner === playerSide ? '你' : '机器人'}（${sideLabel[state.winner]}）${outcome}：${resultLabel[state.reason]}。`
        : `${sideLabel[state.winner]}${outcome}：${resultLabel[state.reason]}。`);
    } else if (lockError) {
      setText(ui.status, '未能锁定鼠标。请用支持鼠标锁定的桌面浏览器后重试。');
    } else if (started) {
      setText(ui.status, observing
        ? '你已被淘汰。鼠标已释放，回合继续计时；点击「继续控制」回到观战。'
        : '鼠标已释放，回合继续计时。');
    } else {
      setText(ui.status, mode === '1v1'
        ? `1v1：你控制${sideLabel[playerSide]}，机器人控制${sideLabel[OTHER_SIDE[playerSide]]}。先取得 ${WIN_TARGET} 分的一方获胜。`
        : `在标记区放置信标，再接管防守方测试解除。先取得 ${WIN_TARGET} 分的一方获胜。`);
    }
  }
}

function reportLockError() {
  if (ruleAt === null || hasLock()) return;
  lockError = true;
  updateHud(rules.getState());
}

function requestControl() {
  lockError = false;
  if (hasLock()) return;
  try {
    renderer.domElement.requestPointerLock()?.catch(reportLockError);
  } catch {
    reportLockError();
  }
}

function startMatch() {
  clearInputs();
  rules.resetMatch(playerSide);
  combat.setEnabled(mode === '1v1');
  combat.reset(playerSide);
  player.reset(LAB_SPAWNS[playerSide]);
  syncGunMotionOrigin();
  gun.refillAmmo();
  opponentSample = { holding: false, grounded: false, position: null };
  ruleAt = performance.now();
  lockError = false;
  requestControl();
  updateHud(rules.getState());
}

function nextRound() {
  clearInputs();
  const now = performance.now();
  advanceRound(now);
  if (!rules.nextRound()) {
    updateHud(rules.getState());
    return;
  }
  combat.reset(playerSide);
  player.reset(LAB_SPAWNS[playerSide]);
  syncGunMotionOrigin();
  gun.refillAmmo();
  opponentSample = { holding: false, grounded: false, position: null };
  ruleAt = now;
  requestControl();
  updateHud(rules.getState());
}

function takeDefense() {
  if (mode !== 'solo') return;
  clearInputs();
  advanceRound(performance.now());
  if (!rules.takeDefense()) return;
  player.reset(LAB_SPAWNS.defense);
  requestControl();
  updateHud(rules.getState());
}

function applySetup(nextMode, nextSide) {
  clearInputs();
  mode = nextMode;
  playerSide = nextMode === '1v1' ? nextSide : 'attack';
  rules = createRules();
  rules.resetMatch(playerSide);
  combat.setEnabled(mode === '1v1');
  combat.reset(playerSide);
  player.reset(LAB_SPAWNS[playerSide]);
  syncGunMotionOrigin();
  gun.refillAmmo();
  opponentSample = { holding: false, grounded: false, position: null };
  ruleAt = null;
  lockError = false;
  updateHud(rules.getState());
}

function handleElimination(side) {
  const before = rules.getState();
  if (!rules.eliminate(side)) return;
  const state = rules.getState();
  if (state.phase === 'ended' && before.phase !== 'ended') {
    finishRound();
  } else if (side === playerSide && playerSide === 'attack' && state.phase === 'planted') {
    // 攻方已下包后阵亡不结束回合：保持锁定，只禁止移动和射击，机器人继续解除。
    holding = false;
    player.clearInput();
  }
  updateHud(state);
}


ui['primary-action'].addEventListener('click', () => {
  if (ruleAt === null) {
    startMatch();
    return;
  }
  const now = performance.now();
  clearInputs();
  opponentSample = { ...opponentSample, holding: false };
  advanceRound(now);
  if (rules.getState().phase === 'ended') nextRound();
  else {
    requestControl();
    updateHud(rules.getState());
  }
});
ui['take-defense'].addEventListener('click', takeDefense);
ui.restart.addEventListener('click', startMatch);
ui.setup.addEventListener('click', (event) => {
  const modeButton = event.target.closest('[data-mode]');
  const sideButton = event.target.closest('[data-side]');
  if (!modeButton && !sideButton) return;
  const state = rules.getState();
  if (ruleAt !== null && state.phase !== 'ended') return;
  if (modeButton) {
    if (modeButton.dataset.mode === mode) return;
    applySetup(modeButton.dataset.mode, playerSide);
  } else if (mode === '1v1' && sideButton.dataset.side !== playerSide) {
    applySetup(mode, sideButton.dataset.side);
  }
});

addEventListener('keydown', (event) => {
  if (!hasLock() || document.hidden || !document.hasFocus() || ruleAt === null || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Escape') {
    interruptControl();
    if (hasLock()) document.exitPointerLock();
    return;
  }
  const state = rules.getState();
  const playerAlive = state.alive ? state.alive[playerSide] !== false : true;
  if (event.code === 'KeyE' && !holding && state.phase !== 'ended' && playerAlive) {
    advanceRound(performance.now());
    if (rules.getState().phase !== 'ended') holding = true;
  }
  if (event.code === 'KeyT' && mode === 'solo' && canTakeDefense(state)) takeDefense();
});
addEventListener('keyup', (event) => {
  if (event.code !== 'KeyE') return;
  clearPlayerInteraction();
  advanceRound(performance.now());
  updateHud(rules.getState());
});
function interruptControl() {
  clearInputs();
  opponentSample = { ...opponentSample, holding: false };
  advanceRound(performance.now());
  updateHud(rules.getState());
}

addEventListener('blur', () => {
  interruptControl();
  if (hasLock()) document.exitPointerLock();
});
document.addEventListener('visibilitychange', () => {
  interruptControl();
  if (document.hidden && hasLock()) document.exitPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  if (hasLock()) {
    lockError = false;
    if (ui.controls.contains(document.activeElement)) document.activeElement.blur();
  }
  interruptControl();
  if (hasLock() && (ruleAt === null || rules.getState().phase === 'ended')) document.exitPointerLock();
});
document.addEventListener('pointerlockerror', reportLockError);

function resize() {
  const { clientWidth, clientHeight } = ui.viewport;
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(clientWidth, clientHeight);
}
addEventListener('resize', resize);
resize();
updateHud(rules.getState());

renderer.setAnimationLoop(() => {
  perf.beginFrame();
  const now = performance.now();
  const frameGap = (now - frameAt) / 1000;
  frameAt = now;
  const allowInput = hasLock() && document.hasFocus() && !document.hidden;
  const validHoldSample = allowInput && frameGap <= HOLD_GAP_LIMIT;
  const before = rules.getState();
  const playerAlive = before.alive ? before.alive[playerSide] !== false : true;
  // 长帧不补算交互，但未失焦时保留按键，下一次有效帧可接续移动和重新累计交互。
  if (!allowInput) {
    clearInputs();
    opponentSample = { ...opponentSample, holding: false };
  } else {
    if (!validHoldSample) {
      rules.cancelInteraction();
      opponentSample = { ...opponentSample, holding: false };
    }
    if (before.phase !== 'ended') {
      player.update(playerAlive ? Math.min(frameGap, MOVE_STEP_LIMIT) : 0);
    }
  }
  const weaponDt = Math.min(frameGap, MOVE_STEP_LIMIT);
  const weaponPosition = player.getPosition();
  const weaponTravel = Math.hypot(weaponPosition.x - gunMotionFrom.x, weaponPosition.z - gunMotionFrom.z);
  gunMotionFrom.copy(weaponPosition);
  const weaponSpeed = weaponDt > 0 ? weaponTravel / weaponDt : 0;
  gun.update(weaponDt, {
    moving: weaponSpeed > 0.3,
    running: weaponSpeed > 5.5,
    airborne: !player.isGrounded(),
  });
  gun.kick();
  // 先按上一帧机器人样本推进规则和计时，再更新机器人本帧行动。
  advanceRound(now, validHoldSample);

  if (mode === '1v1') {
    const state = rules.getState();
    const allowCombat = allowInput && validHoldSample && state.phase !== 'ended';
    const result = combat.update(Math.min(frameGap, MOVE_STEP_LIMIT), {
      state,
      playerPosition: player.getPosition(),
      allowCombat,
    });
    const sample = combat.getOpponentInput();
    if (sample) {
      opponentSample = {
        holding: allowCombat && !!sample.holding,
        grounded: !!sample.grounded,
        position: sample.position,
      };
    }
    if (result) handleElimination(result.eliminated);
  }

  const state = rules.getState();
  updateHud(state);

  beacon.visible = state.phase === 'planted';
  if (beacon.visible) {
    beacon.position.set(state.bomb.x, state.bomb.y, state.bomb.z);
    core.position.y = 0.37 + 0.06 * Math.sin(now / 220);
    core.rotation.y = now / 850;
  }
  renderer.render(scene, camera);
  gun.render(renderer);
  perf.endFrame(now);
});
