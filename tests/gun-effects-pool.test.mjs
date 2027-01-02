import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const makeElement = document.createElement;
document.createElement = tag => Object.assign(makeElement(tag), {
  style: {}, children: [], append(...nodes) { this.children.push(...nodes); },
  appendChild(node) { this.children.push(node); }, remove() {},
});
const { createCarbine } = await import('../src/shared/weapons/createCarbine.js');
const {
  flameGeo, tracerGeo, holeGeo, slashGeo, chipGeo, holeMap,
} = await import('../src/shared/weapons/resources.js');

function createTracker() {
  const counts = new Map();
  function watch(material) {
    if (!material || counts.has(material)) return;
    counts.set(material, 0);
    material.addEventListener('dispose', () => counts.set(material, counts.get(material) + 1));
  }
  return {
    counts,
    watch,
    total: () => [...counts.values()].reduce((sum, count) => sum + count, 0),
  };
}

// 世界特效直接挂在 scene 下；枪口火焰挂在近景场景的 muzzle 上。
function effectMeshes(scene, viewScene) {
  const list = scene.children.filter(child => child.isMesh);
  viewScene?.traverse(obj => {
    if (obj.isMesh && obj.geometry === flameGeo) list.push(obj);
  });
  return list;
}

function setup(t, { onShot, renderer } = {}) {
  const events = new EventTarget();
  const canvas = new EventTarget();
  globalThis.addEventListener = events.addEventListener.bind(events);
  globalThis.removeEventListener = events.removeEventListener.bind(events);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(90, 811 / 850);
  camera.position.set(0, 1.6, 0);
  camera.lookAt(0, 1.6, -1);
  const hudRoot = document.createElement('div');
  let viewScene = null;
  const shots = [];
  const gun = createCarbine({
    scene, camera, renderer, domElement: canvas, hudRoot,
    isFirstPerson: () => true, getSound: () => false,
    onShot(shot) {
      shots.push(shot);
      return onShot ? onShot(shot) : { kind: 'miss' };
    },
  });
  t.after(() => gun.dispose());
  function render() {
    gun.render({
      clearDepth() {},
      render(sceneArg) { viewScene = sceneArg; },
    });
  }
  function step(seconds) {
    for (let i = 0; i < Math.round(seconds * 100); i++) gun.update(0.01);
    render();
  }
  function fire(button = 0) {
    canvas.dispatchEvent(Object.assign(new Event('mousedown'), { button }));
    events.dispatchEvent(Object.assign(new Event('mouseup'), { button }));
  }
  function key(code) {
    events.dispatchEvent(Object.assign(new Event('keydown'), { code }));
  }
  step(0.01);
  return { scene, camera, gun, shots, fire, key, step, render, viewScene: () => viewScene };
}

test('开火与刀击特效到期只回池，不释放材质，再次触发复用同一网格', t => {
  let result = { kind: 'wall', point: new THREE.Vector3(0, 1.5, -3), normal: new THREE.Vector3(0, 0, 1) };
  const ctx = setup(t, { onShot: () => result });
  const tracker = createTracker();
  const collect = () => {
    for (const mesh of effectMeshes(ctx.scene, ctx.viewScene())) tracker.watch(mesh.material);
  };

  ctx.fire(0);
  collect();
  const firstTracer = ctx.scene.children.find(child => child.isMesh && child.geometry === tracerGeo);
  const firstHole = ctx.scene.children.find(child => child.isMesh && child.geometry === holeGeo);
  const firstChips = ctx.scene.children.filter(child => child.isMesh && child.geometry === chipGeo);
  const firstFlames = [];
  ctx.viewScene().traverse(obj => {
    if (obj.isMesh && obj.geometry === flameGeo) firstFlames.push(obj);
  });
  assert.ok(firstTracer, '开火生成曳光');
  assert.ok(firstHole, '命中墙面生成弹孔');
  assert.equal(firstChips.length, 5, '每个弹孔带 5 块碎屑');
  assert.equal(firstFlames.length, 3, '枪口火焰三层');
  assert.equal(firstChips.filter(m => m.material.color.getHex() === 0x2a211c).length, 3);
  assert.equal(firstChips.filter(m => m.material.color.getHex() === 0x6a5344).length, 2);

  ctx.step(3.5);
  assert.equal(effectMeshes(ctx.scene, ctx.viewScene()).length, 0, '到期后特效全部摘除');
  assert.equal(tracker.total(), 0, '到期回收不 dispose 池化材质');

  ctx.fire(0);
  collect();
  const secondTracer = ctx.scene.children.find(child => child.isMesh && child.geometry === tracerGeo);
  const secondHole = ctx.scene.children.find(child => child.isMesh && child.geometry === holeGeo);
  const secondChips = ctx.scene.children.filter(child => child.isMesh && child.geometry === chipGeo);
  const secondFlames = [];
  ctx.viewScene().traverse(obj => {
    if (obj.isMesh && obj.geometry === flameGeo) secondFlames.push(obj);
  });
  assert.equal(secondTracer, firstTracer, '曳光复用池项');
  assert.equal(secondHole, firstHole, '弹孔复用池项');
  assert.deepEqual(new Set(secondChips), new Set(firstChips), '碎屑复用池项');
  assert.deepEqual(new Set(secondFlames), new Set(firstFlames), '火焰复用池项');
  assert.equal(secondChips.filter(m => m.material.color.getHex() === 0x2a211c).length, 3);
  assert.equal(secondChips.filter(m => m.material.color.getHex() === 0x6a5344).length, 2);
  assert.equal(secondHole.material.opacity, 1, '复用时重置透明度');

  ctx.step(3.5);

  // 空击只有火焰和曳光，连续 20 发后曳光池项数量不超过峰值并发，不随发射次数线性增长。
  result = { kind: 'miss' };
  const tracerSeen = new Set();
  let peakTracer = 0;
  const scanTracers = () => {
    const live = ctx.scene.children.filter(child => child.isMesh && child.geometry === tracerGeo);
    peakTracer = Math.max(peakTracer, live.length);
    for (const mesh of live) {
      tracerSeen.add(mesh);
      tracker.watch(mesh.material);
    }
  };
  for (let i = 0; i < 20; i++) {
    ctx.fire(0);
    scanTracers();
    for (let frame = 0; frame < 10; frame++) {
      ctx.gun.update(0.01);
      scanTracers();
    }
  }
  assert.ok(peakTracer >= 1);
  assert.ok(tracerSeen.size <= peakTracer, `池项 ${tracerSeen.size} 不应超过峰值并发 ${peakTracer}`);
  assert.ok(tracerSeen.size < 20, `连续 20 发只创建 ${tracerSeen.size} 个曳光网格`);
  ctx.step(2);
  assert.equal(effectMeshes(ctx.scene, ctx.viewScene()).length, 0);
  assert.equal(tracker.total(), 0, '整轮回收过程零材质释放');
});

