// A 包点立面：药房、宫殿、悬空高架的桥墩、楼北巷的新楼与楼北脸的壁灯、A 大路沿。
// 向南看：A 小楼梯上来是 1 m 厚的悬空桥面（x[21.9,26.5] z[16,24.2]，宽 4.6 m），桥下通到楼北巷。
// A 斜坡在绿线以北：低端 z=16 接 A 大，向北升到 z=0 进东段包点（16 m 缓坡）。西段台地南墙仍在 z=16 接天桥。宫殿贴北缘 A_SITE_Z0。
import * as THREE from 'three';
import { A_PLAT_Y, A_SITE_Z0, ADOOR_S_Z, LONG_X0, LONG_X1, LONG_Y, CT_Y } from '../layout.js';

export function buildASite(ctx) {
  pharmacyFacade(ctx);
  backBlock(ctx);
  palaceBuilding(ctx);
  platformEdge(ctx);
  platformPiers(ctx);
  longStreetDressing(ctx);
}

function pharmacyFacade(ctx) {
  const { kit, box, volume, group, solid } = ctx;
  const face = LONG_X0 + 0.04;
  const y0 = LONG_Y;
  const zA = 35.0;                    // 药房北界 = A 后巷南界面
  const zB = 42.0;                    // 南界与 A 门北侧空地北沿齐平
  const shopZ = 38.5;                 // 铺面中心
  volume(LONG_X0 - 5.98, LONG_X0 - 0.02, y0 + 6.4, y0 + 9.2, zA, zB, kit.weathered);

  // A 大侧立面：整段实墙挡死，铺面只是贴在墙前的装饰（药房后面是实心楼体，不是通路）
  box(0.28, 8.6, 3.1, kit.weathered, face, y0 + 4.3, 36.55);
  box(0.28, 8.6, 3.3, kit.weathered, face, y0 + 4.3, 40.35);
  box(0.28, 5.4, 1.1, kit.weathered, face, y0 + 5.9, shopZ);
  solid(LONG_X0 - 0.1, LONG_X0 + 0.18, zA, zB);

  box(0.2, 0.35, 7.4, kit.mass, face + 0.08, y0 + 8.6, 38.5);
  for (let z = 35.6; z < 41.6; z += 1.5) {
    box(0.22, 0.28, 0.9, kit.mass, face + 0.12, y0 + 8.9, z);
  }

  // 券门凹面 + 门头 + 绿十字 + PHARMACIE 竖幅
  const rec = ctx.archPane(1.6, 2.9, kit.recess);
  rec.position.set(face + 0.2, y0, shopZ);
  rec.rotation.y = Math.PI / 2;
  group.add(rec);
  box(0.08, 2.6, 1.4, kit.dark, face + 0.28, y0 + 1.3, shopZ);
  box(0.62, 0.16, 2.9, kit.mass, face + 0.45, y0 + 2.92, shopZ);
  box(0.18, 0.78, 2.8, kit.greenPaint, face + 0.36, y0 + 3.39, shopZ);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.67), kit.pharmacySign);
  sign.rotation.y = Math.PI / 2;
  sign.position.set(face + 0.46, y0 + 3.39, shopZ);
  group.add(sign);

  const cross = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), kit.cross);
  cross.position.set(face + 0.36, y0 + 5.0, shopZ);
  cross.rotation.y = Math.PI / 2;
  group.add(cross);

  const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 3.4), kit.banner);
  banner.position.set(face + 0.36, y0 + 3.7, 36.5);
  banner.rotation.y = Math.PI / 2;
  group.add(banner);
  box(0.12, 3.5, 0.9, kit.greenPaint, face + 0.28, y0 + 3.7, 36.5);

  box(0.18, 1.1, 1.3, kit.iron, face + 0.1, y0 + 3.55, 42.4);
  for (let i = -2; i <= 2; i++) box(0.05, 1.0, 0.05, kit.iron, face + 0.18, y0 + 3.55, 42.4 + i * 0.22);
  for (let j = -1; j <= 1; j++) box(0.05, 0.05, 1.2, kit.iron, face + 0.18, y0 + 3.55 + j * 0.36, 42.4);

  box(0.28, 0.7, 0.5, kit.iron, face + 0.2, y0 + 0.7, 36.2);
  box(0.12, 2.2, 0.12, kit.iron, face + 0.22, y0 + 1.4, 37.4);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.4, 8), kit.iron);
  pipe.position.set(face + 0.2, y0 + 1.7, 41.2);
  pipe.castShadow = true;
  group.add(pipe);

  box(0.22, 1.6, 1.2, kit.recess, face + 0.1, y0 + 6.8, 36.6);
  box(0.22, 1.6, 1.2, kit.recess, face + 0.1, y0 + 6.8, 40.4);
  box(0.08, 1.4, 1.0, kit.dark, face + 0.22, y0 + 6.8, 36.6);
  box(0.08, 1.4, 1.0, kit.dark, face + 0.22, y0 + 6.8, 40.4);

  box(0.3, 6.4, 4.2, kit.sand, LONG_X0 + 0.1, y0 + 3.2, 39.6);
  box(0.5, 0.4, 4.4, kit.mass, LONG_X0 + 0.15, y0 + 6.5, 38.6);
  box(1.6, 1.8, 1.6, kit.sand, LONG_X0 - 3, y0 + 8.2, 38.6);

  for (const z of [36.6, 40.4]) {
    box(0.46, 0.13, 1.96, kit.plaster, face + 0.35, y0 + 6.06, z);
    box(0.06, 1.38, 0.05, kit.mass, face + 0.31, y0 + 6.8, z);
    for (const side of [-1, 1]) {
      const edge = z + side * 0.71;
      box(0.1, 1.4, 0.4, kit.greenPaint, face + 0.28, y0 + 6.8, edge);
      for (let i = 0; i < 7; i++) {
        box(0.05, 0.06, 0.34, kit.greenPaint, face + 0.35, y0 + 6.26 + i * 0.18, edge);
      }
    }
  }

  // 屋顶接收器，反射面与馈源共用倾斜轴。
  const mast = face - 1.05;
  box(0.13, 1.32, 0.13, kit.iron, mast, y0 + 9.8, 40.6);
  const dish = new THREE.Group();
  dish.position.set(mast, y0 + 10.43, 40.6);
  dish.rotation.set(0, -0.64, -0.93, 'YXZ');
  const profile = Array.from({ length: 6 }, (_, i) => new THREE.Vector2(i * 0.16, i * i * 0.008));
  const shell = new THREE.LatheGeometry(profile, 24);
  dish.add(new THREE.Mesh(shell, kit.plaster));
  const reverse = shell.clone();
  const indices = reverse.index.array;
  for (let i = 0; i < indices.length; i += 3) {
    [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  }
  reverse.computeVertexNormals();
  dish.add(new THREE.Mesh(reverse, kit.mass));
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.67, 6), kit.iron);
  stem.position.y = 0.335;
  const feed = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 8), kit.dark);
  feed.position.y = 0.67;
  dish.add(stem, feed);
  group.add(dish);
  box(0.09, 0.9, 0.09, kit.iron, mast, y0 + 9.6, 35.5);
  addWire(group, dish.position, new THREE.Vector3(mast, y0 + 10, 35.5), 1.2, kit.wire);
}

