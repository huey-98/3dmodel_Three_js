import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';
import { viewMesh, remember, leatherMap, clothMap } from './resources.js';
import { buildHand, pointHand, addArm } from './hands.js';

// 枪口朝局部 +Z。活动组件单独成组，以便换弹和扳机动画沿用现有控制器。
export function createFirearm(id) {
  if (!['ak47', 'glock', 'deagle'].includes(id)) throw new Error(`Unknown firearm: ${id}`);
  const rifle = id === 'ak47';
  const heavy = id === 'deagle';
  const view = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: heavy ? 0xc6cdd2 : 0x666e72, metalness: 0.12, roughness: 0.58 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x41464a, metalness: 0.08, roughness: 0.72 });
  const edge = new THREE.MeshStandardMaterial({ color: heavy ? 0xe0e4e6 : 0x929b9e, metalness: 0.08, roughness: 0.55 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x44484a, roughness: 0.78, metalness: 0.08 });
  const textures = [];
  let woodMap;
  if (rifle) {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 128;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#a96837'; ctx.fillRect(0, 0, 256, 128);
    for (let i = 0; i < 42; i++) {
      const y = (i * 29) % 128;
      ctx.strokeStyle = i % 3 ? 'rgba(69,31,12,0.22)' : 'rgba(242,174,97,0.24)';
      ctx.lineWidth = i % 4 === 0 ? 2 : 1;
      ctx.beginPath(); ctx.moveTo(0, y);
      ctx.bezierCurveTo(70, y + (i % 7) - 3, 166, y - (i % 9) + 4, 256, y + (i % 5) - 2);
      ctx.stroke();
    }
    woodMap = new THREE.CanvasTexture(canvas);
    woodMap.colorSpace = THREE.SRGBColorSpace;
    textures.push(woodMap);
  }
  const wood = new THREE.MeshStandardMaterial({ map: woodMap || null, color: 0xffffff, roughness: 0.8 });
  const leather = new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.52, metalness: 0.04 });
  const cloth = new THREE.MeshStandardMaterial({ map: clothMap, roughness: 0.88 });
  const sleeve = new THREE.MeshStandardMaterial({ map: clothMap, color: 0x77818b, roughness: 0.92 });
  const box = (parent, mat, size, pos, rx = 0, rz = 0) => {
    const mesh = viewMesh(new THREE.BoxGeometry(...size), mat);
    mesh.position.set(...pos); mesh.rotation.set(rx, 0, rz); parent.add(mesh); return mesh;
  };
  const bevel = (parent, mat, size, pos, radius = 0.004) => {
    const mesh = viewMesh(new RoundedBoxGeometry(...size, 2, radius), mat);
    mesh.position.set(...pos); parent.add(mesh); return mesh;
  };
  const tube = (parent, mat, radius, length, pos) => {
    const mesh = viewMesh(new THREE.CylinderGeometry(radius, radius, length, 10), mat);
    mesh.rotation.x = Math.PI / 2; mesh.position.set(...pos); parent.add(mesh); return mesh;
  };
  const group = (parent, pos) => { const g = new THREE.Group(); g.position.set(...pos); parent.add(g); return remember(g); };
  let moving, trigger, mag, muzzle, right, left, arm;
  if (rifle) {
    box(view, wood, [0.043, 0.07, 0.21], [0, 0.015, -0.25], -0.08);
    box(view, dark, [0.046, 0.076, 0.012], [0, 0.012, -0.355]);
    bevel(view, metal, [0.052, 0.064, 0.20], [0, 0.018, -0.045], 0.004);
    bevel(view, edge, [0.046, 0.022, 0.19], [0, 0.06, -0.04], 0.005);
    box(view, metal, [0.043, 0.014, 0.18], [0, 0.061, -0.04]);
    box(view, dark, [0.053, 0.008, 0.055], [0, 0.025, 0.063]);
    box(view, dark, [0.052, 0.041, 0.038], [0, 0.02, 0.082]);
    box(view, dark, [0.004, 0.029, 0.12], [-0.027, 0.025, -0.04]);
    box(view, metal, [0.004, 0.008, 0.08], [-0.03, 0.035, -0.03]);
    box(view, wood, [0.034, 0.1, 0.038], [0, -0.06, -0.095], 0.22);
    box(view, dark, [0.012, 0.005, 0.078], [0, -0.041, -0.025]);
    box(view, dark, [0.012, 0.027, 0.005], [0, -0.026, 0.013]);
    trigger = group(view, [0, -0.012, -0.036]);
    box(trigger, dark, [0.007, 0.025, 0.008], [0, -0.01, 0]);
    moving = group(view, [0.027, 0.05, 0.008]);
    box(moving, dark, [0.018, 0.008, 0.03], [0, 0, 0]);
    box(moving, metal, [0.009, 0.012, 0.012], [0.012, 0.004, -0.008]);
    mag = group(view, [0, -0.012, 0.06]);
    // 一整块圆滑弧形截面，避免分段盒子在轮廓上露出锯齿。
    const shape = new THREE.Shape();
    shape.moveTo(0.036, 0.0); shape.lineTo(-0.036, 0.0);
    shape.bezierCurveTo(-0.036, -0.05, -0.046, -0.115, -0.078, -0.17);
    shape.lineTo(-0.014, -0.183);
    shape.bezierCurveTo(0.013, -0.125, 0.03, -0.06, 0.036, 0);
    const magGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.03, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.002, bevelThickness: 0.002, curveSegments: 16 });
    magGeo.rotateY(Math.PI / 2); magGeo.translate(-0.015, 0, 0);
    mag.add(viewMesh(magGeo, dark));
    for (const x of [-0.016, 0.016]) {
      box(mag, metal, [0.002, 0.12, 0.003], [x, -0.084, 0.025], -0.22);
    }
    bevel(view, wood, [0.054, 0.05, 0.22], [0, 0.018, 0.20], 0.005);
    bevel(view, wood, [0.038, 0.026, 0.20], [0, 0.064, 0.19], 0.004);
    box(view, metal, [0.055, 0.054, 0.025], [0, 0.02, 0.095]);
    // 机匣铆钉、保险拨片和侧面轮廓线。
    for (const x of [-0.027, 0.027]) {
      for (const z of [-0.12, -0.07, 0.02, 0.065]) {
        const rivet = viewMesh(new THREE.SphereGeometry(0.003, 8, 6), edge);
        rivet.position.set(x, 0.016, z); rivet.scale.x = 0.35; view.add(rivet);
      }
      box(view, dark, [0.002, 0.006, 0.10], [x, 0.039, -0.025]);
    }
    box(view, edge, [0.003, 0.006, 0.064], [0.028, 0.029, -0.018], -0.12);
    box(view, dark, [0.003, 0.017, 0.047], [0.0275, 0.053, 0.014]);
    box(view, dark, [0.058, 0.054, 0.012], [0, 0.018, 0.31]);
    tube(view, metal, 0.009, 0.39, [0, 0.032, 0.39]);
    tube(view, dark, 0.007, 0.25, [0, 0.07, 0.27]);
    box(view, metal, [0.028, 0.052, 0.025], [0, 0.052, 0.38]);
    box(view, dark, [0.025, 0.036, 0.014], [0, 0.057, 0.51]);
    for (const x of [-0.012, 0.012]) box(view, dark, [0.004, 0.025, 0.012], [x, 0.082, 0.51]);
    box(view, dark, [0.004, 0.02, 0.009], [0, 0.086, 0.51]);
    box(view, dark, [0.026, 0.008, 0.026], [0, 0.072, -0.005]);
    box(view, metal, [0.023, 0.006, 0.018], [0, 0.078, -0.005]);
    tube(view, dark, 0.013, 0.045, [0, 0.032, 0.605]);
    muzzle = group(view, [0, 0.032, 0.628]);
    right = buildHand(leather, cloth, 'left', true); left = buildHand(leather, cloth, 'right', true);
    view.add(right.group, left.group);
    right.group.position.set(-0.025, -0.056, -0.135);
    pointHand(right.group, new THREE.Vector3(0.07, -0.17, 1), new THREE.Vector3(-1, 0.07, 0.1));
    arm = addArm(right.group, sleeve, new THREE.Vector3(-0.56, -0.42, -0.62), 0.44); remember(right.group);
    left.group.position.set(0, -0.038, 0.22);
    pointHand(left.group, new THREE.Vector3(0.04, 0.4, 1), new THREE.Vector3(-0.2, -0.7, -0.6));
    addArm(left.group, sleeve, new THREE.Vector3(0.86, -0.39, -0.66), 0.54); remember(left.group);
  } else {
    const front = heavy ? 0.19 : 0.13;
    moving = group(view, [0, 0, 0]);
    if (heavy) {
      // 上部两侧为真实斜面，沿整段套筒延伸至枪口。
      const profile = new THREE.Shape();
      profile.moveTo(-0.0225, 0.0295); profile.lineTo(0.0225, 0.0295);
      profile.lineTo(0.0225, 0.064); profile.lineTo(0.015, 0.0745);
      profile.lineTo(-0.015, 0.0745); profile.lineTo(-0.0225, 0.064); profile.closePath();
      const slideGeo = new THREE.ExtrudeGeometry(profile, { depth: front + 0.06, bevelEnabled: false });
      slideGeo.translate(0, 0, -0.06); moving.add(viewMesh(slideGeo, metal));
    } else {
      bevel(moving, metal, [0.035, 0.035, front + 0.06], [0, 0.052, (front - 0.06) / 2], 0.003);
    }
    for (const x of [-1, 1]) {
      box(moving, edge, [0.002, 0.003, front + 0.03], [x * (heavy ? 0.021 : 0.016), heavy ? 0.069 : 0.066, (front - 0.06) / 2]);
      box(moving, dark, [0.0015, 0.012, 0.045], [x * (heavy ? 0.023 : 0.018), 0.053, 0.035]);
      box(moving, edge, [0.002, 0.002, 0.038], [x * (heavy ? 0.023 : 0.018), 0.059, 0.035]);
    }
    if (heavy) box(moving, edge, [0.022, 0.002, 0.21], [0, 0.075, 0.055]);
    for (let i = 0; i < (heavy ? 7 : 5); i++) {
      box(moving, dark, [heavy ? 0.046 : 0.036, 0.023, 0.002], [0, 0.052, -0.046 + i * 0.006], -0.22);
    }
    box(moving, dark, [0.013, 0.009, 0.012], [0, heavy ? 0.079 : 0.073, -0.045]);
    box(moving, dark, [0.008, 0.009, 0.009], [0, heavy ? 0.079 : 0.073, front - 0.018]);
    if (heavy) tube(moving, edge, 0.014, 0.004, [0, 0.052, front + 0.002]);
    tube(moving, dark, heavy ? 0.008 : 0.007, 0.002, [0, 0.052, front + (heavy ? 0.0045 : 0.001)]);
    bevel(view, heavy ? metal : polymer, [heavy ? 0.04 : 0.032, 0.039, front + 0.025], [0, 0.018, (front - 0.025) / 2], 0.003);
    box(view, edge, [0.002, 0.004, 0.065], [heavy ? 0.021 : 0.017, 0.018, 0.035]);
    box(view, polymer, [heavy ? 0.036 : 0.03, 0.105, 0.043], [0, -0.047, -0.03], 0.2);
    for (let i = 0; i < 4; i++) for (const x of [-0.019, 0.019]) {
      if (heavy) box(view, dark, [0.002, 0.004, 0.032], [x, -0.036 - i * 0.012, -0.03]);
    }
    box(view, dark, [0.012, 0.006, 0.062], [0, -0.03, 0.018]);
    box(view, dark, [0.012, 0.028, 0.006], [0, -0.015, 0.047]);
    trigger = group(view, [0, 0, 0.02]);
    box(trigger, dark, [0.006, 0.025, 0.008], [0, -0.01, 0]);
    mag = group(view, [0, -0.07, -0.02]);
    box(mag, dark, [0.026, 0.085, 0.032], [0, 0, 0]);
    box(mag, polymer, [0.033, 0.008, 0.043], [0, -0.044, 0]);
    muzzle = group(view, [0, 0.052, front + (heavy ? 0.006 : 0.002)]);
    right = buildHand(leather, cloth, 'left', true); left = buildHand(leather, cloth, 'right', true);
    view.add(right.group, left.group);
    right.group.position.set(-0.03, -0.048, -0.06);
    pointHand(right.group, new THREE.Vector3(0.06, -0.08, 1), new THREE.Vector3(-1, 0.04, 0.02));
    arm = addArm(right.group, sleeve, new THREE.Vector3(-0.7, -0.48, -0.64), 0.44); remember(right.group);
    left.group.position.set(0.035, -0.051, -0.03);
    pointHand(left.group, new THREE.Vector3(-0.13, 0.26, 1), new THREE.Vector3(1, 0.06, -0.25));
    addArm(left.group, sleeve, new THREE.Vector3(0.84, -0.75, -0.6)); remember(left.group);
  }
  for (const part of [view, moving, mag]) {
    mergeStaticMeshes(part, { direct: true });
    for (const child of part.children) if (child.isMesh) { child.frustumCulled = false; child.raycast = () => {}; }
  }
  return rifle
    ? { rifleView: view, rifleBolt: moving, rifleTrigger: trigger, rifleMag: mag, rifleMuzzle: muzzle, rifleRight: right, rifleLeft: left, rifleArm: arm, textures }
    : { pistolView: view, pistolSlide: moving, pistolTrigger: trigger, pistolMag: mag, pistolMuzzle: muzzle, pistolHand: right, pistolSupport: left, pistolArm: arm, textures };
}
