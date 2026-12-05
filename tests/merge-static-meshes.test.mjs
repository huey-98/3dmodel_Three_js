import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  SHADOW_PROXY_LAYER,
  bakeStaticWorld,
  buildShadowProxy,
  freezeStaticMatrices,
  mergeStaticMeshes,
} from '../src/shared/mergeStaticMeshes.js';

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

test('阴影代理合并投射体并关掉原网格的 castShadow', () => {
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
  bakeStaticWorld(root);
  const proxy = root.getObjectByName('shadowProxy');
  assert.ok(proxy);
  assert.equal(proxy.layers.mask, 1 << SHADOW_PROXY_LAYER);
  assert.equal(proxy.castShadow, true);
  let casters = 0;
  root.traverse((obj) => {
    if (obj.isMesh && obj.castShadow) casters += 1;
  });
  assert.equal(casters, 1);
  assert.equal(meshCount(root), 3);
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

test('buildShadowProxy 少于两个投射体时不创建', () => {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial());
  mesh.castShadow = true;
  root.add(mesh);
  assert.equal(buildShadowProxy(root), null);
});
