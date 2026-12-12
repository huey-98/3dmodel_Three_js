import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as THREE from 'three';
import { loadDust2WorldForTest } from './helpers/dust2WorldTestSetup.mjs';

test('Dust2 static map remains raycast-visible at a walkable floor and a known wall', async () => {
  const main = await readFile(new URL('../src/scenes/dust2/main.js', import.meta.url), 'utf8');
  assert.doesNotMatch(main, /atlasOcclusion|cullOccludedAtlas/);

  const { world } = await loadDust2WorldForTest();
  world.group.updateMatrixWorld(true);
  const atlasMeshes = [];
  world.group.traverse((object) => {
    if (object.isMesh && object.userData.atlasMesh) atlasMeshes.push(object);
  });
  assert.ok(atlasMeshes.length > 0, 'the real world contains baked static atlas meshes');
  assert.ok(atlasMeshes.every((mesh) => mesh.visible), 'map atlas meshes are visible after world construction');

  const raycaster = new THREE.Raycaster();
  raycaster.set(new THREE.Vector3(24, 4, 74), new THREE.Vector3(0, -1, 0));
  const firstSolid = () => raycaster.intersectObjects(atlasMeshes, false)
    .find(({ object }) => !object.material.transparent && object.material.depthWrite);
  assert.ok(Math.abs(firstSolid().point.y - 0.8) < 0.001, 'yard floor must hide the lower fallback surface');

  raycaster.set(new THREE.Vector3(16, 2.5, 72), new THREE.Vector3(-1, 0, 0));
  const shop = firstSolid();
  assert.ok(shop.point.x >= 14 && shop.point.x < 14.3, 'shop facade blocks the view beyond the yard');

  raycaster.set(new THREE.Vector3(16, 1.5, 12), new THREE.Vector3(0, 0, 1));
  assert.ok(Math.abs(firstSolid().point.z - 24) < 0.001, 'the wall south of CT spawn blocks the distant buildings');
});
