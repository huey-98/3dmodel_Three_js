import * as THREE from 'three';
import { createCsT } from '@shared/csT.js';
import { enemyShot, missShot, pickShotTarget, wallShot, WALL_OPTIONS } from '@shared/shotResult.js';
import { groundAt, blockedAt } from './physics.js';
import { PERSON_R, STEP_UP } from './constants.js';
import { closestBodyHit } from './combatMath.js';
import { DUST2_BOMB_USE_RADIUS, DUST2_SITES, DUST2_TEAM_SPAWNS } from './matchLayout.js';

const MAX_HP = 100;
const BODY_RADIUS = PERSON_R;
const CHEST = 1.25;
const BOT_EYE = 1.62;
const BOT_SPEED = 3.45;
const BOT_RANGE = 42;
const BOT_DAMAGE = 12;
const BOT_INTERVAL = 0.72;
const BOT_REACTION = 0.36;
const MAX_STEP = 0.05;
const MAX_SENSE_PER_FRAME = 1;
const CONTACT_SECONDS = 6;
const ROTATION_SECONDS = 12;
const VISION_COS = Math.cos(Math.PI / 3);
const TEAM_COLORS = { attack: 0xd78c50, defense: 0x6d9bd1 };
const BEAM_AXIS = new THREE.Vector3(0, 0, 1);
const TRACER_GEO = new THREE.BoxGeometry(0.025, 0.025, 1);
const tracerPool = [];

function acquireTracer(color) {
  const mesh = tracerPool.pop() || new THREE.Mesh(
    TRACER_GEO,
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false }),
  );
  mesh.material.color.setHex(color);
  mesh.material.opacity = 0.72;
  return mesh;
}

function releaseTracer(mesh) {
  mesh.removeFromParent();
  tracerPool.push(mesh);
}

function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function nearest(items, score) {
  let selected = null;
  let best = Infinity;
  for (const item of items) {
    const cost = score(item);
    if (!(cost < best)) continue;
    best = cost;
    selected = item;
  }
  return selected;
}
function clamp01(value) { return Math.max(0, Math.min(1, value)); }

function approachSite({ x, y, z }) {
  if (x < -15 && z < 42 && y >= 1) return 'B';
  if (x > 5 && z < 53 && (x >= 34 ? y >= 0.35 : y >= 1.4)) return 'A';
  return null;
}

function makeActor(scene, side, slot, createVisual, atlasCache) {
  const id = `${side}-${slot}`;
  const body = createVisual({ armed: true, side, slot, atlasCache });
  const group = body.group;
  const tint = new THREE.Color(TEAM_COLORS[side]);
  const skinMaterial = body.skin?.mesh?.material;
  if (skinMaterial?.color) skinMaterial.color.lerp(tint, 0.16);
  scene.add(group);
  return {
    id, side, slot, position: new THREE.Vector3(), visual: body, group,
  };
}

