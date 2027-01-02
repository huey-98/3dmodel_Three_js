import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { MEZZ_Y, SPAWNS, CEILS } from '../src/scenes/nuke/layout.js';
import { PERSON_R, EYE_HEIGHT } from '../src/scenes/nuke/constants.js';
import { blockedAt, groundAt, walkGround, roomAt, zoneAt, ladderAt, cameraReach, roofCameraReach } from '../src/scenes/nuke/physics.js';

setupWorldTestEnvironment();
const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
const world = createNukeWorld();
world.group.updateMatrixWorld(true);

function visible(from, to) {
  const a = new THREE.Vector3(...from);
  const dir = new THREE.Vector3(...to).sub(a);
  const length = dir.length();
  const ray = new THREE.Raycaster(a, dir.normalize(), 0, length);
  return !ray.intersectObject(world.group, true).some(({ object }) =>
    object.visible && object.material.depthWrite && !object.material.transparent);
}

test('警家能看清两层入口，室内能透过更衣室普通窗观察外场', () => {
  const { x, y, z } = SPAWNS.ct;
  const eye = [x, y + EYE_HEIGHT, z];
  assert.ok(visible([x + 4.15, y + 3.22, z], eye), '初始机位在东墙内侧');
  assert.ok(visible(eye, [24, EYE_HEIGHT, z]), '下层双开门正对梯子');
  // 门净高 2.8 米。检查门洞中部和上半部，避开外廊护栏横杆。
  for (const height of [1.4, 2.2]) {
    assert.ok(visible(eye, [25, SPAWNS.heaven.y + height, 13.9]), '上层门洞不被夹层遮住');
  }
  for (const px of [23.8, 25.1, 26.4, 27.7, 28.4]) {
    const start = new THREE.Vector3(px, 1.85, 28);
    const hits = new THREE.Raycaster(start, new THREE.Vector3(0, 0, 1), 0, 15).intersectObject(world.group, true);
    assert.ok(hits.some(h => h.object.material.transparent && Math.abs(h.point.z - 30) < 0.1), '窗格有玻璃');
    assert.ok(!hits.some(h => h.object.material.depthWrite && !h.object.material.transparent), '窗前没有实墙');
    assert.ok(blockedAt(world, px, 30, PERSON_R, 0));
  }
  for (const px of [21.5, 22.5, 29.6, 30.5]) {
    const hits = new THREE.Raycaster(new THREE.Vector3(px, 1.85, 28), new THREE.Vector3(0, 0, 1), 0, 15)
      .intersectObject(world.group, true);
    assert.ok(hits.some(h => h.object.material.depthWrite && !h.object.material.transparent && Math.abs(h.point.z - 30) < 0.1), '窗口两侧收为实墙');
    assert.ok(blockedAt(world, px, 30, PERSON_R, 0));
  }
  const sillRay = new THREE.Raycaster(new THREE.Vector3(26, 0.5, 28), new THREE.Vector3(0, 0, 1), 0, 15)
    .intersectObject(world.group, true);
  assert.ok(sillRay.some(h => h.object.material.depthWrite && !h.object.material.transparent && Math.abs(h.point.z - 30) < 0.1), '窗户底边抬到窗台高度');
  const topRay = new THREE.Raycaster(new THREE.Vector3(26, 3.1, 28), new THREE.Vector3(0, 0, 1), 0, 15)
    .intersectObject(world.group, true);
  assert.ok(topRay.some(h => h.object.material.transparent && Math.abs(h.point.z - 30) < 0.1), '玻璃顶部仍接近墙顶');
  const mullions = [];
  world.group.traverseVisible((obj) => {
    if (obj.isMesh && !obj.material.transparent && obj.material.depthWrite
      && Math.abs(obj.geometry.parameters?.height - 2.45) < 0.05) mullions.push(obj);
  });
  assert.equal(mullions.length, 0, '玻璃上不再有灰色竖条');
});

