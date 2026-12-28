import * as THREE from 'three';
import { viewMesh, leatherMap, clothMap, remember } from './resources.js';
import { pointHand } from './hands.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';

// 截面按腕部到指尖排列，各项是毫米单位的 z、半宽、半厚、中心 x / y。
// 用同一圈顶点接合两段，手背的起伏直接长在掌面上。
function loft(rows, sides = 24, sculpt) {
  const positions = [], uv = [], indices = [];
  for (const [j, [z, w, h, cx = 0, cy = 0]] of rows.entries()) {
    for (let i = 0; i < sides; i++) {
      const a = i * 2 * Math.PI / sides;
      const x = Math.cos(a), y = Math.sin(a);
      const p = [cx + w * x, cy + h * y, z];
      if (sculpt) sculpt(p, x, y);
      positions.push(...p);
      uv.push((x + 1) / 2, j / (rows.length - 1));
      if (!j) continue;
      const left = (j - 1) * sides + i;
      const right = (j - 1) * sides + (i + 1) % sides;
      indices.push(left, right, left + sides, right, right + sides, left + sides);
    }
  }
  const end = (rows.length - 1) * sides;
  for (let i = 1; i < sides - 1; i++) indices.push(0, i + 1, i, end, end + i, end + i + 1);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.scale(0.001, 0.001, 0.001);
  geo.computeVertexNormals();
  return geo;
}

function digit(root, material, x, y, z, radius, lengths) {
  const joints = [];
  for (const [i, len] of lengths.entries()) {
    const joint = new THREE.Group();
    if (i) joint.position.z = lengths[i - 1] / 1000;
    else joint.position.set(x, y, z).multiplyScalar(0.001);
    (joints.at(-1) ?? root).add(joint);
    const r = radius * (1 - i * 0.075);
    const last = i === lengths.length - 1;
    const mesh = viewMesh(loft([
      [-0.76*r, 0.49*r, 0.45*r], [-0.37*r, 0.88*r, 0.82*r], [0, r, r],
      [0.32*len, 0.97*r, 0.93*r], [0.67*len, 0.94*r, 0.91*r],
      [0.82*len, 0.91*r, 0.89*r], [len, 0.86*r, 0.85*r],
      [len + 0.45*r, 0.72*r, 0.68*r], [len + 0.8*r, 0.31*r, 0.27*r],
    ], 16), material);
    if (last) mesh.scale.z = 0.86;
    joint.add(mesh);
    joints.push(joint);
  }
  return joints;
}

// 让掌根沿小指侧偏转，指根和握点保持原位。腕带、缝线和袖口共用同一个腕轴。
function shapeWrist(group) {
  const wrist = new THREE.Group();
  wrist.name = 'butterfly-wrist';
  wrist.rotation.set(0.14, 0.35, 0);
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  for (const mesh of group.children) {
    const { position, normal } = mesh.geometry.attributes;
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i);
      q.identity().slerp(wrist.quaternion, 1 - THREE.MathUtils.smoothstep(p.z, -0.027, 0.016));
      p.applyQuaternion(q).toArray(position.array, i * 3);
      p.fromBufferAttribute(normal, i).applyQuaternion(q).toArray(normal.array, i * 3);
    }
  }
  group.add(wrist);
  return wrist;
}

