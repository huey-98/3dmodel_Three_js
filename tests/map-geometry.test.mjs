import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { stripInternalBoxFaces } from '../src/shared/hideInternalFaces.js';

function topFaceArea(mesh, y) {
  const p = mesh.geometry.getAttribute('position');
  const index = mesh.geometry.index;
  const count = index ? index.count : p.count;
  let area = 0;
  for (let i = 0; i + 2 < count; i += 3) {
    const ia = index ? index.getX(i) : i;
    const ib = index ? index.getX(i + 1) : i + 1;
    const ic = index ? index.getX(i + 2) : i + 2;
    if ([ia, ib, ic].some((v) => Math.abs(mesh.position.y + p.getY(v) - y) >= 1e-5)) continue;
    const a = new THREE.Vector3(p.getX(ia), p.getY(ia), p.getZ(ia));
    const b = new THREE.Vector3(p.getX(ib), p.getY(ib), p.getZ(ib));
    const c = new THREE.Vector3(p.getX(ic), p.getY(ic), p.getZ(ic));
    area += b.sub(a).cross(c.sub(a)).length() / 2;
  }
  return area;
}

test('large slab keeps top triangles outside a small pillar footprint', () => {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(12, 1, 12), new THREE.MeshBasicMaterial());
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(2, 3, 2), new THREE.MeshBasicMaterial());
  pillar.position.y = 2;
  stripInternalBoxFaces([slab, pillar]);
  assert.equal(topFaceArea(slab, 0.5), 144, 'the pillar covers neither triangle of the central 4 m tile completely');
});

test('an air gap does not count as face coverage', () => {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 8), new THREE.MeshBasicMaterial());
  const wall = new THREE.Mesh(new THREE.BoxGeometry(8, 2, 8), new THREE.MeshBasicMaterial());
  wall.position.y = 1.54; // The old 8 cm probe crossed a 4 cm air gap.
  stripInternalBoxFaces([slab, wall]);
  assert.equal(topFaceArea(slab, 0.5), 64);
});

test('a transparent box cannot remove the floor underneath it', () => {
  const slab = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.4 }));
  glass.position.y = 1;
  stripInternalBoxFaces([slab, glass]);
  assert.equal(topFaceArea(slab, 0.5), 16);
});
