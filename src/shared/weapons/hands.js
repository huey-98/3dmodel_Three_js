import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { remember, viewMesh } from './resources.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';

// 手部近景建造器：手掌、手指关节、指向姿态与小臂。
export const sharedHandGeometries = new Set();

// 每个关节 pivot 下原本有 2–3 个共享同一变换与材质的子网格，烘焙成一份几何后按参数缓存。
const fingerGeometryCache = new Map();

function fingerGeometry(hasKnuckle, width, len) {
  const key = `${hasKnuckle ? 1 : 0}:${width}:${len}`;
  const cached = fingerGeometryCache.get(key);
  if (cached) return cached;

  const parts = [];
  const add = (geo, matrix) => {
    const flat = geo.index ? geo.toNonIndexed() : geo;
    if (flat !== geo) geo.dispose();
    if (matrix) flat.applyMatrix4(matrix);
    parts.push(flat);
  };
  if (hasKnuckle) add(new THREE.SphereGeometry(width * 0.56, 8, 6), null);
  add(
    new RoundedBoxGeometry(width * 1.12, width, len, 1, width * 0.32),
    new THREE.Matrix4().makeTranslation(0, 0, len * 0.46),
  );
  add(
    new THREE.SphereGeometry(width * 0.46, 8, 6),
    new THREE.Matrix4().makeTranslation(0, 0, len * 0.9).multiply(new THREE.Matrix4().makeScale(1, 1, 0.75)),
  );
  const merged = mergeGeometries(parts, false);
  for (const geo of parts) geo.dispose();
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  sharedHandGeometries.add(merged);
  fingerGeometryCache.set(key, merged);
  return merged;
}

export function addFinger(parent, x, y, z, lengths, width, mat) {
  const joints = [];
  let prev = null;
  let prevLen = 0;
  for (let i = 0; i < lengths.length; i++) {
    const len = lengths[i];
    const pivot = new THREE.Group();
    if (i === 0) pivot.position.set(x, y, z);
    else pivot.position.z = prevLen;
    (prev || parent).add(pivot);
    pivot.add(viewMesh(fingerGeometry(i === 0, width, len), mat));
    joints.push(pivot);
    prev = pivot;
    prevLen = len;
  }
  return joints;
}

// 手掌朝局部 -Y，手指朝局部 +Z。side 决定拇指在哪一侧。
export function buildHand(leather, cloth, side, softGlove = false) {
  const pad = (w, h, d, r) => softGlove
    ? new RoundedBoxGeometry(w, h, d, 1, r)
    : new THREE.BoxGeometry(w, h, d);
  const s = side === 'right' ? 1 : -1;
  const root = new THREE.Group();
  const palm = viewMesh(pad(0.086, 0.03, 0.09, 0.009), leather);
  palm.position.set(0, 0, 0.012);
  root.add(palm);
  const heel = viewMesh(pad(0.078, 0.034, 0.034, 0.008), leather);
  heel.position.set(0, -0.002, -0.036);
  root.add(heel);
  const cuff = viewMesh(pad(0.072, 0.04, 0.028, 0.008), cloth);
  cuff.position.set(0, -0.004, -0.055);
  root.add(cuff);

  // 手背分段护垫贴合掌面，只与固定的掌、腕合批，保留每根手指的屈伸关节。
  const panel = viewMesh(pad(0.074, 0.008, 0.049, 0.004), cloth);
  panel.position.set(0, 0.014, 0.009);
  root.add(panel);
  for (let i = 0; i < 4; i++) {
    const guard = viewMesh(new THREE.SphereGeometry(0.011, 10, 6), leather);
    guard.scale.set(0.95, 0.87, 1.47);
    guard.position.set((i - 1.5) * 0.02, 0.016, 0.04 - Math.abs(i - 1.5) * 0.004);
    root.add(guard);
  }
  mergeStaticMeshes(root, { direct: true });

  const fingers = [
    { x: 0.032, z: 0.05, w: 0.015, lens: [0.03, 0.022, 0.016] },
    { x: 0.011, z: 0.056, w: 0.016, lens: [0.034, 0.024, 0.018] },
    { x: -0.011, z: 0.052, w: 0.015, lens: [0.032, 0.022, 0.016] },
    { x: -0.031, z: 0.044, w: 0.013, lens: [0.026, 0.018, 0.014] },
  ].map((spec) => addFinger(root, spec.x * s, 0.01, spec.z, spec.lens, spec.w, leather));

  const thumb = addFinger(root, -0.04 * s, -0.006, 0.014, [0.028, 0.022], 0.018, leather);
  // 手掌合批出的网格是新 Mesh，和关节内共用缓存的网格一样关掉视锥剔除与射线检测。
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    obj.raycast = () => {};
  });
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
  return { group: root, pose, indexJoint: fingers[3][1], fingers, thumb };
}

