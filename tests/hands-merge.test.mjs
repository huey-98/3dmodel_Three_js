import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { setupWorldTestEnvironment } from './helpers/worldTestSetup.mjs';

setupWorldTestEnvironment();
const { buildHand, sharedHandGeometries } = await import('../src/shared/weapons/hands.js');

// 改动前的参考实现：每个关节 pivot 下放独立的 knuckle / seg / cap 三个网格。
function refAddFinger(parent, x, y, z, lengths, width, mat) {
  const joints = [];
  let prev = null;
  let prevLen = 0;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i];
    const pivot = new THREE.Group();
    if (i === 0) pivot.position.set(x, y, z);
    else pivot.position.z = prevLen;
    (prev || parent).add(pivot);
    if (i === 0) {
      const knuckle = new THREE.Mesh(new THREE.SphereGeometry(width * 0.56, 8, 6), mat);
      pivot.add(knuckle);
    }
    const seg = new THREE.Mesh(new RoundedBoxGeometry(width * 1.12, width, len, 1, width * 0.32), mat);
    seg.position.z = len * 0.46;
    pivot.add(seg);
    const cap = new THREE.Mesh(new THREE.SphereGeometry(width * 0.46, 8, 6), mat);
    cap.scale.z = 0.75;
    cap.position.z = len * 0.9;
    pivot.add(cap);
    joints.push(pivot);
    prev = pivot;
    prevLen = len;
  }
  return joints;
}

function refBuildHand(side, mat) {
  const s = side === 'right' ? 1 : -1;
  const root = new THREE.Group();
  const fingers = [
    { x: 0.032, z: 0.05, w: 0.015, lens: [0.03, 0.022, 0.016] },
    { x: 0.011, z: 0.056, w: 0.016, lens: [0.034, 0.024, 0.018] },
    { x: -0.011, z: 0.052, w: 0.015, lens: [0.032, 0.022, 0.016] },
    { x: -0.031, z: 0.044, w: 0.013, lens: [0.026, 0.018, 0.014] },
  ].map((spec) => refAddFinger(root, spec.x * s, 0.01, spec.z, spec.lens, spec.w, mat));
  const thumb = refAddFinger(root, -0.04 * s, -0.006, 0.014, [0.028, 0.022], 0.018, mat);
  function pose({ curl = 0.72, trigger = 0, thumbCurl = 0.5, index = null, tuck = 0 }) {
    fingers.forEach((joints, i) => {
      const pinky = i === 0;
      let c = curl + (pinky ? 0.08 : 0);
      if (i === 3 && index != null) c = index + trigger * 0.75;
      joints[0].rotation.x = 0.12 + c * 1.05;
      joints[1].rotation.x = 0.16 + c * 0.95;
      joints[2].rotation.x = 0.1 + c * 0.62;
    });
    thumb[0].rotation.set(0.12 + thumbCurl * 0.65, (tuck - 0.65) * s, 0.4 * s);
    thumb[1].rotation.y = tuck * 0.62 * s;
    thumb[1].rotation.x = 0.18 + thumbCurl * 0.75;
  }
  pose({});
  return { group: root, pose, fingers, thumb };
}

function collectTriangles(joints) {
  const tris = [];
  const normalMatrix = new THREE.Matrix3();
  for (const joint of joints) {
    for (const mesh of joint.children) {
      if (!mesh.isMesh) continue;
      const geo = mesh.geometry;
      const pos = geo.getAttribute('position');
      const nor = geo.getAttribute('normal');
      const index = geo.index;
      const count = index ? index.count : pos.count;
      normalMatrix.getNormalMatrix(mesh.matrixWorld);
      for (let i = 0; i < count; i += 3) {
        const tri = { p: [], n: [] };
        for (let k = 0; k < 3; k++) {
          const vi = index ? index.getX(i + k) : i + k;
          tri.p.push(new THREE.Vector3().fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld));
          tri.n.push(new THREE.Vector3().fromBufferAttribute(nor, vi).applyMatrix3(normalMatrix).normalize());
        }
        tris.push(tri);
      }
    }
  }
  return tris;
}

function compareHands(actual, ref, label) {
  const actualJoints = [...actual.fingers.flat(), ...actual.thumb];
  const refJoints = [...ref.fingers.flat(), ...ref.thumb];
  assert.equal(actualJoints.length, refJoints.length, `${label}: 关节数量`);
  for (let i = 0; i < actualJoints.length; i++) {
    assert.equal(actualJoints[i].children.filter((c) => c.isMesh).length, 1, `${label}: 每个 pivot 仅 1 个 Mesh`);
  }
  const a = collectTriangles(actualJoints);
  const b = collectTriangles(refJoints);
  assert.equal(a.length, b.length, `${label}: 三角形总数`);
  let maxPos = 0;
  let maxAngle = 0;
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < 3; k++) {
      maxPos = Math.max(maxPos, a[i].p[k].distanceTo(b[i].p[k]));
      const an = a[i].n[k];
      const bn = b[i].n[k];
      const angle = Math.atan2(new THREE.Vector3().crossVectors(an, bn).length(), an.dot(bn));
      maxAngle = Math.max(maxAngle, THREE.MathUtils.radToDeg(angle));
    }
  }
  assert.ok(maxPos < 1e-6, `${label}: 顶点最大误差 ${maxPos}`);
  assert.ok(maxAngle < 1e-3, `${label}: 法线最大夹角 ${maxAngle} 度`);
  return { count: a.length, maxPos, maxAngle };
}