function addSleeve(wrist, material) {
  const arm = new THREE.Group();
  arm.name = 'butterfly-forearm';
  arm.position.z = -0.051;
  wrist.add(arm);
  const rows = [[-600,64,60],[-155,53,49],[-98,46,43],[-78,48,44],[-68,45,40],
    [-57,46,41],[-47,43,38],[-36,42,37],[-26,43,38],[-19,43,38],[-14,41,36],
    [-10,38,32],[-7,35,29],[-3,34,26],[3,32,23]];
  const sides = 24;
  const geo = loft(rows, sides);
  arm.add(viewMesh(geo, material));
  const { position, normal } = geo.attributes;
  const rest = position.clone(), normals = normal.clone();
  const axis = new THREE.Vector3(0, 0, -1);
  const p = new THREE.Vector3();
  const q = new THREE.Quaternion();
  const weights = rows.map(([z]) => THREE.MathUtils.smoothstep(z, -68, -7));

  function aimSleeve(elbow) {
    const direction = wrist.worldToLocal(p.copy(elbow)).sub(arm.position).normalize();
    // 沿最短方向弯腕，避免用固定向上轴引入额外的袖筒自转。
    q.setFromUnitVectors(axis, direction);
    arm.quaternion.identity().rotateTowards(q, 0.56);
    // 靠腕带的一圈抵消前臂旋转，袖筒其余截面逐渐跟随肘部。
    for (let j = rows.length - 1; weights[j] > 0; j--) {
      q.identity().slerp(arm.quaternion, weights[j]).invert();
      for (let i = j * sides; i < (j + 1) * sides; i++) {
        p.fromBufferAttribute(rest, i).applyQuaternion(q).toArray(position.array, 3 * i);
        p.fromBufferAttribute(normals, i).applyQuaternion(q).toArray(normal.array, 3 * i);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }
  return { arm, aimSleeve };
}

export function createButterflyGloves(knifeView) {
  const hide = new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.54 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: 0.59 });
  const seam = new THREE.MeshStandardMaterial({ color: 0x887863, roughness: 0.82 });
  const weave = new THREE.MeshStandardMaterial({ map: clothMap, color: 0xb7ada3, roughness: 0.85 });
  const sleeve = new THREE.MeshStandardMaterial({ map: clothMap, color: 0x77818b, roughness: 0.92 });

  function glove(sign) {
    const group = new THREE.Group();
    const palm = loft([
      [-64, 26, 18], [-53, 30, 20], [-39, 31, 19], [-29, 33, 19],
      [-18, 39, 19, sign*2], [-8, 43, 19, sign*2], [4, 45, 20, sign*2],
      [14, 45, 20], [23, 44, 20], [31, 43, 20], [38, 42, 19, 0, 1],
      [44, 41, 17, 0, 3], [49, 39, 13, 0, 5], [53, 35, 7, 0, 7], [54, 30, 2, 0, 8],
    ], 64, (p, x, y) => {
      const t = THREE.MathUtils.smoothstep(p[2], 4, 48);
      // 小指侧收短，指根之间略陷，掌心稍扁。
      p[2] -= t * (7 * x * x - 3 * x * sign);
      p[1] += y * x * x * 10;
      if (y > 0) {
        const ridge = 0.5 - 0.5 * Math.cos(p[0] * Math.PI / 10);
        p[1] += t * (ridge * 3 - 1) * Math.min(1, y * 2);
        p[2] += t * (ridge - 0.5) * 1.6;
      }
    });
    group.add(viewMesh(palm, hide));
    // 缝边直接沿掌面截面取点，不额外叠一层硬护板。
    const surface = palm.getAttribute('position');
    const seamPoint = (row, i) => new THREE.Vector3().fromBufferAttribute(surface, row * 64 + i);
    const path = [];
    for (let i = 4; i <= 28; i++) {
      const q = (i - 16) / 12;
      path.push(seamPoint(7, i).lerp(seamPoint(6, i), q * q));
    }
    const piping = new THREE.CatmullRomCurve3(path);
    group.add(viewMesh(new THREE.TubeGeometry(piping, 32, 0.00085, 6), trim));
    for (let i = 0; i < 18; i++) {
      const t = (i + 0.5) / 18;
      const stitch = viewMesh(new THREE.BoxGeometry(0.0027, 0.00052, 0.00055), seam);
      piping.getPointAt(t, stitch.position);
      stitch.position.z -= 0.0025;
      stitch.position.y += 0.0003;
      stitch.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), piping.getTangentAt(t));
      group.add(stitch);
    }
    // 环绕手腕的收口与两道窄滚边。缝线沿腕带曲面排布。
    group.add(viewMesh(loft([[-52,33,24],[-49,35,25],[-31,36,23],[-28,35,22]]), weave));
    for (const z of [-50, -30]) {
      const h = z === -50 ? 25 : 23;
      group.add(viewMesh(loft([[z-2,35,h],[z-1,36.5,h+1],[z+1,36.5,h+1],[z+2,35,h]]), trim));
      for (let i = -8; i <= 8; i++) {
        const a = i * 0.146;
        const stitch = viewMesh(new THREE.BoxGeometry(0.0028, 0.0007, 0.00065), seam);
        stitch.position.set(35.7 * Math.sin(a), (h + 0.15) * Math.cos(a), z === -50 ? -46 : -34).multiplyScalar(0.001);
        stitch.rotation.z = -Math.atan2(h * Math.sin(a), 35.7 * Math.cos(a));
        group.add(stitch);
      }
    }
    // 从掌根向拇指过渡的鱼际。
    const thenar = viewMesh(loft([[-25,6,6],[-15,15,11],[-2,18,12],[12,15,10],[24,8,5]]), hide);
    thenar.position.set(sign * 0.024, -0.01, 0);
    thenar.rotation.y = sign * 0.35;
    group.add(thenar);
    mergeStaticMeshes(group, { direct: true });
    const wrist = sign === 1 ? shapeWrist(group) : null;
    const fingers = [
      digit(group, hide, -30*sign, 6, 43, 9.3, [28,20,15]),
      digit(group, hide, -10*sign, 8, 46, 10.3, [32,23,17]),
      digit(group, hide, 10*sign, 8, 47, 10.6, [33,24,17]),
      digit(group, hide, 30*sign, 7, 43, 10, [30,22,16]),
    ];
    const thumb = digit(group, hide, 32*sign, -7, -4, 12, [28,22]);

    if (wrist) return { group, fingers, thumb, ...addSleeve(wrist, sleeve) };
    // 左手保持张开，袖筒随手一起撤下。
    const arm = new THREE.Group();
    arm.position.set(0, 0, -0.055);
    arm.add(viewMesh(loft([[-600,64,60],[-155,53,49],[-96,47,43],[-76,49,44],
      [-65,46,41],[-58,47,42],[-40,43,38],[-27,44,39],[-17,39,35],[-9,34,30],[-3,30,25]]), sleeve));
    arm.add(viewMesh(loft([[-18,39,35],[-15,40,36],[-10,39,34],[-6,37,31],[0,34,27],[6,30,23]]), trim));
    group.add(arm);
    return { group, fingers, thumb, arm };
  }

  const knifeHand = glove(1);
  knifeView.add(knifeHand.group);
  knifeHand.group.scale.setScalar(1.22);
  knifeHand.group.position.set(0.034, -0.024, 0);
  pointHand(knifeHand.group, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
  knifeHand.wristAxis = new THREE.Vector3(0, 0, 1)
    .applyQuaternion(knifeHand.arm.parent.quaternion).applyQuaternion(knifeHand.group.quaternion);
  remember(knifeHand.group);
  const knifeOff = new THREE.Group();
  const offHand = glove(-1);
  knifeOff.add(offHand.group);
  offHand.group.position.set(0.031, -0.027, -0.05);
  pointHand(offHand.group, new THREE.Vector3(0.38, 0.37, -0.86), new THREE.Vector3(-0.2, 0.82, 0.55));
  offHand.group.scale.setScalar(1.14);
  offHand.arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1),
    new THREE.Vector3(-0.87, -0.27, 0.43).normalize().applyQuaternion(offHand.group.quaternion.clone().invert()));
  return { knifeHand, knifeOff, knifeArm: knifeHand.arm, offHand };
}