// A 后巷南侧的新楼：x[26, LONG_X0] z[26,35] 填成一栋 12 米高的楼体（随 A 大西移后宽 8 m）。
// 后巷因此收到楼北一条巷子（z 16..26）：警家↔后巷直连、从通道东沿跳下来的落点、
// 东包点西南的后坡拆除后，整条低层巷子保持同一标高。南面贴药房北脸，东面贴 A 大西墙，都留 6 cm 防共面。
function backBlock(ctx) {
  const { kit, box, block, group } = ctx;
  const x0 = 26.0, x1 = LONG_X0 - 0.06, z0 = 26.0, z1 = 34.94;
  const top = 12.0;
  const y0 = CT_Y;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  block(x0, x1, z0, z1, top, kit.ochre);
  box(x1 - x0 + 0.2, 0.3, z1 - z0 + 0.2, kit.mass, cx, top + 0.15, cz);
  box(x1 - x0 - 1.6, 0.45, 0.5, kit.mass, cx, top + 0.5, z0 + 0.1);

  // 北立面（朝楼北巷）：抹灰墙皮 + 三层连排窗
  const nz = z0 - 0.18;
  box(x1 - x0 - 0.6, top - y0 - 1.2, 0.24, kit.plaster, cx, (y0 + top) / 2 + 0.2, nz);
  for (const wx of [27.4, 29.8, 32.2]) {
    for (const wy of [y0 + 4.9, y0 + 8.3]) {
      box(1.3, 1.6, 0.14, kit.recess, wx, wy, nz - 0.12);
      box(1.1, 1.4, 0.08, kit.dark, wx, wy, nz - 0.2);
      box(1.5, 0.14, 0.3, kit.mass, wx, wy + 0.95, nz - 0.14);
    }
  }

  // 底层铺面：券门 + 绿雨棚 + 竖幅
  const shopX = 30.0;
  const rec = ctx.archPane(2.2, 3.0, kit.recess);
  rec.position.set(shopX, y0, nz - 0.1);
  rec.rotation.y = Math.PI;
  group.add(rec);
  box(2.0, 2.8, 0.08, kit.dark, shopX, y0 + 1.4, nz - 0.16);
  box(2.5, 0.18, 0.4, kit.mass, shopX, y0 + 3.05, nz - 0.14);
  box(3.4, 0.12, 1.5, kit.greenPaint, shopX, y0 + 3.5, nz - 0.85);
  box(0.9, 3.2, 0.12, kit.banner, shopX - 2.6, y0 + 3.4, nz - 0.2);

  // 西立面（朝 A 小楼梯与巷口）
  const wx0 = x0 - 0.18;
  for (const wz of [28.4, 31.0]) {
    for (const wy of [y0 + 4.9, y0 + 8.3]) {
      box(0.14, 1.6, 1.3, kit.recess, wx0, wy, wz);
      box(0.08, 1.4, 1.1, kit.dark, wx0 - 0.06, wy, wz);
      box(0.3, 0.14, 1.5, kit.mass, wx0 - 0.08, wy + 0.95, wz);
    }
  }

  // 楼北脸的壁灯两盏，巷子里夜里不至于全黑
  for (const lx of [28.0, 32.0]) {
    box(0.12, 0.5, 0.12, kit.iron, lx, y0 + 2.7, z0 - 0.36);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.26), kit.lampGlow);
    lamp.position.set(lx, y0 + 2.35, z0 - 0.5);
    group.add(lamp);
    const light = new THREE.PointLight(0xffb060, 12, 10, 1.8);
    light.position.set(lx, y0 + 2.3, z0 - 0.8);
    group.add(light); // 组装后打进图集自发光并移除
  }
}