test('合并后的手指与原始参考实现在各姿态下世界空间顶点与法线等价', () => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x444444 });
  const poses = [
    {},
    { curl: 0, trigger: 0, thumbCurl: 0, index: 0, tuck: 0 },
    { curl: 1, trigger: 0.8, thumbCurl: 0.1, tuck: 0.3 },
    { curl: 0.5, trigger: 0.8, thumbCurl: 0.9, index: 0.3, tuck: 1 },
    { curl: 0.44, trigger: 1, thumbCurl: 0.58, index: 0.14, tuck: 0.78 },
  ];
  let worstPos = 0;
  let worstAngle = 0;
  let checked = 0;
  for (const side of ['left', 'right']) {
    for (const softGlove of [false, true]) {
      const actual = buildHand(mat, mat, side, softGlove);
      const ref = refBuildHand(side, mat);
      for (const pose of poses) {
        actual.pose(pose);
        ref.pose(pose);
        actual.group.updateMatrixWorld(true);
        ref.group.updateMatrixWorld(true);
        const label = `${side}/${softGlove}/${JSON.stringify(pose)}`;
        const result = compareHands(actual, ref, label);
        worstPos = Math.max(worstPos, result.maxPos);
        worstAngle = Math.max(worstAngle, result.maxAngle);
        checked += 1;
      }
    }
  }
  assert.equal(checked, 20);
  assert.ok(worstPos < 1e-6);
  assert.ok(worstAngle < 1e-3);
});

test('关节接口、层级与位置保持原样', () => {
  const mat = new THREE.MeshStandardMaterial({ color: 0x444444 });
  for (const side of ['left', 'right']) {
    const s = side === 'right' ? 1 : -1;
    const hand = buildHand(mat, mat, side, true);
    assert.equal(hand.group.isGroup, true);
    assert.equal(hand.fingers.length, 4);
    assert.equal(hand.thumb.length, 2);
    assert.equal(hand.indexJoint, hand.fingers[3][1]);
    const specs = [
      { x: 0.032, z: 0.05, lens: [0.03, 0.022, 0.016] },
      { x: 0.011, z: 0.056, lens: [0.034, 0.024, 0.018] },
      { x: -0.011, z: 0.052, lens: [0.032, 0.022, 0.016] },
      { x: -0.031, z: 0.044, lens: [0.026, 0.018, 0.014] },
    ];
    hand.fingers.forEach((joints, i) => {
      assert.equal(joints.length, 3);
      assert.equal(joints[0].parent, hand.group);
      assert.deepEqual(joints[0].position.toArray(), [specs[i].x * s, 0.01, specs[i].z]);
      for (let j = 1; j < joints.length; j++) {
        assert.equal(joints[j].parent, joints[j - 1]);
        assert.deepEqual(joints[j].position.toArray(), [0, 0, specs[i].lens[j - 1]]);
      }
    });
    assert.equal(hand.thumb[0].parent, hand.group);
    assert.deepEqual(hand.thumb[0].position.toArray(), [-0.04 * s, -0.006, 0.014]);
    assert.equal(hand.thumb[1].parent, hand.thumb[0]);
    assert.deepEqual(hand.thumb[1].position.toArray(), [0, 0, 0.028]);
  }
});

test('每手 16 个 Mesh，关节共享缓存几何，全部关闭视锥剔除与射线检测', () => {
  const leather = new THREE.MeshStandardMaterial({ color: 0x444444 });
  const cloth = new THREE.MeshStandardMaterial({ color: 0x596069 });
  const handA = buildHand(leather, cloth, 'left', true);
  const handB = buildHand(leather, cloth, 'left', true);
  let meshes = 0;
  const geos = new Set();
  for (const hand of [handA, handB]) {
    hand.group.traverse((obj) => {
      if (!obj.isMesh) return;
      meshes += 1;
      assert.equal(obj.frustumCulled, false);
      assert.notEqual(obj.raycast, THREE.Mesh.prototype.raycast);
      if (obj.parent.isGroup && obj.parent !== hand.group) {
        geos.add(obj.geometry);
        assert.ok(sharedHandGeometries.has(obj.geometry));
      }
    });
  }
  assert.equal(meshes / 2, 16);
  const rootMeshes = handA.group.children.filter((c) => c.isMesh);
  assert.equal(rootMeshes.length, 2, '手掌合批 2 个 Mesh');
  assert.equal(rootMeshes[0].frustumCulled, false);
  assert.notEqual(rootMeshes[0].raycast, THREE.Mesh.prototype.raycast);
  const jointMeshes = handA.fingers.flat().concat(handA.thumb).map((joint) => joint.children.filter((c) => c.isMesh));
  assert.ok(jointMeshes.every((list) => list.length === 1));
  assert.equal(handA.fingers[0][0].children[0].geometry, handB.fingers[0][0].children[0].geometry);
  assert.equal(handA.thumb[0].children[0].geometry, handB.thumb[0].children[0].geometry);
  assert.ok(sharedHandGeometries.size > 0);
  assert.equal(sharedHandGeometries.size, geos.size, '每个缓存键只生成一份共享几何');
});
