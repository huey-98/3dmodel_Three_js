import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { viewMesh } from './resources.js';

// 只给近景金属提供高光。横向灯带和暗面让刀面在翻转时能看到明暗变化。
export function createMetalReflection() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  for (const [stop, color] of [[0, '#aebfd1'], [0.34, '#53657c'], [0.47, '#d6e5f0'],
    [0.51, '#222a36'], [0.72, '#766654'], [1, '#1d2029']]) sky.addColorStop(stop, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#f2f7ff';
  ctx.fillRect(32, 46, 158, 31);
  ctx.fillRect(245, 55, 22, 89);
  ctx.fillRect(316, 85, 148, 16);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.mapping = THREE.EquirectangularReflectionMapping;
  return texture;
}

// 细节尺寸与位置使用毫米，挂在相应活动部件内再按材质合批。
function mount(parent, geo, mat, x, y, z) {
  const mesh = viewMesh(geo, mat);
  mesh.position.set(x, y, z).multiplyScalar(0.001);
  parent.add(mesh);
  return mesh;
}

export function block(parent, mat, w, h, d, x, y, z, radius = 0) {
  const geo = radius
    ? new RoundedBoxGeometry(w / 1000, h / 1000, d / 1000, 1, radius / 1000)
    : new THREE.BoxGeometry(w / 1000, h / 1000, d / 1000);
  return mount(parent, geo, mat, x, y, z);
}

export function collar(parent, mat, r, length, y, z, sides = 24) {
  const geo = new THREE.CylinderGeometry(r / 1000, r / 1000, length / 1000, sides);
  const mesh = mount(parent, geo, mat, 0, y, z);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function stud(parent, mat, radius, width, x, y, z, sides = 16) {
  const geo = new THREE.CylinderGeometry(radius / 1000, radius / 1000, width / 1000, sides);
  const mesh = mount(parent, geo, mat, x, y, z);
  mesh.rotation.z = Math.PI / 2;
  return mesh;
}

// 双面印字的阅读方向随观察面改变，不镜像字形。透明区域用裁剪，避免检视时排序闪烁。
export function stamp(parent, textures, text, x, y, z, width, ink = '#c2c9cb') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 80;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ink;
  ctx.font = 'bold 54px Arial, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 64, 43, 442);
  for (let i = 0; i < 3; i++) ctx.fillRect(4 + i * 16, 18, 10, 44);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  textures.push(map);
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.32, roughness: 0.7 });
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(width / 1000, width / 6400);
    mount(parent, geo, material, side * x, y, z).rotation.y = side * Math.PI / 2;
  }
}

export function suppressor(parent, body, trim, edge, y, start, end, r) {
  const length = end - start;
  collar(parent, body, r, length - 12, y, start + length / 2);
  collar(parent, trim, r + 1.5, 18, y, start + 9);
  collar(parent, edge, r + 1.8, 2, y, start + 18);
  for (let i = 0; i < 6; i++) collar(parent, trim, r + 0.85, 3, y, start + 28 + 6 * i);
  for (const z of [start + 72, end - 29, end - 22]) collar(parent, trim, r + 0.45, 2, y, z);
  collar(parent, trim, r + 0.6, 12, y, end - 7);
  collar(parent, edge, r - 1, 3, y, end - 1.5);
  collar(parent, trim, r * 0.52, 1, y, end);
}