// 悬空高架：A 小楼梯顶上来那段桥面（layout FLOORS 里 x[21.9,26.5] z[16,24.2]）只有 1 m 厚，
// 北端接 +5 台地、南端接 A 小楼梯顶，两端都有实撑，桥下不再落墩。
// 原先 x=24.2 一列三根方墩把通道 z[19,24] 卡成几截，已按要求全部清走，
// 桥底沿只留一圈收边石条（y≈4.17，在人头顶以上，不挡通道）。
function platformPiers(ctx) {
  const { kit, box } = ctx;
  const deckBot = A_PLAT_Y - 1.0;
  box(4.6, 0.34, 0.34, kit.mass, 24.2, deckBot + 0.17, 24.28);
  box(0.34, 0.34, 8.2, kit.mass, 26.4, deckBot + 0.17, 20.1);
  box(0.34, 0.34, 8.2, kit.mass, 22.0, deckBot + 0.17, 20.1);
}

function palaceBuilding(ctx) {
  const { kit, box, volume, solid, group, archPane } = ctx;
  const y0 = A_PLAT_Y;
  const dz = A_SITE_Z0 - 4;
  volume(21.2, 36.5, y0, y0 + 7.6, 4.0 + dz, 6.6 + dz, kit.plaster);
  solid(21.2, 36.5, 4.0 + dz, 6.6 + dz);
  volume(22.5, 34.5, y0 + 7.6, y0 + 9.4, 4.0 + dz, 6.2 + dz, kit.plaster);
  box(15.5, 0.28, 0.7, kit.plaster, 28.85, y0 + 7.7, 6.7 + dz);
  box(15.5, 0.12, 0.9, kit.tealRail, 28.85, y0 + 3.55, 7.15 + dz);
  for (let x = 22; x <= 36; x += 1.15) {
    box(0.08, 0.7, 0.08, kit.tealRail, x, y0 + 3.85, 7.15 + dz);
  }
  box(15.3, 0.22, 1.15, kit.plaster, 28.85, y0 + 3.4, 6.95 + dz);

  const bays = [22.8, 25.8, 28.8, 31.8, 34.8];
  for (const wx of bays) {
    for (const [yy, ww, hh] of [[y0 + 1.7, 2.0, 2.4], [y0 + 5.3, 1.8, 2.1]]) {
      const rec = archPane(ww, hh, kit.recess);
      rec.position.set(wx, yy - hh * 0.15, 6.62 + dz);
      group.add(rec);
      const gl = archPane(ww - 0.3, hh - 0.3, kit.teal);
      gl.position.set(wx, yy - hh * 0.12, 6.72 + dz);
      group.add(gl);
      box(ww + 0.15, 0.1, 0.28, kit.plaster, wx, yy + hh * 0.55, 6.8 + dz);
    }
  }
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), kit.letter);
  sign.position.set(23.2, y0 + 2.4, 6.78 + dz);
  group.add(sign);
  box(0.55, 7.2, 0.55, kit.plaster, 21.5, y0 + 3.6, 6.4 + dz);
  box(0.55, 7.2, 0.55, kit.plaster, 36.2, y0 + 3.6, 6.4 + dz);
  box(0.4, 2.2, 0.4, kit.plaster, 28.85, y0 + 8.8, 5.4 + dz);
}

