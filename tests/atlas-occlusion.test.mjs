import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cullOccludedAtlas } from '../src/shared/atlasOcclusion.js';

function rayAabb(ox, oy, oz, dx, dy, dz, maxT, box) {
  let tmin = 0; let tmax = maxT;
  for (const [o, d, min, max] of [[ox, dx, box.minX, box.maxX], [oz, dz, box.minZ, box.maxZ], [oy, dy, Number.isFinite(box.bottom) ? box.bottom : -1e6, Number.isFinite(box.top) ? box.top : 1e6]]) {
    if (d !== 0) {
      let t0 = (min - o) / d; let t1 = (max - o) / d;
      if (t0 > t1) [t0, t1] = [t1, t0];
      tmin = Math.max(tmin, t0); tmax = Math.min(tmax, t1);
      if (tmin > tmax) return -1;
    } else if (o < min || o > max) return -1;
  }
  return tmin >= 0 ? tmin : (tmax >= 0 ? 0 : -1);
}

function legacyCull(root, camera, solids, { includeUp = false } = {}) {
  let hidden = 0;
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    const name = obj.name || '';
    const isDown = name.includes('|d'); const isUp = name.includes('|u');
    if (!isDown && !(includeUp && isUp)) return;
    const bb = obj.geometry.boundingBox;
    if (!bb) return;
    const { x: ox, y: oy, z: oz } = camera.position;
    if (ox >= bb.min.x && ox <= bb.max.x && oy >= bb.min.y && oy <= bb.max.y && oz >= bb.min.z && oz <= bb.max.z) { obj.visible = true; return; }
    const cx = (bb.min.x + bb.max.x) / 2; const cy = (bb.min.y + bb.max.y) / 2; const cz = (bb.min.z + bb.max.z) / 2;
    const points = [[bb.min.x, bb.min.y, bb.min.z], [bb.max.x, bb.min.y, bb.min.z], [bb.min.x, bb.max.y, bb.min.z], [bb.max.x, bb.max.y, bb.min.z], [bb.min.x, bb.min.y, bb.max.z], [bb.max.x, bb.min.y, bb.max.z], [bb.min.x, bb.max.y, bb.max.z], [bb.max.x, bb.max.y, bb.max.z], [cx, cy, cz]];
    let occluded = true; let tested = 0;
    for (const [px, py, pz] of points) {
      let inside = false;
      for (const box of solids) {
        if (px < box.minX || px > box.maxX || pz < box.minZ || pz > box.maxZ) continue;
        const lo = Number.isFinite(box.bottom) ? box.bottom : -1e6; const hi = Number.isFinite(box.top) ? box.top : 1e6;
        if (py >= lo && py <= hi) { inside = true; break; }
      }
      if (inside) continue;
      tested += 1;
      const dx = px - ox; const dy = py - oy; const dz = pz - oz; const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.4) { occluded = false; break; }
      const maxT = dist - 0.2; const inv = 1 / dist;
      let blocked = false;
      for (const box of solids) { const t = rayAabb(ox, oy, oz, dx * inv, dy * inv, dz * inv, maxT, box); if (t >= 0 && t < maxT) { blocked = true; break; } }
      if (!blocked) { occluded = false; break; }
    }
    if (!isDown && tested === 0) occluded = false;
    obj.visible = !occluded;
    if (occluded) hidden += 1;
  });
  return hidden;
}

function sceneFixture() {
  const root = new THREE.Group();
  for (let i = 0; i < 120; i += 1) {
    const geometry = new THREE.BoxGeometry(3, 2, 3);
    geometry.computeBoundingBox();
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    mesh.name = `atlas:${i % 3 ? 'opaque|d' : 'opaque|u'}:${i}`;
    mesh.userData.atlasMesh = true;
    mesh.position.set((i % 12) * 5 - 28, i % 2 ? -6 : 3, Math.floor(i / 12) * 5 - 24);
    mesh.geometry.boundingBox.translate(mesh.position);
    root.add(mesh);
  }
  return root;
}

test('多视点裁剪结果与原算法一致，并响应 solids 修改', () => {
  const fast = sceneFixture(); const reference = sceneFixture();
  const solids = [
    { minX: -40, maxX: 0, minZ: -40, maxZ: 40, bottom: -12, top: 1 },
    { minX: 1, maxX: 40, minZ: -10, maxZ: 8, bottom: -10, top: 12 },
    { minX: -8, maxX: 9, minZ: 4, maxZ: 20, bottom: -10, top: 16 },
  ];
  const camera = new THREE.PerspectiveCamera();
  for (const [x, y, z] of [[-30, 2, -30], [0, 4, 0], [24, 8, 16], [-10, -6, 25], [42, 3, 32], [0, -9, 0]]) {
    camera.position.set(x, y, z);
    const expected = legacyCull(reference, camera, solids, { includeUp: true });
    assert.equal(cullOccludedAtlas(fast, camera, solids, { includeUp: true }), expected);
    const expectedVisible = []; const actualVisible = [];
    reference.traverse((o) => { if (o.isMesh) expectedVisible.push(o.visible); });
    fast.traverse((o) => { if (o.isMesh) actualVisible.push(o.visible); });
    assert.deepEqual(actualVisible, expectedVisible);
  }
  solids[0].top = 20;
  const expected = legacyCull(reference, camera, solids, { includeUp: true });
  assert.equal(cullOccludedAtlas(fast, camera, solids, { includeUp: true }), expected);
});

test('静止相机复用裁剪结果且返回隐藏块数量', () => {
  const root = sceneFixture();
  const solids = [{ minX: -50, maxX: 50, minZ: -50, maxZ: 50, bottom: -20, top: 20 }];
  const camera = new THREE.PerspectiveCamera(); camera.position.set(100, 30, 100);
  const first = cullOccludedAtlas(root, camera, solids, { includeUp: true });
  const expectedVisible = root.children.map((mesh) => mesh.visible);
  for (const mesh of root.children) mesh.visible = !mesh.visible;
  assert.equal(cullOccludedAtlas(root, camera, solids, { includeUp: true }), first);
  assert.deepEqual(root.children.map((mesh) => mesh.visible), expectedVisible);
});
