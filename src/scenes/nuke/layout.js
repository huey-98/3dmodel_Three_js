// 核子危机（de_nuke）平面、高度和碰撞数据。单位米。
// X 东、Z 南、Y 上。匪家在西，警家在东，外场在厂房南侧。
// 地下 B_Y，一层 FLOOR_Y，黄房屋顶 HUT_Y，夹层 MEZZ_Y，厅内天桥 BRIDGE_Y。
// 天桥在 A 厅内绕包点一圈，和天堂窗台同高。斜坡在 B 北侧，第二坡下半段两侧与 B 地面连通。
// 检查按每格最高踏面算路：屋顶和天桥盖住的地面要绕开，或从高处落下。

export const LOWER_H = -3.2;
export const B_Y = LOWER_H * 2;
// A 厅西墙西移量：A 包点向西扩大，匪厅收窄，吱吱、黄房、黄房旁箱子和通风井随墙一起西移。
export const WEST_SHIFT = 3;
export const A_WEST = 6 - WEST_SHIFT;
export const HUT_WEST = 4.4 - WEST_SHIFT;
export const HUT_EAST = 8.95 - WEST_SHIFT;
export const SQUEAKY_WEST = -4 - WEST_SHIFT;
export const SQUEAKY_EAST = 6.6 - WEST_SHIFT;
export const VENT_X0 = 7.9 - WEST_SHIFT;
export const VENT_X1 = 9.7 - WEST_SHIFT;
// 从东朝西看双门，左手靠门是横廊楼梯，右手是玻璃房楼梯。
export const B_SOUTH = 29.4;
export const DOUBLE_DOOR = [B_SOUTH - 5.7, B_SOUTH - 2.5];
export const CROSS_HALL = { z0: 39.2, z1: 43 };
const { z0: hallN, z1: hallS } = CROSS_HALL;
export const SOUTH_DUCT = { x0: 13.6, x1: 15.4, z0: 32, z1: hallN };
const [north, south] = DOUBLE_DOOR;
export const DOUBLE_HALL_END = 33.6;
export const DOUBLE_STAIR = { x0: 23.1, x1: 26.3, z0: south, z1: south + 5.3, from: B_Y, to: LOWER_H, dir: 'z' };
// 主风管南支延伸至横廊，东端绕过双门楼梯西墙，在上平台开口。
export const DUCT_EAST = DOUBLE_STAIR.x0;
export const EAST_OPENING = [DOUBLE_STAIR.z1 + 0.2, DOUBLE_STAIR.z1 + 2];
const bendX = DUCT_EAST - 2;
const ductEnd = DUCT_EAST - 0.2;
export const B_DOOR_H = 2.35;
export const GLASS_HEAD = 2.15;
export const SINGLE_ROOM = { x0: 2.6, x1: 8, z0: B_SOUTH - 3.3, z1: B_SOUTH + 2.6, opening: [3.1, 6.9] };
export const B_WALK_Z = B_SOUTH - 2.8;
export const B_GRATE_Z = B_SOUTH - 2;
export const SINGLE_DOOR = [B_SOUTH - 2.7, B_SOUTH - 0.9];
export const FLOOR_Y = 0;
export const HUT_Y = 4.4;
export const HUT_FLOOR = 0.54;
export const HUT_ENTRY = [23.4, 25.6];
export const HUT_EXIT = [6.77 - WEST_SHIFT, 8.67 - WEST_SHIFT];
export const LOBBY_DOOR = [-1.4 - WEST_SHIFT, 1.6 - WEST_SHIFT];
export const SQUEAKY_DOOR = [28.1, 29.8];
const hutStep = { from: 0, to: HUT_FLOOR, stepH: HUT_FLOOR / 3, kind: 'service', base: 0 };
export const HUT_STEPS = [
  { ...hutStep, x0: 3.2 - WEST_SHIFT, x1: HUT_WEST, z0: HUT_ENTRY[0], z1: HUT_ENTRY[1], dir: 'x' },
  { ...hutStep, x0: A_WEST + 0.6, x1: HUT_EAST, z0: 17.9, z1: 19.1, dir: 'z' },
];
export const MEZZ_Y = 4.6;
// 警家高台西梯正对三楼下东门，南坡回到外场。北侧围网后留出夹层爬梯的位置。
export const CT_Y = 1.6;
export const CT_STAIR = { x0: 35.6, x1: 39.2, z0: 14, z1: 17.2, from: 0, to: CT_Y, dir: 'x', kind: 'concrete', base: 0, stepH: 0.2 };
export const CT_RAMP = { x0: CT_STAIR.x1, x1: 48, z0: 23, z1: 29, from: CT_Y, to: 0, dir: 'z', kind: 'yard', base: 0 };
// A 厅内天桥踏面，也是东北角高窗的窗台。
export const BRIDGE_Y = 7.2;
export const HEAVEN_HEAD = BRIDGE_Y + 3.4;
export const HEAVEN_WIN = { z0: 13.05, z1: 18.15 };
export const CT_DOOR = [14.2, 17];
export const LOCKER_DOOR = [26.6, 29.4];
export const LOCKER_WINDOW = [23.2, 28.8];
export const BALCONY_DOOR = [HEAVEN_WIN.z0, 14.75];
// A 厅外壳。顶棚板底抬到夹层之上，墙再高出一截做女儿墙。顶上不铺可站楼板。
export const A_ROOF = 12.2;
export const A_WALL_TOP = A_ROOF + 1.2;
export const SLAB = 0.6;
export const WALL_H = 6;
export const VOID_Y = -14.5;

// 筒仓北缘贴大厅南墙外皮 (z=32)，与东侧附房西墙 (x=9.2) 之间留出 2.2 米通道。
const SILO = { x: 2.9, z: 36.1, r: 4.1 };
// 外场水塔（筒仓）顶面，高于低屋面，顶部不设排气塔。
export const SILO_TOP = 12;
export const MINI_EAST_DOOR = [32.8, 39.8];
// 匪家东墙的门洞，占满 z=20–24 两格墙板。
export const T_EAST_DOOR = [20, 24];
// 东门外的小房间：贴大厅西墙外皮，北墙开门朝匪家，西墙外挂梯子上屋顶，经原东门进大厅。
export const ANNEX = { x0: -20.4, x1: -16, z0: 18.6, z1: 26.5, door: [-18.9, -17.1], doorH: 3 };

