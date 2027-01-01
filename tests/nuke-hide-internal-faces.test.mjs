import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stripInternalBoxFaces } from '../src/scenes/nuke/world/hideInternalFaces.js';

function boxMesh(w, h, d, x, y, z) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d));
  mesh.position.set(x, y, z);
  return mesh;
}

function triCount(mesh) {
  const geo = mesh.geometry;
  if (!mesh.visible) return 0;
  return geo.index ? geo.index.count / 3 : geo.getAttribute('position').count / 3;
}

test('完全埋进大盒子的小盒子不再画', () => {
  const outer = boxMesh(10, 10, 10, 0, 0, 0);
  const inner = boxMesh(2, 2, 2, 0, 0, 0);
  stripInternalBoxFaces([outer, inner]);
  assert.equal(inner.visible, false);
  assert.equal(triCount(outer), 12);
});

test('两只并排盒子丢掉贴在一起的内墙', () => {
  const left = boxMesh(4, 4, 4, -2, 0, 0);
  const right = boxMesh(4, 4, 4, 2, 0, 0);
  stripInternalBoxFaces([left, right]);
  assert.equal(left.visible, true);
  assert.equal(right.visible, true);
  assert.equal(triCount(left), 10);
  assert.equal(triCount(right), 10);
});

test('转过的盒子不参与剥离，避免旋转 AABB 误删', () => {
  const wall = boxMesh(8, 4, 1, 0, 0, 0);
  const door = boxMesh(2, 4, 0.3, 1, 0, 1);
  door.rotation.y = 0.5;
  const before = triCount(door);
  stripInternalBoxFaces([wall, door]);
  assert.equal(triCount(door), before);
  assert.equal(triCount(wall), 12);
});

test('同向共面重叠只保留后创建的盒子，不重复画同一平面', () => {
  const a = boxMesh(10, 4, 0.6, 0, 2, 0.3);
  const b = boxMesh(0.6, 4, 6, -4.7, 2, 3);
  stripInternalBoxFaces([a, b]);
  const pos = a.geometry.getAttribute('position');
  let area = 0;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const zs = [pos.getZ(i), pos.getZ(i + 1), pos.getZ(i + 2)];
    if (zs.some((z) => Math.abs(z + 0.3) > 1e-5)) continue;
    const ax = pos.getX(i + 1) - pos.getX(i);
    const ay = pos.getY(i + 1) - pos.getY(i);
    const bx = pos.getX(i + 2) - pos.getX(i);
    const by = pos.getY(i + 2) - pos.getY(i);
    area += Math.abs(ax * by - ay * bx) / 2;
  }
  // A 北面原有 10×4，拐角 0.6×4 交给 B，只剩 9.4×4。
  assert.ok(Math.abs(area - 37.6) < 1e-4);
  const bPos = b.geometry.getAttribute('position');
  assert.ok([...bPos.array].every(Number.isFinite));
});

test('完全重合的两只盒子只保留一只', () => {
  const first = boxMesh(2, 2, 2, 0, 1, 0);
  const second = boxMesh(2, 2, 2, 0, 1, 0);
  stripInternalBoxFaces([first, second]);
  assert.equal(first.visible, false);
  assert.equal(triCount(second), 12);
});
