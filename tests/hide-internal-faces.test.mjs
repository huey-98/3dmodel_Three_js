import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stripInternalBoxFaces } from '../src/scenes/dust2/world/hideInternalFaces.js';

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

test('转过的门扇不参与剥离，避免半开扇 AABB 误删', () => {
  const wall = boxMesh(8, 4, 1, 0, 0, 0);
  const door = boxMesh(2, 4, 0.3, 1, 0, 1);
  door.rotation.y = 0.5;
  const before = triCount(door);
  stripInternalBoxFaces([wall, door]);
  assert.equal(triCount(door), before);
  assert.equal(triCount(wall), 12);
});
