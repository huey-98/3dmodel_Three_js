// 核子危机（de_nuke）平面、高度和碰撞数据。单位米。
// X 东、Z 南、Y 上。匪家在西，警家在东，外场在厂房南侧。
// 地下 B_Y，一层 FLOOR_Y，铁皮屋顶 HUT_Y，天桥 CAT_Y，夹层 MEZZ_Y。
// 天桥比筒仓顶低 1.8 米，只能从上面落下去。斜坡在 B 北侧，坡下不再铺地下地板。
// 检查按每格最高踏面算路：屋顶和天桥盖住的地面要绕开，或从高处落下。

export const B_Y = -9.2;
export const FLOOR_Y = 0;
export const HUT_Y = 2.2;
export const CAT_Y = 2.8;
export const MEZZ_Y = 4.6;
export const SLAB = 0.6;
export const WALL_H = 6;
export const VOID_Y = -14.5;

const SILO_X0 = -15 - 3.6;
const SILO_X1 = -15 + 3.6;
const SILO_Z0 = 50 - 3.6;
const SILO_Z1 = 50 + 3.6;

export const MARKS = {
  silo: { x: -15, z: 50, r: 3.6 },
  tRed: { x: -8, z: 54 },
  ctRed: { x: 20, z: 46 },
  garage: { x0: 26, x1: 38, z0: 44, z1: 56 },
  hut: { x0: -4, x1: 6, z0: 22, z1: 32 },
  squeaky: { x0: -4, x1: 6, z0: 14, z1: 22 },
  heaven: { x0: 20, x1: 32, z0: 12, z1: 18 },
  rafters: { x0: 8, x1: 22, z0: 10, z1: 14 },
  catwalk: { x0: -8, x1: 22, z0: 40, z1: 44 },
  lobbyRoof: { x0: -16, x1: -2, z0: 26, z1: 42 },
  aCanisters: { x: 16, z: 15 },
  bCanister: { x: 14, z: 26 },
  crane: { x0: 12, x1: 24, z: 20 },
};

function ground(x0, x1, z0, z1, kind, deep = false) {
  const floor = { x0, x1, z0, z1, top: FLOOR_Y, kind, deep };
  if (!deep) floor.bottom = -0.6;
  return floor;
}

function deck(x0, x1, z0, z1, top, kind, bottom) {
  return { x0, x1, z0, z1, top, kind, deep: false, bottom };
}

function basement(x0, x1, z0, z1, kind) {
  return { x0, x1, z0, z1, top: B_Y, kind, deep: true };
}

