import * as THREE from 'three';
import { createCsT } from '@shared/csT.js';
import { enemyShot, missShot, pickShotTarget, wallShot, WALL_OPTIONS } from '@shared/shotResult.js';
import { groundAt, blockedAt } from './physics.js';
import { PERSON_R, STEP_UP } from './constants.js';
import { closestBodyHit } from './combatMath.js';
import { DUST2_SITES, DUST2_TEAM_SPAWNS } from './matchLayout.js';

const MAX_HP = 100;
const BODY_RADIUS = 0.34;
const CHEST = 1.25;
const BOT_EYE = 1.62;
const BOT_SPEED = 3.45;
const BOT_RANGE = 42;
const BOT_DAMAGE = 12;
const BOT_INTERVAL = 0.72;
const BOT_REACTION = 0.36;
const MAX_STEP = 0.05;
const SITE_RADIUS = 5.5;
const TEAM_COLORS = { attack: 0xd78c50, defense: 0x6d9bd1 };
const BEAM_AXIS = new THREE.Vector3(0, 0, 1);

function distance(a, b) { return Math.hypot(a.x - b.x, a.z - b.z); }
function nearest(items, score) { return [...items].sort((a, b) => score(a) - score(b))[0] ?? null; }
function clamp01(value) { return Math.max(0, Math.min(1, value)); }

function actorMaterialTint(group, side) {
  const tint = new THREE.Color(TEAM_COLORS[side]);
  const replacements = new Map();
  group.traverse((obj) => {
    if (!obj.isMesh || !obj.material?.color) return;
    const original = obj.material;
    if (!replacements.has(original)) {
      const replacement = original.clone();
      replacement.color.lerp(tint, 0.16);
      replacements.set(original, replacement);
      original.dispose();
    }
    obj.material = replacements.get(original);
  });
}