test('从东门进附房后向北过 Mini，双向可走且合批后门洞没有遮挡', () => {
  const route = [[24.8, 53], [24.8, 38], [13, 38], [13, 29]];
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1];
    const [tx, tz] = route[i];
    const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
    for (let j = 0; j <= n; j++) {
      const px = x + (tx - x) * j / n;
      const pz = z + (tz - z) * j / n;
      assert.equal(blockedAt(world, px, pz, PERSON_R, 0), false);
      assert.equal(groundAt(world, px, pz, PERSON_R, 0), 0);
    }
    assert.ok(visible([x, EYE_HEIGHT, z], [tx, EYE_HEIGHT, tz]));
    assert.ok(visible([tx, EYE_HEIGHT, tz], [x, EYE_HEIGHT, z]));
  }
  assert.equal(zoneAt(13, 38, 0), 'Mini');
  assert.equal(zoneAt(13, 29, 0), 'A 包点');
  assert.equal(roomAt(world, 13, 38, 0).maxY, 4);
});

test('南卷帘和西墙封闭，附房屋顶可站，原檐下屋顶和西墙已拆除', () => {
  for (const [x, z] of [[13, 40.9], [9.45, 38], [20.3, 32.4], [20.3, 40.2]]) {
    assert.ok(blockedAt(world, x, z, PERSON_R, 0));
  }
  assert.ok(!visible([13, 1.6, 46], [13, 1.6, 38]));
  assert.ok(!visible([13, 7, 38], [13, 2, 38]));
  for (let x = 9.4; x < 18; x += 0.2) {
    assert.equal(groundAt(world, x, 38, PERSON_R, MEZZ_Y), MEZZ_Y);
    assert.equal(blockedAt(world, x, 38, PERSON_R, MEZZ_Y), false);
  }
  // 原大厅过道和檐下的屋顶已拆，附房以西 z=32–42 露天。
  for (const [x, z] of [[5, 38], [-10, 36], [8.8, 40.5]]) {
    assert.equal(groundAt(world, x, z, PERSON_R, MEZZ_Y), 0, `露天 ${x}, ${z}`);
  }
});

test('小山位于附房西侧，外场出生点、车库和 K1 门前可落脚', () => {
  for (const key of ['yard', 'outside', 'mini', 'silo', 'garage', 'secret']) {
    const { x, y, z } = SPAWNS[key];
    assert.equal(groundAt(world, x, z, PERSON_R, y), y, key);
    assert.equal(blockedAt(world, x, z, PERSON_R, y), false, key);
  }
  const { x, z } = SPAWNS.silo;
  assert.ok(x < 8 && blockedAt(world, x, z, PERSON_R, 0));
  assert.ok(visible([24.8, 1.6, 50], [32, 1.6, 50]));
  assert.ok(visible([28.8, 1.6, 59.5], [31, 1.6, 59.5]));
  assert.ok(blockedAt(world, 12, 65.6, PERSON_R, 1.54), '南边界不能跳出');
});

test('外场装卸区保留车库与 K1 视线，长箱不遮挡入口', () => {
  const eye = [SPAWNS.outside.x, EYE_HEIGHT, SPAWNS.outside.z];
  assert.ok(visible(eye, [26, EYE_HEIGHT, 50]), '外场看得见车库');
  assert.ok(visible(eye, [30.2, EYE_HEIGHT, 59.5]), '外场看得见 K1');
  const route = [[2, 52], [24.8, 52], [24.8, 59.5], [29, 59.5]];
  for (let i = 1; i < route.length; i++) {
    const [x, z] = route[i - 1];
    const [tx, tz] = route[i];
    const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
    for (let j = 0; j <= n; j++) {
      const px = x + (tx - x) * j / n;
      const pz = z + (tz - z) * j / n;
      assert.equal(blockedAt(world, px, pz, PERSON_R, 0), false, `路线 ${px}, ${pz}`);
      assert.equal(groundAt(world, px, pz, PERSON_R, 0), 0);
    }
  }
});

test('外场变压器撬架已删除，装卸区畅通', () => {
  assert.equal(blockedAt(world, 18.5, 47, PERSON_R, 0), false);
  assert.equal(groundAt(world, 18.5, 47, PERSON_R, 0), 0);
  for (const z of [45.5, 47, 48.5]) {
    for (let x = 16; x <= 21; x += 0.1) {
      assert.equal(blockedAt(world, x, z, PERSON_R, 0), false);
    }
  }
});