export const FLOORS = [
  ground(-38, -23, 26, 66, 'concrete', true),
  ground(-23, -16, 33, 66, 'concrete', true),
  ground(-16, -8, 14, 40, 'concrete'),
  ground(-8, -4, 14, 19, 'concrete'),
  ground(-8, -4, 26, 40, 'concrete'),
  ground(-16, -8, 40, 44, 'yard', true),
  ground(-8, 22, 40, 44, 'yard', true),
  ground(-16, 26, 44, 66, 'yard', true),
  ground(-16, -4, 2, 14, 'panel'),
  ground(-4, 5, 2, 14, 'panel'),
  ground(5, 15, 2, 12, 'panel'),
  ground(15, 22, 2, 8, 'concrete'),
  ground(22, 32, 2, 12, 'panel'),
  ground(-4, 6, 14, 22, 'panel'),
  ground(-4, 6, 22, 32, 'panel'),
  ground(6, 13, 12, 32, 'concrete'),
  ground(16, 20, 12, 32, 'concrete'),
  ground(13, 16, 12, 27, 'concrete'),
  ground(13, 16, 30, 32, 'concrete'),
  ground(6, 16, 32, 40, 'concrete'),
  ground(19, 20, 32, 40, 'concrete'),
  ground(16, 19, 35, 40, 'concrete'),
  // 天桥北沿下面要有板，避免从 2.8 直接踏空
  ground(-4, 6, 32, 40, 'concrete'),
  ground(20, 22, 30, 32, 'concrete'),
  ground(20, 22, 32, 40, 'concrete'),
  ground(32, 40, 40, 42, 'concrete'),
  ground(20, 32, 12, 16, 'concrete'),
  ground(32, 44, 2, 16, 'concrete'),
  ground(44, 50, 2, 14, 'yard'),
  ground(20, 28, 16, 30, 'concrete'),
  ground(28, 32, 23, 30, 'concrete'),
  ground(32, 40, 16, 30, 'concrete'),
  ground(32, 40, 30, 40, 'panel'),
  ground(26, 32, 30, 42, 'concrete'),
  ground(22, 26, 30, 44, 'yard'),
  ground(40, 44, 23, 42, 'concrete'),
  ground(40, 44, 56, 66, 'yard', true),
  ground(44, 50, 14, 66, 'yard', true),
  ground(38, 40, 44, 66, 'yard', true),
  ground(26, 38, 56, 66, 'yard', true),
  ground(26, 40, 42, 44, 'yard', true),
  ground(26, 38, 44, 56, 'concrete', true),
  deck(-16, -2, 26, 42, MEZZ_Y, 'roof', 4),
  // 匪家楼梯顶端接到屋顶西缘，北侧用这块板接上，不再对着虚空
  deck(-23, -15, 24, 26, MEZZ_Y, 'metal', 4),
  deck(SILO_X0, SILO_X1, 42, SILO_Z0, MEZZ_Y, 'metal', 4),
  deck(SILO_X0, SILO_X1, SILO_Z0, SILO_Z1, MEZZ_Y, 'metal', 4),
  deck(8, 44, 8, 10, MEZZ_Y, 'metal', 4),
  deck(8, 20, 10, 14, MEZZ_Y, 'metal', 4),
  deck(4, 8, 12, 14.5, MEZZ_Y, 'metal', 4),
  deck(20, 32, 12, 16, MEZZ_Y, 'metal', 4),
  deck(32, 44, 10, 16, MEZZ_Y, 'metal', 4),
  deck(13.2, 14.6, 14, 19.3, MEZZ_Y, 'metal', 4),
  deck(12, 24, 19.3, 20.7, MEZZ_Y, 'metal', 4),
  deck(-4, 6, 22, 32, HUT_Y, 'roof', 1.6),
  deck(-4, 6, 18, 22, HUT_Y, 'metal', 1.6),
  deck(-8, 22, 40, 44, CAT_Y, 'metal', 2.2),
  deck(22, 26, 40, 44, CAT_Y, 'metal', 2.2),
  deck(24, 26, 19, 40, CAT_Y, 'metal', 2.2),
  deck(17, 26, 17, 19, CAT_Y, 'metal', 2.2),
  basement(16, 28, -22, -18, 'dark'),
  basement(8, 16, -22, 8, 'dark'),
  basement(2, 20, 8, 26, 'concrete'),
  basement(20, 26, 8, 16, 'panel'),
  basement(20, 26, 16, 30, 'panel'),
  basement(26, 44, 12, 28, 'dark'),
  basement(40, 44, 28, 42, 'dark'),
  // A 井 x[13,16] z[27,30]，Mini 井 x[16,19] z[32,35]，S 形接到 B
  basement(13, 20, 26, 27, 'dark'),
  basement(13, 16, 27, 30, 'dark'),
  basement(16, 20, 27, 32, 'dark'),
  basement(16, 19, 32, 35, 'dark'),
  basement(12, 16, 33, 36, 'dark'),
];

