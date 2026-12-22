import test from 'node:test';
import assert from 'node:assert/strict';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';
import { createDust2Navigation } from '../src/scenes/dust2/navigation.js';

test('跨格障碍分隔的目标不会复用上次可达路径的前驱', () => {
  const navigation = createDust2Navigation({
    platforms: [{ minX: -6, maxX: 6, minZ: -2, maxZ: 2, top: 0, bottom: -1 }],
    solids: [{ minX: -0.1, maxX: 0.1, minZ: -3, maxZ: 3, top: 3, bottom: 0 }],
  });
  const left = { x: -5, y: 0, z: 0 };
  const right = { x: 5, y: 0, z: 0 };
  const goal = { x: 1, y: 0, z: 0 };
  assert.ok(navigation.findPath(right, goal).length);
  assert.deepEqual(navigation.findPath(left, goal), []);
  assert.equal(navigation.canWalk(left, right), false);
  assert.ok(navigation.findPath(goal, right).length);
});

test('Dust2 bot navigation connects every team spawn to both planting sites and route entrances', async () => {
  const { world, createDust2Navigation, DUST2_TEAM_SPAWNS, DUST2_SITES } = await loadDust2WorldForTest();
  const navigation = createDust2Navigation(world);

  for (const [side, spawns] of Object.entries(DUST2_TEAM_SPAWNS)) {
    for (const [index, spawn] of spawns.entries()) {
      for (const [siteName, site] of Object.entries(DUST2_SITES)) {
        const route = navigation.findPath(spawn, site.center);
        assert.ok(route.length > 0, `${side} ${index + 1} cannot reach site ${siteName}`);
        let previous = spawn;
        for (const waypoint of route) {
          assert.ok(navigation.canWalk(previous, waypoint), `${side} ${index + 1} has an obstructed ${siteName} waypoint`);
          previous = waypoint;
        }
        const last = route.at(-1);
        assert.ok(Math.hypot(last.x - site.center.x, last.z - site.center.z) <= 0.4);
        assert.ok(Math.abs(last.y - site.center.y) <= 0.4);
      }
    }
  }

  const attack = DUST2_TEAM_SPAWNS.attack[0];
  const defense = DUST2_TEAM_SPAWNS.defense[0];
  const routePoints = [
    ['A long', attack, { x: 40, y: 0.8, z: 50 }],
    ['A short', attack, { x: 24, y: 5, z: 20 }],
    ['B tunnels', attack, { x: -30, y: 1.6, z: 38 }],
    ['B doors', defense, { x: -7, y: -1, z: 16 }],
  ];
  for (const [label, start, goal] of routePoints) {
    assert.ok(navigation.findPath(start, goal).length > 0, `route to ${label} is disconnected`);
  }

  for (const x of [40, 44.7]) {
    const road = { x, y: 0.8, z: 59 };
    const pit = { x, y: -2.5, z: 78 };
    for (const [start, goal] of [[road, pit], [pit, road]]) {
      const path = navigation.findPath(start, goal);
      assert.ok(path.length > 0);
      let previous = start;
      for (const point of path) {
        assert.ok(Math.abs(point.x - x) < 1, 'path left its lane at x=' + x);
        assert.ok(navigation.canWalk(previous, point));
        previous = point;
      }
      assert.ok(navigation.canWalk(previous, goal));
    }
  }

  const slopeLip = { x: 11.47, y: 1.2666666666666666, z: 78.022 };
  const lowerLane = { x: 11.5, y: 0.8, z: 77 };
  assert.ok(navigation.canWalk(slopeLip, lowerLane), 'bots must be able to leave the eastern slope for Top Mid');
  assert.equal(navigation.canWalk(lowerLane, slopeLip), false, 'the downhill shortcut must not allow stepping up the same lip');
});

test('Dust2 time-sliced navigation preserves routes and yields during construction', async () => {
  const { world, createDust2Navigation, DUST2_TEAM_SPAWNS, DUST2_SITES } = await loadDust2WorldForTest();
  const { createDust2NavigationAsync } = await import('../src/scenes/dust2/navigation.js');
  const sync = createDust2Navigation(world);
  let yields = 0;
  const sliced = await createDust2NavigationAsync(world, { batchSize: 2, yieldToMain: async () => { yields++; } });
  assert.ok(yields > 1, 'the async builder should yield between batches');
  for (const spawn of Object.values(DUST2_TEAM_SPAWNS).flat()) {
    for (const site of Object.values(DUST2_SITES)) {
      assert.deepEqual(sliced.findPath(spawn, site.center), sync.findPath(spawn, site.center));
    }
  }
  await assert.rejects(createDust2NavigationAsync(world, { batchSize: 0 }), RangeError);
});

test('Dust2 墙地按 16 米切块，MeshBasic 远景合成一张', async () => {
  const { world } = await loadDust2WorldForTest();
  const opaque = [];
  const basic = [];
  world.group.traverse((obj) => {
    if (!obj.isMesh) return;
    if (obj.name.startsWith('atlas:std|opaque')) opaque.push(obj.name);
    if (obj.name.startsWith('atlas:basic|opaque')) basic.push(obj.name);
  });
  assert.ok(opaque.length > 32 && opaque.length <= 200, `opaque chunks ${opaque.length}`);
  assert.ok(opaque.some((name) => name.endsWith('|u')));
  assert.ok(opaque.some((name) => name.endsWith('|d')));
  assert.equal(basic.length, 1);
});