test('匪家分流穿过北移后的东门，南面整边开放', () => {
  const routes = [
    [[-24, 15], [-18, 15], [-18, 22], [-14, 22]],
    [[-28.3, 42]],
  ];
  for (const route of routes) {
    let [x, z] = [SPAWNS.t.x, SPAWNS.t.z];
    for (const [tx, tz] of route) {
      const n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
      for (let i = 0; i <= n; i++) {
        const px = x + (tx - x) * i / n;
        const pz = z + (tz - z) * i / n;
        assert.equal(blockedAt(world, px, pz, PERSON_R, 0), false, `路线 ${px}, ${pz}`);
        assert.equal(groundAt(world, px, pz, PERSON_R, 0), 0);
      }
      [x, z] = [tx, tz];
    }
  }
  // 走廊南北围墙全部拆除，老东门位置封实，新东门贯通。
  for (const [x, z] of [[-30, 32.6], [-35, 39.6], [-30, 39.6], [-22, 39.6], [-18, 39.6], [-30, 26]]) {
    assert.equal(blockedAt(world, x, z, PERSON_R, 0), false, `开口 ${x}, ${z}`);
  }
  assert.ok(blockedAt(world, -16, 31.3, PERSON_R, 0), '老东门位置封死');
  for (const z of [20.5, 22, 23.5]) {
    assert.equal(blockedAt(world, -16, z, PERSON_R, 0), false, `新东门贯通 z=${z}`);
  }
  // 北界墙北移到 z=2，原 z=2–14 的虚空填成院子，北界与西厂界收口。
  for (const [x, z] of [[-30, 20], [-20, 15.5], [-30, 8], [-20, 5]]) {
    assert.equal(groundAt(world, x, z, PERSON_R, 0), 0, `填平 ${x}, ${z}`);
    assert.equal(blockedAt(world, x, z, PERSON_R, 0), false, `可通行 ${x}, ${z}`);
  }
  for (const [x, z] of [[-30, 2.3], [-37.8, 20]]) {
    assert.ok(blockedAt(world, x, z, PERSON_R, 0), `新厂界 ${x}, ${z}`);
  }
  assert.equal(zoneAt(-30, 8, 0), '匪家');
});

test('东门外小房间北门进、向东进大厅，西侧爬梯上屋顶', () => {
  // 从匪家北侧院子经北门进小房间，再经原东门向东进入大厅。
  let [x, z] = [-30, 15];
  for (const [tx, tz] of [[-18, 15], [-18, 22], [-12, 22]]) {
    const steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.1);
    for (let i = 1; i <= steps; i++) {
      const nx = x + (tx - x) * i / steps;
      const nz = z + (tz - z) * i / steps;
      assert.equal(blockedAt(world, nx, nz, PERSON_R, 0), false, `受阻 ${nx.toFixed(2)}, ${nz.toFixed(2)}`);
      assert.equal(groundAt(world, nx, nz, PERSON_R, 0), 0);
    }
    [x, z] = [tx, tz];
  }
  assert.equal(zoneAt(-18, 22, 0), '匪家');
  assert.equal(zoneAt(-12, 22, 0), '大厅');
  // 房间只有北门和东侧原东门，其余墙面封闭且无窗。
  for (const [px, pz] of [[-19.2, 18.9], [-16.6, 18.9], [-20.1, 22.5], [-18, 26.35], [-16, 19.5], [-16, 24.5]]) {
    assert.ok(blockedAt(world, px, pz, PERSON_R, 0), `封闭 ${px}, ${pz}`);
  }
  // 西墙外侧爬梯从院子通到与大厅齐平的屋顶，屋顶可走到大厅屋顶。
  const ladder = world.ladders.find(l => l.top === MEZZ_Y && l.x < -20);
  assert.ok(ladder, '小房间西墙爬梯');
  assert.equal(groundAt(world, ladder.x, ladder.z, PERSON_R, 0), 0);
  assert.equal(blockedAt(world, ladder.x, ladder.z, PERSON_R, 0), false);
  for (let h = 0; h <= ladder.top; h += 0.2) {
    assert.equal(ladderAt(world, ladder.x, ladder.z, h), ladder);
    assert.equal(blockedAt(world, ladder.x, ladder.z, PERSON_R, h), false);
  }
  assert.equal(ladderAt(world, ladder.exitX, ladder.exitZ, ladder.top), ladder);
  assert.equal(groundAt(world, ladder.exitX, ladder.exitZ, PERSON_R, ladder.top), MEZZ_Y);
  assert.equal(blockedAt(world, ladder.exitX, ladder.exitZ, PERSON_R, ladder.top), false);
  assert.equal(zoneAt(ladder.exitX, ladder.exitZ, MEZZ_Y), '屋顶');
  for (const zRow of [20, 25]) {
    let px = ladder.exitX;
    let feet = MEZZ_Y;
    for (let i = 0; i < 80; i++) {
      px += 0.1;
      assert.equal(blockedAt(world, px, zRow, PERSON_R, feet), false, `屋顶受阻 ${px.toFixed(1)}, ${zRow}`);
      feet = groundAt(world, px, zRow, PERSON_R, feet);
      assert.equal(feet, MEZZ_Y, `屋顶高度 ${px.toFixed(1)}, ${zRow}`);
    }
  }
});

