import * as THREE from 'three';
import { createSceneRenderer } from '@shared/playSettings.js';
import { createPerfStats } from '@shared/perfStats.js';
import { createDefuseRound } from '@shared/defuse/createDefuseRound.js';
import { createCarbine } from '@shared/weapons/createCarbine.js';
import { missShot } from '@shared/shotResult.js';
import { createLabArena, LAB_GROUND_Y, LAB_SITES, LAB_SPAWNS, LAB_TEAM_SPAWNS } from './arena.js';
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
const SIDES = ['attack', 'defense'];
const ROSTER = Object.fromEntries(SIDES.map((side) => [
  side, LAB_TEAM_SPAWNS[side].map((_, index) => `${side}-${index + 1}`),
]));

const ui = {};
for (const id of [
  'viewport', 'round-number', 'phase', 'timer', 'attack-score', 'defense-score', 'side',
  'reticle', 'guidance', 'hint', 'interaction', 'interaction-label', 'progress', 'takeover-shortcut',
  'controls', 'status', 'primary-action', 'take-defense', 'restart',
  'setup', 'side-choice', 'team-status', 'attack-count', 'defense-count', 'attack-roster',
  'defense-roster', 'combat-feedback', 'observer-note', 'team-help',
]) {
  ui[id] = document.getElementById(id);
}

const params = new URLSearchParams(location.search);
const requestedMode = params.get('mode');
let mode = requestedMode === '3v3' || requestedMode === '1v1' ? '3v3' : 'solo';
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
const renderer = createSceneRenderer();
ui.viewport.append(renderer.domElement);
const perf = createPerfStats({ renderer, scene, camera, renderFrame, name: 'defuse-lab' });

const arena = createLabArena(scene);
const player = createLabPlayer({ camera, domElement: renderer.domElement, canOccupy: arena.canOccupy });
const combat = createLabCombat({ scene, arena, defuseRadius: DEFUSE_RADIUS });

function createRules() {
  return createDefuseRound({
    sites: LAB_SITES,
    groundY: LAB_GROUND_Y,
    initialSide: playerSide,
    roundSeconds: ROUND_SECONDS,
    bombSeconds: BOMB_SECONDS,
    plantSeconds: PLANT_SECONDS,
    defuseSeconds: DEFUSE_SECONDS,
    defuseRadius: DEFUSE_RADIUS,
    winTarget: WIN_TARGET,
    combat: mode === '3v3',
    roster: mode === '3v3' ? ROSTER : undefined,
  });
}

let rules = createRules();
let ruleAt = null;
let frameAt = performance.now();
let holding = false;
let lockError = false;
let botInputs = [];
let team = null;
let viewedId = null;

const gunMotionFrom = new THREE.Vector3();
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
  elimination: '另一方已全员淘汰',
};

function hasLock() {
  return document.pointerLockElement === renderer.domElement;
}

function canReceiveInput() {
  return hasLock() && !document.hidden && document.hasFocus();
}

function inputIsRecent(now) {
  return canReceiveInput() && now - frameAt <= HOLD_GAP_LIMIT * 1000;
}

function controlledActor() {
  return team?.actors.find(({ id }) => id === team.controlledId);
}

function spectatedActor() {
  if (controlledActor()?.hp > 0) return null;
  return team?.actors.find(({ id, hp }) => id === viewedId && hp > 0) ?? null;
}

function canUseGun() {
  return mode === '3v3' && ruleAt !== null && canReceiveInput()
    && controlledActor()?.hp > 0 && rules.getState().phase !== 'ended';
}

