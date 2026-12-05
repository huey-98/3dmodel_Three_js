import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { ShaderLib } from 'three';
import { atlasMergeStatic } from '../src/shared/atlasMerge.js';
import { bakePointLightsIntoAtlas } from '../src/shared/bakePointLights.js';
import {
  ANTIALIAS_DEFAULT,
  PIXEL_RATIO_DEFAULT,
  PIXEL_RATIO_HIGH,
  SHADOW_MAP_DEFAULT,
  webglContextAttributes,
} from '../src/shared/playSettings.js';
import { chunkBakedWorld } from '../src/scenes/bazaar/world/chunkBaked.js';
import { chunkAtlasMeshes } from '../src/scenes/nuke/postBake.js';
import { blockedAt, groundAt, indexWorld } from '../src/scenes/nuke/physics.js';
import { patchPalmWind } from '../src/scenes/dust2/world/props.js';

function meshCount(root) {
  let n = 0;
  root.traverse((obj) => { if (obj.isMesh) n += 1; });
  return n;
}

function firstAtlas(root, prefix = 'atlas:std|opaque') {
  let found = null;
  root.traverse((obj) => {
    if (obj.isMesh && obj.name.startsWith(prefix)) found = obj;
  });
  return found;
}

function compile(material, libKey) {
  const src = ShaderLib[libKey];
  const shader = {
    uniforms: { ...src.uniforms },
    vertexShader: src.vertexShader,
    fragmentShader: src.fragmentShader,
  };
  material.onBeforeCompile(shader);
  return shader;
}

test('默认仍是 DPR 0.32、关掉 MSAA 和阴影贴图；1280×720 绘制缓冲 floor 为 409×230', () => {
  assert.equal(PIXEL_RATIO_DEFAULT, 0.32);
  assert.equal(PIXEL_RATIO_HIGH, 2);
  assert.equal(ANTIALIAS_DEFAULT, false);
  assert.equal(SHADOW_MAP_DEFAULT, false);
  assert.equal(Math.floor(1280 * PIXEL_RATIO_DEFAULT), 409);
  assert.equal(Math.floor(720 * PIXEL_RATIO_DEFAULT), 230);
  assert.deepEqual(
    webglContextAttributes({ antialias: true, alpha: true }),
    { antialias: false, alpha: true },
  );
});

test('无光照图集片元把 atlasEmissive 加进漫反射，MeshBasic 没有 emissivemap include', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0x222222,
      emissive: 0xffcc66,
      emissiveIntensity: 1.4,
    }),
  ));
  atlasMergeStatic(root);
  const atlas = firstAtlas(root);
  assert.ok(atlas);
  assert.equal(atlas.material.isMeshBasicMaterial, true);
  const em = atlas.geometry.getAttribute('atlasEmissive');
  assert.ok(em);
  assert.ok(em.getX(0) > 0.5);
  const shader = compile(atlas.material, 'basic');
  assert.match(shader.fragmentShader, /diffuseColor\.rgb \+= vAtlasEmissive/);
  assert.equal(shader.fragmentShader.includes('#include <emissivemap_fragment>'), false);
  assert.equal(shader.fragmentShader.includes('totalEmissiveRadiance = vAtlasEmissive'), false);
});

test('镂空 Standard 图集仍把 atlasEmissive 写进 totalEmissiveRadiance', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({
      color: 0x889966,
      alphaTest: 0.45,
      emissive: 0x22ff88,
      emissiveIntensity: 0.8,
    }),
  ));
  atlasMergeStatic(root);
  const atlas = firstAtlas(root, 'atlas:std|cutout');
  assert.ok(atlas);
  assert.equal(atlas.material.isMeshStandardMaterial, true);
  const shader = compile(atlas.material, 'standard');
  assert.match(shader.fragmentShader, /totalEmissiveRadiance = vAtlasEmissive/);
});

test('bakePointLightsIntoAtlas 把点光累加进 atlasEmissive 并移出场景', () => {
  const root = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0xffffff }),
  );
  root.add(box);
  const light = new THREE.PointLight(0xff0000, 80, 20, 2);
  light.position.set(0, 4, 0);
  root.add(light);
  atlasMergeStatic(root);
  const before = firstAtlas(root).geometry.getAttribute('atlasEmissive').getY(0);
  const removed = bakePointLightsIntoAtlas(root);
  assert.equal(removed, 1);
  let lights = 0;
  root.traverse((obj) => { if (obj.isPointLight) lights += 1; });
  assert.equal(lights, 0);
  const atlas = firstAtlas(root);
  const em = atlas.geometry.getAttribute('atlasEmissive');
  let max = 0;
  for (let i = 0; i < em.count; i += 1) {
    max = Math.max(max, em.getX(i), em.getY(i), em.getZ(i));
  }
  assert.ok(max > before, `expected baked fill, max=${max} before=${before}`);
});