export const STAIRS = [
  // 匪家东缘外侧，朝北上到大厅屋顶
  { x0: -23, x1: -16, z0: 26, z1: 33, from: FLOOR_Y, to: MEZZ_Y, dir: '-z', kind: 'concrete', base: FLOOR_Y },
  // 大厅靠铁皮屋一角，顶部只和屋顶共边
  { x0: -8, x1: -4, z0: 19, z1: 26, from: FLOOR_Y, to: MEZZ_Y, dir: 'z', kind: 'concrete', base: FLOOR_Y },
  // 车库东侧密道：南端接外场，北端接地道
  { x0: 40, x1: 44, z0: 42, z1: 56, from: FLOOR_Y, to: B_Y, dir: '-z', kind: 'concrete', base: B_Y },
  // 地狱东侧上天堂
  { x0: 28, x1: 32, z0: 16, z1: 23, from: FLOOR_Y, to: MEZZ_Y, dir: '-z', kind: 'concrete', base: FLOOR_Y },
  // 更衣室东墙外，上到夹层桥
  { x0: 40, x1: 44, z0: 16, z1: 23, from: FLOOR_Y, to: MEZZ_Y, dir: '-z', kind: 'metal', base: FLOOR_Y },
  // 天桥短梯上桁架，不接回筒仓
  { x0: 17, x1: 20, z0: 14, z1: 17, from: CAT_Y, to: MEZZ_Y, dir: '-z', kind: 'metal', base: CAT_Y },
  // 铁皮屋顶北端上桁架，高差 2.4
  { x0: 0, x1: 4, z0: 14, z1: 18, from: HUT_Y, to: MEZZ_Y, dir: '-z', kind: 'metal', base: HUT_Y },
];

export const RAMPS = [
  // B 北侧主斜坡，长 20 米，由南向北从 0 降到 B_Y。坡下不铺地板
  { x0: 16, x1: 28, z0: -18, z1: 2, from: FLOOR_Y, to: B_Y, dir: '-z', kind: 'hazard', base: VOID_Y },
];

function cut(span0, span1, gaps) {
  const parts = [];
  let cursor = span0;
  for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (a > cursor + 0.05) parts.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (span1 > cursor + 0.05) parts.push([cursor, span1]);
  return parts;
}

function alongZ(x, z0, z1, gaps, opt = {}) {
  const thick = opt.thick ?? 0.6;
  return cut(z0, z1, gaps).map(([a, b]) => ({
    x0: x, x1: x + thick, z0: a, z1: b,
    bottom: opt.bottom, top: opt.top, kind: opt.kind ?? 'panel',
  }));
}

function alongX(z, x0, x1, gaps, opt = {}) {
  const thick = opt.thick ?? 0.6;
  return cut(x0, x1, gaps).map(([a, b]) => ({
    x0: a, x1: b, z0: z, z1: z + thick,
    bottom: opt.bottom, top: opt.top, kind: opt.kind ?? 'panel',
  }));
}

const G = { bottom: 0, top: 4, kind: 'panel' };
const LOW = { bottom: 0, top: 2.05, kind: 'panel' };
const U = { bottom: B_Y, top: -0.6, kind: 'concrete' };
const RAIL = { bottom: MEZZ_Y, top: MEZZ_Y + 1.2, kind: 'metal', thick: 0.8 };
const SKIN = { bottom: VOID_Y, top: 8, kind: 'concrete', thick: 0.7 };

