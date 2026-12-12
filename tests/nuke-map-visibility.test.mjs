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
