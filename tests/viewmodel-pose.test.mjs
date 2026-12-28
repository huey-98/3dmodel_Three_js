import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { KNIFE_IDLE, KNIFE_SLASH, KNIFE_STAB, sampleKnife } from '../src/shared/weapons/knifeMotion.js';
import { KNIFE_ATTACKS, RIFLE_VIEW, VIEWMODEL_FOV } from '../src/shared/weapons/constants.js';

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
  const t = KNIFE_SLASH[2].t, e = 1e-5;
  const left = (sample(t) - sample(t - e)) / e, right = (sample(t + e) - sample(t)) / e;
  assert.ok(left < -0.5 && Math.abs(left - right) < 0.005);
  assert.ok(sample(0.245) < 0 && sample(0.065) > sample(0));
  for (const hz of [30, 60, 120]) {
    const out = {};
    for (let frame = 0; frame <= hz / 5; frame++) sampleKnife(frame / hz, KNIFE_SLASH, out);
    assert.deepEqual(out, sampleKnife(0.2));
  }
});

test('16:9 及 4:3 相机投影均保留步枪右下视觉重心、枪身向中线收束', () => {
  const { x, y, z, dx, dy, dz } = RIFLE_VIEW;
  for (const aspect of [16/9, 4/3]) {
    const cam = new THREE.PerspectiveCamera(VIEWMODEL_FOV, aspect, 0.02, 6);
    const base = new THREE.Vector3(x, y, z);
    const front = base.clone().addScaledVector(new THREE.Vector3(dx, dy, dz).normalize(), 0.9);
    base.project(cam); front.project(cam);
    assert.ok(base.x > 0.2 && base.x < 0.85 && base.y < -0.35 && base.y > -1);
    assert.ok(Math.abs(front.x) < 0.2 && front.y < 0 && front.y > base.y);
  }
});

test('步枪双手均可见，持刀手腕下的袖口跟随同一个道具组', async () => {
  const { setupWorldTestEnvironment } = await import('./helpers/worldTestSetup.mjs');
  setupWorldTestEnvironment();
  const { createWeaponViews } = await import('../src/shared/weapons/viewmodels.js');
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
