import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { buildEastWing } from '../src/scenes/nuke/world/eastWing.js';
import { buildFloors } from '../src/scenes/nuke/world/floors.js';
import { createWorldHelpers } from '../src/scenes/nuke/world/helpers.js';
import { LADDERS, SPAWNS, ROOMS, BRIDGE_Y } from '../src/scenes/nuke/layout.js';
import { blockedAt, groundAt, roomAt, cameraReach, ceilingAt } from '../src/scenes/nuke/physics.js';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { MARKS, A_ROOF, SLAB, HUT_WEST } from '../src/scenes/nuke/layout.js';

setupWorldTestEnvironment();
const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
const fullWorld = createNukeWorld();
fullWorld.group.updateMatrixWorld(true);

const material = new THREE.MeshBasicMaterial();
const ctx = {
  kit: new Proxy({}, { get: () => material }),
  group: new THREE.Group(), solids: [], platforms: [], geoCache: new Map(),
};
Object.assign(ctx, createWorldHelpers(ctx));
buildFloors(ctx);
buildEastWing(ctx);
ctx.commitBoxes();
ctx.group.updateMatrixWorld(true);
const world = {
  solids: ctx.solids, platforms: ctx.platforms,
  rooms: ROOMS.map(r => ({
    minX: r.x0, maxX: r.x1, minY: r.y0, maxY: r.y1, minZ: r.z0, maxZ: r.z1,
    ceiling: r.ceiling, decks: r.decks, connected: r.connected,
  })),
};

test('三楼下入口保留梯口、更衣室与北侧通道', () => {
  const routes = [
    [[30, 15.6], [23.8, 15.6]],
    [[28, 16], [28, 22]],
    [[26.5, 15.6], [26.5, 11.5]],
  ];
  for (const [a, b] of routes) {
    for (let i = 0; i <= 80; i++) {
      const x = a[0] + (b[0] - a[0]) * i / 80;
      const z = a[1] + (b[1] - a[1]) * i / 80;
      assert.equal(blockedAt(world, x, z, 0.34, 0), false, `${x}, ${z}`);
    }
  }
  const ladder = LADDERS.find(l => l.x === 23.8);
  assert.equal(groundAt(world, ladder.exitX, ladder.exitZ, 0.34, ladder.top), ladder.top);
  assert.equal(ladder.top, BRIDGE_Y);
});

test('入口出生俯仰向上，梯井指示板从东门方向可见', () => {
  const spawn = SPAWNS.hell;
  assert.ok(spawn.pitch > 0);
  const ray = new THREE.Raycaster(
    new THREE.Vector3(spawn.x, 1.65, spawn.z),
    new THREE.Vector3(20.14 - spawn.x, 2.48 - 1.65, 17.22 - spawn.z).normalize(),
    0, Math.hypot(20.14 - spawn.x, 2.48 - 1.65, 17.22 - spawn.z) - 0.02,
  );
  assert.equal(ray.intersectObject(ctx.group, true).length, 0);
  const room = roomAt(world, 30, 15.6, 0);
  assert.ok(cameraReach(world, new THREE.Vector3(30, 1.4, 15.6), new THREE.Vector3(1, 0.1, 0).normalize(), room, 4.2) >= 4.2);
});

test('新标高的天桥观察点可同时看见两座罐顶', () => {
  const spawn = SPAWNS.aView;
  const { x, z, offset, height } = MARKS.aCanisters;
  for (const cx of [x - offset, x + offset]) {
    const eye = new THREE.Vector3(spawn.x, spawn.y + 1.65, spawn.z);
    const direction = new THREE.Vector3(cx, height + 0.2, z).sub(eye);
    const distance = direction.length();
    const hits = new THREE.Raycaster(eye, direction.normalize(), 0, distance - 0.01)
      .intersectObject(fullWorld.group, true)
      .filter(({ object }) => object.visible && object.material.depthWrite && !object.material.transparent);
    assert.equal(hits.length, 0, `罐顶视线受阻 ${cx}`);
  }
});

test('天桥下方与桥上分别使用板底和厅顶作为镜头净高', () => {
  for (const [x, z, y, ceiling] of [
    [18.5, 17, 0, BRIDGE_Y - SLAB],
    [18.5, 17, BRIDGE_Y, A_ROOF],
    [13.6, 18, 0, A_ROOF],
  ]) {
    const p = { x, y, z };
    const room = roomAt(fullWorld, x, z, y);
    assert.equal(ceilingAt(room, p), ceiling);
  }
});

test('东楼外挑托梁下保留低屋面站立净空，黄房门前可通行', () => {
  for (const z of [12.6, 14.7, 16.8, 18.94]) {
    assert.equal(groundAt(fullWorld, 26.5, z, 0.34, 4.6), 4.6);
    assert.equal(blockedAt(fullWorld, 26.5, z, 0.34, 4.6), false);
    const roof = { x: 26.5, y: 4.6, z };
    const room = roomAt(fullWorld, roof.x, roof.z, roof.y);
    assert.equal(ceilingAt(room, roof), BRIDGE_Y - 0.55);
    assert.ok(cameraReach(fullWorld, new THREE.Vector3(26.5, 6, z),
      new THREE.Vector3(0, 1, 0), room, 4.2) <= 0.66);
    assert.equal(blockedAt(fullWorld, 26.5, z, 0.34, 5.4), true);
  }
  assert.equal(blockedAt(fullWorld, HUT_WEST + 0.15, 24.5, 0.34, 0.54), false);
});