export const WALLS = [
  ...alongZ(-38, 26, 66, [], SKIN),
  ...alongZ(49.3, 2, 66, [], SKIN),
  ...alongX(65.3, -38, 50, [], SKIN),
  ...alongX(26, -38, -23, [], SKIN),
  ...alongX(2, -16, 16, [], G),
  ...alongX(2, 22, 50, [], G),
  ...alongZ(-16, 2, 26, [], G),
  ...alongZ(-16, 26, 42, [[34, 37.4]], G),
  ...alongX(23.4, -23, -15, [], RAIL),
  ...alongZ(-23, 24, 26, [], RAIL),
  ...alongZ(-4, 14, 22, [[15.2, 18.4]], G),
  ...alongZ(-4, 22, 32, [[24, 27.4]], LOW),
  ...alongX(22, -4, 6, [], LOW),
  ...alongZ(6, 14, 22, [[15.2, 18.4]], G),
  ...alongZ(6, 22, 32, [[26, 29.4]], LOW),
  ...alongX(14, -16, -4, [[-13.2, -9.6]], G),
  ...alongZ(-4, 2, 14, [[4, 7.4]], G),
  ...alongZ(5, 2, 12, [[3.2, 6.6]], G),
  ...alongZ(15, 2, 8, [[3.2, 6.6]], G),
  ...alongZ(22, 2, 8, [[3.2, 6.6]], G),
  ...alongX(12, 5, 15, [], G),
  ...alongX(12, 22, 32, [[24, 27.4]], G),
  ...alongZ(20, 16, 30, [[20, 23.4]], G),
  ...alongZ(40, 16, 30, [[24, 27.6]], G),
  ...alongX(30, 32, 40, [[33.6, 37]], G),
  { x0: 32, x1: 32.7, z0: 32, z1: 37.2, bottom: 0, top: 1.15, kind: 'panel' },
  { x0: 32, x1: 32.7, z0: 30, z1: 32, bottom: 0, top: 4, kind: 'panel' },
  { x0: 32, x1: 32.7, z0: 37.2, z1: 40, bottom: 0, top: 4, kind: 'panel' },
  ...alongZ(40, 30, 40, [], G),
  ...alongX(40, 32, 40, [], G),
  ...alongX(32, 6, 20, [[7.2, 10.6], [16.2, 19.4]], G),
  ...alongZ(26, 44, 56, [[46, 54]], { ...G, kind: 'concrete' }),
  ...alongX(44, 26.6, 38, [], { ...G, kind: 'concrete' }),
  ...alongX(55.4, 26.6, 38, [], { ...G, kind: 'concrete' }),
  ...alongZ(37.4, 44, 56, [], { ...G, kind: 'concrete' }),
  ...alongZ(39.3, 42.5, 55.4, [], G),
  ...alongZ(44, 42.5, 55.4, [], G),
  ...alongX(41.2, 40, 44, [], G),
  ...alongZ(27.4, -22, 2, [], { bottom: B_Y, top: 1.2, kind: 'concrete' }),
  ...alongZ(8, -22, 8, [], U),
  ...alongX(-22, 8, 28, [], U),
  ...alongZ(2, 8, 26, [], U),
  ...alongX(25.4, 2, 13, [], U),
  ...alongX(8, 2.6, 20, [[9.6, 13]], U),
  ...alongZ(20, 8, 16, [[11.2, 14.2]], U),
  { x0: 20, x1: 20.6, z0: 16, z1: 22.4, bottom: B_Y, top: B_Y + 1.15, kind: 'panel' },
  ...alongZ(20, 22.4, 30, [[23.2, 25.2], [25.8, 27.8]], U),
  ...alongZ(26, 8, 16, [[10, 13.2]], U),
  ...alongZ(26, 16, 30, [[18, 21.2], [24, 27.2]], U),
  ...alongX(12, 26, 44, [], U),
  ...alongX(28, 26, 40, [[32, 35.2]], U),
  ...alongX(26, 2, 13, [], U),
  ...alongX(26, 13, 20, [[14, 17.2]], U),
  { x0: 12.4, x1: 13.1, z0: 27, z1: 30, bottom: 0, top: 1.2, kind: 'concrete' },
  { x0: 16, x1: 16.7, z0: 27, z1: 30, bottom: 0, top: 1.2, kind: 'concrete' },
  { x0: 13, x1: 16, z0: 30, z1: 30.7, bottom: 0, top: 1.2, kind: 'concrete' },
  { x0: 15.3, x1: 16, z0: 32, z1: 35, bottom: 0, top: 1.2, kind: 'concrete' },
  { x0: 19, x1: 19.7, z0: 32, z1: 35, bottom: 0, top: 1.2, kind: 'concrete' },
  { x0: 16, x1: 19, z0: 35, z1: 35.7, bottom: 0, top: 1.2, kind: 'concrete' },
  ...alongZ(12, 33, 36, [], U),
  ...alongX(35.4, 12, 16, [], U),
  ...alongX(33, 12, 15.2, [], U),
  { x0: 19.2, x1: 20, z0: 15.2, z1: 18.8, bottom: MEZZ_Y, top: MEZZ_Y + 1.2, kind: 'metal' },
  ...alongX(11.2, 20, 32, [], RAIL),
  { x0: 32, x1: 32.8, z0: 14.8, z1: 18.8, bottom: MEZZ_Y, top: MEZZ_Y + 1.2, kind: 'metal' },
  ...alongX(18, 20, 24.9, [], RAIL),
  ...alongX(18, 27.1, 32, [], RAIL),
  ...alongX(7.4, 32, 44, [], RAIL),
  ...alongZ(43.4, 8, 15.5, [], RAIL),
];

