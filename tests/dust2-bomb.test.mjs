import test from 'node:test';
import assert from 'node:assert/strict';
import { registerSharedAlias } from './helpers/dust2WorldTestSetup.mjs';

registerSharedAlias();
const { createDust2Bomb, calculateDust2BlastDamage } = await import('../src/scenes/dust2/bomb.js');

const sites = {
  A: { minX: 8, maxX: 12, minZ: 8, maxZ: 12, y: 0.8 },
  B: { minX: -12, maxX: -8, minZ: 8, maxZ: 12, y: 2 },
};
const roster = {
  attack: ['t1', 't2', 't3', 't4', 't5'],
  defense: ['ct1', 'ct2', 'ct3', 'ct4', 'ct5'],
};
const floors = (position) => position.x < 0 ? 2 : 0.8;
const actor = (id, x, y, z, extra = {}) => ({ id, position: { x, y, z }, grounded: true, alive: true, ...extra });
const actorsAt = (id, position, extra = {}) => actor(id, position.x, position.y, position.z, extra);

test('each round assigns one carrier and drops the same single objective at the eliminated carrier floor', () => {
  const rules = createDust2Bomb({ sites, roster, groundAt: floors, rng: () => 0.4 });
  assert.equal(rules.getState().bomb.status, 'carried');
  assert.equal(rules.getState().bomb.carrierId, 't3');
  rules.step(0.016, { actors: [actor('t3', 4, 0.8, 4)] });
  assert.equal(rules.eliminate('t3', { x: 4, y: 0.8, z: 4 }), true);
  const state = rules.getState();
  assert.equal(state.bomb.status, 'dropped');
  assert.deepEqual(state.bomb.position, { x: 4, y: 0.8, z: 4 });
  assert.equal(state.bomb.carrierId, null);
});

test('a killed airborne carrier drops vertically onto the floor below', () => {
  const rules = createDust2Bomb({ sites, roster, groundAt: floors, rng: () => 0 });
  rules.step(0.016, { actors: [actor('t1', 4, 2.7, 4)] });
  rules.eliminate('t1', { x: 4, y: 2.7, z: 4 });
  assert.deepEqual(rules.getState().bomb.position, { x: 4, y: 0.8, z: 4 });
});

test('only attackers can reclaim a dropped bomb and pickup requires floor, proximity, and line of sight', () => {
  let clearSight = false;
  const rules = createDust2Bomb({ sites, roster, groundAt: floors, hasLineOfSight: () => clearSight, rng: () => 0 });
  rules.step(0.016, { actors: [actor('t1', 3, 0.8, 4)] });
  rules.eliminate('t1', { x: 3, y: 0.8, z: 4 });
  rules.step(0.016, { actors: [actor('ct1', 3.2, 0.8, 4)] });
  assert.equal(rules.getState().bomb.status, 'dropped');
  rules.step(0.016, { actors: [actor('t2', 4, 0.8, 4)] });
  assert.equal(rules.getState().bomb.status, 'dropped');
  clearSight = true;
  rules.step(0.016, { actors: [actor('t2', 4, 0.8, 4)] });
  assert.equal(rules.getState().bomb.status, 'carried');
  assert.equal(rules.getState().bomb.carrierId, 't2');
});

test('carrier plants at a site, defenders can defuse, and a planted objective remains after attacker elimination', () => {
  const rules = createDust2Bomb({ sites, roster, groundAt: floors, rng: () => 0, roundOptions: { plantSeconds: 0.2, defuseSeconds: 0.2 } });
  const plant = actor('t1', 10, 0.8, 10, { holding: true });
  rules.step(0.2, { actors: [plant] });
  assert.equal(rules.getState().bomb.status, 'planted');
  assert.deepEqual(rules.getState().bomb.position, { x: 10, y: 0.8, z: 10 });
  assert.equal(rules.getState().bomb.siteId, 'A');
  rules.eliminate('t1', plant.position);
  assert.equal(rules.getState().phase, 'planted');
  const defuse = actor('ct1', 10, 0.8, 10, { holding: true });
  rules.step(0.2, { actors: [defuse] });
  assert.equal(rules.getState().phase, 'ended');
  assert.equal(rules.getState().winner, 'defense');
  assert.equal(rules.getState().reason, 'defused');
  assert.equal(rules.getState().bomb.status, 'defused');
});

