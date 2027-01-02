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

// 圆柱周向贴图：UV 的 u 绕圆周，v 沿轴向；配合 collar 旋转后画布顶边朝枪口 +Z。
// u=0.25 为 +X 侧面，u=0.75 为 -X 侧面，drawSide 内以毫米为单位正常左右绘制。
export function cylinderWrapMaterial(textures, { r, length, base, drawBase, drawSide, roughness = 0.34, metalness = 0.16 }) {
  const scale = 5;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(2 * Math.PI * r * scale);
  canvas.height = Math.round(length * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (drawBase) drawBase(ctx, canvas.width, canvas.height, scale);
  if (drawSide) {
    for (const [u, angle] of [[0.25, Math.PI / 2], [0.75, -Math.PI / 2]]) {
      ctx.save();
      ctx.translate(canvas.width * u, canvas.height / 2);
      ctx.rotate(angle);
      ctx.scale(scale, scale);
      drawSide(ctx);
      ctx.restore();
    }
  }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  textures.push(map);
  return new THREE.MeshStandardMaterial({ map, roughness, metalness });
}

// 平面印花贴片：透明底图案，双面各贴一张，共用一份材质以便合批。
export function decalPlanes(parent, textures, w, h, x, y, z, draw, ink = '#1e2329', rx = 0) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.max(64, Math.round(512 * h / w));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = ink;
  ctx.strokeStyle = ink;
  draw(ctx, canvas.width, canvas.height);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  textures.push(map);
  const material = new THREE.MeshStandardMaterial({ map, alphaTest: 0.3, roughness: 0.42, metalness: 0.08 });
  for (const side of [-1, 1]) {
    const geo = new THREE.PlaneGeometry(w / 1000, h / 1000);
    const mesh = mount(parent, geo, material, side * x, y, z);
    mesh.rotation.x = rx;
    mesh.rotation.y = side * Math.PI / 2;
  }
  return material;
}

export function drawHeart(ctx, x, y, size, fill = true) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.32);
  ctx.bezierCurveTo(x - size * 0.55, y - size * 0.12, x - size * 0.52, y - size * 0.55, x, y - size * 0.24);
  ctx.bezierCurveTo(x + size * 0.52, y - size * 0.55, x + size * 0.55, y - size * 0.12, x, y + size * 0.32);
  if (fill) ctx.fill();
  else ctx.lineWidth = size * 0.08, ctx.stroke();
}

export function drawCross(ctx, cx, cy, arm, width) {
  ctx.save();
  ctx.translate(cx, cy);
  for (const angle of [Math.PI / 4, -Math.PI / 4]) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillRect(-arm, -width / 2, arm * 2, width);
    ctx.restore();
  }
  ctx.restore();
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