const gun = createCarbine({
  scene,
  camera,
  renderer,
  domElement: renderer.domElement,
  isFirstPerson: canUseGun,
  canSelect: () => mode === '3v3' && ruleAt !== null
    && controlledActor()?.hp > 0 && rules.getState().phase !== 'ended',
  traceWorld: arena.traceWorld,
  hudRoot: document.body,
  getSound: () => true,
  onShot: (shot) => {
    if (!canUseGun()) return missShot();
    const now = performance.now();
    advanceRound(now, inputIsRecent(now));
    const state = rules.getState();
    if (state.phase === 'ended') return missShot();
    const result = combat.resolveShot({ ...shot, state });
    updateCombatState(result.eliminated);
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
    getViewActorId: () => viewedId,
  };
}

function clearInteraction() {
  holding = false;
  rules.cancelInteraction();
}

function clearInputs() {
  clearInteraction();
  player.clearInput();
  botInputs = [];
}

function clearPlayerInteraction() {
  holding = false;
  if (mode === 'solo') rules.cancelInteraction();
  else rules.cancelInteraction(team.controlledId);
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
  if (mode === '3v3') {
    const actors = allowHold ? [...botInputs] : [];
    const actor = controlledActor();
    if (actor?.hp > 0 && playerInput.holding) actors.unshift({ id: actor.id, ...playerInput });
    rules.step(dt, { actors });
  } else {
    rules.step(dt, playerInput);
  }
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
  const activeSide = mode === '3v3' ? playerSide : state.side;
  if (state.phase === 'live') {
    if (activeSide === 'defense') return '与队友分守 A、B 点';
    const siteId = Object.keys(LAB_SITES).find((id) => {
      const { minX, maxX, minZ, maxZ } = LAB_SITES[id];
      return x >= minX && x <= maxX && z >= minZ && z <= maxZ;
    });
    if (!siteId) return '沿 A 通、B 通或中门前往包点放置信标';
    return grounded ? `${siteId} 点 · 长按 E 放置信标（${PLANT_SECONDS} 秒）` : '着地后可放置信标';
  }
  const siteLabel = `${state.bomb.siteId} 点`;
  if (activeSide === 'attack') {
    return mode === '3v3' ? `守住 ${siteLabel} 的信标` : `${siteLabel} 信标已放置，可接管守方测试解除`;
  }
  if (Math.hypot(x - state.bomb.x, z - state.bomb.z) > DEFUSE_RADIUS) return `前往 ${siteLabel}，进入信标周围的圆环`;
  return grounded ? `长按 E · 解除信标（${DEFUSE_SECONDS} 秒）` : '着地后可解除信标';
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

const rosterRows = new Map();
for (const side of SIDES) {
  for (const [index, id] of ROSTER[side].entries()) {
    const row = document.createElement('div');
    row.className = 'hp-row';
    row.dataset.actor = id;
    const label = document.createElement('span');
    const hp = document.createElement('progress');
    const value = document.createElement('b');
    const name = `${index + 1} 号`;
    hp.setAttribute('aria-label', `${sideLabel[side]} ${name}生命值`);
    row.append(label, hp, value);
    ui[`${side}-roster`].append(row);
    rosterRows.set(id, { row, label, hp, value, name });
  }
}

function updateTeamHud(state, started) {
  ui['team-status'].hidden = mode !== '3v3' || !started;
  if (ui['team-status'].hidden) return;
  for (const side of SIDES) {
    setText(ui[`${side}-count`], `${sideLabel[side]} · ${state.aliveCount[side]}/${ROSTER[side].length} 存活`);
  }
  for (const actor of team.actors) {
    const { row, label, hp, value, name } = rosterRows.get(actor.id);
    const viewed = actor.id === viewedId;
    const deadAttr = String(actor.hp <= 0);
    const viewAttr = String(viewed);
    if (row.dataset.dead !== deadAttr) row.dataset.dead = deadAttr;
    if (row.dataset.viewed !== viewAttr) row.dataset.viewed = viewAttr;
    if (hp.max !== actor.maxHp) hp.max = actor.maxHp;
    if (hp.value !== actor.hp) hp.value = actor.hp;
    setText(value, String(Math.round(actor.hp)));
    setText(label, viewed ? `${name} ${actor.id === team.controlledId ? '你' : '观战'}` : name);
  }
  setText(ui['combat-feedback'], team.feedback);
  ui['combat-feedback'].hidden = !team.feedback;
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
  ui['team-help'].hidden = mode === 'solo';
}

function updateHud(state) {
  const started = ruleAt !== null;
  const ended = state.phase === 'ended';
  const playerAlive = mode === 'solo' || controlledActor()?.hp > 0;
  const observing = started && !ended && !playerAlive;
  const watched = observing && spectatedActor();
  const playing = started && !ended && hasLock();
  const takeDefense = canTakeDefense(state);
  const seconds = Math.ceil(state.timeLeft);
  const activeSide = mode === '3v3' ? playerSide : state.side;

  setText(ui['round-number'], `第 ${state.round} 回合`);
  setText(ui.phase, !started ? '等待开始' : state.matchOver ? '比赛结束' : ended ? '回合结束' : state.phase === 'planted' ? `${state.bomb.siteId} 点 · 信标倒计时` : '等待放置');
  setText(ui.timer, `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`);
  ui.timer.dataset.urgent = String(started && !ended && seconds <= 8);
  setText(ui['attack-score'], String(state.score.attack));
  setText(ui['defense-score'], String(state.score.defense));
  setText(ui.side, `当前阵营 · ${sideLabel[activeSide]}`);
  ui.side.dataset.side = activeSide;

  ui.reticle.hidden = !playing || !playerAlive;
  ui.guidance.hidden = !playing;
  ui['takeover-shortcut'].hidden = !takeDefense;
  ui['observer-note'].hidden = !observing || !playing;
  if (observing) {
    setText(ui['observer-note'], watched
      ? `正在观战 · ${sideLabel[watched.side]} ${rosterRows.get(watched.id).name}`
      : '本队已全部阵亡');
  }
  ui.interaction.hidden = !state.interaction;
  if (playing) {
    let hint = '按 E 接管正在观战的队友';
    if (!observing) hint = instruction(state);
    else if (!watched) hint = '等待信标回合结算';
    setText(ui.hint, hint);
  }
  if (state.interaction) {
    const { kind, progress, siteId } = state.interaction;
    ui.progress.value = progress;
    ui.progress.dataset.kind = kind;
    setText(ui['interaction-label'], `${siteId} 点 · ${kind === 'plant' ? '正在放置' : '正在解除'}`);
  } else if (ui.progress.value !== 0) {
    ui.progress.value = 0;
  }

  updateTeamHud(state, started);

  ui.controls.hidden = playing;
  ui['take-defense'].hidden = !takeDefense;
  ui['take-defense'].disabled = !takeDefense;
  ui.restart.hidden = !started;
  ui['primary-action'].hidden = state.matchOver;
  if (!playing) {
    updateSetup(state);
    setText(ui['primary-action'], !started ? '开始测试' : ended ? '下一回合' : '继续控制');
    if (ended) {
      const outcome = state.matchOver ? '赢得比赛' : '赢得本回合';
      setText(ui.status, `${sideLabel[state.winner]}${outcome}。${resultLabel[state.reason]}。`);
    } else if (lockError) {
      setText(ui.status, '未能锁定鼠标。请用支持鼠标锁定的桌面浏览器后重试。');
    } else if (started) {
      setText(ui.status, '鼠标已释放，回合继续计时。');
    } else {
      setText(ui.status, mode === '3v3'
        ? `你将与两名队友担任${sideLabel[playerSide]}。先得 ${WIN_TARGET} 分的一方获胜。`
        : '在 A 点或 B 点放置信标，再接管守方测试解除。');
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

function resetRoundActors() {
  const teamMode = mode === '3v3';
  combat.setEnabled(teamMode);
  combat.reset(playerSide);
  team = teamMode ? combat.getState() : null;
  viewedId = team?.controlledId ?? null;
  combat.setViewActor(viewedId);
  player.reset(teamMode ? LAB_TEAM_SPAWNS[playerSide][0] : LAB_SPAWNS[playerSide]);
  syncGunMotionOrigin();
  gun.refillAmmo();
}

function startMatch() {
  clearInputs();
  rules.resetMatch(playerSide);
  resetRoundActors();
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
  resetRoundActors();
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
  syncGunMotionOrigin();
  requestControl();
  updateHud(rules.getState());
}

function applySetup(nextMode, nextSide) {
  clearInputs();
  mode = nextMode;
  playerSide = nextMode === '3v3' ? nextSide : 'attack';
  rules = createRules();
  ruleAt = null;
  lockError = false;
  resetRoundActors();
  updateHud(rules.getState());
}

function updateCombatState(eliminated) {
  team = combat.getState();
  if (eliminated && rules.eliminate(eliminated)) {
    botInputs = botInputs.filter(({ id }) => id !== eliminated);
    if (eliminated === team.controlledId) {
      holding = false;
      player.clearInput();
    }
    if (rules.getState().phase === 'ended') finishRound();
  }

  if (rules.getState().phase === 'ended' || controlledActor()?.hp > 0) return;
  // 保持当前观战对象，直到对方阵亡。镜头跟随机器人，AI 继续行动。
  const actor = spectatedActor() ?? team.actors.find(({ side, hp }) => side === playerSide && hp > 0);
  if (!actor) return;
  if (viewedId !== actor.id) {
    viewedId = actor.id;
    combat.setViewActor(viewedId);
  }
  player.observe(actor);
}

function takeControlOfTeammate() {
  const actor = spectatedActor();
  if (!actor || !combat.takeControl(actor.id)) return;
  rules.cancelInteraction(actor.id);
  botInputs = botInputs.filter(({ id }) => id !== actor.id);
  player.reset({ ...actor.position, yaw: actor.yaw, pitch: actor.pitch });
  syncGunMotionOrigin();
  team = combat.getState();
  gun.refillAmmo();
  updateHud(rules.getState());
}

ui['primary-action'].addEventListener('click', () => {
  if (ruleAt === null) {
    startMatch();
    return;
  }
  const now = performance.now();
  clearInputs();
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
  } else if (mode === '3v3' && sideButton.dataset.side !== playerSide) {
    applySetup(mode, sideButton.dataset.side);
  }
});

addEventListener('keydown', (event) => {
  if (!canReceiveInput() || ruleAt === null || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
  if (event.code === 'Escape') {
    interruptControl();
    if (hasLock()) document.exitPointerLock();
    return;
  }
  if (event.code === 'KeyE' && !holding) {
    const now = performance.now();
    advanceRound(now, inputIsRecent(now));
    if (rules.getState().phase === 'ended') return;
    if (mode === '3v3' && controlledActor()?.hp <= 0) takeControlOfTeammate();
    else holding = true;
  }
  if (event.code === 'KeyT' && canTakeDefense(rules.getState())) takeDefense();
});
addEventListener('keyup', (event) => {
  if (event.code !== 'KeyE' || !holding) return;
  const now = performance.now();
  advanceRound(now, inputIsRecent(now));
  clearPlayerInteraction();
  updateHud(rules.getState());
});
function interruptControl() {
  clearInputs();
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
  if (!hasLock()) {
    interruptControl();
    return;
  }
  const state = rules.getState();
  if (ruleAt === null || state.phase === 'ended') {
    document.exitPointerLock();
    return;
  }
  lockError = false;
  if (ui.controls.contains(document.activeElement)) document.activeElement.blur();
  updateHud(state);
});
document.addEventListener('pointerlockerror', reportLockError);

function resize() {
  const { clientWidth, clientHeight } = ui.viewport;
  camera.aspect = clientWidth / clientHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(clientWidth, clientHeight);
}
addEventListener('resize', resize);
resize();
resetRoundActors();
updateHud(rules.getState());

function renderFrame() {
  renderer.render(scene, camera);
  gun.render(renderer);
}

renderer.setAnimationLoop(() => {
  perf.beginFrame();
  const now = performance.now();
  const frameGap = (now - frameAt) / 1000;
  frameAt = now;
  const dt = Math.min(frameGap, MOVE_STEP_LIMIT);
  const allowInput = canReceiveInput();
  const validHoldSample = allowInput && frameGap <= HOLD_GAP_LIMIT;
  const before = rules.getState();
  // 长帧不补算交互，但未失焦时保留按键，下一次有效帧可接续移动和重新累计交互。
  if (!allowInput) {
    clearInputs();
  } else {
    if (!validHoldSample) {
      rules.cancelInteraction();
      botInputs = [];
    }
    if (before.phase !== 'ended' && (mode === 'solo' || controlledActor()?.hp > 0)) {
      player.update(dt);
      if (mode === '3v3') combat.syncPlayer(player.getPose());
    }
  }
  // 规则读取上一帧机器人的交互状态，随后机器人再根据最新阶段行动。
  advanceRound(now, validHoldSample);

  if (mode === '3v3' && ruleAt !== null) {
    const state = rules.getState();
    const allowCombat = validHoldSample && state.phase !== 'ended';
    const eliminated = combat.update(dt, { state, allowCombat });
    botInputs = allowCombat ? combat.getInteractionInputs() : [];
    updateCombatState(eliminated);
  }

  const weaponPosition = player.getPosition();
  const weaponTravel = Math.hypot(weaponPosition.x - gunMotionFrom.x, weaponPosition.z - gunMotionFrom.z);
  gunMotionFrom.copy(weaponPosition);
  const weaponSpeed = dt > 0 ? weaponTravel / dt : 0;
  gun.update(dt, {
    moving: weaponSpeed > 0.3,
    running: weaponSpeed > 5.5,
    airborne: !player.isGrounded(),
  });
  gun.kick();

  const state = rules.getState();
  updateHud(state);

  beacon.visible = state.phase === 'planted';
  if (beacon.visible) {
    beacon.position.set(state.bomb.x, state.bomb.y, state.bomb.z);
    core.position.y = 0.37 + 0.06 * Math.sin(now / 220);
    core.rotation.y = now / 850;
  }
  renderFrame();
  perf.endFrame(now);
});
