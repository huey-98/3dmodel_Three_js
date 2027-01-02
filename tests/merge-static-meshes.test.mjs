import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SHADOW_MAP_SIZE,
  SHADOW_PROXY_LAYER,
  bakeStaticWorld,
  buildShadowProxy,
  enableShadowProxyOn,
  freezeStaticMatrices,
  mergeStaticMeshes,
} from '../src/shared/mergeStaticMeshes.js';
import { ATLAS_CHUNK, atlasMergeStatic, bakeRiggedCharacter, bakeVertexAnimated, splitGeometryByChunk, splitGeometryByYPlane } from '../src/shared/atlasMerge.js';
import { cullOccludedAtlas } from '../src/shared/atlasOcclusion.js';
import {
  ANTIALIAS_DEFAULT,
  INTERNAL_PIXEL_SCALE,
  PIXEL_RATIO_DEFAULT,
  PIXEL_RATIO_PERFORMANCE,
  SHADOW_MAP_DEFAULT,
  attachPixelRatioCap,
  setPixelRatioCap,
} from '../src/shared/playSettings.js';

function meshCount(root) {
  let n = 0;
  root.traverse((obj) => { if (obj.isMesh) n += 1; });
  return n;
}

test('同材质箱子合并成一个网格，三角面数保留', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  for (let i = 0; i < 10; i += 1) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.position.set(i * 2, 0, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const stats = mergeStaticMeshes(root);
  assert.equal(stats.sourceMeshes, 10);
  assert.equal(stats.mergedMeshes, 1);
  assert.equal(meshCount(root), 1);
  const merged = [];
  root.traverse((obj) => { if (obj.isMesh) merged.push(obj); });
  // BoxGeometry 是索引网格，合并时转成非索引：12 三角 × 3 顶点 × 10 个箱子。
  assert.equal(merged[0].geometry.getAttribute('position').count, 10 * 36);
  assert.equal(merged[0].geometry.getIndex(), null);
  assert.equal(merged[0].castShadow, true);
  assert.equal(merged[0].receiveShadow, true);
});

test('不同材质不合批；castShadow 不再拆开彩色合批', () => {
  const root = new THREE.Group();
  const a = new THREE.MeshStandardMaterial({ color: 0xff0000 });
  const b = new THREE.MeshStandardMaterial({ color: 0x00ff00 });
  const m1 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), a);
  const m2 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), a);
  const m3 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), b);
  m1.castShadow = true;
  m2.castShadow = true;
  m3.castShadow = true;
  const m4 = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), a);
  m4.castShadow = false;
  root.add(m1, m2, m3, m4);
  const stats = mergeStaticMeshes(root);
  assert.equal(stats.mergedMeshes, 1);
  assert.equal(meshCount(root), 2);
});

test('userData.noMerge 的网格保留，父级缩放后顶点仍在局部空间', () => {
  const root = new THREE.Group();
  root.scale.set(1.5, 1, 1.5);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8899aa });
  const keep = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
  keep.position.set(4, 0, 0);
  keep.userData.noMerge = true;
  const a = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), mat);
  a.position.set(0, 0, 0);
  const b = new THREE.Mesh(new THREE.BoxGeometry(2, 1, 1), mat);
  b.position.set(10, 0, 0);
  root.add(keep, a, b);
  mergeStaticMeshes(root);
  assert.equal(meshCount(root), 2);
  const merged = [];
  root.traverse((obj) => { if (obj.isMesh && !obj.userData.noMerge) merged.push(obj); });
  const pos = merged[0].geometry.getAttribute('position');
  let maxX = -Infinity;
  for (let i = 0; i < pos.count; i += 1) maxX = Math.max(maxX, pos.getX(i));
  assert.ok(maxX > 9 && maxX < 12, `expected local x near 11, got ${maxX}`);
});

test('freezeStaticMatrices 跳过 dynamicTransform', () => {
  const root = new THREE.Group();
  const staticMesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  const moving = new THREE.Group();
  moving.userData.dynamicTransform = true;
  root.add(staticMesh, moving);
  freezeStaticMatrices(root);
  assert.equal(staticMesh.matrixAutoUpdate, false);
  assert.equal(moving.matrixAutoUpdate, true);
});

