// 铁板大厅与第一坡入口的工业装饰。墙体、楼板与坡道碰撞由 layout.js 管理。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { FIRST_RAMP, LOWER_H, SLAB } from '../layout.js';

export function buildRampHall(ctx) {
  const { box, volume, group } = ctx;
  const mat = (color, roughness = 0.68, metalness = 0.12) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const green = mat(0x476c5e, 0.82);
  const greenDark = mat(0x29453e, 0.76);
  const gray = mat(0xb9bdba, 0.76);
  const seam = mat(0x737d7c, 0.6, 0.34);
  const steel = mat(0x737e80, 0.42, 0.68);
  const steelLight = mat(0xaeb6b4, 0.38, 0.72);
  const yellow = mat(0xd59b25, 0.5, 0.42);
  const lampHousing = mat(0x343c3d, 0.45, 0.58);
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe9b4, emissiveIntensity: 0.48, roughness: 0.32 });
  const blackYellow = mat(0x292e2d, 0.56, 0.28);

  // 绿墙裙、压条和通风格栅沿同一条墙分段。
  function wallBands(axis, start, end, wall, side, doorGap = null) {
    const segments = doorGap ? [[start, doorGap[0]], [doorGap[1], end]] : [[start, end]];
    for (const [a, b] of segments) {
      if (b <= a) continue;
      const panel = (lo, hi, y0, y1, material, offset = 0) => {
        if (axis === 'x') volume(lo, hi, y0, y1, wall + side * offset - 0.025, wall + side * offset + 0.025, material);
        else volume(wall + side * offset - 0.025, wall + side * offset + 0.025, y0, y1, lo, hi, material);
      };
      panel(a, b, 0.18, 1.92, green);
      panel(a, b, 1.92, 2.18, greenDark, 0.035);
      panel(a, b, 2.18, 3.96, gray);
      panel(a, b, 0.05, 0.18, seam, 0.06);
      panel(a, b, 2.12, 2.17, seam, 0.065);
      const bay = 1.65;
      for (let p = Math.ceil(a / bay) * bay; p < b - 0.08; p += bay) {
        if (axis === 'x') volume(p - 0.025, p + 0.025, 0.28, 3.88, wall + side * 0.07 - 0.016, wall + side * 0.07 + 0.016, seam);
        else volume(wall + side * 0.07 - 0.016, wall + side * 0.07 + 0.016, 0.28, 3.88, p - 0.025, p + 0.025, seam);
      }
      // 通风格栅
      for (let p = a + 0.55; p + 0.68 < b; p += 4.8) {
        if (axis === 'x') {
          volume(p, p + 0.68, 2.72, 3.12, wall + side * 0.095 - 0.025, wall + side * 0.095 + 0.025, seam);
          for (let k = 0; k < 5; k++) volume(p + 0.07, p + 0.61, 2.77 + k * 0.065, 2.79 + k * 0.065, wall + side * 0.13, wall + side * 0.13 + 0.018, steelLight);
        } else {
          volume(wall + side * 0.095 - 0.025, wall + side * 0.095 + 0.025, 2.72, 3.12, p, p + 0.68, seam);
          for (let k = 0; k < 5; k++) volume(wall + side * 0.13, wall + side * 0.13 + 0.018, 2.77 + k * 0.065, 2.79 + k * 0.065, p + 0.07, p + 0.61, steelLight);
        }
      }
    }
  }
  // 西门留给红廊。
  wallBands('x', 10, 24, 8, -1);
  wallBands('z', -16, 8, 27, -1);
  wallBands('z', -16, 8, 10, 1, [3.6, 6.4]);
  wallBands('x', 10, 27, -16, 1);

  // 立柱沿两侧墙面排列。
  for (const [x, z] of [[10.42, -13.9], [10.42, -6.1], [13.1, 7.58], [20.2, 7.58], [26.68, -12.8], [26.68, -4.2]]) {
    ctx.solid(x - 0.17, x + 0.17, z - 0.19, z + 0.19, 0, 4);
    box(0.34, 4, 0.38, yellow, x, 2, z);
    box(0.55, 0.14, 0.58, steel, x, 0.14, z);
    box(0.48, 0.12, 0.52, steel, x, 3.92, z);
    for (const y of [0.48, 3.48]) box(0.39, 0.035, 0.43, blackYellow, x, y, z);
  }

  // 中央高跨侧墙跨接低屋面与高屋面，端墙封住两种标高的接缝。
  const clerestory = mat(0x82979d, 0.58, 0.18);
  for (const x of [12, 22]) {
    volume(x - 0.12, x + 0.12, 4, 7.2, -16, 2, gray);
    ctx.solid(x - 0.12, x + 0.12, -16, 2, 4, 7.2);
    for (let z = -15.7; z < 1.5; z += 3) {
      for (const side of [-1, 1]) {
        box(0.035, 1.45, 2.72, lampHousing, x + side * 0.13, 5.9, z + 1.36);
        box(0.04, 1.23, 2.53, clerestory, x + side * 0.155, 5.9, z + 1.36);
        box(0.055, 1.32, 0.055, steel, x + side * 0.17, 5.9, z + 1.36);
      }
    }
  }
  volume(12, 22, 4, 7.2, -16.6, -16, gray);
  volume(12, 22, 4, 7.2, 1.8, 2, gray);
  ctx.solid(12, 22, -16.6, -16, 4, 7.2);
  ctx.solid(12, 22, 1.8, 2, 4, 7.2);
  for (const z of [-15.96, 1.76]) {
    for (const y of [4.13, 7.05]) box(9.9, 0.12, 0.12, steel, 17, y, z);
    for (let x = 12.2; x < 22; x += 2.45) box(0.075, 2.8, 0.075, seam, x, 5.6, z);
  }
  // 高跨桁架的上下弦与斜腹杆。低跨横梁在高跨边缘收口。
  for (const z of [-14, -8, -2]) {
    for (const y of [6.55, 7.08]) box(10, 0.14, 0.16, steel, 17, y, z);
    for (let i = 0; i < 10; i++) {
      const brace = box(1.12, 0.075, 0.09, yellow, 12.5 + i, 6.815, z);
      brace.rotation.z = (i % 2 ? -1 : 1) * Math.atan2(0.53, 1);
    }
    for (const [a, b] of [[10, 12], [22, 27]]) box(b - a, 0.18, 0.15, steel, (a + b) / 2, 3.88, z);
    // 桁架端板与高跨侧墙立柱对齐，端板把下弦接到墙体。
    for (const x of [12.14, 21.86]) {
      box(0.16, 1.05, 0.28, steel, x, 6.69, z);
      box(0.22, 0.12, 0.42, yellow, x, 6.48, z);
    }
  }
  // 沿墙长灯及顶棚结构。
  for (const z of [4, 7.6]) {
    box(16.94, 0.18, 0.15, steel, 18.5, 3.88, z);
  }
  for (const x of [10.18, 26.82]) {
    for (let z = -14; z <= (x < 11 ? 2 : 0); z += 3.2) {
      box(0.18, 0.2, 2.96, seam, x, 2.66, z);
      box(0.21, 0.105, 2.84, lamp, x, 2.66, z);
    }
  }
  for (const [x, z, length] of [[12.3, -14, 4.2], [20.8, -14, 4.2], [12.3, -4.5, 4.2], [21, -4.5, 4.2], [16.6, 4.8, 5.4], [25.1, -9, 3.1]]) {
    const ceilingY = z < 2 && x > 12 && x < 22 ? 7.11 : 3.91;
    box(0.36, 0.1, length, lampHousing, x, ceilingY, z);
    box(0.22, 0.045, length - 0.22, lamp, x, ceilingY - 0.07, z);
  }

  // 与坡道中线对齐的卷帘。
  const shutter = mat(0x929a98, 0.48, 0.58);
  const shutterDark = mat(0x586264, 0.5, 0.56);
  for (const x of [13.95, 19.05]) {
    box(0.12, 4, 0.14, steel, x, 2, 7.68);
    box(0.22, 0.12, 0.24, yellow, x, 0.12, 7.66);
  }
  box(5, 3.78, 0.09, shutterDark, 16.5, 1.94, 7.84);
  for (let y = 0.22; y < 3.82; y += 0.18) {
    box(5.0, 0.145, 0.08, y < 0.58 ? shutterDark : shutter, 16.5, y, 7.76);
    box(5.0, 0.018, 0.018, steelLight, 16.5, y + 0.064, 7.815);
  }
  box(5.34, 0.22, 0.28, steel, 16.5, 3.96, 7.68);
  box(5.1, 0.08, 0.31, blackYellow, 16.5, 0.08, 7.62);

  for (const x of [14.8, 15.93, 17.07, 18.2]) {
    box(0.58, 0.3, 0.07, steel, x, 2.44, 7.68);
    box(0.49, 0.23, 0.08, lampHousing, x, 2.44, 7.66);
  }

  // 西侧平台和下坡槽壁上的 B 指示。横栏套上黑黄警示条。
  for (const y of [0.46, 0.96]) box(5, 0.105, 0.065, ctx.kit.hazard, 16.5, y, -1.94);
  const signTexture = canvasTex(256, 128, (c) => {
    c.fillStyle = '#b82b27'; c.fillRect(0, 0, 256, 128);
    c.strokeStyle = '#fff4e8'; c.lineWidth = 7; c.strokeRect(5, 5, 246, 118);
    c.fillStyle = '#fff4e8'; c.font = 'bold 92px Arial'; c.fillText('B', 26, 101);
    c.beginPath();
    c.moveTo(164, 24); c.lineTo(204, 64); c.lineTo(224, 44);
    c.lineTo(224, 102); c.lineTo(166, 102); c.lineTo(184, 84); c.lineTo(144, 44);
    c.closePath(); c.fill();
  });
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const signMat = new THREE.MeshStandardMaterial({ map: signTexture, roughness: 0.78, side: THREE.DoubleSide });
  const placeSign = (x, y, z, yaw, width, height) => {
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(width, height), signMat);
    plate.position.set(x, y, z); plate.rotation.y = yaw; plate.castShadow = false; plate.receiveShadow = false; group.add(plate);
    box(width + 0.12, height + 0.12, 0.045, steel, x, y, z).rotation.y = yaw;
    plate.position.z += Math.cos(yaw) * 0.035;
    plate.position.x += Math.sin(yaw) * 0.035;
  };
  placeSign(10.13, 1.52, -4.18, Math.PI / 2, 1.65, 0.82);
  const signZ = -4.25;
  const progress = (signZ - FIRST_RAMP.z0) / (FIRST_RAMP.z1 - FIRST_RAMP.z0);
  placeSign(18.85, LOWER_H * progress + 1.65, signZ, -Math.PI / 2, 1.45, 0.72);

  const crateRed = mat(0x9f392d, 0.65, 0.18);
  const crateBlue = mat(0x3d6277, 0.62, 0.22);
  const crateGray = mat(0x8f9692, 0.63, 0.3);
  function crate(x, z, w, d, h, material, baseY = 0) {
    box(w, h, d, material, x, baseY + h / 2, z);
    for (const dx of [-w * 0.34, w * 0.34]) {
      box(0.075, h * 0.9, d + 0.035, steel, x + dx, baseY + h / 2, z);
    }
    box(w + 0.06, 0.08, d + 0.06, steel, x, baseY + h - 0.04, z);
    ctx.platform(x - w / 2, x + w / 2, z - d / 2, z + d / 2, baseY + h, baseY);
  }
  crate(13.5, -0.7, 1.08, 0.82, 1.38, crateRed);
  crate(13.5, -0.7, 1.04, 0.78, 1.08, crateGray, 1.38);
  crate(14.8, -0.72, 1.05, 0.8, 1.06, crateBlue);

  for (const x of [11.05, 12.33, 20.98, 22.24]) {
    crate(x, 7.16, 1.16, 1.21, 1.38, crateRed);
    crate(x, 7.16, 1.13, 1.18, 1.04, crateGray, 1.38);
  }

  for (const x of [14.04, 18.96]) {
    ctx.volume(x - 0.04, x + 0.04, LOWER_H, -SLAB - 0.7, -12, -2, green);
    box(0.09, 0.16, 10, greenDark, x, -1.3, -7);
    box(0.08, 0.61, 10, gray, x, -0.91, -7);
  }
}
