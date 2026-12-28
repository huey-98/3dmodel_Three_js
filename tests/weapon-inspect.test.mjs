import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';
import { inspectDuration, sampleInspect } from '../src/shared/weapons/inspectMotion.js';
import { KNIFE_DRAW, KNIFE_IDLE, karambitEdgeGeo } from '../src/shared/weapons/knifeMotion.js';
import { KNIFE_ATTACKS, KNIFE_SCALE, WEAPONS } from '../src/shared/weapons/constants.js';
import { butterflyTracks } from '../src/shared/weapons/butterflyTracks.js';

setupWorldTestEnvironment();
const makeElement = document.createElement;
document.createElement = tag => Object.assign(makeElement(tag), {
  style: {}, children: [], append(...nodes) { this.children.push(...nodes); },
  appendChild(node) { this.children.push(node); }, remove() {},
});
const { createCarbine } = await import('../src/shared/weapons/createCarbine.js');

function setup(t) {
  const events = new EventTarget();
  const canvas = new EventTarget();
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  const shots = [];
  const hits = [];
  const hudRoot = document.createElement('div');
  const camera = new THREE.PerspectiveCamera(90, 811 / 850);
  let active = true;
  const gun = createCarbine({
    scene: new THREE.Scene(), camera, domElement: canvas, hudRoot,
    isFirstPerson: () => active, getSound: () => false,
    onShot(shot) { shots.push(shot.weapon); hits.push(shot); return { kind: 'miss' }; },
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
  function step(seconds, motion) {
    for (let i = 0; i < Math.round(seconds * 100); i++) gun.update(0.01, motion);
    render();
  }
  step(0.01);
  return {
    model, shots, hits, camera, viewCamera, step, render, gun,
    ammo() {
      const hud = hudRoot.children.find(node => node.id === 'ammo');
      const readout = hud.children.find(node => node.children?.some(child => child.textContent === '/'));
      return [readout.children[0], readout.children[2]].map(node => Number(node.textContent));
    },
    down(button) { canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button })); },
    up() { events.dispatchEvent(Object.assign(new Event('mouseup'), { button: 0 })); },
    key(code, options) { events.dispatchEvent(Object.assign(new Event('keydown'), { code }, options)); },
    fire(button) {
      canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button }));
      events.dispatchEvent(Object.assign(new Event('mouseup'), { button }));
    },
    blur() { events.dispatchEvent(new Event('blur')); },
    active(value) { active = value; },
  };
}

test('面板选枪后按槽位切回，弹匣和备弹按型号独立保存，可补给全部型号', t => {
  const { key, ammo, gun, step, model, fire, hits, down, up } = setup(t);
  const choose = digit => {
    key('KeyB');
    key('Digit' + digit);
    step(0.4);
  };
  choose(2);
  assert.equal(model.children[0].name, 'ak47');
  down(0);
  step(0.15);
  key('KeyB');
  step(0.4);
  up();
  assert.deepEqual(ammo(), [28, 90]);
  key('Digit4');
  step(0.4);
  down(0);
  step(0.5);
  up();
  assert.deepEqual(ammo(), [19, 120]);
  choose(5);
  fire(0);
  key('KeyR');
  step(1.9);
  assert.deepEqual(ammo(), [7, 34]);
  assert.deepEqual(hits.map(hit => [hit.weapon, hit.weaponId]), [
    ['rifle', 'ak47'], ['rifle', 'ak47'], ['pistol', 'glock'], ['pistol', 'deagle'],
  ]);
  key('Digit1');
  assert.deepEqual(ammo(), [28, 90]);
  key('Digit2');
  assert.deepEqual(ammo(), [7, 34]);
  choose(4);
  assert.deepEqual(ammo(), [19, 120]);
  choose(3);
  assert.deepEqual(ammo(), [12, 36]);
  gun.refillAmmo();
  choose(4);
  assert.deepEqual(ammo(), [20, 120]);
  key('Digit1');
  assert.deepEqual(ammo(), [30, 90]);
});