// 握把侧板用同一张菱形压纹贴图，底板跟随弹匣退出。
export function pistolGrip(frame, mag, textures, polymer, trim, heavy = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#20262b';
  ctx.fillRect(0, 0, 96, 192);
  for (let row = 0; row < 33; row++) {
    for (let x = row % 2 * 6; x <= 96; x += 12) {
      const y = row * 6;
      ctx.fillStyle = '#596062';
      ctx.beginPath();
      ctx.moveTo(x - 5, y); ctx.lineTo(x, y - 5); ctx.lineTo(x + 5, y);
      ctx.lineTo(x, y + 5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#363d41';
      ctx.fillRect(x - 2, y, 4, 3);
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  textures.push(map);
  const rubber = new THREE.MeshStandardMaterial({ map, roughness: 0.84 });
  const width = heavy ? 37 : 32;
  block(frame, polymer, width, 113, 48, 0, -47, -30, 6).rotation.x = 0.2;
  block(frame, polymer, width + 1, 18, 56, 0, -4, -28, 4);
  for (const s of [-1, 1]) {
    const x = s * width / 2;
    block(frame, rubber, 3.2, 78, 34, x, -55, -32, 1.5).rotation.x = 0.2;
    for (const y of [-25, -84]) {
      const z = -32 + 0.2 * (y + 55);
      stud(frame, trim, 3.7, 2.2, x + s, y, z);
      stud(frame, polymer, 1.9, 2.5, x + s, y, z, 6);
    }
  }
  block(mag, trim, width - 6, 97, 34, 0, 7, 0, 1.5);
  block(mag, polymer, width + 4, 9, 51, 0, -43, 0, 2.5);
  mag.rotation.x = 0.2;
}

export function pistolDetails(id, frame, slide, textures, { dark, edge }) {
  const heavy = id === 'deagle', compact = id === 'glock';
  const top = heavy ? 74.5 : compact ? 69.5 : 63;
  const side = heavy ? 22.5 : compact ? 17.5 : 16;
  const front = heavy ? 190 : compact ? 130 : 150;
  const rear = compact || heavy ? -60 : -50;
  const black = new THREE.MeshStandardMaterial({ color: 0x191f28, roughness: 0.48, metalness: 0.42 });
  const mark = new THREE.MeshStandardMaterial({ color: compact ? 0xd3f4cd : 0xffe6ac, roughness: 0.45 });
  // 照门缺口、准星和背板都跟随套筒。
  const notch = rear + 14;
  block(slide, black, 29, 4, 17, 0, top + 1, notch, 1);
  for (const sign of [-1, 1]) {
    block(slide, black, 9, 8, 13, sign * 9, top + 6, notch - 1, 1.3);
    if (compact) block(slide, mark, 1.7, 5, 0.6, sign * 5.7, top + 5, notch - 7.6);
    else {
      const dot = collar(slide, mark, 1.55, 0.8, top + 6, notch - 7.6, 12);
      dot.position.x = sign * 0.0087;
    }
  }
  if (compact) block(slide, mark, 13, 1.7, 0.6, 0, top + 2.4, notch - 8.6);
  block(slide, black, 6, 10, 12, 0, top + 4, front - 16, 1);
  collar(slide, mark, 1.6, 0.8, top + 6, front - 22, 12);
  block(slide, dark, 23, 22, 3, 0, top - 16, rear, 2);
  block(slide, black, 19, 17, 2, 0, top - 16, rear - 1.5, 1.5);
  if (compact) {
    for (let i = 0; i < 4; i++) block(slide, dark, 15, 1.4, 1, 0, top - 21 + 3 * i, rear - 2.5);
  } else {
    block(frame, black, 12, 23, 13, 0, top - 24, rear - 6, 3).rotation.x = -0.19;
    for (let i = 0; i < 4; i++) block(frame, dark, 11, 1, 2, 0, top - 23 + 2.6 * i, rear - 12 - i * 0.47);
  }
  // 枪膛窗口、侧面斜纹、挂机杆和轴销。
  block(slide, black, 23, 2, 47, -2, top, 23, 1);
  block(slide, heavy ? dark : edge, 20, 2, 39, -2, top + 0.5, 21, 1);
  for (const s of [-1, 1]) {
    for (let i = 0; i < (heavy ? 8 : 6); i++) {
      block(slide, black, 1.5, 21, 2.6, s * side, top - 19, rear + 8 + i * 5, compact ? 0 : 0.6)
        .rotation.x = compact ? 0 : -0.24;
    }
    block(frame, black, 3, 6, 33, s * (side - 1), 24, -4, 1.3);
    for (let i = 0; i < 4; i++) block(frame, dark, 1.4, 5, 1.3, s * (side + 0.6), 24, -17 + 3 * i);
    stud(frame, dark, 3, 2, s * (side - 1), 12, 9);
    stud(frame, black, 1.55, 2.4, s * (side - 1), 12, 9, 6);
  }
  if (heavy) {
    for (let i = 0; i < 8; i++) block(slide, edge, 25, 4, 7, 0, top + 1, 57 + i * 14, 1);
    for (let i = 0; i < 4; i++) block(frame, dark, 42, 3, 3, 0, 7, 132 + i * 12);
    stud(slide, black, 6, 48, 0, 52, -6);
    stud(slide, edge, 3, 49, 0, 52, -6, 6);
  }
  stamp(slide, textures, heavy ? 'EAGLE   .50' : compact ? '18   AUTO' : 'USP   .45', side + 0.15,
    top - 17, heavy ? 104 : 84, heavy ? 68 : 53, compact ? '#e0e1d9' : '#384454');
}
