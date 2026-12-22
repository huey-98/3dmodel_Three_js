import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { createCombat } = await import('../src/shared/combat/createCombat.js');

class StubNode {
  style = {};
  append() {}
  appendChild() {}
  remove() {}
  addEventListener() {}
  removeEventListener() {}
  querySelector() { return { setAttribute() {} }; }
}
const baseCreateElement = document.createElement.bind(document);
document.createElement = (tag) => tag === 'canvas' ? baseCreateElement(tag) : new StubNode();
document.body = new StubNode();

test('combat 回收敌人资源、重开复用图集，最终销毁共享图集', () => {
  const scene = new THREE.Scene();
  const player = { group: new THREE.Group(), setVitals() {}, respawn() {} };
  scene.add(player.group);
  let recycleFirst = false;
  const profile = {
    id: 'resource-test',
    spawns: {
      a: { x: 0, y: 0, z: 8, path: [{ x: 0, z: 7 }] },
      b: { x: 2, y: 0, z: 8, path: [{ x: 2, z: 7 }] },
    },
    planWave: () => [
      { spawnKey: 'a', kind: 'walker', delay: 0 },
      { spawnKey: 'b', kind: 'walker', delay: 0 },
    ],
  };
  const combat = createCombat({
    scene, camera: new THREE.PerspectiveCamera(), profile, player, hudRoot: new StubNode(),
    arena: {
      gravity: 24, groundAt: () => 0, tryMove: () => true, traceWorld: () => null,
      isOutOfBounds: (position) => recycleFirst && position.x === 0,
    },
  });
  const resourceEvents = (resource) => {
    let count = 0;
    resource.addEventListener('dispose', () => { count += 1; });
    return () => count;
  };
  const resourcesOf = (group) => {
    const geometries = new Set();
    const materials = new Set();
    const depthMaterials = new Set();
    let skin;
    let hitboxMaterial;
    group.traverse((obj) => {
      if (!obj.isMesh) return;
      geometries.add(obj.geometry);
      if (obj.material?.map) {
        skin = obj.material;
        materials.add(obj.material);
      } else hitboxMaterial = obj.material;
      if (obj.customDepthMaterial) depthMaterials.add(obj.customDepthMaterial);
    });
    return { geometries, materials, depthMaterials, skin, hitboxMaterial };
  };
  const counts = (resources) => [...resources].map((resource) => [resource, resourceEvents(resource)]);

  combat.start();
  combat.update(3.1);
  combat.update(0.05);
  const enemies = scene.children.filter((obj) => obj.isGroup && obj !== player.group);
  assert.equal(enemies.length, 2);
  const firstResources = resourcesOf(enemies[0]);
  const secondResources = resourcesOf(enemies[1]);
  const atlas = firstResources.skin.map;
  assert.equal(secondResources.skin.map, atlas, '同局敌人共用图集');
  const atlasDisposeCount = resourceEvents(atlas);
  const firstGeometryCounts = counts(firstResources.geometries);
  const firstSkinCounts = counts(firstResources.materials);
  const firstDepthCounts = counts(firstResources.depthMaterials);
  const secondGeometryCounts = counts(secondResources.geometries);
  const secondSkinCounts = counts(secondResources.materials);
  const secondDepthCounts = counts(secondResources.depthMaterials);
  const hitboxDisposeCount = resourceEvents(firstResources.hitboxMaterial);

  recycleFirst = true;
  combat.update(0.05);
  for (const [, count] of [...firstGeometryCounts, ...firstSkinCounts, ...firstDepthCounts]) assert.equal(count(), 1);
  assert.equal(hitboxDisposeCount(), 0, '模块共享命中盒材质不释放');
  assert.equal(atlasDisposeCount(), 0, '回收单个敌人不提前释放图集');

  recycleFirst = false;
  combat.hurt(500, new THREE.Vector3(0, 0, 1));
  combat.restart();
  for (const [, count] of [...secondGeometryCounts, ...secondSkinCounts, ...secondDepthCounts]) assert.equal(count(), 1);
  assert.equal(atlasDisposeCount(), 0, '重开回收敌人时图集仍可复用');
  combat.update(3.1);
  combat.update(0.05);
  const restartedEnemy = scene.children.find((obj) => obj.isGroup && obj !== player.group);
  let restartedAtlas;
  restartedEnemy.traverse((obj) => { if (obj.isMesh && obj.material?.map) restartedAtlas = obj.material.map; });
  assert.equal(restartedAtlas, atlas, '重开后继续用同一张图集');

  combat.dispose();
  assert.equal(atlasDisposeCount(), 1, '最终销毁释放图集一次');
  combat.dispose();
  assert.equal(atlasDisposeCount(), 1, '重复销毁不重复释放图集');
});
