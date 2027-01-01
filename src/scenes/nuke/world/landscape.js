import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';

// 将山脊与薄云画在同一张全景图上，不随玩家平移。
export function createSky() {
  const sky = canvasTex(2048, 1024, (c, w, h) => {
    const gradient = c.createLinearGradient(0, h * 0.22, 0, h * 0.51);
    gradient.addColorStop(0, '#285389');
    gradient.addColorStop(0.6, '#6799c8');
    gradient.addColorStop(1, '#d7e4e8');
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    c.save();
    c.scale(1, 0.17);
    const cloud = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    cloud.addColorStop(0, 'rgba(255,255,255,0.18)');
    cloud.addColorStop(1, 'rgba(255,255,255,0)');
    for (let i = 0; i < 160; i++) {
      const r = 18 + 58 * Math.random();
      c.save();
      c.translate(90 + Math.random() * (w - 180), (300 + Math.random() * 160) / 0.17);
      c.scale(r, r);
      c.fillStyle = cloud;
      c.fillRect(-1, -1, 2, 2);
      c.restore();
    }
    c.restore();
    for (const [base, color] of [[474, '#708b98'], [488, '#536f6c'], [501, '#435c54']]) {
      c.fillStyle = color;
      c.beginPath();
      c.moveTo(0, h);
      for (let x = 0; x <= w; x++) {
        const a = x / w * 2 * Math.PI + base;
        c.lineTo(x, base + 8 * Math.sin(8 * a) + 5 * Math.cos(19 * a) + 3 * Math.sin(41 * a) + Math.random() * 4);
      }
      c.lineTo(w, h);
      c.fill();
    }
  });
  sky.mapping = THREE.EquirectangularReflectionMapping;
  return sky;
}

// 南侧围栏外的厂区道路和草坡不参与碰撞。
export function buildVerge({ box, kit }) {
  const map = canvasTex(128, 128, (c, w, h) => {
    c.fillStyle = '#808957';
    c.fillRect(0, 0, w, h);
    for (const color of ['#535f38', '#a8a66a', '#b8b585']) {
      c.fillStyle = color;
      for (let i = 0; i < 2000; i++) c.fillRect(Math.random() * w, Math.random() * h, 1, 2);
    }
  });
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const grass = new THREE.MeshBasicMaterial({ map });
  box(96, 0.2, 5, kit.yard, 6, -0.1, 68.5);
  for (const z of [66.25, 70.75]) box(96, 0.015, 0.11, kit.trim, 6, 0.01, z);
  // 各层宽度错开几厘米，远端草坡的侧面不共面。
  box(96.04, 0.2, 27, grass, 6, -0.16, 84.5);
  box(96.02, 0.16, 0.26, kit.concrete, 6, 0.02, 71);
  box(96.06, 0.3, 7, grass, 6, 0.46, 74.5).rotation.x = -0.16;
  box(96.08, 0.3, 9, grass, 6, 0.46, 82.4).rotation.x = 0.125;
}
