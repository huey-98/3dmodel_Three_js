import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { PERSON_R } from '../src/scenes/nuke/constants.js';

import { B_Y, LOWER_H, SLAB, GLASS_STAIR, HUT_FLOOR, HUT_WEST, HUT_EAST, HUT_Y, A_WEST, LOBBY_DOOR, VENT_X0, VENT_X1, VENT_LADDER, WEST_SHIFT, SPAWNS, MARKS, serviceRoof } from '../src/scenes/nuke/layout.js';
import { roomAt, ceilingAt, maxRayInside, cameraReach, blockedAt, groundAt, zoneAt, ladderAt } from '../src/scenes/nuke/physics.js';

const midEye = LOWER_H + 1.65;
const bEye = B_Y + 1.65;
setupWorldTestEnvironment();
const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
const world = createNukeWorld();
world.group.updateMatrixWorld(true);

test('完整厂区的每个出生点都可落脚且没有卡入设备', () => {
  for (const [key, { x, y, z }] of Object.entries(SPAWNS)) {
    const floor = groundAt(world, x, z, PERSON_R, y);
    // 坡上角色脚底按半径采到上坡一侧，允许略高于中心高度。
    assert.ok(Math.abs(floor - y) <= (key === 'bSouth' ? 0.1 : 1e-5), key);
    assert.equal(blockedAt(world, x, z, PERSON_R, floor), false, key);
  }
});

test('奖杯房的展柜有实体，玻璃前方可见杯身且通往红廊的转角无阻', () => {
  assert.ok(blockedAt(world, 4.05, 9, PERSON_R, 0));
  assert.ok(clear([4.05, 1.34, 11], [4.05, 1.34, 9.22]), '玻璃与展台之间没有实心柜板');
  assert.ok(!clear([4.05, 1.34, 11], [4.05, 1.34, 8.98]), '视线命中中间的奖杯');
  for (let x = -5; x <= 0; x += 0.1) assert.ok(!blockedAt(world, x, 11, PERSON_R, 0));
  for (let z = 11; z >= 5; z -= 0.1) assert.ok(!blockedAt(world, -0.2, z, PERSON_R, 0));
});