// 桥面北沿矮墙（跟着桥宽收到 4.6 m）。东沿朝后巷敞开，从桥沿跳下去就是后巷。
function platformEdge(ctx) {
  const { kit, box, platform } = ctx;
  const y = A_PLAT_Y;
  // 栏杆只立在真正悬空的东沿（x=26.5 下面是通道与 z[16,19] 那条巷子）；
  // 北沿接 +5 台地、南沿接 A 小楼梯顶，都是实地，不再围。
  box(0.22, 0.28, 8.2, kit.plaster, 26.38, y + 0.14, 20.1);
  platform(26.26, 26.5, 16.0, 24.2, y + 0.28, y);
}

function longStreetDressing(ctx) {
  const { kit, box, group, solid } = ctx;
  const east = LONG_X1 - 1.2;
  box(1.2, 0.14, 44, kit.court, LONG_X1 - 0.6, LONG_Y + 0.07, 38);
  for (const x of [LONG_X0 + 1.5, LONG_X1 - 1.5]) {
    box(0.11, 0.014, 44, kit.curbWhite, x, LONG_Y + 0.007, 38);
    const line = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, Math.hypot(16, A_PLAT_Y - LONG_Y)), kit.curbWhite);
    line.rotation.x = Math.atan2(A_PLAT_Y - LONG_Y, 16);
    line.position.set(x, (A_PLAT_Y + LONG_Y) / 2 + 0.009, 8);
    group.add(line);
  }
  for (const [x0, x1, z0, z1] of [[33.55, 34, 5, 15.98], [27, 33.55, 15.54, 15.98]]) {
    box(x1 - x0, 0.54, z1 - z0, kit.plaster, (x0 + x1) / 2, A_PLAT_Y + 0.27, (z0 + z1) / 2);
    box(x1 - x0, 0.1, z1 - z0, kit.limestone, (x0 + x1) / 2, A_PLAT_Y + 0.59, (z0 + z1) / 2);
    ctx.platform(x0, x1, z0, z1, A_PLAT_Y + 0.64, A_PLAT_Y);
  }
  const pole = LONG_X1 - 0.8;
  for (let z = 16; z < ADOOR_S_Z - 2; z += 1.6) {
    const mat = ((z / 1.6) | 0) % 2 ? kit.curbRed : kit.curbWhite;
    box(0.22, 0.16, 1.5, mat, east, LONG_Y + 0.1, z + 0.75);
  }
  box(0.18, 7.2, 0.18, kit.iron, pole, LONG_Y + 3.6, 40);
  box(0.7, 0.14, 1.8, kit.iron, pole, LONG_Y + 7.3, 40);
  const a = new THREE.Vector3(LONG_X0 + 0.3, LONG_Y + 7.1, 32);
  const b = new THREE.Vector3(pole, LONG_Y + 7.2, 40);
  const c = new THREE.Vector3(LONG_X1, LONG_Y + 6.8, ADOOR_S_Z - 4);
  addWire(group, a, b, 0.9, kit.wire);
  addWire(group, c, new THREE.Vector3(43.2, LONG_Y + 8.8, ADOOR_S_Z + 2.35), 1.4, kit.wire);
  addWire(group, b, c, 1.1, kit.wire);
  addWire(group, new THREE.Vector3(LONG_X0 + 0.3, LONG_Y + 6.7, 32), new THREE.Vector3(pole, LONG_Y + 6.8, 40), 0.8, kit.wire);
  box(0.7, 0.22, 6, kit.cobble, LONG_X0 + 0.4, LONG_Y + 0.12, 39);   // 药房铺面前的石铺带，避开 A 后巷东口
  solid(pole - 0.1, pole + 0.1, 39.9, 40.1);
}

function addWire(group, p0, p1, sag, mat) {
  const curve = new THREE.QuadraticBezierCurve3(
    p0,
    new THREE.Vector3((p0.x + p1.x) / 2, (p0.y + p1.y) / 2 - sag, (p0.z + p1.z) / 2),
    p1,
  );
  group.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.025, 4, false), mat));
}
