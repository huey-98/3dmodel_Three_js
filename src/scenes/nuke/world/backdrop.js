// 反应堆穹顶、冷却塔、厂房剪影和场内灯杆。纯视觉，不挡路。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { A_WALL_TOP, A_WEST } from '../layout.js';

// 合批后静态表面不受太阳光影响，沿经度在贴图里保留明暗和横向接缝。
export function roundCladding(color) {
  const map = canvasTex(256, 128, (c, w, h) => {
    const gradient = c.createLinearGradient(0, 0, w, 0);
    for (const [t, shade] of [[0, '#c8d5df'], [0.25, '#8294a7'], [0.65, '#abbccc'],
      [0.84, '#fbfaf4'], [1, '#c8d5df']]) gradient.addColorStop(t, shade);
    c.fillStyle = gradient;
    c.fillRect(0, 0, w, h);
    c.fillStyle = 'rgba(16,32,48,0.18)';
    for (let y = 0; y < h; y += 16) c.fillRect(0, y, w, 1);
  });
  return new THREE.MeshBasicMaterial({ map, color });
}

function towerShape(radius, height) {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = 0.62 + 0.84 * (t - 0.7) ** 2;
    pts.push(new THREE.Vector2(radius * k, height * t));
  }
  return new THREE.LatheGeometry(pts, 32);
}

function addTower(group, mat, x, z, height, radius) {
  const mesh = new THREE.Mesh(towerShape(radius, height), mat);
  mesh.position.set(x, 0, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.74, radius * 0.73, 1.1, 32), mat);
  lip.position.set(x, height + 0.2, z);
  lip.castShadow = false;
  lip.receiveShadow = false;
  group.add(lip);
}

function addDome(ctx, cladding, x, z, base, r, height) {
  const { group, kit } = ctx;
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(r, r, height, 36), cladding);
  drum.position.set(x, base - height / 2, z);
  group.add(drum);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(r, 36, 12, Math.PI / 2, Math.PI * 2, 0, Math.PI / 2), cladding);
  const rise = Math.min(r, height * 1.5);
  cap.scale.y = rise / r;
  cap.position.set(x, base, z);
  group.add(cap);
  // 纵肋从筒身沿球冠收至顶部检修平台，腰线沿赤道一周。
  const profile = [new THREE.Vector3(r, -height, 0)];
  for (let i = 0; i <= 10; i++) {
    const a = i * 0.145;
    profile.push(new THREE.Vector3(r * Math.cos(a), rise * Math.sin(a), 0));
  }
  const rib = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(profile), 16, 0.13, 5);
  for (let i = 0; i < 12; i++) {
    const mesh = new THREE.Mesh(rib, kit.dark);
    mesh.rotation.y = i * Math.PI / 6;
    mesh.position.copy(cap.position);
    group.add(mesh);
  }
  for (const [radius, y, h] of [[r + 0.14, base, 0.2], [r * 0.19, base + rise, 0.65]]) {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, h, 36), kit.beam);
    ring.position.set(x, y, z);
    group.add(ring);
  }
}

function addBlock(group, mat, x, y, z, w, h, d) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
}

function addFactory(group, mat, x, z, w, h, d) {
  addBlock(group, mat, x, h / 2, z, w, h, d);
  addBlock(group, mat, x - w * 0.18, h + 1.3, z, w * 0.32, 2.6, d * 0.38);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, h * 0.32, 8), mat);
  stack.position.set(x + w * 0.28, h + h * 0.14, z + d * 0.1);
  stack.castShadow = false;
  stack.receiveShadow = false;
  group.add(stack);
}

function addLamp(ctx, x, z) {
  const { group, kit } = ctx;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 7.2, 6), kit.metal);
  pole.position.set(x, 3.6, z);
  pole.castShadow = false;
  pole.receiveShadow = false;
  group.add(pole);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.32), kit.safetyYellow);
  head.position.set(x, 7.25, z);
  head.castShadow = false;
  head.receiveShadow = false;
  group.add(head);
}

export function buildBackdrop(ctx) {
  const { group } = ctx;
  const mat = roundCladding(0x6486ab);
  const cladding = roundCladding(0xf3eee3);
  const plant = new THREE.MeshBasicMaterial({ color: 0x7d90a2, fog: true });
  const plantDark = new THREE.MeshBasicMaterial({ color: 0x6a7d90, fog: true });
  // 西塔底缘在北界墙 (z=2) 以北，塔基不伸进填平后的匪家院子。
  addTower(group, mat, -36, -20, 51.5, 18);
  // 东塔底边让开铁板北墙 (z=-16.6)。
  addTower(group, mat, 33, -28, 54, 13);
  const hallMid = (A_WEST + 19.4) / 2;
  ctx.box(19.4 - A_WEST + 1.9, 0.9, 16.5, ctx.kit.beam, hallMid, A_WALL_TOP - 0.1, 22);
  addDome(ctx, cladding, hallMid, 22, A_WALL_TOP + 2.5, 7.4, 2.2);
  addDome(ctx, cladding, 60, -2, 12, 8.25, 12);
  addFactory(group, plant, -22, 90, 20, 26, 12);
  addFactory(group, plantDark, 10, 102, 26, 22, 14);
  addFactory(group, plant, 42, 86, 16, 32, 11);
  addFactory(group, plantDark, 74, 48, 14, 24, 16);
  addFactory(group, plant, -80, 40, 22, 20, 14);
  addLamp(ctx, -22, 62);
  addLamp(ctx, -4, 60);
  addLamp(ctx, 24, 62);
}
