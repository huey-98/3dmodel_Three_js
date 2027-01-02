import * as THREE from 'three';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';
import { viewMesh, remember, leatherMap, clothMap } from './resources.js';
import { block, collar, cylinderWrapMaterial, decalPlanes, drawCross, drawHeart, pistolGrip, stamp, stud } from './finish.js';
import { buildHand, pointHand, addArm, buildRifleHands } from './hands.js';
import { karambitBladeGeo, karambitSpineGeo, karambitEdgeGeo, karambitHandleGeo, karambitRingCenter } from './knifeMotion.js';
import { RIFLE_MUZZLE_Z, PISTOL_MUZZLE_Z, KNIFE_SCALE } from './constants.js';

// 三把武器的近景几何：M4A1、USP、爪子刀与枪口闪光灯光源。
export function createWeaponViews({ scene }) {
  const rifleView = new THREE.Group();
  const pistolView = new THREE.Group();
  const knifeView = new THREE.Group();
  const textures = [];

  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x4f5b6a, metalness: 0.57, roughness: 0.32 });
  const gunDark = new THREE.MeshStandardMaterial({ color: 0x252c36, metalness: 0.46, roughness: 0.46 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x24282e, metalness: 0.08, roughness: 0.62 });
  const pearl = new THREE.MeshStandardMaterial({ color: 0xeceee8, metalness: 0.16, roughness: 0.34 });
  const pearlShade = new THREE.MeshStandardMaterial({ color: 0xd6dad3, metalness: 0.18, roughness: 0.4 });
  const blued = new THREE.MeshStandardMaterial({ color: 0x2a3140, metalness: 0.8, roughness: 0.34 });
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

  // M4A1-S 印花集：珍珠白机匣/圆护木/弹匣/长消音器配黑色几何印花，枪管、三角准星、缓冲管、后托与握把为黑色。+Z 朝枪口。
  collar(rifleView, gunDark, 12, 135, 24, -185);
  for (const z of [-145, -206]) collar(rifleView, pearlShade, 14, 8, 24, z);
  block(rifleView, polymer, 42, 49, 123, 0, 35, -258, 8);
  block(rifleView, gunDark, 45, 92, 15, 0, 7, -322, 5);
  block(rifleView, polymer, 29, 23, 108, 0, -4, -267, 5).rotation.x = -0.46;
  for (const side of [-1, 1]) {
    block(rifleView, gunMetal, 2, 10, 76, side * 21, 34, -258, 1);
    block(rifleView, gunDark, 2, 5, 68, side * 22, 34, -258, 1);
    stud(rifleView, gunMetal, 4, 3, side * 21, 34, -210);
  }
  for (let i = 0; i < 8; i++) block(rifleView, polymer, 37, 5, 4, 0, -28 + 10 * i, -330);
  block(rifleView, pearl, 46, 56, 190, 0, 12, -40, 4);
  block(rifleView, pearl, 42, 34, 200, 0, 50, -30, 5);
  block(rifleView, pearl, 46, 52, 100, 0, 22, 90, 3);
  block(rifleView, pearlShade, 48, 7, 100, 0, -3, 90, 2);
  stamp(rifleView, textures, 'M4A1-S   5.56', 23.2, 14, -92, 64, '#23272d');
  for (const side of [-1, 1]) {
    block(rifleView, pearlShade, 2, 15, 76, side * 21, 51, -35, 1);
    block(rifleView, pearl, 3, 11, 64, side * 21, 51, -34, 1);
    block(rifleView, pearlShade, 1, 2, 60, side * 22.7, 54, -34);
    stud(rifleView, gunDark, 8, 3, side * 23, 10, -69);
    stud(rifleView, gunDark, 3.6, 4, side * 23, 10, -69, 6);
    block(rifleView, gunDark, 4, 4, 22, side * 25, 13, -80, 1).rotation.x = 0.25;
  }
  part(rifleView, new THREE.BoxGeometry(0.006, 0.022, 0.05), gunDark, -0.024, 0.048, 0.02);
  part(rifleView, new THREE.BoxGeometry(0.008, 0.014, 0.034), gunMetal, -0.026, 0.052, -0.04);
  part(rifleView, new THREE.BoxGeometry(0.008, 0.01, 0.018), gunDark, 0.026, 0.004, -0.04);
  part(rifleView, new THREE.BoxGeometry(0.004, 0.008, 0.17), gunMetal, 0.023, 0.035, -0.037);
  for (const z of [-0.096, 0.035]) axle(rifleView, 0.004, 0.05, blued, 0, 0.017, z);
  part(rifleView, new THREE.BoxGeometry(0.004, 0.014, 0.026), gunDark, -0.026, -0.002, 0.045);
  // 提把（顶部轨道）：加长到 184mm（原 151mm），高度从 125.5mm 降到 103.5mm，中段保持镂空。
  block(rifleView, pearl, 30, 33, 18, 0, 80, -112, 2.5).rotation.x = -0.14;
  block(rifleView, pearl, 30, 33, 18, 0, 80, 32, 2.5).rotation.x = 0.14;
  block(rifleView, pearl, 30, 11, 184, 0, 98, -40, 2.5);
  block(rifleView, pearlShade, 12, 2, 170, 0, 104, -38, 1);
  for (const s of [-1, 1]) {
    block(rifleView, pearlShade, 4, 8, 172, 11 * s, 101, -38, 1.5);
    block(rifleView, pearl, 5, 14, 26, 11 * s, 97, -110, 2);
    stud(rifleView, gunDark, 11, 6, s * 18, 81, -108, 24);
    stud(rifleView, pearlShade, 8, 4, s * 21, 81, -108, 16);
    stud(rifleView, gunDark, 4, 5, s * 21, 81, -108, 6);
    for (let j = 0; j < 12; j++) {
      const angle = j * Math.PI / 6;
      block(rifleView, gunDark, 5, 1.8, 2.8, s * 18, 81 + 11 * Math.cos(angle), -108 + 11 * Math.sin(angle)).rotation.x = angle;
    }
  }
  part(rifleView, new THREE.TorusGeometry(0.0052, 0.0018, 8, 24), gunDark, 0, 0.099, -0.106);
  decalPlanes(rifleView, textures, 52, 26, 23.3, 29, 96, (ctx, w, h) => {
    ctx.font = '900 168px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('XX', w / 2, h * 0.52, w * 0.9);
  });
  decalPlanes(rifleView, textures, 56, 32, 23.3, 9, 6, (ctx, w, h) => {
    drawHeart(ctx, w * 0.2, h * 0.52, h * 0.56);
    drawCross(ctx, w * 0.41, h * 0.3, h * 0.12, h * 0.06);
    for (let i = 0; i < 16; i++) {
      if (i % 3 === 1) continue;
      ctx.fillRect(w * 0.52 + i * w * 0.026, h * 0.2, w * (i % 4 === 0 ? 0.014 : 0.007), h * 0.56);
    }
    ctx.fillRect(w * 0.52, h * 0.82, w * 0.4, h * 0.04);
  });
  decalPlanes(rifleView, textures, 70, 13, 21.2, 53, -30, (ctx, w, h) => {
    for (let i = 0; i < 4; i++) ctx.fillRect(w * 0.06, h * (0.18 + i * 0.2), w * (0.34 + i * 0.05), h * 0.08);
    drawCross(ctx, w * 0.6, h * 0.5, h * 0.28, h * 0.12);
    for (let i = 0; i < 8; i++) ctx.fillRect(w * (0.7 + i * 0.032), h * 0.2, w * 0.014, h * 0.6);
  });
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
  part(rifleBolt, new THREE.BoxGeometry(0.012, 0.008, 0.034), gunDark, 0, 0, 0);
  part(rifleBolt, new THREE.BoxGeometry(0.022, 0.012, 0.014), gunDark, 0, 0.006, -0.012);
  const rifleTrigger = new THREE.Group();
  rifleTrigger.position.set(0, -0.012, -0.036);
  part(rifleView, new THREE.BoxGeometry(0.014, 0.006, 0.09), polymer, 0, -0.043, -0.036);
  part(rifleView, new THREE.BoxGeometry(0.014, 0.034, 0.006), polymer, 0, -0.028, 0.008);
  rifleView.add(rifleTrigger);
  part(rifleTrigger, new THREE.BoxGeometry(0.008, 0.028, 0.01), gunDark, 0, -0.01, 0);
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
  rifleMag.add(viewMesh(shell, pearl));
  for (const side of [-1, 1]) {
    for (let i = -2; i <= 2; i++) {
      const z0 = 0.022 + i * 0.0075;
      const line = new THREE.QuadraticBezierCurve3(new THREE.Vector3(side * 0.0148, -0.014, z0),
        new THREE.Vector3(side * 0.0148, -0.078, z0 + 0.004),
        new THREE.Vector3(side * 0.0148, -0.138, z0 + 0.02));
      rifleMag.add(viewMesh(new THREE.TubeGeometry(line, 10, 0.0007, 6), pearlShade));
    }
  }
  decalPlanes(rifleMag, textures, 40, 110, 15.7, -80, 30, (ctx, w, h) => {
    for (let i = 0; i < 5; i++) ctx.fillRect(w * (0.16 + i * 0.05), h * 0.08, w * 0.018, h * 0.8);
    drawHeart(ctx, w * 0.68, h * 0.24, h * 0.12);
    for (let i = 0; i < 8; i++) ctx.fillRect(w * (0.56 + i * 0.045), h * 0.48, w * 0.018, h * (i % 2 ? 0.12 : 0.24));
    ctx.fillRect(w * 0.56, h * 0.84, w * 0.34, h * 0.02);
  });
  block(rifleMag, pearlShade, 36, 9, 72, 0, -152, 41, 2).rotation.x = -0.25;
  part(rifleView, new THREE.BoxGeometry(0.012, 0.052, 0.014), pearlShade, 0, 0.02, 0.138);

  // 白色圆肋护木（无高顶导轨），表面周向贴图直接画出散热槽与小型印花。
  const handguardLength = 256;
  const handguardMat = cylinderWrapMaterial(textures, {
    r: 27.5, length: handguardLength, base: '#eceee8', roughness: 0.36, metalness: 0.14,
    drawBase: (ctx, w, h, s) => {
      ctx.fillStyle = '#d1d6ce';
      for (let i = 1; i < 10; i++) ctx.fillRect(0, (h / 10) * i - s, w, s * 1.7);
    },
    drawSide: (ctx) => {
      for (const cx of [-56, 62]) {
        ctx.fillStyle = '#2a3036';
        for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) {
          if (Math.abs(gx) + Math.abs(gy) === 2) continue;
          ctx.fillRect(cx + gx * 3.2 - 1.2, -6 + gy * 3.2 - 1.2, 2.4, 2.4);
        }
      }
    },
  });
  collar(rifleView, handguardMat, 27.5, handguardLength, 30, 268, 40);
  collar(rifleView, pearlShade, 28.4, 11, 30, 141, 32);
  collar(rifleView, pearlShade, 28.4, 10, 30, 392, 32);

  // 黑色外露枪管与 A 字三角准星，长白色消音器从准星前方一直延伸到枪口。
  collar(rifleView, gunDark, 11, 130, 32, 456, 24);
  const sightShape = new THREE.Shape();
  sightShape.moveTo(-20, 0); sightShape.lineTo(20, 0); sightShape.lineTo(0, 58); sightShape.closePath();
  const sightHole = new THREE.Path();
  sightHole.moveTo(-9.5, 8); sightHole.lineTo(9.5, 8); sightHole.lineTo(0, 37); sightHole.closePath();
  sightShape.holes.push(sightHole);
  const sightGeo = new THREE.ExtrudeGeometry(sightShape, { depth: 12, bevelEnabled: false });
  sightGeo.translate(0, 0, -6);
  sightGeo.rotateY(Math.PI / 2);
  sightGeo.scale(0.001, 0.001, 0.001);
  part(rifleView, sightGeo, gunDark, 0, 0.034, 0.422);
  block(rifleView, gunDark, 6, 12, 6, 0, 95, 422, 1);
  block(rifleView, gunDark, 24, 9, 26, 0, 38, 422, 2);
  stud(rifleView, pearlShade, 3, 26, 0, 46, 422, 12);

  const suppressorStart = 520;
  const suppressorEnd = RIFLE_MUZZLE_Z * 1000;
  const suppressorLength = suppressorEnd - suppressorStart;
  const suppressorMat = cylinderWrapMaterial(textures, {
    r: 21, length: suppressorLength, base: '#eff1eb', roughness: 0.3, metalness: 0.18,
    drawSide: (ctx) => {
      ctx.strokeStyle = '#23282e';
      ctx.lineWidth = 1.4;
      drawHeart(ctx, 124, -2, 18, false);
      for (const x of [88, 95, 102]) {
        ctx.beginPath();
        ctx.moveTo(x, -10);
        ctx.lineTo(x + 12, 7);
        ctx.stroke();
      }
      ctx.fillStyle = '#23282e';
      ctx.fillRect(-150, 12.5, 285, 1.1);
      ctx.strokeRect(-124, -7, 14, 14);
      ctx.fillRect(-119.5, -2.5, 5, 5);
      drawCross(ctx, -92, 0, 6, 2.2);
    },
  });
  collar(rifleView, suppressorMat, 21, suppressorLength, 32, (suppressorStart + suppressorEnd) / 2, 48);
  collar(rifleView, gunDark, 21.4, 13, 32, suppressorStart + 6.5, 40);
  collar(rifleView, gunDark, 18, 16, 32, suppressorStart - 6, 32);
  collar(rifleView, pearlShade, 21.1, 5, 32, suppressorEnd - 2.5, 40);
  collar(rifleView, gunDark, 7.5, 1.5, 32, suppressorEnd - 0.5, 24);
  const rifleMuzzle = new THREE.Object3D();
  rifleMuzzle.position.set(0, 0.032, RIFLE_MUZZLE_Z);
  rifleView.add(rifleMuzzle);
  const rifleHands = buildRifleHands(rifleView, leather, cloth, sleeve, 0.282);

  // USP-S 印花集：珍珠白套筒与长消音器配黑色 XX / 条形码印花，黑色护圈与握把，握把底部一圈白色弹匣底板。
  const pistolSlide = remember(new THREE.Group());
  pistolView.add(pistolSlide);
  block(pistolSlide, pearl, 32, 36, 200, 0, 45, 50, 3.5);
  block(pistolSlide, gunDark, 32.4, 2.4, 190, 0, 28, 50, 0.8);
  for (let i = 0; i < 10; i++) {
    for (const side of [-1, 1]) {
      const serr = block(pistolSlide, gunDark, 1.2, 24, 1.7, side * 16.02, 45, -44 + i * 4.4);
      serr.rotation.z = side * 0.14;
    }
  }
  block(pistolSlide, gunDark, 22, 4, 12, 0, 64.5, -38, 1);
  for (const side of [-1, 1]) block(pistolSlide, gunDark, 6, 7, 10, side * 7, 68, -38, 1);
  block(pistolSlide, gunDark, 4, 4.5, 8, 0, 65, 138, 0.8);
  block(pistolSlide, gunDark, 5, 7, 10, 0, 58, -52, 1.5).rotation.x = -0.4;
  decalPlanes(pistolSlide, textures, 46, 24, 16.15, 46, 108, (ctx, w, h) => {
    ctx.font = '900 156px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('XX', w * 0.4, h * 0.52, w * 0.62);
    drawCross(ctx, w * 0.82, h * 0.5, h * 0.2, h * 0.08);
  });
  decalPlanes(pistolSlide, textures, 50, 18, 16.15, 47, 56, (ctx, w, h) => {
    for (let i = 0; i < 14; i++) {
      if (i % 3 === 1) continue;
      ctx.fillRect(w * (0.05 + i * 0.024), h * 0.16, w * (i % 4 === 0 ? 0.012 : 0.006), h * 0.44);
    }
    for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.46, h * (0.22 + i * 0.16), w * (0.38 - i * 0.06), h * 0.06);
    drawHeart(ctx, w * 0.5, h * 0.76, h * 0.22);
    drawCross(ctx, w * 0.88, h * 0.78, h * 0.13, h * 0.05);
  });
  const uspSupStart = 146;
  const uspSupEnd = PISTOL_MUZZLE_Z * 1000;
  const uspSupLength = uspSupEnd - uspSupStart;
  const uspSupMat = cylinderWrapMaterial(textures, {
    r: 19.5, length: uspSupLength, base: '#eff1eb', roughness: 0.36, metalness: 0.14,
    drawBase: (ctx, w, h, s) => {
      ctx.fillStyle = '#dde1d8';
      ctx.fillRect(0, h * 0.36, w, s * 0.8);
    },
    drawSide: (ctx) => {
      ctx.strokeStyle = '#b6bcb3';
      ctx.lineWidth = 0.8;
      ctx.strokeRect(102, -3, 6, 6);
      ctx.fillStyle = '#aeb4ab';
      for (let i = 0; i < 6; i++) ctx.fillRect(-108 + i * 2.4, -2, 1, 4);
    },
  });
  collar(pistolView, uspSupMat, 19.5, uspSupLength, 41, (uspSupStart + uspSupEnd) / 2, 44);
  collar(pistolView, gunDark, 18.2, 12, 41, uspSupStart + 2, 36);
  collar(pistolView, pearlShade, 19.6, 4, 41, uspSupEnd - 2, 40);
  collar(pistolView, gunDark, 7, 1.5, 41, uspSupEnd - 0.4, 24);
  part(pistolView, new THREE.BoxGeometry(0.014, 0.006, 0.061), polymer, 0, -0.029, 0.017);
  part(pistolView, new THREE.BoxGeometry(0.014, 0.034, 0.006), polymer, 0, -0.014, 0.046);
  block(pistolView, pearl, 30, 11, 196, 0, 23, 48, 2);
  block(pistolView, polymer, 30, 14, 184, 0, 10, 54, 2);
  block(pistolView, gunMetal, 27, 4, 78, 0, 3, 100, 1.5);
  const pistolTrigger = new THREE.Group();
  pistolTrigger.position.set(0, 0.0, 0.02);
  pistolView.add(pistolTrigger);
  part(pistolTrigger, new THREE.BoxGeometry(0.006, 0.026, 0.008), gunDark, 0, -0.01, 0);
  const pistolMag = new THREE.Group();
  pistolMag.position.set(0, -0.062, -0.033);
  pistolView.add(pistolMag);
  remember(pistolMag);
  pistolGrip(pistolView, pistolMag, textures, polymer, gunDark);
  block(pistolMag, pearl, 37, 8, 52, 0, -49, 0, 2);
  decalPlanes(pistolView, textures, 25, 58, 17.85, -55, -32, (ctx, w, h) => {
    ctx.fillRect(w * 0.1, h * 0.08, w * 0.8, h * 0.07);
    for (let i = 0; i < 4; i++) ctx.fillRect(w * (0.14 + i * 0.19), h * 0.18, w * 0.12, h * 0.035);
    for (let i = 0; i < 3; i++) ctx.fillRect(w * (0.14 + i * 0.25), h * 0.8, w * 0.16, h * 0.035);
    ctx.font = 'bold 52px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('45', w * 0.5, h * 0.34);
  }, '#e8ebe4', 0.2);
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
    ...rifleHands, pistolArm, knifeParts,
    rifleView, pistolView, knifeView, rifleBolt, rifleTrigger, rifleMag, rifleMuzzle,
    pistolSlide, pistolTrigger, pistolMag, pistolMuzzle,
    pistolHand, pistolSupport, knifeHand, knifeArm, knifeOff, flashLight, textures,
  };
}
