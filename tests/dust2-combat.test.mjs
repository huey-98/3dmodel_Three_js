import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { bodyHitDistance, closestBodyHit } from '../src/scenes/dust2/combatMath.js';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';

const setup = await loadDust2WorldForTest();
const { createDust2Combat } = await import('../src/scenes/dust2/combat.js');
const navigation = setup.createDust2Navigation(setup.world);

function mockVisual() {
  const group = new THREE.Group();
  return { group, update() {} };
}

function flatFixture() {
  const world = {
    solids: [],
    platforms: [{ minX: -100, maxX: 100, minZ: -100, maxZ: 150, top: 0, bottom: -0.8 }],
  };
  const navigation = {
    findPath(_from, goal) { return [{ x: goal.x, y: goal.y ?? 0, z: goal.z }]; },
    canWalk() { return true; },
    pathCost(from, to) { return Math.hypot(to.x - from.x, (to.y ?? 0) - from.y, to.z - from.z); },
  };
  return { world, navigation };
}

function spawns(attack, defense) {
  return {
    attack: attack.map(({ x, z }) => ({ x, y: 0, z })),
    defense: defense.map(({ x, z }) => ({ x, y: 0, z })),
  };
}

function makeCombat({ world, navigation, teamSpawns, traceWorld = () => ({ distance: 0 }), sites } = {}) {
  return createDust2Combat({
    world, navigation, teamSpawns, traceWorld, sites, scene: new THREE.Scene(),
    rng: () => 0.5, createActorVisual: mockVisual,
  });
}

test('body rays hit the nearest standing body and allies block the shot line', () => {
  assert.ok(Math.abs(bodyHitDistance(
    { x: 0, y: 1.25, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 4 }, 20,
  ) - 3.66) < 1e-6);
  assert.equal(bodyHitDistance(
    { x: 0, y: 2.1, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 0, y: 0, z: 4 }, 20,
  ), null);
  const hit = closestBodyHit({ x: 0, y: 1.2, z: 0 }, { x: 0, y: 0, z: 1 }, [
    { id: 'shooter', alive: true, position: { x: 0, y: 0, z: 0 } },
    { id: 'ally', alive: true, position: { x: 0, y: 0, z: 2 } },
    { id: 'dead', alive: false, position: { x: 0, y: 0, z: 3 } },
    { id: 'enemy', alive: true, position: { x: 0, y: 0, z: 5 } },
  ], 20, 'shooter');
  assert.equal(hit.actor.id, 'ally');
  assert.ok(Math.abs(hit.distance - 1.66) < 1e-6);
});

test('a dropped bomb sends the nearest reachable T to recover while the others cover', () => {
  const { world, navigation } = flatFixture();
  const combat = makeCombat({
    world,
    navigation: {
      ...navigation,
      findPath(from, goal) { return from.x < 3 && goal.x === 4 ? [] : [{ x: goal.x, y: goal.y ?? 0, z: goal.z }]; },
      canWalk(from, goal) { return !(from.x < 3 && goal.x === 4); },
      pathCost(from, goal) { return from.x < 3 && goal.x === 4 ? Infinity : navigation.pathCost(from, goal); },
    },
    teamSpawns: spawns([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }, { x: 4, z: 0 }],
      [{ x: 40, z: 0 }, { x: 42, z: 0 }, { x: 44, z: 0 }, { x: 46, z: 0 }, { x: 48, z: 0 }]),
  });
  try {
    combat.update(0.05, { round: 1, phase: 'live', bomb: { status: 'dropped', position: { x: 4, y: 0, z: 0 } } });
    assert.equal(combat.getActor('attack-5').role, 'pickup');
    const cover = combat.actors.filter((actor) => actor.side === 'attack' && actor.id !== 'attack-1' && actor.id !== 'attack-5');
    assert.ok(cover.every((actor) => actor.role === 'drop-cover'
      && Math.abs(Math.hypot(actor.order.goal.x - 4, actor.order.goal.z) - 4.5) < 0.1));
    assert.equal(new Set(cover.map(({ order }) => `${order.goal.x},${order.goal.z}`)).size, cover.length);
  } finally { combat.dispose(); }
});

