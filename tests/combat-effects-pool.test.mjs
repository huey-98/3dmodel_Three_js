import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { createCombatEffects } = await import('../src/shared/combat/effects.js');

function createTracker() {
  const counts = new Map();
  function watch(resource) {
    if (!resource || counts.has(resource)) return;
    counts.set(resource, 0);
    resource.addEventListener('dispose', () => counts.set(resource, counts.get(resource) + 1));
  }
  return {
    counts,
    watch,
    total: () => [...counts.values()].reduce((sum, count) => sum + count, 0),
  };
}

function watchScene(tracker, scene) {
  for (const obj of scene.children) {
    tracker.watch(obj.material);
    tracker.watch(obj.material?.map);
  }
}

const START = new THREE.Vector3(0, 1, 0);
const DIR = new THREE.Vector3(0, 0, 1);
const END = new THREE.Vector3(0, 1, 10);
const HIT = new THREE.Vector3(0, 1, 5);
const NORMAL = new THREE.Vector3(0, 0, -1);
const POINT = new THREE.Vector3(0, 1, -2);

const isTracerMesh = (obj) => obj.isMesh && obj.material.vertexColors;
const isDustMesh = (obj) => obj.isMesh && !obj.material.vertexColors;

test('默认参数：特效到期只回池不释放材质，再次触发复用网格与伤害纹理', () => {
  const scene = new THREE.Scene();
  const fx = createCombatEffects({ scene });
  const tracker = createTracker();
  const added = new Set();
  const originalAdd = scene.add.bind(scene);
  scene.add = (...objects) => {
    for (const obj of objects) added.add(obj);
    return originalAdd(...objects);
  };

  function spawnWave() {
    for (let i = 0; i < 2; i++) {
      fx.spawnTracer(START, DIR, END, true);
      fx.spawnDust(HIT, NORMAL);
    }
    fx.spawnDamageNumber(POINT, 33);
    fx.spawnDamageNumber(POINT, 33);
    fx.spawnDamageNumber(POINT, 66);
  }

  function tickUntilClear() {
    for (let i = 0; i < 40; i++) {
      fx.tickEffects(0.05);
      watchScene(tracker, scene);
    }
  }

  spawnWave();
  watchScene(tracker, scene);
  const firstTracers = scene.children.filter(isTracerMesh);
  const firstDust = scene.children.filter(isDustMesh);
  const firstSprites = scene.children.filter((obj) => obj.isSprite);
  assert.equal(firstTracers.length, 2, '并发 2 个曳光');
  assert.equal(firstDust.length, 8, '并发 2 次尘土共 8 片');
  assert.equal(firstSprites.length, 3, '并发 3 个伤害数字');

  // 同伤害值共用同一张 CanvasTexture；不同伤害值各自缓存；每个 Sprite 有自己的材质。
  assert.equal(firstSprites[0].material.map, firstSprites[1].material.map, '同值伤害数字复用纹理');
  assert.notEqual(firstSprites[0].material.map, firstSprites[2].material.map, '不同伤害值各自纹理');
  assert.notEqual(firstSprites[0].material, firstSprites[1].material, 'Sprite 材质各自独立');
  assert.ok(firstSprites[0].material.map.isTexture);
  assert.equal(firstSprites[0].material.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(firstSprites[0].material.map.image.width, 96);
  assert.equal(firstSprites[0].material.map.image.height, 48);
  const texture33 = firstSprites[0].material.map;
  const texture66 = firstSprites[2].material.map;

  tickUntilClear();
  assert.equal(scene.children.length, 0, '到期后场景清空');
  assert.equal(tracker.total(), 0, '回收过程零材质/纹理释放');

  spawnWave();
  watchScene(tracker, scene);
  const secondTracers = scene.children.filter(isTracerMesh);
  const secondDust = scene.children.filter(isDustMesh);
  const secondSprites = scene.children.filter((obj) => obj.isSprite);
  assert.deepEqual(new Set(secondTracers), new Set(firstTracers), '曳光复用池项');
  assert.deepEqual(new Set(secondDust), new Set(firstDust), '尘土复用池项');
  assert.deepEqual(new Set(secondSprites), new Set(firstSprites), '伤害数字 Sprite 复用池项');
  assert.equal(secondSprites[0].material.map, texture33, '复用后仍指向缓存纹理');
  assert.equal(secondSprites[2].material.map, texture66);
  assert.equal(secondSprites[0].material.opacity, 1, '复用时透明度重置为 1');
  assert.equal(secondTracers[0].material.opacity, 1);
  assert.equal(secondDust[0].material.opacity, 1);

  const addedMeshes = [...added].filter((obj) => obj.isMesh);
  assert.equal(addedMeshes.filter(isTracerMesh).length, 2, '累计只创建 2 个曳光网格（不超过峰值并发）');
  assert.equal(addedMeshes.filter(isDustMesh).length, 8, '累计只创建 8 个尘土网格（不超过峰值并发）');
  assert.equal([...added].filter((obj) => obj.isSprite).length, 3, '累计只创建 3 个伤害数字 Sprite');

  tickUntilClear();
  assert.equal(scene.children.length, 0);
  assert.equal(tracker.total(), 0, '第二轮回收仍零释放');

  // dispose 释放池里每个材质与每张缓存纹理恰好一次，共享 puffMap 不释放。
  const resources = [...tracker.counts.keys()];
  const materials = resources.filter((resource) => resource.isMaterial);
  const textures = resources.filter((resource) => resource.isTexture);
  assert.equal(materials.length, 13, '2 曳光 + 8 尘土 + 3 伤害数字材质');
  assert.equal(textures.length, 3, '33 / 66 两张缓存纹理 + 模块共享 puffMap');
  const sharedPuff = firstDust[0].material.map;

  fx.dispose();
  for (const material of materials) assert.equal(tracker.counts.get(material), 1, `${material.type} 只释放一次`);
  assert.equal(tracker.counts.get(texture33), 1, '缓存纹理 33 释放一次');
  assert.equal(tracker.counts.get(texture66), 1, '缓存纹理 66 释放一次');
  assert.equal(tracker.counts.get(sharedPuff), 0, '模块共享尘土贴图不释放');
  const totalAfterDispose = tracker.total();

  fx.dispose();
  assert.equal(tracker.total(), totalAfterDispose, '重复 dispose 不重复释放');
  for (const material of materials) assert.equal(tracker.counts.get(material), 1);
  assert.equal(tracker.counts.get(texture33), 1);
  assert.equal(tracker.counts.get(texture66), 1);
});

test('默认不预置枪口灯：旧 fixture 断言（5 个场景对象、dispose 两次恰好 5 个独占材质）', () => {
  const fxScene = new THREE.Scene();
  const fx = createCombatEffects({ scene: fxScene });
  assert.equal(fxScene.children.length, 0, '默认不在场景里留任何额外对象');

  const disposedMaterials = new Set();
  let disposeEvents = 0;
  const originalDispose = THREE.Material.prototype.dispose;
  THREE.Material.prototype.dispose = function patchedDispose() {
    disposedMaterials.add(this);
    disposeEvents += 1;
    return originalDispose.call(this);
  };
  try {
    fx.spawnTracer(START, DIR, END, true);
    fx.spawnDust(HIT, NORMAL);
    assert.equal(fxScene.children.length, 5, '1 个曳光 + 4 个尘土在场景里');
    fx.dispose();
    fx.dispose();
  } finally {
    THREE.Material.prototype.dispose = originalDispose;
  }
  assert.equal(fxScene.children.length, 0, '提前销毁清空场景对象');
  assert.equal(disposedMaterials.size, 5, '提前销毁释放 5 个独占材质');
  assert.equal(disposeEvents, 5, '重复 dispose 不重复释放');
});

test('未预置时枪口灯保持懒创建；prewarmLight 时预置一盏 intensity 0 的灯并复用', () => {
  const lazyScene = new THREE.Scene();
  const lazy = createCombatEffects({ scene: lazyScene });
  assert.equal(lazyScene.children.length, 0);
  lazy.spawnMuzzleLight(POINT);
  const lazyLights = lazyScene.children.filter((obj) => obj.isPointLight);
  assert.equal(lazyLights.length, 1, '未预置时首次开火懒创建 1 盏灯');
  assert.equal(lazyLights[0].intensity, 16);
  lazy.dispose();
  assert.equal(lazyScene.children.length, 0, 'dispose 移除懒创建的枪口灯');

  const scene = new THREE.Scene();
  const fx = createCombatEffects({ scene, prewarmLight: true });
  const lights = () => scene.children.filter((obj) => obj.isPointLight);
  assert.equal(scene.children.length, 1, '创建即挂入预置枪口灯');
  assert.equal(lights().length, 1);
  assert.equal(lights()[0].intensity, 0, '预置枪口灯初始 intensity 为 0');
  fx.spawnMuzzleLight(new THREE.Vector3(1, 2, 3));
  assert.equal(lights().length, 1, 'spawnMuzzleLight 复用预置灯，不新增点光');
  assert.equal(lights()[0].intensity, 16);
  assert.deepEqual(lights()[0].position.toArray(), [1, 2, 3]);
  fx.spawnTracer(START, DIR, END, true);
  fx.spawnDust(HIT, NORMAL);
  assert.equal(scene.children.length, 6, '1 盏灯 + 1 曳光 + 4 尘土');
  fx.dispose();
  assert.equal(lights().length, 0, 'dispose 移除预置枪口灯');
  assert.equal(scene.children.length, 0);
});

test('prewarm 用游离样本调用 compileAsync，不改变场景子节点，完成后样本回池且零释放', async () => {
  const scene = new THREE.Scene();
  const ambient = new THREE.AmbientLight(0xffffff, 1);
  scene.add(ambient);
  const camera = new THREE.PerspectiveCamera();
  const calls = [];
  let sampleSpriteHasMap = false;
  let sampleObjects = [];
  const renderer = {
    compileAsync(root, cam, targetScene) {
      calls.push({ root, cam, targetScene });
      if (root.isGroup) {
        sampleObjects = [...root.children];
        for (const child of root.children) {
          if (child.isSprite && child.material.map) sampleSpriteHasMap = true;
        }
      }
      return Promise.resolve();
    },
  };
  const fx = createCombatEffects({ scene, camera, renderer, prewarmLight: true });
  const before = scene.children.length;
  const beforeChildren = [...scene.children];

  let disposeEvents = 0;
  const originalDispose = THREE.Material.prototype.dispose;
  THREE.Material.prototype.dispose = function patchedDispose() {
    disposeEvents += 1;
    return originalDispose.call(this);
  };
  try {
    await fx.prewarm();
  } finally {
    THREE.Material.prototype.dispose = originalDispose;
  }

  assert.equal(disposeEvents, 0, '预热不释放任何材质');
  assert.equal(calls.length, 2, '样本 Group 与主场景各编译一次（场景里有预置枪口灯）');
  const [sampleCall, sceneCall] = calls;
  assert.ok(sampleCall.root.isGroup, '样本放在游离 Group 里');
  assert.equal(sampleCall.root.parent, null, '预热 Group 不挂进场景');
  assert.equal(sampleCall.root.children.length, 0, '预热完成后样本从 Group 摘除');
  assert.equal(sampleCall.cam, camera);
  assert.equal(sampleCall.targetScene, scene, '借主场景灯光编译样本');
  assert.ok(sampleSpriteHasMap, '伤害数字样本编译时 map 非空');
  assert.equal(sceneCall.root, scene);
  assert.equal(sceneCall.cam, camera);
  assert.equal(sceneCall.targetScene, scene);

  assert.equal(scene.children.length, before, '预热前后场景子节点数一致');
  assert.deepEqual(scene.children, beforeChildren);

  // 样本已归还池：随后 spawn 复用刚才预热的同一批对象。
  assert.equal(sampleObjects.length, 3, '1 尘土 + 1 曳光 + 1 伤害数字样本');
  fx.spawnTracer(START, DIR, END, true);
  fx.spawnDust(HIT, NORMAL);
  fx.spawnDamageNumber(POINT, 33);
  const tracer = scene.children.find(isTracerMesh);
  const dust = scene.children.find(isDustMesh);
  const sprite = scene.children.find((obj) => obj.isSprite);
  assert.ok(sampleObjects.includes(tracer), '曳光复用预热样本');
  assert.ok(sampleObjects.includes(dust), '尘土复用预热样本');
  assert.ok(sampleObjects.includes(sprite), '伤害数字复用预热样本');
  assert.equal(sprite.material.map.colorSpace, THREE.SRGBColorSpace);
  assert.equal(sprite.material.map.image.width, 96);
  fx.dispose();
  assert.equal(scene.children.filter((obj) => obj.isPointLight).length, 0);
  assert.equal(scene.children.filter((obj) => obj.isMesh || obj.isSprite).length, 0);
});

test('prewarm 无 renderer 或场景无枪口灯时的行为', async () => {
  const noRenderer = createCombatEffects({ scene: new THREE.Scene() });
  await assert.doesNotReject(() => noRenderer.prewarm());
  noRenderer.dispose();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  const calls = [];
  const renderer = {
    compileAsync(root, cam, targetScene) {
      calls.push({ root, cam, targetScene });
      return Promise.resolve();
    },
  };
  const fx = createCombatEffects({ scene, camera, renderer });
  await fx.prewarm();
  assert.equal(calls.length, 1, '无枪口灯时只编译游离样本组');
  assert.ok(calls[0].root.isGroup);
  assert.equal(calls[0].targetScene, scene);
  assert.equal(calls[0].root.children.length, 0, '样本归还池');
  assert.equal(scene.children.length, 0, '场景保持为空');
  fx.dispose();
});
