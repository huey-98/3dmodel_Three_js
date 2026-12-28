import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { inspectDuration, sampleInspect } from '../src/shared/weapons/inspectMotion.js';
import { karambitEdgeGeo } from '../src/shared/weapons/knifeMotion.js';
import { KNIFE_SCALE } from '../src/shared/weapons/constants.js';

setupWorldTestEnvironment();
const makeElement = document.createElement;
document.createElement = tag => Object.assign(makeElement(tag), {
  style: {}, append() {}, appendChild() {}, remove() {},
});
const { createCarbine } = await import('../src/shared/weapons/createCarbine.js');

function setup(t) {
  const events = new EventTarget();
  const canvas = new EventTarget();
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  const shots = [];
  const camera = new THREE.PerspectiveCamera(90, 811 / 850);
  let active = true;
  const gun = createCarbine({
    scene: new THREE.Scene(), camera, domElement: canvas, hudRoot: document.createElement('div'),
    isFirstPerson: () => active, getSound: () => false,
    onShot(shot) { shots.push(shot.weapon); return { kind: 'miss' }; },
  });
  t.after(() => gun.dispose());
  let model, viewCamera;
  function render() {
    gun.render({
      clearDepth() {},
      render(scene, view) {
        model = scene.children.find(obj => obj.isGroup);
        viewCamera = view;
      },
    });
  }
  function step(seconds) {
    for (let i = 0; i < Math.round(seconds * 100); i++) gun.update(0.01);
    render();
  }
  step(0.01);
  return {
    model, shots, camera, viewCamera, step, render,
    key(code, options) { events.dispatchEvent(Object.assign(new Event('keydown'), { code }, options)); },
    fire(button) {
      canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button }));
      events.dispatchEvent(Object.assign(new Event('mouseup'), { button }));
    },
    blur() { events.dispatchEvent(new Event('blur')); },
    active(value) { active = value; },
  };
}

test('F 只播放一次，各武器回到待机，检视不触发命中', t => {
  const { key, step, model, shots } = setup(t);
  for (const [i, weapon] of ['rifle', 'pistol', 'knife'].entries()) {
    key('Digit' + (i + 1));
    step(0.4);
    const idle = model.position.clone();
    const duration = inspectDuration(weapon);
    assert.deepEqual(sampleInspect(weapon, 0), sampleInspect(weapon, duration));
    key('KeyF');
    step(1);
    assert.ok(model.position.distanceTo(idle) > 0.1);
    key('KeyF');
    step(duration - 0.98);
    key('KeyF', { repeat: true });
    step(0.6);
    assert.ok(model.position.distanceTo(idle) < 0.01);
  }
  assert.deepEqual(shots, []);
});

test('开火、换弹、切枪、挥刀、失焦和离开第一人称会终止检视', t => {
  const { key, step, fire, model, shots, blur, active } = setup(t);
  const idle = model.position.clone();
  key('KeyF');
  step(1);
  fire(0);
  step(0.2);
  assert.ok(model.position.distanceTo(idle) < 0.01);
  key('KeyF');
  step(0.8);
  key('KeyR');
  step(0.4);
  assert.ok(model.position.y < idle.y - 0.08);
  key('KeyF');
  step(1.4);
  assert.ok(model.position.distanceTo(idle) < 0.01);
  key('KeyF');
  step(0.7);
  key('Digit3');
  step(0.5);
  const knifeIdle = model.position.clone();
  for (const stop of [blur, () => { active(false); step(0.1); active(true); }, () => fire(0), () => fire(2)]) {
    key('KeyF');
    step(0.7);
    assert.ok(model.position.distanceTo(knifeIdle) > 0.1);
    stop();
    step(0.7);
    assert.ok(model.position.distanceTo(knifeIdle) < 0.01);
  }
  assert.deepEqual(shots, ['rifle', 'knife', 'knife']);
});

test('切刀后立即按 F 会等抬手，转刀期间宽屏、4:3 和侧栏的刀尖都在画面内', t => {
  const { key, model, step, camera, viewCamera, render } = setup(t);
  key('Digit3');
  key('KeyF');
  step(0.31);
  const knife = model.children.find(obj => obj.visible);
  const parts = knife.children.find(obj => obj.pivot);
  assert.equal(parts.rotation.x, 0);
  const edge = karambitEdgeGeo();
  const p = edge.getAttribute('position');
  let tip = 0;
  for (let i = 1; i < p.count; i++) if (p.getY(i) < p.getY(tip)) tip = i;
  const local = new THREE.Vector3().fromBufferAttribute(p, tip).multiplyScalar(KNIFE_SCALE);
  edge.dispose();
  for (let i = 0; i < 272; i++) {
    step(0.01);
    if (i === 100) assert.equal(parts.rotation.x, Math.PI * 2);
    for (const aspect of [16 / 9, 4 / 3, 811 / 850]) {
      camera.aspect = aspect;
      render();
      const point = parts.localToWorld(local.clone()).project(viewCamera);
      assert.ok(Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) < 1, i + ' @ ' + aspect);
    }
  }
  assert.equal(parts.rotation.x, 0);
});