test('the attack carrier traverses Dust2 route waypoints to the selected site', () => {
  const carrierId = 'attack-2';
  const combat = makeCombat({
    world: setup.world, navigation,
    teamSpawns: setup.DUST2_TEAM_SPAWNS,
    traceWorld: () => ({ distance: 0 }),
  });
  try {
    const bomb = { status: 'carried', carrierId, position: null };
    for (let i = 0; i < 1100; i++) {
      bomb.position = combat.getActor(carrierId).position;
      combat.update(0.05, { round: 1, phase: 'live', bomb });
    }
    const carrier = combat.getActor(carrierId);
    const target = setup.DUST2_SITES.A.center;
    assert.equal(carrier.role, 'carrier');
    assert.ok(Math.hypot(carrier.position.x - target.x, carrier.position.z - target.z) < 2.5,
      `carrier stopped at (${carrier.position.x.toFixed(1)}, ${carrier.position.y.toFixed(1)}, ${carrier.position.z.toFixed(1)}), ` +
      `role=${carrier.role}, blocked=${carrier.blockedFor.toFixed(2)}, via=${carrier.order.via.length}, ` +
      `path=${JSON.stringify(carrier.path?.slice(carrier.nextWaypoint, carrier.nextWaypoint + 2))}`);
    const longSupport = combat.getActor('attack-4');
    const shortSupport = [combat.getActor('attack-3'), combat.getActor('attack-5')]
      .some((actor) => actor.position.z < 32);
    assert.ok(longSupport.position.z < 32, `Long support did not progress beyond the approach: z=${longSupport.position.z.toFixed(1)}`);
    assert.ok(shortSupport, `Short support did not reach the short lane beyond z=32: ${['attack-3', 'attack-5'].map((id) => {
      const actor = combat.getActor(id);
      return `${id}=(${actor.position.x.toFixed(2)},${actor.position.y.toFixed(2)},${actor.position.z.toFixed(2)}) role=${actor.role} b=${actor.blockedFor.toFixed(1)} via=${JSON.stringify(actor.order?.via)} next=${actor.path?.[actor.nextWaypoint]?.x},${actor.path?.[actor.nextWaypoint]?.z}`;
    }).join('; ')}`);
  } finally { combat.dispose(); }
});

test('a bomb recovered inside A keeps the carrier in the plant zone', () => {
  const combat = makeCombat({ world: setup.world, navigation, teamSpawns: setup.DUST2_TEAM_SPAWNS, traceWorld: () => ({ distance: 0 }) });
  try {
    const carrier = combat.getActor('attack-2');
    const state = { round: 1, phase: 'live', bomb: { status: 'carried', carrierId: 'attack-1' } };
    combat.update(0.05, state);
    carrier.position.set(30.7, 5, 8);
    state.bomb.carrierId = carrier.id;
    for (let i = 0; i < 4; i++) combat.update(0.05, state);
    assert.equal(carrier.role, 'carrier');
    assert.equal(carrier.holding, true);
    assert.deepEqual(carrier.order.via, [], 'a recovered bomb inside A does not replay the A-door route');
    assert.ok(carrier.position.x >= setup.DUST2_SITES.A.minX && carrier.position.x <= setup.DUST2_SITES.A.maxX
      && carrier.position.z >= setup.DUST2_SITES.A.minZ && carrier.position.z <= setup.DUST2_SITES.A.maxZ);
    assert.ok(carrier.position.distanceTo(new THREE.Vector3(30.7, 5, 8)) < 0.01, 'handoff inside A keeps the carrier in place');
  } finally { combat.dispose(); }
});

