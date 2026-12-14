import { LONG_X0, LONG_X1, LONG_Y, NS_INSERT, PIT_Y } from '../layout.js';

// 所有立面都贴在封闭墙上。u 沿街，d 从原墙面向街道量。
export function buildLongFacades({ box, kit, archPane, group }) {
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

  // 坑底南端：石基上的三跨盲拱，中央楼梯间高出屋面。
  const end = elevation('z', 70 + NS_INSERT, -1, PIT_Y);
  const cx = (LONG_X0 + LONG_X1) / 2;
  end.block(cx, 0, 11.98, 6.46, 0.08, kit.ochre);
  end.block(cx, 0, 11.98, 1.05, 0.14, kit.stoneWall);
  end.block(cx, 6.39, 12, 0.25, 0.39, kit.mass);
  const roof = LONG_Y + 6 - PIT_Y;
  end.block(cx, 6.64, 4.4, roof + 1.15 - 6.64, 3.2, kit.ochre, -3.12);
  end.block(cx, roof + 1.15, 4.68, 0.24, 3.58, kit.mass, -3.31);
  for (const x of [cx - 1, cx, cx + 1]) end.arch(x, 7.85, 0.55, 1.55, kit.recess, 0.1);
  for (const x of [cx - 3.8, cx, cx + 3.8]) {
    end.arch(x, 1.05, 3.22, 4.52, kit.plaster, 0.12);
    end.arch(x, 1.05, 2.83, 4.24, kit.recess, 0.15);
    end.arch(x, 1.05, 2.55, 4.05, kit.weathered, 0.17);
    end.block(x, 0.93, 3.28, 0.16, 0.29, kit.mass);
    end.arch(x, 2.02, 1.05, 1.89, kit.dark, 0.19);
    for (const dx of [-0.32, 0, 0.32]) end.block(x + dx, 2.02, 0.055, 1.78, 0.05, kit.iron, 0.2);
  }

  const east = elevation('x', LONG_X1, -1, PIT_Y);
  east.block(mid, 0, 15.42, 1.28, 0.09, kit.stoneWall);
  for (const offset of [-5, -1, 3, 7]) {
    east.windowBay(mid + offset, 5.26, kit.teal);
    east.block(mid + offset - 1.9, 0, 0.42, 8.12, 0.21, kit.mass);
  }
}