// 手指沿 fingerDir，手背沿 backDir。两者不必正交，手背会投到手指的垂直面上。
export function pointHand(group, fingerDir, backDir) {
  const z = fingerDir.clone().normalize();
  const y = backDir.clone().addScaledVector(z, -backDir.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
}

// 前臂从手腕沿 away 延伸。away 在手的父级空间里，朝向画面下方，这样手臂留在画面里。
export function addArm(hand, cloth, away, length = 0.32) {
  const arm = new THREE.Group();
  arm.position.set(0, 0, -0.062);
  // 袖筒略向肘部放宽，近端插进袖口，转动时手腕也不会断开。
  const sleeveGeo = new THREE.CylinderGeometry(0.043, 0.066, length, 12);
  sleeveGeo.rotateX(Math.PI / 2);
  sleeveGeo.scale(1.1, 0.82, 1);
  const forearm = viewMesh(sleeveGeo, cloth);
  forearm.position.set(0, 0, -length / 2);
  arm.add(forearm);

  hand.add(arm);
  const z = away.clone().negate().normalize();
  const up = Math.abs(z.y) > 0.82 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const y = up.clone().addScaledVector(z, -up.dot(z)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z).normalize();
  const parentQ = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  arm.quaternion.copy(hand.quaternion).invert().multiply(parentQ);
  return arm;
}

// 两把步枪的扳机位置相同，副手锚点按各自护木调整。握点都在枪身局部空间。
export function buildRifleHands(view, leather, cloth, sleeve, foregrip) {
  const rifleRight = buildHand(leather, cloth, 'left', true);
  const rifleLeft = buildHand(leather, cloth, 'right', true);
  const right = rifleRight.group;
  const left = rifleLeft.group;
  right.name = 'rifle-trigger-hand';
  left.name = 'rifle-support-hand';
  view.add(right, left);

  right.position.set(-0.029, -0.061, -0.143);
  pointHand(right, new THREE.Vector3(0.08, -0.18, 1), new THREE.Vector3(-1, -0.08, 0.06));
  const rifleArm = addArm(right, sleeve, new THREE.Vector3(-0.36, -0.44, -0.81), 0.44);

  left.position.set(0.023, -0.037, foregrip);
  pointHand(left, new THREE.Vector3(-0.56, 0.14, 0.82), new THREE.Vector3(0.63, -0.76, 0.15));
  addArm(left, sleeve, new THREE.Vector3(0.44, -0.48, -0.76), 0.54);
  remember(left);

  // 中指、无名指和小指逐级扣住握把，食指单独随扳机屈伸。
  for (let i = 0; i < 3; i++) {
    const [base, middle, tip] = rifleRight.fingers[i];
    base.rotation.set(0.88 - i * 0.1, 0.1 - i * 0.05, 0);
    middle.rotation.x = 1.02 - i * 0.08;
    tip.rotation.x = 0.66 - i * 0.07;
  }
  const [index, indexMiddle, indexTip] = rifleRight.fingers[3];
  index.position.x += 0.007;
  index.position.z += 0.009;
  index.rotation.set(0.16, 0.20, 0);
  rifleRight.thumb[0].rotation.set(0.92, -0.44, -0.18);
  rifleRight.thumb[1].rotation.set(0.7, -0.25, 0);

  // 左掌托住护木，四指从底部向上扣，拇指沿近侧贴住护木。
  for (let i = 0; i < 3; i++) {
    const [base, middle, tip] = rifleLeft.fingers[i];
    base.rotation.set(0.71 - i * 0.085, (i - 1.5) * 0.045, 0);
    middle.rotation.x = 1.02 - i * 0.1;
    tip.rotation.x = 0.74 - i * 0.11;
  }
  const [supportIndex, supportMiddle, supportTip] = rifleLeft.fingers[3];
  supportIndex.rotation.set(0.12, 0.63, 0);
  supportMiddle.rotation.x = 0.51;
  supportTip.rotation.x = 0.65;
  const [thumbBase, thumbTip] = rifleLeft.thumb;
  thumbBase.rotation.set(0.36, -0.72, 0.26);
  thumbTip.rotation.set(0.46, -0.15, 0);

  function poseRifleHands(trigger, bolt) {
    indexMiddle.rotation.x = 0.31 + trigger * 0.22;
    indexTip.rotation.x = 0.45 + trigger * 0.29;
    thumbBase.rotation.x = 0.36 + bolt * 0.18;
  }

  poseRifleHands(0, 0);
  return { rifleRight, rifleLeft, rifleArm, poseRifleHands };
}