test('刀划墙面与命中敌人的特效同样回池复用，不释放材质', t => {
  let result = { kind: 'wall', point: new THREE.Vector3(0, 1.2, -1.5), normal: new THREE.Vector3(0, 0, 1) };
  const ctx = setup(t, { onShot: () => result });
  const tracker = createTracker();
  const collect = () => {
    for (const mesh of effectMeshes(ctx.scene, ctx.viewScene())) tracker.watch(mesh.material);
  };
  ctx.key('Digit3');
  ctx.step(0.7);

  ctx.fire(0);
  ctx.step(0.25);
  collect();
  const firstSlash = ctx.scene.children.find(child => child.isMesh && child.geometry === slashGeo);
  assert.ok(firstSlash, '刀划墙面生成划痕');
  ctx.step(3.2);
  assert.equal(ctx.scene.children.filter(child => child.isMesh).length, 0);
  assert.equal(tracker.total(), 0);

  ctx.step(0.3);
  ctx.fire(0);
  ctx.step(0.25);
  const secondSlash = ctx.scene.children.find(child => child.isMesh && child.geometry === slashGeo);
  assert.equal(secondSlash, firstSlash, '划痕复用池项');
  ctx.step(3.2);
  assert.equal(tracker.total(), 0);

  result = { kind: 'enemy', point: new THREE.Vector3(0, 1.3, -1.2), normal: new THREE.Vector3(0, 0, 1) };
  ctx.step(0.3);
  ctx.fire(0);
  ctx.step(0.25);
  collect();
  const findSpark = () => ctx.scene.children.find(
    child => child.isMesh && child.material.map === holeMap && child.geometry !== holeGeo,
  );
  const firstSpark = findSpark();
  assert.ok(firstSpark, '刀命中敌人生成火花');
  assert.equal(firstSpark.material.color.getHex(), 0xffd27a);
  ctx.step(0.3);
  assert.equal(ctx.scene.children.filter(child => child.isMesh).length, 0);
  assert.equal(tracker.total(), 0);

  ctx.step(0.3);
  ctx.fire(0);
  ctx.step(0.25);
  const secondSpark = findSpark();
  assert.equal(secondSpark, firstSpark, '火花复用池项');
  ctx.step(0.3);
  assert.equal(tracker.total(), 0);
});

