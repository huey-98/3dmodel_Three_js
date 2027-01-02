// 地面包点字和 Cedar Creek 招牌。薄盒贴地，不挡人。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';
import { SPAWNS, ZONES, FLOOR_Y, B_Y, CT_Y, A_WEST } from '../layout.js';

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
  const b = SPAWNS.b;
  // B 字标贴在新格栅西侧空地，避开中心反应罐与出生点视线。
  if (b) putDecal(group, 'B', 9.55, b.y ?? B_Y, 18.15, 1.45, '#e2f4ff');

  const mat = new THREE.MeshStandardMaterial({ map: signTex(), roughness: 0.62, metalness: 0.05 });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.48, 0.08), mat);
  sign.position.set((A_WEST + 20) / 2, 8.6, 32.85);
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
    box(cw, ch, cd, kit.redBox, cx, CT_Y + ch / 2, cz);
    platform(cx - cw / 2, cx + cw / 2, cz - cd / 2, cz + cd / 2, CT_Y + ch, CT_Y);
    solid(cx - cw / 2, cx + cw / 2, cz - cd / 2, cz + cd / 2, CT_Y, CT_Y + ch);
  }
}