test('chunkBakedWorld 按局部 X=18 切开图集网格，跳过篷布几何', () => {
  const root = new THREE.Group();
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    30, 0, 0, 31, 0, 0, 30, 1, 0,
  ], 3));
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  mesh.userData.atlasMesh = true;
  mesh.name = 'atlas:std|opaque';
  root.add(mesh);

  const tarpGeo = geo.clone();
  const tarp = new THREE.Mesh(tarpGeo, new THREE.MeshBasicMaterial());
  tarp.userData.atlasMesh = true;
  tarp.name = 'atlas:std|cutout';
  root.add(tarp);

  chunkBakedWorld(root, [{ geo: tarpGeo, mode: 'tarp' }], 18);
  assert.equal(meshCount(root), 3);
  const names = [];
  root.traverse((obj) => { if (obj.isMesh) names.push(obj.name); });
  assert.ok(names.some((n) => n.endsWith(':west')));
  assert.ok(names.some((n) => n.endsWith(':east')));
  assert.ok(names.includes('atlas:std|cutout'));
});

test('chunkAtlasMeshes 只切开 atlas:basic| 远景，厂区 MeshBasic 不二次切', () => {
  function farTris() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0, 1, 0, 0, 0, 1, 0,
      80, 0, 0, 81, 0, 0, 80, 1, 0,
    ], 3));
    return geo;
  }
  const root = new THREE.Group();
  const plant = new THREE.Mesh(farTris(), new THREE.MeshBasicMaterial());
  plant.name = 'atlas:std|opaque';
  plant.userData.atlasMesh = true;
  const sky = new THREE.Mesh(farTris(), new THREE.MeshBasicMaterial());
  sky.name = 'atlas:basic|opaque';
  sky.userData.atlasMesh = true;
  root.add(plant, sky);
  const chunks = chunkAtlasMeshes(root, 48);
  assert.equal(chunks, 2);
  assert.equal(meshCount(root), 3);
  const names = [];
  root.traverse((obj) => { if (obj.isMesh) names.push(obj.name); });
  assert.ok(names.includes('atlas:std|opaque'));
  assert.ok(names.some((n) => n.startsWith('atlas:basic|opaque:')));
});

test('indexWorld 按 8 米格子查询地面和阻挡，远处格子不命中', () => {
  const world = {
    platforms: [
      { minX: 0, maxX: 2, minZ: 0, maxZ: 2, top: 1, bottom: 0 },
      { minX: 40, maxX: 42, minZ: 40, maxZ: 42, top: 5, bottom: 4 },
    ],
    solids: [
      { minX: 10, maxX: 12, minZ: 10, maxZ: 12, top: 3, bottom: 0 },
    ],
  };
  indexWorld(world);
  assert.equal(world._cellSize, 8);
  assert.ok(world._platCells);
  assert.ok(world._solidCells);
  assert.equal(groundAt(world, 1, 1, 0.3, 0.8), 1);
  assert.equal(groundAt(world, 50, 50, 0.3, 0.5), -Infinity);
  assert.equal(blockedAt(world, 11, 11, 0.3, 0), true);
  assert.equal(blockedAt(world, 1, 1, 0.3, 0.8), false);
});

test('Dust2 树冠风着色器挂在 begin_vertex / beginnormal_vertex，并写入 uPalmTime', () => {
  const material = new THREE.MeshStandardMaterial();
  const uTime = { value: 0 };
  patchPalmWind(material, uTime);
  const shader = compile(material, 'standard');
  assert.equal(shader.uniforms.uPalmTime, uTime);
  assert.match(shader.vertexShader, /aPalmPivot/);
  assert.match(shader.vertexShader, /#include <begin_vertex>/);
  assert.match(shader.vertexShader, /#include <beginnormal_vertex>/);
  uTime.value = 1.25;
  assert.equal(shader.uniforms.uPalmTime.value, 1.25);
});
