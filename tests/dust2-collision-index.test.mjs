import test from 'node:test';
import assert from 'node:assert/strict';
import { groundAt, blockedAt, createCollisionIndex } from '../src/scenes/dust2/physics.js';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';

test('4 米碰撞索引与线性查询在真实地图上相同', async () => {
  const { world } = await loadDust2WorldForTest();
  assert.ok(world.collisionIndex instanceof Map);
  const linear = { ...world, collisionIndex: null };
  let seed = 123;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 20000; i++) {
    const x = random() * 110 - 55, z = random() * 110 - 15;
    const r = [0, .1, .34, .8, 2, 8][Math.floor(random() * 6)];
    const feet = [-Infinity, -2.5, 0, .8, 3, 5][Math.floor(random() * 6)];
    assert.equal(groundAt(world, x, z, r, feet), groundAt(linear, x, z, r, feet), `ground ${i}`);
    assert.equal(blockedAt(world, x, z, r, feet), blockedAt(linear, x, z, r, feet), `blocked ${i}`);
  }
});

test('边界、负坐标、异常参数和极大半径保留线性语义', () => {
  const world = {
    platforms: [{ minX: -4, maxX: 0, minZ: -4, maxZ: 0, top: 0, bottom: -1 },
      { minX: 0, maxX: 4, minZ: 0, maxZ: 4, top: 2, bottom: 1.8 }],
    solids: [{ minX: 0, maxX: 1, minZ: -1, maxZ: 0, top: 3, bottom: 0 }],
  };
  const indexed = { ...world, collisionIndex: createCollisionIndex(world) };
  for (const x of [-4.34, -4, -0.34, 0, .34, 4, NaN, Infinity, -Infinity]) {
    for (const z of [-4, 0, 4, NaN, Infinity]) {
      for (const r of [0, .34, 4, 1e100, Infinity, NaN, -1]) {
        for (const feet of [-Infinity, 0, 2, Infinity, NaN]) {
          assert.equal(groundAt(indexed, x, z, r, feet), groundAt(world, x, z, r, feet));
          assert.equal(blockedAt(indexed, x, z, r, feet), blockedAt(world, x, z, r, feet));
        }
      }
    }
  }
});