test('a dropped bomb picked up near A resumes from the pickup position', () => {
  const combat = makeCombat({ world: setup.world, navigation, teamSpawns: setup.DUST2_TEAM_SPAWNS });
  try {
    combat.reset('defense');
    const picker = combat.getActor('attack-2');
    picker.position.set(28, 5, 11.9);
    const state = { round: 1, phase: 'live', bomb: { status: 'dropped', position: { x: 28, y: 5, z: 11.9 } } };
    combat.update(0.05, state);
    assert.equal(picker.role, 'pickup');
    state.bomb = { status: 'carried', carrierId: picker.id, position: picker.position };
    for (let i = 0; i < 40 && !picker.holding; i++) combat.update(0.05, state);
    assert.equal(picker.role, 'carrier');
    assert.deepEqual(picker.order.via, []);
    assert.equal(picker.holding, true, `recovered carrier did not start planting within 2 seconds: (${picker.position.x.toFixed(2)}, ${picker.position.z.toFixed(2)})`);
  } finally { combat.dispose(); }
});

test('reset does not treat a new-round carrier as a mid-round pickup', () => {
  const combat = makeCombat({ world: setup.world, navigation, teamSpawns: setup.DUST2_TEAM_SPAWNS });
  try {
    combat.reset('defense');
    const actor = combat.getActor('attack-1');
    const state = { round: 1, phase: 'live', bomb: { status: 'carried', carrierId: actor.id } };
    combat.update(0.05, state);
    assert.ok(actor.order.via.length > 0, 'opening carrier keeps its site route');
    combat.reset('attack');
    const newCarrier = combat.getActor('attack-2');
    state.round = 2;
    state.bomb.carrierId = newCarrier.id;
    combat.update(0.05, state);
    assert.ok(newCarrier.order.via.length > 0, 'a reset carrier follows the new round opening route');
  } finally { combat.dispose(); }
});

test('an attack carrier at 144 FPS clears the real near-zero Dust2 waypoint', () => {
  const combat = makeCombat({ world: setup.world, navigation, teamSpawns: setup.DUST2_TEAM_SPAWNS });
  try {
    combat.reset('defense');
    const actor = combat.getActor('attack-1');
    const state = { round: 1, phase: 'live', bomb: { status: 'carried', carrierId: actor.id, position: actor.position } };
    for (let i = 0; i < 144 * 60; i++) combat.update(1 / 144, state);
    assert.equal(actor.holding, true);
    assert.ok(actor.position.x >= setup.DUST2_SITES.A.minX && actor.position.x <= setup.DUST2_SITES.A.maxX
      && actor.position.z >= setup.DUST2_SITES.A.minZ && actor.position.z <= setup.DUST2_SITES.A.maxZ,
    `carrier stopped at (${actor.position.x.toFixed(2)}, ${actor.position.y.toFixed(2)}, ${actor.position.z.toFixed(2)})`);
  } finally { combat.dispose(); }
});

test('a CT retaking B can replan from the actual tread at the A Short stair seam', () => {
  let attempts = 0;
  const combat = makeCombat({
    world: setup.world,
    navigation: {
      ...navigation,
      findPath(from, goal) {
        if (from.x === 22 && from.z === 29.5 && goal.x === -19 && ++attempts === 1) {
          return [{ x: 22, y: 2.144, z: 29.5 }, { x: 14.5, y: 1.6, z: 31.5 }];
        }
        return navigation.findPath(from, goal);
      },
    },
  });
  try {
    combat.reset('defense');
    for (const id of ['defense-3', 'defense-4', 'defense-5']) combat.damageActor(id, 100);
    const bot = combat.getActor('defense-2');
    bot.position.set(22, 2.416, 29.5);
    const start = bot.position.clone();
    const state = { round: 1, phase: 'planted', timeLeft: 38, bomb: { status: 'planted', siteId: 'B', position: setup.DUST2_SITES.B.center } };
    advance(combat, state, 1.5);
    assert.equal(bot.role, 'defuser');
    assert.ok(attempts >= 2, 'the unusable stair waypoint triggers a route refresh');
    assert.ok(bot.position.distanceTo(start) > 1, 'the defuser leaves the stair seam');
  } finally { combat.dispose(); }
});

