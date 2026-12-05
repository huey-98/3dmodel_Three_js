// 地图外的冷却塔、厂房剪影和场内灯杆。纯视觉，不挡路，也不铺天空网格。
import * as THREE from 'three';

function towerShape(radius, height) {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = 0.62 + 1.15 * (t - 0.42) ** 2;
    pts.push(new THREE.Vector2(radius * k, height * t));
  }
  return new THREE.LatheGeometry(pts, 12);
}

function addTower(group, mat, x, z, height, radius) {
  const mesh = new THREE.Mesh(towerShape(radius, height), mat);
  mesh.position.set(x, 0, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 1.1, 12), mat);
  lip.position.set(x, height + 0.2, z);
  lip.castShadow = false;
  lip.receiveShadow = false;
  group.add(lip);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, height * 0.22, 10), mat);
  stack.position.set(x + radius * 0.15, height * 0.55, z);
  stack.castShadow = false;
  group.add(stack);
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
  const mat = new THREE.MeshBasicMaterial({ color: 0xa9b6c2, fog: true });
  const plant = new THREE.MeshBasicMaterial({ color: 0x7d90a2, fog: true });
  const plantDark = new THREE.MeshBasicMaterial({ color: 0x6a7d90, fog: true });
  addTower(group, mat, -92, -28, 44, 11);
  addTower(group, mat, 108, 24, 36, 9);
  addTower(group, mat, -18, 118, 40, 10);
  addFactory(group, plant, -22, 90, 20, 26, 12);
  addFactory(group, plantDark, 10, 102, 26, 22, 14);
  addFactory(group, plant, 42, 86, 16, 32, 11);
  addFactory(group, plantDark, 74, 48, 14, 24, 16);
  addFactory(group, plant, -80, 40, 22, 20, 14);
  addLamp(ctx, -22, 62);
  addLamp(ctx, 8, 63);
  addLamp(ctx, 24, 62);
}
