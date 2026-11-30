// 地图外的冷却塔剪影。淡蓝灰，不挡路，也不铺天空网格。
import * as THREE from 'three';

function towerShape(radius, height) {
  const pts = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const k = 0.62 + 1.15 * (t - 0.42) ** 2;
    pts.push(new THREE.Vector2(radius * k, height * t));
  }
  return new THREE.LatheGeometry(pts, 20);
}

function addTower(group, mat, x, z, height, radius) {
  const mesh = new THREE.Mesh(towerShape(radius, height), mat);
  mesh.position.set(x, 0, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
  const lip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.02, 1.1, 20), mat);
  lip.position.set(x, height + 0.2, z);
  lip.castShadow = false;
  lip.receiveShadow = false;
  group.add(lip);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, height * 0.22, 10), mat);
  stack.position.set(x + radius * 0.15, height * 0.55, z);
  stack.castShadow = false;
  group.add(stack);
}

export function buildBackdrop(ctx) {
  const { group } = ctx;
  const mat = new THREE.MeshBasicMaterial({ color: 0xa9b6c2, fog: true });
  addTower(group, mat, -92, -28, 44, 11);
  addTower(group, mat, 108, 24, 36, 9);
  addTower(group, mat, -18, 118, 40, 10);
}