test('默认烘焙跳过阴影代理，保留彩色合批', () => {
  const root = new THREE.Group();
  for (let i = 0; i < 2; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial());
    box.castShadow = true;
    root.add(box);
  }
  assert.equal(bakeStaticWorld(root).shadow, null);
  assert.equal(root.getObjectByName('shadowProxy'), undefined);
  assert.equal(meshCount(root), 1);
});

test('显式开启的阴影代理合并投射体并关掉原网格的 castShadow', () => {
  const root = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0x883333 });
  const blue = new THREE.MeshStandardMaterial({ color: 0x334488 });
  for (let i = 0; i < 3; i += 1) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), red);
    a.position.x = i * 2;
    a.castShadow = true;
    const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), blue);
    b.position.z = i * 2;
    b.castShadow = true;
    root.add(a, b);
  }
  bakeStaticWorld(root, undefined, { shadowProxy: true });
  const proxy = root.getObjectByName('shadowProxy');
  assert.ok(proxy);
  assert.equal(proxy.layers.mask, 1 << SHADOW_PROXY_LAYER);
  assert.equal(proxy.castShadow, true);
  let casters = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.castShadow) casters += 1;
  });
  assert.equal(casters, 1);
  // 纹理数组合批后两种颜色进同一网格，再加阴影代理。
  assert.equal(meshCount(root), 2);
});

test('外观相同但不同实例的材质可以合并', () => {
  const root = new THREE.Group();
  for (let i = 0; i < 4; i += 1) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x2a2824, roughness: 0.8 }),
    );
    mesh.position.x = i * 3;
    root.add(mesh);
  }
  const stats = mergeStaticMeshes(root);
  assert.equal(stats.mergedMeshes, 1);
  assert.equal(meshCount(root), 1);
});

test('direct 只合批直接子网格，不吃掉嵌套组', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x445566 });
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  const nested = new THREE.Group();
  nested.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  nested.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat));
  root.add(nested);
  mergeStaticMeshes(root, { direct: true });
  assert.equal(meshCount(root), 3);
  assert.equal(nested.children.length, 2);
});

test('默认像素比上限是 2、开 MSAA，性能档上限是 1，阴影贴图默认关', () => {
  assert.equal(PIXEL_RATIO_DEFAULT, 2);
  assert.equal(PIXEL_RATIO_PERFORMANCE, 1);
  assert.equal(INTERNAL_PIXEL_SCALE, 0.78);
  assert.equal(ANTIALIAS_DEFAULT, true);
  assert.equal(SHADOW_MAP_DEFAULT, false);
});

test('attachPixelRatioCap 包住实例方法，先夹上限再乘内部缩放，性能档不叠乘', () => {
  let stored = 1.5;
  const renderer = {
    shadowMap: { enabled: true },
    getPixelRatio() { return stored; },
    setPixelRatio(value) { stored = value; },
  };
  attachPixelRatioCap(renderer);
  assert.equal(renderer.shadowMap.enabled, false);
  // 默认档：min(请求值, 2) 之后还要乘内部缩放 0.78
  assert.equal(stored, 1.5 * INTERNAL_PIXEL_SCALE);
  renderer.setPixelRatio(3);
  assert.equal(stored, PIXEL_RATIO_DEFAULT * INTERNAL_PIXEL_SCALE);
  // 性能档：上限 1，不再叠乘内部缩放
  setPixelRatioCap(PIXEL_RATIO_PERFORMANCE);
  assert.equal(stored, PIXEL_RATIO_PERFORMANCE);
  renderer.setPixelRatio(0.5);
  assert.equal(stored, 0.5);
  renderer.setPixelRatio(2);
  assert.equal(stored, PIXEL_RATIO_PERFORMANCE);
  // 切回默认档按当前 devicePixelRatio 重设，同样乘内部缩放
  setPixelRatioCap(PIXEL_RATIO_DEFAULT);
  assert.equal(stored, PIXEL_RATIO_DEFAULT * INTERNAL_PIXEL_SCALE);
  renderer.setPixelRatio(1.5);
  assert.equal(stored, 1.5 * INTERNAL_PIXEL_SCALE);
});