test('缩小后的车库、Mini 和 K1 墙体边界闭合', () => {
  for (const [x, z] of [[35.3, 50], [30, 54.9], [36.5, 55.6], [9.45, 38], [14, 40.9], [20.3, 32.4]]) {
    assert.ok(blockedAt(world, x, z, PERSON_R, 0), `墙体 ${x}, ${z}`);
  }
  for (const [x, z] of [[35.95, 50], [26, 49], [20.3, 38], [24.8, 55.6]]) {
    assert.equal(blockedAt(world, x, z, PERSON_R, 0), false, `通路 ${x}, ${z}`);
  }
  for (let x = 9.3; x <= 10; x += 0.1) {
    assert.equal(groundAt(world, x, 38, PERSON_R, MEZZ_Y), MEZZ_Y);
  }
});

test('附房屋顶机组底座与车库门洞保持净空', () => {
  for (const x of [11, 14]) {
    assert.ok(Math.abs(groundAt(world, x, 40.05, PERSON_R, 5.9) - 5.9) < 1e-6);
    assert.ok(blockedAt(world, x, 40.05, PERSON_R, MEZZ_Y));
    assert.equal(blockedAt(world, x, 40.05, PERSON_R, 5.9), false);
  }
  for (let x = 24.8; x <= 32; x += 0.1) {
    assert.equal(blockedAt(world, x, 49.5, PERSON_R, 0), false);
    assert.equal(groundAt(world, x, 49.5, PERSON_R, 0), 0);
  }
});

test('车库第三人称机位停在背墙内侧', () => {
  const origin = new THREE.Vector3(SPAWNS.garage.x, 1.4, SPAWNS.garage.z);
  const dir = new THREE.Vector3(6, 2.6, 0).normalize();
  const room = roomAt(world, SPAWNS.garage.x, SPAWNS.garage.z, 0);
  const distance = cameraReach(world, origin, dir, room, 7) - 0.12;
  const camera = origin.clone().addScaledVector(dir, distance);
  assert.ok(camera.x < 35 && camera.x > 32);
  assert.ok(camera.y < 3.6);
});

test('西南屋顶相机避开主楼南墙，朝外仍保留原距离', () => {
  const origin = new THREE.Vector3(12, MEZZ_Y + 1.4, 34);
  const toward = new THREE.Vector3(0, 2.6, -6).normalize();
  const distance = roofCameraReach(origin, toward, 7);
  const camera = origin.clone().addScaledVector(toward, distance);
  assert.ok(camera.z > 32.6 && camera.z < 33);
  assert.equal(roofCameraReach(origin, toward.clone().negate(), 7), 7);
});

