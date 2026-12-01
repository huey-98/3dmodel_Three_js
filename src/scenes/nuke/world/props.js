// 地面包点字和 Cedar Creek 招牌。薄盒贴地，不挡人。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { MARKS, SPAWNS, ZONES, FLOOR_Y, B_Y } from '../layout.js';

function zoneByName(name) {
  for (const z of ZONES) if (z.name === name) return z;
  return null;
}

function letterTex(ch, color) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, w * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.font = 'bold 148px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, w / 2, h / 2 + 8);
  });
}

function plaqueTex(ch) {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#c81018';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f7f8fa';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f7f8fa';
    ctx.font = 'bold 78px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(ch, w / 2, h / 2 + 4);
  });
}

function signTex() {
  return canvasTex(256, 64, (ctx, w, h) => {
    ctx.fillStyle = '#e7eef3';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#1d6b45';
    ctx.fillRect(0, 0, 12, h);
    ctx.fillStyle = '#16324a';
    ctx.font = 'bold 28px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CEDAR CREEK', w / 2 + 6, h / 2);
  });
}

// 字贴在出生点附近；若会伸进罐体，就沿远离罐心的方向挪开。
function clearOfTank(x, z, tank, radius, size) {
  if (!tank) return { x, z };
  const dx = x - tank.x;
  const dz = z - tank.z;
  const len = Math.hypot(dx, dz);
  const need = radius + size * 0.5 + 0.2;
  if (len >= need) return { x, z };
  const nx = len ? dx / len : 0;
  const nz = len ? dz / len : -1;
  const push = need - len;
  return { x: x + nx * push, z: z + nz * push };
}

function putDecal(group, ch, x, y, z, size, color) {
  const mat = new THREE.MeshStandardMaterial({
    map: letterTex(ch, color),
    transparent: true,
    depthWrite: false,
    roughness: 0.85,
    metalness: 0,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(size, 0.012, size), mat);
  mesh.position.set(x, y + 0.02, z);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  group.add(mesh);
}

export function buildProps(ctx) {
  const { group } = ctx;
  const a = SPAWNS.a;
  const b = SPAWNS.b;
  if (a) {
    const spot = clearOfTank(a.x, a.z, MARKS.aCanisters, 2.4, 3.4);
    putDecal(group, 'A', spot.x, a.y ?? FLOOR_Y, spot.z, 3.4, '#f4f7fa');
  }
  if (b) {
    const spot = clearOfTank(b.x, b.z, MARKS.bCanister, 1.45, 4.2);
    putDecal(group, 'B', spot.x, b.y ?? B_Y, spot.z, 4.2, '#f0f3c8');
  }

  const lobby = zoneByName('大厅');
  const roof = MARKS.lobbyRoof;
  const x = lobby ? (lobby.x0 + lobby.x1) / 2 : roof ? (roof.x0 + roof.x1) / 2 : null;
  const z = lobby ? lobby.z1 + 0.45 : roof ? roof.z1 + 0.45 : null;
  if (x == null) return;
  const mat = new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.62, metalness: 0.05 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.78, 0.08), mat);
  sign.position.set(x, FLOOR_Y + 3.2, z);
  sign.castShadow = true;
  sign.receiveShadow = true;
  group.add(sign);

  const { box, platform, solid, kit } = ctx;
  const bags = [
    [19.1, 24.3, 0.9, 0.48],
    [18.2, 23.4, 0.85, 0.42],
  ];
  for (const [bx, bz, bw, bh] of bags) {
    box(bw, bh, 0.55, kit.crate, bx, FLOOR_Y + bh / 2, bz);
    platform(bx - bw / 2, bx + bw / 2, bz - 0.28, bz + 0.28, FLOOR_Y + bh, FLOOR_Y);
    solid(bx - bw / 2, bx + bw / 2, bz - 0.28, bz + 0.28, FLOOR_Y, FLOOR_Y + bh);
  }

  const ct = zoneByName('警家');
  if (ct) {
    const cx = 46.2;
    const cz = 19;
    const cw = 1.3;
    const ch = 1.15;
    const cd = 0.9;
    box(cw, ch, cd, kit.redBox, cx, FLOOR_Y + ch / 2, cz);
    platform(cx - cw / 2, cx + cw / 2, cz - cd / 2, cz + cd / 2, FLOOR_Y + ch, FLOOR_Y);
    solid(cx - cw / 2, cx + cw / 2, cz - cd / 2, cz + cd / 2, FLOOR_Y, FLOOR_Y + ch);
  }

  const aMat = new THREE.MeshStandardMaterial({ map: plaqueTex('A'), roughness: 0.5, metalness: 0.16 });
  const aPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.72, 0.72), aMat);
  aPlaque.position.set(10.35, FLOOR_Y + 1.7, 18.2);
  aPlaque.castShadow = true;
  group.add(aPlaque);

  const bSite = zoneByName('B 包点');
  if (bSite) {
    const bMat = new THREE.MeshStandardMaterial({ map: plaqueTex('B'), roughness: 0.5, metalness: 0.16 });
    const bPlaque = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.08), bMat);
    bPlaque.position.set((bSite.x0 + bSite.x1) / 2, B_Y + 1.85, bSite.z0 + 0.7);
    bPlaque.castShadow = true;
    group.add(bPlaque);
  }
}
