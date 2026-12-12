import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorldHelpers } from '../src/scenes/nuke/world/helpers.js';
import { buildFloors } from '../src/scenes/nuke/world/floors.js';
import { buildWalls } from '../src/scenes/nuke/world/walls.js';
import { buildBSite } from '../src/scenes/nuke/world/bsite.js';
import { SPAWNS } from '../src/scenes/nuke/layout.js';
import { blockedAt, groundAt, indexWorld, zoneAt } from '../src/scenes/nuke/physics.js';

const mat = new THREE.MeshBasicMaterial();
const kit = new Proxy({}, { get: () => mat });
const ctx = { kit, group: new THREE.Group(), solids: [], platforms: [], geoCache: new Map() };
Object.assign(ctx, createWorldHelpers(ctx));
buildFloors(ctx);
buildWalls(ctx);
buildBSite(ctx);
const world = { solids: ctx.solids, platforms: ctx.platforms };
indexWorld(world);

function walk(points) {
  let [x, z, y] = points[0];
  for (const [tx, tz] of points.slice(1)) {
    const ox = x, oz = z, steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.08);
    for (let i = 1; i <= steps; i++) {
      const nx = ox + (tx - ox) * i / steps, nz = oz + (tz - oz) * i / steps;
      assert.equal(blockedAt(world, nx, nz, 0.34, y), false, `受阻于 ${nx.toFixed(2)}, ${nz.toFixed(2)}, ${y.toFixed(2)}`);
      const next = groundAt(world, nx, nz, 0.34, y);
      assert.ok(Number.isFinite(next) && y - next <= 1.5, `缺少落脚面于 ${nx.toFixed(2)}, ${nz.toFixed(2)}`);
      x = nx; z = nz; y = next;
    }
  }
  return y;
}

test('匪厅经售货机房、奖杯房和红廊双向走通铁板西门', () => {
  const path = [[-11.4, 18], [-11.4, 11], [-0.2, 11], [-0.2, 5], [12, 5], [12, 2.8]];
  assert.deepEqual(path.map(([x, z]) => zoneAt(x, z, 0)),
    ['大厅', '售货机', '奖杯房', '铁板红廊', '铁板西门', '铁板西门']);
  for (const route of [path, [...path].reverse()]) {
    assert.equal(walk(route.map(([x, z]) => [x, z, 0])), 0);
  }
  assert.equal(walk([[7, 5, 0], [7, 10]]), 0, '控制室仍能进入');
  const { x, y, z } = SPAWNS.rampWest;
  assert.equal(walk([[12, 5, 0], [x, z]]), y);
  assert.equal(walk([[x, z, y], [12, 5]]), 0);
  assert.ok(blockedAt(world, 13.92, z, 0.34, y), '缓坡临空边应有护栏');
});

test('铁板红廊必须经转角通行，旧直线和绕过西门的路径已封闭', () => {
  for (const [x, z] of [[-3.7, 5], [3, 8.3], [5.3, 11], [9.7, 7.3], [12, 8.3], [14.6, 2.3]]) {
    assert.ok(blockedAt(world, x, z, 0.34, 0), `墙体缺失 (${x}, ${z})`);
  }
});

test('三楼下入口经北向缓坡、汇合处和两段南向坡到 B', () => assert.ok(Math.abs(walk([[25.5, 15.6, 0], [25.5, 3], [25.5, -20], [18.5, -20], [18.5, -4.5], [18.5, 9]]) + 9.2) < 0.2));
test('对面入口经北向缓坡汇入两段南向坡到 B', () => assert.ok(Math.abs(walk([[12, 4, 0], [12, -20], [18.5, -20], [18.5, -4.5], [18.5, 9]]) + 9.2) < 0.2));
test('外场独立 K1 门经东向楼梯和回环到双门', () => assert.ok(Math.abs(walk([[28.8, 59.5, 0], [37.9, 59.5], [39, 60], [39, 34], [36, 18.5], [30, 18.5], [23, 18.5], [21, 18.5]]) + 9.2) < 0.2));
test('回环西侧斜坡到单门', () => assert.ok(Math.abs(walk([[39, 34, -4.6], [10, 34], [4, 34], [4, 15.5], [9, 15.5]]) + 9.2) < 0.2));
test('双门向东再向北上坡到玻璃房', () => assert.ok(Math.abs(walk([[23, 18.5, -9.2], [28, 18.5], [28, 10], [24, 10]]) + 4.6) < 0.2));
test('A 管道底向南、向东相通', () => { assert.ok(Math.abs(walk([[7.5, 31, -4.6], [7.5, 34], [12, 34]]) + 4.6) < 0.2); assert.ok(Math.abs(walk([[7.5, 31, -4.6], [10, 31], [15, 31]]) + 4.6) < 0.2); });

test('东门正对三楼下梯子并可通往北侧铁板', () => assert.equal(walk([[34, 15.6, 0], [25, 15.6], [25, 13], [26, 11]]), 0));
