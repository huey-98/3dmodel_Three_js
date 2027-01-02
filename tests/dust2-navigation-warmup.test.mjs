import test from 'node:test';
import assert from 'node:assert/strict';
import { warmDust2Navigation } from '../src/scenes/dust2/navigation.js';
import { dust2OpeningRoutes, DUST2_SITES, DUST2_TEAM_SPAWNS } from '../src/scenes/dust2/matchLayout.js';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';

test('opening routes prioritize site centers and use actual spawn positions', () => {
  const routes = dust2OpeningRoutes();
  const centers = Object.values(DUST2_SITES).map((site) => site.center);
  assert.equal(routes.length, 55);
  assert.deepEqual(routes.slice(0, 10),
    DUST2_TEAM_SPAWNS.attack.flatMap((spawn) => centers.map((center) => [spawn, center])));
});

test('warmup runs one route per scheduled task and stops without further queries', () => {
  const tasks = new Map();
  const calls = [];
  let id = 0;
  const stop = warmDust2Navigation({ findPath: (...args) => calls.push(args) },
    [[1, 2], [3, 4], [5, 6]], {
      schedule(callback) { tasks.set(++id, callback); return id; },
      cancel(handle) { tasks.delete(handle); },
    });
  assert.equal(calls.length, 0);
  const first = tasks.get(1);
  tasks.delete(1);
  first();
  assert.deepEqual(calls, [[1, 2]]);
  const pending = tasks.get(2);
  stop();
  assert.equal(tasks.size, 0);
  pending();
  assert.equal(calls.length, 1);
});

test('the B route retains the original waypoints at the rounded-height seam', async () => {
  const { world, createDust2Navigation } = await loadDust2WorldForTest();
  const navigation = createDust2Navigation(world);
  const path = navigation.findPath(DUST2_TEAM_SPAWNS.attack[0], DUST2_SITES.B.center);
  assert.equal(path.length, 25);
  assert.deepEqual(path.slice(-3), [
    { x: -27, y: 2, z: 16 },
    { x: -19.5, y: 2, z: 14 },
    { x: -19, y: 2, z: 14 },
  ]);
});
