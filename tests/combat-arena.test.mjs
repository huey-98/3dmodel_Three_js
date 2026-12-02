import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';

import { createWorldTrace } from '../src/shared/worldTrace.js';
import { createBazaarCombatArena } from '../src/scenes/bazaar/combatAdapter.js';

// enemy.js 在模块初始化时用 canvas 画角色贴图。这里只补一个最小 canvas 替身，
// 让纯高度函数能在 Node 里被真正调用；测试本身不碰渲染，也不需要 WebGL。
function fakeContext() {
  const gradient = { addColorStop() {} };
  return new Proxy({}, {
    get(target, key) {
      if (key in target) return target[key];
      if (key === 'createRadialGradient' || key === 'createLinearGradient') return () => gradient;
      if (key === 'measureText') return () => ({ width: 0 });
      return () => {};
    },
    set(target, key, value) {
      target[key] = value;
      return true;
    },
  });
}
globalThis.document ??= {
  createElement: () => ({ width: 0, height: 0, getContext: () => fakeContext() }),
};
const { deathSinkTarget } = await import('../src/shared/combat/enemy.js');

// 轻量地图：只有战斗用到的 group / rooms / solids / platforms，不含任何 DOM 与渲染器。
function makeWorld({ rooms = [], solids = [], platforms = [], meshes = [] } = {}) {
  const group = new THREE.Group();
  for (const mesh of meshes) group.add(mesh);
  group.updateMatrixWorld(true);
  return { group, rooms, solids, platforms };
}

function wall(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ color: 0xffffff }),
  );
  mesh.position.set(x, y, z);
  return mesh;
}

const DOWN_Z = new THREE.Vector3(0, 0, -1);
const UP_Z = new THREE.Vector3(0, 0, 1);

test('封闭房间不可进：整步被禁入区拦下，位置不变', () => {
  const world = makeWorld({ rooms: [{ minX: 0, maxX: 2, minZ: 0, maxZ: 2 }] });
  const arena = createBazaarCombatArena(world);
  const position = new THREE.Vector3(1, 0, -1);
  assert.equal(arena.tryMove(position, 0, 1, 0.3), false);
  assert.equal(position.z, -1);
});

test('开放棚子可进：同样的位置与步长能走进去', () => {
  const world = makeWorld({ rooms: [{ minX: 0, maxX: 2, minZ: 0, maxZ: 2, open: true }] });
  const arena = createBazaarCombatArena(world);
  const position = new THREE.Vector3(1, 0, -1);
  assert.equal(arena.tryMove(position, 0, 1, 0.3), true);
  assert.equal(position.z, 0);
});

test('射线取最近的墙面，移除后落到第二面', () => {
  const near = wall(2, 2, 2, 0, 0, 0);
  const far = wall(2, 2, 2, 0, 0, -4);
  const arena = createBazaarCombatArena(makeWorld({ meshes: [near, far] }));

  const hit = arena.traceWorld(new THREE.Vector3(0, 0, 10), DOWN_Z, 30);
  assert.ok(hit);
  assert.ok(Math.abs(hit.distance - 9) < 1e-6);
  assert.ok(Math.abs(hit.point.z - 1) < 1e-6);

  const traceFar = createWorldTrace(far);
  const second = traceFar(new THREE.Vector3(0, 0, 10), DOWN_Z, 30);
  assert.ok(Math.abs(second.distance - 13) < 1e-6);
});

test('near 阈值：太近的命中被跳过', () => {
  const arena = createBazaarCombatArena(makeWorld({ meshes: [wall(0.2, 0.2, 0.2, 0, 0, 0.3)] }));
  const origin = new THREE.Vector3(0, 0, 0);

  const loose = arena.traceWorld(origin, UP_Z, 10, { near: 0.05 });
  assert.ok(loose, 'near 0.05 时应命中');
  assert.ok(loose.distance > 0.05);

  assert.equal(arena.traceWorld(origin, UP_Z, 10, { near: 0.4 }), null, 'near 0.4 时应跳过');
});

test('视线检测的终点余量：贴着目标表面的墙不算遮挡', () => {
  // 墙面在 z=4.99，距终点 5 只剩 0.01 米，落在 0.02 的余量里。
  const arena = createBazaarCombatArena(makeWorld({ meshes: [wall(4, 4, 0.1, 0, 1, 5.04)] }));
  const from = new THREE.Vector3(0, 1, 0);
  const to = new THREE.Vector3(0, 1, 5);
  const dir = to.clone().sub(from).normalize();

  assert.equal(
    arena.traceWorld(from, dir, 5, { near: 0.05, endMargin: 0.02 }),
    null,
    '终点前 0.02 米内的面应被忽略',
  );
  assert.ok(
    arena.traceWorld(from, dir, 5, { near: 0.05 }),
    '不留余量时同一面会挡住视线',
  );
});

test('flipNormal 把法线翻到朝向射线来的一侧', () => {
  const arena = createBazaarCombatArena(makeWorld({ meshes: [wall(2, 2, 2, 0, 0, 0)] }));
  const origin = new THREE.Vector3(0, 0, 10);
  const hit = arena.traceWorld(origin, DOWN_Z, 30, { near: 0.05, requireFace: true, flipNormal: true });
  assert.ok(hit);
  assert.ok(hit.normal.dot(DOWN_Z) < 0, '法线应朝向射线来源');
  assert.ok(Math.abs(hit.normal.z - 1) < 1e-6);
});

test('本图地面语义：没有平台时是 0，头顶平台不算落脚处', () => {
  const arena = createBazaarCombatArena(makeWorld({
    platforms: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, top: 3.7, bottom: 3.5 }],
  }));
  assert.equal(arena.groundAt(0, 0, 0.3, 3.7), 3.7);
  assert.equal(arena.groundAt(0, 0, 0.3, 0), 0);
  assert.equal(arena.groundAt(9, 9, 0.3, 3.7), 0);
  assert.equal(arena.gravity, 24);
});

test('死亡下沉：Bazaar 落回地面，负楼层停在楼面，绝不跳到 0', () => {
  const bazaar = createBazaarCombatArena(makeWorld({
    platforms: [{ minX: -1, maxX: 1, minZ: -1, maxZ: 1, top: 3.7, bottom: 3.5 }],
  }));
  assert.equal(deathSinkTarget(bazaar, 0, 0, 0.3, 3.7), 0);
  assert.equal(deathSinkTarget(bazaar, 5, 5, 0.3, 0), 0);

  // 多层地图：feet = -Infinity 时没有兜底，退回死亡瞬间的楼面。
  const layered = {
    groundAt: (x, z, r, feet) => (feet === -Infinity ? -Infinity : -9.2),
  };
  assert.equal(deathSinkTarget(layered, 0, 0, 0.3, -9.2), -9.2);

  // 单次 groundAt === -Infinity 不等于立刻判死：保持 -Infinity，继续下坠由越界回收。
  const voidArena = { groundAt: () => -Infinity };
  assert.equal(deathSinkTarget(voidArena, 0, 0, 0.3, 5), -Infinity);
});

test('越界判定：本图对正常位置不越界，异常坐标才算', () => {
  const arena = createBazaarCombatArena(makeWorld());
  assert.equal(arena.isOutOfBounds(new THREE.Vector3(0, 0, 0)), false);
  assert.equal(arena.isOutOfBounds(new THREE.Vector3(0, -9.2, 0)), false);
  assert.equal(arena.isOutOfBounds(new THREE.Vector3(0, -60, 0)), true);
  assert.equal(arena.isOutOfBounds(new THREE.Vector3(0, Number.NEGATIVE_INFINITY, 0)), true);
});
