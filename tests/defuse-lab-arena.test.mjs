import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';

// Node 不读取 Vite 的共享模块别名。
const shared = new URL('../src/shared/', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    const mapped = specifier.startsWith('@shared/')
      ? new URL(specifier.slice(8), ${JSON.stringify(shared)}).href
      : specifier;
    return nextResolve(mapped, context);
  }
`)}`, import.meta.url);

const { createLabArena, LAB_GROUND_Y, LAB_SITE, LAB_SPAWNS } = await import('../src/scenes/defuse-lab/arena.js');
const scene = new THREE.Scene();
const { canOccupy } = createLabArena(scene);
scene.updateMatrixWorld(true);

function assertRoute(waypoints) {
  for (let i = 1; i < waypoints.length; i += 1) {
    const [ax, az] = waypoints[i - 1];
    const [bx, bz] = waypoints[i];
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.05);
    for (let j = 0; j <= steps; j += 1) {
      const x = ax + (bx - ax) * j / steps;
      const z = az + (bz - az) * j / steps;
      assert.ok(canOccupy(x, z), `路径受阻：(${x}, ${z})`);
    }
  }
}

test('围墙、隔墙和两个掩体阻挡移动，空地和出生点可站立', () => {
  const bounds = new THREE.Box3().setFromObject(scene);
  assert.deepEqual([bounds.min.x, bounds.max.x, bounds.min.z, bounds.max.z], [-15, 15, -10, 10]);
  for (const [x, z] of [[-14.4, 0], [14.4, 0], [0, -9.4], [0, 9.4], [20, 0], [0, 0], [-5.7, -3.05], [4.3, 2.3]]) {
    assert.equal(canOccupy(x, z), false, `应阻挡 (${x}, ${z})`);
  }
  assert.equal(canOccupy(-0.65, 0, 0.1), true);
  assert.equal(canOccupy(-0.65, 0), false);
  for (const { x, y, z } of Object.values(LAB_SPAWNS)) {
    assert.ok(canOccupy(x, z));
    assert.equal(y, LAB_GROUND_Y);
  }
});

test('两个出生点隔墙遮挡视线，攻方两个通路和守方通路均连到 A 点', () => {
  const { attack, defense } = LAB_SPAWNS;
  const from = new THREE.Vector3(attack.x, attack.y + 1.65, attack.z);
  const delta = new THREE.Vector3(defense.x, defense.y + 1.65, defense.z).sub(from);
  const ray = new THREE.Raycaster(from, delta.clone().normalize(), 0, delta.length());
  const hits = ray.intersectObject(scene);
  assert.ok(hits.length > 0);
  assert.ok(Math.abs(hits[0].point.x + 0.45) < 1e-4);

  const target = [(LAB_SITE.minX + LAB_SITE.maxX) / 2, (LAB_SITE.minZ + LAB_SITE.maxZ) / 2];
  assertRoute([[attack.x, attack.z], [-3, 6.5], [target[0], 6.5], target]);
  assertRoute([[attack.x, attack.z], [-10, -7.9], [target[0], -7.9], target]);
  assertRoute([[defense.x, defense.z], target]);
  assert.ok(Math.abs(attack.yaw - Math.atan2(8, 5.5)) < 1e-6);
  assert.ok(Math.abs(defense.yaw - Math.atan2(target[0] - defense.x, target[1] - defense.z)) < 1e-6);
});

test('A 点四条可见地面边界与判定范围一致', () => {
  const { minX, maxX, minZ, maxZ } = LAB_SITE;
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  function surfaceHeight(x, z) {
    ray.set(new THREE.Vector3(x, 1, z), down);
    return ray.intersectObject(scene)[0].point.y;
  }
  const midX = (minX + maxX) / 2;
  const midZ = (minZ + maxZ) / 2;
  const epsilon = 0.02;
  for (const [x, z] of [[minX + epsilon, midZ], [maxX - epsilon, midZ], [midX, minZ + epsilon], [midX, maxZ - epsilon]]) {
    assert.ok(surfaceHeight(x, z) > LAB_GROUND_Y);
    assert.ok(canOccupy(x, z));
  }
  for (const [x, z] of [[minX - epsilon, midZ], [maxX + epsilon, midZ], [midX, minZ - epsilon], [midX, maxZ + epsilon]]) {
    assert.ok(Math.abs(surfaceHeight(x, z) - LAB_GROUND_Y) < 1e-6);
  }
});