export const MASS = [
  { x0: -42, x1: -39.2, z0: -28, z1: 70 },
  { x0: 51.2, x1: 54, z0: -28, z1: 70 },
  { x0: -42, x1: 54, z0: -28, z1: -25.2 },
  { x0: -42, x1: 54, z0: 68.2, z1: 71 },
];

export const CEILS = [
  { x0: -16, x1: -4, z0: 14, z1: 26, bottom: 4, kind: 'concrete' },
  { x0: -16, x1: -4, z0: 2, z1: 14, bottom: 4, kind: 'panel' },
  { x0: -4, x1: 5, z0: 2, z1: 14, bottom: 4, kind: 'panel' },
  { x0: 5, x1: 15, z0: 2, z1: 8, bottom: 4, kind: 'panel' },
  { x0: 22, x1: 32, z0: 2, z1: 8, bottom: 4, kind: 'panel' },
  { x0: 22, x1: 32, z0: 10, z1: 12, bottom: 4, kind: 'panel' },
  { x0: 20, x1: 32, z0: 18, z1: 30, bottom: 4, kind: 'concrete' },
  { x0: 32, x1: 40, z0: 16, z1: 30, bottom: 4, kind: 'concrete' },
  { x0: 32, x1: 40, z0: 30, z1: 40, bottom: 4, kind: 'panel' },
  { x0: 26, x1: 38, z0: 44, z1: 56, bottom: 4, kind: 'concrete' },
  { x0: 26, x1: 44, z0: 12, z1: 28, bottom: -0.6, kind: 'dark' },
  { x0: 40, x1: 44, z0: 28, z1: 42, bottom: -0.6, kind: 'dark' },
  { x0: 20, x1: 26, z0: 8, z1: 16, bottom: -0.6, kind: 'panel' },
];

export const ROOMS = [
  { x0: -16, x1: -4, z0: 14, z1: 40, y0: 0, y1: 4 },
  { x0: -4, x1: 6, z0: 22, z1: 32, y0: 0, y1: 2.05 },
  { x0: -4, x1: 6, z0: 14, z1: 22, y0: 0, y1: 4 },
  { x0: 26, x1: 38, z0: 44, z1: 56, y0: 0, y1: 4 },
  { x0: 5, x1: 15, z0: 2, z1: 12, y0: 0, y1: 4 },
  { x0: 20, x1: 40, z0: 16, z1: 30, y0: 0, y1: 4 },
  { x0: 2, x1: 20, z0: 8, z1: 26, y0: B_Y, y1: -0.6 },
  { x0: 26, x1: 44, z0: 12, z1: 42, y0: B_Y, y1: -0.6 },
  { x0: 20, x1: 26, z0: 8, z1: 16, y0: B_Y, y1: -0.6 },
];

const RAMP_N = Math.ceil(9.2 / 0.12);