function makeActor(scene, side, slot, spawn, rng, createVisual) {
  const id = `${side}-${slot}`;
  const body = createVisual({ armed: true, side, slot });
  const group = body.group;
  actorMaterialTint(group, side);
  scene.add(group);
  return {
    id, side, slot, hp: MAX_HP, maxHp: MAX_HP, alive: true,
    position: new THREE.Vector3(spawn.x, spawn.y ?? 0, spawn.z), yaw: spawn.yaw ?? 0,
    pitch: 0, grounded: true, controlled: false, holding: false, role: '',
    order: null, path: null, nextWaypoint: 0, retryIn: 0, blockedFor: 0,
    reaction: BOT_REACTION + slot * 0.035, cooldown: slot * 0.14,
    flash: 0, senseIn: rng() * 0.1, targetId: null, visual: body, group,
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
  let disposed = false;
  const tracers = [];
  const aimFrom = new THREE.Vector3();
  const aimTo = new THREE.Vector3();
  const aimDir = new THREE.Vector3();
  const siteMap = { ...DUST2_SITES, ...sites };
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
    for (const mesh of tracers) {
      mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose();
    }
    tracers.length = 0;
  }
  function reset(playerSide = 'attack') {
    for (const actor of actors) {
      actor.group.removeFromParent();
      actor.group.traverse((obj) => {
        if (obj.isMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((material) => material.dispose());
          else obj.material?.dispose();
        }
      });
    }
    actors.length = 0;
    clearTracers();
    for (const side of ['attack', 'defense']) {
      for (let index = 0; index < 5; index++) actors.push(makeActor(scene, side, index + 1, spawnFor(side, index), rng, createActorVisual));
    }
    controlledId = `${playerSide === 'defense' ? 'defense' : 'attack'}-1`;
    viewedId = controlledId;
    for (const actor of actors) actor.controlled = actor.id === controlledId;
    roundPlan = '';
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
      actor.visual.group.traverse((obj) => {
        if (obj.isMesh && obj.material?.emissive) obj.material.emissiveIntensity = actor.flash > 0 ? 0.55 : 0;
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
    if (actor.hp === 0) {
      actor.alive = false;
      actor.holding = false;
      actor.order = null;
      actor.group.visible = false;
      return true;
    }
    return false;
  }
  function setOrder(actor, role, goal, via = null) {
    actor.role = role;
    actor.order = { goal: { ...goal }, via: via ? (Array.isArray(via) ? via.map((point) => ({ ...point })) : [{ ...via }]) : [] };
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
    const path = navPath(from, to);
    if (!path?.length) return Infinity;
    if (typeof navigation.pathCost === 'function') {
      const cost = navigation.pathCost(from, to);
      if (Number.isFinite(cost)) return cost;
    }
    let total = 0; let previous = from;
    for (const point of path) { total += Math.hypot(point.x - previous.x, point.y - previous.y, point.z - previous.z); previous = point; }
    return total;
  }
  function assignPosts(bots, role, posts) {
    const remaining = [...posts];
    for (const bot of bots) {
      const reachable = remaining.filter((point) => Number.isFinite(pathCost(bot.position, point)));
      const post = nearest(reachable, (point) => pathCost(bot.position, point));
      if (!post) continue;
      if (!bot.order || bot.role !== role || distance(bot.order.goal, post) > 0.1) setOrder(bot, role, post);
      remaining.splice(remaining.indexOf(post), 1);
    }
  }
  function bombStatus(state) { return state?.bomb?.status ?? state?.phase; }
  function planAttack(bots, state) {
    if (!bots.length) return;
    const bomb = state?.bomb;
    if (bombStatus(state) === 'dropped' && bomb?.position) {
      const pickup = nearest(
        bots.filter((bot) => Number.isFinite(pathCost(bot.position, bomb.position))),
        (bot) => pathCost(bot.position, bomb.position),
      );
      const site = nearest(Object.values(siteMap), (item) => distance(item.center, bomb.position)) ?? siteMap.A;
    if (pickup && (!pickup.order || pickup.role !== 'pickup' || distance(pickup.order.goal, bomb.position) > 0.1)) {
        setOrder(pickup, 'pickup', bomb.position);
      }
      const others = bots.filter((bot) => bot !== pickup);
      const coverPosts = site.approaches ?? [site.center];
      for (const [index, bot] of others.entries()) {
        const goal = coverPosts[index % coverPosts.length];
        if (!bot.order || bot.role !== 'drop-cover') setOrder(bot, 'drop-cover', goal);
      }
      return;
    }
    if (bombStatus(state) === 'planted') {
      const site = siteMap[bomb?.siteId] ?? siteMap.A;
      assignPosts(bots, 'retake-cover', site.approaches ?? [site.center]);
      return;
    }
    const round = state?.round ?? state?.roundNumber ?? 1;
    const keys = Object.keys(siteMap);
    const preferred = keys[(Math.max(0, round - 1) % keys.length)] ?? 'A';
    const routeCost = (id) => Math.min(...bots.map((bot) => pathCost(bot.position, siteMap[id].center)));
    const closestSite = nearest(keys, routeCost);
    const favoredCost = routeCost(preferred);
    const closestCost = routeCost(closestSite);
    const siteId = Number.isFinite(favoredCost) && favoredCost <= closestCost + 18 ? preferred : closestSite;
    const site = siteMap[siteId];
    const carrierId = bomb?.carrierId;
    const currentCarrier = bots.find((bot) => bot.role === 'carrier');
    const carrier = getActor(carrierId)?.side === 'attack' && getActor(carrierId)?.alive
      ? getActor(carrierId)
      : currentCarrier ?? nearest(bots.filter((bot) => Number.isFinite(pathCost(bot.position, site.center))), (bot) => pathCost(bot.position, site.center));
    const routes = site.routes ?? [];
    if (carrier && (!carrier.order || carrier.role !== 'carrier' || distance(carrier.order.goal, site.center) > 0.1)) setOrder(carrier, 'carrier', site.center, routes[0] ?? []);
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
  function planDefense(bots, state) {
    if (!bots.length) return;
    const bomb = state?.bomb;
    if (bombStatus(state) === 'planted') {
      const currentDefuser = bots.find((bot) => bot.role === 'defuser');
      const defuser = currentDefuser ?? nearest(
        bots.filter((bot) => Number.isFinite(pathCost(bot.position, bomb.position ?? bomb))),
        (bot) => pathCost(bot.position, bomb.position ?? bomb),
      );
      if (defuser && (!defuser.order || defuser.role !== 'defuser' || distance(defuser.order.goal, bomb.position ?? bomb) > 0.1)) {
        setOrder(defuser, 'defuser', bomb.position ?? bomb);
      }
      const site = siteMap[bomb.siteId] ?? siteMap.A;
      assignPosts(bots.filter((bot) => bot !== defuser), 'cover', site.approaches ?? [site.center]);
      return;
    }
    let guardsToPost = bots;
    if (bombStatus(state) === 'dropped' && bomb?.position) {
      const watcher = nearest(
        bots.filter((bot) => Number.isFinite(pathCost(bot.position, bomb.position))),
        (bot) => pathCost(bot.position, bomb.position),
      );
      if (watcher) {
        if (!watcher.order || watcher.role !== 'guard-drop') setOrder(watcher, 'guard-drop', bomb.position);
        guardsToPost = bots.filter((bot) => bot !== watcher);
      }
    }
    const sitePosts = Object.entries(siteMap).flatMap(([siteId, site]) =>
      (site.defense ?? site.approaches ?? [site.center]).map((goal) => ({ siteId, goal })));
    const primaryPosts = Object.keys(siteMap).map((siteId) => sitePosts.find((post) => post.siteId === siteId)).filter(Boolean);
    const midPosts = (sites.midPosts ?? [{ x: 0, y: -1, z: 22 }, { x: 0, y: -0.8875, z: 32 }]).map((goal) => ({ siteId: 'mid', goal }));
    // Keep one living bot on mid; extras reinforce the two site anchors.
    const extraSitePosts = sitePosts.filter((post) => !primaryPosts.includes(post));
    const posts = [...primaryPosts, ...midPosts.slice(0, 1), ...extraSitePosts, ...midPosts.slice(1)];
    const remaining = [...guardsToPost];
    // Initial CT split: two per bomb site and one mid; if a route is blocked,
    // nearest reachable cost naturally rotates the spare to the other site.
    for (const { siteId, goal } of posts) {
      if (!remaining.length) break;
      const bot = nearest(remaining, (candidate) => pathCost(candidate.position, goal));
      if (!bot) continue;
      setOrder(bot, siteId === 'mid' ? 'guard-mid' : `guard-${siteId}`, goal);
      remaining.splice(remaining.indexOf(bot), 1);
    }
    for (const bot of remaining) setOrder(bot, 'rotate', siteMap.A.approaches[0]);
  }
  function plan(state) {
    const aliveSignature = actors.filter((actor) => actor.alive).map((actor) => actor.id).join(',');
    const dropped = ['dropped', 'planted'].includes(bombStatus(state)) ? state?.bomb?.position : null;
    const strategic = `${state?.round ?? ''}:${state?.phase ?? ''}:${bombStatus(state) ?? ''}:${state?.bomb?.siteId ?? ''}:${state?.bomb?.carrierId ?? ''}:${dropped?.x ?? ''},${dropped?.y ?? ''},${dropped?.z ?? ''}`;
    const signature = `${strategic}|${controlledId}:${aliveSignature}`;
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
    planAttack(attack, state); planDefense(defense, state);
  }
  function canOccupy(actor, x, z, y) {
    if (blockedAt(world, x, z, BODY_RADIUS, y)) return false;
    for (const other of actors) {
      if (other === actor || !other.alive || Math.abs(other.position.y - y) > 1.8) continue;
      const gap = Math.hypot(x - other.position.x, z - other.position.z);
      // After a long deadlock, let the queued actor pass through a teammate's
      // capsule with minimal clearance; map collision still always applies.
      const yieldGap = actor.blockedFor > 0.8 ? 0 : BODY_RADIUS * 1.75;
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
    const stop = actor.order.via.length ? 0.32 : actor.role === 'defuser' ? 1.0 : ['carrier', 'pickup'].includes(actor.role) ? 0.9 : 1.3;
    if (distance(actor.position, goal) <= stop && Math.abs(actor.position.y - (goal.y ?? actor.position.y)) < 1.2) return false;
    actor.retryIn -= dt;
    if (!actor.path && actor.retryIn <= 0) {
      actor.path = navPath(actor.position, goal);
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
    if (horizontal < 0.04) {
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
  function targetFor(actor) {
    let selected = null; let best = BOT_RANGE;
    for (const target of actors) {
      if (!target.alive || target.side === actor.side) continue;
      aimFrom.set(actor.position.x, actor.position.y + BOT_EYE, actor.position.z);
      aimTo.set(target.position.x, target.position.y + CHEST, target.position.z);
      aimDir.copy(aimTo).sub(aimFrom);
      const range = aimDir.length();
      if (range <= 0.2 || range >= best) continue;
      aimDir.multiplyScalar(1 / range);
      const body = lineHit(aimFrom, aimDir, range, actor);
      if (body?.actor !== target) continue;
      if (traceWorld?.(aimFrom, aimDir, range, { near: 0.05, endMargin: 0.03 })?.distance < body.distance) continue;
      best = range; selected = target;
    }
    return selected;
  }
  function spawnTracer(origin, dir, length, color) {
    if (length <= 0.05) return;
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.025, length), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.72, depthWrite: false }));
    mesh.position.copy(origin).addScaledVector(dir, length / 2);
    mesh.quaternion.setFromUnitVectors(BEAM_AXIS, dir);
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
      if (mesh.userData.life <= 0) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.material.dispose(); tracers.splice(i, 1); }
    }
    if (state.phase === 'ended' || state.matchOver) {
      paintActors();
      return { eliminated: [] };
    }
    plan(state);
    const before = new Set(actors.filter((actor) => actor.alive).map((actor) => actor.id));
    for (const actor of actors) {
      actor.flash = Math.max(0, actor.flash - step);
      actor.cooldown = Math.max(0, actor.cooldown - step);
      if (!actor.alive || actor.id === controlledId) continue;
      actor.holding = false;
      const moving = move(actor, step);
      actor.visual.update(step, moving);
      if (actor.role === 'carrier' && distance(actor.position, actor.order?.goal ?? actor.position) <= SITE_RADIUS) actor.holding = true;
      if (actor.role === 'defuser' && state.bomb?.position && distance(actor.position, state.bomb.position) <= 1.5) actor.holding = true;
      actor.senseIn -= step;
      const previousTarget = getActor(actor.targetId);
      if (actor.senseIn <= 0 || !previousTarget?.alive || previousTarget.side === actor.side) {
        actor.targetId = targetFor(actor)?.id ?? null;
        actor.senseIn = 0.18 + rng() * 0.08;
      }
      const target = getActor(actor.targetId);
      if (!target) { actor.reaction = BOT_REACTION; continue; }
      const dx = target.position.x - actor.position.x; const dz = target.position.z - actor.position.z;
      face(actor, dx, dz, step);
      actor.reaction = Math.max(0, actor.reaction - step);
      if (actor.reaction <= 0 && actor.cooldown <= 0) botFire(actor, target);
    }
    paintActors();
    const eliminated = actors.filter((actor) => before.has(actor.id) && !actor.alive).map((actor) => actor.id);
    return { eliminated };
  }
  function getInteractionInputs() {
    return actors.filter((actor) => actor.alive).map((actor) => ({
      id: actor.id, side: actor.side, role: actor.role, holding: actor.holding,
      grounded: actor.grounded, hp: actor.hp,
      position: { x: actor.position.x, y: actor.position.y, z: actor.position.z },
    }));
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const actor of actors) {
      actor.group.removeFromParent();
      actor.group.traverse((obj) => { if (obj.isMesh) { obj.geometry?.dispose(); if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose()); else obj.material?.dispose(); } });
    }
    actors.length = 0; clearTracers();
  }
  reset();
  return { actors, reset, transferControl, setViewedActor, update, firePlayerShot, damageActor, getInteractionInputs, dispose,
    get controlledId() { return controlledId; }, getActor, getLiving: living };
}
