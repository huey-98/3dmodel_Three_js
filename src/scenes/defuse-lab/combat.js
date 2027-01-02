import * as THREE from 'three';
import { missShot, wallShot, enemyShot, pickShotTarget, WALL_OPTIONS } from '@shared/shotResult.js';
import { LAB_GROUND_Y, LAB_MID_GATE, LAB_MID_POST, LAB_ROUTES, LAB_SITES, LAB_TEAM_SPAWNS, LAB_SITE_APPROACHES } from './arena.js';

export const LAB_COMBAT = {
  maxHp: 100,
  botDamage: 15,
  weaponDamage: { rifle: 34, pistol: 34, knife: 100 },
  botInterval: 1.15,
  botReaction: 0.6,
  botSpeed: 3.4,
  botRange: 30,
  bodyRadius: 0.34,
  bodyHeight: 1.8,
};

const { bodyRadius: RADIUS, bodyHeight: HEIGHT, maxHp: MAX_HP } = LAB_COMBAT;
const SIDES = ['attack', 'defense'];
const COLORS = { attack: 0xc28d65, defense: 0x718fce };
const BOT_EYE = 1.65;
const CHEST_HEIGHT = 1.25;
const MAX_STEP = 0.05;
const BOT_SPREAD = 0.045;
const FLASH_SECONDS = 0.22;
const FEEDBACK_SECONDS = 1.1;
const TRACER_SECONDS = 0.11;
const BEAM_AXIS = new THREE.Vector3(0, 0, 1);
const SITE_CENTERS = Object.fromEntries(Object.entries(LAB_SITES).map(([id, site]) => [
  id, { x: (site.minX + site.maxX) / 2, z: (site.minZ + site.maxZ) / 2 },
]));

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function insideSite(position, siteId) {
  const { minX, maxX, minZ, maxZ } = LAB_SITES[siteId];
  return position.x >= minX && position.x <= maxX && position.z >= minZ && position.z <= maxZ;
}

function nearest(items, costOf) {
  let best = null;
  let bestCost = Infinity;
  for (const item of items) {
    const cost = costOf(item);
    if (cost < bestCost) {
      best = item;
      bestCost = cost;
    }
  }
  return best;
}

function bodyHitDistance(origin, direction, position, reach) {
  const axes = [
    [origin.x, direction.x, position.x - RADIUS, position.x + RADIUS],
    [origin.y, direction.y, position.y, position.y + HEIGHT],
    [origin.z, direction.z, position.z - RADIUS, position.z + RADIUS],
  ];
  let entry = 0;
  let exit = reach;
  for (const [value, delta, low, high] of axes) {
    if (Math.abs(delta) < 1e-9) {
      if (value < low || value > high) return null;
      continue;
    }
    const t1 = (low - value) / delta;
    const t2 = (high - value) / delta;
    entry = Math.max(entry, Math.min(t1, t2));
    exit = Math.min(exit, Math.max(t1, t2));
    if (entry > exit) return null;
  }
  return entry;
}

function buildActorVisual(side, id) {
  const accent = COLORS[side];
  const group = new THREE.Group();
  group.name = `defuse-lab-${id}`;
  const shell = new THREE.MeshStandardMaterial({
    color: 0x4a5560, roughness: 0.42, metalness: 0.68, emissive: 0xff3b30, emissiveIntensity: 0,
  });
  const dark = new THREE.MeshStandardMaterial({ color: 0x252c33, roughness: 0.55, metalness: 0.55 });
  const trim = new THREE.MeshStandardMaterial({
    color: accent, roughness: 0.4, metalness: 0.35, emissive: accent, emissiveIntensity: 0.35,
  });
  const eye = new THREE.MeshStandardMaterial({ color: 0xf6fbff, emissive: accent, emissiveIntensity: 1.3 });

  function box(width, height, depth, material, x, y, z) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
    mesh.position.set(x, y, z);
    group.add(mesh);
  }

  for (const sign of [-1, 1]) {
    box(0.18, 0.62, 0.2, dark, sign * 0.16, 0.42, 0);
    box(0.22, 0.12, 0.32, dark, sign * 0.16, 0.06, 0.05);
    box(0.2, 0.1, 0.22, trim, sign * 0.16, 0.74, 0);
    box(0.16, 0.22, 0.26, dark, sign * 0.33, 1.3, 0);
  }
  box(0.5, 0.62, 0.34, shell, 0, 1.05, 0);
  box(0.38, 0.3, 0.06, trim, 0, 1.12, 0.19);
  box(0.3, 0.26, 0.3, shell, 0, 1.62, 0);
  box(0.22, 0.07, 0.03, eye, 0, 1.64, 0.16);
  box(0.1, 0.1, 0.22, dark, 0.22, 1.18, 0.2);
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: accent, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.46, 32), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  group.add(ring);
  return { group, shell, materials: [shell, dark, trim, eye, ringMaterial] };
}