export const SPAWNS = {
  t: { x: -28, y: 0, z: 50, yaw: Math.PI / 2, label: '匪家' },
  outside: { x: 2, y: 0, z: 52, yaw: Math.PI / 2, label: '外场' },
  garage: { x: 32, y: 0, z: 50, yaw: -Math.PI / 2, label: '车库' },
  secret: { x: 42, y: 0, z: 58, yaw: Math.PI, label: '密道' },
  lobby: { x: -10, y: 0, z: 34, yaw: Math.PI / 2, label: '大厅' },
  a: { x: 12, y: 0, z: 23, yaw: Math.PI, label: 'A 包点' },
  ct: { x: 42, y: 0, z: 30, yaw: -Math.PI / 2, label: '警家' },
  ramp: { x: 22, y: B_Y * 38 / RAMP_N, z: -8, yaw: Math.PI, label: '斜坡' },
  heaven: { x: 26, y: MEZZ_Y, z: 14, yaw: -Math.PI / 2, label: '天堂' },
  roof: { x: -10, y: MEZZ_Y, z: 34, yaw: 0, label: '屋顶' },
  silo: { x: -15, y: MEZZ_Y, z: 50, yaw: Math.PI / 2, label: '筒仓' },
  vent: { x: 14.5, y: B_Y, z: 28.5, yaw: 0, label: '通风' },
  b: { x: 8, y: B_Y, z: 18, yaw: Math.PI, label: 'B 包点' },
};

export const ZONES = [
  { name: '匪家', x0: -38, x1: -16, z0: 26, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: -16, x1: 26, z0: 42, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '车库', x0: 26, x1: 38, z0: 44, z1: 56, y0: -0.5, y1: 1.6 },
  { name: '密道', x0: 40, x1: 44, z0: 42, z1: 60, y0: -9.6, y1: 1.2 },
  { name: '大厅', x0: -16, x1: -4, z0: 14, z1: 40, y0: -0.5, y1: 1.6 },
  { name: '铁皮屋', x0: -4, x1: 6, z0: 22, z1: 32, y0: -0.5, y1: 1.6 },
  { name: '吱吱', x0: -4, x1: 6, z0: 14, z1: 22, y0: -0.5, y1: 1.6 },
  { name: 'Mini', x0: 6, x1: 20, z0: 32, z1: 42, y0: -0.5, y1: 1.6 },
  { name: '售货机', x0: -16, x1: -4, z0: 2, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '奖杯房', x0: -4, x1: 5, z0: 2, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '控制室', x0: 5, x1: 15, z0: 2, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '斜坡', x0: 16, x1: 28, z0: -18, z1: 2, y0: -9.6, y1: 0.3 },
  { name: '行政', x0: 22, x1: 32, z0: 2, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '地狱', x0: 20, x1: 40, z0: 16, z1: 30, y0: -0.5, y1: 1.6 },
  { name: '更衣室', x0: 32, x1: 40, z0: 30, z1: 40, y0: -0.5, y1: 1.6 },
  { name: '警家', x0: 40, x1: 50, z0: 2, z1: 66, y0: -0.5, y1: 1.6 },
  { name: 'A 包点', x0: 10, x1: 20, z0: 14, z1: 25, y0: -0.5, y1: 1.6 },
  { name: 'B 包点', x0: 2, x1: 20, z0: 8, z1: 26, y0: -10, y1: -8.2 },
  { name: '通风', x0: 12, x1: 20, z0: 26, z1: 36, y0: -10, y1: -8.2 },
  { name: '地道', x0: 26, x1: 44, z0: 12, z1: 42, y0: -10, y1: -8.2 },
  { name: '消毒', x0: 20, x1: 26, z0: 8, z1: 16, y0: -10, y1: -8.2 },
  { name: '观察室', x0: 20, x1: 26, z0: 16, z1: 30, y0: -10, y1: -8.2 },
  { name: '天堂', x0: 20, x1: 32, z0: 12, z1: 16, y0: 4.1, y1: 6.4 },
  { name: '椽架', x0: 4, x1: 44, z0: 8, z1: 14.5, y0: 4.1, y1: 6.4 },
  { name: '天桥', x0: -8, x1: 26, z0: 17, z1: 44, y0: 2.3, y1: 3.6 },
  { name: '屋顶', x0: -16, x1: -2, z0: 26, z1: 42, y0: 4.1, y1: 6.4 },
  { name: '筒仓', x0: SILO_X0, x1: SILO_X1, z0: SILO_Z0, z1: SILO_Z1, y0: 4.1, y1: 6.4 },
  { name: '铁皮屋顶', x0: -4, x1: 6, z0: 18, z1: 32, y0: 1.7, y1: 3.2 },
];