test('a dead CT defuser is reassigned to the nearest surviving defender', () => {
  const { world, navigation } = flatFixture();
  const combat = makeCombat({
    world, navigation,
    teamSpawns: spawns([{ x: -40, z: 0 }, { x: -42, z: 0 }, { x: -44, z: 0 }, { x: -46, z: 0 }, { x: -48, z: 0 }],
      [{ x: 20, z: 0 }, { x: 3, z: 0 }, { x: 7, z: 0 }, { x: 12, z: 0 }, { x: 16, z: 0 }]),
  });
  try {
    combat.reset('defense');
    const state = { round: 1, phase: 'planted', bomb: { status: 'planted', siteId: 'A', position: { x: 5, y: 0, z: 0 } } };
    combat.update(0.05, state);
    const first = combat.actors.find((actor) => actor.side === 'defense' && actor.role === 'defuser');
    assert.ok(first);
    combat.damageActor(first.id, 100);
    combat.update(0.05, state);
    const next = combat.actors.find((actor) => actor.side === 'defense' && actor.alive && actor.role === 'defuser');
    assert.ok(next);
    assert.notEqual(next.id, first.id);
    const expected = combat.actors.filter((actor) => actor.side === 'defense' && actor.alive && actor.id !== combat.controlledId)
      .sort((a, b) => Math.hypot(a.position.x - 5, a.position.z) - Math.hypot(b.position.x - 5, b.position.z))[0];
    assert.equal(next.id, expected.id);
  } finally { combat.dispose(); }
});

test('CT bots switch to cover when the player takes over defusing', () => {
  const { world, navigation } = flatFixture();
  const combat = makeCombat({
    world, navigation, traceWorld: () => null,
    teamSpawns: spawns([{ x: -60, z: 0 }, { x: -62, z: 0 }, { x: -64, z: 0 }, { x: -66, z: 0 }, { x: -68, z: 0 }],
      [{ x: 4, z: 0 }, { x: 6, z: 0 }, { x: 10, z: 4 }, { x: 12, z: -4 }, { x: 14, z: 2 }]),
  });
  try {
    combat.reset('defense');
    const state = { round: 1, phase: 'planted', timeLeft: 15, bomb: { status: 'planted', siteId: 'A', position: { x: 5, y: 0, z: 0 } } };
    combat.update(0.05, state);
    const botDefuser = combat.getActor('defense-2');
    assert.equal(botDefuser.role, 'defuser');
    assert.equal(botDefuser.holding, true);
    assert.equal(botDefuser.position.x, 6, 'a bot already in range holds its position');
    state.interaction = { kind: 'defuse', actorId: 'defense-1' };
    combat.update(0.05, state);
    assert.equal(botDefuser.role, 'cover');
    assert.equal(botDefuser.holding, false);
    state.interaction = null;
    combat.update(0.05, state);
    assert.equal(botDefuser.role, 'defuser');
    assert.equal(botDefuser.holding, true);
  } finally { combat.dispose(); }
});

test('ended phase decays tracers but freezes bot movement and fire', () => {
  const { world, navigation } = flatFixture();
  const combat = makeCombat({
    world, navigation,
    teamSpawns: spawns([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }, { x: 4, z: 0 }],
      [{ x: 10, z: 0 }, { x: 12, z: 0 }, { x: 14, z: 0 }, { x: 16, z: 0 }, { x: 18, z: 0 }]),
  });
  try {
    combat.update(0.05, { round: 1, phase: 'live', bomb: { status: 'carried' } });
    const before = combat.actors.map((actor) => actor.position.clone());
    const hp = combat.actors.map((actor) => actor.hp);
    for (let i = 0; i < 20; i++) combat.update(0.05, { round: 1, phase: 'ended', bomb: { status: 'carried' } });
    combat.actors.forEach((actor, index) => {
      assert.ok(actor.position.distanceTo(before[index]) < 1e-8);
      assert.equal(actor.hp, hp[index]);
    });
  } finally { combat.dispose(); }
});

const stationNavigation = { findPath: () => [], canWalk: () => false, pathCost: () => 1 };

function advance(combat, state, seconds) {
  for (let i = 0; i < Math.round(seconds / 0.05); i++) combat.update(0.05, state);
}