test('plant and defuse use real floor heights across the map despite the shared single-plane clock', () => {
  const rules = createDust2Bomb({ sites, roster, groundAt: floors, rng: () => 0, roundOptions: { plantSeconds: 0.1 } });
  rules.step(0.1, { actors: [actor('t1', -10, 2, 10, { holding: true })] });
  assert.deepEqual(rules.getState().bomb.position, { x: -10, y: 2, z: 10 });
});

test('site height is checked before planar normalization, so a lower floor cannot plant through the site above', () => {
  const rules = createDust2Bomb({
    sites,
    roster,
    groundAt: () => 0.8,
    rng: () => 0,
    roundOptions: { plantSeconds: 0.1 },
  });
  rules.step(0.1, { actors: [actor('t1', -10, 0.8, 10, { holding: true })] });
  assert.equal(rules.getState().phase, 'live');
  assert.equal(rules.getState().interaction, null);
  assert.equal(rules.getState().bomb.status, 'carried');
});

test('planted bomb rejects defuse through a wall and from a vertically separated floor', () => {
  let ctFloor = 0.8;
  let clearSight = false;
  const rules = createDust2Bomb({
    sites,
    roster,
    groundAt: (position) => position.x === 10 && position.z === 10 && position.y > 1 ? ctFloor : 0.8,
    hasLineOfSight: (_from, _to) => clearSight,
    rng: () => 0,
    roundOptions: { plantSeconds: 0.1 },
  });
  rules.step(0.1, { actors: [actor('t1', 10, 0.8, 10, { holding: true })] });
  const defender = actor('ct1', 10, 0.8, 10, { holding: true });
  rules.step(0.1, { actors: [defender] });
  assert.equal(rules.getState().interaction, null);

  // Clear the wall, then move the defender to a higher actual floor at the same x/z.
  clearSight = true;
  ctFloor = 2;
  rules.step(0.1, { actors: [actor('ct1', 10, 2, 10, { holding: true })] });
  assert.equal(rules.getState().interaction, null);
});

test('blast damage falls off in 3D and is blocked by walls', () => {
  const origin = { x: 0, y: 0, z: 0 };
  const nearby = calculateDust2BlastDamage(origin, { x: 1, y: 0, z: 0 });
  const far = calculateDust2BlastDamage(origin, { x: 0, y: 0, z: 15 });
  const above = calculateDust2BlastDamage(origin, { x: 0, y: 14, z: 0 });
  assert.ok(nearby > 400);
  assert.ok(far > 0 && far < nearby);
  assert.ok(above > 0 && above < nearby);
  assert.equal(calculateDust2BlastDamage(origin, { x: 1, y: 0, z: 0 }, { hasLineOfSight: () => false }), 0);
});

test('detonation produces one casualty batch and concludes the round before damage is applied', () => {
  const rules = createDust2Bomb({
    sites,
    roster,
    groundAt: floors,
    rng: () => 0,
    roundOptions: { plantSeconds: 0.1, bombSeconds: 0.1 },
  });
  rules.step(0.1, { actors: [actor('t1', 10, 0.8, 10, { holding: true })] });
  const result = rules.step(0.1, { actors: [actor('ct1', 11, 0.8, 10), actor('t2', 10, 0.8, 10)] });
  assert.equal(result.state.phase, 'ended');
  assert.equal(result.state.winner, 'attack');
  assert.equal(result.state.reason, 'detonated');
  assert.equal(result.explosion.damage.length, 2);
  assert.equal(rules.step(1, { actors: [] }).explosion, null);
});
