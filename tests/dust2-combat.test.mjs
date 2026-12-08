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
    },
    teamSpawns: spawns([{ x: 0, z: 0 }, { x: 1, z: 0 }, { x: 2, z: 0 }, { x: 3, z: 0 }, { x: 4, z: 0 }],
      [{ x: 40, z: 0 }, { x: 42, z: 0 }, { x: 44, z: 0 }, { x: 46, z: 0 }, { x: 48, z: 0 }]),
  });
  try {
    combat.update(0.05, { round: 1, phase: 'live', bomb: { status: 'dropped', position: { x: 4, y: 0, z: 0 } } });
    assert.equal(combat.getActor('attack-5').role, 'pickup');
    assert.deepEqual(combat.actors.filter((actor) => actor.side === 'attack' && actor.id !== 'attack-1' && actor.id !== 'attack-5')
      .map((actor) => actor.role), ['drop-cover', 'drop-cover', 'drop-cover']);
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