export function createLabCombat({ scene, arena, defuseRadius = 1.65 }) {
  const actors = new Map();
  const effects = [];
  const tracerGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
  const tracerPool = { free: [], all: [] };
  const origin = new THREE.Vector3();
  const aim = new THREE.Vector3();
  let enabled = true;
  let controlledId;
  let viewId;
  let planPhase = null;
  let attackSite = null;
  let feedback = '';
  let feedbackTime = 0;
  let elapsed = 0;

  function botTeam(side) {
    return [...actors.values()].filter((actor) => actor.side === side && actor.hp > 0 && actor.id !== controlledId);
  }

  function paintActor(actor) {
    const { group, shell } = actor.visual;
    const bob = actor.id !== controlledId ? Math.sin(elapsed * 3 + actor.slot) * 0.012 : 0;
    group.position.set(actor.position.x, actor.position.y + bob, actor.position.z);
    group.rotation.y = actor.yaw;
    group.visible = enabled && actor.hp > 0 && actor.id !== viewId;
    shell.emissiveIntensity = actor.flash / FLASH_SECONDS;
  }

  function removeTracer(effect) {
    effect.mesh.removeFromParent();
    if (effect.tracerItem && !effect.released) {
      effect.released = true;
      effect.tracerItem.material.opacity = 1;
      tracerPool.free.push(effect.tracerItem);
    }
  }

  function clearTracers() {
    effects.forEach(removeTracer);
    effects.length = 0;
  }

  function reset(side = 'attack') {
    const playerSide = side === 'defense' ? 'defense' : 'attack';
    controlledId = `${playerSide}-1`;
    viewId = controlledId;
    planPhase = null;
    attackSite = null;
    feedback = '';
    feedbackTime = 0;
    elapsed = 0;
    clearTracers();
    for (const { visual } of actors.values()) {
      visual.group.removeFromParent();
      visual.group.traverse((object) => object.geometry?.dispose());
      visual.materials.forEach((material) => material.dispose());
    }
    actors.clear();
    for (const team of SIDES) {
      for (const [index, spawn] of LAB_TEAM_SPAWNS[team].entries()) {
        const slot = index + 1;
        const id = `${team}-${slot}`;
        const actor = {
          id, side: team, slot, hp: MAX_HP,
          position: { x: spawn.x, y: spawn.y ?? LAB_GROUND_Y, z: spawn.z },
          yaw: spawn.yaw, pitch: 0, role: '', order: null, holding: false,
          path: null, nextWaypoint: 0, retryIn: 0, blockedFor: 0, sidestep: null,
          reaction: LAB_COMBAT.botReaction, cooldown: slot * 0.1, flash: 0,
          visual: buildActorVisual(team, id),
        };
        actors.set(id, actor);
        scene.add(actor.visual.group);
        paintActor(actor);
      }
    }
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      clearTracers();
      for (const actor of actors.values()) actor.holding = false;
    }
    for (const actor of actors.values()) paintActor(actor);
  }

  function setViewActor(id) {
    viewId = actors.has(id) ? id : null;
    for (const actor of actors.values()) paintActor(actor);
  }

  function getState() {
    return {
      controlledId,
      feedback,
      actors: [...actors.values()].map((actor) => ({
        id: actor.id, side: actor.side, hp: actor.hp, maxHp: MAX_HP, alive: actor.hp > 0,
        position: { ...actor.position }, yaw: actor.yaw, pitch: actor.pitch,
        role: actor.role, holding: actor.holding,
      })),
    };
  }

  function takeControl(id) {
    const previous = actors.get(controlledId);
    const next = actors.get(id);
    if (!enabled || previous.hp > 0 || !next || next.hp <= 0 || next.side !== previous.side) return false;
    controlledId = id;
    next.holding = false;
    next.role = '';
    next.order = null;
    planPhase = null;
    setViewActor(id);
    return true;
  }

  function syncPlayer({ position, yaw, pitch = 0 }) {
    const actor = actors.get(controlledId);
    if (actor.hp <= 0) return;
    Object.assign(actor.position, position);
    actor.yaw = yaw ?? actor.yaw;
    actor.pitch = pitch;
  }

  function damage(actor, amount) {
    actor.hp = Math.max(0, actor.hp - amount);
    actor.flash = FLASH_SECONDS;
    if (actor.id === controlledId) {
      feedback = actor.hp > 0 ? '受到攻击' : '你已阵亡';
      feedbackTime = FEEDBACK_SECONDS;
    }
    if (actor.hp > 0) return null;
    actor.holding = false;
    actor.visual.group.visible = false;
    planPhase = null;
    return actor.id;
  }

  function closestBody(shooter, from, direction, reach) {
    let closest = null;
    let limit = reach;
    for (const actor of actors.values()) {
      if (actor === shooter || actor.hp <= 0) continue;
      const hit = bodyHitDistance(from, direction, actor.position, limit);
      if (hit === null || hit >= limit) continue;
      closest = { actor, distance: hit };
      limit = hit;
    }
    return closest;
  }

  function resolveShot({ weapon = 'rifle', origin: from, direction, reach = 48, state } = {}) {
    const shooter = actors.get(controlledId);
    if (!enabled || shooter.hp <= 0 || !state || state.phase === 'ended' || state.matchOver ||
        !from || !direction || ![from.x, from.y, from.z, direction.x, direction.y, direction.z, reach].every(Number.isFinite) ||
        reach <= 0) return missShot();
    aim.copy(direction);
    if (aim.lengthSq() < 1e-8) return missShot();
    aim.normalize();
    const pick = pickShotTarget({
      traceWorld: arena.traceWorld, origin: from, direction: aim, reach, options: WALL_OPTIONS,
      pickTarget: (start, dir, max) => closestBody(shooter, start, dir, max),
    });
    if (pick.kind === 'wall') return wallShot(pick.wall);
    if (pick.kind !== 'enemy' || pick.target.actor.side === shooter.side) return missShot();
    const amount = LAB_COMBAT.weaponDamage[weapon] ?? LAB_COMBAT.weaponDamage.rifle;
    const eliminated = damage(pick.target.actor, amount);
    feedback = eliminated ? '击倒' : '命中';
    feedbackTime = FEEDBACK_SECONDS;
    return {
      ...enemyShot({
        point: new THREE.Vector3().copy(from).addScaledVector(aim, pick.target.distance),
        normal: aim.clone().negate(),
      }, { killed: Boolean(eliminated), damage: amount }),
      eliminated,
    };
  }

  function pathCost(from, to) {
    const path = arena.findPath(from, to, RADIUS);
    if (!path) return Infinity;
    let total = 0;
    let previous = from;
    for (const point of path) {
      total += distance(previous, point);
      previous = point;
    }
    return total;
  }

  function assign(actor, role, goal, via = null) {
    actor.role = role;
    actor.order = { goal, via };
    actor.path = null;
    actor.retryIn = 0;
    actor.blockedFor = 0;
    actor.sidestep = null;
  }

  function assignPosts(bots, role, posts) {
    const remaining = [...posts];
    for (const bot of bots) {
      const post = nearest(remaining, (point) => distance(bot.position, point));
      if (!post) break;
      assign(bot, role, post);
      remaining.splice(remaining.indexOf(post), 1);
    }
  }

  function planAttack(bots, state) {
    if (!bots.length) return;
    if (state.phase === 'planted') {
      const site = state.bomb.siteId ?? nearest(Object.keys(SITE_CENTERS), (id) => distance(state.bomb, SITE_CENTERS[id]));
      assignPosts(bots, 'hold-site', LAB_SITE_APPROACHES[site]);
      return;
    }
    if (!attackSite) {
      const favoredSite = state.round % 2 === 0 ? 'B' : 'A';
      attackSite = nearest(Object.keys(SITE_CENTERS), (id) =>
        Math.min(...bots.map((bot) => pathCost(bot.position, SITE_CENTERS[id]))) - (id === favoredSite ? 5 : 0),
      ) ?? favoredSite;
    }
    const goal = SITE_CENTERS[attackSite];
    const entry = LAB_ROUTES.attack[attackSite].at(-1);
    const carrier = nearest(bots, (bot) => distance(bot.position, goal));
    assign(carrier, 'carrier', goal, carrier.position.x < entry.x - RADIUS ? entry : null);
    const [frontPost, middlePost] = LAB_SITE_APPROACHES[attackSite];
    // 一名队友经西侧中门和中转副线支援。第三人从正面跟进。
    for (const [index, bot] of bots.filter((actor) => actor !== carrier).entries()) {
      const lane = index === 0 ? LAB_MID_GATE : entry;
      const post = index === 0 ? middlePost : frontPost;
      const via = bot.position.x < lane.x - RADIUS ? lane : null;
      assign(bot, 'flank', post, via);
    }
  }

  function planDefense(bots, state) {
    if (!bots.length) return;
    if (state.phase === 'planted') {
      const { bomb } = state;
      const defuser = nearest(bots, (bot) => pathCost(bot.position, bomb)) ??
        nearest(bots, (bot) => distance(bot.position, bomb));
      assign(defuser, 'defuser', bomb);
      const site = bomb.siteId ?? nearest(Object.keys(SITE_CENTERS), (id) => distance(bomb, SITE_CENTERS[id]));
      assignPosts(bots.filter((bot) => bot !== defuser), 'cover', LAB_SITE_APPROACHES[site]);
      return;
    }
    const posts = [
      { role: 'guard-a', goal: LAB_ROUTES.retake.A.at(-1) },
      { role: 'guard-b', goal: LAB_ROUTES.retake.B.at(-1) },
      { role: 'guard-mid', goal: LAB_MID_POST },
    ];
    const available = [...bots];
    for (const { role, goal } of posts) {
      const bot = nearest(available, (candidate) => distance(candidate.position, goal));
      if (!bot) break;
      assign(bot, role, goal);
      available.splice(available.indexOf(bot), 1);
    }
  }

  function face(actor, x, y, z, dt) {
    const heading = Math.atan2(x, z);
    const turn = heading - actor.yaw;
    const blend = Math.min(1, dt * 12);
    actor.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * blend;
    actor.pitch += (Math.atan2(y, Math.hypot(x, z)) - actor.pitch) * blend;
  }

  function blockedByActor(actor, x, z) {
    for (const other of actors.values()) {
      if (other === actor || other.hp <= 0 || Math.abs(other.position.y - actor.position.y) > HEIGHT) continue;
      const space = Math.hypot(x - other.position.x, z - other.position.z);
      if (space < RADIUS * 2 && space < distance(actor.position, other.position)) return true;
    }
    return false;
  }

  function canStep(actor, x, z) {
    return arena.canOccupy(x, z, RADIUS) && !blockedByActor(actor, x, z);
  }

  function stepAside(actor, dt) {
    if (!actor.sidestep) return false;
    const { position, sidestep } = actor;
    const remaining = distance(position, sidestep);
    const ratio = Math.min(1, dt * LAB_COMBAT.botSpeed / Math.max(remaining, 1e-6));
    const x = THREE.MathUtils.lerp(position.x, sidestep.x, ratio);
    const z = THREE.MathUtils.lerp(position.z, sidestep.z, ratio);
    if (!canStep(actor, x, z)) {
      actor.sidestep = null;
      return false;
    }
    position.x = x;
    position.z = z;
    if (ratio === 1) {
      actor.sidestep = null;
      actor.path = null;
      actor.retryIn = 0;
    }
    return true;
  }

  function move(actor, dt) {
    const order = actor.order;
    if (!order || stepAside(actor, dt)) return;
    if (order.via && distance(actor.position, order.via) < 0.45) {
      order.via = null;
      actor.path = null;
    }
    const goal = order.via ?? order.goal;
    const stop = actor.role === 'defuser' ? Math.max(0.2, defuseRadius - 0.25) : 0.25;
    if (distance(actor.position, goal) <= stop) return;

    actor.retryIn -= dt;
    if (!actor.path && actor.retryIn <= 0) {
      actor.path = arena.findPath(actor.position, goal, RADIUS);
      actor.nextWaypoint = 0;
      actor.retryIn = 0.45;
    }
    const path = actor.path;
    if (!path) return;
    while (actor.nextWaypoint < path.length - 1 && distance(actor.position, path[actor.nextWaypoint]) < 0.06) {
      actor.nextWaypoint += 1;
    }
    const waypoint = path[actor.nextWaypoint];
    const { x, z } = actor.position;
    const dx = waypoint.x - x;
    const dz = waypoint.z - z;
    const remaining = Math.hypot(dx, dz);
    const minimum = actor.nextWaypoint === path.length - 1 ? stop : 0;
    const step = Math.min(remaining - minimum, dt * LAB_COMBAT.botSpeed);
    if (step <= 1e-6) return;

    const stepX = dx * step / remaining;
    const stepZ = dz * step / remaining;
    const direction = actor.slot % 2 ? 1 : -1;
    if (blockedByActor(actor, x + stepX, z + stepZ)) {
      for (const sign of [direction, -direction]) {
        const side = { x: x + sign * dz / remaining, z: z - sign * dx / remaining };
        if (!canStep(actor, side.x, side.z)) continue;
        if (arena.findPath(actor.position, side, RADIUS)?.length !== 1) continue;
        actor.sidestep = side;
        if (stepAside(actor, dt)) return;
      }
    }
    const candidates = [[x + stepX, z + stepZ], [x + stepX, z], [x, z + stepZ]];
    for (const [nextX, nextZ] of candidates) {
      if ((nextX === x && nextZ === z) || !canStep(actor, nextX, nextZ)) continue;
      actor.position.x = nextX;
      actor.position.z = nextZ;
      actor.blockedFor = 0;
      face(actor, dx, 0, dz, dt);
      return;
    }
    actor.blockedFor += dt;
    if (actor.blockedFor >= 0.35) {
      actor.path = null;
      actor.blockedFor = 0;
    }
  }

  function aimAt(shooter, target) {
    const { position } = shooter;
    origin.set(position.x, position.y + BOT_EYE, position.z);
    aim.set(target.position.x, target.position.y + CHEST_HEIGHT, target.position.z).sub(origin);
  }

  function chooseTarget(shooter) {
    let found = null;
    let near = LAB_COMBAT.botRange;
    for (const target of actors.values()) {
      if (target.side === shooter.side || target.hp <= 0) continue;
      aimAt(shooter, target);
      const range = aim.length();
      if (range >= near || range <= 1e-6) continue;
      aim.multiplyScalar(1 / range);
      const body = closestBody(shooter, origin, aim, range);
      if (body?.actor !== target) continue;
      if (arena.traceDistance(origin, aim, range) <= body.distance) continue;
      near = range;
      found = target;
    }
    return found;
  }

  function spawnTracer(from, direction, length, color) {
    if (length <= 0.05) return;
    let item = tracerPool.free.pop();
    if (!item) {
      const material = new THREE.MeshBasicMaterial({
        color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      });
      item = { mesh: new THREE.Mesh(tracerGeo, material), material };
      tracerPool.all.push(item);
    }
    const mesh = item.mesh;
    mesh.scale.set(1, 1, length);
    item.material.color.setHex(color);
    item.material.opacity = 1;
    mesh.position.copy(from).addScaledVector(direction, length / 2);
    mesh.quaternion.setFromUnitVectors(BEAM_AXIS, direction);
    scene.add(mesh);
    effects.push({ mesh, time: TRACER_SECONDS, tracerItem: item, released: false });
  }

  function fireAt(shooter, target) {
    aimAt(shooter, target);
    aim.normalize();
    aim.x += (Math.random() * 2 - 1) * BOT_SPREAD;
    aim.y += (Math.random() * 2 - 1) * BOT_SPREAD * 0.6;
    aim.z += (Math.random() * 2 - 1) * BOT_SPREAD;
    aim.normalize();
    const wall = arena.traceDistance(origin, aim, LAB_COMBAT.botRange);
    const hit = closestBody(shooter, origin, aim, wall);
    spawnTracer(origin, aim, hit?.distance ?? wall, COLORS[shooter.side]);
    return hit && hit.actor.side !== shooter.side ? damage(hit.actor, LAB_COMBAT.botDamage) : null;
  }

  function updateBotAim(actor, dt) {
    if (actor.holding) return null;
    const target = chooseTarget(actor);
    if (!target) {
      actor.reaction = LAB_COMBAT.botReaction;
      actor.pitch *= Math.max(0, 1 - dt * 8);
      return null;
    }
    aimAt(actor, target);
    face(actor, aim.x, aim.y, aim.z, dt);
    actor.reaction = Math.max(0, actor.reaction - dt);
    actor.cooldown = Math.max(0, actor.cooldown - dt);
    if (actor.reaction > 0 || actor.cooldown > 0) return null;
    actor.cooldown = LAB_COMBAT.botInterval;
    return fireAt(actor, target);
  }

  function update(dt, { state, allowCombat = false } = {}) {
    if (!Number.isFinite(dt) || dt <= 0) return null;
    const step = THREE.MathUtils.clamp(dt, 0, MAX_STEP);
    elapsed += step;
    feedbackTime = Math.max(0, feedbackTime - step);
    if (feedbackTime === 0) feedback = '';
    for (let i = effects.length - 1; i >= 0; i--) {
      const effect = effects[i];
      effect.time -= step;
      if (effect.time <= 0) {
        removeTracer(effect);
        effects.splice(i, 1);
      } else {
        effect.mesh.material.opacity = effect.time / TRACER_SECONDS;
      }
    }

    let eliminated = null;
    if (enabled && allowCombat && state && state.phase !== 'ended') {
      const attack = botTeam('attack');
      const defense = botTeam('defense');
      if (planPhase !== state.phase) {
        planAttack(attack, state);
        planDefense(defense, state);
        planPhase = state.phase;
      }
      const bots = [...attack, ...defense];
      for (const actor of bots) {
        move(actor, step);
        actor.holding = (actor.role === 'carrier' && insideSite(actor.position, attackSite) &&
          distance(actor.position, actor.order.goal) <= 0.3) ||
          (actor.role === 'defuser' && distance(actor.position, state.bomb) <= defuseRadius - 0.05);
        if (actor.role === 'defuser' && actor.holding) {
          face(actor, state.bomb.x - actor.position.x, -BOT_EYE, state.bomb.z - actor.position.z, step);
        }
      }
      // 向回合规则交付本帧的淘汰后，下一帧再继续开火。
      for (const actor of bots) {
        eliminated = updateBotAim(actor, step);
        if (eliminated) break;
      }
    } else {
      for (const actor of actors.values()) actor.holding = false;
    }
    for (const actor of actors.values()) {
      actor.flash = Math.max(0, actor.flash - step);
      paintActor(actor);
    }
    return eliminated;
  }

  function getInteractionInputs() {
    return SIDES.flatMap((side) => botTeam(side)).map((actor) => ({
      id: actor.id, holding: actor.holding, grounded: true, position: { ...actor.position },
    }));
  }

  reset();
  return { reset, setEnabled, getState, setViewActor, takeControl, syncPlayer, update, resolveShot, getInteractionInputs };
}