test('销毁时每个池化材质恰好释放一次，重复销毁不重复，场景不留特效节点', t => {
  let result = { kind: 'wall', point: new THREE.Vector3(0, 1.5, -2.5), normal: new THREE.Vector3(0, 0, 1) };
  const ctx = setup(t, { onShot: () => result });
  const tracker = createTracker();
  const collect = () => {
    for (const mesh of effectMeshes(ctx.scene, ctx.viewScene())) tracker.watch(mesh.material);
  };

  ctx.fire(0);
  collect();
  ctx.key('Digit3');
  ctx.step(0.7);
  ctx.fire(0);
  ctx.step(0.25);
  collect();
  result = { kind: 'enemy', point: new THREE.Vector3(0, 1.3, -1.2), normal: new THREE.Vector3(0, 0, 1) };
  ctx.step(0.3);
  ctx.fire(0);
  ctx.step(0.25);
  collect();

  // 火焰 3、曳光 1、弹孔 1、碎屑 5、划痕 1、火花 1
  assert.equal(tracker.counts.size, 12, '六类特效材质都被观察到');
  assert.ok(ctx.scene.children.some(child => child.isMesh), '销毁前仍有活跃特效');
  assert.equal(tracker.total(), 0, '销毁前材质都未释放');

  ctx.gun.dispose();
  assert.equal(tracker.total(), tracker.counts.size, '每个池化材质恰好释放一次');
  for (const [material, count] of tracker.counts) {
    assert.equal(count, 1, `${material.type} 释放次数`);
  }
  assert.equal(ctx.scene.children.length, 0, '销毁后场景无残留特效与枪口灯');

  ctx.gun.dispose();
  assert.equal(tracker.total(), tracker.counts.size, '重复销毁不重复释放');
  assert.equal(ctx.scene.children.length, 0, '重复销毁不新增场景节点');
});

test('传入 renderer 后空闲预热调用 compileAsync，完成后不残留预热节点且样本回池', async t => {
  const calls = [];
  const sampleMeshes = new Set();
  const sampleGroups = new Set();
  const renderer = {
    compileAsync(root, camera, targetScene) {
      calls.push({ root, camera, targetScene });
      if (root.isGroup && root.children.length > 0 && root.children.every(child => child.isMesh)) {
        sampleGroups.add(root);
        for (const child of root.children) sampleMeshes.add(child);
      }
      return Promise.resolve();
    },
    clearDepth() {},
    render() {},
    autoClear: true,
  };
  const ctx = setup(t, { renderer });
  await new Promise(resolve => setTimeout(resolve, 10));
  await Promise.resolve();

  assert.ok(calls.length >= 4, `compileAsync 至少调用 4 次，实际 ${calls.length}`);
  assert.ok(calls.every(call => call.root?.isObject3D));
  assert.ok(calls.every(call => call.camera?.isCamera));
  assert.ok([...sampleMeshes].some(mesh => mesh.geometry === flameGeo));
  assert.ok([...sampleMeshes].some(mesh => mesh.geometry === tracerGeo));
  assert.ok([...sampleMeshes].some(mesh => mesh.geometry === chipGeo));
  assert.ok([...sampleMeshes].some(mesh => mesh.geometry === holeGeo));
  assert.ok([...sampleMeshes].some(mesh => mesh.geometry === slashGeo));
  assert.equal(sampleGroups.size, 2, '世界与近景各一组预热样本');

  assert.equal(ctx.scene.children.filter(child => child.isMesh || child.isGroup).length, 0,
    '预热 Group 与样本没有进世界场景');
  assert.equal(ctx.scene.children.filter(child => child.isPointLight).length, 1);
  ctx.render();
  const groups = ctx.viewScene().children.filter(child => child.isGroup);
  assert.equal(groups.length, 1, '近景场景只有 viewmodel 一组');
  assert.equal(groups[0].children.length, 1, 'viewmodel 只挂当前武器');
  assert.equal(groups[0].children[0].name, 'rifle');
  for (const group of sampleGroups) {
    assert.equal(group.parent, null, '预热 Group 保持游离');
    assert.equal(group.children.length, 0, '预热完成后样本组清空');
  }

  ctx.fire(0);
  const tracer = ctx.scene.children.find(child => child.isMesh && child.geometry === tracerGeo);
  assert.ok(tracer, '开火生成曳光');
  assert.ok(sampleMeshes.has(tracer), '开火复用预热样本池项');
  ctx.step(0.5);
});

test('预热 promise 在销毁后才完成时不报错、不把节点挂回场景', async t => {
  let resolveCompile;
  const pending = new Promise(resolve => { resolveCompile = resolve; });
  const calls = [];
  const sampleGroups = new Set();
  const renderer = {
    compileAsync(root, camera, targetScene) {
      calls.push({ root, camera, targetScene });
      if (root.isGroup && root.children.length > 0 && root.children.every(child => child.isMesh)) {
        sampleGroups.add(root);
      }
      return pending.then(() => undefined);
    },
    clearDepth() {},
    render() {},
    autoClear: true,
  };
  const ctx = setup(t, { renderer });
  await new Promise(resolve => setTimeout(resolve, 10));
  assert.ok(calls.length >= 4);
  assert.equal(sampleGroups.size, 2);
  ctx.gun.dispose();
  assert.equal(ctx.scene.children.length, 0);

  resolveCompile();
  await new Promise(resolve => setTimeout(resolve, 10));
  await Promise.resolve();
  assert.equal(ctx.scene.children.length, 0, '预热完成不往场景挂东西');
  for (const group of sampleGroups) {
    assert.equal(group.parent, null, '预热 Group 保持游离');
    assert.equal(group.children.length, 0, '预热完成后样本组清空');
  }
});

test('不带 renderer 创建正常，假渲染器调用 render 不报错', t => {
  const ctx = setup(t);
  ctx.fire(0);
  assert.doesNotThrow(() => ctx.render());
  ctx.step(0.5);
});
