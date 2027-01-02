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

test('跨负坐标格线的接缝保留接触容差，真实缝隙不剥面', () => {
  for (const [gap, triangles] of [[0.000005, 10], [0.00002, 12]]) {
    const left = boxMesh(4, 4, 4, -10 - gap, 0, -8);
    const right = boxMesh(4, 4, 4, -6, 0, -8);
    stripInternalBoxFaces([left, right]);
    assert.equal(triCount(left), triangles);
    assert.equal(triCount(right), triangles);
  }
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

test('大地面压在楼底下的部分丢掉，四周露出来的边还在', () => {
  const ground = boxMesh(20, 0.4, 20, 0, 0, 0);
  const building = boxMesh(8, 8, 8, 0, 4.2, 0);
  stripInternalBoxFaces([ground, building]);
  assert.equal(ground.visible, true);
  const pos = ground.geometry.getAttribute('position');
  let topArea = 0;
  for (let i = 0; i + 2 < pos.count; i += 3) {
    const y0 = pos.getY(i);
    const y1 = pos.getY(i + 1);
    const y2 = pos.getY(i + 2);
    if (y0 < 0.1 || y1 < 0.1 || y2 < 0.1) continue;
    const abx = pos.getX(i + 1) - pos.getX(i);
    const abz = pos.getZ(i + 1) - pos.getZ(i);
    const acx = pos.getX(i + 2) - pos.getX(i);
    const acz = pos.getZ(i + 2) - pos.getZ(i);
    topArea += Math.abs(abx * acz - acx * abz) / 2;
  }
  // 20 米地面切成 5×5 格；只有正中 4×4 格完整落在 8×8 楼体底面内。
  assert.equal(topArea, 384);
});

test('同平面上分离的面保持原样，局部重叠仍裁剪并插值 UV', () => {
  const left = boxMesh(4, 2, 4, 0, 0, 0);
  const overlap = boxMesh(4, 2, 4, 2, 0, 0);
  const far = boxMesh(4, 2, 4, 20, 0, 0);
  const farPosition = Array.from(far.geometry.attributes.position.array);
  const farUv = Array.from(far.geometry.attributes.uv.array);
  stripInternalBoxFaces([left, overlap, far]);
  assert.equal(far.geometry.type, 'BoxGeometry');
  assert.deepEqual(Array.from(far.geometry.attributes.position.array), farPosition);
  assert.deepEqual(Array.from(far.geometry.attributes.uv.array), farUv);
  const pos = left.geometry.attributes.position;
  const uv = left.geometry.attributes.uv;
  assert.ok(pos.count > 0 && uv.count === pos.count);
  assert.ok(Array.from(uv.array).every(Number.isFinite));
  let topArea = 0;
  for (let i = 0; i < pos.count; i += 3) {
    if (pos.getY(i) !== 1 || pos.getY(i + 1) !== 1 || pos.getY(i + 2) !== 1) continue;
    topArea += Math.abs((pos.getX(i + 1) - pos.getX(i)) * (pos.getZ(i + 2) - pos.getZ(i))
      - (pos.getZ(i + 1) - pos.getZ(i)) * (pos.getX(i + 2) - pos.getX(i))) / 2;
  }
  assert.equal(topArea, 8);
  let cutVertices = 0;
  for (let i = 0; i < pos.count; i += 1) {
    if (pos.getY(i) !== 1 || Math.abs(pos.getX(i)) > 1e-6) continue;
    assert.ok(Math.abs(uv.getX(i) - 0.5) < 1e-6);
    cutVertices += 1;
  }
  assert.ok(cutVertices > 0);
});
