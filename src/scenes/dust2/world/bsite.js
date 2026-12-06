// B 包点：后平台、低矮围挡与可跳的掩体，保留 B 洞、窗口和 B 门动线。
import * as THREE from 'three';
import { B_Y, CT_Y, VOID_Y } from '../layout.js';

function buildBWindow(ctx) {
  const { kit, volume, platform, solid, crate } = ctx;
  const wallX0 = -9.6, wallX1 = -9.02;
  const openingZ0 = 7.45, openingZ1 = 9.55;
  const centerZ = (openingZ0 + openingZ1) / 2;
  const sillY = B_Y + 1.95;
  const lintelY = sillY + 2.7;
  const wallTop = B_Y + 5.25;

  // 接上东墙两侧原有墙段，只在窗台和过梁之间留通口。
  for (const [z0, z1] of [[6, openingZ0], [openingZ1, 11]]) {
    volume(wallX0, wallX1, VOID_Y, wallTop, z0, z1, kit.sand);
    solid(wallX0, wallX1, z0, z1);
  }
  volume(wallX0, wallX1, VOID_Y, sillY - 0.16, openingZ0, openingZ1, kit.sand);
  volume(wallX0, wallX1, sillY - 0.16, sillY, openingZ0, openingZ1, kit.mass);
  platform(wallX0, wallX1, openingZ0, openingZ1, sillY, VOID_Y);
  volume(wallX0, wallX1, lintelY, wallTop, openingZ0, openingZ1, kit.sand);
  solid(wallX0, wallX1, openingZ0, openingZ1, lintelY);

  const stepSize = 1.2;
  crate(stepSize, wallX0 - stepSize / 2, centerZ, B_Y);

  // 沙地比场内低 3 米，从矮箱和叠箱逐级跳上窗外木架。
  const outerLowX = -4.75, outerStackX = -6.2;
  crate(stepSize, outerLowX, centerZ, CT_Y);
  crate(stepSize, outerStackX, centerZ, CT_Y);
  crate(stepSize, outerStackX, centerZ, CT_Y + stepSize);
  const deckX1 = -7.12;
  const deckTop = CT_Y + 3.65;
  const deckBottom = deckTop - 0.18;
  volume(wallX1, deckX1, deckBottom, deckTop, openingZ0, openingZ1, kit.wood);
  platform(wallX1, deckX1, openingZ0, openingZ1, deckTop, deckBottom);
  for (const z0 of [openingZ0, openingZ1 - 0.22]) {
    volume(deckX1 - 0.24, deckX1, CT_Y, deckBottom, z0, z0 + 0.22, kit.beam);
    solid(deckX1 - 0.24, deckX1, z0, z0 + 0.22, CT_Y, deckBottom);
  }
}

export function buildBSite(ctx) {
  const { kit, box, volume, platform, solid, crate } = ctx;
  const stoneFace = kit.ochre;
  const stoneCap = kit.plaster;
  const crateBand = kit.iron;

  buildBWindow(ctx);

  // 窗与 B 门之间的红色标记贴在东墙朝场地的一面。
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), kit.letterB);
  sign.position.set(-9.62, B_Y + 2.7, 11.5);
  sign.rotation.y = -Math.PI / 2;
  ctx.group.add(sign);

  // 西北角 Back Plat：0.9 m 高，东侧三段踏步通往场地。
  platform(-37, -30, 4, 10, B_Y + 0.9, B_Y);
  // 赭色基座与石铺面在 +0.14 交接，台面仍精确落在 +0.9。
  volume(-37, -30, B_Y, B_Y + 0.14, 4, 10, stoneFace);
  volume(-37, -30, B_Y + 0.14, B_Y + 0.9, 4, 10, kit.cobble);
  for (let i = 0; i < 3; i++) {
    const x0 = -30 + i;
    const top = B_Y + 0.9 - (i + 1) * 0.3;
    if (top <= B_Y) continue;
    volume(x0, x0 + 1, B_Y, B_Y + 0.1, 7, 10, stoneFace);
    volume(x0, x0 + 1, B_Y + 0.1, top, 7, 10, kit.cobble);
    platform(x0, x0 + 1, 7, 10, top, B_Y);
  }

  // 平台北侧短挡墙，南侧留开口通 B 洞。
  box(0.4, 0.96, 3.0, kit.sand, -29.8, B_Y + 1.38, 5.5);
  solid(-30, -29.6, 4, 7, B_Y + 0.9, B_Y + 2.0);
  box(0.4, 0.14, 3.0, stoneCap, -29.8, B_Y + 1.93, 5.5);
  box(1.8, 0.96, 0.4, kit.sand, -36.1, B_Y + 1.38, 10);
  solid(-37, -35.2, 9.8, 10.2, B_Y + 0.9, B_Y + 2.0);
  box(1.8, 0.14, 0.4, stoneCap, -36.1, B_Y + 1.93, 10);

  // 大箱、双层箱和靠窗默认箱，均登记可站箱顶。
  crate(2.2, -24.5, 12.8, B_Y);
  crate(1.4, -20.5, 9.0, B_Y);
  crate(1.4, -20.5, 9.0, B_Y + 1.4);
  crate(1.4, -16.8, 6.1, B_Y);
  crate(1.3, -34.8, 6.0, B_Y + 0.9);

  // 细铁绑带区分中央箱堆，不改变箱体外廓。
  for (const [x, z, size, y] of [
    [-24.5, 12.8, 2.2, B_Y], [-20.5, 9.0, 1.4, B_Y], [-20.5, 9.0, 1.4, B_Y + 1.4],
    [-16.8, 6.1, 1.4, B_Y],
  ]) {
    const bandY = y + 0.18;
    box(size + 0.035, 0.09, 0.045, crateBand, x, bandY, z - size / 2 - 0.01);
    box(size + 0.035, 0.09, 0.045, crateBand, x, bandY, z + size / 2 + 0.01);
  }

  // 场地零星桶和矮石垛。
  box(1.8, 0.7, 0.8, kit.sandbag, -26, B_Y + 0.35, 17);
  platform(-26.9, -25.1, 16.6, 17.4, B_Y + 0.7, B_Y);
  box(0.7, 0.9, 0.7, kit.blue, -23.0, B_Y + 0.45, 17.5);
  solid(-23.35, -22.65, 17.15, 17.85, B_Y, B_Y + 0.9);
}
