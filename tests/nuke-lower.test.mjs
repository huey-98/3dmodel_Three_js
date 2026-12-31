import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { B_Y, LOWER_H, SINGLE_DOOR, DOUBLE_DOOR, CROSS_HALL } from '../src/scenes/nuke/layout.js';
import { createWorldHelpers } from '../src/scenes/nuke/world/helpers.js';
import { ceilingAt, groundAt, blockedAt, roomAt } from '../src/scenes/nuke/physics.js';
import { B_WALK_Z, B_SOUTH } from '../src/scenes/nuke/layout.js';

setupWorldTestEnvironment();
const { buildUnderground } = await import('../src/scenes/nuke/world/underground.js');
const { buildBSite } = await import('../src/scenes/nuke/world/bsite.js');
const base = new THREE.MeshBasicMaterial();
const signs = Object.fromEntries(['signSingle', 'signDouble', 'signB', 'signVent'].map(k => [k, new THREE.MeshBasicMaterial()]));
const kit = new Proxy(signs, { get: (obj, key) => obj[key] ?? base });
const ctx = { kit, group: new THREE.Group(), solids: [], platforms: [], ladders: [], geoCache: new Map() };
Object.assign(ctx, createWorldHelpers(ctx));
buildUnderground(ctx);
buildBSite(ctx);

test('地下分流牌位于岔口侧墙，分别标出单门、双门和风管', () => {
  const plaques = ctx.group.children.filter(m => m.geometry?.type === 'PlaneGeometry');
  for (const name of ['signSingle', 'signDouble', 'signVent']) {
    assert.ok(plaques.some(m => m.material === signs[name] && m.position.y > LOWER_H), name);
  }
  const hall = plaques.find(m => m.material === signs.signSingle && Math.abs(m.position.z - CROSS_HALL.z1) < 0.1);
  assert.ok(hall);
  const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(hall.quaternion);
  assert.ok(normal.z < -0.99, '横廊南墙标牌朝向路口');
});

test('B 厅两侧门牌朝向厅内并避开门洞', () => {
  const plaques = ctx.group.children.filter(m => m.geometry?.type === 'PlaneGeometry' && Math.abs(m.position.y - (B_Y + 1.72)) < 0.001);
  for (const [name, opening, direction] of [['signSingle', SINGLE_DOOR, 1], ['signDouble', DOUBLE_DOOR, -1]]) {
    const sign = plaques.find(m => m.material === signs[name]);
    assert.ok(sign, name);
    assert.ok(sign.position.z < opening[0] - 0.76);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(sign.quaternion);
    assert.ok(normal.x * direction > 0.99);
  }
});

test('地面箭头按路口和进 B 方向摆放', () => {
  const arrows = ctx.group.children.filter(m => m.geometry?.type === 'ShapeGeometry');
  const at = (x, z) => arrows.find(m => Math.abs(m.position.x - x) < 0.001 && Math.abs(m.position.z - z) < 0.001);
  for (const [x, z, dx, dz] of [[14.5, 41.2, 0, -1], [17.7, 41.2, -1, 0], [22.1, 41.2, 1, 0], [24.7, 26.1, -1, 0], [9.6, 27.6, 1, 0]]) {
    const arrow = at(x, z);
    assert.ok(arrow, `缺少箭头 ${x}, ${z}`);
    const direction = new THREE.Vector3(0, 1, 0).applyQuaternion(arrow.quaternion);
    assert.ok(Math.abs(direction.x - dx) < 0.001 && Math.abs(direction.z - dz) < 0.001);
  }
});

test('B 斜坡可见南走道后墙两端的门牌', async () => {
  const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
  const world = createNukeWorld();
  world.group.updateMatrixWorld(true);
  const start = new THREE.Vector3(15.5, -2.3, 7.25);
  for (const x of [10.5, 20.1]) {
    const target = new THREE.Vector3(x, LOWER_H + 1.3, 29.345);
    const direction = target.clone().sub(start);
    const distance = direction.length();
    const ray = new THREE.Raycaster(start, direction.normalize(), 0, distance + 0.03);
    const hit = ray.intersectObject(world.group, true).find(({ object }) =>
      object.visible && !object.material.transparent && object.material.depthWrite);
    assert.ok(hit && Math.abs(hit.distance - distance) < 0.08, `门牌 ${x} 应从坡道可见`);
  }
});

test('铁板大厅高跨与低跨的顶棚和相机边界对应', async () => {
  const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
  const world = createNukeWorld();
  world.group.updateMatrixWorld(true);
  for (const [x, height] of [[11, 4], [17, 7.2], [24, 4]]) {
    const position = new THREE.Vector3(x, 1, -6);
    assert.equal(ceilingAt(roomAt(world, x, -6, 1), position), height);
    const ray = new THREE.Raycaster(position, new THREE.Vector3(0, 1, 0));
    const hit = ray.intersectObject(world.group, true).find(({ object }) =>
      object.visible && !object.material.transparent && object.material.depthWrite);
    assert.ok(hit && Math.abs(hit.point.y - height) < 0.12, `顶棚 x=${x}`);
  }
});

test('南走道加宽后上下踏面及双门净空保留', async () => {
  const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
  const world = createNukeWorld();
  assert.ok(Math.abs(B_SOUTH - B_WALK_Z - 2.8) < 0.001);
  assert.equal(groundAt(world, 15, 26.85, 0.34, LOWER_H), LOWER_H);
  assert.equal(groundAt(world, 21.7, 26.8, 0.34, B_Y), B_Y);
  assert.equal(blockedAt(world, 22.3, 25.3, 0.34, B_Y), false);
  world.group.updateMatrixWorld(true);
  for (const [a, b, z] of [[7.6, 9.1, 27.6], [21.3, 23.1, 25.3]]) {
    for (const [from, to] of [[a, b], [b, a]]) {
      const ray = new THREE.Raycaster(new THREE.Vector3(from, B_Y + 2.2, z),
        new THREE.Vector3(Math.sign(to - from), 0, 0), 0, Math.abs(to - from));
      const hit = ray.intersectObject(world.group, true).find(({ object }) =>
        object.visible && !object.material.transparent && object.material.depthWrite);
      assert.ok(!hit, `门洞净高 ${z}`);
    }
  }
  const bridgeEye = new THREE.Vector3(13, B_Y + 1.65, 28);
  assert.equal(ceilingAt(roomAt(world, 13, 28, B_Y), bridgeEye), LOWER_H - 0.82);
});
