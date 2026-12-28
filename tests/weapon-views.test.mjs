import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { createWeaponViews } = await import('../src/shared/weapons/viewmodels.js');

test('近景合批只合并固定部件，换弹、扳机和枪口仍随各自父节点运动', () => {
  const views = createWeaponViews({ scene: new THREE.Scene() });
  const { rifleView, pistolView, knifeParts, rifleBolt, rifleMag, pistolSlide, pistolMag } = views;
  assert.equal(knifeParts.parent, views.knifeView);
  for (const group of [rifleView, rifleBolt, rifleMag, pistolView, knifeParts]) {
    const meshes = group.children.filter((obj) => obj.isMesh && obj !== pistolSlide && obj !== pistolMag);
    assert.ok(meshes.length > 0);
    assert.equal(new Set(meshes.map((mesh) => mesh.material)).size, meshes.length);
    assert.ok(meshes.every((mesh) => !mesh.frustumCulled));
  }
  for (const part of [rifleBolt, rifleMag, views.rifleTrigger, views.rifleMuzzle, views.rifleLeft.group]) {
    assert.equal(part.parent, rifleView);
  }
  for (const part of [pistolSlide, pistolMag, views.pistolTrigger, views.pistolMuzzle, views.pistolHand.group]) {
    assert.equal(part.parent, pistolView);
  }
  const muzzle = views.pistolMuzzle.getWorldPosition(new THREE.Vector3());
  pistolSlide.position.z -= 0.045;
  pistolMag.position.y -= 0.12;
  assert.deepEqual(views.pistolMuzzle.getWorldPosition(new THREE.Vector3()), muzzle);
});