test('A 点与 B 圈楼面在完整合批地图中均能命中真实三角形', async () => {
  const main = await readFile(new URL('../src/scenes/nuke/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /atlasOcclusion|cullOccludedAtlas/);
  const raycaster = new THREE.Raycaster();
  const hitFloorAt = (x, z, originY, expectedY) => {
    raycaster.set(new THREE.Vector3(x, originY, z), new THREE.Vector3(0, -1, 0));
    // 透明包点字贴也能被射线命中，只有写入深度的不透明楼板能挡住下层。
    const hit = raycaster.intersectObject(world.group, true).find(({ object }) =>
      object.visible && object.userData.atlasMesh && !object.material.transparent && object.material.depthWrite);
    assert.ok(hit && Math.abs(hit.point.y - expectedY) < 0.001,
      `应在 (${x}, ${expectedY}, ${z}) 先命中地图楼板三角形`);
  };

  hitFloorAt(14.5, 23, 2, 0);
  hitFloorAt(13, 19, 2, 0);
  hitFloorAt(13, 19, bEye, B_Y);
  hitFloorAt(13, 24, bEye, B_Y);
  hitFloorAt(13, 28, bEye, B_Y);
  hitFloorAt(13, 28, midEye, LOWER_H);
  hitFloorAt(16.5, -7, 1, LOWER_H / 2);
  hitFloorAt(15.5, 9.5, midEye, (LOWER_H + B_Y) / 2);
  hitFloorAt(20.9, 12.8, midEye, LOWER_H);
  hitFloorAt(10.2, 12.6, midEye, LOWER_H);
  hitFloorAt(24, 12.8, midEye, LOWER_H);
});

function clear(from, to) {
  const start = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(start);
  const distance = direction.length();
  const ray = new THREE.Raycaster(start, direction.normalize(), 0, distance);
  return !ray.intersectObject(world.group, true).some(({ object }) =>
    object.visible && !object.material.transparent && object.material.depthWrite);
}

test('完整地图中匪厅经吱吱和黄房可分别双向进出 A，黄房不能直穿', () => {
  function walk(route) {
    let y = 0;
    for (let i = 1; i < route.length; i++) {
      const [x, z] = route[i - 1], [tx, tz, expected] = route[i];
      const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.08);
      for (let j = 1; j <= n; j++) {
        const px = x + (tx - x) * j / n, pz = z + (tz - z) * j / n;
        assert.ok(!blockedAt(world, px, pz, 0.34, y), `受阻于 ${px}, ${pz}, ${y}`);
        const next = groundAt(world, px, pz, 0.34, y);
        assert.ok(Math.abs(next - y) < 0.21);
        y = next;
      }
      assert.equal(y, expected ?? 0);
    }
  }
  const doorX = (LOBBY_DOOR[0] + LOBBY_DOOR[1]) / 2;
  const hutX = SPAWNS.hut.x;
  const ventTopX = SPAWNS.ventTop.x;
  for (const route of [
    [[-2, 24.5], [doorX, 24.5], [doorX, 28.95], [ventTopX, 28.95], [ventTopX, 31.1]],
    [[-2, 24.5], [hutX, 24.5, HUT_FLOOR], [hutX, 19.6, HUT_FLOOR], [hutX, 17], [13, 17]],
  ]) {
    walk(route);
    walk([...route].reverse());
  }
  for (const [x, z, y] of [
    [A_WEST + 0.3, 16.8, 0], [HUT_EAST - 0.13, 24.5, HUT_FLOOR],
    [hutX, 26, HUT_FLOOR], [3, 26.3, 0],
  ]) {
    assert.ok(blockedAt(world, x, z, 0.34, y));
  }
  // A 厅西墙向西移，旧墙面位置成为 A 包点，匪厅东侧被压缩。
  assert.equal(blockedAt(world, 6, 16.8, 0.34, 0), false);
  assert.equal(zoneAt(6, 16.8, 0), 'A 包点');
  assert.equal(zoneAt(A_WEST - 0.2, 20, 0), '匪厅');
  assert.ok(blockedAt(world, 7.37 - WEST_SHIFT, 26.96, 0.34, 0), '黄房旁箱子随墙西移');
  for (const key of ['lobby', 'squeaky', 'hut', 'aView', 'a']) {
    const { x, y, z, label } = SPAWNS[key];
    assert.equal(groundAt(world, x, z, 0.34, y), y);
    assert.ok(!blockedAt(world, x, z, 0.34, y));
    assert.equal(zoneAt(x, z, y), label);
  }
  const escapeLadderX = 3.9 - WEST_SHIFT;
  const ladder = ladderAt(world, escapeLadderX, 21.7, 0);
  assert.equal(groundAt(world, ladder.exitX, ladder.exitZ, 0.34, HUT_Y), HUT_Y);
  assert.ok(clear([escapeLadderX, 1, 21.7], [escapeLadderX, 5, 21.7]));
  const c = MARKS.aCanisters;
  for (const x of [c.x - c.offset, c.x + c.offset]) {
    assert.ok(blockedAt(world, x, c.z, 0.34, 0));
    assert.ok(groundAt(world, x, c.z, 0.34, 9.4) > c.height);
  }
});

test('天桥俯视可见 Mini、管道井和两道入口，匪厅能透过左侧蓝门看见梯子', () => {
  const { x, y, z } = SPAWNS.aView;
  const hutX = SPAWNS.hut.x;
  const ventMid = (VENT_X0 + VENT_X1) / 2;
  for (const target of [
    [13, 1.6, 32], [ventMid, 0.1, 30.3],
    [A_WEST + 0.65, 2.2, 29.45], [hutX, 1.65, 20.35],
  ]) {
    assert.ok(clear([x, y + 1.65, z], target), target.join(','));
  }
  const sq = SPAWNS.squeaky;
  assert.ok(clear([sq.x, 1.65, sq.z], [4.12 - WEST_SHIFT, 1.65, 21.7]));
  assert.ok(clear([sq.x, 1.65, sq.z], [12, 1.65, 28.95]));
  assert.ok(clear([-2, 1.65, 24.5], [hutX, 2.19, 24.5]));
  assert.ok(clear([hutX, 2.19, 24.5], [hutX, 1.65, 16]));
  assert.ok(!clear([hutX, 2.19, 24.5], [10.5, 2.19, 24.5]));
  for (const [px, pz, dx, dz] of [
    [A_WEST + 0.7, 28.95, -1, 0], [HUT_WEST + 0.4, 24.5, -1, 0], [hutX, 20.25, 0, 1],
  ]) {
    const room = roomAt(world, px, pz, 0.54);
    assert.ok(cameraReach(world, new THREE.Vector3(px, 1.95, pz), new THREE.Vector3(dx, 0, dz), room, 4.2) >= 4.2);
  }
});

test('南桥下跳跃和相机受板底限制，中央上方与玻璃房斜顶分别计算净高', () => {
  const hall = roomAt(world, 13, 28, B_Y);
  const up = new THREE.Vector3(0, 1, 0);
  const eye = new THREE.Vector3(13, bEye, 28);
  assert.equal(ceilingAt(hall, eye), LOWER_H - 0.82);
  assert.equal(maxRayInside(eye, up, hall), LOWER_H - 0.82 - bEye);
  assert.equal(ceilingAt(hall, new THREE.Vector3(13, LOWER_H, 28)), -SLAB - 0.5);
  eye.z = 23;
  assert.equal(maxRayInside(eye, up, hall), -SLAB - 0.5 - bEye);
  const y = (LOWER_H + B_Y) / 2;
  const z = (GLASS_STAIR.z0 + GLASS_STAIR.z1) / 2;
  const slope = roomAt(world, 28, z, y);
  const roof = (serviceRoof(LOWER_H) + serviceRoof(B_Y)) / 2 - 0.28;
  assert.ok(Math.abs(ceilingAt(slope, { z }) - roof) < 1e-6);
});

test('第三人称穿过东门、更衣室和铁板门时保持视距，门框和窗户仍限制相机', () => {
  function reach(x, z, dx, dz, height = 1.4) {
    return cameraReach(world, new THREE.Vector3(x, height, z), new THREE.Vector3(dx, 0, dz),
      roomAt(world, x, z, 0), 4.2);
  }
  for (const x of [32.59, 32.3, 31.99, 24.99]) assert.ok(reach(x, 15.6, 1, 0) >= 4.2);
  assert.ok(reach(28, 18.91, 0, -1) >= 4.2);
  assert.ok(reach(26.5, 11.99, 0, 1) >= 4.2);
  assert.equal(reach(31, 18, 1, 0), 1);
  assert.equal(reach(31, 15.6, 1, 0, 3), 1);
  assert.equal(reach(28, 29, 0, 1), 1);
});

test('横廊第三人称镜头和角色之间没有吊灯遮挡', () => {
  const { x, y, z } = SPAWNS.crossHall;
  const origin = new THREE.Vector3(x, y + 1.4, z);
  const dir = new THREE.Vector3(6, 2.6, 0).normalize();
  const distance = maxRayInside(origin, dir, roomAt(world, x, z, y)) - 0.12;
  const camera = origin.clone().addScaledVector(dir, distance);
  assert.ok(distance > 1.6);
  assert.ok(camera.y < serviceRoof(y) - 0.28);
  assert.ok(clear(camera.toArray(), origin.toArray()));
});

test('合批后风管两处出口和 A 井畅通，管壁、地板和顶板不漏光', () => {
  assert.ok(clear([24.7, midEye, 33.3], [22, midEye, 33.3]));
  assert.ok(clear([22, midEye, 33.3], [22, midEye, 31.1]));
  assert.ok(clear([22, midEye, 31.1], [VENT_LADDER.x, midEye, 31.1]));
  assert.ok(clear([14.5, midEye, 31.1], [14.5, midEye, 41.1]));
  for (const x of [13.2, 15.9, 16.5]) {
    assert.ok(clear([x, midEye, 41], [x, midEye, 39.3]));
    assert.ok(!clear([x, midEye, 41], [x, midEye, 39.1]), '管口外墙应与横廊北墙齐平');
  }
  for (const z of [33, 36, 38.9]) {
    assert.ok(!clear([14.5, midEye, z], [16, midEye, z]));
    assert.ok(!clear([14.5, midEye, z], [14.5, LOWER_H + 2.45, z]));
    assert.ok(!clear([14.5, midEye, z], [14.5, LOWER_H - 0.25, z]));
  }
  for (const z of [39.8, 41.1, 42.6]) assert.ok(clear([14, midEye, z], [40, midEye, z]));
  assert.ok(clear([14.5, midEye, 31.1], [14.5, midEye, 34]));
  assert.ok(clear([VENT_LADDER.x, midEye, 31.1], [VENT_LADDER.x, 1.7, 31.1]));
  for (const x of [11, 18, 20, 21]) {
    assert.ok(!clear([x, midEye, 31.1], [x, midEye, 34]));
    assert.ok(!clear([x, midEye, 31.1], [x, LOWER_H - 0.4, 31.1]));
    assert.ok(!clear([x, midEye, 31.1], [x, LOWER_H + 3, 31.1]));
  }
});

test('双门两侧楼梯无遮挡，单门前室能看到东门且北墙封闭', () => {
  assert.ok(clear([5, bEye, 41.1], [5, bEye, 26.5]));
  assert.ok(clear([SPAWNS.single.x, bEye, SPAWNS.single.z], [8.05, bEye, 27.6]));
  assert.ok(!clear([5, bEye, 27.6], [5, bEye, 23]));
  assert.ok(clear([31.25, bEye, 25.3], [20, bEye, 25.3]));
  assert.ok(clear([31.25, bEye, 25.3], [28, bEye, 23.5]));
  assert.ok(clear([31.25, bEye, 25.3], [24.7, bEye, 27.1]), '左侧近门的楼梯口可见');
  assert.ok(clear([24.7, midEye, 32.2], [24.7, bEye, 26.9]), '南侧楼梯上下贯通');
  assert.ok(!clear([31.25, bEye, 25.3], [36, bEye, 25.3]), '旧东侧梯段已经封闭');
  assert.ok(clear([29, bEye, 25.3], [21, bEye, 25.3]));
});

test('合批后的卷帘、侧门、玻璃窗和 B 地面门洞与通行层对应', () => {
  for (const x of [12.25, 20.2]) assert.ok(clear([x, midEye, 0], [x, midEye, 3.5]));
  assert.ok(!clear([16.5, midEye, 0], [16.5, midEye, 3.5]));
  for (const z of [9.5, 12.8]) assert.ok(clear([20, midEye, z], [24, midEye, z]));
  assert.ok(!clear([20, LOWER_H + 0.5, 9.5], [24, LOWER_H + 0.5, 9.5]));
  assert.ok(!clear([20, bEye, 18.5], [24, bEye, 18.5]), '旧双门洞封闭');
  assert.ok(!clear([7, bEye, 15.5], [10, bEye, 15.5]), '旧单门段应有实墙');
  assert.ok(!clear([7, bEye, 20.5], [10, bEye, 20.5]), '扩建前的门洞有实墙');
  assert.ok(clear([15, bEye, 19], [15, bEye, 29]), '原南墙已拆除');
  assert.ok(clear([7, bEye, 27.6], [10, bEye, 27.6]), '新单门应贯通消毒前室');
  assert.ok(clear([28, midEye, GLASS_STAIR.z0], [28, bEye, GLASS_STAIR.z1]), '玻璃房下楼视线不被吊顶截断');
  for (const x of [9.1, 21.45]) {
    assert.ok(clear([15.5, LOWER_H + (B_Y - LOWER_H) * 3.2 / 9 + 1.65, 8.2], [x, bEye, 16.5]), '坡侧原来的高墙已收短');
  }
});

test('铁板实际合批墙面让开四道门，售货机房看不穿红廊隔墙', () => {
  const opaque = [];
  world.group.traverseVisible((obj) => {
    if (obj.isMesh && !obj.material.transparent && obj.material.depthWrite) opaque.push(obj);
  });
  function visible([x, z], [tx, tz]) {
    const dir = new THREE.Vector3(tx - x, 0, tz - z);
    const distance = dir.length();
    const ray = new THREE.Raycaster(new THREE.Vector3(x, 1.65, z), dir.normalize(), 0, distance);
    return ray.intersectObjects(opaque, false).length === 0;
  }
  const path = [[-6.8, 18], [-6.8, 11], [-0.2, 11], [-0.2, 5], [12, 5]];
  for (let i = 1; i < path.length; i++) {
    assert.ok(visible(path[i - 1], path[i]) && visible(path[i], path[i - 1]), `第 ${i} 道门有遮挡`);
  }
  assert.equal(visible([-8.2, 8], [12, 5]), false);
  assert.equal(visible([-8.2, 11], [12, 5]), false);
});