test('蝴蝶刀轻重击各命中一次，检视和取消挥刀不产生额外命中', t => {
  const { key, fire, step, hits, model } = setup(t);
  key('KeyB');
  key('Digit7');
  step(butterflyTracks.draw.at(-1).t + 0.01);
  const idle = model.position.clone();
  for (const [type, button] of [['slash', 0], ['stab', 2]]) {
    const track = butterflyTracks[type];
    const attack = KNIFE_ATTACKS[type];
    assert.equal(track.at(-1).t, attack.time);
    assert.deepEqual(track[0], { ...track.at(-1), t: 0 });
    key('KeyF');
    step(0.7);
    const before = hits.length;
    fire(button);
    step(attack.hit - 0.01);
    assert.equal(hits.length, before);
    step(0.02);
    assert.equal(hits.length, before + 1);
    assert.equal(hits.at(-1).weaponId, 'butterfly');
    assert.equal(hits.at(-1).weapon, 'knife');
    assert.equal(hits.at(-1).reach, 2.1);
    step(0.6);
    assert.ok(model.position.distanceTo(idle) < 0.01);
  }
  fire(2);
  step(0.1);
  key('Digit1');
  step(0.6);
  key('Digit3');
  step(0.5);
  assert.equal(model.children[0].name, 'butterfly');
  assert.equal(hits.length, 2);
});

test('蝴蝶刀轻击往返横扫，重击换向伸腕，命中时双柄合拢且刀尖靠近准星', t => {
  const { key, fire, step, model, camera, viewCamera, hits } = setup(t);
  key('KeyB');
  key('Digit7');
  step(butterflyTracks.draw.at(-1).t + 0.01);
  const blade = model.getObjectByName('butterfly-steel');
  const turn = model.getObjectByName('butterfly-palm-turn');
  const thumb = model.getObjectByName('butterfly-thumb');
  const rest = thumb.quaternion.clone();
  const tip = () => blade.localToWorld(new THREE.Vector3(0, 0.003, 0.245)).project(viewCamera);
  for (const aspect of [640 / 268, 16 / 9, 4 / 3, 811 / 850]) {
    camera.aspect = aspect;
    step(0.01);
    const start = tip();
    assert.ok(Math.abs(start.x) < 0.04 && start.y < 0);
    if (aspect >= 16 / 9) assert.ok(start.y > -0.31 && start.y < -0.24);
    for (const track of ['slash', 'backslash', 'stab']) {
      const button = track === 'stab' ? 2 : 0;
      const type = button === 2 ? 'stab' : 'slash';
      const { hit, time } = KNIFE_ATTACKS[type];
      assert.equal(butterflyTracks[track].at(-1).t, time);
      const count = hits.length;
      fire(button);
      step(hit - 0.04);
      const before = tip();
      assert.equal(hits.length, count);
      step(0.04);
      const contact = tip();
      assert.ok(Math.abs(contact.x) < 0.1 && Math.abs(contact.y) < 0.16,
        `${type} @ ${aspect}: ${contact.toArray()}`);
      assert.ok(thumb.quaternion.angleTo(rest) > 0.5);
      assert.equal(model.getObjectByName('butterfly-free').rotation.x, 0);
      assert.equal(model.getObjectByName('butterfly-blade').rotation.x, 0);
      assert.equal(turn.rotation.x, button === 0 ? 0 : Math.PI);
      const back = new THREE.Vector3(1, 0, 0).applyQuaternion(model.quaternion);
      step(0.04);
      const after = tip();
      if (track === 'slash') {
        assert.ok(back.z > 0 && before.x < contact.x && after.x > contact.x);
      } else if (track === 'backslash') {
        assert.ok(back.z < 0 && before.x > contact.x && after.x < contact.x);
      } else {
        assert.ok(back.z > 0 && before.y < contact.y && model.position.z < -0.65);
      }
      step(time - hit);
      assert.equal(hits.length, count + 1);
      assert.equal(turn.rotation.x, 0);
      assert.ok(thumb.quaternion.angleTo(rest) < 1e-6);
      assert.ok(tip().distanceTo(start) < 0.012);
    }
  }
});

