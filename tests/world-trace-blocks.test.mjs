import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorldTrace } from '../src/shared/worldTrace.js';
import { atlasMergeStatic } from '../src/shared/atlasMerge.js';

function reference(root, origin, direction, reach, options = {}) {
  const { near = 0, endMargin = 0, requireFace = false, flipNormal = false } = options;
  const ray = new THREE.Raycaster(origin, direction, 0, reach);
  for (const hit of ray.intersectObject(root, true)) {
    if (!hit.object.visible || hit.distance <= near
      || (endMargin > 0 && hit.distance >= reach - endMargin) || (requireFace && !hit.face)) continue;
    const normal = hit.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize() : direction.clone().negate();
    if (flipNormal && normal.dot(direction) > 0) normal.negate();
    return { distance: hit.distance, point: hit.point.clone(), normal };
  }
  return null;
}

function compare(trace, root) {
  for (let i = 0; i < 150; i++) {
    const origin = new THREE.Vector3((i % 15 - 7) * .7, 8, (Math.floor(i / 15) - 5) * .8);
    const direction = new THREE.Vector3(.03, -1, .02).normalize();
    for (const options of [{}, { near: 8, endMargin: .1, requireFace: true, flipNormal: true }]) {
      const a = trace(origin, direction, 20, options);
      const b = reference(root, origin, direction, 20, options);
      assert.equal(Boolean(a), Boolean(b));
      if (a) {
        assert.ok(Math.abs(a.distance - b.distance) < 1e-8);
        assert.ok(a.point.distanceTo(b.point) < 1e-8);
        assert.ok(a.normal.distanceTo(b.normal) < 1e-8);
      }
    }
  }
}

test('静态分块与原射线在变换、材质、范围和子节点变化后相同', () => {
  const root = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(12, 12, 12, 12).toNonIndexed();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
  mesh.userData.staticAtlas = true;
  mesh.rotation.x = -Math.PI / 2;
  mesh.scale.set(1.1, .8, 1);
  root.add(mesh);
  const child = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mesh.material);
  child.position.z = 1;
  mesh.add(child);
  root.updateMatrixWorld(true);
  const trace = createWorldTrace(root);
  compare(trace, root);
  mesh.position.x = 1;
  root.updateMatrixWorld(true);
  compare(trace, root);
  mesh.visible = false;
  compare(trace, root);
  mesh.visible = true;
  mesh.layers.set(2);
  compare(trace, root);
  mesh.layers.set(0);
  mesh.material = new THREE.MeshBasicMaterial({ side: THREE.FrontSide });
  compare(trace, root);
  geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, i) => i));
  compare(trace, root);
  geometry.setIndex(null);
  geometry.setDrawRange(0, 30);
  compare(trace, root);
  geometry.setDrawRange(0, Infinity);
  geometry.attributes.position.needsUpdate = true;
  compare(trace, root);
});

test('自定义 raycast 的停止递归语义与 Three.js 相同', () => {
  const root = new THREE.Group();
  const stop = new THREE.Group();
  stop.raycast = () => false;
  stop.add(new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()));
  root.add(stop);
  root.updateMatrixWorld(true);
  const origin = new THREE.Vector3(0, 0, 5);
  const dir = new THREE.Vector3(0, 0, -1);
  assert.equal(createWorldTrace(root)(origin, dir, 10), reference(root, origin, dir, 10));
});

test('多组静态三角形在棱边、射程端点和近端过滤后仍按原顺序命中', () => {
  const root = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  for (let i = 0; i < 11; i++) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), material);
    box.position.z = -4 * i;
    root.add(box);
  }
  atlasMergeStatic(root, { chunkSize: 0 });
  root.updateMatrixWorld(true);
  const mesh = root.children.find((obj) => obj.isMesh);
  const trace = createWorldTrace(root);
  const direction = new THREE.Vector3(0, 0, -1);
  for (const x of [0, 1, 1 + 1e-8]) {
    const origin = new THREE.Vector3(x, 0, 3);
    for (const [reach, options] of [[2, {}], [2, { endMargin: 0.02 }], [50, { near: 40, flipNormal: true }]]) {
      assert.deepEqual(trace(origin, direction, reach, options), reference(root, origin, direction, reach, options));
    }
  }
  assert.deepEqual(mesh.geometry.drawRange, { start: 0, count: Infinity });
});