test('enableShadowProxyOn 缩小阴影贴图并收紧正交相机', () => {
  const light = new THREE.DirectionalLight();
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = -100;
  light.shadow.camera.right = 100;
  light.shadow.camera.top = 80;
  light.shadow.camera.bottom = -80;
  light.shadow.camera.near = 1;
  light.shadow.camera.far = 200;
  enableShadowProxyOn(light);
  assert.equal(light.shadow.mapSize.x, SHADOW_MAP_SIZE);
  assert.equal(light.shadow.mapSize.y, SHADOW_MAP_SIZE);
  assert.equal(light.shadow.camera.layers.mask & (1 << SHADOW_PROXY_LAYER), 1 << SHADOW_PROXY_LAYER);
  assert.ok(Math.abs(light.shadow.camera.left) < 100);
  assert.ok(Math.abs(light.shadow.camera.right) < 100);
  assert.ok(light.shadow.camera.far < 200);
  assert.ok(light.shadow.camera.far > light.shadow.camera.near);
});

test('buildShadowProxy 少于两个投射体时不创建', () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  mesh.castShadow = true;
  root.add(mesh);
  assert.equal(buildShadowProxy(root), null);
});

test('相距超过图集切块的同管线箱子分成两块，近处仍合在一起', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  for (const x of [0, 2, 80, 82]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.position.set(x, 0, 0);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const stats = atlasMergeStatic(root, { chunkSize: 24 });
  assert.equal(stats.mergedMeshes, 2);
  assert.equal(meshCount(root), 2);
  const spheres = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.geometry.boundingSphere) spheres.push(obj.geometry.boundingSphere.radius);
  });
  assert.ok(spheres.every((r) => r < 8), `chunk spheres should stay tight, got ${spheres}`);
});

test('默认切块是 48 米；MeshBasic 远景不按格子拆开', () => {
  assert.equal(ATLAS_CHUNK, 48);
  const root = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: 0xb99a66 });
  for (const x of [0, 2, 80, 82]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.position.set(x, 0, 0);
    root.add(mesh);
  }
  const stats = atlasMergeStatic(root);
  assert.equal(stats.mergedMeshes, 1);
  assert.equal(meshCount(root), 1);
});

test('bakeStaticWorld 可关掉 XZ 切块，留给场景自己裁', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  for (const x of [0, 80]) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat);
    mesh.position.set(x, 0, 0);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  bakeStaticWorld(root, [], { chunkSize: 0 });
  const opaque = [];
  root.traverse((obj) => {
    if (obj.isMesh && String(obj.name).startsWith('atlas:std|opaque')) opaque.push(obj);
  });
  assert.equal(opaque.length, 1);
  assert.equal(opaque[0].userData.staticAtlas, true);
});

test('超大切块的地面盒子会细分成紧包围球的多块', () => {
  const root = new THREE.Group();
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(80, 1, 80),
    new THREE.MeshStandardMaterial({ color: 0xc8ab77 }),
  );
  ground.receiveShadow = true;
  root.add(ground);
  const stats = atlasMergeStatic(root);
  assert.ok(stats.mergedMeshes >= 4, `expected several chunks, got ${stats.mergedMeshes}`);
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    obj.geometry.computeBoundingSphere();
    assert.ok(obj.geometry.boundingSphere.radius < 45, obj.geometry.boundingSphere.radius);
  });
});

test('splitGeometryByChunk 按三角形质心切开', () => {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0, 0, 1, 0, 0, 0, 1, 0,
    80, 0, 0, 81, 0, 0, 80, 1, 0,
  ], 3));
  const split = splitGeometryByChunk(geo, 24);
  assert.equal(split.length, 2);
  for (const part of split) {
    part.computeBoundingSphere();
    assert.ok(part.boundingSphere.radius < 5, part.boundingSphere.radius);
  }
});

test('纹理数组合并把不同颜色的标准材质打进一个网格', () => {
  const root = new THREE.Group();
  for (const color of [0xff0000, 0x00ff00, 0x0000ff, 0xffff00, 0xff00ff]) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color, roughness: 0.4 + color * 0, metalness: 0.1 }),
    );
    mesh.position.x = color % 9;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
  const stats = atlasMergeStatic(root);
  assert.equal(stats.mergedMeshes, 1);
  assert.equal(meshCount(root), 1);
  const merged = root.children.find((obj) => obj.isMesh);
  assert.ok(merged.geometry.getAttribute('texLayer'));
  assert.ok(merged.geometry.getAttribute('color'));
  assert.ok(merged.geometry.getAttribute('matProps'));
  assert.equal(merged.material.map.isDataTexture, true);
  assert.equal(merged.material.map.isDataArrayTexture, undefined);
  assert.equal(merged.material.map.anisotropy, 1);
  assert.equal(merged.material.isMeshBasicMaterial, true);
  assert.equal(merged.material.toneMapped, false);
  assert.equal(merged.receiveShadow, false);
});