// Dust2 5v5 combat. Map collision and height stay scene-local; navigation supplies
// terrain-snapped waypoints so bots use the same stairs and ramps as the player.
export function createDust2Combat({ world, navigation, scene, sites = {}, teamSpawns = {}, traceWorld, rng = Math.random, createActorVisual = createCsT }) {
  if (!world || !navigation || !scene) throw new TypeError('Dust2 combat requires world, navigation, and scene');
  const actors = [];
  let controlledId = null;
  let viewedId = null;
  let roundPlan = '';
  let previousBombStatus = null;
  let previousCarrierId = null;
  let elapsed = 0;
  let reinforcement = null;
  let disposed = false;
  let senseCursor = 0;
  const contacts = { attack: new Map(), defense: new Map() };
  const tracers = [];
  const aimFrom = new THREE.Vector3();
  const aimTo = new THREE.Vector3();
  const aimDir = new THREE.Vector3();
  const interactionScratch = [];
  const aliveIds = [];
  const atlasCache = new Map();
  const siteMap = Object.fromEntries(Object.entries(DUST2_SITES).map(([id, site]) => [id, sites[id] ?? site]));
  // Tactical lanes are scene-local; centers and bounds come from matchLayout.js.
  const tactical = {
    A: {
      routes: [
        [{ x: 29, y: 0.8, z: 55 }, { x: 40, y: 0.8, z: 30 }],
        [{ x: 11.5, y: 0.8, z: 76.8 }, { x: 10, y: 1.6, z: 45 }, { x: 24, y: 5, z: 20 }],
      ],
      approaches: [{ x: 31, y: 5, z: 5 }, { x: 27, y: 5, z: 11 }, { x: 39, y: 1.28, z: 14 }],
      defense: [{ x: 31, y: 5, z: 5 }, { x: 27, y: 5, z: 11 }],
    },
    B: {
      routes: [
        [{ x: -30, y: 1.6, z: 40 }, { x: -35, y: 1.6, z: 29 }],
        [{ x: 0, y: -1, z: 22 }],
      ],
      approaches: [{ x: -16, y: 2, z: 13 }, { x: -25, y: 2, z: 20 }, { x: -13, y: 2, z: 17 }],
      defense: [{ x: -16, y: 2, z: 13 }, { x: -25, y: 2, z: 20 }],
    },
  };
  for (const [id, data] of Object.entries(tactical)) {
    if (siteMap[id]) siteMap[id] = { ...siteMap[id], ...data };
  }

  function spawnFor(side, index) {
    const configured = teamSpawns[side];
    return configured?.[index] ?? DUST2_TEAM_SPAWNS[side][index];
  }
  function clearTracers() {
    for (const mesh of tracers) releaseTracer(mesh);
    tracers.length = 0;
  }
  function reset(playerSide = 'attack') {
    if (disposed) return actors;
    clearTracers();
    previousBombStatus = null;
    previousCarrierId = null;
    if (!actors.length) {
      for (const side of ['attack', 'defense']) {
        for (let slot = 1; slot <= 5; slot++) actors.push(makeActor(scene, side, slot, createActorVisual, atlasCache));
      }
    }
    for (const actor of actors) {
      const { side, slot } = actor;
      const spawn = spawnFor(side, slot - 1);
      actor.hp = actor.maxHp = MAX_HP;
      actor.alive = true;
      actor.position.set(spawn.x, spawn.y ?? 0, spawn.z);
      actor.yaw = spawn.yaw ?? 0;
      actor.pitch = 0;
      actor.grounded = true;
      actor.controlled = false;
      actor.holding = false;
      actor.role = '';
      actor.order = null;
      actor.path = null;
      actor.nextWaypoint = 0;
      actor.retryIn = 0;
      actor.blockedFor = 0;
      actor.reaction = BOT_REACTION + slot * 0.035;
      actor.cooldown = slot * 0.14;
      actor.flash = 0;
      actor.flashLit = true; // paintActors 将同步清除上一回合残留的发光状态。
      actor.senseIn = rng() * 0.04 + (slot - 1) * 0.04 + (side === 'defense' ? 0.02 : 0);
      actor.targetId = null;
      actor.hitBearing = null;
      actor.visual.resetAnimation?.();
    }
    controlledId = `${playerSide === 'defense' ? 'defense' : 'attack'}-1`;
    viewedId = controlledId;
    for (const actor of actors) actor.controlled = actor.id === controlledId;
    roundPlan = '';
    elapsed = 0;
    reinforcement = null;
    senseCursor = 0;
    contacts.attack.clear();
    contacts.defense.clear();
    paintActors();
    return actors;
  }
  function getActor(id) { return actors.find((actor) => actor.id === (typeof id === 'string' ? id : id?.id)); }
  function living(side) { return actors.filter((actor) => actor.alive && (!side || actor.side === side)); }
  function paintActors() {
    for (const actor of actors) {
      actor.group.position.copy(actor.position);
      actor.group.rotation.y = actor.yaw;
      actor.group.visible = actor.alive && actor.id !== viewedId;
      const lit = actor.flash > 0;
      if (actor.flashLit === lit) continue;
      actor.flashLit = lit;
      actor.visual.group.traverse((obj) => {
        if (obj.isMesh && obj.material?.emissive) obj.material.emissiveIntensity = lit ? 0.55 : 0;
      });
    }
  }
  function transferControl(id) {
    const actor = getActor(id);
    if (!actor?.alive || actor.side !== getActor(controlledId)?.side) return null;
    controlledId = actor.id;
    for (const item of actors) item.controlled = item.id === actor.id;
    actor.order = null; actor.role = ''; actor.path = null; actor.holding = false;
    return actor;
  }
  function setViewedActor(id) {
    viewedId = getActor(id)?.id ?? null;
    paintActors();
  }
  function damageActor(id, amount, sourceId = null) {
    const actor = getActor(id);
    if (!actor?.alive || !(amount > 0)) return false;
    actor.hp = Math.max(0, actor.hp - amount);
    actor.flash = 0.16;
    const source = getActor(sourceId);
    if (source?.side && source.side !== actor.side) {
      actor.hitBearing = { position: source.position.clone(), until: elapsed + 1.2 };
    }
    if (actor.hp === 0) {
      actor.alive = false;
      actor.holding = false;
      actor.order = null;
      actor.group.visible = false;
      return true;
    }
    return false;
  }
  function setOrder(actor, role, goal, via = [], lookAt = null) {
    if (actor.role === role && actor.order?.goal && distance(actor.order.goal, goal) < 0.1
      && Math.abs(actor.order.goal.y - goal.y) < 0.2) return;
    actor.role = role;
    actor.order = { goal: { ...goal }, via: via.map((point) => ({ ...point })), lookAt };
    actor.path = null; actor.retryIn = 0; actor.blockedFor = 0;
  }
  function navPath(from, to) {
    try {
      let path = navigation.findPath(from, to, { radius: PERSON_R });
      if (!Array.isArray(path) || !path.length) {
        if (navigation.canWalk?.(from, to)) return [{ x: to.x, y: to.y ?? from.y, z: to.z }];
        return null;
      }
      // Attach close, off-grid positions to their nearest nav node first. This
      // avoids letting string-pulled routes start across a narrow corner/door.
      if (navigation.groundPosition) {
        const snap = navigation.groundPosition(from);
        const snapDistance = snap && Math.hypot(snap.x - from.x, snap.z - from.z);
        const snapFloor = snap && groundAt(world, snap.x, snap.z, PERSON_R, from.y);
        if (snap && snapDistance > 0.05 && snapDistance <= 0.55 && Number.isFinite(snapFloor) &&
            Math.abs(snapFloor - from.y) <= STEP_UP + 0.08 && !blockedAt(world, snap.x, snap.z, PERSON_R, from.y) &&
            Math.hypot(snap.x - path[0].x, snap.z - path[0].z) > 0.15) {
          path = [{ x: snap.x, y: snapFloor, z: snap.z }, ...path];
        }
      }
      return path;
    } catch {
      return null;
    }
  }
  function pathCost(from, to) {
    if (navigation.pathCost) return navigation.pathCost(from, to);
    const path = navPath(from, to);
    if (!path) return Infinity;
    let total = 0;
    let previous = from;
    for (const point of path) {
      total += distance(point, previous) + 1.4 * Math.abs(point.y - previous.y);
      previous = point;
    }
    return total;
  }

  function clearSight(from, fromHeight, to, toHeight) {
    aimFrom.set(from.x, from.y + fromHeight, from.z);
    aimTo.set(to.x, to.y + toHeight, to.z);
    aimDir.copy(aimTo).sub(aimFrom);
    const length = aimDir.length();
    return length <= 0.04 || !traceWorld?.(aimFrom, aimDir.divideScalar(length), length, { near: 0.015, endMargin: 0.02 });
  }

  function bombPosts(position) {
    const posts = [];
    for (let index = 0; index < 8; index++) {
      const angle = index * Math.PI / 4;
      const guess = { x: position.x + 4.5 * Math.sin(angle), y: position.y, z: position.z + 4.5 * Math.cos(angle) };
      const point = navigation.groundPosition
        ? navigation.groundPosition(guess) : { ...guess, y: groundAt(world, guess.x, guess.z, BODY_RADIUS, guess.y) };
      if (!point || !Number.isFinite(point.y) || distance(point, guess) > 1.4
        || Math.abs(point.y - position.y) > 0.8 || blockedAt(world, point.x, point.z, BODY_RADIUS, point.y)) continue;
      if (!posts.some((other) => distance(other, point) < 2)) posts.push(point);
    }
    const visible = posts.filter((point) => clearSight(point, BOT_EYE, position, CHEST));
    return visible.length ? visible : posts;
  }

  function assignPosts(bots, role, posts, lookAt = null, fallbackPosts = []) {
    const remaining = [...posts];
    const fallback = [...fallbackPosts];
    for (const bot of bots) {
      const cost = (point) => pathCost(bot.position, point);
      const post = nearest(remaining, cost) ?? nearest(fallback, cost);
      if (!post) continue;
      setOrder(bot, role, post, [], lookAt);
      const available = remaining.includes(post) ? remaining : fallback;
      available.splice(available.indexOf(post), 1);
    }
  }
  function bombStatus(state) { return state?.bomb?.status ?? state?.phase; }
  function inPlantZone(position) {
    return Object.values(siteMap).some((site) => (
      position.x >= site.minX && position.x <= site.maxX
      && position.z >= site.minZ && position.z <= site.maxZ
      && Math.abs(position.y - site.y) <= 0.22
    ));
  }
  function planAttack(bots, state, recoveredCarry = false) {
    if (!bots.length) return;
    const bomb = state?.bomb;
    if (bombStatus(state) === 'dropped' && bomb?.position) {
      const pickup = nearest(bots, (bot) => pathCost(bot.position, bomb.position));
      const site = nearest(Object.values(siteMap), (item) => distance(item.center, bomb.position)) ?? siteMap.A;
      if (pickup) setOrder(pickup, 'pickup', bomb.position);
      assignPosts(bots.filter((bot) => bot !== pickup), 'drop-cover',
        bombPosts(bomb.position), bomb.position, site.approaches);
      return;
    }
    if (bombStatus(state) === 'planted') {
      const site = siteMap[bomb?.siteId] ?? siteMap.A;
      assignPosts(bots, 'post-plant-cover', site.approaches ?? [site.center]);
      return;
    }
    const round = state?.round ?? state?.roundNumber ?? 1;
    const keys = Object.keys(siteMap);
    const preferred = keys[(Math.max(0, round - 1) % keys.length)] ?? 'A';
    const routeCost = (id) => Math.min(...bots.map((bot) => pathCost(bot.position, siteMap[id].center)));
    const closestSite = nearest(keys, routeCost) ?? preferred;
    const favoredCost = routeCost(preferred);
    const closestCost = routeCost(closestSite);
    const siteId = Number.isFinite(favoredCost) && favoredCost <= closestCost + 18 ? preferred : closestSite;
    const site = siteMap[siteId];
    const carrierId = bomb?.carrierId;
    const currentCarrier = bots.find((bot) => bot.role === 'carrier');
    const carrier = getActor(carrierId)?.side === 'attack' && getActor(carrierId)?.alive
      ? getActor(carrierId)
      : currentCarrier ?? nearest(bots, (bot) => pathCost(bot.position, site.center));
    const routes = site.routes ?? [];
    if (carrier && (!carrier.order || carrier.role !== 'carrier' || distance(carrier.order.goal, site.center) > 0.1)) {
      // A recovered bomb can change carrierId mid-round. Keep that bot's
      // current position as its approach when it is already inside a plant zone.
      setOrder(carrier, 'carrier', site.center,
        recoveredCarry || inPlantZone(carrier.position) ? [] : routes[0] ?? []);
      if (carrier.order) carrier.order.allowPlantAnywhere = recoveredCarry;
    }
    const helpers = bots.filter((bot) => bot !== carrier);
    const posts = site.approaches ?? [site.center];
    // Keep attack lanes distinct. Dust2's route data gives T/CT entry points and
    // terrain-snapped nav keeps the units on the same ramps and stairs.
    for (const [index, bot] of helpers.entries()) {
      const post = posts[index % posts.length] ?? site.center;
      const laneIndex = routes.length > 1 ? (index + 1) % routes.length : 0;
      const route = routes[laneIndex] ?? [];
      const role = index === 0 ? 'entry' : 'cover';
      if (!bot.order || !['entry', 'cover'].includes(bot.role)) setOrder(bot, role, post, route);
    }
  }
  function planDefense(bots, state, pressuredSite) {
    if (!bots.length) return;
    const bomb = state?.bomb;
    if (bombStatus(state) === 'planted') {
      const position = bomb.position ?? bomb;
      const currentDefuser = bots.find((bot) => bot.role === 'defuser');
      const humanDefusing = state.interaction?.kind === 'defuse' && state.interaction.actorId === controlledId;
      const defuser = humanDefusing ? null : currentDefuser ?? nearest(bots, (bot) => pathCost(bot.position, position));
      if (defuser) setOrder(defuser, 'defuser', position);
      const site = siteMap[bomb.siteId] ?? siteMap.A;
      assignPosts(bots.filter((bot) => bot !== defuser), 'cover',
        bombPosts(position), position, site.approaches);
      return;
    }
    const guards = [...bots];
    if (bombStatus(state) === 'dropped' && bomb?.position) {
      const position = bomb.position;
      const lookout = bombPosts(position);
      const watcher = nearest(guards, (bot) => pathCost(bot.position, position));
      const post = watcher && (nearest(lookout, (point) => pathCost(watcher.position, point)) ?? position);
      if (post) {
        setOrder(watcher, 'guard-drop', post, [], position);
        guards.splice(guards.indexOf(watcher), 1);
      }
    }
    const sitePosts = Object.entries(siteMap).flatMap(([siteId, site]) => site.defense.map((goal, index) => ({
      role: `guard-${siteId}`, goal, primary: index === 0, lookAt: site.routes[index].at(-1),
    })));
    const mid = { x: 0, y: -1, z: 22 };
    const midLook = { x: 0, y: -0.8875, z: 32 };
    const primary = sitePosts.filter((post) => post.primary);
    if (guards.length === 1) {
      const post = primary.find(({ role }) => role === `guard-${pressuredSite}`)
        ?? nearest(primary, ({ goal }) => pathCost(guards[0].position, goal));
      if (post) setOrder(guards[0], post.role, post.goal, [], post.lookAt);
      return;
    }
    const posts = [...primary, ...sitePosts.filter((post) => !post.primary)];
    const reserve = guards.length >= 3 && guards.find((bot) => bot.role === 'guard-mid' || bot.role.startsWith('reinforce-'));
    if (reserve) guards.splice(guards.indexOf(reserve), 1);
    if (!reserve && guards.length >= 3) posts.splice(primary.length, 0, { role: 'guard-mid', goal: mid, lookAt: midLook });
    for (const { role, goal, lookAt } of posts) {
      const bot = guards.find((actor) => actor.role === role && actor.order && distance(actor.order.goal, goal) < 0.1)
        ?? nearest(guards, (candidate) => pathCost(candidate.position, goal));
      if (!bot) continue;
      setOrder(bot, role, goal, [], lookAt);
      guards.splice(guards.indexOf(bot), 1);
    }
    for (const bot of guards) setOrder(bot, 'guard-mid', mid, [], midLook);
    if (reserve) {
      const goal = pressuredSite ? siteMap[pressuredSite].approaches.at(-1) : mid;
      const reachable = pressuredSite && Number.isFinite(pathCost(reserve.position, goal));
      setOrder(reserve, reachable ? `reinforce-${pressuredSite}` : 'guard-mid', reachable ? goal : mid, [],
        reachable ? siteMap[pressuredSite].center : midLook);
    }
  }

  function pressureSite() {
    const sightings = { A: 0, B: 0 };
    const latest = { A: 0, B: 0 };
    for (const [id, report] of contacts.defense) {
      if (elapsed - report.time > CONTACT_SECONDS || !getActor(id)?.alive) continue;
      const site = approachSite(report.position);
      if (site) {
        sightings[site]++;
        latest[site] = Math.max(latest[site], report.time);
      }
    }
    const most = sightings.A >= sightings.B ? 'A' : 'B';
    if (sightings[most] >= 2 && sightings.A !== sightings.B) {
      if (!reinforcement || reinforcement.until <= elapsed || reinforcement.site === most
        || sightings[most] >= sightings[reinforcement.site] + 2) reinforcement = { site: most, until: latest[most] + ROTATION_SECONDS };
    }
    return reinforcement?.until > elapsed ? reinforcement.site : null;
  }
  function plan(state) {
    const aliveSignature = actors.filter((actor) => actor.alive).map((actor) => actor.id).join(',');
    const dropped = ['dropped', 'planted'].includes(bombStatus(state)) ? state?.bomb?.position : null;
    const strategic = `${state?.round ?? ''}:${state?.phase ?? ''}:${bombStatus(state) ?? ''}:${state?.bomb?.siteId ?? ''}:${state?.bomb?.carrierId ?? ''}:${dropped?.x ?? ''},${dropped?.y ?? ''},${dropped?.z ?? ''}`;
    const recoveredCarry = bombStatus(state) === 'carried' && (
      previousBombStatus === 'dropped'
      || (previousBombStatus === 'carried' && previousCarrierId && previousCarrierId !== state?.bomb?.carrierId)
    );
    previousBombStatus = bombStatus(state);
    previousCarrierId = state?.bomb?.carrierId ?? null;
    const pressuredSite = bombStatus(state) === 'carried' ? pressureSite() : null;
    const humanDefusing = state.interaction?.kind === 'defuse' && state.interaction.actorId === controlledId;
    const signature = `${strategic}|${controlledId}:${aliveSignature}:${pressuredSite ?? ''}:${humanDefusing}`;
    if (signature === roundPlan) return;
    const previousStrategic = roundPlan.split('|')[0];
    const newStrategy = previousStrategic !== strategic;
    roundPlan = signature;
    const attack = living('attack').filter((actor) => actor.id !== controlledId);
    const defense = living('defense').filter((actor) => actor.id !== controlledId);
    if (newStrategy) {
      for (const actor of [...attack, ...defense]) {
        actor.order = null; actor.path = null; actor.role = '';
      }
    }
    planAttack(attack, state, recoveredCarry); planDefense(defense, state, pressuredSite);
  }
  function canOccupy(actor, x, z, y) {
    if (blockedAt(world, x, z, BODY_RADIUS, y)) return false;
    for (const other of actors) {
      if (other === actor || !other.alive || Math.abs(other.position.y - y) > 1.8) continue;
      const gap = Math.hypot(x - other.position.x, z - other.position.z);
      // Release a stalled queue where nobody has a firing line.
      const yielding = actor.blockedFor > 0.8 && !actor.targetId;
      const yieldGap = yielding ? 0 : BODY_RADIUS * 1.75;
      if (gap < yieldGap) return false;
    }
    return true;
  }
  function face(actor, dx, dz, dt) {
    const wanted = Math.atan2(dx, dz);
    let delta = Math.atan2(Math.sin(wanted - actor.yaw), Math.cos(wanted - actor.yaw));
    actor.yaw += delta * Math.min(1, dt * 9);
  }
  function move(actor, dt) {
    if (!actor.order) return false;
    while (actor.order.via.length && distance(actor.position, actor.order.via[0]) < 0.8 &&
      Math.abs(actor.position.y - (actor.order.via[0].y ?? actor.position.y)) < 1.2) {
      actor.order.via.shift(); actor.path = null;
    }
    const goal = actor.order.via[0] ?? actor.order.goal;
    const distanceBefore = distance(actor.position, goal);
    const deviceApproach = !actor.order.via.length && (actor.role === 'defuser' || actor.role === 'pickup');
    const stop = actor.order.via.length ? 0.32 : deviceApproach ? 0.04 : actor.role === 'carrier' ? 0.9 : 1.3;
    if (distance(actor.position, goal) <= stop && Math.abs(actor.position.y - (goal.y ?? actor.position.y)) < 1.2) return false;
    actor.retryIn -= dt;
    if (!actor.path && actor.retryIn <= 0) {
      actor.path = navPath(actor.position, goal);
      const last = actor.path?.at(-1);
      if (deviceApproach && last && distance(last, goal) > 0.04 && navigation.canWalk?.(last, goal)) actor.path.push(goal);
      actor.nextWaypoint = 0;
      actor.retryIn = 0.6;
    }
    if (!actor.path?.length) return false;
    while (actor.nextWaypoint < actor.path.length - 1 && distance(actor.position, actor.path[actor.nextWaypoint]) < 0.18 &&
      Math.abs(actor.position.y - (actor.path[actor.nextWaypoint].y ?? actor.position.y)) < 0.5 &&
      navigation.canWalk?.(actor.position, actor.path[actor.nextWaypoint + 1]) !== false) actor.nextWaypoint++;
    const waypoint = actor.path[actor.nextWaypoint];
    const dx = waypoint.x - actor.position.x; const dz = waypoint.z - actor.position.z;
    const horizontal = Math.hypot(dx, dz);
    if (horizontal < 1e-5) {
      const floor = groundAt(world, actor.position.x, actor.position.z, BODY_RADIUS, actor.position.y);
      const verticalError = Math.abs(floor - actor.position.y);
      if (Number.isFinite(floor) && verticalError > 0.02 && verticalError <= 0.58 &&
          !blockedAt(world, actor.position.x, actor.position.z, BODY_RADIUS, floor)) {
        actor.position.y = floor;
        if (actor.nextWaypoint < actor.path.length - 1 && navigation.canWalk?.(actor.position, actor.path[actor.nextWaypoint + 1]) !== false) {
          actor.nextWaypoint++;
        }
        return true;
      }
      // A staircase can have two graph heights at the same X/Z. Replan from
      // the floor the bot actually reached if it cannot follow the old edge.
      if (actor.nextWaypoint < actor.path.length - 1) {
        actor.path = null;
        actor.retryIn = 0.1;
      }
      return false;
    }
    const step = Math.min(horizontal, BOT_SPEED * dt);
    const sx = dx * step / horizontal; const sz = dz * step / horizontal;
    const candidates = [[actor.position.x + sx, actor.position.z + sz], [actor.position.x + sx, actor.position.z], [actor.position.x, actor.position.z + sz]];
    for (const [x, z] of candidates) {
      if (Math.hypot(x - actor.position.x, z - actor.position.z) < 1e-5) continue;
      if (!canOccupy(actor, x, z, actor.position.y)) continue;
      const ground = groundAt(world, x, z, BODY_RADIUS, actor.position.y);
      if (!Number.isFinite(ground)) continue;
      if (ground > actor.position.y + STEP_UP + 0.06) {
        // Nav nodes include stair/ramp elevations. Follow their rise gradually;
        // large platform jumps stay pathable only when the graph supplied a ramp.
        if (ground - actor.position.y > Math.max(STEP_UP + 0.06, Math.abs(waypoint.y - actor.position.y) + 0.2)) continue;
      }
      actor.position.set(x, ground, z);
      actor.grounded = true;
      const progress = distanceBefore - distance(actor.position, goal);
      if (progress > 0.06) actor.blockedFor = 0;
      face(actor, dx, dz, dt);
      return true;
    }
    actor.blockedFor += dt;
    if (actor.blockedFor > 0.45) { actor.path = null; actor.retryIn = 0.15; }
    return false;
  }
  function lineHit(origin, direction, reach, shooter) {
    return closestBodyHit(origin, direction, actors, reach, shooter.id);
  }
  function seesTarget(actor, target) {
    if (!target?.alive) return false;
    aimFrom.set(actor.position.x, actor.position.y + BOT_EYE, actor.position.z);
    aimTo.set(target.position.x, target.position.y + CHEST, target.position.z);
    aimDir.copy(aimTo).sub(aimFrom);
    const range = aimDir.length();
    if (range <= 0.2 || range >= BOT_RANGE) return false;
    aimDir.multiplyScalar(1 / range);
    const body = lineHit(aimFrom, aimDir, range, actor);
    return body?.actor === target
      && !(traceWorld?.(aimFrom, aimDir, range, { near: 0.05, endMargin: 0.03 })?.distance < body.distance);
  }

  function targetFor(actor) {
    let selected = null;
    let best = Infinity;
    const forwardX = Math.sin(actor.yaw);
    const forwardZ = Math.cos(actor.yaw);
    for (const target of actors) {
      if (!target.alive || target.side === actor.side) continue;
      const dx = target.position.x - actor.position.x;
      const dz = target.position.z - actor.position.z;
      const range = Math.hypot(dx, dz);
      if (range >= BOT_RANGE || dx * forwardX + dz * forwardZ < range * VISION_COS || !seesTarget(actor, target)) continue;
      const team = contacts[actor.side];
      const report = team.get(target.id);
      if (report) {
        report.position.copy(target.position);
        report.time = elapsed;
      } else {
        team.set(target.id, { position: target.position.clone(), time: elapsed });
      }
      const cost = range - (actor.targetId === target.id ? 3 : 0);
      if (cost < best) { best = cost; selected = target; }
    }
    return selected;
  }

  function lookAround(actor, dt) {
    const heard = actor.hitBearing?.until > elapsed ? actor.hitBearing.position : null;
    const report = heard ? null : nearest(contacts[actor.side].entries(), ([id, seen]) => {
      const range = distance(actor.position, seen.position);
      return range < 22 && elapsed - seen.time < 3 && getActor(id)?.alive ? range : Infinity;
    });
    const point = heard ?? report?.[1].position ?? actor.order?.lookAt;
    if (!point) return;
    const dx = point.x - actor.position.x;
    const dz = point.z - actor.position.z;
    if (Math.hypot(dx, dz) < 0.15) return;
    const yaw = Math.atan2(dx, dz) + (heard || report ? 0 : Math.sin(elapsed * 1.5 + actor.slot) * 0.55);
    face(actor, Math.sin(yaw), Math.cos(yaw), dt);
  }

  function atObjective(actor, state) {
    if (!actor.grounded || !actor.order) return false;
    const position = actor.position;
    const bomb = state.bomb;
    if (actor.role === 'carrier' && bomb?.carrierId === actor.id) {
      return inPlantZone(position) && (actor.order.allowPlantAnywhere || distance(position, actor.order.goal) <= 1.35);
    }
    const defusing = actor.role === 'defuser' && state.phase === 'planted'
      && !(state.interaction?.kind === 'defuse' && state.interaction.actorId === controlledId);
    const pickingUp = actor.role === 'pickup' && bomb?.status === 'dropped';
    if (!(defusing || pickingUp) || !bomb?.position || Math.abs(position.y - bomb.position.y) > 1.15
      || distance(position, bomb.position) > DUST2_BOMB_USE_RADIUS) return false;
    return clearSight(position, defusing ? 0.9 : 0.85, bomb.position, 0.18);
  }
  function spawnTracer(origin, dir, length, color) {
    if (length <= 0.05) return;
    const mesh = acquireTracer(color);
    mesh.scale.set(1, 1, length);
    mesh.position.copy(origin).addScaledVector(dir, length / 2);
    mesh.quaternion.setFromUnitVectors(BEAM_AXIS, dir);
    mesh.userData.life = 0.085;
    scene.add(mesh); tracers.push(mesh);
  }
  function botFire(actor, target) {
    aimFrom.set(actor.position.x, actor.position.y + BOT_EYE, actor.position.z);
    aimTo.set(target.position.x, target.position.y + CHEST, target.position.z);
    aimDir.copy(aimTo).sub(aimFrom).normalize();
    const spread = 0.024 + distance(actor.position, target.position) * 0.0013;
    aimDir.x += (rng() * 2 - 1) * spread;
    aimDir.y += (rng() * 2 - 1) * spread * 0.65;
    aimDir.z += (rng() * 2 - 1) * spread;
    aimDir.normalize();
    const wall = traceWorld?.(aimFrom, aimDir, BOT_RANGE, { near: 0.28 });
    const limit = wall?.distance ?? BOT_RANGE;
    const hit = lineHit(aimFrom, aimDir, limit, actor);
    spawnTracer(aimFrom, aimDir, hit?.distance ?? limit, TEAM_COLORS[actor.side]);
    if (hit && hit.actor.side !== actor.side) damageActor(hit.actor.id, BOT_DAMAGE, actor.id);
    actor.cooldown = BOT_INTERVAL * (0.8 + rng() * 0.4);
  }
  function firePlayerShot({ origin, direction, reach = 90, weapon = 'rifle' } = {}, state = {}) {
    const shooter = getActor(controlledId);
    if (!shooter?.alive || !origin || !direction || ![origin.x, origin.y, origin.z, direction.x, direction.y, direction.z, reach].every(Number.isFinite)) return missShot();
    aimDir.copy(direction);
    if (aimDir.lengthSq() < 1e-8) return missShot();
    aimDir.normalize();
    const pick = pickShotTarget({
      traceWorld, origin, direction: aimDir, reach, options: WALL_OPTIONS,
      pickTarget: (from, dir, max) => lineHit(from, dir, max, shooter),
    });
    if (pick.kind === 'wall') return wallShot(pick.wall);
    if (pick.kind !== 'enemy' || pick.target.actor.side === shooter.side) return missShot();
    const damage = weapon === 'pistol' ? 45 : weapon === 'knife' ? 80 : 34;
    const killed = damageActor(pick.target.actor.id, damage, shooter.id);
    return { ...enemyShot({ point: origin.clone().addScaledVector(aimDir, pick.target.distance), normal: aimDir.clone().negate() }, { killed, damage }), eliminated: killed ? [pick.target.actor.id] : [] };
  }
  function update(dt, state = {}) {
    if (disposed || !(dt > 0) || !Number.isFinite(dt)) return { eliminated: [] };
    const step = Math.min(dt, MAX_STEP);
    for (let i = tracers.length - 1; i >= 0; i--) { // short-lived visual cue
      const mesh = tracers[i];
      mesh.userData.life = (mesh.userData.life ?? 0.085) - step;
      mesh.material.opacity = clamp01(mesh.userData.life / 0.085) * 0.72;
      if (mesh.userData.life <= 0) { releaseTracer(mesh); tracers.splice(i, 1); }
    }
    if (state.phase === 'ended' || state.matchOver) {
      paintActors();
      return { eliminated: [] };
    }
    elapsed += step;
    aliveIds.length = 0;
    for (const actor of actors) {
      if (actor.alive) aliveIds.push(actor.id);
      actor.flash = Math.max(0, actor.flash - step);
      actor.cooldown = Math.max(0, actor.cooldown - step);
      if (actor.alive && actor.id !== controlledId) actor.senseIn -= step;
    }
    let sensed = 0;
    const rosterSize = actors.length;
    for (let offset = 0; offset < rosterSize && sensed < MAX_SENSE_PER_FRAME; offset++) {
      const actor = actors[senseCursor];
      senseCursor = rosterSize ? (senseCursor + 1) % rosterSize : 0;
      if (!actor.alive || actor.id === controlledId) continue;
      const previousId = actor.targetId;
      if (!(actor.senseIn <= 0 || (previousId && !getActor(previousId)?.alive))) continue;
      sensed += 1;
      actor.targetId = targetFor(actor)?.id ?? null;
      actor.senseIn = 0.18 + rng() * 0.08;
      if (actor.targetId !== previousId) actor.reaction = BOT_REACTION;
    }
    plan(state);
    for (const actor of actors) {
      if (!actor.alive || actor.id === controlledId) continue;
      const target = getActor(actor.targetId);
      const ready = atObjective(actor, state);
      const urgentDefuse = actor.role === 'defuser' && state.phase === 'planted' && state.timeLeft < 8;
      const closeFight = target && distance(actor.position, target.position) < 16 && !urgentDefuse;
      const moving = !ready && !closeFight && move(actor, target ? step * 0.55 : step);
      actor.visual.update(step, moving);
      actor.holding = actor.role !== 'pickup' && (ready || (moving && atObjective(actor, state)));
      if (actor.holding) {
        if (actor.role === 'defuser') face(actor, state.bomb.position.x - actor.position.x, state.bomb.position.z - actor.position.z, step);
        actor.reaction = BOT_REACTION;
        continue;
      }
      if (!target) {
        const reacting = actor.hitBearing?.until > elapsed;
        if ((reacting || actor.senseIn > 0) && (!moving || reacting)) lookAround(actor, step);
        continue;
      }
      const dx = target.position.x - actor.position.x; const dz = target.position.z - actor.position.z;
      face(actor, dx, dz, step);
      actor.reaction = Math.max(0, actor.reaction - step);
      if (actor.reaction > 0 || actor.cooldown > 0) continue;
      if (seesTarget(actor, target)) botFire(actor, target);
      else {
        actor.targetId = null;
        actor.reaction = BOT_REACTION;
      }
    }
    paintActors();
    const eliminated = [];
    for (const id of aliveIds) {
      if (!getActor(id)?.alive) eliminated.push(id);
    }
    return { eliminated };
  }
  function getInteractionInputs() {
    let n = 0;
    for (const actor of actors) {
      if (!actor.alive) continue;
      let row = interactionScratch[n];
      if (!row) {
        row = { id: '', side: '', role: '', holding: false, grounded: false, hp: 0, position: { x: 0, y: 0, z: 0 } };
        interactionScratch[n] = row;
      }
      row.id = actor.id;
      row.side = actor.side;
      row.role = actor.role;
      row.holding = actor.holding;
      row.grounded = actor.grounded;
      row.hp = actor.hp;
      row.position.x = actor.position.x;
      row.position.y = actor.position.y;
      row.position.z = actor.position.z;
      n += 1;
    }
    interactionScratch.length = n;
    return interactionScratch;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const actor of actors) {
      actor.group.removeFromParent();
      actor.group.traverse((obj) => {
        if (!obj.isMesh) return;
        obj.geometry?.dispose();
        obj.customDepthMaterial?.dispose();
        if (Array.isArray(obj.material)) obj.material.forEach((material) => material.dispose());
        else obj.material?.dispose();
      });
    }
    for (const texture of atlasCache.values()) texture.dispose();
    atlasCache.clear();
    actors.length = 0; clearTracers();
  }
  reset();
  return { actors, reset, transferControl, setViewedActor, update, firePlayerShot, damageActor, getInteractionInputs, dispose,
    get controlledId() { return controlledId; }, getActor, getLiving: living };
}
