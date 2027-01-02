import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';
import { viewMesh, remember, leatherMap, clothMap } from './resources.js';
import { block, collar, decalPlanes, drawCross, drawHeart, stamp, stud } from './finish.js';
import { buildHand, pointHand, addArm, buildRifleHands } from './hands.js';

// 枪口朝局部 +Z。活动组件单独成组，以便换弹和扳机动画沿用现有控制器。
export function createFirearm(id) {
  if (!['ak47', 'glock', 'deagle'].includes(id)) throw new Error(`Unknown firearm: ${id}`);
  const rifle = id === 'ak47';
  const heavy = id === 'deagle';
  const view = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: heavy ? 0xc3cdd6 : 0x596673, metalness: heavy ? 0.74 : 0.47, roughness: heavy ? 0.26 : 0.43 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x303842, metalness: 0.32, roughness: 0.56 });
  const edge = new THREE.MeshStandardMaterial({ color: heavy ? 0xe0e4e6 : 0x909fa9, metalness: 0.54, roughness: 0.34 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x33383d, roughness: 0.78, metalness: 0.08 });
  const textures = [];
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
  let moving, trigger, mag, muzzle, right, left, arm, rifleHands;
  if (rifle) {
    // AK-47 二西莫夫：珍珠白主体配亮橙斜切块与黑色几何条纹，黑色弹匣和握把。
    const asiimovWhite = new THREE.MeshStandardMaterial({ color: 0xe9edee, metalness: 0.14, roughness: 0.4 });
    const asiimovWhiteShade = new THREE.MeshStandardMaterial({ color: 0xd5dbde, metalness: 0.18, roughness: 0.42 });
    const asiimovOrange = new THREE.MeshStandardMaterial({ color: 0xff4b12, metalness: 0.1, roughness: 0.42 });
    const magDark = new THREE.MeshStandardMaterial({ color: 0x24282d, metalness: 0.26, roughness: 0.58 });
    block(view, asiimovWhite, 43, 70, 218, 0, 15, -250, 9).rotation.x = -0.08;
    block(view, magDark, 46, 76, 12, 0, 7, -358, 4).rotation.x = -0.08;
    decalPlanes(view, textures, 122, 56, 21.8, 18, -266, (ctx, w, h) => {
      ctx.fillStyle = '#ff4b12';
      ctx.beginPath(); ctx.moveTo(w * 0.62, 0); ctx.lineTo(w, 0); ctx.lineTo(w, h * 0.88); ctx.lineTo(w * 0.3, h * 0.62); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#1d2024';
      ctx.beginPath(); ctx.moveTo(w * 0.12, h); ctx.lineTo(w * 0.46, 0); ctx.lineTo(w * 0.6, 0); ctx.lineTo(w * 0.26, h); ctx.closePath(); ctx.fill();
      for (let i = 0; i < 4; i++) ctx.fillRect(w * (0.02 + i * 0.075), h * 0.18, w * 0.035, h * 0.64);
    }, '#1d2024', -0.08);
    block(view, asiimovOrange, 38, 12, 22, 0, 38, -342, 3).rotation.x = -0.08;
    block(view, magDark, 48, 65, 18, 0, 21, -145, 5);
    stud(view, metal, 4, 50, 0, 25, -145);
    bevel(view, asiimovWhite, [0.052, 0.064, 0.20], [0, 0.018, -0.045], 0.004);
    const cover = new THREE.Shape();
    cover.moveTo(-0.024, 0.044);
    cover.lineTo(-0.021, 0.06);
    cover.bezierCurveTo(-0.018, 0.079, 0.018, 0.079, 0.021, 0.06);
    cover.lineTo(0.024, 0.044);
    cover.closePath();
    const shell = new THREE.ExtrudeGeometry(cover, { depth: 0.192, bevelEnabled: false });
    shell.translate(0, 0, -0.137);
    view.add(viewMesh(shell, asiimovWhite));
    for (const z of [-116, -64, -15, 36]) {
      const band = new THREE.ExtrudeGeometry(cover, { depth: 0.005, bevelEnabled: false });
      band.scale(1.035, 1.012, 1);
      band.translate(0, 0, z / 1000);
      view.add(viewMesh(band, asiimovWhiteShade));
    }
    for (const s of [-1, 1]) {
      for (const [y, z, h, d] of [[53, -22, 17, 22], [49, -48, 12, 10], [49, -34, 12, 7]]) {
        const xs = 24 - (y - 44) * (3 / 16);
        block(view, asiimovOrange, 1.2, h, d, s * (xs - 0.2), y, z).rotation.z = s * 0.185;
      }
    }
    decalPlanes(view, textures, 40, 20, 26.3, 12, 34, (ctx, w, h) => {
      ctx.strokeStyle = '#ff4b12'; ctx.lineWidth = w * 0.045;
      ctx.beginPath(); ctx.moveTo(w * 0.12, h * 0.85); ctx.lineTo(w * 0.38, h * 0.15); ctx.lineTo(w * 0.62, h * 0.85); ctx.closePath(); ctx.stroke();
      ctx.fillStyle = '#1d2024';
      ctx.beginPath(); ctx.moveTo(w * 0.48, h * 0.85); ctx.lineTo(w * 0.68, h * 0.15); ctx.lineTo(w * 0.88, h * 0.85); ctx.closePath(); ctx.fill();
    });
    decalPlanes(view, textures, 34, 38, 26.3, 15, -96, (ctx, w, h) => {
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#e9edee';
      ctx.save(); ctx.translate(w * 0.5, h * 0.5); ctx.rotate(-0.5);
      ctx.fillRect(-w, -h * 0.16, w * 2, h * 0.07);
      ctx.fillRect(-w, h * 0.08, w * 2, h * 0.07);
      ctx.restore();
    });
    block(view, magDark, 23, 12, 13, 0, 56, -139, 2);
    stamp(view, textures, '7.62   AK', 26.3, 24, -48, 42, '#5d646c');
    box(view, dark, [0.053, 0.008, 0.055], [0, 0.025, 0.063]);
    box(view, dark, [0.052, 0.041, 0.038], [0, 0.02, 0.082]);
    box(view, dark, [0.004, 0.029, 0.12], [-0.027, 0.025, -0.04]);
    box(view, metal, [0.004, 0.008, 0.08], [-0.03, 0.035, -0.03]);
    box(view, magDark, [0.034, 0.1, 0.038], [0, -0.06, -0.095], 0.22);
    decalPlanes(view, textures, 12, 24, 17.2, -88, -110, (ctx, w, h) => {
      ctx.fillStyle = '#ff4b12';
      ctx.beginPath(); ctx.moveTo(0, h * 0.8); ctx.lineTo(w * 0.4, h * 0.15); ctx.lineTo(w, h * 0.15); ctx.lineTo(w * 0.6, h * 0.8); ctx.closePath(); ctx.fill();
    }, '#ff4b12', 0.22);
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
    mag.add(viewMesh(magGeo, magDark));
    decalPlanes(mag, textures, 48, 66, 17.3, -52, 14, (ctx, w, h) => {
      ctx.lineWidth = w * 0.014;
      for (let i = -3; i <= 3; i++) {
        ctx.beginPath(); ctx.moveTo(w * (0.5 + i * 0.16) - w * 0.3, 0); ctx.lineTo(w * (0.5 + i * 0.16) + w * 0.3, h); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(w * (0.5 + i * 0.16) + w * 0.3, 0); ctx.lineTo(w * (0.5 + i * 0.16) - w * 0.3, h); ctx.stroke();
      }
      ctx.fillStyle = '#e9edee';
      ctx.fillRect(w * 0.62, h * 0.52, w * 0.26, h * 0.06);
      ctx.fillRect(w * 0.72, h * 0.4, w * 0.06, h * 0.3);
      ctx.fillStyle = '#ff4b12';
      ctx.fillRect(w * 0.52, h * 0.64, w * 0.08, h * 0.07);
    }, '#7d858e', -0.25);
    decalPlanes(mag, textures, 44, 44, 17.3, -142, 37, (ctx, w, h) => {
      ctx.fillStyle = '#ff4b12';
      ctx.fillRect(0, h * 0.34, w, h * 0.66);
      ctx.fillStyle = '#e9edee';
      ctx.fillRect(0, h * 0.21, w, h * 0.08);
    }, '#ff4b12', -0.25);
    block(mag, magDark, 37, 9, 68, 0, -175, 46, 2).rotation.x = -0.2;
    bevel(view, asiimovWhite, [0.054, 0.05, 0.22], [0, 0.018, 0.20], 0.005);
    bevel(view, asiimovOrange, [0.0546, 0.0506, 0.085], [0, 0.018, 0.137], 0.004);
    bevel(view, asiimovWhite, [0.041, 0.032, 0.171], [0, 0.064, 0.204], 0.012);
    bevel(view, asiimovOrange, [0.0426, 0.0336, 0.026], [0, 0.064, 0.164], 0.012);
    bevel(view, asiimovOrange, [0.0426, 0.0336, 0.011], [0, 0.064, 0.19], 0.012);
    collar(view, asiimovOrange, 11, 10, 32, 316);
    block(view, dark, 44, 37, 13, 0, 63, 290, 5);
    block(view, dark, 44, 37, 10, 0, 63, 122, 5);
    for (const s of [-1, 1]) {
      for (let j = 0; j < 6; j++) block(view, dark, 3, 9, 16, s * 17, 50, 146 + j * 23, 1.5);
      block(view, asiimovOrange, 7, 18, 76, s * 26, 21, 146, 3);
      block(view, asiimovWhite, 7, 18, 84, s * 26, 21, 228, 3);
      for (const z of [111, 305]) stud(view, dark, 3, 3, s * 29.5, 21, z);
    }
    decalPlanes(view, textures, 18, 18, 29.7, 21, 230, (ctx, w, h) => {
      ctx.fillRect(w * 0.12, h * 0.41, w * 0.76, h * 0.18);
      ctx.fillRect(w * 0.41, h * 0.12, w * 0.18, h * 0.76);
    });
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
    block(view, dark, 24, 43, 17, 0, 58, 512, 2);
    const hood = viewMesh(new THREE.TorusGeometry(0.013, 0.0023, 8, 24, 1.57 * Math.PI), dark);
    hood.position.set(0, 0.089, 0.512);
    hood.rotation.z = Math.PI * 0.715;
    view.add(hood);
    block(view, dark, 4, 18, 5, 0, 83, 512);
    // 缺口照门、照门座与游标。
    block(view, dark, 36, 35, 66, 0, 57, 84, 5);
    block(view, metal, 24, 6, 87, 0, 78, 66, 2).rotation.x = 0.04;
    for (const s of [-1, 1]) {
      block(view, dark, 9, 9, 10, s * 8, 85, 27, 1);
      for (let i = 0; i < 7; i++) block(view, edge, i % 2 ? 4 : 7, 1, 1.6, s * 7, 82 - i * 0.31, 41 + i * 8);
    }
    block(view, dark, 33, 10, 12, 0, 80, 72, 2);
    stud(view, edge, 4, 37, 0, 80, 72);
    collar(view, dark, 13, 45, 32, 605);
    for (const z of [534, 572, 587, 595, 621]) collar(view, metal, z < 580 ? 10 : 14, 3, 32, z);
    collar(view, polymer, 7, 1, 32, 628);
    muzzle = group(view, [0, 0.032, 0.628]);
    rifleHands = buildRifleHands(view, leather, cloth, sleeve, 0.231);
  } else {
    const front = heavy ? 0.19 : 0.13;
    const makeStipple = (base, speckA, speckB) => {
      const canvas = document.createElement('canvas');
      canvas.width = 96; canvas.height = 192;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = base; ctx.fillRect(0, 0, 96, 192);
      for (let y = 0; y < 192; y += 3) {
        for (let x = 0; x < 96; x += 3) {
          const n = (x * 37 + y * 91 + ((x * y) % 53)) % 11;
          ctx.fillStyle = n < 4 ? speckA : n < 6 ? speckB : base;
          ctx.fillRect(x + (y % 2), y, 2, 2);
        }
      }
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      textures.push(map);
      return new THREE.MeshStandardMaterial({ map, roughness: 0.86, metalness: 0.04 });
    };
    moving = group(view, [0, 0, 0]);
    mag = group(view, [0, -0.062, -0.033]);
    trigger = group(view, [0, 0, 0.02]);
    if (heavy) {
      // 沙漠之鹰 印花集：珍珠白斜面套筒、黑色印花贴片、黑下枪身与导轨齿。
      const pearl = new THREE.MeshStandardMaterial({ color: 0xeceee8, metalness: 0.2, roughness: 0.32 });
      const pearlShade = new THREE.MeshStandardMaterial({ color: 0xd3d8d0, metalness: 0.26, roughness: 0.36 });
      const groove = new THREE.MeshStandardMaterial({ color: 0xa9b1b8, metalness: 0.45, roughness: 0.4 });
      const inkMat = new THREE.MeshStandardMaterial({ color: 0x20252c, metalness: 0.3, roughness: 0.5 });
      const profile = new THREE.Shape();
      profile.moveTo(-0.0225, 0.0295); profile.lineTo(0.0225, 0.0295);
      profile.lineTo(0.0225, 0.064); profile.lineTo(0.015, 0.0745);
      profile.lineTo(-0.015, 0.0745); profile.lineTo(-0.0225, 0.064); profile.closePath();
      const slideGeo = new THREE.ExtrudeGeometry(profile, { depth: front + 0.06, bevelEnabled: false });
      slideGeo.translate(0, 0, -0.06); moving.add(viewMesh(slideGeo, pearl));
      for (let i = 0; i < 12; i++) {
        for (const side of [-1, 1]) {
          block(moving, groove, 1.1, 25, 1.7, side * 22.5, 47, -55 + i * 3.8).rotation.x = -0.2;
        }
      }
      block(moving, pearlShade, 20, 2, 38, -2, 74.5, 28, 1);
      block(moving, pearlShade, 6, 9, 11, 0, 76, 178, 1.5);
      block(moving, inkMat, 2, 5, 3, 0, 77, 178);
      block(moving, pearlShade, 20, 5, 10, 0, 76.5, -48, 1);
      block(moving, inkMat, 5, 4, 11, 0, 78, -48);
      for (const side of [-1, 1]) {
        stud(moving, pearlShade, 8.5, 2.6, side * 21.8, 58, -24, 24);
        stud(moving, inkMat, 2.2, 3.2, side * 21.8, 58, -24, 12);
      }
      tube(moving, pearlShade, 0.014, 0.004, [0, 0.052, front + 0.0015]);
      tube(moving, inkMat, 0.008, 0.002, [0, 0.052, front + 0.0035]);
      decalPlanes(moving, textures, 84, 22, 22.6, 50, 98, (ctx, w, h) => {
        drawHeart(ctx, w * 0.09, h * 0.46, h * 0.52);
        ctx.font = '900 124px Arial, sans-serif';
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('XX', w * 0.35, h * 0.52, w * 0.42);
        for (let gx = 0; gx < 4; gx++) for (let gy = 0; gy < 4; gy++) {
          if ((gx + gy) % 2 === 1) ctx.fillRect(w * (0.63 + gx * 0.065), h * (0.2 + gy * 0.2), w * 0.042, h * 0.13);
        }
      });
      decalPlanes(moving, textures, 44, 20, 22.6, 49, 34, (ctx, w, h) => {
        for (let i = 0; i < 13; i++) if (i % 3 !== 1) ctx.fillRect(w * (0.04 + i * 0.034), h * 0.16, w * 0.012, h * 0.5);
        drawCross(ctx, w * 0.68, h * 0.38, h * 0.2, h * 0.09);
        drawHeart(ctx, w * 0.88, h * 0.7, h * 0.26);
        ctx.fillRect(w * 0.58, h * 0.82, w * 0.38, h * 0.06);
      });
      decalPlanes(moving, textures, 24, 20, 22.6, 49, 156, (ctx, w, h) => {
        for (let gx = -1; gx <= 1; gx++) for (let gy = -1; gy <= 1; gy++) {
          if (Math.abs(gx) + Math.abs(gy) === 2) continue;
          ctx.fillRect(w * 0.5 + gx * w * 0.2 - w * 0.065, h * 0.5 + gy * h * 0.2 - h * 0.07, w * 0.13, h * 0.14);
        }
      });
      decalPlanes(moving, textures, 118, 7, 22.6, 33.5, 76, (ctx, w, h) => {
        ctx.fillRect(0, h * 0.3, w, h * 0.14);
        ctx.fillRect(w * 0.12, h * 0.7, w * 0.5, h * 0.14);
        for (let i = 0; i < 18; i++) ctx.fillRect(w * (0.66 + i * 0.017), h * 0.2, w * 0.006, h * 0.5);
      });
      block(view, pearl, 40, 8, 226, 0, 25, 68, 2);
      block(view, polymer, 38, 12, 222, 0, 15, 66, 2);
      for (let i = 0; i < 7; i++) block(view, inkMat, 26, 5, 7, 0, 3, 118 + i * 11);
      block(view, pearl, 26, 10, 26, 0, 41, -63, 4).rotation.x = -0.18;
      block(view, pearlShade, 10, 11, 16, 0, 53, -68, 2).rotation.x = -0.45;
      block(view, inkMat, 4, 7, 20, -19, 24, -4, 1);
      block(view, inkMat, 16, 7, 68, 0, -31, 18, 2);
      block(view, inkMat, 16, 31, 7, 0, -15, 50, 2);
      block(view, inkMat, 16, 22, 8, 0, -20, -12, 2);
      block(trigger, dark, [0.007, 0.027, 0.009], [0, -0.01, 0]);
      const gripBlack = new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.76, metalness: 0.08 });
      const gripTex = makeStipple('#23282e', '#3d454f', '#181c21');
      block(view, gripBlack, 37, 113, 48, 0, -47, -30, 6).rotation.x = 0.2;
      block(view, gripBlack, 38, 18, 56, 0, -4, -28, 4);
      for (const side of [-1, 1]) block(view, gripTex, 3.2, 78, 34, side * 18.5, -55, -32, 1.5).rotation.x = 0.2;
      decalPlanes(view, textures, 28, 70, 20.35, -55, -32, (ctx, w, h) => {
        for (let i = 0; i < 3; i++) ctx.fillRect(w * 0.08, h * (0.66 + i * 0.09), w * 0.5, h * 0.035);
        for (let gx = 0; gx < 3; gx++) for (let gy = 0; gy < 3; gy++) {
          if ((gx + gy) % 2 === 0) ctx.fillRect(w * (0.66 + gx * 0.1), h * (0.65 + gy * 0.09), w * 0.07, h * 0.05);
        }
      }, '#d5dcd8', 0.2);
      block(mag, gripBlack, 31, 97, 34, 0, 7, 0, 1.5);
      block(mag, gripBlack, 42, 10, 54, 0, -44, 0, 2.5);
      mag.rotation.x = 0.2;
    } else {
      // 格洛克 18：蓝黑金属套筒、后部竖防滑纹、沙色套筒座/握把、细颗粒防滑贴片与黑弹匣底板。
      const slideSteel = new THREE.MeshStandardMaterial({ color: 0x646c7d, metalness: 0.7, roughness: 0.35 });
      const tan = new THREE.MeshStandardMaterial({ color: 0xb8a07a, roughness: 0.66, metalness: 0.03 });
      const tanDark = new THREE.MeshStandardMaterial({ color: 0x8f7a58, roughness: 0.74, metalness: 0.03 });
      const sightDark = new THREE.MeshStandardMaterial({ color: 0x22262e, metalness: 0.3, roughness: 0.5 });
      bevel(moving, slideSteel, [0.035, 0.035, front + 0.06], [0, 0.052, (front - 0.06) / 2], 0.003);
      block(moving, sightDark, 35.3, 1.5, 188, 0, 34.8, 35);
      for (let i = 0; i < 12; i++) {
        for (const side of [-1, 1]) block(moving, sightDark, 1.1, 25, 1.4, side * 17.55, 52, -54 + i * 2.3);
      }
      block(moving, sightDark, 18, 2, 36, -2, 69.5, 22, 1);
      stamp(moving, textures, 'GLOCK 18', 17.65, 53, 48, 52, '#2d3340');
      stamp(moving, textures, '9x19', 17.65, 45, 70, 28, '#2d3340');
      block(moving, sightDark, 26, 5, 12, 0, 71, -44, 0.8);
      for (const side of [-1, 1]) block(moving, sightDark, 7, 6, 10, side * 8, 74, -44, 0.8);
      block(moving, sightDark, 5, 5, 9, 0, 71.5, 120, 0.8);
      tube(moving, slideSteel, 0.009, 0.001, [0, 0.052, front + 0.0005]);
      tube(moving, sightDark, 0.006, 0.0005, [0, 0.052, front + 0.0012]);
      bevel(view, tan, [0.032, 0.034, front + 0.06], [0, 0.018, (front - 0.06) / 2], 0.003);
      block(view, tanDark, 33, 3, 4, 0, 3, 92);
      block(view, tanDark, 33, 3, 4, 0, 3, 106);
      block(view, tan, 15, 7, 62, 0, -30, 18, 2);
      block(view, tan, 15, 30, 7, 0, -15, 47, 2);
      block(view, tan, 15, 14, 9, 0, -21, -7, 2);
      block(view, sightDark, 3, 7, 13, 16.8, 26, -6, 1);
      block(view, tanDark, 4, 6, 14, -16.5, 25, 30, 1);
      block(trigger, dark, [0.006, 0.025, 0.008], [0, -0.01, 0]);
      const stipple = makeStipple('#7d6d52', '#5c4f39', '#9c8b6b');
      block(view, tan, 32, 113, 48, 0, -47, -30, 6).rotation.x = 0.2;
      block(view, tan, 33, 18, 56, 0, -4, -28, 4);
      block(view, tan, 24, 12, 20, 0, 2, -52, 4).rotation.x = -0.25;
      for (const side of [-1, 1]) block(view, stipple, 2.4, 72, 32, side * 15.6, -56, -32, 1.2).rotation.x = 0.2;
      block(mag, dark, 26, 97, 34, 0, 7, 0, 1.5);
      block(mag, polymer, 37, 11, 52, 0, -44, 0, 2.5);
      mag.rotation.x = 0.2;
    }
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
    ? { rifleView: view, rifleBolt: moving, rifleTrigger: trigger, rifleMag: mag, rifleMuzzle: muzzle, ...rifleHands, textures }
    : { pistolView: view, pistolSlide: moving, pistolTrigger: trigger, pistolMag: mag, pistolMuzzle: muzzle, pistolHand: right, pistolSupport: left, pistolArm: arm, textures };
}
