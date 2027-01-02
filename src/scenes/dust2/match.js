import * as THREE from 'three';
import { missShot } from '@shared/shotResult.js';
import { createCarbine } from '@shared/weapons/createCarbine.js';
import { createWorldTrace } from '@shared/worldTrace.js';
import { PERSON_R } from './constants.js';
import { createDust2Bomb } from './bomb.js';
import { createDust2BombVisual } from './bombVisual.js';
import { createDust2Combat } from './combat.js';
import { DUST2_ROSTER, DUST2_SITES, DUST2_TEAM_SPAWNS, dust2OpeningRoutes } from './matchLayout.js';
import { matchClockDelta, matchHoldInterrupted } from './matchClock.js';
import { createDust2NavigationAsync, warmDust2Navigation } from './navigation.js';
import { blockedAt, groundAt } from './physics.js';

const SIDE_LABEL = { attack: '匪方', defense: '警方' };
const ROUND_OPTIONS = { roundSeconds: 115, bombSeconds: 38, plantSeconds: 3, defuseSeconds: 5, winTarget: 5 };
const ROUND_RESULTS = {
  'round-timeout': '回合时间用尽',
  defused: '炸弹已拆除',
  detonated: '炸弹已引爆',
  elimination: '敌方全员淘汰',
};

function clock(seconds) {
  const time = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, '0')}`;
}

function setText(element, text) {
  if (element.textContent !== text) element.textContent = text;
}

function insideSite(position, site) {
  return position.x >= site.minX && position.x <= site.maxX && position.z >= site.minZ
    && position.z <= site.maxZ && Math.abs(position.y - site.y) <= 0.4;
}

export function createDust2Match({ scene, camera, renderer, world, view, settings, radar, repositionPlayer, clearMovement }) {
  const ui = Object.fromEntries([
    'hud', 'attack-score', 'defense-score', 'attack-alive', 'defense-alive', 'timer', 'round', 'objective',
    'action', 'instruction', 'interaction', 'menu', 'title', 'menu-status', 'sides', 'attack', 'defense', 'resume', 'primary',
  ].map((name) => [name, document.getElementById(`match-${name}`)]));
  const legend = document.getElementById('radar-legend');
  const domElement = renderer.domElement;
  const traceWorld = createWorldTrace(world.group);
  world.group.updateMatrixWorld(true);
  const origin = new THREE.Vector3();
  const line = new THREE.Vector3();
  const floorByActor = new Map();
  const visual = createDust2BombVisual({ scene });
  let combat = null;
  let side = 'attack';
  let started = false;
  let holdingE = false;
  let lockError = '';
  let viewedId = null;
  let kills = 0;
  let radarWait = 0;
  let blastView = 0;
  let lastVitals = '';
  let disposed = false;
  let stopWarmup = () => {};

  const rules = createDust2Bomb({
    sites: DUST2_SITES,
    roster: DUST2_ROSTER,
    roundOptions: ROUND_OPTIONS,
    groundAt: (position) => groundAt(world, position.x, position.z, 0, position.y),
    fallbackPosition: (position, id) => {
      if (position) {
        const y = groundAt(world, position.x, position.z, 0, position.y);
        if (Number.isFinite(y) && !blockedAt(world, position.x, position.z, 0.1, y)) return { x: position.x, y, z: position.z };
      }
      return floorByActor.get(id) ?? DUST2_TEAM_SPAWNS.attack[0];
    },
    hasLineOfSight: (from, to) => {
      origin.copy(from);
      line.copy(to).sub(from);
      const length = line.length();
      return length <= 0.04 || !traceWorld(origin, line.divideScalar(length), length, { near: 0.015, endMargin: 0.02 });
    },
  });

  function player() { return combat?.getActor(combat.controlledId); }
  function viewActor() { return combat?.getActor(viewedId); }
  function hasLock() { return document.pointerLockElement === domElement; }
  function canMove() { return started && hasLock() && !document.hidden && player()?.alive && rules.getState().phase !== 'ended'; }
  function canFire() { return canMove() && rules.getState().interaction?.actorId !== player().id; }

  function markEliminated(ids) {
    for (const id of ids) rules.eliminate(id, combat.getActor(id)?.position);
  }

  const gun = createCarbine({
    scene, camera, renderer, domElement, traceWorld,
    hudRoot: document.body,
    isFirstPerson: canFire,
    canSelect: () => started && player()?.alive && rules.getState().phase !== 'ended',
    getSound: () => settings.sound(),
    onShot: (shot) => {
      if (!canFire()) return missShot();
      const result = combat.firePlayerShot(shot, rules.getState());
      if (result.eliminated?.length) {
        kills += result.eliminated.length;
        markEliminated(result.eliminated);
      }
      return result;
    },
  });

  function chooseView() {
    const current = viewActor();
    const focus = player()?.alive ? player() : current?.alive ? current : combat.getLiving(side)[0];
    const id = focus?.id ?? null;
    if (viewedId === id) return;
    viewedId = id;
    combat.setViewedActor(id);
    radarWait = 0;
  }

  function clearInput() {
    holdingE = false;
    clearMovement();
    if (combat?.controlledId) rules.cancelInteraction(combat.controlledId);
  }

  function requestControl() {
    if (hasLock()) return;
    lockError = '';
    function failed() { lockError = '鼠标锁定失败，请点击继续对战重试'; }
    try {
      const pending = domElement.requestPointerLock();
      pending?.catch(failed);
    } catch {
      failed();
    }
  }

  function resetActors({ resetCombat = true } = {}) {
    clearInput();
    floorByActor.clear();
    if (resetCombat) combat.reset(side);
    viewedId = null;
    chooseView();
    repositionPlayer(player());
    gun.refillAmmo();
    radarWait = 0;
  }

  function begin(nextSide) {
    if (!combat) return;
    stopWarmup();
    side = nextSide;
    kills = 0;
    rules.resetMatch(side);
    resetActors();
    started = true;
    requestControl();
  }

  function onPrimary() {
    const state = rules.getState();
    if (state.phase !== 'ended') {
      requestControl();
    } else if (state.matchOver) {
      begin(side);
    } else if (rules.nextRound()) {
      resetActors();
      requestControl();
    }
  }

  function takeOver() {
    const actor = viewActor();
    if (player()?.alive || !actor?.alive || actor.side !== side) return;
    clearInput();
    if (!combat.transferControl(actor.id)) return;
    chooseView();
    repositionPlayer(actor);
    gun.refillAmmo();
  }

  function onKeyDown(event) {
    if (event.code !== 'KeyE' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (!started || !hasLock() || rules.getState().phase === 'ended') return;
    event.preventDefault();
    if (player()?.alive) holdingE = true;
    else takeOver();
  }

  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  ui.attack.addEventListener('click', () => begin('attack'), options);
  ui.defense.addEventListener('click', () => begin('defense'), options);
  ui.primary.addEventListener('click', onPrimary, options);
  domElement.addEventListener('click', () => {
    if (started && rules.getState().phase !== 'ended') requestControl();
  }, options);
  addEventListener('keydown', onKeyDown, options);
  addEventListener('keyup', (event) => { if (event.code === 'KeyE') holdingE = false; }, options);
  addEventListener('blur', clearInput, options);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); }, options);
  document.addEventListener('pointerlockchange', () => { if (!hasLock()) clearInput(); }, options);

  function objective(state) {
    if (!started) return '';
    const { bomb } = state;
    if (state.phase === 'ended') return `${SIDE_LABEL[state.winner]}获胜 · ${ROUND_RESULTS[state.reason] ?? '回合结束'}`;
    if (bomb.status === 'planted') return `炸弹已安放 · ${bomb.siteId} 包点`;
    if (bomb.status === 'dropped') return side === 'attack' ? '炸弹已掉落 · 前往雷达标记拾取' : '炸弹已掉落 · 守住雷达标记';
    if (bomb.carrierId === combat.controlledId) return '你携带炸弹 · 前往 A 或 B 包点';
    return side === 'attack' ? '掩护队友安放炸弹' : '防守 A 和 B 包点';
  }

  function instruction(state) {
    if (!started || state.phase === 'ended' || !hasLock()) return '';
    const actor = player();
    if (!actor?.alive) {
      const ally = viewActor();
      return ally ? `正在观战队友 ${ally.id.split('-').at(-1)} · 按 E 接管` : '本方已无人存活';
    }
    if (state.bomb.status === 'carried' && state.bomb.carrierId === actor.id && actor.grounded
      && Object.values(DUST2_SITES).some((site) => insideSite(actor.position, site))) return '长按 E 安放炸弹';
    const position = state.bomb.position;
    if (side === 'defense' && state.bomb.status === 'planted' && position && actor.grounded
      && actor.position.distanceTo(position) <= 1.65) return '长按 E 拆除炸弹';
    return '';
  }

  function paint(state) {
    const ended = state.phase === 'ended';
    ui.hud.hidden = !started;
    ui.menu.hidden = started && (blastView > 0 || !ended && hasLock());
    ui.sides.hidden = started;
    ui.resume.hidden = !started;
    if (!ui.menu.hidden) {
      setText(ui.title, ended ? state.matchOver ? '比赛结束' : '回合结束' : started ? '对战进行中' : '炙热沙城');
      setText(ui['menu-status'], ended ? objective(state) : started
        ? lockError || '点击继续对战以锁定鼠标' : combat ? '选择阵营开始对战' : '正在准备地图路线');
      if (started) setText(ui.primary, ended ? state.matchOver ? '再打一场' : '下一回合' : '继续对战');
    }
    view.setCrosshairSpread(gun.crosshairGap());
    const crosshair = document.getElementById('crosshair');
    if (crosshair) crosshair.hidden = !started || ended || !hasLock() || !player()?.alive;
    if (!started) return;
    setText(ui['attack-score'], String(state.score.attack));
    setText(ui['defense-score'], String(state.score.defense));
    setText(ui['attack-alive'], `${combat.getLiving('attack').length} 人`);
    setText(ui['defense-alive'], `${combat.getLiving('defense').length} 人`);
    setText(ui.timer, clock(state.timeLeft));
    setText(ui.round, `第 ${state.round} 回合`);
    ui.timer.parentElement.classList.toggle('bomb-clock', state.phase === 'planted');
    setText(ui.objective, objective(state));
    const action = instruction(state);
    ui.action.hidden = !action;
    if (action) setText(ui.instruction, action);
    const ownInteraction = action && state.interaction?.actorId === player()?.id;
    ui.interaction.hidden = !ownInteraction;
    if (ownInteraction) ui.interaction.value = state.interaction.progress;
  }

  function syncPlayer({ position, yaw, grounded }) {
    const actor = player();
    if (!actor?.alive) return;
    actor.position.copy(position);
    actor.yaw = yaw;
    actor.grounded = grounded;
  }

  function update(dt, frameTime, motion) {
    if (disposed) return;
    blastView = Math.max(0, blastView - dt);
    if (started && !document.hidden) {
      const previous = rules.getState();
      const actor = player();
      if (previous.phase !== 'ended') {
        markEliminated(combat.update(dt, previous).eliminated);
        const actors = combat.getInteractionInputs();
        const interruptHold = matchHoldInterrupted(frameTime);
        for (const current of actors) {
          if (current.grounded) {
            const stored = floorByActor.get(current.id);
            if (stored) {
              stored.x = current.position.x;
              stored.y = current.position.y;
              stored.z = current.position.z;
            } else {
              floorByActor.set(current.id, { ...current.position });
            }
          }
          if (current.id === actor.id) current.holding = holdingE && canMove();
          if (interruptHold) current.holding = false;
        }
        const { explosion } = rules.step(matchClockDelta(dt, frameTime), { actors });
        if (explosion) {
          for (const { id, amount } of explosion.damage) combat.damageActor(id, amount);
          visual.explode(explosion);
          blastView = 1.1;
        }
      } else {
        combat.update(dt, previous);
      }
      chooseView();
      if (rules.getState().phase === 'ended' && hasLock()) document.exitPointerLock();
    }
    const state = rules.getState();
    visual.update(dt, state);
    const focus = viewActor();
    const hp = focus?.hp ?? 0;
    const vitals = `${hp}:${kills}`;
    if (vitals !== lastVitals) {
      lastVitals = vitals;
      gun.setVitals({ hp, armor: 0, kills });
    }
    gun.update(dt, motion);
    paint(state);
    radarWait -= dt;
    if (radarWait <= 0) {
      radarWait = 1 / 20;
      legend.style.setProperty('--ally-color', side === 'defense' ? '#88dbff' : '#f1b872');
      radar.update({ position: focus?.position ?? DUST2_TEAM_SPAWNS[side][0], yaw: focus?.yaw ?? Math.PI,
        actors: started ? combat.actors : [], viewedId, side, bomb: started ? state.bomb : null });
    }
  }

  legend.hidden = false;
  ui.menu.hidden = false;
  // Provide a frame for the radar and loading message before building navigation.
  requestAnimationFrame(() => setTimeout(async () => {
    if (disposed) return;
    const navigation = await createDust2NavigationAsync(world);
    if (disposed) return;
    combat = createDust2Combat({ world, navigation, scene, sites: DUST2_SITES, teamSpawns: DUST2_TEAM_SPAWNS, traceWorld });
    resetActors({ resetCombat: false });
    stopWarmup = warmDust2Navigation(navigation, dust2OpeningRoutes());
    ui.attack.disabled = ui.defense.disabled = false;
    if (new URLSearchParams(location.search).has('stats')) {
      window.__dust2Match = { combat, navigation, rules, world, camera, bombVisual: visual.group, getViewedId: () => viewedId };
    }
  }, 0));

  function dispose() {
    if (disposed) return;
    disposed = true;
    stopWarmup();
    combat?.dispose();
    gun.dispose();
    visual.dispose?.();
    listeners.abort();
  }
  addEventListener('pagehide', (event) => {
    if (!event.persisted) dispose();
  }, options);

  return { update, syncPlayer, viewActor, player, canMove, applyRecoil: gun.kick, renderWeapon: () => gun.render(renderer), dispose };
}
