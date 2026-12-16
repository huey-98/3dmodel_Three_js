import * as THREE from 'three';
import { PIT_EDGE, ADOOR_S_Z, LONG_X0, LONG_X1, LONG_Y, NS_INSERT, PIT_Y } from '../layout.js';

// 所有立面都贴在封闭墙上。u 沿街，d 从原墙面向街道量。
export function buildLongFacades({ box, kit, platform, solid, archPane, group }) {
  function elevation(axis, face, side, base) {
    function block(u, bottom, width, height, depth, mat, d = 0) {
      const y = base + bottom + height / 2;
      const p = face + side * (d + depth / 2);
      if (axis === 'x') box(depth, height, width, mat, p, y, u);
      else box(width, height, depth, mat, u, y, p);
    }
    function arch(u, bottom, w, h, mat, d) {
      const pane = archPane(w, h, mat);
      const p = face + side * d;
      if (axis === 'x') {
        pane.rotation.y = side * Math.PI / 2;
        pane.position.set(p, base + bottom, u);
      } else {
        pane.rotation.y = side < 0 ? Math.PI : 0;
        pane.position.set(u, base + bottom, p);
      }
      group.add(pane);
    }
    function windowBay(u, bottom, paint) {
      arch(u, bottom, 1.56, 2.25, kit.mass, 0.11);
      arch(u, bottom, 1.25, 2.06, kit.recess, 0.13);
      block(u, bottom - 0.13, 1.94, 0.14, 0.43, kit.plaster);
      for (const s of [-1, 1]) {
        block(u + s * 0.31, bottom, 0.56, 1.38, 0.07, paint, 0.14);
        for (const y of [0.18, 1.12]) {
          block(u + s * 0.31, bottom + y, 0.52, 0.07, 0.04, kit.iron, 0.21);
        }
      }
    }
    return { block, arch, windowBay };
  }

  // 广场西侧：卷帘上方的条纹挑篷和二层住宅。
  const shop = elevation('x', 14, 1, LONG_Y);
  const center = 62 + NS_INSERT;
  shop.block(center, 3.2, 5.96, 5.24, 0.08, kit.plaster);
  shop.block(center, 8.42, 6.16, 0.24, 0.4, kit.mass);
  for (const offset of [-1.92, 0, 1.92]) shop.windowBay(center + offset, 4.44, kit.teal);
  for (let i = -6; i <= 6; i++) {
    const cloth = i % 2 ? kit.curbWhite : kit.teal;
    const u = center + i * 0.44;
    shop.block(u, 2.92, 0.44, 0.09, 1.17, cloth, 0.21);
    shop.block(u, 2.69, 0.44, 0.23, 0.07, cloth, 1.31);
  }

  // 广场东沿：连续白灰院墙，间隔设置彩绘门和陶色压顶。
  const yard = elevation('x', LONG_X0 - 0.7, -1, LONG_Y);
  const mid = 62.25 + NS_INSERT;
  yard.block(mid, 0, 23.4, 5.94, 0.06, kit.plaster);
  yard.block(mid, 0, 23.4, 0.72, 0.11, kit.stoneWall);
  yard.block(mid, 5.82, 23.4, 0.17, 0.26, kit.shutter);
  for (const offset of [-8, -4, 0, 4, 8]) {
    const u = mid + offset;
    yard.block(u - 2, 0, 0.35, 5.81, 0.19, kit.mass);
    if (offset === -4 || offset === 8) {
      yard.arch(u, 0, 2.72, 3.86, kit.ochre, 0.13);
      yard.arch(u, 0, 2.28, 3.55, kit.recess, 0.15);
      yard.arch(u, 0, 2.09, 3.36, kit.teal, 0.17);
      yard.block(u, 0, 0.04, 3.35, 0.02, kit.dark, 0.17);
      for (const y of [0.36, 2.13]) yard.block(u, y, 2.02, 0.08, 0.03, kit.iron, 0.19);
    } else yard.windowBay(u, 2.49, kit.shutter);
  }

  const gate = elevation('z', ADOOR_S_Z, 1, LONG_Y);
  gate.block(19.96, 0, 11.88, 1.16, 0.12, kit.limestone);
  gate.block(19.96, 5.3, 11.88, 0.22, 0.32, kit.limestone);
  for (const x of [17.2, 21.2]) {
    for (let j = -2; j <= 2; j++) gate.block(x + j * 0.27, 2.8, 0.05, 2, 0.06, kit.jade, 0.36);
  }
  for (const x of [26.42, 33.58]) {
    gate.block(x, 0, 0.69, 8.5, 0.34, kit.limestone, 0.36);
    gate.block(x, 8.34, 0.88, 0.25, 0.5, kit.plaster, 0.36);
  }

  // 坑底白灰塔楼与中央三联高窗。
  const end = elevation('z', 70 + NS_INSERT, -1, PIT_Y);
  const cx = (LONG_X0 + LONG_X1) / 2;
  for (const offset of [-4, 0, 4]) {
    const u = cx + offset;
    const h = offset ? 11.2 : 10.4;
    end.block(u, 0, 4, h, 2.14, offset ? kit.plaster : kit.facade, -2.04);
    end.block(u, 0, 4, 0.84, 0.15, kit.limestone);
    end.block(u, h - 0.54, 4, 0.38, 0.19, kit.archLattice);
    end.block(u, h - 0.16, 4, 0.16, 2.4, kit.jade, -2.14);
    for (let i = -2; i <= 2; i++) {
      end.block(u + i * 0.78, h, 0.45, 0.43, 0.4, kit.plaster, -0.25);
      end.block(u + i * 0.78, h + 0.43, 0.22, 0.19, 0.31, kit.plaster, -0.2);
    }
  }
  for (const x of [cx - 1.24, cx, cx + 1.24]) {
    end.arch(x, 6.28, 1.08, 2.68, kit.limestone, 0.13);
    end.arch(x, 6.4, 0.85, 2.42, kit.iron, 0.15);
    for (const d of [-0.27, 0, 0.27]) end.block(x + d, 6.4, 0.05, 2.18, 0.04, kit.jade, 0.16);
    for (const y of [6.6, 7.25, 7.9, 8.47]) end.block(x, y, 0.85, 0.05, 0.05, kit.jade, 0.19);
    end.block(x, 6.18, 1.14, 0.16, 0.34, kit.mass);
  }
  end.block(36.4, 0, 1.84, 3.5, 0.19, kit.limestone);
  end.block(36.4, 0, 1.37, 3.26, 0.06, kit.iron, 0.2);
  end.block(36.4, 3.46, 2.16, 0.18, 0.52, kit.jade);

  const west = elevation('x', LONG_X0 + 0.1, 1, PIT_Y);
  west.block(70.25, 0, 19.48, 9.3, 0.08, kit.limestone);
  west.block(70.25, 9.25, 19.48, 0.26, 0.25, kit.mass);
  const east = elevation('x', LONG_X1, -1, PIT_Y);
  east.block(70, 0, 19.98, 10.1, 0.07, kit.plaster);
  east.windowBay(69, 6.2, kit.shutter);

  // 坑沿的石栏与电杆。
  const top = LONG_Y + 0.9;
  const start = ADOOR_S_Z + 2;
  box(0.38, 0.55, 6, kit.plaster, PIT_EDGE + 0.2, top + 0.275, start + 3);
  box(0.46, 0.12, 6, kit.mass, PIT_EDGE + 0.2, top + 0.61, start + 3);
  platform(PIT_EDGE, PIT_EDGE + 0.43, start, start + 6, top + 0.67, top);
  box(0.2, 8, 0.2, kit.timber, PIT_EDGE + 0.2, top + 4, start + 0.35);

  solid(PIT_EDGE + 0.1, PIT_EDGE + 0.3, start + 0.25, start + 0.45);
  const sign = elevation('z', start - 0.38, -1, LONG_Y);
  sign.block(PIT_EDGE + 0.2, 0, 1.32, 1.35, 0.37, kit.plaster, -0.37);
  sign.block(PIT_EDGE + 0.2, 1.35, 1.42, 0.12, 0.46, kit.mass, -0.42);
  platform(PIT_EDGE - 0.46, PIT_EDGE + 0.86, start - 0.38, start, top + 0.57, LONG_Y);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.44), kit.pitSign);
  plaque.rotation.y = Math.PI;
  plaque.position.set(PIT_EDGE + 0.2, LONG_Y + 1.08, start - 0.39);
  group.add(plaque);

  // A 大东侧粉墙沿着坡道连续抬高。
  const street = elevation('x', LONG_X1, -1, LONG_Y);
  for (let i = 0; i < 6; i++) {
    const z = 5 + i * 10;
    const h = [11, 10, 8.6, 9.6, 8, 9][i];
    street.block(z, 0, 10, h, 0.08, i % 2 ? kit.plaster : kit.facade);
    street.block(z, h - 0.32, 10, 0.26, 0.29, kit.mass);
    street.block(z, 0, 10, 1.22, 0.11, i === 1 ? kit.jade : kit.limestone);
    for (const u of [z - 2.35, z + 2.35]) {
      const y = h - 3.6;
      street.block(u, y, 1.65, 2.1, 0.14, kit.recess);
      street.block(u, y, 1.48, 2, 0.16, kit.stoneWall);
      street.block(u, y - 0.14, 1.92, 0.16, 0.38, kit.plaster);
      for (const side of [-1, 1]) {
        const edge = u + side * 1.22;
        street.block(edge, y, 0.73, 2.1, 0.18, kit.shutter);
        for (let j = 0; j < 6; j++) street.block(edge, y + 0.16 + 0.34 * j, 0.68, 0.05, 0.05, kit.timber, 0.18);
      }
      if (i >= 2) {
        street.block(u, 0, 3.7, 3.36, 0.16, kit.stoneWall);
        for (let j = 1; j < 12; j++) street.block(u, j * 0.27, 3.65, 0.04, 0.04, kit.iron, 0.16);
        street.block(u, 3.36, 3.95, 0.2, 0.54, kit.jade);
      }
    }
  }
}