export const MARKS = {
  silo: SILO,
  tRed: { x: -8, z: 54 },
  ctRed: { x: 18.5, z: 60 },
  garage: { x0: 26, x1: 35.6, z0: 44, z1: 55.2 },
  hut: { x0: HUT_WEST, x1: HUT_EAST, z0: 20.4, z1: 26.2 },
  squeaky: { x0: SQUEAKY_WEST, x1: SQUEAKY_EAST, z0: 26.2, z1: 31.4 },
  heaven: { x0: 19.4, x1: 23.4, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1 },
  rafters: { x0: 8, x1: 22, z0: 10, z1: 14 },
  catwalk: { x0: 6.7 - WEST_SHIFT, x1: 19.4, z0: 12.7, z1: 32 },
  lobbyRoof: { x0: -16, x1: -2, z0: 26, z1: 42 },
  aCanisters: { x: 13.6, z: 21.4, r: 1.31, offset: 1.47, height: 4.65 },
  bCanister: { x: 16.85, z: 21.45, r: 1.12 },
  crane: { x0: 8.4 - WEST_SHIFT, x1: 17.7, z: 27.5 },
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

const B_WALKS = [
  deck(8.6, 10.8, 10, B_WALK_Z, LOWER_H, 'plate', LOWER_H - 0.82),
  deck(19.7, 22, 10, B_WALK_Z, LOWER_H, 'plate', LOWER_H - 0.82),
  deck(8.6, 22, B_WALK_Z, B_SOUTH, LOWER_H, 'plate', LOWER_H - 0.82),
];

// 从梯口北侧绕到东面的外挑平台。梯身所在的 z=15.6 留空。
const HEAVEN_DECKS = [
  deck(17.7, 23.4, HEAVEN_WIN.z0, HEAVEN_WIN.z1, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(23.4, 25.6, ...BALCONY_DOOR, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
];

export const FLOORS = [
  ground(-38, -23, 26, 40, 'yard', true),
  ground(-23, -16, 33, 40, 'yard', true),
  // 东门外小房间占掉 x=-20.4 至 -16、z=18.6 至 26.5，院子地面绕开它。
  ground(-23, -20.4, 26, 33, 'yard', true),
  ground(-20.4, -16, 26.5, 33, 'yard', true),
  // 匪家北界墙北移到 z=2，原 z=2–14 的虚空填成院子；小房间内铺室内地面。
  ground(-38, -16, 2, 18.6, 'yard', true),
  ground(-38, -20.4, 18.6, 26, 'yard', true),
  ground(ANNEX.x0, ANNEX.x1, ANNEX.z0, ANNEX.z1, 'service'),
  ground(-16, -4, 14, 32, 'service'),
  // 南墙北移到 z=31.4 后，檐下空间与原过道连成一片，统一铺混凝土地砖。
  ground(-16, -4, 32, 40, 'concrete'),
  // 附房内的混凝土地面接到南墙，墙外连续铺设沥青。
  // 横廊从附房和车库入口下穿，地面在这里改用楼板。
  ground(-38, 2, 40, 43.6, 'yard', true),
  ground(2, 8, 40, 43.6, 'yard'),
  ground(8, 20.6, 40, 43.6, 'concrete'),
  ground(20.6, 22, 40, 43.6, 'yard'),
  ground(-38, 22, 43.6, 66, 'yard', true),
  ground(-16, -3, 2, 14, 'hallTile'),
  ground(-3, 5, 2, 14, 'hallTile'),
  ground(5, 10, 2, 8, 'hallTile'),
  ground(5, 15, 8, 12, 'hallTile'),
  ground(5, 6, 12, 14, 'hallTile'),
  ground(27, 32, 2, 8, 'panel'),
  ground(22, 32, 8, 12, 'panel'),
  ground(-4, A_WEST, 14, 32, 'service'),
  deck(HUT_WEST, HUT_EAST, 20.4, 26.2, HUT_FLOOR, 'service', 0),
  deck(A_WEST + 0.6, HUT_EAST, 19.1, 20.4, HUT_FLOOR, 'service', 0),
  // 西南墙角的通风井贯穿 A 层楼板
  ground(A_WEST, 20, 12, 30.2, 'aFloor'),
  ground(A_WEST, VENT_X0, 30.2, 32, 'aFloor'),
  ground(VENT_X1, 20, 30.2, 32, 'aFloor'),
  ground(15, 22, 8, 12, 'concrete'),
  ground(6, 20, 32, 40, 'concrete'),
  // 厂房南侧地面，避免从屋顶南缘直接踏空到虚空
  ground(-4, 6, 32, 40, 'concrete'),
  ground(20, 22, 30, 32, 'concrete'),
  ground(20, 20.6, 32, 40, 'concrete'),
  ground(20.6, 22, 32, 40, 'yard'),
  ground(32, 40, 40, 42, 'concrete'),
  ground(20, 32, 12, 16, 'concrete'),
  ground(32, 44, 2, 16, 'concrete'),
  ground(44, 50, 2, 14, 'yard'),
  ground(20, 22.2, 16, 30, 'concrete'),
  ground(22.2, 27.4, 16, 30, 'concrete'),
  ground(27.4, 28, 16, 30, 'concrete'),
  ground(28, 32, 23, 30, 'concrete'),
  ground(28, 32, 16, 23, 'concrete'),
  ground(32, 40, 16, 30, 'concrete'),
  ground(32, 40, 30, 40, 'panel'),
  ground(26, 32, 30, 42, 'concrete'),
  ground(22, 26, 30, 44, 'yard'),
  ground(22, 26, 44, 66, 'yard', true),
  ground(40, 44, 23, 42, 'concrete'),
  ground(40, 44, 16, 23, 'concrete'),
  deck(CT_STAIR.x1, CT_RAMP.x1, 12.5, CT_RAMP.z0, CT_Y, 'yard', 0),
  ground(40, 42.2, 56, 66, 'yard'),
  ground(42.2, 44, 56, 66, 'yard', true),
  ground(44, 50, 14, 66, 'yard', true),
  ground(38, 40, 44, 66, 'yard'),
  ground(26, 30.2, 56, 66, 'yard', true),
  ground(37.8, 38, 56, 57.2, 'yard'),
  ground(37.8, 38, 64.8, 66, 'yard'),
  ground(30.2, 37.8, 65, 66, 'yard', true),
  ground(30.2, 37.8, 56, 57.2, 'concrete'),
  ground(30.2, 30.4, 57.2, 61.8, 'concrete'),
  ground(40, 42.2, 42, 56, 'yard'),
  ground(42.2, 44, 42, 56, 'yard', true),
  ground(26, 33.6, 42, 44, 'yard'),
  ground(33.6, 38, 42, 44, 'yard'),
  ground(38, 40, 42, 44, 'yard'),
  ground(26, 35.6, 44, 55.2, 'concrete'),
  ground(35.6, 38, 44, 55.2, 'yard'),
  ground(26, 38, 55.2, 56, 'yard'),
  // 大厅屋顶只盖到南墙 z=32；原过道和檐下的屋顶已拆除，南侧露天。
  deck(-16, SQUEAKY_WEST, 26, 32, MEZZ_Y, 'roof', 4),
  deck(9.2, 20.6, 32.6, 41.2, MEZZ_Y, 'roof', 4),
  // 与大厅屋顶同一标高的屋面，原来只画在 CEILS 里，走上去会穿透
  deck(-16, -8, 14, 24, MEZZ_Y, 'concrete', 4),
  deck(-16, -8, 24, 26, MEZZ_Y, 'concrete', 4),
  deck(-8, -4, 14, 26.2, MEZZ_Y, 'concrete', 4),
  // 东门外小房间的屋顶与大厅屋顶齐平，从西侧爬梯上来可直接走到大厅屋顶。
  deck(ANNEX.x0, ANNEX.x1, ANNEX.z0, ANNEX.z1, MEZZ_Y, 'concrete', 4),
  deck(-16, 4, 2, 14, MEZZ_Y, 'hallTile', 4),
  deck(4, 8, 2, 12, MEZZ_Y, 'hallTile', 4),
  deck(8, 15, 2, 8, MEZZ_Y, 'hallTile', 4),
  deck(8, 44, 8, 10, MEZZ_Y, 'metal', 4),
  // 椽架在 A 厅北墙处断开：墙外走到 z=12，厅内从 z=12.6 再接。
  // A 厅北墙退到 x=6 后，x=4–6 段的椽架一直连到 z=12，封住奖杯房东南角的顶棚。
  deck(8, 20, 10, 12, MEZZ_Y, 'metal', 4),
  deck(8, 19.4, 12.6, 14, MEZZ_Y, 'metal', 4),
  // A 厅西墙西移后，墙两侧的椽架都收在各自墙面上。
  ...(A_WEST > 4 ? [deck(4, A_WEST, 12, 14.5, MEZZ_Y, 'metal', 4)] : []),
  deck(A_WEST + 0.6, 8, 12.6, 14.5, MEZZ_Y, 'metal', 4),
  // 匪厅梯井留空，黄房朝包点突出。吊车随南侧天桥抬高。
  deck(-4, 3.1 - WEST_SHIFT, 14, 26.2, HUT_Y, 'roof', 4),
  deck(3.1 - WEST_SHIFT, A_WEST, 14, 20.4, HUT_Y, 'roof', 4),
  deck(3.1 - WEST_SHIFT, HUT_WEST, 20.4, 21, HUT_Y, 'roof', 4),
  deck(3.1 - WEST_SHIFT, HUT_WEST, 22.4, 26.2, HUT_Y, 'roof', 4),
  deck(HUT_WEST, HUT_EAST, 20.4, 26.2, HUT_Y, 'metal', 4),
  deck(SQUEAKY_WEST, A_WEST, 26.2, 32, HUT_Y, 'metal', 4),
  deck(MARKS.crane.x0, MARKS.crane.x1, 26.95, 28.05, BRIDGE_Y, 'craneYellow', BRIDGE_Y - 0.75),
  // A 厅内天桥：贴四壁绕包点。东北角高窗那段板伸出窗外，平台东侧留给爬梯
  deck(MARKS.catwalk.x0, 19.4, 12.7, 14.4, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(MARKS.catwalk.x0, 19.4, 30.3, 32.0, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(MARKS.catwalk.x0, 8.4 - WEST_SHIFT, 14.4, 30.3, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  deck(17.7, 19.4, HEAVEN_WIN.z1, 30.3, BRIDGE_Y, 'metal', BRIDGE_Y - SLAB),
  ...HEAVEN_DECKS,
  deck(25.6, 28, 12.2, 19.5, BRIDGE_Y, 'plate', BRIDGE_Y - 0.24),
  // 三楼下低楼顶在梯井外侧收边，更衣室顶与之齐平。
  deck(25.6, 32.6, 12, 18.6, MEZZ_Y, 'roof', 4),
  deck(20, 32.6, 18.6, 30.6, MEZZ_Y, 'roof', 4),
  // 铁板大厅一层楼板在主坡两侧连续铺设，南侧通行政区。
  deck(10, 27, -16, -12, FLOOR_Y, 'plate', FLOOR_Y - SLAB),
  deck(10, 14, -12, -2, FLOOR_Y, 'plate', FLOOR_Y - SLAB),
  deck(19, 27, -12, -2, FLOOR_Y, 'plate', FLOOR_Y - SLAB),
  deck(10, 27, -2, 8, FLOOR_Y, 'plate', FLOOR_Y - SLAB),
  // h 层休息厅、坡两侧平台、B 区外围走道。
  deck(10, 22, -2, 2, LOWER_H, 'plate', LOWER_H - SLAB),
  deck(8.6, 22, 2, 5, LOWER_H, 'plate', LOWER_H - SLAB),
  deck(8.6, 13, 5, 10, LOWER_H, 'plate', LOWER_H - SLAB),
  deck(18, 22, 5, 10, LOWER_H, 'plate', LOWER_H - SLAB),
  ...B_WALKS,
  deck(22, 26, 8, 14.6, LOWER_H, 'service', LOWER_H - SLAB),
  deck(26, 30, 8, 14.6, LOWER_H, 'service', LOWER_H - SLAB),
  // K1 东廊转入横廊。风管朝东开到双门楼梯顶，南口通横廊。
  deck(38.6, 42.2, hallN, 57.2, LOWER_H, 'service', LOWER_H - SLAB),
  deck(38, 42.2, 57.2, 61.8, LOWER_H, 'service', LOWER_H - SLAB),
  deck(13.5, 38.6, hallN, hallS, LOWER_H, 'service', LOWER_H - SLAB),
  deck(DOUBLE_STAIR.x0, DOUBLE_STAIR.x1, DOUBLE_STAIR.z1, hallN, LOWER_H, 'service', LOWER_H - SLAB),
  deck(VENT_X0, ductEnd, 30.2, 32, LOWER_H, 'duct', LOWER_H - SLAB),
  deck(bendX, ductEnd, 32, EAST_OPENING[1], LOWER_H, 'duct', LOWER_H - SLAB),
  deck(ductEnd, DUCT_EAST, ...EAST_OPENING, LOWER_H, 'duct', LOWER_H - SLAB),
  deck(SOUTH_DUCT.x0, SOUTH_DUCT.x1, SOUTH_DUCT.z0, hallN, LOWER_H, 'duct', LOWER_H - SLAB),
  // 格栅是与包点钢板齐平的实心楼板。坡脚至格栅留出一段平地。
  basement(8.6, 22, 10, 15, 'plate'),
  basement(8.6, 10.5, 15, B_GRATE_Z, 'plate'),
  basement(10.5, 20.5, 15, B_GRATE_Z, 'reactorFloor'),
  basement(20.5, 22, 15, B_GRATE_Z, 'plate'),
  basement(8.6, 22, B_GRATE_Z, B_SOUTH, 'plate'),
  basement(2.6, 8, SINGLE_ROOM.z0, SINGLE_ROOM.z1, 'service'),
  basement(8, 8.6, ...SINGLE_DOOR, 'service'),
  basement(2.6, 7.5, SINGLE_ROOM.z1, hallS, 'service'),
  basement(22, DOUBLE_HALL_END, north, south, 'service'),
];

// 按相邻踏面高差和跑步最大步长划分，各梯段的标线、吊顶和两侧墙裙共用起止高度。
export const K1_STAIR = { x0: 30.4, x1: 38, z0: 57.2, z1: 61.8, from: FLOOR_Y, to: LOWER_H, dir: 'x' };
export const SINGLE_STAIR = { x0: 7.5, x1: 13.5, z0: hallN, z1: hallS, from: B_Y, to: LOWER_H, dir: 'x' };
export const GLASS_STAIR = { x0: 26, x1: 30, z0: 14.6, z1: north, from: LOWER_H, to: B_Y, dir: 'z' };
export const STAIRS = [K1_STAIR, DOUBLE_STAIR, SINGLE_STAIR, GLASS_STAIR].map((s) => ({
  ...s, kind: 'service', base: Math.min(s.from, s.to) - 0.25, stepH: s === DOUBLE_STAIR ? 0.23 : 0.2,
}));

// 垂直爬梯。(x,z) 是梯身和挂住后的站位。x0/x1、z0/z1 是抓住体积，会伸到上层平台边缘，方便下来。
// bottom/top 是脚底高度。爬到 top 后按住向上，人放到 (exitX, exitZ)。
// yaw 是第三人称朝向：π 朝北，0 朝南。axis 缺省 'x'（梯梁沿 X、面朝南北）；'z' 表示梯梁沿 Z、面朝东西。
export const VENT_LADDER = {
  x: 8.38 - WEST_SHIFT, railX: 8.03 - WEST_SHIFT, z: 31.1,
  x0: 7.08 - WEST_SHIFT, x1: 8.94 - WEST_SHIFT, z0: 30.57, z1: 31.63,
  bottom: LOWER_H, top: FLOOR_Y, exitX: 7.25 - WEST_SHIFT, exitZ: 31.1, yaw: -Math.PI / 2, axis: 'z',
};

export const LADDERS = [
  VENT_LADDER,
  // 东门外小房间西墙的爬梯，从匪家院子向东跨上房间屋顶。
  { x: ANNEX.x0 - 0.42, z: 22.5, railX: ANNEX.x0 - 0.07, railMaterial: 'columnYellow', axis: 'z',
    x0: ANNEX.x0 - 1.15, x1: ANNEX.x0 + 0.75, z0: 21.95, z1: 23.05, bottom: 0, top: MEZZ_Y,
    exitX: ANNEX.x0 + 0.5, exitZ: 22.5, yaw: Math.PI / 2 },
  // 黄房西墙的逃生梯，向东跨上屋面。
  { x: 3.9 - WEST_SHIFT, z: 21.7, railX: 4.25 - WEST_SHIFT, railMaterial: 'columnYellow', axis: 'z',
    x0: 3.5 - WEST_SHIFT, x1: 5.3 - WEST_SHIFT, z0: 21.2, z1: 22.2, bottom: 0, top: HUT_Y, exitX: 5 - WEST_SHIFT, exitZ: 21.7, yaw: Math.PI / 2 },
  // 三楼下梯梁靠平台东缘，角色站在梯东侧面朝西；抓取区覆盖上层出口。
  {
    x: 23.8, railX: 23.48, railMaterial: 'columnYellow', z: 15.6,
    x0: 22.05, x1: 24.25, z0: 15.1, z1: 16.1,
    bottom: FLOOR_Y, top: BRIDGE_Y,
    exitX: 22.2, exitZ: 15.6, yaw: -Math.PI / 2, axis: 'z',
  },
  // 警家北侧，围网外的一层上夹层
  { x: 42, z: 10.7, x0: 40.9, x1: 43.1, z0: 9.25, z1: 11.15, bottom: FLOOR_Y, top: MEZZ_Y, exitX: 42, exitZ: 9.35, yaw: Math.PI },
];

export const FIRST_RAMP = { x0: 14, x1: 19, z0: -12, z1: -2, from: FLOOR_Y, to: LOWER_H, dir: 'z', kind: 'plate', base: B_Y };
export const SECOND_RAMP = { x0: 13, x1: 18, z0: 5, z1: 14, from: LOWER_H, to: B_Y, dir: 'z', kind: 'plate', base: B_Y };

export const RAMPS = [FIRST_RAMP, SECOND_RAMP, CT_RAMP];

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
const LOW = { bottom: 0, top: 4, kind: 'service', thick: 0.3 };
const TALL = { bottom: 0, top: A_WALL_TOP, kind: 'aWall' };
const A_DOOR = 3.2;
const U = { bottom: B_Y, top: -0.6, kind: 'concrete' };
const RAMP_BASE = { ...U, top: LOWER_H - SLAB };
const RAMP_RAIL = { bottom: FLOOR_Y, top: FLOOR_Y + 1.05, kind: 'rail', thick: 0.12 };
const B_RAIL = { ...RAMP_RAIL, bottom: LOWER_H, top: LOWER_H + 1.05 };
const RAIL = { bottom: MEZZ_Y, top: MEZZ_Y + 1.2, kind: 'metal', thick: 0.8 };
const HEAVEN_RAIL = { bottom: MEZZ_Y, top: MEZZ_Y + 1.05, kind: 'rail', thick: 0.12 };
const BRIDGE_RAIL = { bottom: BRIDGE_Y, top: BRIDGE_Y + 1.05, kind: 'rail', thick: 0.12 };
const SKIN = { bottom: VOID_Y, top: 8, kind: 'concrete', thick: 0.7 };

// 面向东，从售货机房穿门进奖杯房，左转向北进红廊，右转向东出铁板西门。
// 门洞、门楣、装饰共用同一组边界。axis 表示墙体延伸方向。
// 奖杯房和售货机房整体东移 1 米，中隔墙、奖杯房通往红廊的北门和售货机房入口一起东移。
// 大厅北墙 (z=14) 并入售货机房入口墙，整道墙从 x=-16 连续到 A 厅西墙。
// 售货机房入口再向东移一个门宽 (3.6)，门洞从 x=-8.6 到 -5.0。
export const RAMP_DOORS = [
  { axis: 'x', at: 14, from: -16, to: A_WEST, gap: [-8.6, -5] },
  { axis: 'z', at: -3, from: 2.6, to: 14, gap: [9.6, 12.4] },
  { axis: 'x', at: 8, from: -2.4, to: 9.4, gap: [-0.6, 2.2] },
  { axis: 'z', at: 9.4, from: 2.6, to: 8, gap: [3.6, 6.4] },
];
export const RAMP_DOOR_HEIGHT = 2.8;

function rampDoorWall({ axis, at, from, to, gap }) {
  const wall = axis === 'x' ? alongX : alongZ;
  return [
    ...wall(at, from, to, [gap], G),
    ...wall(at, gap[0], gap[1], [], { ...G, bottom: RAMP_DOOR_HEIGHT }),
  ];
}

export const DUCT_TOP = LOWER_H + 2.25;
export const SERVICE_HEIGHT = -SLAB - LOWER_H - 0.1;
// 下层门厅上方没有中层楼板，抬高吊顶让楼梯上的人能看见门洞。
export function serviceRoof(floor) {
  return floor + (floor === B_Y ? 3.65 : SERVICE_HEIGHT);
}

const DUCT_WALL = { bottom: LOWER_H, top: DUCT_TOP, kind: 'duct', thick: 0.2 };

// axis 是墙面延伸方向，at 是净空边界，side 朝室内。饰面和实体墙共用线段。
function run(axis, at, start, end, side, from = LOWER_H, to = from) {
  return { axis, at, start, end, side, from, to };
}

export const SERVICE_WALLS = [
  run('x', 57.2, K1_STAIR.x0, 38, 1, FLOOR_Y, LOWER_H),
  run('x', 61.8, K1_STAIR.x0, 38, -1, FLOOR_Y, LOWER_H),
  run('x', 61.8, 38, 42.2, -1),
  run('z', 42.2, hallN, 61.8, -1),
  run('z', 38.6, hallS, 57.2, 1),
  run('x', 57.2, 38, 38.6, 1),
  run('x', north, 22.6, 26, 1, B_Y),
  run('x', north, 30, DOUBLE_HALL_END, 1, B_Y),
  run('z', DOUBLE_HALL_END, north, south, -1, B_Y),
  run('x', south, 22.6, DOUBLE_STAIR.x0, -1, B_Y),
  run('x', south, DOUBLE_STAIR.x1, DOUBLE_HALL_END, -1, B_Y),
  run('z', DOUBLE_STAIR.x0, south, DOUBLE_STAIR.z1, 1, B_Y, LOWER_H),
  run('z', DOUBLE_STAIR.x1, south, DOUBLE_STAIR.z1, -1, B_Y, LOWER_H),
  run('z', DOUBLE_STAIR.x1, DOUBLE_STAIR.z1, hallN, -1),
  run('z', DOUBLE_STAIR.x0, DOUBLE_STAIR.z1, EAST_OPENING[0], 1),
  run('z', DOUBLE_STAIR.x0, EAST_OPENING[1], hallN, 1),
  run('z', 26, GLASS_STAIR.z0, north, 1, LOWER_H, B_Y),
  run('z', 30, GLASS_STAIR.z0, north, -1, LOWER_H, B_Y),
  run('x', hallS, 13.5, 38.6, -1),
  run('x', hallN, SINGLE_STAIR.x1, SOUTH_DUCT.x0, 1),
  run('x', hallN, SOUTH_DUCT.x1, DOUBLE_STAIR.x0, 1),
  run('x', hallN, DOUBLE_STAIR.x1, 42.2, 1),
  run('x', hallN, 7.5, 13.5, 1, B_Y, LOWER_H),
  run('x', hallS, 7.5, 13.5, -1, B_Y, LOWER_H),
  run('x', hallS, 2.6, 7.5, -1, B_Y),
  run('z', 2.6, SINGLE_ROOM.z1, hallS, 1, B_Y),
  run('z', 7.5, SINGLE_ROOM.z1, hallN, -1, B_Y),
];

function serviceWall({ axis, at, start, end, side, from, to }) {
  const outside = at - side * 0.2;
  const lo = Math.min(at, outside);
  const hi = Math.max(at, outside);
  const span = axis === 'x' ? { x0: start, x1: end, z0: lo, z1: hi }
    : { x0: lo, x1: hi, z0: start, z1: end };
  return { ...span, bottom: Math.min(from, to), top: serviceRoof(Math.max(from, to)), kind: 'service' };
}

export const WALLS = [
  // 西侧厂界从匪家北界（z=2）一直延伸到南端。
  ...alongZ(-38, 2, 66, [], SKIN),
  ...alongZ(49.3, 2, 66, [], SKIN),
  ...alongX(65.3, -38, 50, [], { ...SKIN, top: 0.3 }),
  ...alongX(65.55, -38, 50, [[30.2, 38.2]], RAMP_RAIL),
  // 匪家北界墙北移到 z=2，与大厅北墙线对齐，原 z=2–14 的虚空填成院子。
  ...alongX(2, -38, -16, [], SKIN),
  ...alongX(2, -16, 10, [], G),
  ...alongX(2, 27, 50, [], G),
  ...alongZ(-16, 2, 26, [T_EAST_DOOR], G),
  // 匪家东墙。东门北移到 z=20–24；南端收到大厅南墙 z=32，原檐下西墙已拆除。
  ...alongZ(-16, 26, 32, [], G),
  // 东门外小房间：贴东墙外皮，北墙开北门，西墙外挂梯子，南墙接大厅南墙线，无窗。
  ...alongZ(ANNEX.x0, ANNEX.z0 + 0.6, 26.2, [], G),
  ...alongX(ANNEX.z0, ANNEX.x0, ANNEX.x1, [ANNEX.door], G),
  ...alongX(ANNEX.z0, ...ANNEX.door, [], { ...G, bottom: ANNEX.doorH }),
  ...alongX(26.2, ANNEX.x0, ANNEX.x1, [], LOW),
  // 走廊南北两道墙全部拆除，匪家南面整边开放通外场。屋顶西缘平台与栏杆一并移除。
  // 匪厅朝东。右转穿蓝门进吱吱走廊，黄框单门开在管道井北边。
  ...alongZ(SQUEAKY_WEST, 26.2, 32, [], LOW),
  // 大厅和吱吱共用南墙，从匪厅西墙 (x=-16) 连续到 A 厅西墙东面。
  ...alongX(31.4, -16, SQUEAKY_EAST, [], { ...LOW, thick: 0.6 }),
  // 吱吱与大厅西墙之间的凹室 (x=-15.4–-7, z=26.5–31.4) 填成实心墙，大厅南界收到 z=26.2。
  ...alongX(26.2, -16, A_WEST, [LOBBY_DOOR], LOW),
  ...alongX(26.2, ...LOBBY_DOOR, [], { ...LOW, bottom: 2.75 }),
  { x0: -15.4, x1: SQUEAKY_WEST, z0: 26.5, z1: 31.4, bottom: 0, top: 4, kind: 'service' },
  ...alongZ(A_WEST, 12, 32, [[20.4, 26.2], SQUEAKY_DOOR], TALL),
  ...alongZ(A_WEST, ...SQUEAKY_DOOR, [], { ...TALL, bottom: 2.55 }),
  ...alongZ(A_WEST, 20.4, 26.2, [], { ...TALL, bottom: HUT_Y }),
  // 黄房西侧上台阶，进屋左转走北门。东墙封闭，不能直穿。
  ...alongZ(HUT_WEST, 20.4, 26.2, [HUT_ENTRY], LOW),
  ...alongZ(HUT_WEST, ...HUT_ENTRY, [], { ...LOW, bottom: 3.1 }),
  ...alongX(20.4, HUT_WEST + 0.3, HUT_EAST, [HUT_EXIT], LOW),
  ...alongX(20.4, ...HUT_EXIT, [], { ...LOW, bottom: 3.1 }),
  ...alongZ(HUT_EAST - LOW.thick, 20.7, 26.2, [], LOW),
  ...alongX(25.9, HUT_WEST + 0.3, HUT_EAST - LOW.thick, [], LOW),
  // 售货机房入口开在大厅北墙上，门洞再东移一个门宽；整道墙按红廊护墙分色。
  ...RAMP_DOORS.flatMap(rampDoorWall),
  // 售货机房东移后再收窄：北墙南移到 z=6，西墙东移到 x=-10，与西厂界和原北墙之间是封闭夹层。
  ...alongX(6, -10, -3, [], G),
  ...alongZ(-10, 6.6, 14, [], G),
  // 奖杯房东墙在 z=8.6–12 沿 x=6 封闭；A 厅西墙西移后，z=12 以南由新墙面收口。
  ...alongZ(6, 8.6, 12, [], G),
  ...alongZ(15, 8, 12, [], G),
  // 铁板大厅三面围合，右侧西门通红廊，东南角通三楼下。
  ...alongZ(9.4, -16, 2.6, [], G),
  ...alongZ(27, -16, 8, [], G),
  ...alongX(-16.6, 9.4, 27.6, [], G),
  ...alongX(8, 9.4, 24, [], G),
  ...alongX(8, 24, 27.6, [], { ...G, bottom: RAMP_DOOR_HEIGHT }),
  // A 厅北墙和东墙。北墙西端从 A 厅西墙起；东墙封住原来地狱进包点的门
  ...alongX(12, A_WEST, 20, [], TALL),
  // 行政北侧和东侧封住，外场不能绕到售货机再进大厅；三楼下到铁板收为直廊
  ...alongX(12, 20, 32, [[24, 27.6]], G),
  ...alongX(12, 24, 27.6, [], { ...G, bottom: RAMP_DOOR_HEIGHT }),
  ...alongZ(23.4, 8.6, 12, [], G),
  ...alongZ(27.6, 8, 12, [], G),
  ...alongZ(32, 2, 12, [], G),
  // 东墙朝地狱开高窗。窗台以下、窗顶以上仍封死
  ...alongZ(19.4, 12, 32, [[HEAVEN_WIN.z0, HEAVEN_WIN.z1]], TALL),
  { x0: 19.4, x1: 20.0, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1, bottom: 0, top: BRIDGE_Y - SLAB - 0.02, kind: 'aWall' },
  { x0: 19.4, x1: 20.0, z0: HEAVEN_WIN.z0, z1: HEAVEN_WIN.z1, bottom: HEAVEN_HEAD, top: A_WALL_TOP, kind: 'concrete' },
  // 从东门向西看，直走爬梯、向北到铁板、向南进更衣室。
  ...alongZ(32, 12, 30.6, [CT_DOOR], G),
  ...alongZ(32, ...CT_DOOR, [], { ...G, bottom: 2.8 }),
  ...alongX(18.6, 20, 32, [LOCKER_DOOR], { ...G, thick: 0.3 }),
  ...alongX(18.6, ...LOCKER_DOOR, [], { ...G, bottom: 2.8, thick: 0.3 }),
  ...alongX(30, 20, 32, [LOCKER_WINDOW], G),
  ...alongX(30, ...LOCKER_WINDOW, [], { ...G, top: 0.95 }),
  ...alongX(30, ...LOCKER_WINDOW, [], { ...G, bottom: 3.4 }),
  ...alongX(30, ...LOCKER_WINDOW, [], { ...G, bottom: 0.95, top: 3.4, thick: 0.06, kind: 'glass' }),
  // 高楼只包住梯井，东墙退至 x=25。平台的门在梯口以北。
  ...alongX(12, 20, 25, [], { ...G, bottom: 4, top: HEAVEN_HEAD + 0.4 }),
  ...alongX(18.6, 20, 25.6, [], { ...G, bottom: MEZZ_Y, top: HEAVEN_HEAD + 0.4 }),
  ...alongZ(25, 12, 18.6, [BALCONY_DOOR], { ...G, bottom: 4, top: HEAVEN_HEAD + 0.4 }),
  ...alongZ(25, ...BALCONY_DOOR, [], { ...G, bottom: 4, top: BRIDGE_Y - SLAB }),
  ...alongZ(25, ...BALCONY_DOOR, [], { ...G, bottom: BRIDGE_Y + 2.8, top: HEAVEN_HEAD + 0.4 }),
  { x0: 20, x1: 25.6, z0: 12, z1: 19.2, bottom: HEAVEN_HEAD + 0.4, top: HEAVEN_HEAD + 1, kind: 'metal' },
  // A 厅南墙的单个 Mini 正门
  ...alongX(32, A_WEST, 20, [[10.5, 15.5]], TALL),
  { x0: 10.5, x1: 15.5, z0: 32, z1: 32.6, bottom: A_DOOR, top: A_WALL_TOP, kind: 'aWall' },
  // 顶棚。只挡头顶，不是可站屋面
  { x0: A_WEST + 0.55, x1: 19.45, z0: 12.55, z1: 32.05, bottom: A_ROOF, top: A_ROOF + SLAB, kind: 'concrete' },
  // 外场从东门进附房，向北过 Mini。南面卷帘关闭，西侧与大厅隔断。
  ...alongZ(9.2, 32.6, 40.6, [], { ...G, top: 1.05, kind: 'concrete', thick: 0.5 }),
  ...alongZ(9.2, 32.6, 40.6, [], { ...G, bottom: 1.05, kind: 'metal', thick: 0.5 }),
  ...alongX(40.6, 9.2, 20.6, [], { ...G, top: 1.05, kind: 'concrete' }),
  ...alongX(40.6, 9.2, 20.6, [], { ...G, bottom: 1.05, kind: 'metal' }),
  ...alongZ(20, 32, 40.6, [MINI_EAST_DOOR], { ...G, top: 1.05, kind: 'concrete' }),
  ...alongZ(20, 32, 40.6, [MINI_EAST_DOOR], { ...G, bottom: 1.05, kind: 'metal' }),
  ...alongZ(20, ...MINI_EAST_DOOR, [], { ...G, bottom: 3 }),
  ...alongZ(26, 44, 55.2, [[46, 52.6]], { ...G, top: 1.1, kind: 'concrete' }),
  ...alongZ(26, 44, 55.2, [[46, 52.6]], { ...G, bottom: 1.1, top: 4.2, kind: 'metal' }),
  ...alongZ(26, 46, 52.6, [], { ...G, bottom: 3.8, top: 4.2, kind: 'metal' }),
  ...alongX(44, 26.6, 35.6, [], { ...G, top: 1.1, kind: 'concrete' }),
  ...alongX(44, 26.6, 35.6, [], { ...G, bottom: 1.1, top: 4.2, kind: 'metal' }),
  ...alongX(54.6, 26.6, 35.6, [], { ...G, top: 1.1, kind: 'concrete' }),
  ...alongX(54.6, 26.6, 35.6, [], { ...G, bottom: 1.1, top: 4.2, kind: 'metal' }),
  ...alongZ(35, 44.6, 54.6, [], { ...G, top: 1.1, kind: 'concrete' }),
  ...alongZ(35, 44.6, 54.6, [], { ...G, bottom: 1.1, top: 4.2, kind: 'metal' }),
  { x0: 26, x1: 38, z0: 55.2, z1: 56, bottom: 0, top: 3.2, kind: 'concrete' },
  // K1 与车库分开，从面向外场的西立面进入东向楼梯。
  ...alongZ(30.2, 56, 65, [[57.2, 61.8]], { bottom: B_Y, top: 3.4, kind: 'concrete' }),
  { x0: 30.2, x1: 30.8, z0: 57.2, z1: 61.8, bottom: 2.8, top: 3.4, kind: 'concrete' },
  ...alongZ(37.6, 61.8, 65, [], { bottom: B_Y, top: 3.4, kind: 'concrete' }),
  ...alongX(64.9, 30.2, 37.8, [], { bottom: B_Y, top: 3.4, kind: 'concrete' }),

  // 第一坡两侧与中层休息厅围墙。上层平台横跨坡底，栏杆只挡上层。
  ...alongZ(13.4, -12, -2, [], U),
  ...alongZ(19, -12, -2, [], U),
  ...alongX(-2.6, 10, 22, [[14, 19]], U),
  ...alongZ(9.4, -2.6, 1.4, [], U),
  ...alongZ(22, -2.6, 8, [], U),
  ...alongZ(14, -12, -2, [], RAMP_RAIL),
  ...alongZ(18.88, -12, -2, [], RAMP_RAIL),
  ...alongX(-2, 14, 19, [], RAMP_RAIL),

  // B 厅北墙的卷帘关闭，门洞与中层同高。坡道侧面与南端由实墙封到板底。
  ...alongX(1.4, 8, 22, [[11, 13.5], [19, 21.4]], U),
  ...alongX(1.4, 11, 21.4, [[13.5, 19]], { ...U, bottom: LOWER_H + B_DOOR_H }),
  ...alongZ(12.4, 5, 10, [], RAMP_BASE),
  ...alongZ(18, 5, 10, [], RAMP_BASE),
  ...alongX(9.4, 8.6, 22, [[13, 18]], RAMP_BASE),
  ...alongZ(13, 5, 10, [], B_RAIL),
  ...alongZ(17.88, 5, 10, [], B_RAIL),
  ...alongX(9.88, 10.8, 19.7, [[13, 18]], B_RAIL),
  ...alongZ(10.68, 10, B_WALK_Z, [], B_RAIL),
  ...alongZ(19.7, 10, B_WALK_Z, [], B_RAIL),
  ...alongX(B_WALK_Z, 10.68, 19.82, [], B_RAIL),

  // 单门、双门都在 B 地面。玻璃房西墙独立开门和观察窗。
  ...alongZ(8, 2, B_SOUTH + SLAB, [SINGLE_DOOR], U),
  // 消毒间东南角在 A 井筒下方，墙顶停在风管底板。
  ...alongZ(8, B_SOUTH + SLAB, SINGLE_ROOM.z1, [], { ...U, top: LOWER_H - SLAB }),
  ...alongZ(8, ...SINGLE_DOOR, [], { ...U, bottom: B_Y + B_DOOR_H }),
  ...alongX(B_SOUTH, 8, 22, [], U),
  ...alongZ(22, 8, B_SOUTH + SLAB, [[8.7, 11.3], [11.8, 14.2], DOUBLE_DOOR], U),
  ...alongZ(22, ...DOUBLE_DOOR, [], { ...U, bottom: B_Y + B_DOOR_H }),
  ...alongZ(22, 8.7, 11.3, [], { ...U, top: LOWER_H + 1.05 }),
  ...alongZ(22, 8.7, 11.3, [], { ...U, bottom: LOWER_H + GLASS_HEAD }),
  ...alongZ(22, 11.8, 14.2, [], { ...U, top: LOWER_H - SLAB }),
  ...alongZ(22, 11.8, 14.2, [], { ...U, bottom: LOWER_H + B_DOOR_H }),
  ...alongX(7.4, 22.6, 30.6, [], U),
  ...alongX(14.6, 22.6, 26, [], U),
  ...alongZ(30, 8, GLASS_STAIR.z0, [], U),

  // 单门北侧封口，向南穿过蓝框宽门到楼梯平台。
  ...alongX(SINGLE_ROOM.z0 - 0.2, 2.6, 8, [], { ...U, thick: 0.2 }),
  ...alongZ(2.4, SINGLE_ROOM.z0, SINGLE_ROOM.z1, [], { ...U, thick: 0.2 }),
  ...alongX(SINGLE_ROOM.z1 - 0.2, 2.6, 7.7, [SINGLE_ROOM.opening], { ...U, thick: 0.2 }),
  ...alongX(SINGLE_ROOM.z1 - 0.2, 7.7, 8, [], { ...U, top: LOWER_H - SLAB, thick: 0.2 }),
  ...alongX(SINGLE_ROOM.z1 - 0.2, ...SINGLE_ROOM.opening, [], { ...U, bottom: B_Y + B_DOOR_H, thick: 0.2 }),
  ...SERVICE_WALLS.map(serviceWall),
  ...alongZ(ductEnd, ...EAST_OPENING, [], { ...U, bottom: DUCT_TOP, thick: 0.2 }),
  ...alongX(hallN - 0.2, SOUTH_DUCT.x0, SOUTH_DUCT.x1, [], { ...U, bottom: DUCT_TOP, thick: 0.2 }),
  // A 井筒与风管。井顶西侧供梯子跨出，无高出地面的挡边。
  ...alongZ(VENT_X0 - 0.2, 30.2, 32, [], { ...DUCT_WALL, top: -SLAB }),
  ...alongX(30, VENT_X0, VENT_X1, [], { ...DUCT_WALL, top: -SLAB }),
  ...alongX(32, VENT_X0, VENT_X1, [], { ...DUCT_WALL, top: -SLAB }),
  ...alongZ(VENT_X1, 30.2, 32, [], { ...DUCT_WALL, bottom: DUCT_TOP, top: -SLAB }),
  ...alongX(30, VENT_X1, ductEnd, [], DUCT_WALL),
  ...alongX(SOUTH_DUCT.z0, VENT_X1, bendX, [[SOUTH_DUCT.x0, SOUTH_DUCT.x1]], DUCT_WALL),
  ...alongZ(SOUTH_DUCT.x0 - 0.2, SOUTH_DUCT.z0, hallN - 0.2, [], DUCT_WALL),
  ...alongZ(SOUTH_DUCT.x1, SOUTH_DUCT.z0, hallN - 0.2, [], DUCT_WALL),
  { ...SOUTH_DUCT, z1: hallN - 0.2, bottom: DUCT_TOP, top: DUCT_TOP + 0.12, kind: 'duct' },
  ...alongZ(bendX - 0.2, 32, EAST_OPENING[1], [], DUCT_WALL),
  ...alongX(EAST_OPENING[1], bendX, DUCT_EAST, [], DUCT_WALL),
  { x0: VENT_X1, x1: ductEnd, z0: 30.2, z1: 32, bottom: DUCT_TOP, top: DUCT_TOP + 0.12, kind: 'duct' },
  { x0: bendX, x1: ductEnd, z0: 32, z1: EAST_OPENING[1], bottom: DUCT_TOP, top: DUCT_TOP + 0.12, kind: 'duct' },
  // 厅内天桥内缘栏杆已拆，可从 9.4 跳下 A 包点
  // 天堂内侧留出梯口和通向露台的路，露台三边围栏。
  ...alongX(HEAVEN_WIN.z0, 19.4, 25, [], BRIDGE_RAIL),
  ...alongX(BALCONY_DOOR[1] - 0.12, 23.4, 25, [], BRIDGE_RAIL),
  ...alongZ(23.28, 16.45, HEAVEN_WIN.z1, [], BRIDGE_RAIL),
  ...alongX(HEAVEN_WIN.z1 - 0.12, 19.4, 23.4, [], BRIDGE_RAIL),
  ...alongX(12.2, 25.6, 28, [], BRIDGE_RAIL),
  ...alongX(19.38, 25.6, 28, [], BRIDGE_RAIL),
  ...alongZ(27.88, 12.2, 19.5, [], BRIDGE_RAIL),
  ...alongZ(25.6, 19.2, 19.5, [], BRIDGE_RAIL),
  // 夹层止于围网北侧，只在爬梯口断开。
  ...alongX(9.88, 32, 44, [[40.7, 43.3]], HEAVEN_RAIL),
  ...alongX(7.4, 32, 44, [], RAIL),
  ...alongZ(43.4, 8, 10, [], RAIL),
];

export const MASS = [
  { x0: -42, x1: -39.2, z0: -28, z1: 70 },
  { x0: 51.2, x1: 54, z0: -28, z1: 70 },
  { x0: -42, x1: 54, z0: -28, z1: -25.2 },
  { x0: -42, x1: 54, z0: 68.2, z1: 71, top: -0.1 },
];

export const CEILS = [
  // 一层楼板自己就是地下的顶，不再另铺一块 y[-0.6, 0] 的板，避免和地板叠面闪烁。
  // 铁板大厅中央高跨，两侧保持低跨屋面。
  { x0: 10, x1: 12, z0: -16, z1: 2, bottom: 4, kind: 'metal' },
  { x0: 12, x1: 22, z0: -16, z1: 2, bottom: 7.2, kind: 'metal' },
  { x0: 22, x1: 27, z0: -16, z1: 2, bottom: 4, kind: 'metal' },
  { x0: 15, x1: 27, z0: 2, z1: 8, bottom: 4, kind: 'metal' },
  { x0: 27, x1: 32, z0: 2, z1: 8, bottom: 4, kind: 'panel' },
  { x0: 22, x1: 32, z0: 10, z1: 12, bottom: 4, kind: 'panel' },
  { x0: 26, x1: 35.6, z0: 44, z1: 55.2, bottom: 4.2, kind: 'concrete' },
  { x0: 30.2, x1: 37.8, z0: 56, z1: 65, bottom: 3.2, kind: 'concrete' },
];

// 镜头和跳跃需避开吊顶下方的风管、灯罩与吊架。
const serviceClearance = (floor) => serviceRoof(floor) - 0.28;

// 东楼各段在开口处相接，第三人称镜头可以从一个盒子延伸到相邻盒子。
const EAST_ROOMS = [
  // 高台和楼前空地的东界是厂区围墙，北界是围网，避免背后机位落入墙内。
  { x0: 32.6, x1: 49.3, z0: 12.5, z1: CT_RAMP.z1, y0: 0, y1: 12 },
  { x0: 19.45, x1: 23.35, z0: HEAVEN_WIN.z0 + 0.05, z1: HEAVEN_WIN.z1 - 0.05, y0: BRIDGE_Y - SLAB, y1: HEAVEN_HEAD - 0.15 },
  { x0: 23.35, x1: 25.6, z0: BALCONY_DOOR[0], z1: BALCONY_DOOR[1], y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.8 },
  { x0: 25.6, x1: 28, z0: 12.2, z1: 19.5, y0: BRIDGE_Y, y1: 15 },
  // 外挑平台下的低屋面，镜头与起跳避开托梁底。
  { x0: 25.6, x1: 28, z0: 12.2, z1: 19.5, y0: MEZZ_Y, y1: BRIDGE_Y - 0.55 },
  { x0: 20, x1: 25, z0: 12.6, z1: 18.6, y0: 0, y1: HEAVEN_HEAD + 0.4, decks: HEAVEN_DECKS },
  { x0: 25, x1: 32, z0: 12.6, z1: 18.6, y0: 0, y1: 3.8 },
  { x0: 32, x1: 32.6, z0: CT_DOOR[0], z1: CT_DOOR[1], y0: 0, y1: 2.8 },
  { x0: 24, x1: 27.6, z0: 12, z1: 12.6, y0: 0, y1: RAMP_DOOR_HEIGHT },
  { x0: 24, x1: 27.6, z0: 8.6, z1: 12, y0: 0, y1: 4 },
  { x0: LOCKER_DOOR[0], x1: LOCKER_DOOR[1], z0: 18.6, z1: 18.9, y0: 0, y1: 2.8 },
  { x0: 20, x1: 32, z0: 18.9, z1: 30, y0: 0, y1: 3.8 },
];

// 黄房占用 A 厅西沿，按实际墙面切分，避免相机从厅里穿过房顶或门楣。
const A_DECKS = FLOORS.filter(f => f.top === BRIDGE_Y && f.x0 < 20);
const A_ROOMS = [
  { x0: -15.4, x1: -4, z0: 14.6, z1: 26.2 },
  // 东门外小房间，经原东门（x=-16）的墙洞与大厅连通。
  { x0: ANNEX.x0 + 0.6, x1: -16, z0: ANNEX.z0 + 0.6, z1: 26.2 },
  { x0: -16, x1: -15.4, z0: T_EAST_DOOR[0], z1: T_EAST_DOOR[1], y1: 3.55 },
  { x0: -4, x1: HUT_WEST, z0: 14.6, z1: 26.2 },
  { x0: HUT_WEST, x1: A_WEST, z0: 14.6, z1: 20.4 },
  { x0: LOBBY_DOOR[0], x1: LOBBY_DOOR[1], z0: 26.2, z1: 26.5, y1: 2.75 },
  { x0: SQUEAKY_WEST + 0.3, x1: A_WEST, z0: 26.5, z1: 31.4, y1: 3.35 },
  { x0: A_WEST, x1: A_WEST + 0.6, z0: SQUEAKY_DOOR[0], z1: SQUEAKY_DOOR[1], y1: 2.55 },
  { x0: HUT_WEST, x1: HUT_WEST + 0.3, z0: HUT_ENTRY[0], z1: HUT_ENTRY[1], y1: 3.1 },
  { x0: HUT_WEST + 0.3, x1: HUT_EAST - LOW.thick, z0: 20.7, z1: 25.9 },
  { x0: HUT_EXIT[0], x1: HUT_EXIT[1], z0: 20.4, z1: 20.7, y1: 3.1 },
  { x0: A_WEST + 0.6, x1: HUT_EAST, z0: 12.6, z1: 20.4, y1: A_ROOF },
  { x0: A_WEST + 0.6, x1: HUT_EAST, z0: 26.2, z1: 32, y1: A_ROOF },
  { x0: A_WEST + 0.6, x1: HUT_EAST, z0: 20.4, z1: 26.2, y0: HUT_Y, y1: A_ROOF },
  { x0: HUT_EAST, x1: 19.4, z0: 12.6, z1: 32, y1: A_ROOF, decks: A_DECKS },
  { x0: 9.7, x1: 20, z0: 32.6, z1: 40.6, y0: 0, y1: 4 },
  { x0: 20, x1: 20.6, z0: MINI_EAST_DOOR[0], z1: MINI_EAST_DOOR[1], y0: 0, y1: 3 },
  { x0: 10.5, x1: 15.5, z0: 32, z1: 32.6, y0: 0, y1: A_DOOR },
];

export const ROOMS = [
  ...EAST_ROOMS.map(r => ({ ...r, connected: true })),
  ...A_ROOMS.map(r => ({ y0: 0, y1: 3.8, ...r, connected: true })),
  { x0: 26.6, x1: 35, z0: 44.6, z1: 54.6, y0: 0, y1: 3.6, connected: true },
  { x0: 26, x1: 26.6, z0: 46, z1: 52.6, y0: 0, y1: 3.8, connected: true },
  { x0: -9.4, x1: -3, z0: 6.6, z1: 14.6, y0: 0, y1: 4 },
  { x0: -3, x1: 6, z0: 8, z1: 12, y0: 0, y1: 4 },
  { x0: -3, x1: A_WEST, z0: 12, z1: 14, y0: 0, y1: 4 },
  { x0: -2.4, x1: 10, z0: 2.6, z1: 8.6, y0: 0, y1: 4 },
  { x0: 12, x1: 22, z0: -16, z1: 2, y0: -0.5, y1: 7.2, connected: true },
  { x0: 10, x1: 12, z0: -16, z1: 2, y0: 0, y1: 4, connected: true },
  { x0: 22, x1: 27, z0: -16, z1: 2, y0: 0, y1: 4, connected: true },
  { x0: 10, x1: 27, z0: 2, z1: 8, y0: 0, y1: 4, connected: true },
  { x0: 14, x1: 19, z0: -16, z1: -2, y0: LOWER_H, y1: 4 },
  { x0: 10, x1: 22, z0: -2.01, z1: 2.01, y0: LOWER_H, y1: -SLAB },
  { x0: 8.6, x1: 22, z0: 2, z1: B_SOUTH, y0: B_Y, y1: -SLAB - 0.5, decks: B_WALKS },
  { x0: 21.99, x1: 30, z0: 8, z1: GLASS_STAIR.z0, y0: LOWER_H - 0.3, y1: serviceClearance(LOWER_H) },
  // 狭窄通道按转角约束第三人称机位，井筒保留爬升空间。
  { x0: VENT_X0, x1: VENT_X1, z0: 30.2, z1: 32, y0: LOWER_H, y1: 3 },
  { x0: VENT_X0, x1: ductEnd, z0: 30.2, z1: 32, y0: LOWER_H, y1: DUCT_TOP },
  { x0: bendX, x1: DUCT_EAST, z0: 32, z1: EAST_OPENING[1], y0: LOWER_H, y1: DUCT_TOP },
  { ...SOUTH_DUCT, y0: LOWER_H, y1: DUCT_TOP },
  ...STAIRS.map((s) => ({
    x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1,
    y0: Math.min(s.from, s.to), y1: serviceClearance(Math.max(s.from, s.to)),
    ceiling: { axis: s.dir, start: serviceClearance(s.from),
      slope: (serviceRoof(s.to) - serviceRoof(s.from)) / (s.dir === 'x' ? s.x1 - s.x0 : s.z1 - s.z0) },
  })),
  { x0: 30.2, x1: 38, z0: 57.2, z1: 61.8, y0: LOWER_H, y1: 2.8 },
  { x0: 38, x1: 42.2, z0: 57.2, z1: 61.8, y0: LOWER_H, y1: serviceClearance(LOWER_H) },
  { x0: 38.6, x1: 42.2, z0: hallN, z1: 61.8, y0: LOWER_H, y1: serviceClearance(LOWER_H) },
  { x0: 22, x1: DOUBLE_HALL_END, z0: north, z1: south, y0: B_Y, y1: serviceClearance(B_Y) },
  { x0: DOUBLE_STAIR.x0, x1: DOUBLE_STAIR.x1, z0: DOUBLE_STAIR.z1, z1: hallN, y0: LOWER_H, y1: serviceClearance(LOWER_H) },
  { x0: 13.5, x1: 42.2, z0: hallN, z1: hallS, y0: LOWER_H, y1: serviceClearance(LOWER_H) },
  { x0: 2.6, x1: 7.5, z0: SINGLE_ROOM.z1, z1: hallS, y0: B_Y, y1: serviceClearance(B_Y) },
  { ...SINGLE_ROOM, y0: B_Y, y1: B_Y + SERVICE_HEIGHT },
  { x0: 8, x1: 8.6, z0: SINGLE_DOOR[0], z1: SINGLE_DOOR[1], y0: B_Y, y1: B_Y + B_DOOR_H },
];


export const SPAWNS = {
  t: { x: -30, y: 0, z: 35.6, yaw: Math.PI / 2, label: '匪家' },
  outside: { x: 2, y: 0, z: 52, yaw: Math.PI / 2, label: '外场' },
  yard: { x: 12, y: 0, z: 61, yaw: Math.PI, label: '外场' },
  mini: { x: 23, y: 0, z: 38, yaw: -Math.PI / 2, label: '外场' },
  garage: { x: 32, y: 0, z: 50, yaw: -Math.PI / 2, label: '车库' },
  secret: { x: 28.8, y: 0, z: 59.5, yaw: Math.PI / 2, label: '密道' },
  lobby: { x: -1.95, y: 0, z: 20.05, yaw: 1.07, pitch: -0.21, label: '匪厅' },
  squeaky: { x: -2.05 - WEST_SHIFT, y: 0, z: 28.95, yaw: Math.PI / 2, pitch: 0, label: '吱吱' },
  hut: { x: 7.72 - WEST_SHIFT, y: HUT_FLOOR, z: 24.5, yaw: Math.PI, pitch: -0.09, label: '黄房' },
  aView: { x: 17.74, y: BRIDGE_Y, z: 16.85, yaw: -0.52, pitch: -0.97, label: '天桥' },
  vending: { x: -6.5, y: 0, z: 11, yaw: Math.PI / 2, label: '售货机' },
  trophy: { x: 0.8, y: 0, z: 11, yaw: Math.PI, label: '奖杯房' },
  rampWest: { x: 12, y: FLOOR_Y, z: -2, yaw: 0, label: '铁板西门' },
  a: { x: 13.6, y: 0, z: 26.6, yaw: Math.PI, label: 'A 包点' },
  ct: { x: 44.9, y: CT_Y, z: 15.6, yaw: -Math.PI / 2, label: '警家' },
  locker: { x: 28, y: 0, z: 25.8, yaw: -0.24, label: '更衣室' },
  hell: { x: 30, y: 0, z: 15.6, yaw: -Math.PI / 2, pitch: 0.28, label: '三楼下' },
  ramp: { x: 16.5, y: FLOOR_Y, z: -13, yaw: 0, label: '铁板大厅' },
  glass: { x: 20.9, y: LOWER_H, z: 12.8, yaw: -2.9, label: '玻璃房门口' },
  bSouth: { x: 15.5, y: LOWER_H + (B_Y - LOWER_H) / 4, z: 7.25, yaw: 0, label: 'B 斜坡' },
  glassInside: { x: 28, y: LOWER_H, z: 9.7, yaw: -1.28, label: '玻璃房' },
  bWalk: { x: 10.2, y: LOWER_H, z: 12.6, yaw: 1.22, label: 'B 走道' },
  heaven: { x: 21.3, y: BRIDGE_Y, z: 15.6, yaw: -Math.PI / 2, label: '天堂' },
  roof: { x: -10, y: MEZZ_Y, z: 29, yaw: 0, label: '屋顶' },
  silo: { x: SILO.x, y: SILO_TOP, z: SILO.z, yaw: Math.PI / 2, label: '筒仓' },
  vent: { x: 18.4, y: LOWER_H, z: 31.1, yaw: -Math.PI / 2, label: '通风' },
  ventTop: { x: 7.25 - WEST_SHIFT, y: FLOOR_Y, z: 31.1, yaw: Math.PI / 2, label: 'A 管道口' },
  doubleStairs: { x: 24.7, y: LOWER_H, z: EAST_OPENING[0] + 0.9, yaw: Math.PI, label: '双门楼梯' },
  double: { x: 31.25, y: B_Y, z: (north + south) / 2, yaw: -Math.PI / 2, label: '双门' },
  ventEast: { x: 24.7, y: LOWER_H, z: EAST_OPENING[0] + 0.9, yaw: -Math.PI / 2, pitch: 0.02, label: '双门楼梯' },
  crossHall: { x: 34, y: LOWER_H, z: (hallN + hallS) / 2, yaw: -Math.PI / 2, label: '横廊' },
  ventSouth: { x: 14.5, y: LOWER_H, z: hallN + 2.5, yaw: Math.PI, pitch: 0.04, label: '横廊' },
  single: { x: 3.6, y: B_Y, z: (hallN + hallS) / 2, yaw: 2.82, label: '单门' },
  b: { x: 13, y: B_Y, z: 19, yaw: Math.PI, label: 'B 包点' },
};

export const ZONES = [
  { name: '匪家', x0: -38, x1: -16, z0: 2, z1: 39.6, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: -38, x1: 26, z0: 40, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 20.6, x1: 32, z0: 30.6, z1: 44, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 38, x1: 50, z0: 44, z1: 66, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 44, x1: 50, z0: 2, z1: 12.5, y0: -0.5, y1: 1.6 },
  { name: '外场', x0: 48, x1: 50, z0: 12.5, z1: 44, y0: -0.5, y1: 1.6 },
  { name: '车库', x0: 26, x1: 35.6, z0: 44, z1: 55.2, y0: -0.5, y1: 1.6 },
  { name: '密道', x0: 28, x1: 38, z0: 56, z1: 65, y0: B_Y - 0.4, y1: 1.2 },
  { name: 'K1 回环', x0: 38.6, x1: 42.2, z0: hallN, z1: 64.8, y0: LOWER_H - 0.5, y1: LOWER_H + 1.1 },
  { name: '大厅', x0: -16, x1: -4, z0: 14, z1: 26.2, y0: -0.5, y1: 1.6 },
  { name: '匪厅', x0: -4, x1: A_WEST, z0: 14.6, z1: 26.2, y0: -0.5, y1: 3.9 },
  { name: '外场', x0: -16, x1: 9.2, z0: 32, z1: 40, y0: -0.5, y1: 1.6 },
  { name: '黄房', ...MARKS.hut, y0: 0, y1: 3.9 },
  { name: '吱吱', ...MARKS.squeaky, y0: -0.5, y1: 2.4 },
  { name: 'Mini', x0: 9.2, x1: 20.6, z0: 32, z1: 41.2, y0: -0.5, y1: 2.4 },
  { name: '售货机', x0: -10, x1: -3, z0: 6, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '奖杯房', x0: -3, x1: 6, z0: 8, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '奖杯房', x0: -3, x1: A_WEST, z0: 12, z1: 14, y0: -0.5, y1: 1.6 },
  { name: '铁板红廊', x0: -3, x1: 9.4, z0: 2, z1: 8, y0: -0.5, y1: 1.6 },
  { name: '铁板西门', x0: 9.4, x1: 15, z0: -12, z1: 8, y0: -1, y1: 1.6 },
  { name: '铁板大厅', x0: 10, x1: 27, z0: -16, z1: 8, y0: -0.5, y1: 4 },
  { name: '斜坡', x0: 14, x1: 19, z0: -12, z1: -2, y0: LOWER_H - 0.5, y1: 0.3 },
  { name: '铁板中层', x0: 10, x1: 22, z0: -2, z1: 2, y0: LOWER_H - 0.5, y1: LOWER_H + 2 },
  { name: 'B 斜坡', x0: 13, x1: 18, z0: 5, z1: 14, y0: B_Y - 0.4, y1: LOWER_H + 0.6 },
  { name: 'B 走道', x0: 8.6, x1: 22, z0: 2, z1: B_SOUTH, y0: LOWER_H - 0.5, y1: LOWER_H + 2 },
  { name: '行政', x0: 27, x1: 32, z0: 2, z1: 8, y0: -0.5, y1: 1.6 },
  { name: '行政', x0: 24, x1: 27.6, z0: 8, z1: 12, y0: -0.5, y1: 1.6 },
  { name: '更衣室', x0: 20, x1: 32, z0: 18.6, z1: 30, y0: -0.5, y1: 2.5 },
  { name: '三楼下', x0: 20, x1: 32.6, z0: 12, z1: 18.6, y0: -0.5, y1: 2.5 },
  { name: '三楼下', x0: 20, x1: 25, z0: 12.6, z1: 18.6, y0: 2.5, y1: BRIDGE_Y - SLAB },
  { name: '屋顶', x0: 25.6, x1: 32.6, z0: 12, z1: 18.6, y0: 4.1, y1: 6.4 },
  { name: '屋顶', x0: 20, x1: 32.6, z0: 18.6, z1: 30.6, y0: 4.1, y1: 7.8 },
  { name: '警家', x0: 32.6, x1: 48, z0: 12.5, z1: 32, y0: -0.5, y1: CT_Y + 1.6 },
  { name: '警家', x0: 40, x1: 46, z0: 32, z1: 43, y0: -0.5, y1: 1.6 },
  { name: 'A 包点', x0: 6.7 - WEST_SHIFT, x1: 19.3, z0: 12.7, z1: 31.9, y0: -0.5, y1: 8 },
  { name: 'B 包点', x0: 8.6, x1: 22, z0: 10, z1: B_SOUTH, y0: B_Y - 0.5, y1: B_Y + 1.6 },
  { name: '通风', x0: VENT_X0, x1: ductEnd, z0: 30.2, z1: 32, y0: LOWER_H - 0.5, y1: -0.5 },
  { name: '通风', x0: bendX, x1: DUCT_EAST, z0: 32, z1: EAST_OPENING[1], y0: LOWER_H - 0.5, y1: -0.5 },
  { name: '通风', ...SOUTH_DUCT, y0: LOWER_H - 0.5, y1: DUCT_TOP },
  { name: '横廊', x0: 13.5, x1: 38.6, z0: hallN, z1: hallS, y0: LOWER_H - 0.5, y1: LOWER_H + 2 },
  { name: '双门楼梯', ...DOUBLE_STAIR, z1: hallN, y0: B_Y - 0.5, y1: LOWER_H + 2 },
  { name: '双门', x0: 22, x1: DOUBLE_HALL_END, z0: north, z1: south, y0: B_Y - 0.5, y1: B_Y + 1.9 },
  { name: '单门楼梯', ...SINGLE_STAIR, y0: B_Y - 0.5, y1: LOWER_H + 2 },
  { name: '单门', x0: 2.6, x1: 7.5, z0: SINGLE_ROOM.z1, z1: hallS, y0: B_Y - 0.5, y1: B_Y + 1.9 },
  { name: '单门', x0: 7.5, x1: 8.6, z0: SINGLE_DOOR[0], z1: SINGLE_DOOR[1], y0: B_Y - 0.5, y1: B_Y + 1.9 },
  { name: '消毒', ...SINGLE_ROOM, y0: B_Y - 0.5, y1: B_Y + 1.9 },
  { name: '玻璃房楼梯', ...GLASS_STAIR, y0: B_Y - 0.5, y1: LOWER_H + 0.5 },
  { name: '玻璃房', x0: 22, x1: 30, z0: 8, z1: 14.6, y0: LOWER_H - 0.5, y1: LOWER_H + 1.6 },
  { name: '天堂', x0: 19.5, x1: 28, z0: 12.2, z1: 19.5, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.8 },
  { name: '天桥', x0: 6.6 - WEST_SHIFT, x1: 19.45, z0: 12.65, z1: 14.45, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.2 },
  { name: '天桥', x0: 6.6 - WEST_SHIFT, x1: 19.45, z0: 30.25, z1: 32.05, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.2 },
  { name: '天桥', x0: 6.65 - WEST_SHIFT, x1: 8.45 - WEST_SHIFT, z0: 14.45, z1: 30.25, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.2 },
  { name: '天桥', x0: 17.65, x1: 19.45, z0: 14.45, z1: 30.25, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.2 },
  { name: '椽架', x0: 4, x1: 44, z0: 8, z1: 14.5, y0: 4.1, y1: 6.4 },
  { name: '屋顶', x0: ANNEX.x0, x1: -8, z0: 14, z1: 26.5, y0: 4.1, y1: 6.4 },
  { name: '屋顶', x0: -16, x1: -4, z0: 26, z1: 32, y0: 4.1, y1: 6.4 },
  { name: '屋顶', x0: 9.2, x1: 20.6, z0: 32.6, z1: 41.2, y0: 4.1, y1: 6.4 },
  { name: '筒仓', x0: SILO.x - SILO.r, x1: SILO.x + SILO.r, z0: SILO.z - SILO.r, z1: SILO.z + SILO.r, y0: SILO_TOP - 0.5, y1: SILO_TOP + 1.8 },
  { name: '黄房屋顶', ...MARKS.hut, y0: 4.1, y1: 5.2 },
  { name: '屋顶', x0: -8, x1: 6, z0: 14, z1: 32, y0: 4.1, y1: 5.2 },
  { name: '吊车', x0: MARKS.crane.x0, x1: 17.7, z0: 26.95, z1: 28.05, y0: BRIDGE_Y - SLAB, y1: BRIDGE_Y + 2.2 },
];