test('大块静态不透明图集不收阴影，镂空小物件仍收', () => {
  const root = new THREE.Group();
  const opaque = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ color: 0xc8ab77 }),
  );
  opaque.receiveShadow = true;
  const cut = new THREE.Mesh(
    new THREE.BoxGeometry(),
    new THREE.MeshStandardMaterial({ color: 0x889966, alphaTest: 0.45, transparent: false }),
  );
  cut.receiveShadow = true;
  cut.position.x = 2;
  root.add(opaque, cut);
  atlasMergeStatic(root);
  const meshes = [];
  root.traverse((obj) => { if (obj.isMesh) meshes.push(obj); });
  const op = meshes.find((mesh) => mesh.name.startsWith('atlas:std|opaque'));
  const ct = meshes.find((mesh) => mesh.name.startsWith('atlas:std|cutout'));
  assert.equal(op.receiveShadow, false);
  assert.equal(op.material.isMeshBasicMaterial, true);
  assert.equal(op.material.toneMapped, false);
  assert.equal(ct.receiveShadow, true);
  assert.equal(ct.material.isMeshStandardMaterial, true);
  assert.equal(ct.material.toneMapped, true);
});

test('标准材质与 MeshBasic 远景分成两条管线', () => {
  const root = new THREE.Group();
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: 0x8899aa })));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial({ color: 0x112233 })));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xb99a66 })));
  root.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ color: 0xc4a06e })));
  const stats = atlasMergeStatic(root);
  assert.equal(stats.mergedMeshes, 2);
  assert.equal(meshCount(root), 2);
});

test('角色关节打成一张蒙皮图集网格', () => {
  const root = new THREE.Group();
  const hip = new THREE.Group();
  const chest = new THREE.Group();
  chest.position.y = 1;
  root.add(hip, chest);
  hip.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x334422 })));
  chest.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.4, 0.2), new THREE.MeshStandardMaterial({ color: 0x886644 })));
  const skin = bakeRiggedCharacter(root);
  assert.ok(skin);
  assert.equal(meshCount(root), 1);
  assert.equal(skin.bones.length, 2);
  assert.ok(!skin.mesh.userData.staticAtlas);
  assert.ok(root.children.some((obj) => obj.isMesh && obj.customDepthMaterial));
  assert.equal(skin.mesh.material.side, THREE.FrontSide);
  assert.equal(skin.mesh.material.alphaTest, 0);
  assert.equal(skin.mesh.material.isMeshStandardMaterial, true);
  assert.equal(skin.mesh.material.toneMapped, true);
  assert.ok(String(skin.mesh.name).startsWith('atlas:std|opaque'));
  chest.rotation.z = 0.4;
  skin.update();
});

test('顶点动画网格合并后仍按区间改 Y', () => {
  const root = new THREE.Group();
  const a = new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 2, 2), new THREE.MeshStandardMaterial({
    color: 0xc6b27a,
    side: THREE.DoubleSide,
    alphaTest: 0.45,
  }));
  const b = new THREE.Mesh(new THREE.PlaneGeometry(1, 3, 2, 2), new THREE.MeshStandardMaterial({
    color: 0x889966,
    side: THREE.DoubleSide,
  }));
  a.position.y = 2;
  b.position.x = 3;
  root.add(a, b);
  const animated = [
    { mode: 'tarp', geo: a.geometry, base: Float32Array.from(a.geometry.attributes.position.array) },
    {
      mode: 'cloth',
      geo: b.geometry,
      base: Float32Array.from(b.geometry.attributes.position.array),
      weights: new Float32Array(b.geometry.attributes.position.count).fill(1),
    },
  ];
  bakeVertexAnimated(root, animated);
  assert.equal(meshCount(root), 1);
  assert.ok(!root.children.find((obj) => obj.isMesh).userData.staticAtlas);
  assert.equal(animated[0].geo, animated[1].geo);
  assert.ok(animated[0].count > 0);
  assert.equal(animated[0].offset, 0);
  assert.ok(animated[1].offset >= animated[0].count);
  const pos = animated[0].geo.attributes.position;
  const y0 = pos.getY(animated[0].offset);
  pos.setY(animated[0].offset, animated[0].base[1] + 0.5);
  assert.notEqual(pos.getY(animated[0].offset), y0);
});