test('蝴蝶刀两次主挥全程沿直线，跑动与窄屏补偿不会改变轨迹', t => {
  const { key, fire, step, model, camera, viewCamera } = setup(t);
  key('KeyB');
  key('Digit7');
  step(0.8);
  const blade = model.getObjectByName('butterfly-steel');
  for (const aspect of [16 / 9, 4 / 3, 811 / 850]) {
    camera.aspect = aspect;
    for (const running of [false, true]) {
      const motion = { moving: running, running };
      if (running) {
        key('KeyF');
        step(0.52, motion);
      }
      for (const sign of [1, -1]) {
        fire(0);
        step(0.09, motion);
        const points = [];
        for (let i = 10; i <= 30; i++) {
          step(0.01, motion);
          const tip = blade.localToWorld(new THREE.Vector3(0, 0.003, 0.245)).project(viewCamera);
          points.push(new THREE.Vector2(tip.x, tip.y));
        }
        const line = points.at(-1).clone().sub(points[0]);
        // NDC 的全宽为 2。两次主挥的水平跨度都要超过画面宽度的 65%。
        assert.ok(sign * line.x > 1.3, String(line.x));
        for (let i = 1; i < points.length; i++) {
          assert.ok(sign * (points[i].x - points[i - 1].x) > 0);
          const delta = points[i].clone().sub(points[0]);
          assert.ok(Math.abs(delta.cross(line)) / line.length() < 1e-6);
        }
        if (sign > 0) {
          assert.ok(Math.abs(line.y) < 1e-6, '首刀末段不能上挑');
          const end = points.at(-1);
          const recovery = [];
          for (let i = 31; i <= 48; i++) {
            step(0.01, motion);
            const p = blade.localToWorld(new THREE.Vector3(0, 0.003, 0.245)).project(viewCamera);
            const prev = recovery.at(-1) ?? end;
            assert.ok(p.y < prev.y && p.x < prev.x, '从右端直接下收');
            recovery.push(new THREE.Vector2(p.x, p.y));
          }
          const retreat = recovery.at(-1).clone().sub(end);
          for (const p of recovery) {
            assert.ok(Math.abs(p.sub(end).cross(retreat)) / retreat.length() < 0.001);
          }
          step(0.04, motion);
        } else step(0.22, motion);
      }
    }
  }
});

test('蝴蝶刀只有及时接上的有效轻击才翻掌反扫', t => {
  const { key, fire, step, model, hits, blur } = setup(t);
  key('KeyB');
  key('Digit7');
  step(0.8);
  function slash(direction) {
    fire(0);
    step(0.11);
    assert.equal(Math.sign(model.position.x), direction);
    fire(0); // 冷却中提前点击，不消耗下一刀
    step(0.4);
  }
  slash(-1);
  slash(1);
  slash(-1);
  step(0.35);
  slash(-1);
  blur();
  slash(-1);
  key('KeyF');
  step(0.15);
  slash(-1);
  assert.equal(hits.length, 6);
});

test('蝴蝶刀按参考图构图，翻掌检视时袖口贴住腕带，前臂不反折', t => {
  const { key, model, step, camera, viewCamera } = setup(t);
  camera.aspect = 1830 / 771;
  key('KeyB');
  key('Digit7');
  step(0.8);
  const arm = model.getObjectByName('butterfly-forearm');
  const wrist = model.getObjectByName('butterfly-wrist');
  const pos = arm.getWorldPosition(new THREE.Vector3()).project(viewCamera);
  assert.ok(pos.x > 0.31 && pos.x < 0.42 && pos.y < -0.78 && pos.y > -0.96);
  const sleeve = arm.children[0];
  const vertices = sleeve.geometry.attributes.position;
  const rim = i => wrist.worldToLocal(sleeve.localToWorld(
    new THREE.Vector3().fromBufferAttribute(vertices, vertices.count - 1 - i)));
  const seam = [0, 6, 12, 18].map(rim);
  const rest = wrist.getWorldQuaternion(new THREE.Quaternion());
  const straight = new THREE.Quaternion();
  const last = rest.clone();
  const rotation = new THREE.Quaternion();
  key('KeyF');
  for (let i = 1; i <= 260; i++) {
    step(0.01);
    wrist.getWorldQuaternion(rotation);
    assert.ok(rotation.angleTo(last) < 0.17, '相邻帧不能突然翻腕');
    assert.ok(arm.quaternion.angleTo(straight) < 0.57, '前臂相对腕带的弯折角过大');
    for (let j = 0; j < seam.length; j++) assert.ok(rim(j * 6).distanceTo(seam[j]) < 1e-6);
    if (i === 150) assert.ok(rotation.angleTo(rest) > 1.8, '展示时露出掌心');
    last.copy(rotation);
  }
  assert.ok(rotation.angleTo(rest) < 1e-6);
});

