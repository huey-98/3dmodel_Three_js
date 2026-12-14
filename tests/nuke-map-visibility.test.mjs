import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { createNukeWorld } = await import('../src/scenes/nuke/world.js');
const world = createNukeWorld();
world.group.updateMatrixWorld(true);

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
  hitFloorAt(13, 19, -5, -9.2);
  hitFloorAt(16.5, -7, 1, -2.3);
  hitFloorAt(15.5, 9.5, -3, -6.9);
  hitFloorAt(20.9, 12.8, -3, -4.6);
  hitFloorAt(10.2, 12.6, -3, -4.6);
  hitFloorAt(24, 12.8, -3, -4.6);
});

function clear(from, to) {
  const start = new THREE.Vector3(...from);
  const direction = new THREE.Vector3(...to).sub(start);
  const distance = direction.length();
  const ray = new THREE.Raycaster(start, direction.normalize(), 0, distance);
  return !ray.intersectObject(world.group, true).some(({ object }) =>
    object.visible && !object.material.transparent && object.material.depthWrite);
}

test('合批后风管两处出口和 A 井畅通，管壁、地板和顶板不漏光', () => {
  assert.ok(clear([37.5, -3, 18.7], [37.5, -3, 31.1]));
  assert.ok(clear([37.5, -3, 31.1], [8.4, -3, 31.1]));
  assert.ok(clear([14.5, -3, 31.1], [14.5, -3, 34]));
  assert.ok(clear([8.4, -3, 31.1], [8.4, 1.7, 31.1]));
  for (const x of [11, 18, 28, 35]) {
    assert.ok(!clear([x, -3, 31.1], [x, -3, 34]));
    assert.ok(!clear([x, -3, 31.1], [x, -5, 31.1]));
    assert.ok(!clear([x, -3, 31.1], [x, -1.5, 31.1]));
  }
  assert.ok(clear([4, -7.55, 15.45], [7.1, -7.55, 15.45]));
  assert.ok(clear([7.1, -7.55, 15.45], [7.1, -7.55, 20.5]));
  assert.ok(clear([29, -7.55, 18.7], [21, -7.55, 18.7]));
});

test('合批后的卷帘、侧门、玻璃窗和 B 地面门洞与通行层对应', () => {
  for (const x of [12.25, 20.2]) assert.ok(clear([x, -2.95, 0], [x, -2.95, 3.5]));
  assert.ok(!clear([16.5, -2.95, 0], [16.5, -2.95, 3.5]));
  for (const z of [9.5, 12.8]) assert.ok(clear([20, -2.95, z], [24, -2.95, z]));
  assert.ok(!clear([20, -4.1, 9.5], [24, -4.1, 9.5]));
  assert.ok(clear([20, -7.55, 18.5], [24, -7.55, 18.5]));
  assert.ok(!clear([7, -7.55, 15.5], [10, -7.55, 15.5]), '旧单门段应有实墙');
  assert.ok(clear([7, -7.55, 20.5], [10, -7.55, 20.5]), '新单门应贯通消毒前室');
  assert.ok(clear([28, -2.95, 12], [28, -7.55, 17.1]), '玻璃房下坡视线不被吊顶截断');
  for (const x of [9.1, 21.45]) {
    assert.ok(clear([15.5, -4.65, 8.2], [x, -7.55, 16.5]), '坡侧原来的高墙已收短');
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
  const path = [[-11.4, 18], [-11.4, 11], [-0.2, 11], [-0.2, 5], [12, 5]];
  for (let i = 1; i < path.length; i++) {
    assert.ok(visible(path[i - 1], path[i]) && visible(path[i], path[i - 1]), `第 ${i} 道门有遮挡`);
  }
  assert.equal(visible([-9, 5], [12, 5]), false);
  assert.equal(visible([-9, 11], [12, 5]), false);
});