test('ySplitAt 把地面上下拆成不同图集切块', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  const up = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  up.position.set(0, 4, 0);
  const down = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  down.position.set(0, -4, 0);
  root.add(up, down);
  const stats = atlasMergeStatic(root, { ySplitAt: 0 });
  assert.equal(stats.mergedMeshes, 2);
  const names = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.userData.atlasMesh) names.push(obj.name);
  });
  assert.ok(names.some((n) => n.endsWith('|u')), names.join(','));
  assert.ok(names.some((n) => n.endsWith('|d')), names.join(','));
});

test('挡住的地下切块会关掉，看得见的上层还在', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  const up = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  up.position.set(0, 4, 0);
  const down = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  down.position.set(0, -4, 0);
  root.add(up, down);
  atlasMergeStatic(root, { ySplitAt: 0 });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 4, 12);
  const wall = { minX: -8, maxX: 8, minZ: -1, maxZ: 1, bottom: -8, top: 1 };
  cullOccludedAtlas(root, camera, [wall]);
  const vis = {};
  root.traverse((obj) => {
    if (obj.isMesh && obj.userData.atlasMesh) vis[obj.name.slice(-1)] = obj.visible;
  });
  assert.equal(vis.u, true);
  assert.equal(vis.d, false);
});

test('跨过 y=0 的墙按平面切开，不是按质心整块归类', () => {
  const geo = new THREE.BoxGeometry(2, 10, 2).toNonIndexed();
  const { below, above } = splitGeometryByYPlane(geo, 0);
  assert.ok(below);
  assert.ok(above);
  below.computeBoundingBox();
  above.computeBoundingBox();
  assert.ok(below.boundingBox.max.y <= 1e-4, below.boundingBox.max.y);
  assert.ok(above.boundingBox.min.y >= -1e-4, above.boundingBox.min.y);
});

test('顶点数很多的大地面仍按质心进 XZ 格，不会整块粘在中心格', () => {
  const root = new THREE.Group();
  const ground = new THREE.Mesh(
    new THREE.BoxGeometry(80, 0.4, 80, 20, 1, 20),
    new THREE.MeshStandardMaterial({ color: 0xc8ab77 }),
  );
  root.add(ground);
  const stats = atlasMergeStatic(root, { chunkSize: 16, ySplitPlane: true });
  assert.ok(stats.mergedMeshes >= 8, `expected many 16m chunks, got ${stats.mergedMeshes}`);
});

test('挡住的上层切块会关掉；整块埋进实心的上层外墙保留', () => {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc8ab77 });
  const near = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  near.position.set(0, 4, 0);
  const far = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat);
  far.position.set(0, 4, -20);
  root.add(near, far);
  atlasMergeStatic(root, { ySplitAt: 0, chunkSize: 16, ySplitPlane: true });
  const camera = new THREE.PerspectiveCamera();
  camera.position.set(0, 4, 12);
  const wall = { minX: -8, maxX: 8, minZ: -8, maxZ: -4, bottom: 0, top: 8 };
  cullOccludedAtlas(root, camera, [wall], { includeUp: true });
  const vis = {};
  root.traverse((obj) => {
    if (obj.isMesh && obj.userData.atlasMesh && obj.name.includes('|u')) {
      vis[obj.name] = obj.visible;
    }
  });
  const names = Object.keys(vis);
  assert.ok(names.some((n) => vis[n] === true), names.join(','));
  assert.ok(names.some((n) => vis[n] === false), names.join(','));

  const buried = new THREE.Group();
  const inside = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), mat.clone());
  inside.position.set(0, 4, 0);
  buried.add(inside);
  atlasMergeStatic(buried, { ySplitAt: 0 });
  const volume = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, bottom: 0, top: 8 };
  const cam2 = new THREE.PerspectiveCamera();
  cam2.position.set(20, 4, 20);
  cullOccludedAtlas(buried, cam2, [volume], { includeUp: true });
  let kept = false;
  buried.traverse((obj) => {
    if (obj.isMesh && obj.userData.atlasMesh && obj.name.includes('|u')) kept = obj.visible;
  });
  assert.equal(kept, true);
});