test('bots turn toward a hit from behind and require a clear shot before firing', () => {
  const { world } = flatFixture();
  let blocked = false;
  let traceCalls = 0;
  const combat = makeCombat({ world, navigation: stationNavigation, traceWorld: () => {
    traceCalls++;
    return blocked ? { distance: 0 } : null;
  } });
  try {
    combat.reset('defense');
    for (const actor of combat.actors) if (!['attack-2', 'defense-1'].includes(actor.id)) combat.damageActor(actor.id, 100);
    const bot = combat.getActor('attack-2');
    const player = combat.getActor('defense-1');
    bot.position.set(0, 0, 0);
    bot.yaw = 0;
    player.position.set(0, 0, -8);
    const state = { round: 1, phase: 'live', bomb: { status: 'carried', carrierId: bot.id } };
    advance(combat, state, 1.1);
    assert.equal(player.hp, 100, 'an enemy behind an unalerted bot is outside its vision');
    combat.damageActor(bot.id, 8, player.id);
    advance(combat, state, 1.25);
    assert.ok(player.hp < 100, 'the bot turns and returns fire after verifying its line of sight');
    blocked = true;
    bot.senseIn = 0.18;
    bot.cooldown = 0;
    bot.reaction = 0;
    combat.update(0.05, state);
    assert.equal(bot.targetId, null, 'a new obstruction is checked before the next scan');
    assert.equal(bot.cooldown, 0, 'a target behind cover does not trigger another shot');
    traceCalls = 0;
    advance(combat, state, 1);
    assert.ok(traceCalls > 0 && traceCalls <= 6, `expected timed scans while occluded, got ${traceCalls} traces`);
  } finally { combat.dispose(); }
});

test('two fresh sightings rotate the CT reserve while both sites keep a guard', () => {
  const { world } = flatFixture();
  let blocked = true;
  const combat = makeCombat({ world, navigation: stationNavigation, traceWorld: () => blocked ? { distance: 0 } : null });
  try {
    combat.reset('defense');
    for (const actor of combat.actors) actor.position.set(-80, 0, 95 + actor.slot);
    const witness = combat.getActor('defense-2');
    witness.position.set(39, 0.8, 34);
    witness.yaw = 0;
    combat.getActor('attack-2').position.set(37, 0.8, 42);
    combat.getActor('attack-3').position.set(41, 0.8, 43);
    const state = { round: 1, phase: 'live', bomb: { status: 'carried', carrierId: 'attack-2' } };
    combat.update(0.05, state);
    const reserve = combat.actors.find(({ role }) => role === 'guard-mid');
    const anchorA = combat.actors.find(({ role }) => role === 'guard-A');
    const anchorB = combat.actors.find(({ role }) => role === 'guard-B');
    assert.ok(reserve && anchorA && anchorB);
    witness.yaw = 0;
    witness.senseIn = 0;
    blocked = false;
    advance(combat, state, 0.6);
    assert.equal(reserve.role, 'reinforce-A');
    assert.equal(anchorA.role, 'guard-A');
    assert.equal(anchorB.role, 'guard-B');
    blocked = true;
    advance(combat, state, 4);
    assert.equal(reserve.role, 'reinforce-A', 'a short loss of contact does not cancel the rotation');
    advance(combat, state, 13);
    assert.equal(reserve.role, 'guard-mid');
  } finally { combat.dispose(); }
});

test('only one bot runs a vision scan each frame', () => {
  const { world, navigation } = flatFixture();
  let traces = 0;
  const combat = makeCombat({
    world, navigation,
    traceWorld: () => { traces += 1; return null; },
    teamSpawns: spawns(
      [{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }, { x: 4, z: 0 }],
      [{ x: 0, z: 8 }, { x: 1, z: 8 }, { x: 2, z: 8 }, { x: 3, z: 8 }, { x: 4, z: 8 }],
    ),
  });
  try {
    for (const actor of combat.actors) {
      actor.senseIn = 0;
      actor.yaw = actor.side === 'attack' ? 0 : Math.PI;
    }
    combat.update(0.016, { round: 1, phase: 'live', bomb: { status: 'carried' } });
    assert.ok(traces > 0 && traces <= 5, `expected one bot's enemy traces, got ${traces}`);
    const scanned = combat.actors.filter((actor) => actor.id !== combat.controlledId && actor.senseIn > 0);
    assert.equal(scanned.length, 1);
  } finally { combat.dispose(); }
});
