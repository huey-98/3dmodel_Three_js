import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { KNIFE_IDLE, KNIFE_SLASH, KNIFE_STAB, sampleKnife, karambitEdgeGeo } from '../src/shared/weapons/knifeMotion.js';
import { KNIFE_ATTACKS, KNIFE_SCALE, RIFLE_VIEW, RIFLE_ROLL, PISTOL_VIEW, VIEWMODEL_FOV, frameViewmodel, knifeLift } from '../src/shared/weapons/constants.js';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { aimQuat } = await import('../src/shared/weapons/resources.js');
const { createWeaponViews } = await import('../src/shared/weapons/viewmodels.js');
const aspects = [16/9, 4/3, 811/850];

test('两条动画都从待机开始并在现有时长内精确复位，不累计漂移', () => {
  const out = {};
  for (const [name, keys] of [['slash', KNIFE_SLASH], ['stab', KNIFE_STAB]]) {
    assert.equal(keys.at(-1).t, KNIFE_ATTACKS[name].time);
    for (const t of [0, keys.at(-1).t, keys.at(-1).t + 1]) {
      assert.equal(sampleKnife(t, keys, out), out);
      for (const channel of Object.keys(KNIFE_IDLE))
        assert.ok(Math.abs(out[channel] - KNIFE_IDLE[channel]) < 1e-10);
    }
  }
});

test('横扫不在中间帧停顿或跳速，替换播放帧率不改变同一时刻的姿态', () => {
  const sample = t => sampleKnife(t).x;
  const t = KNIFE_ATTACKS.slash.hit, e = 1e-5;
  const left = (sample(t) - sample(t - e)) / e, right = (sample(t + e) - sample(t)) / e;
  assert.ok(left > 0.5 && Math.abs(left - right) < 0.005);
  assert.ok(sample(0.155) < 0 && sample(0.25) > sample(0));
  for (const hz of [30, 60, 120]) {
    const out = {};
    for (let frame = 0; frame <= hz / 5; frame++) sampleKnife(frame / hz, KNIFE_SLASH, out);
    assert.deepEqual(out, sampleKnife(0.2));
  }
});

function project(pose, local, aspect, knife, roll = pose.roll) {
  const camera = new THREE.PerspectiveCamera(VIEWMODEL_FOV, aspect, 0.02, 6);
  frameViewmodel(camera, aspect, knife);
  const origin = new THREE.Vector3(pose.x, pose.y, pose.z);
  if (knife) origin.y += knifeLift(pose, aspect);
  const target = origin.clone().add(new THREE.Vector3(pose.dx, pose.dy, pose.dz));
  const rotation = new THREE.Quaternion();
  aimQuat(origin, target, roll, rotation);
  return local.clone().applyQuaternion(rotation).add(origin).project(camera);
}

test('宽屏、4:3 和侧栏的两把枪口均在准星右下，机匣向右下延伸', () => {
  const { rifleMuzzle, pistolMuzzle } = createWeaponViews({ scene: new THREE.Scene() });
  for (const aspect of aspects) {
    for (const [pose, muzzle, roll] of [[RIFLE_VIEW, rifleMuzzle, RIFLE_ROLL], [PISTOL_VIEW, pistolMuzzle, 0]]) {
      const base = project(pose, new THREE.Vector3(), aspect, false, roll);
      const front = project(pose, muzzle.position, aspect, false, roll);
      assert.ok(base.x > 0.2 && base.x < 0.85 && base.y < -0.35 && base.y > -1);
      assert.ok(front.x > 0.07 && front.x < 0.24 && front.x < base.x);
      assert.ok(front.y < -0.12 && front.y > base.y);
    }
  }
});

test('刀尖待机不裁边，轻击由左向右、重击由下向上掠过准星', () => {
  const edge = karambitEdgeGeo();
  const points = edge.getAttribute('position');
  let tipIndex = 0;
  for (let i = 1; i < points.count; i++) {
    if (points.getY(i) < points.getY(tipIndex)) tipIndex = i;
  }
  const tip = new THREE.Vector3().fromBufferAttribute(points, tipIndex).multiplyScalar(KNIFE_SCALE);
  edge.dispose();
  for (const aspect of aspects) {
    const idle = project(KNIFE_IDLE, tip, aspect, true);
    assert.ok(idle.x > 0.6 && idle.x < 0.94 && idle.y < -0.26 && idle.y > -0.85);
    for (const [name, keys, axis] of [['slash', KNIFE_SLASH, 'x'], ['stab', KNIFE_STAB, 'y']]) {
      const hit = KNIFE_ATTACKS[name].hit;
      const at = t => project(sampleKnife(t, keys), tip, aspect, true);
      const contact = at(hit);
      assert.ok(Math.abs(contact.x) < 0.06 && Math.abs(contact.y) < 0.15, JSON.stringify(contact));
      assert.ok(at(hit - 0.04)[axis] < 0 && at(hit + 0.04)[axis] > 0);
      assert.equal(sampleKnife(hit, keys).withdraw, 1);
    }
  }
});

test('步枪双手均可见，持刀手腕下的袖口跟随同一个道具组', () => {
  const { rifleView, rifleLeft, rifleRight, knifeHand, knifeArm, knifeView, knifeOff } =
    createWeaponViews({ scene: new THREE.Scene() });
  for (const hand of [rifleLeft, rifleRight]) {
    assert.equal(hand.group.visible, true);
    assert.equal(hand.group.parent, rifleView);
  }
  assert.equal(knifeHand.group.parent, knifeView);
  assert.equal(knifeArm.parent, knifeHand.group);
  assert.notEqual(knifeOff.parent, knifeView);
});
