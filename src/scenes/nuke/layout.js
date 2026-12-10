// 核子危机（de_nuke）平面、高度和碰撞数据。单位米。
// X 东、Z 南、Y 上。匪家在西，警家在东，外场在厂房南侧。
// 地下 B_Y，一层 FLOOR_Y，铁皮屋顶 HUT_Y，夹层 MEZZ_Y，厅内天桥 BRIDGE_Y。
// 天桥在 A 厅内绕包点一圈，和天堂窗台同高。斜坡在 B 北侧，坡下不再铺地下地板。
// 检查按每格最高踏面算路：屋顶和天桥盖住的地面要绕开，或从高处落下。

export const B_Y = -9.2;
export const LOWER_H = -4.6;
export const RAMP_ENTRY_Y = -0.6;
export const FLOOR_Y = 0;
export const HUT_Y = 4.4;
export const MEZZ_Y = 4.6;
// A 厅内天桥踏面，也是东北角高窗的窗台。
export const BRIDGE_Y = 9.4;
export const HEAVEN_HEAD = 12.8;
export const HEAVEN_WIN = { z0: 13.05, z1: 18.15 };
// A 厅外壳。顶棚板底抬到夹层之上，墙再高出一截做女儿墙。顶上不铺可站楼板。
export const A_ROOF = 16.2;
export const A_WALL_TOP = 17.4;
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
  heaven: { x0: 19.4, x1: 23.4, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1 },
  rafters: { x0: 8, x1: 22, z0: 10, z1: 14 },
  catwalk: { x0: 6.7, x1: 19.4, z0: 12.7, z1: 32 },
  lobbyRoof: { x0: -16, x1: -2, z0: 26, z1: 42 },
  aCanisters: { x: 16, z: 15 },
  bCanister: { x: 16, z: 16 },
  crane: { x0: 12, x1: 19.35, z: 20 },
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
  // 匪家东缘原直梯的占地，改成平地，北缘有矮墙，爬梯立在这块上
  ground(-23, -16, 26, 33, 'concrete', true),
  ground(-16, -8, 14, 40, 'concrete'),
  ground(-8, -4, 14, 19, 'concrete'),
  ground(-8, -4, 26, 40, 'concrete'),
  // 大厅靠铁皮屋一侧原直梯的空洞，补平后才能走到爬梯
  ground(-8, -4, 19, 26, 'concrete'),
  ground(-16, -8, 40, 44, 'yard', true),
  ground(-8, 22, 40, 44, 'yard', true),
  ground(-16, 26, 44, 66, 'yard', true),
  ground(-16, -4, 2, 14, 'panel'),
  ground(-4, 5, 2, 14, 'panel'),
  ground(5, 16, 2, 12, 'panel'),
  ground(15, 22, 2, 8, 'concrete'),
  ground(15, 22, 8, 12, 'concrete'),
  ground(22, 32, 2, 12, 'panel'),
  ground(-4, 6, 14, 22, 'panel'),
  ground(-4, 6, 22, 32, 'panel'),
  // 西南墙角的通风井贯穿 A 层楼板
  ground(6, 13, 12, 30.2, 'concrete'),
  ground(6, 6.7, 30.2, 32, 'concrete'),
  ground(8.4, 13, 30.2, 32, 'concrete'),
  ground(16, 20, 12, 32, 'concrete'),
  ground(13, 16, 12, 32, 'concrete'),
  ground(6, 20, 32, 40, 'concrete'),
  // 厂房南侧地面，避免从屋顶南缘直接踏空到虚空
  ground(-4, 6, 32, 40, 'concrete'),
  // Mini 西侧过道北缘，补 z[30,32] 以免从地下横廊抬头看见天空
  ground(-4, 6, 30, 32, 'concrete'),
  ground(20, 22, 30, 32, 'concrete'),
  ground(20, 22, 32, 40, 'concrete'),
  ground(32, 40, 40, 42, 'concrete'),
  ground(20, 32, 12, 16, 'concrete'),
  ground(32, 44, 2, 16, 'concrete'),
  ground(44, 50, 2, 14, 'yard'),
  ground(20, 22.2, 16, 30, 'concrete'),
  ground(22.2, 27.4, 16, 30, 'concrete'),
  ground(27.4, 28, 16, 30, 'concrete'),
  ground(28, 32, 23, 30, 'concrete'),
  // 地狱上天堂的原直梯占地，补平，爬梯立在天堂南缘外侧
  ground(28, 32, 16, 23, 'concrete'),
  ground(32, 40, 16, 30, 'concrete'),
  ground(32, 40, 30, 40, 'panel'),
  ground(26, 32, 30, 42, 'concrete'),
  ground(22, 26, 30, 35, 'yard'),
  // 连廊拆除后保留的地面
  ground(22, 26, 35, 38, 'concrete'),
  ground(22, 26, 38, 44, 'yard'),
  ground(40, 44, 23, 42, 'concrete'),
  // 警家北侧原直梯占地，补平后接到夹层爬梯
  ground(40, 44, 16, 23, 'concrete'),
  ground(40, 42.2, 56, 66, 'yard'),
  ground(42.2, 44, 56, 66, 'yard', true),
  ground(44, 50, 14, 66, 'yard', true),
  ground(38, 40, 44, 57.2, 'yard'),
  ground(38, 40, 64.8, 66, 'yard'),
  ground(26, 30.2, 56, 66, 'yard', true),
  ground(37.8, 38, 56, 57.2, 'yard'),
  ground(37.8, 38, 64.8, 66, 'yard'),
  ground(30.2, 37.8, 65, 66, 'yard', true),
  ground(30.2, 33.8, 56, 57.6, 'concrete'),
  ground(33.8, 37.8, 56, 57.2, 'concrete'),
  ground(40, 42.2, 42, 56, 'yard'),
  ground(42.2, 44, 42, 56, 'yard', true),
  ground(26, 33.6, 42, 44, 'yard', true),
  ground(33.6, 38, 42, 44, 'yard'),
  ground(38, 40, 42, 44, 'yard'),
  ground(26, 33.6, 44, 56, 'concrete'),
  ground(33.6, 38, 44, 56, 'concrete'),
  deck(-16, -2, 26, 42, MEZZ_Y, 'roof', 4),
  // 大厅和 Mini 之间的过道，和大厅屋顶齐平，南缘伸到天桥上方
  deck(-2, 6, 32, 42, MEZZ_Y, 'roof', 4),
  // 与大厅屋顶同一标高的屋面，原来只画在 CEILS 里，走上去会穿透
  deck(-16, -8, 14, 24, MEZZ_Y, 'concrete', 4),
  deck(-15, -8, 24, 26, MEZZ_Y, 'concrete', 4),
  deck(-8, -4, 14, 19, MEZZ_Y, 'concrete', 4),
  deck(-16, -4, 2, 14, MEZZ_Y, 'panel', 4),
  deck(-4, 4, 2, 14, MEZZ_Y, 'panel', 4),
  deck(4, 5, 2, 12, MEZZ_Y, 'panel', 4),
  deck(5, 15, 2, 8, MEZZ_Y, 'panel', 4),
  // 匪家楼梯顶端接到屋顶西缘，北侧用这块板接上，不再对着虚空
  deck(-23, -15, 24, 26, MEZZ_Y, 'metal', 4),
  deck(SILO_X0, SILO_X1, SILO_Z0, SILO_Z1, MEZZ_Y, 'metal', 4),
  deck(8, 44, 8, 10, MEZZ_Y, 'metal', 4),
  // 椽架在 A 厅北墙处断开：墙外走到 z=12，厅内从 z=12.6 再接
  deck(8, 20, 10, 12, MEZZ_Y, 'metal', 4),
  deck(8, 19.4, 12.6, 14, MEZZ_Y, 'metal', 4),
  deck(4, 6, 12.6, 14.5, MEZZ_Y, 'metal', 4),
  deck(6.6, 8, 12.6, 14.5, MEZZ_Y, 'metal', 4),
  // 原天堂夹层已改到东墙高窗，这里不再铺 4.6 的板
  deck(32, 44, 10, 16, MEZZ_Y, 'metal', 4),
  deck(13.2, 14.6, 14, 19.3, MEZZ_Y, 'metal', 4),
  // 吊车梁停在东墙内侧，不再伸到天桥
  deck(12, 19.35, 19.3, 20.7, MEZZ_Y, 'metal', 4),
  deck(-4, 6, 22, 32, HUT_Y, 'roof', 4.0),
  // 吱吱屋顶与铁皮屋同高，北端可跨上 4.6 米的平台
  deck(-4, 6, 14, 22, HUT_Y, 'metal', 4.0),
  deck(1, 3.2, 14, 16.2, MEZZ_Y, 'metal', 4),
  // A 厅内天桥：贴四壁绕包点。东北角高窗那段板伸出窗外，平台东侧留给爬梯
  deck(6.7, 19.4, 12.7, 14.4, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(6.7, 19.4, 30.3, 32.0, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(6.7, 8.4, 14.4, 30.3, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(17.7, 19.4, HEAVEN_WIN.z1, 30.3, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(17.7, 23.4, HEAVEN_WIN.z0, HEAVEN_WIN.z1, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  // 铁板两坡间平台、B 厅高走道及玻璃房。
  // 两侧缓坡在北端汇合，向南依次经过第一坡、短平台和第二坡。
  deck(10, 27, -22, -18, RAMP_ENTRY_Y, 'metal', RAMP_ENTRY_Y - SLAB),
  deck(16, 21, -6, -3, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(8, 10, 8, 23, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(20, 22, 8, 23, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(22.6, 30, 8, 12, LOWER_H, 'metal', LOWER_H - SLAB),
  // A 井出口及南、东向通道与 K1 回环同高。
  deck(6.7, 8.4, 30.2, 32, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(2, 6, 23, 36, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(6, 34, 32, 36, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(8.4, 34, 30.2, 32, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(34, 42, 16, 62, LOWER_H, 'metal', LOWER_H - SLAB),
  deck(34, 42, 62, 64.8, LOWER_H, 'metal', LOWER_H - SLAB),
  basement(16, 28, -22, -18, 'dark'),
  basement(8, 16, -22, 8, 'dark'),
  basement(8, 22, 8, 23, 'concrete'),
  basement(8, 22, 23, 26, 'dark'),
  basement(2, 8, 14, 30, 'panel'),
  basement(22, 26, 8, 16, 'dark'),
  basement(22, 26, 16, 28, 'panel'),
  basement(26, 44, 12, 28, 'dark'),
  // 观察室和地道已经盖住 z<=28，这里只补南侧那条，避免和它们叠成同一块板
  basement(22, 28, 28, 30, 'dark'),
  basement(20, 22, 26, 30, 'dark'),
  basement(8, 13, 26, 30, 'dark'),
  // 通风井底部与南侧横廊相接
  basement(13, 20, 26, 27, 'dark'),
  basement(13, 16, 27, 30, 'dark'),
  basement(16, 20, 27, 30, 'dark'),
  // z>=30 的通风道落在横廊楼板上，不再另铺一块同高的板
  basement(2, 42.2, 30, 36, 'concrete'),
  basement(34, 42.2, 36, 64.8, 'dark'),
];

// 只留密道两跑。其余上屋顶、天堂、椽架的直梯改成 LADDERS 里的垂直爬梯。
export const STAIRS = [
  // K1 从车库南侧向东下降到 h，再向北进入回环。
  { x0: 30.4, x1: 38, z0: 57.2, z1: 61.8, from: FLOOR_Y, to: LOWER_H, dir: 'x', kind: 'concrete', base: LOWER_H },

];

// 垂直爬梯。(x,z) 是梯身和挂住后的站位。x0/x1、z0/z1 是抓住体积，会伸到上层平台边缘，方便下来。
// bottom/top 是脚底高度。爬到 top 后按住向上，人放到 (exitX, exitZ)。
// yaw 是第三人称朝向：π 朝北，0 朝南。axis 缺省 'x'（梯梁沿 X、面朝南北）；'z' 表示梯梁沿 Z、面朝东西。
export const LADDERS = [
  // 匪家东缘，一层上大厅屋顶北侧平台。抓住范围伸到平台上，站在梯口就能上下。
  { x: -19.8, z: 26.9, x0: -20.4, x1: -19.2, z0: 25.55, z1: 27.26, bottom: FLOOR_Y, top: MEZZ_Y, exitX: -19.8, exitZ: 25.15, yaw: Math.PI },
  // 大厅靠铁皮屋，一层上大厅屋顶
  { x: -6, z: 25.4, x0: -6.6, x1: -5.4, z0: 25.06, z1: 26.9, bottom: FLOOR_Y, top: MEZZ_Y, exitX: -6, exitZ: 27.15, yaw: 0 },
  // 地狱地面靠 A 厅东北角，沿平台东缘爬上高窗窗台。梯梁沿 Z，横条朝西对着平台
  {
    x: 23, z: 15.6,
    x0: 22.3, x1: 23.7, z0: 14.7, z1: 16.5,
    bottom: FLOOR_Y, top: BRIDGE_Y,
    exitX: 22.2, exitZ: 15.6, yaw: Math.PI / 2, axis: 'z',
  },
  // 警家北侧，一层上夹层
  { x: 42, z: 16.85, x0: 40.9, x1: 43.1, z0: 15.35, z1: 17.21, bottom: FLOOR_Y, top: MEZZ_Y, exitX: 42, exitZ: 15.05, yaw: Math.PI },
];

export const RAMPS = [
  // 三楼下和对面控制室各沿北向缓坡到汇合处。
  { x0: 10, x1: 14, z0: -18, z1: 2, from: FLOOR_Y, to: RAMP_ENTRY_Y, dir: '-z', kind: 'concrete', base: B_Y },
  { x0: 24, x1: 27, z0: -18, z1: 2, from: FLOOR_Y, to: RAMP_ENTRY_Y, dir: '-z', kind: 'concrete', base: B_Y },
  // 两段主坡都向南下降，中间有三米长的 h 平台。
  { x0: 16, x1: 21, z0: -18, z1: -6, from: RAMP_ENTRY_Y, to: LOWER_H, dir: 'z', kind: 'hazard', base: B_Y },
  { x0: 16, x1: 21, z0: -3, z1: 8, from: LOWER_H, to: B_Y, dir: 'z', kind: 'hazard', base: B_Y },
  // 回环通往单门和双门，以及双门外上玻璃房的坡。
  { x0: 2, x1: 6, z0: 16.3, z1: 23, from: B_Y, to: LOWER_H, dir: 'z', kind: 'concrete', base: B_Y },
  { x0: 30, x1: 34, z0: 17.1, z1: 20.3, from: B_Y, to: LOWER_H, dir: 'x', kind: 'concrete', base: B_Y },
  { x0: 26, x1: 30, z0: 12, z1: 17.1, from: LOWER_H, to: B_Y, dir: 'z', kind: 'concrete', base: B_Y },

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
const LOW = { bottom: 0, top: HUT_Y, kind: 'panel' };
const TALL = { bottom: 0, top: A_ROOF, kind: 'concrete' };
const PARAPET = { bottom: A_ROOF + SLAB, top: A_WALL_TOP, kind: 'concrete' };
const A_DOOR = 3.2;
const THIRD_TOP = 13.2;
const U = { bottom: B_Y, top: -0.6, kind: 'concrete' };
const RAIL = { bottom: MEZZ_Y, top: MEZZ_Y + 1.2, kind: 'metal', thick: 0.8 };
const HEAVEN_RAIL = { bottom: MEZZ_Y, top: MEZZ_Y + 1.05, kind: 'rail', thick: 0.12 };
const BRIDGE_RAIL = { bottom: BRIDGE_Y, top: BRIDGE_Y + 1.05, kind: 'rail', thick: 0.12 };
const SKIN = { bottom: VOID_Y, top: 8, kind: 'concrete', thick: 0.7 };

export const WALLS = [
  ...alongZ(-38, 26, 66, [], SKIN),
  ...alongZ(49.3, 2, 66, [], SKIN),
  ...alongX(65.3, -38, 50, [], SKIN),
  ...alongX(26, -38, -23, [], SKIN),
  ...alongX(2, -16, 16, [[10, 14]], G),
  ...alongX(2, 16, 22, [], G),
  ...alongX(2, 22, 50, [[24, 27]], G),
  ...alongZ(-16, 2, 26, [], G),
  ...alongZ(-16, 26, 42, [[34, 37.4]], G),
  ...alongX(32.6, -38, -23, [], G),
  ...alongX(39.6, -38, -16, [[-30.2, -26.4]], G),
  ...alongX(23.4, -23, -15, [], RAIL),
  ...alongZ(-23, 24, 26, [], RAIL),
  // 爬梯平台北缘。板在 z=26 处悬空，矮墙挡住一层的人
  { x0: -23, x1: -16, z0: 25.55, z1: 26.02, bottom: -0.05, top: 1.15, kind: 'concrete' },
  ...alongZ(-4, 14, 22, [[15.2, 18.4]], LOW),
  // 西墙开门，和东门 z 对齐，T 从大厅直走进铁皮屋
  ...alongZ(-4, 22, 32, [[26, 29.4]], LOW),
  ...alongX(22, -4, 6, [], LOW),
  // A 厅西墙。门洞只到 3.2 米，铁皮屋顶上跨不进厅里
  ...alongZ(6, 12, 32, [[15.2, 18.4], [26, 29.4]], TALL),
  { x0: 6, x1: 6.6, z0: 15.2, z1: 18.4, bottom: A_DOOR, top: A_ROOF, kind: 'concrete' },
  { x0: 6, x1: 6.6, z0: 26, z1: 29.4, bottom: A_DOOR, top: A_ROOF, kind: 'concrete' },
  // 南侧铁皮有网格、原先没有碰撞，人能从屋里穿出去
  ...alongX(31.4, -4, 6, [], LOW),
  // 吱吱北侧封到 A 厅西墙，北面绕行进不了包点
  ...alongX(14, -16, -4, [[-13.2, -9.6]], G),
  ...alongX(14, -4, 6, [], LOW),
  ...alongZ(-4, 2, 14, [[4, 7.4]], G),
  ...alongZ(5, 2, 12, [[3.2, 6.6]], G),
  ...alongZ(15, 2, 8, [[3.2, 6.6]], G),
  ...alongZ(22, 2, 8, [[3.2, 6.6]], G),
  // A 厅北墙和东墙。东墙封住原来地狱进包点的门
  ...alongX(12, 5, 20, [], TALL),
  // 行政南墙与行政顶齐（4 米），其上才是三楼下北墙，避免和行政顶棚互吃三角面。
  // 门洞只到 3.2 米，北通铁板。x[20,22] 没有行政顶，整段拉满。
  ...alongX(12, 20, 22, [], { bottom: 0, top: THIRD_TOP, kind: 'concrete' }),
  ...alongX(12, 22, 24, [], { bottom: 0, top: 4, kind: 'concrete' }),
  ...alongX(12, 29, 32, [], { bottom: 0, top: 4, kind: 'concrete' }),
  ...alongX(12, 22, 32, [], { bottom: 4.7, top: THIRD_TOP, kind: 'concrete' }),
  { x0: 24, x1: 29, z0: 12, z1: 12.6, bottom: A_DOOR, top: 4, kind: 'concrete' },
  ...alongZ(32, 2, 12, [], G),
  // 东墙朝地狱开高窗。窗台以下、窗顶以上仍封死
  ...alongZ(19.4, 12, 32, [[HEAVEN_WIN.z0, HEAVEN_WIN.z1]], TALL),
  { x0: 19.4, x1: 20.0, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1, bottom: 0, top: BRIDGE_Y - SLAB - 0.02, kind: 'concrete' },
  { x0: 19.4, x1: 20.0, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1, bottom: HEAVEN_HEAD, top: A_ROOF, kind: 'concrete' },
  // 三楼下：东门、南墙、北通铁板；梯子位于东门正前方。东门洞上方补过梁。
  ...alongZ(32, 12, 30, [[14.2, 17]], { bottom: 0, top: THIRD_TOP, kind: 'concrete' }),
  { x0: 32, x1: 32.6, z0: 14.2, z1: 17, bottom: A_DOOR, top: THIRD_TOP, kind: 'concrete' },
  ...alongX(30, 20, 32, [], { bottom: 0, top: THIRD_TOP, kind: 'concrete' }),
  { x0: 20, x1: 32, z0: 12, z1: 30, bottom: THIRD_TOP, top: THIRD_TOP + SLAB, kind: 'concrete' },
  // A 厅南墙的单个 Mini 正门
  ...alongX(32, 6, 20, [[10.5, 15.5]], TALL),
  { x0: 10.5, x1: 15.5, z0: 32, z1: 32.6, bottom: A_DOOR, top: A_ROOF, kind: 'concrete' },
  // 顶棚。只挡头顶，不是可站屋面。墙停在板底，女儿墙在板顶之上，避免和顶棚盒子互吃三角面。
  { x0: 6.55, x1: 19.45, z0: 12.55, z1: 32.05, bottom: A_ROOF, top: A_ROOF + SLAB, kind: 'concrete' },
  ...alongX(12, 6, 20, [], PARAPET),
  ...alongX(32, 6, 20, [], PARAPET),
  ...alongZ(6, 12, 32, [], PARAPET),
  ...alongZ(19.4, 12, 32, [], PARAPET),
  // 大厅、过道南侧。墙顶贴着屋顶下皮，屋顶上仍可走到南缘
  ...alongX(39.15, -16, 6, [], { bottom: 0, top: 3.95, kind: 'concrete', thick: 0.47 }),
  // Mini 南侧没有屋顶，墙要高过从外场的起跳
  ...alongX(39.15, 6, 20.6, [[10.5, 15.5]], { bottom: 0, top: 5, kind: 'concrete', thick: 0.47 }),
  { x0: 10.5, x1: 15.5, z0: 39.15, z1: 39.62, bottom: 3.2, top: 5, kind: 'concrete' },
  // Mini 东墙封死，连廊已拆；西墙同样封上，只留南北门洞
  ...alongZ(20, 32, 39.15, [], { bottom: 0, top: 5, kind: 'concrete' }),
  ...alongZ(6, 32, 39.15, [], { bottom: 0, top: 5, kind: 'concrete' }),
  ...alongZ(26, 44, 56, [[46, 54]], { ...G, kind: 'concrete' }),
  ...alongX(44, 26.6, 38, [], { ...G, kind: 'concrete' }),
  ...alongX(55.4, 26.6, 38, [], { ...G, kind: 'concrete' }),
  ...alongZ(37.4, 44, 56, [], { ...G, kind: 'concrete' }),
  // K1 与车库分开，从面向外场的西立面进入东向楼梯。
  ...alongZ(30.2, 56, 65, [[57.2, 61.8]], { bottom: B_Y, top: 3.4, kind: 'concrete' }),
  { x0: 30.2, x1: 30.8, z0: 57.2, z1: 61.8, bottom: 2.8, top: 3.4, kind: 'concrete' },
  ...alongZ(37.6, 59.4, 65, [[59.4, 62.2]], { bottom: B_Y, top: 3.4, kind: 'concrete' }),
  { x0: 37.6, x1: 38.2, z0: 59.4, z1: 62.2, bottom: LOWER_H + 2.8, top: 3.4, kind: 'concrete' },
  ...alongX(64.9, 30.2, 37.8, [], { bottom: B_Y, top: 3.4, kind: 'concrete' }),
  // 铁板北端壕沟封成室内斜坡间：墙升到一层，顶棚盖住。z=2 的控制室门、三楼下门和 B 北口仍开着。
  ...alongZ(8, -22, 2, [], { bottom: B_Y, top: 4, kind: 'concrete' }),
  ...alongZ(8, 2, 8, [], U),
  ...alongZ(27.4, -22, 2, [], { bottom: B_Y, top: 4, kind: 'concrete' }),
  ...alongX(-22, 8, 28, [], { bottom: B_Y, top: 4, kind: 'concrete' }),
  { x0: 8, x1: 28, z0: -22, z1: 2, bottom: 4, top: 4.6, kind: 'concrete' },
  ...alongZ(2, 8, 36, [], U),
  ...alongX(20, 2, 8, [[2, 6]], U),
  // 消毒北墙：地下室在 z=14 收口，不让人看见虚空
  ...alongX(14, 2, 8, [], U),



  ...alongZ(8, 8, 30, [[14.5, 16.3]], U),
  ...alongX(8, 2.6, 22, [[16, 21]], U),
  // 玻璃房北墙接 B 北墙东缘，朝向铁板的立面不再开敞
  ...alongX(8, 22, 30, [], { bottom: LOWER_H, top: -0.6, kind: 'concrete' }),
  ...alongX(23, 8, 22, [], U),
  ...alongZ(22, 8, 28, [[17.1, 20.3], [9.2, 11.6]], U),
  { x0: 22, x1: 22.6, z0: 9.2, z1: 11.6, bottom: LOWER_H, top: LOWER_H + 1.15, kind: 'concrete' },
  { x0: 22, x1: 22.6, z0: 9.2, z1: 11.6, bottom: LOWER_H + 2.35, top: -0.6, kind: 'concrete' },






  ...alongX(12, 26, 44, [[26, 30]], U),
  // 南侧横廊：北墙只封 B 层，顶到 h 层板底，回环仍能从 z=30 通过。南墙封到 K1 西缘。
  ...alongX(30, 2, 6.7, [], { bottom: B_Y, top: LOWER_H - SLAB, kind: 'concrete' }),
  ...alongX(30, 8.4, 13, [], { bottom: B_Y, top: LOWER_H - SLAB, kind: 'concrete' }),
  ...alongX(30, 20, 42.2, [], { bottom: B_Y, top: LOWER_H - SLAB, kind: 'concrete' }),
  ...alongX(36, 2, 34, [], U),

  // 回环高处临空边缘设栏，双门坡道和南侧通道留出口。
  ...alongZ(34, 20.3, 30.2, [], { bottom: LOWER_H, top: LOWER_H + 1.05, kind: 'rail', thick: 0.12 }),
  ...alongZ(34, 36, 57.2, [], { bottom: LOWER_H, top: LOWER_H + 1.05, kind: 'rail', thick: 0.12 }),
  ...alongZ(42, 16, 64.8, [], { bottom: LOWER_H, top: LOWER_H + 1.05, kind: 'rail', thick: 0.12 }),
  // 西南角井壁向下延伸，东侧底部通向横廊
  { x0: 6.5, x1: 6.7, z0: 30.2, z1: 32, bottom: B_Y, top: 0.45, kind: 'metal' },
  { x0: 8.4, x1: 8.6, z0: 30.2, z1: 32, bottom: LOWER_H + 2.25, top: 0.45, kind: 'metal' },
  { x0: 6.7, x1: 8.4, z0: 30, z1: 30.2, bottom: B_Y, top: 0.45, kind: 'metal' },
  { x0: 6.7, x1: 8.4, z0: 32, z1: 32.2, bottom: LOWER_H + 2.25, top: 0.45, kind: 'metal' },
  // 南端挡一层踏空；z0 留出角色半径，避免挡门洞东半落脚
  // 过道屋顶东缘，避免从屋顶掉进 Mini
  ...alongZ(5.82, 32.15, 39.5, [], { bottom: MEZZ_Y, top: MEZZ_Y + 1.05, kind: 'rail', thick: 0.12 }),
  // 夹层西缘，防止往西走空
  ...alongZ(31.88, 12, 16, [], HEAVEN_RAIL),
  // 厅内天桥内缘栏杆已拆，可从 9.4 跳下 A 包点
  // 高窗外的落脚。东缘只留爬梯口
  ...alongX(HEAVEN_WIN.z0, 19.4, 23.4, [], BRIDGE_RAIL),
  ...alongZ(23.28, HEAVEN_WIN.z0, HEAVEN_WIN.z1, [[14.75, 16.45]], BRIDGE_RAIL),
  ...alongX(HEAVEN_WIN.z1 - 0.12, 19.4, 23.4, [], BRIDGE_RAIL),
  // 警家北侧夹层边缘，原来整段是直梯，现在只在爬梯口断开
  ...alongX(16, 40, 40.7, [], HEAVEN_RAIL),
  ...alongX(16, 43.3, 44, [], HEAVEN_RAIL),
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
  // 一层楼板自己就是地下的顶，不再另铺一块 y[-0.6, 0] 的板，避免和地板叠面闪烁。
  { x0: 22, x1: 32, z0: 2, z1: 8, bottom: 4, kind: 'panel' },
  { x0: 22, x1: 32, z0: 10, z1: 12, bottom: 4, kind: 'panel' },
  // 地狱与更衣室顶棚已拆
  { x0: 26, x1: 38, z0: 44, z1: 56, bottom: 5, kind: 'concrete' },
  { x0: 30.2, x1: 37.8, z0: 56, z1: 65, bottom: 3.2, kind: 'concrete' },
  // 通风管顶只铺到横廊顶棚的北缘，两块金属板不再叠在一起

];

export const ROOMS = [
  { x0: -16, x1: -4, z0: 14, z1: 39, y0: 0, y1: 4 },
  { x0: 6.7, x1: 19.3, z0: 12.7, z1: 31.9, y0: 0, y1: 16 },
  { x0: 19.45, x1: 23.35, z0: HEAVEN_WIN.z0 + 0.05, z1: HEAVEN_WIN.z1 - 0.05, y0: 8.9, y1: HEAVEN_HEAD - 0.15 },
  { x0: 6.2, x1: 19.8, z0: 32.7, z1: 39, y0: 0, y1: 4.6 },
  { x0: -4, x1: 6, z0: 22, z1: 32, y0: 0, y1: 4.0 },
  { x0: -4, x1: 6, z0: 14, z1: 22, y0: 0, y1: 4.0 },
  { x0: 26, x1: 38, z0: 44, z1: 56, y0: 0, y1: 4 },
  { x0: 5, x1: 15, z0: 2, z1: 12, y0: 0, y1: 4 },
  { x0: 20.1, x1: 31.9, z0: 12.1, z1: 29.9, y0: 0, y1: 13.2 },
  { x0: 8, x1: 22, z0: 8, z1: 23, y0: B_Y, y1: -0.6 },
  { x0: 2, x1: 8, z0: 20, z1: 30, y0: B_Y, y1: -0.6 },
  { x0: 22, x1: 26, z0: 8, z1: 16, y0: B_Y, y1: -0.6 },
  { x0: 22, x1: 26, z0: 16, z1: 28, y0: B_Y, y1: -0.6 },
  { x0: 26, x1: 44, z0: 12, z1: 42, y0: B_Y, y1: -0.6 },
  { x0: 30.2, x1: 37.8, z0: 55.5, z1: 65, y0: B_Y, y1: 8 },
];


export const SPAWNS = {
  t: { x: -30, y: 0, z: 35.6, yaw: Math.PI / 2, label: '匪家' },
  outside: { x: 2, y: 0, z: 52, yaw: Math.PI / 2, label: '外场' },
  garage: { x: 32, y: 0, z: 50, yaw: -Math.PI / 2, label: '车库' },
  secret: { x: 28.8, y: 0, z: 59.5, yaw: Math.PI / 2, label: '密道' },
  lobby: { x: -10, y: 0, z: 34, yaw: Math.PI / 2, label: '大厅' },
  a: { x: 12, y: 0, z: 23, yaw: Math.PI, label: 'A 包点' },
  ct: { x: 43.2, y: 0, z: 25.8, yaw: -Math.PI / 2, label: '警家' },
  ramp: { x: 18.5, y: -3.93, z: -8, yaw: 0, label: '斜坡' },
  heaven: { x: 21.3, y: BRIDGE_Y, z: 15.6, yaw: -Math.PI / 2, label: '天堂' },
  roof: { x: -10, y: MEZZ_Y, z: 34, yaw: 0, label: '屋顶' },
  silo: { x: -15, y: MEZZ_Y, z: 50, yaw: Math.PI / 2, label: '筒仓' },
  vent: { x: 7.55, y: LOWER_H, z: 31.1, yaw: 0, label: '通风' },
  b: { x: 13, y: B_Y, z: 19, yaw: Math.PI, label: 'B 包点' },
};

export const ZONES = [
  { name: '匪家', x0: -38, x1: -16, z0: 33, z1: 39.6, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: -38, x1: 26, z0: 40, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 38, x1: 50, z0: 44, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 44, x1: 50, z0: 2, z1: 18, y0: -0.5, y1: 1.6 },
  { name: '车库', x0: 26, x1: 38, z0: 44, z1: 56, y0: -0.5, y1: 1.6 },
  { name: '密道', x0: 28, x1: 38, z0: 56, z1: 65, y0: -9.6, y1: 1.2 },
  { name: 'K1 回环', x0: 34, x1: 42.2, z0: 16, z1: 64.8, y0: -5.1, y1: -3.5 },
  { name: '大厅', x0: -16, x1: -4, z0: 14, z1: 40, y0: -0.5, y1: 1.6 },
  { name: '铁皮屋', x0: -4, x1: 6, z0: 22, z1: 32, y0: -0.5, y1: 1.6 },
  { name: '吱吱', x0: -4, x1: 6, z0: 14, z1: 22, y0: -0.5, y1: 1.6 },
  { name: 'Mini', x0: 6, x1: 20, z0: 32, z1: 39, y0: -0.5, y1: 2.4 },
  { name: '售货机', x0: -16, x1: -4, z0: 2, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '奖杯房', x0: -4, x1: 5, z0: 2, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '控制室', x0: 5, x1: 15, z0: 2, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '斜坡', x0: 16, x1: 28, z0: -18, z1: 2, y0: -9.6, y1: 0.3 },
  { name: '行政', x0: 22, x1: 32, z0: 2, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '三楼下', x0: 20, x1: 32, z0: 12, z1: 30, y0: -0.5, y1: 1.6 },
  { name: '警家', x0: 40, x1: 48, z0: 18, z1: 32, y0: -0.5, y1: 1.6 },
  { name: '警家', x0: 40, x1: 46, z0: 32, z1: 43, y0: -0.5, y1: 1.6 },
  { name: 'A 包点', x0: 6.7, x1: 19.3, z0: 12.7, z1: 31.9, y0: -0.5, y1: 8 },
  { name: 'B 包点', x0: 8, x1: 22, z0: 8, z1: 23, y0: -10, y1: -8.2 },
  { name: '通风', x0: 12, x1: 20, z0: 26, z1: 36, y0: -10, y1: -8.2 },
  { name: '横廊', x0: 2, x1: 42.2, z0: 30, z1: 36, y0: -10, y1: -3.5 },
  { name: '地道', x0: 26, x1: 44, z0: 12, z1: 28, y0: -10, y1: -8.2 },
  { name: '消毒', x0: 2, x1: 8, z0: 14, z1: 23, y0: -10, y1: -4.1 },
  { name: '暗角', x0: 22, x1: 26, z0: 8, z1: 16, y0: -10, y1: -8.2 },
  { name: '玻璃房', x0: 22, x1: 30, z0: 8, z1: 12, y0: LOWER_H - 0.5, y1: LOWER_H + 1.6 },
  { name: '天堂', x0: 19.5, x1: 23.45, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1, y0: 8.9, y1: 12.2 },
  { name: '天桥', x0: 6.6, x1: 19.45, z0: 12.65, z1: 14.45, y0: 8.9, y1: 11.6 },
  { name: '天桥', x0: 6.6, x1: 19.45, z0: 30.25, z1: 32.05, y0: 8.9, y1: 11.6 },
  { name: '天桥', x0: 6.65, x1: 8.45, z0: 14.45, z1: 30.25, y0: 8.9, y1: 11.6 },
  { name: '天桥', x0: 17.65, x1: 19.45, z0: 14.45, z1: 30.25, y0: 8.9, y1: 11.6 },
  { name: '椽架', x0: 4, x1: 44, z0: 8, z1: 14.5, y0: 4.1, y1: 6.4 },
  { name: '屋顶', x0: -16, x1: -2, z0: 26, z1: 42, y0: 4.1, y1: 6.4 },
  { name: '筒仓', x0: SILO_X0, x1: SILO_X1, z0: SILO_Z0, z1: SILO_Z1, y0: 4.1, y1: 6.4 },
  { name: '铁皮屋顶', x0: -4, x1: 6, z0: 14, z1: 32, y0: 4.1, y1: 5.2 },
];
