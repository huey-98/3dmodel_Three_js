import * as THREE from 'three';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';
import { viewMesh, remember, leatherMap, clothMap } from './resources.js';
import { block, collar, pistolDetails, pistolGrip, stamp, stud, suppressor } from './finish.js';
import { buildHand, pointHand, addArm } from './hands.js';
import { karambitBladeGeo, karambitSpineGeo, karambitEdgeGeo, karambitHandleGeo, karambitRingCenter } from './knifeMotion.js';
import { RIFLE_MUZZLE_Z, PISTOL_MUZZLE_Z, KNIFE_SCALE } from './constants.js';

// 三把武器的近景几何：M4A1、USP、爪子刀与枪口闪光灯光源。
export function createWeaponViews({ scene }) {
  const rifleView = new THREE.Group();
  const pistolView = new THREE.Group();
  const knifeView = new THREE.Group();
  const textures = [];

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x4f5b6a, metalness: 0.57, roughness: 0.32 });
  const slideMetal = new THREE.MeshStandardMaterial({ color: 0xc5ccd4, metalness: 0.72, roughness: 0.26 });
  const gunDark = new THREE.MeshStandardMaterial({ color: 0x252c36, metalness: 0.46, roughness: 0.46 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.08, roughness: 0.62 });
  const bodyGray = new THREE.MeshStandardMaterial({ color: 0x56616c, metalness: 0.32, roughness: 0.68 });
  const skinOrange = new THREE.MeshStandardMaterial({ color: 0xff6600, metalness: 0.42, roughness: 0.38 });
  const emblemRed = new THREE.MeshStandardMaterial({
    color: 0xc41e24,
    metalness: 0.2,
    roughness: 0.5,
    emissive: 0x8a1018,
    emissiveIntensity: 0.28,
  });
  const blued = new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.8, roughness: 0.34 });
  const magSteel = new THREE.MeshStandardMaterial({ color: 0x4a525c, metalness: 0.62, roughness: 0.38 });
  const bladeSteel = new THREE.MeshStandardMaterial({ color: 0x899aaf, metalness: 0.65, roughness: 0.36 });
  const bladeEdge = new THREE.MeshStandardMaterial({ color: 0xeef2f6, metalness: 0.35, roughness: 0.2 });
  const leather = new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.52, metalness: 0.04 });
  const cloth = new THREE.MeshStandardMaterial({ map: clothMap, roughness: 0.88, metalness: 0 });
  const sleeve = new THREE.MeshStandardMaterial({ map: clothMap, color: 0x77818b, roughness: 0.92, metalness: 0 });

  const part = (parent, geo, mat, x, y, z, rx = 0, rz = 0) => {
    const mesh = viewMesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.rotation.x = rx;
    mesh.rotation.z = rz;
    parent.add(mesh);
    return mesh;
  };
  const axle = (parent, radius, length, mat, x, y, z) => {
    const mesh = viewMesh(new THREE.CylinderGeometry(radius, radius, length, 8), mat);
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  };

  // M4A1-S 造型：提把、消音器，枪管/缓冲管/扳机/拉机柄为橙色。+Z 朝枪口。
  // 后托贴腮板与缓冲管共用机匣的合批，托底保留橡胶防滑齿。
  collar(rifleView, skinOrange, 12, 135, 24, -185);
  for (const z of [-145, -206]) collar(rifleView, gunMetal, 15, 9, 24, z);
  block(rifleView, polymer, 42, 49, 123, 0, 35, -258, 8);
  block(rifleView, gunDark, 45, 92, 15, 0, 7, -322, 5);
  block(rifleView, polymer, 29, 23, 108, 0, -4, -267, 5).rotation.x = -0.46;
  for (const side of [-1, 1]) {
    block(rifleView, gunMetal, 2, 12, 79, side * 21, 34, -258, 1);
    block(rifleView, gunDark, 2, 6, 70, side * 22, 34, -258, 1);
    stud(rifleView, magSteel, 4, 3, side * 21, 34, -210);
  }
  for (let i = 0; i < 8; i++) block(rifleView, polymer, 37, 5, 4, 0, -28 + 10 * i, -330);
  block(rifleView, bodyGray, 46, 56, 190, 0, 12, -40, 4);
  block(rifleView, bodyGray, 42, 34, 200, 0, 50, -30, 5);
  block(rifleView, bodyGray, 46, 52, 100, 0, 22, 90, 3);
  block(rifleView, gunMetal, 50, 8, 100, 0, -3, 90, 2);
  stamp(rifleView, textures, 'M4A1    5.56', 23.3, 17, 91, 63);
  for (const side of [-1, 1]) {
    block(rifleView, gunDark, 2, 19, 80, side * 21, 51, -35, 1);
    block(rifleView, gunMetal, 3, 13, 70, side * 21, 51, -34, 1);
    block(rifleView, magSteel, 1, 2, 65, side * 22.7, 55, -34);
    stud(rifleView, gunMetal, 9, 3, side * 23, 10, -69);
    stud(rifleView, gunDark, 4, 4, side * 23, 10, -69, 6);
    block(rifleView, skinOrange, 4, 5, 24, side * 25, 13, -80, 1).rotation.x = 0.25;
  }
  part(rifleView, new THREE.BoxGeometry(0.006, 0.022, 0.05), gunDark, -0.024, 0.048, 0.02);
  part(rifleView, new THREE.BoxGeometry(0.008, 0.014, 0.034), gunMetal, -0.026, 0.052, -0.04);
  part(rifleView, new THREE.BoxGeometry(0.008, 0.01, 0.018), skinOrange, 0.026, 0.004, -0.04);
  part(rifleView, new THREE.BoxGeometry(0.004, 0.008, 0.17), gunMetal, 0.023, 0.035, -0.037);
  for (const z of [-0.096, 0.035]) axle(rifleView, 0.004, 0.05, blued, 0, 0.017, z);
  part(rifleView, new THREE.BoxGeometry(0.004, 0.014, 0.026), gunDark, -0.026, -0.002, 0.045);
  // 近镜头下让提把中间透出背景，避免右下轮廓读成一整块实心方盒。
  block(rifleView, bodyGray, 34, 55, 19, 0, 91, -108, 3).rotation.x = -0.22;
  block(rifleView, bodyGray, 34, 55, 19, 0, 91, 14, 3).rotation.x = 0.22;
  block(rifleView, bodyGray, 34, 13, 151, 0, 119, -47, 3);
  block(rifleView, gunDark, 14, 2, 134, 0, 125, -45, 1);
  for (const s of [-1, 1]) {
    block(rifleView, gunMetal, 6, 12, 141, 12 * s, 126, -46, 2);
    block(rifleView, gunMetal, 6, 19, 31, 12 * s, 132, -103, 2);
    stud(rifleView, gunDark, 13, 7, s * 19, 103, -107, 24);
    stud(rifleView, magSteel, 10, 4, s * 22, 103, -107, 16);
    stud(rifleView, gunDark, 5, 5, s * 22, 103, -107, 6);
    for (let j = 0; j < 10; j++) {
      const angle = j * Math.PI / 5;
      block(rifleView, polymer, 6, 2, 3.5, s * 19, 103 + 13 * Math.cos(angle), -107 + 13 * Math.sin(angle)).rotation.x = angle;
    }
    block(rifleView, skinOrange, 1, 3, 55, s * 17, 119, -10);
    stud(rifleView, emblemRed, 6, 3, s * 17, 96, 14);
  }
  part(rifleView, new THREE.TorusGeometry(0.007, 0.0025, 8, 24), gunDark, 0, 0.134, -0.101);
  part(rifleView, new THREE.BoxGeometry(0.032, 0.092, 0.038), polymer, 0, -0.058, -0.1, 0.28);
  for (const y of [-0.038, -0.052, -0.066]) {
    part(rifleView, new THREE.BoxGeometry(0.006, 0.006, 0.034), gunDark, 0.017, y, -0.092);
  }
  part(rifleView, new THREE.BoxGeometry(0.044, 0.008, 0.03), gunDark, 0, -0.012, 0.015);
  part(rifleView, new THREE.BoxGeometry(0.042, 0.012, 0.016), gunMetal, 0, 0.018, -0.278);
  const rifleBolt = new THREE.Group();
  rifleBolt.position.set(0, 0.073, -0.06);
  rifleView.add(rifleBolt);
  remember(rifleBolt);
  part(rifleBolt, new THREE.BoxGeometry(0.012, 0.008, 0.034), skinOrange, 0, 0, 0);
  part(rifleBolt, new THREE.BoxGeometry(0.022, 0.012, 0.014), skinOrange, 0, 0.006, -0.012);
  const rifleTrigger = new THREE.Group();
  rifleTrigger.position.set(0, -0.012, -0.036);
  part(rifleView, new THREE.BoxGeometry(0.014, 0.006, 0.09), polymer, 0, -0.043, -0.036);
  part(rifleView, new THREE.BoxGeometry(0.014, 0.034, 0.006), polymer, 0, -0.028, 0.008);
  rifleView.add(rifleTrigger);
  part(rifleTrigger, new THREE.BoxGeometry(0.008, 0.028, 0.01), skinOrange, 0, -0.01, 0);
  const rifleMag = new THREE.Group();
  rifleMag.position.set(0, -0.004, 0.07);
  rifleView.add(rifleMag);
  remember(rifleMag);
  // 弹匣两侧采用同一条弯曲轮廓，消除五节盒子之间的横缝。
  const profile = new THREE.Shape();
  profile.moveTo(-0.038, 0.012);
  profile.quadraticCurveTo(-0.045, -0.067, -0.074, -0.143);
  profile.lineTo(-0.008, -0.16);
  profile.quadraticCurveTo(0.019, -0.081, 0.03, 0.012);
  profile.closePath();
  const shell = new THREE.ExtrudeGeometry(profile, { depth: 0.028, bevelSize: 0.0015,
    bevelThickness: 0.0015, bevelSegments: 2, curveSegments: 12 });
  shell.rotateY(Math.PI / 2);
  shell.translate(-0.014, 0, 0);
  rifleMag.add(viewMesh(shell, magSteel));
  for (const side of [-1, 1]) {
    for (const z of [-0.015, 0.003, 0.021]) {
      const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.0155, -0.01, z),
        new THREE.Vector3(side * 0.0155, -0.078, z + 0.01),
        new THREE.Vector3(side * 0.0155, -0.14 + z * 0.24, z + 0.033));
      rifleMag.add(viewMesh(new THREE.TubeGeometry(line, 12, 0.0022, 8), gunDark));
    }
  }
  block(rifleMag, gunMetal, 36, 9, 72, 0, -152, 41, 2).rotation.x = -0.25;
  part(rifleView, new THREE.BoxGeometry(0.012, 0.052, 0.014), gunMetal, 0, 0.02, 0.138);
  block(rifleView, polymer, 54, 52, 257, 0, 23, 259, 7);
  block(rifleView, gunMetal, 32, 26, 312, 0, 59, 272, 3);
  for (let i = 0; i < 25; i++) block(rifleView, magSteel, 37, 6, 7, 0, 74, 117 + i * 12);
  for (const s of [-1, 1]) {
    block(rifleView, gunMetal, 6, 27, 234, s * 26, 23, 257, 2);
    for (let i = 0; i < 10; i++) {
      block(rifleView, gunDark, 2, 14, 16, s * 29, 23, 159 + 22 * i, 1);
      block(rifleView, gunDark, 2, 9, 15, s * 16, 59, 159 + 22 * i, 1);
    }
    for (const z of [146, 365]) stud(rifleView, magSteel, 3, 4, s * 29, 23, z, 6);
  }
  collar(rifleView, gunMetal, 14, 272, 32, 514);
  for (const z of [394, 427, 589, 622]) collar(rifleView, skinOrange, 15, 8, 32, z);
  block(rifleView, gunMetal, 32, 47, 26, 0, 47, 436, 3);
  block(rifleView, gunMetal, 14, 60, 12, 0, 87, 437, 2);
  block(rifleView, gunMetal, 12, 90, 10, 0, 78, 471, 1).rotation.x = -0.74;
  for (const s of [-1, 1]) block(rifleView, gunDark, 5, 23, 15, s * 10, 121, 437, 1);
  block(rifleView, magSteel, 23, 7, 15, 0, 111, 437, 1);
  block(rifleView, gunDark, 3, 18, 5, 0, 121, 437);
  suppressor(rifleView, gunMetal, gunDark, skinOrange, 32, 642, RIFLE_MUZZLE_Z * 1000, 19);
  const rifleMuzzle = new THREE.Object3D();
  rifleMuzzle.position.set(0, 0.032, RIFLE_MUZZLE_Z);
  rifleView.add(rifleMuzzle);
  const rifleRight = buildHand(leather, cloth, 'left', true);
  const rifleLeft = buildHand(leather, cloth, 'left', true);
  rifleView.add(rifleRight.group, rifleLeft.group);
  rifleRight.group.position.set(-0.025, -0.056, -0.135);
  pointHand(rifleRight.group, new THREE.Vector3(0.07, -0.17, 1), new THREE.Vector3(-1, 0.07, 0.1));
  const rifleArm = addArm(rifleRight.group, sleeve, new THREE.Vector3(-0.56, -0.42, -0.62), 0.44);
  remember(rifleRight.group);
  rifleLeft.group.position.set(0, -0.038, 0.26);
  pointHand(rifleLeft.group, new THREE.Vector3(0.04, 0.4, 1), new THREE.Vector3(-0.2, -0.7, -0.6));
  addArm(rifleLeft.group, sleeve, new THREE.Vector3(0.86, -0.39, -0.66), 0.54);
  remember(rifleLeft.group);

  const pistolSlide = remember(new THREE.Group());
  pistolView.add(pistolSlide);
  block(pistolSlide, slideMetal, 32, 36, 200, 0, 45, 50, 3.5);
  block(pistolSlide, gunMetal, 33, 4, 191, 0, 31, 50, 1);
  pistolDetails('pistol', pistolView, pistolSlide, textures, { dark: gunMetal, edge: blued });
  suppressor(pistolView, slideMetal, gunDark, gunMetal, 41, 150, PISTOL_MUZZLE_Z * 1000, 17.5);
  part(pistolView, new THREE.BoxGeometry(0.014, 0.006, 0.061), polymer, 0, -0.029, 0.017);
  part(pistolView, new THREE.BoxGeometry(0.014, 0.034, 0.006), polymer, 0, -0.014, 0.046);
  block(pistolView, polymer, 30, 30, 205, 0, 14, 42, 3);
  block(pistolView, gunMetal, 27, 6, 78, 0, 1, 100, 1.5);
  for (let i = 0; i < 6; i++) block(pistolView, gunDark, 29, 5, 5, 0, -3, 69 + 12 * i);
  const pistolTrigger = new THREE.Group();
  pistolTrigger.position.set(0, 0.0, 0.02);
  pistolView.add(pistolTrigger);
  part(pistolTrigger, new THREE.BoxGeometry(0.006, 0.026, 0.008), gunDark, 0, -0.01, 0);
  const pistolMag = new THREE.Group();
  pistolMag.position.set(0, -0.062, -0.033);
  pistolView.add(pistolMag);
  remember(pistolMag);
  pistolGrip(pistolView, pistolMag, textures, polymer, magSteel);
  const pistolMuzzle = new THREE.Object3D();
  pistolMuzzle.position.set(0, 0.04, PISTOL_MUZZLE_Z);
  pistolView.add(pistolMuzzle);
  const pistolHand = buildHand(leather, cloth, 'left', true);
  const pistolSupport = buildHand(leather, cloth, 'left', true);
  pistolView.add(pistolHand.group, pistolSupport.group);
  pistolHand.group.position.set(-0.023, -0.048, -0.064);
  pointHand(pistolHand.group, new THREE.Vector3(0.06, -0.08, 1), new THREE.Vector3(-1, 0.04, 0.02));
  const pistolArm = addArm(pistolHand.group, sleeve, new THREE.Vector3(-0.7, -0.48, -0.64), 0.44);
  remember(pistolHand.group);
  pistolSupport.group.position.set(0.038, -0.048, -0.025);
  pointHand(pistolSupport.group, new THREE.Vector3(-0.13, 0.26, 1), new THREE.Vector3(1, 0.06, -0.25));
  addArm(pistolSupport.group, sleeve, new THREE.Vector3(0.84, -0.75, -0.6));
  remember(pistolSupport.group);

  // 爪子刀：弧形刀身 + 弧形握柄 + 柄尾指环。刀身平面是局部 YZ，指环轴线沿 X。
  const knifeParts = new THREE.Group();
  knifeView.add(knifeParts);
  knifeParts.add(viewMesh(karambitBladeGeo(), bladeSteel));
  knifeParts.add(viewMesh(karambitSpineGeo(), gunMetal));
  knifeParts.add(viewMesh(karambitEdgeGeo(), bladeEdge));
  knifeParts.add(viewMesh(karambitHandleGeo(), polymer));
  block(knifeParts, gunMetal, 16, 38, 12, 0, 0, 0, 4).rotation.x = -0.12;
  const bronze = new THREE.MeshStandardMaterial({ color: 0xc19860, roughness: 0.32, metalness: 0.67 });
  for (let i = 0; i < 5; i++) {
    const z = 7 + i * 3;
    block(knifeParts, blued, 4, 2.2, 1.6, 0, 15 - z * z / 155, z, 0.5).rotation.x = z / 90;
  }
  for (const [y, z] of [[0, -8], [-7, -46], [-24, -84]]) {
    stud(knifeParts, bronze, 3.6, 21.6, 0, y, z);
    stud(knifeParts, gunMetal, 2.6, 22, 0, y, z);
    stud(knifeParts, gunDark, 1.6, 22.3, 0, y, z, 6);
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const z = -19 - i * 5.8;
      block(knifeParts, gunDark, 1.3, 9, 2, side * 10, -z * z / 300, z).rotation.x = -0.42;
    }
  }
  const ringGeo = new THREE.TorusGeometry(0.0125, 0.0036, 12, 36);
  ringGeo.rotateY(Math.PI / 2);
  const ring = viewMesh(ringGeo, gunMetal);
  const ringCenter = karambitRingCenter();
  block(knifeParts, gunMetal, 13, 16, 14, 0, -30, -93, 3).rotation.x = -0.62;
  ring.position.set(0, ringCenter.y, ringCenter.z);
  knifeParts.add(ring);
  for (const side of [-1, 1]) {
    const liner = new THREE.TorusGeometry(0.012, 0.00078, 6, 36);
    liner.rotateY(Math.PI / 2);
    part(knifeParts, liner, bronze, side * 0.00335, ringCenter.y, ringCenter.z);
  }
  knifeParts.pivot = ring.position.clone().multiplyScalar(KNIFE_SCALE);
  for (const mesh of knifeParts.children) {
    mesh.position.multiplyScalar(KNIFE_SCALE);
    mesh.scale.setScalar(KNIFE_SCALE);
  }
  // 手与刀的组节点固定相对姿态，食指侧留出环形轮廓。
  const knifeHand = buildHand(leather, cloth, 'left', true);
  knifeView.add(knifeHand.group);
  // 手背朝镜头，手指沿画面左上方向收拢。
  knifeHand.group.scale.setScalar(1.32);
  knifeHand.group.position.set(0.033, 0.03, -0.075);
  pointHand(knifeHand.group, new THREE.Vector3(-0.32, -1, -0.28), new THREE.Vector3(1, 0, 0));
  remember(knifeHand.group);
  // 前臂的朝向每帧在 createCarbine 里按视空间重算，这里只负责建出几何。
  const knifeArm = addArm(knifeHand.group, sleeve, new THREE.Vector3(0, 0, 1), 0.6);

  // 左手：张开放在画面左下方、手背朝镜头，五指自然微弯，只在持刀时出现。
  // 它不跟刀身转，也不跟刀的原点走：createCarbine 把它单独挂在近景场景里按视空间摆位。
  const knifeOff = new THREE.Group();
  const knifeOffHand = buildHand(leather, cloth, 'right', true); // 'right' 在几何上是左手
  knifeOff.add(knifeOffHand.group);
  pointHand(knifeOffHand.group, new THREE.Vector3(0.67, 0.1, -0.72), new THREE.Vector3(-0.2, 0.82, 0.55));
  knifeOffHand.pose({ curl: 0.15, trigger: 0, thumbCurl: 0.05, index: 0.02 });
  knifeOffHand.group.scale.setScalar(1.23);
  addArm(knifeOffHand.group, sleeve, new THREE.Vector3(-0.70, -0.48, 0.48), 0.5);

  // 只合并同一刚性部件的直接子网格。手指、扳机和枪口保持各自的变换层级。
  for (const group of [rifleView, rifleBolt, rifleMag, pistolView, pistolSlide, pistolMag, knifeParts]) {
    mergeStaticMeshes(group, { direct: true });
    for (const child of group.children) {
      if (!child.isMesh) continue;
      child.frustumCulled = false;
      child.raycast = () => {};
    }
  }

  const flashLight = new THREE.PointLight(0xffa040, 0, 8, 2);
  scene.add(flashLight);

  return {
    rifleArm, pistolArm, knifeParts,
    rifleView, pistolView, knifeView, rifleBolt, rifleTrigger, rifleMag, rifleMuzzle,
    rifleRight, rifleLeft, pistolSlide, pistolTrigger, pistolMag, pistolMuzzle,
    pistolHand, pistolSupport, knifeHand, knifeArm, knifeOff, flashLight, textures,
  };
}