test('B 斜坡初始相机收回地下房间', () => {
  const spawn = SPAWNS.bSouth;
  const origin = new THREE.Vector3(spawn.x, spawn.y + 1.4, spawn.z);
  const offset = new THREE.Vector3(0, 2.6, -6);
  const distance = offset.length();
  const dir = offset.normalize();
  const room = roomAt(world, spawn.x, spawn.z, spawn.y);
  const reach = cameraReach(world, origin, dir, room, distance + 0.12);
  const camera = origin.clone().addScaledVector(dir, Math.min(distance, reach - 0.12));
  assert.ok(camera.y < room.maxY);
  assert.ok(camera.z > room.minZ);
});

test('售货机房两台售货机阻挡穿行且顶面可站', () => {
  for (const z of [7.32, 8.36]) {
    assert.ok(blockedAt(world, -8.7, z, PERSON_R, 0), `售货机阻挡 z=${z}`);
    assert.ok(blockedAt(world, -8.3, z, PERSON_R, 0), `售货机前沿阻挡 z=${z}`);
    assert.equal(groundAt(world, -8.9, z, PERSON_R, 1.9), 1.9, `售货机顶面可站 z=${z}`);
  }
  const pos = { x: -7.3, y: 0, z: 7.32 };
  let feet = 0;
  for (let i = 0; i < 20; i += 1) feet = walkGround(world, pos, -0.1, 0, PERSON_R, feet);
  assert.ok(pos.x >= -8.24 - 1e-6, `推挤后角色停在柜外 x=${pos.x.toFixed(3)}`);
  assert.equal(blockedAt(world, -6.8, 7.32, PERSON_R, 0), false, '售货机前过道仍可通行');
});

test('CEILS 可见屋面与吊顶顶面可站，相邻屋顶走上去不穿透', () => {
  for (const c of CEILS) {
    const top = c.bottom + 0.6;
    const cx = (c.x0 + c.x1) / 2, cz = (c.z0 + c.z1) / 2;
    assert.equal(groundAt(world, cx, cz, PERSON_R, top), top, `顶板 ${cx},${cz} 顶面可站`);
  }
  // 铁板大厅南侧 4.6 米屋面从 x=8–15 平台向东延伸到 CEILS 15–27，全程保持 4.6 米。
  const p = { x: 13.4, y: MEZZ_Y, z: 5 };
  let feet = MEZZ_Y;
  for (let i = 0; i < 120; i += 1) {
    feet = walkGround(world, p, 0.1, 0, PERSON_R, feet);
    assert.ok(Math.abs(feet - MEZZ_Y) < 1e-6, `x=${p.x.toFixed(2)} 未踩穿屋面`);
  }
  assert.ok(p.x > 25, '走到东侧低跨屋面');
  // 椽架屋顶向南跨过 z=10–12 的顶板段仍落在 4.6 米平台，不掉进天井。
  const q = { x: 24, y: MEZZ_Y, z: 8.8 };
  let feetQ = MEZZ_Y;
  for (let i = 0; i < 26; i += 1) feetQ = walkGround(world, q, 0, 0.1, PERSON_R, feetQ);
  assert.ok(q.z > 11.3 && Math.abs(feetQ - MEZZ_Y) < 1e-6, `z=${q.z.toFixed(2)} y=${feetQ.toFixed(2)}`);
});

test('铁板大厅高跨 4–7.2 米侧墙与端墙挡人且不妨碍地面通行', () => {
  assert.ok(blockedAt(world, 12, -5, PERSON_R, 4.6), '西侧高跨墙');
  assert.ok(blockedAt(world, 22, -5, PERSON_R, 4.6), '东侧高跨墙');
  assert.ok(blockedAt(world, 16, -16.3, PERSON_R, 4.6), '北端高跨封墙');
  assert.ok(blockedAt(world, 16, 1.9, PERSON_R, 4.6), '南端高跨封墙');
  assert.equal(blockedAt(world, 12, -5, PERSON_R, 0), false, '西侧地面通道');
  assert.equal(blockedAt(world, 12.2, 1.4, PERSON_R, 0), false, '坡底侧门洞');
});