test('蝴蝶刀切出后接检视，双销轴间距不变，扇形展示时拇指压住主柄', t => {
  const { key, model, step, camera, viewCamera, render, hits } = setup(t);
  key('KeyB');
  key('Digit7');
  key('KeyF');
  const part = name => model.getObjectByName('butterfly-' + name);
  const held = part('held'), free = part('free'), grip = part('grip'), blade = part('blade');
  const steel = part('steel'), thumb = part('thumb');
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  const drawFrames = Math.round(100 * butterflyTracks.draw.at(-1).t);
  for (let i = 1; i <= drawFrames + 260; i++) {
    step(0.01);
    const elapsed = (i - drawFrames) / 100;
    if (elapsed < 0) assert.equal(grip.rotation.x, 0);
    if (i === 2) assert.ok(blade.rotation.x > 3.1);
    if (i === drawFrames) assert.ok(blade.rotation.x < 0.01);
    if (elapsed === 0.68) assert.ok(grip.rotation.x < -3);
    const spacing = held.getWorldPosition(a).distanceTo(free.getWorldPosition(b));
    assert.ok(Math.abs(spacing - 0.019) < 1e-6);
    if (elapsed >= 1.3 && elapsed <= 1.88) {
      const pad = grip.worldToLocal(thumb.localToWorld(a.set(0, 0, 0.02)));
      assert.ok(pad.x < -0.01 && pad.length() < 0.029);
      assert.ok(free.rotation.x > 0.35);
    }
    if (i < 17) continue;
    for (const aspect of [16 / 9, 4 / 3, 811 / 850]) {
      camera.aspect = aspect;
      render();
      const tip = steel.localToWorld(a.set(0, 0.003, 0.245)).project(viewCamera);
      assert.ok(Math.max(Math.abs(tip.x), Math.abs(tip.y), Math.abs(tip.z)) < 1,
        `frame ${i} @ ${aspect} ${tip.toArray()}`);
    }
  }
  assert.equal(grip.rotation.x, 0);
  assert.equal(blade.rotation.x, 0);
  assert.equal(free.rotation.x, 0);
  assert.equal(hits.length, 0);
});

test('蝴蝶刀切出中抢攻会平滑接柄，仍在原命中帧结算', t => {
  const { key, model, step, fire, hits } = setup(t);
  key('KeyB');
  key('Digit7');
  step(0.32);
  const blade = model.getObjectByName('butterfly-blade');
  const before = blade.rotation.x;
  fire(0);
  step(0.01);
  assert.ok(before > 2 && Math.abs(blade.rotation.x - before) < 0.1);
  step(0.18);
  assert.equal(blade.rotation.x, 0);
  assert.equal(hits.length, 0);
  step(0.02);
  assert.equal(hits.length, 1);
});

