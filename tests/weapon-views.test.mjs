import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { createWeaponViews } = await import('../src/shared/weapons/viewmodels.js');
const { createFirearm } = await import('../src/shared/weapons/firearmVariants.js');

test('两把步枪的左手绕握各自护木，右手食指单独扣向扳机', () => {
  const m4 = createWeaponViews({ scene: new THREE.Scene() });
  const ak = createFirearm('ak47');
  assert.ok(m4.rifleLeft.group.position.z > ak.rifleLeft.group.position.z);
  for (const { rifleView, rifleLeft, rifleRight, rifleTrigger, poseRifleHands } of [m4, ak]) {
    const [pinky, ring, middle, index] = rifleRight.fingers;
    const fixed = [pinky, ring, middle].flat().map(joint => joint.quaternion.clone());
    const local = (part, x, y, z) => rifleView.worldToLocal(part.localToWorld(new THREE.Vector3(x, y, z)));
    const thumb = local(rifleLeft.thumb[1], 0, 0, 0.022);
    const supportingFinger = local(rifleLeft.fingers[2][2], 0, 0, 0.016);
    assert.ok(thumb.x > 0.028 && supportingFinger.x < -0.025);
    assert.ok(thumb.y > rifleLeft.group.position.y && supportingFinger.y > rifleLeft.group.position.y);

    const idle = local(index[2], 0, 0, 0.014);
    poseRifleHands(1, 0);
    rifleTrigger.rotation.x = 0.7;
    const pulled = local(index[2], 0, 0, 0.014);
    const trigger = local(rifleTrigger, 0, -0.01, 0);
    assert.ok(pulled.z < idle.z - 0.005 && pulled.distanceTo(trigger) < idle.distanceTo(trigger));
    assert.ok(pulled.distanceTo(trigger) < 0.015);
    [pinky, ring, middle].flat().forEach((joint, i) => assert.ok(joint.quaternion.equals(fixed[i])));
    poseRifleHands(0, 0);
    assert.deepEqual(local(index[2], 0, 0, 0.014), idle);
  }
});

test('近景合批只合并固定部件，换弹、扳机和枪口仍随各自父节点运动', () => {
  const views = createWeaponViews({ scene: new THREE.Scene() });
  const { rifleView, pistolView, knifeParts, rifleBolt, rifleMag, pistolSlide, pistolMag } = views;
  assert.equal(knifeParts.parent, views.knifeView);
  for (const group of [rifleView, rifleBolt, rifleMag, pistolView, pistolSlide, pistolMag, knifeParts]) {
    const meshes = group.children.filter((obj) => obj.isMesh);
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
  const mark = pistolSlide.children.find(obj => obj.material?.alphaTest > 0);
  assert.equal(mark.material.map.colorSpace, THREE.SRGBColorSpace);
  const slideBounds = new THREE.Box3().setFromObject(pistolSlide);
  assert.ok(slideBounds.min.z <= -0.05 && slideBounds.max.z >= 0.149);
  assert.ok(slideBounds.max.y > 0.07, '照门与套筒一起后移');
  const markBefore = mark.getWorldPosition(new THREE.Vector3());
  const magBefore = pistolMag.getWorldPosition(new THREE.Vector3());
  pistolSlide.position.z -= 0.045;
  pistolMag.translateY(-0.12);
  // 和渲染帧一样，向合批后的静态子网格传播父节点变换。
  pistolView.updateMatrixWorld(true);
  const markAfter = mark.getWorldPosition(new THREE.Vector3());
  assert.ok(Math.abs(markAfter.z - markBefore.z + 0.045) < 1e-6);
  assert.ok(Math.abs(pistolMag.getWorldPosition(new THREE.Vector3()).distanceTo(magBefore) - 0.12) < 1e-6);
  assert.deepEqual(views.pistolMuzzle.getWorldPosition(new THREE.Vector3()), muzzle);
});