test('F 只播放一次，各武器回到待机，检视不触发命中', t => {
  const { key, step, model, shots } = setup(t);
  for (const [i, weapon] of Object.keys(WEAPONS).entries()) {
    key('KeyB');
    key('Digit' + (i + 1));
    const draw = weapon === 'butterfly' ? butterflyTracks.draw : KNIFE_DRAW;
    step(WEAPONS[weapon].slot === 'knife' ? draw.at(-1).t + 0.01 : 0.4);
    assert.equal(model.children[0].name, weapon);
    const idle = model.position.clone();
    const duration = inspectDuration(weapon);
    assert.deepEqual(sampleInspect(weapon, 0), sampleInspect(weapon, duration));
    key('KeyF');
    step(1);
    assert.ok(model.position.distanceTo(idle) > 0.08, weapon);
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
  step(KNIFE_DRAW.at(-1).t + 0.01);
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

function karambitTip() {
  const edge = karambitEdgeGeo();
  const p = edge.getAttribute('position');
  let tip = 0;
  for (let i = 1; i < p.count; i++) if (p.getY(i) < p.getY(tip)) tip = i;
  const local = new THREE.Vector3().fromBufferAttribute(p, tip).multiplyScalar(KNIFE_SCALE);
  edge.dispose();
  return local;
}

test('按 3 从右侧切出爪子刀，刀尖下垂后绕指环从左上翻到右侧，接柄后复位', t => {
  const { key, model, step, camera, viewCamera, hits } = setup(t);
  const tip = karambitTip();
  for (const aspect of [16 / 9, 4 / 3, 811 / 899]) {
    camera.aspect = aspect;
    key('Digit1');
    step(0.4);
    key('Digit3');
    const parts = model.getObjectByName('knife').children.find(obj => obj.pivot);
    let last = Infinity;
    for (let i = 1; i <= 67; i++) {
      step(0.01, { moving: true, running: true });
      if (i === 19) key('Digit3');
      const blade = parts.localToWorld(tip.clone()).project(viewCamera);
      const ring = parts.localToWorld(parts.pivot.clone()).project(viewCamera);
      assert.ok(parts.rotation.x <= last && parts.rotation.x >= 0);
      last = parts.rotation.x;
      if (i === 4) assert.ok(ring.x > 0.8);
      if (i === 15) assert.ok(blade.y < ring.y - 0.35);
      if (i === 24) assert.ok(blade.x < ring.x && blade.y > ring.y);
      if (i >= 39) assert.ok(blade.x > ring.x && Math.abs(parts.rotation.x) < 1e-8);
      if (i >= 15) assert.ok(Math.max(Math.abs(blade.x), Math.abs(blade.y)) < 1, i + ' @ ' + aspect);
    }
    assert.ok(model.position.distanceTo(new THREE.Vector3(KNIFE_IDLE.x, KNIFE_IDLE.y, KNIFE_IDLE.z)) < 0.012);
  }
  assert.equal(hits.length, 0);
});

test('爪子刀切出途中可切枪或抢攻，攻击按原时机命中一次', t => {
  const { key, step, model, fire, hits } = setup(t);
  for (const button of [0, 2]) {
    const count = hits.length;
    key('Digit3');
    step(0.24);
    const parts = model.getObjectByName('knife').children.find(obj => obj.pivot);
    const angle = parts.rotation.x;
    assert.ok(angle > 2);
    fire(button);
    step(0.01);
    assert.ok(Math.abs(parts.rotation.x - angle) < 0.3);
    step(KNIFE_ATTACKS[button ? 'stab' : 'slash'].hit - 0.02);
    assert.equal(parts.rotation.x, 0);
    assert.equal(hits.length, count);
    step(0.02);
    assert.equal(hits.length, count + 1);
    key('Digit2');
    step(0.4);
  }
  key('Digit3');
  step(0.21);
  key('Digit1');
  step(0.7);
  assert.equal(model.children[0].name, 'rifle');
  assert.equal(hits.length, 2);
});

test('切刀后立即按 F 会等接柄，检视期间宽屏、4:3 和侧栏的刀尖都在画面内', t => {
  const { key, model, step, camera, viewCamera, render } = setup(t);
  key('Digit3');
  key('KeyF');
  step(KNIFE_DRAW.at(-1).t - 0.01);
  const knife = model.children.find(obj => obj.visible);
  const parts = knife.children.find(obj => obj.pivot);
  assert.equal(parts.rotation.x, 0);
  const local = karambitTip();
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
