// 炙热沙城二（Dust2）· 按 CS2 官方雷达走位。X 东、Z 南、Y 上；雷达北=z 小。
// 雷达上的黑色区域是封闭楼体。三条主路：后花园→B2→B；暗道→中路→中门→沙地；A 门→A 大→A 包点。
// 匪家往西同高接 T 平台，平台北侧坡道下后花园；往东是缓下坡，坡顶西缘与暗道西界 x=-5 对齐，向东 20 m 降到空地（Outside Long）。
// 空地是枢纽广场（标高同 A 大 +0.8）：北沿 z=ADOOR_S_Z 就是 A 门楼南脸，西面铺面楼 + Top Mid 开口，
// 南面是匪家东斜坡落地，东墙贴 A 大/A 坑西沿。A 门是南北双门、中间通道的门楼：南门朝广场、
// 北门朝门厅小院（半开扇朝外），两门都半开；出北门后向东转入 A 大。
// 在旧南门 z=50 插入 NS_INSERT 米：通道加长、北侧小院加大，z≥50 的南半图整体南移。
// 暗道仍在匪家西/北：两栋楼夹缝 x[-5,0] 上中路，不挡在广场和中路之间。
// A 小只从中路经小道楼梯/Xbox 上猫道。猫道南延到 Top Mid 北沿，小道楼梯贴 Top Mid。
// 中路街宽 10 m（x[-5,5]）：西缘是 B1 洞口，东缘是架空猫道 x[5,14]（宽 9 m，东楼从原 x=22 西压 8 m）。
// 北端 z<33 仍留落地通 A 小楼梯；猫道底下填实到 -1.05。
// B1 洞口正对中门/Xbox；B 窗在 B 门北。
// A 侧分两层，向南看：西侧是 A 小楼梯连到 A 平台的悬空桥面(+5，x[21.9,26.5] z[16,24.2]，宽只比楼梯多一点)，
// 东侧（A 大方向）没有高地板，跳下去就是巷子。通道西侧是实楼，但底下打穿了 A 通道（z[19,24]，顶棚 4.4）。
// 第一层(-1.0)：警家东西封死，只从南口(x[12.2,14.6])落到 A 通道；通道西接沙地、东接楼前巷子（绿框那条 z[16,19] 不填），巷子东口 8 m 缓坡上 A 大。
// 第二层(+5.0)：西段台地 x[21,34] z[A_SITE_Z0, A_RAMP_Z0] 南墙落到巷子并接天桥；
// 东段包点 x[34,46] z[A_SITE_Z0, A_RAMP_TOP_Z]，南缘是斜坡顶端。
// A 斜坡在绿线以北：起点 A_RAMP_Z0（低端接 A 大），向北升到 A_RAMP_TOP_Z。宫殿贴北缘。
// A 包点与药房之间（x[26,34] z[26,35]）填了一栋 12 米高的楼。
// A 包点东段 / A 大 / A 坑相对原 x=42/54 缝西移 8 m（LONG_X0/X1）。
// A 小石板院东楼西压 8 m：走道 x[5,14]，东缘原 x=22 的楼体整体压过来；南脸收到 A 门南脸，把更南让给空地。
export const T_Y = 3.25;
export const GARDEN_Y = 0.0;
export const B2_Y = 1.6;
export const B1_Y = -1.6;
export const B2_CEIL_Y = B2_Y + 6.6;
export const B_Y = 2.0;
export const CT_Y = -1.0;
// 空地 / A 门 / A 大 / 中路南口 / 暗道统一标高：原来散落的沟和斜坡已拉平到这一层。
export const LONG_Y = 0.8;
export const MID_N_Y = -1.0;
export const MID_S_Y = LONG_Y;  // 中路南口与 Top Mid：原 +1.2，已与空地齐平
export const MID_Y = MID_N_Y;
export const A_SMALL_Y = 1.6;
export const A_PLAT_Y = 5.0;
export const A_RAMP_Z0 = 16;    // 斜坡起点（绿线）：低端，接 A 大
export const A_RAMP_TOP_Z = 0;  // 斜坡顶端：16 m 缓坡，向北升到东段包点南缘
export const A_SITE_Z0 = -4;    // A 包点北缘（相对原宫殿北 z=4 往北扩 8 m）
export const LONG_X0 = 34;      // A 大西墙（原 42，随包点/A 大/A 坑西移 8 m）
export const LONG_X1 = 46;      // A 大东墙（原 54）
export const SHORT_X0 = 5;      // 猫道西沿，贴中路东缘
export const SHORT_X1 = 14;     // 猫道东沿（原 22，东楼西压 8 m 后走道宽 9 m）
export const SHORT_EAST_Z0 = 33; // 东楼北脸：转角塔南脸已与拱廊齐平 z=27.8，楼梯南口 z=30.6 以南，北端落地通楼梯
export const PIT_EDGE = LONG_X1 - 3;
export const PIT_Y = -2.5;
export const ROAD_Y = LONG_Y;   // 暗道与斜坡北巷：原 0，已与空地齐平
export const WALL_H = 6;
export const VOID_Y = -5.6;
export const SLAB = 0.8;

// 在旧 A 门南脸 z=50 插入 NS_INSERT 米：门楼通道加长、北侧小院加大，
// z≥50 的南半图（空地 / 中路南口 / 暗道 / 匪家 / A 坑）整体南移。
export const NS_INSERT = 10;
export const ADOOR_YARD_Z0 = 42;             // 药房南脸 = 北侧空地北沿
export const ADOOR_N_Z = 50;                 // 北门（原 45.8），小院南北 8 m
export const ADOOR_S_Z = 50 + NS_INSERT;     // 南门（原 50），通道 10 m
const SZ = (z) => z + NS_INSERT;

export const FLOORS = [
  // 匪家平台收窄到 x[-10,-5]：东缘与暗道西侧楼东脸、东斜坡坡顶西缘齐平 x=-5。
  // 南侧 x>15 或坡端以外再接 ROAD_Y；x∈[-5,15]、z∈[SZ(68),SZ(84)] 由东斜坡独占，不铺平楼板
  { x0: -10, x1: -5, z0: SZ(68), z1: SZ(84), top: T_Y, kind: 'road', deep: true },
  // T 平台与匪家同高；北侧留出向后花园下降的坡道。
  { x0: -18, x1: -10, z0: SZ(68), z1: SZ(84), top: T_Y, kind: 'road', deep: true },
  { x0: -42, x1: -18, z0: SZ(74), z1: SZ(80), top: T_Y, kind: 'road', deep: true },
  { x0: -42, x1: -18, z0: SZ(50), z1: SZ(60), top: GARDEN_Y, kind: 'sand', deep: true },
  // 坡道东侧的平台一直延伸到建筑西墙，与 T 平台等高。
  { x0: -31, x1: -18, z0: SZ(60), z1: SZ(74), top: T_Y, kind: 'road', deep: true },
  { x0: -18, x1: -16, z0: SZ(54), z1: SZ(60), top: GARDEN_Y, kind: 'sand', deep: true },
  // 暗道：西侧楼东脸 x=-5 与铺面楼西脸 x=0 之间的小道，整条拉平到 +0.8。
  // 原来 z[SZ(64),SZ(68)] 是 0 的平段、z[SZ(56),SZ(64)] 是 0→+1.2 的缓坡，
  // 现在合成一块楼板，不再有落差和斜坡。
  { x0: -5, x1: 0, z0: SZ(56), z1: SZ(68), top: ROAD_Y, kind: 'cave', deep: true },
  // Top Mid：南北砍半（3 m），与空地同高 +0.8
  { x0: 0, x1: 8, z0: SZ(56), z1: SZ(59), top: MID_S_Y, kind: 'road', deep: true },
  // 斜坡北巷：铺面楼南脸 SZ(65) 与匪家东斜坡北缘 SZ(68) 之间的 3 m 小路，抬到 +0.8；
  // z 再往南 2 m 盖住坡北接缝，避免坠坑。西口接暗道，东口接空地。
  // x[15,22] 的 z[SZ(68),SZ(70)] 让给下面的空地楼板，避免两块 +0.8 平面共面重叠。
  { x0: 0, x1: 15, z0: SZ(65), z1: SZ(70), top: ROAD_Y, kind: 'road', deep: true },
  { x0: 15, x1: 22, z0: SZ(65), z1: SZ(68), top: ROAD_Y, kind: 'road', deep: true },
  // 空地（Outside Long）：标高同 A 大。北沿贴 A 门楼南脸，西缘 x=14 贴铺面楼/猫道东沿，
  // 南缘接东斜坡落地，东墙贴 A 大西沿。Top Mid 东口缓坡覆盖对应条带，其余铺楼板。
  { x0: 22, x1: LONG_X0, z0: ADOOR_S_Z, z1: SZ(68), top: LONG_Y, kind: 'court', deep: true },
  { x0: 14, x1: 22, z0: ADOOR_S_Z, z1: SZ(56), top: LONG_Y, kind: 'court', deep: true },
  // Top Mid → 空地原来的 1.2→0.8 缓坡已拆，整块接到空地同高
  { x0: 14, x1: 22, z0: SZ(56), z1: SZ(59), top: LONG_Y, kind: 'court', deep: true },
  { x0: 14, x1: 22, z0: SZ(59), z1: SZ(65), top: LONG_Y, kind: 'court', deep: true },
  { x0: 15, x1: LONG_X0, z0: SZ(68), z1: SZ(84), top: LONG_Y, kind: 'court', deep: true },
  { x0: -5, x1: 5, z0: SZ(50), z1: SZ(53), top: MID_S_Y, kind: 'road', deep: true },
  { x0: -5, x1: 0, z0: SZ(53), z1: SZ(56), top: MID_S_Y, kind: 'road', deep: true },
  { x0: 0, x1: 5, z0: SZ(53), z1: SZ(56), top: MID_S_Y, kind: 'road', deep: true },
  { x0: 5, x1: 8, z0: SZ(50), z1: SZ(56), top: MID_S_Y, kind: 'road', deep: true },
  { x0: 8, x1: 10, z0: SZ(53), z1: SZ(56), top: MID_S_Y, kind: 'road', deep: true },
  // A 门北侧空地 + 门楼通道（出北门向东转入 A 大）
  { x0: 26, x1: LONG_X0, z0: ADOOR_YARD_Z0, z1: ADOOR_S_Z, top: LONG_Y, kind: 'cobble', deep: true },
  // 上层隧道东接楼梯，西侧向北转入 B 洞；南口与其成 T 字。
  { x0: -39, x1: -27, z0: 36, z1: 48, top: B2_Y, kind: 'cave', deep: true },
  { x0: -33, x1: -27, z0: 48, z1: SZ(46), top: B2_Y, kind: 'cave', deep: true },
  { x0: -37, x1: -33, z0: 24, z1: 36, top: B2_Y, kind: 'cave', deep: true },
  { x0: -23, x1: -11, z0: 28, z1: 36, top: B1_Y, kind: 'cobble', deep: true },
  { x0: -19, x1: -11, z0: 36, z1: 40, top: B1_Y, kind: 'cobble', deep: true },
  // B1 西端落地，走到尽头后向南进入扇形楼梯。
  { x0: -27, x1: -23, z0: 31, z1: 36, top: B1_Y, kind: 'cobble', deep: true },
  { x0: -31, x1: -9, z0: 4, z1: 22, top: B_Y, kind: 'cobble', deep: false, bottom: -1.0 },
  { x0: -37, x1: -31, z0: 4, z1: 20, top: B_Y, kind: 'cobble', deep: true },
  { x0: -37, x1: -33, z0: 20, z1: 22, top: B_Y, kind: 'cobble', deep: true },
  { x0: -9, x1: 10, z0: 4, z1: 26, top: CT_Y, kind: 'sand', deep: true },
  { x0: 10, x1: 21, z0: 4, z1: 16, top: CT_Y, kind: 'sand', deep: true },
  { x0: 10, x1: 15, z0: 16, z1: 24, top: CT_Y, kind: 'cobble', deep: true },
  // 通道口北侧墙垛拆除后露出的地面，接到警家广场条，别留坠坑
  { x0: 15, x1: 21.85, z0: 16, z1: 19, top: CT_Y, kind: 'cobble', deep: true },
  // 打穿实楼底的东西通道地面（x 正好接上广场条与后巷条，不留共面重叠）
  { x0: 15, x1: 22, z0: 19, z1: 24, top: CT_Y, kind: 'cobble', deep: true },
  // 后巷西段：斜坡以西仍是平地。x 从 22 起补平楼梯东沿，桥下能走到楼北脸。
  { x0: 22, x1: 26, z0: A_RAMP_Z0, z1: 35, top: CT_Y, kind: 'cobble', deep: true },
  // 斜坡南侧（backBlock 占地）仍铺平，避免楼底下留坠洞。
  { x0: 26, x1: LONG_X0, z0: 26, z1: 35, top: CT_Y, kind: 'cobble', deep: true },
  { x0: -5, x1: 5, z0: 26, z1: 30, top: MID_N_Y, kind: 'road', deep: true },
  // 猫道走道：东楼西压后宽 9 m
  { x0: SHORT_X0, x1: SHORT_X1, z0: 26, z1: SZ(56), top: A_SMALL_Y, kind: 'cobble', deep: false, bottom: CT_Y },
  // 北端落地：东楼北脸以北仍通到 A 小楼梯
  { x0: SHORT_X1, x1: 22, z0: 26, z1: SHORT_EAST_Z0, top: A_SMALL_Y, kind: 'cobble', deep: false, bottom: CT_Y },
  { x0: 22, x1: 26, z0: 30.5, z1: SHORT_EAST_Z0, top: A_SMALL_Y, kind: 'cobble', deep: false, bottom: -0.2 },
  { x0: SHORT_X0, x1: 22.2, z0: 24.2, z1: 26, top: A_SMALL_Y, kind: 'cobble', deep: false, bottom: CT_Y },
  // 猫道底下的填实：顶面比警家地面低 5 cm（防共面），深填所以不挡猫道上的走位
  { x0: SHORT_X0, x1: 22.2, z0: 24.2, z1: SHORT_EAST_Z0, top: CT_Y - 0.05, kind: 'cave', deep: true },
  { x0: SHORT_X0, x1: SHORT_X1, z0: SHORT_EAST_Z0, z1: SZ(56), top: CT_Y - 0.05, kind: 'cave', deep: true },
  // 西段 +5 台地：南墙到绿线，接天桥；东脸贴着斜坡。
  { x0: 21, x1: LONG_X0, z0: A_SITE_Z0, z1: A_RAMP_Z0, top: A_PLAT_Y, kind: 'court', deep: true },
  // 东段包点：南缘是斜坡顶端（向北升高后的高点）。
  { x0: LONG_X0, x1: LONG_X1, z0: A_SITE_Z0, z1: A_RAMP_TOP_Z, top: A_PLAT_Y, kind: 'court', deep: true },
  // 小楼梯 ↔ A 平台。悬空高架：桥面 1 m 厚（4.0→5.0），宽度只比楼梯（x[22.2,26]）多出一点，
  // 东缘收在 x=26.5，往东跳出桥沿就是 A 后巷。
  { x0: 21.9, x1: 26.5, z0: A_RAMP_Z0, z1: 24.2, top: A_PLAT_Y, kind: 'cobble', deep: false, bottom: A_PLAT_Y - 1.0 },
  { x0: LONG_X0, x1: LONG_X1, z0: A_RAMP_Z0, z1: ADOOR_S_Z, top: LONG_Y, kind: 'asphalt', deep: true },
  { x0: PIT_EDGE, x1: LONG_X1, z0: ADOOR_S_Z + 2, z1: SZ(58), top: LONG_Y + 0.9, kind: 'court', deep: true },
  { x0: PIT_EDGE, x1: LONG_X1, z0: SZ(67), z1: SZ(70), top: PIT_Y, kind: 'paving', deep: true },
  { x0: LONG_X0, x1: PIT_EDGE, z0: SZ(58), z1: SZ(70), top: PIT_Y, kind: 'paving', deep: true },
];

export const STAIRS = [
  // 东侧短阶上看台，再沿南侧长阶下坑。
  { x0: PIT_EDGE, x1: LONG_X1, z0: ADOOR_S_Z, z1: ADOOR_S_Z + 2, from: LONG_Y, to: LONG_Y + 0.9, dir: 'z', stepH: 0.16, kind: 'stone' },
  { x0: PIT_EDGE, x1: LONG_X1, z0: SZ(58), z1: SZ(67), from: LONG_Y + 0.9, to: PIT_Y, dir: 'z', stepH: 0.17, kind: 'stone' },
  // B1↔B2 的扇形转弯踏步由 world/floors.js 生成。
  { x0: 22.2, x1: 26.0, z0: 24.2, z1: 30.6, from: A_SMALL_Y, to: A_PLAT_Y, dir: '-z', stepH: 0.14, kind: 'stone' },
];

export const RAMPS = [
  // T 平台向北下降到 B2 洞口前的后花园。
  { x0: -42, x1: -31, z0: SZ(60), z1: SZ(74), from: T_Y, to: GARDEN_Y, dir: '-z' },
  // 东斜坡：自暗道西侧楼东脸 x=-5 起向东 20 m 降到空地（同 A 大标高），南北铺满匪家平台东缘
  { x0: -5, x1: 15, z0: SZ(68), z1: SZ(84), from: T_Y, to: LONG_Y, dir: 'x' },
  { x0: -33, x1: -27, z0: SZ(46), z1: SZ(50), from: B2_Y, to: GARDEN_Y, dir: 'z' },
  { x0: -37, x1: -33, z0: 20, z1: 24, from: B2_Y, to: B_Y, dir: '-z' },
  { x0: -9, x1: -1, z0: 12, z1: 20, from: B_Y, to: CT_Y, dir: 'x' },
  { x0: 8, x1: SHORT_X1, z0: SZ(56), z1: SZ(59), from: MID_S_Y, to: A_SMALL_Y, dir: '-z' },
  { x0: -13, x1: -5, z0: 28, z1: 36, from: MID_N_Y, to: B1_Y, dir: '-x' },
  { x0: -5, x1: 5, z0: 30, z1: SZ(52), from: MID_N_Y, to: MID_S_Y, dir: 'z' },
  // 暗道上中路与 Top Mid 东口原来是 0→+1.2、+1.2→+0.8 的缓坡，
  // 现在暗道/Top Mid/空地都是 +0.8，两条坡已删，改由上面的平楼板接通。
  { x0: LONG_X0, x1: LONG_X1, z0: A_RAMP_TOP_Z, z1: A_RAMP_Z0, from: A_PLAT_Y, to: LONG_Y, dir: 'z', kind: 'asphalt' },
  // A 通道东口缓坡上 A 大：巷子 z[16,26] 从 -1.0 升到 +0.8，坡长 8 m，不用跳
  { x0: 26, x1: LONG_X0, z0: A_RAMP_Z0, z1: 26, from: CT_Y, to: LONG_Y, dir: 'x' },
  { x0: LONG_X0, x1: PIT_EDGE, z0: ADOOR_S_Z, z1: SZ(58), from: LONG_Y, to: PIT_Y, dir: 'z', kind: 'paving' },
];

export const WALLS = [
  { x0: -44.6, x1: -44, z0: 0, z1: SZ(88) },
  { x0: 60, x1: 60.6, z0: 0, z1: SZ(88) },
  { x0: -44, x1: 21, z0: -0.6, z1: 0 },
  { x0: 21, x1: LONG_X1 + 0.6, z0: A_SITE_Z0 - 0.6, z1: A_SITE_Z0 },
  { x0: 20.4, x1: 21, z0: A_SITE_Z0, z1: 0 },
  { x0: -44, x1: 60, z0: SZ(88), z1: SZ(88) + 0.6 },
  { x0: -42.6, x1: -42, z0: 4, z1: SZ(80) },
  { x0: -9.6, x1: -9.02, z0: 4, z1: 6 },
  { x0: -9.6, x1: -9.02, z0: 11, z1: 12 },
  { x0: -9.6, x1: -9.02, z0: 20, z1: 22 },
  { x0: -5, x1: -4, z0: 25.4, z1: 26.2 },
  { x0: 4, x1: 5, z0: 25.4, z1: 26.2 },
  { x0: 58, x1: 58.6, z0: 20, z1: ADOOR_S_Z },
  // 空地东墙：贴 A 大/A 坑西沿，广场不直接掉进 A 坑；进 A 大走北沿 A 门。
  { x0: LONG_X0 - 0.7, x1: LONG_X0 + 0.1, z0: ADOOR_S_Z + 0.5, z1: SZ(74) },
];

export const MASS = [
  // 上层隧道与 B 洞入口之间的墙体，北向通道留在 x[-37,-33]。
  { x0: -42, x1: -37, z0: 22, z1: 36, top: B2_CEIL_Y + 0.6 },
  { x0: -33, x1: -27, z0: 22, z1: 36, top: B2_CEIL_Y + 0.6 },
  { x0: -42, x1: -39, z0: 36, z1: 48, top: B2_CEIL_Y + 0.6 },
  { x0: -42, x1: -33, z0: 48, z1: SZ(50), top: B2_CEIL_Y + 0.6 },
  { x0: -27, x1: -23, z0: 24, z1: 31, top: B2_CEIL_Y + 0.6 },
  { x0: -27, x1: -11, z0: 40, z1: SZ(50), top: B2_CEIL_Y + 0.6 },
  { x0: -11, x1: -5, z0: 36, z1: SZ(56) },
  { x0: -11, x1: -5, z0: 22, z1: 28 },
  // 暗道西侧楼：原来 x[-18,0] z[60,68] 与北侧 x[-11,-5] z[56,66] 两栋合并成一栋，
  // 东脸统一退到 x=-5（与北侧楼齐平），高度统一由 maxTopNear 算（贴匪家平台 = 3.25+6）
  { x0: -18, x1: -5, z0: SZ(56), z1: SZ(68) },
  // 铺面楼（空地西立面）：南脸收到 SZ(65)，与匪家东斜坡北缘 SZ(68) 之间留 3 m 斜坡北巷；
  // 北脸把砍半后的 Top Mid 让出来，东脸 x=14 朝广场。
  { x0: 0, x1: 14, z0: SZ(59), z1: SZ(65), top: 9.25 },
  // 暗道缓坡东沿的挡墙已删：暗道与 Top Mid 现在同为 +0.8，可以直接走过去。
  { x0: 26, x1: LONG_X0 - 0.4, z0: 35, z1: ADOOR_YARD_Z0 },
  // 猫道东侧原 MASS 改由 world/short.js shortEastBlock 按可见高度登记（赭黄楼，西脸 SHORT_X1）
  // 转角塔 / 拱廊的地下部分并进了上面那条猫道填实，
  // 楼体本身的挡人改由 world/short.js 按可见高度登记。
  { x0: -44, x1: 21, z0: 0, z1: 4 },
  { x0: 16, x1: 21, z0: A_SITE_Z0, z1: 0 },
  { x0: -44, x1: 60, z0: SZ(84), z1: SZ(88) },
  { x0: -44, x1: -18, z0: SZ(80), z1: SZ(84) },
  { x0: -18, x1: -10, z0: SZ(80), z1: SZ(84) },
  { x0: 13, x1: 60, z0: SZ(78), z1: SZ(84) },
  { x0: LONG_X0, x1: LONG_X1 + 2, z0: SZ(70), z1: SZ(78) },
  { x0: -27, x1: -11, z0: 22, z1: 24 },
  { x0: -23, x1: -11, z0: 24, z1: 28 },
  { x0: LONG_X1, x1: 60, z0: A_SITE_Z0, z1: SZ(78) },
];

// 暗道两侧楼（西楼东脸 x=-5、铺面楼西脸 x=0）之间的天桥：
// 5 m 跨、4 m 宽，桥面 +7.6。压在铺面楼南段与西楼仍共有的侧墙上。
export const T_BRIDGE = { x0: -5, x1: 0, z0: SZ(61), z1: SZ(65), top: 7.6, thick: 0.55 };

export const CEILS = [
  { x0: -39, x1: -27, z0: 36, z1: 48, bottom: B2_CEIL_Y, kind: 'cave', room: true },
  { x0: -33, x1: -27, z0: 48, z1: SZ(46), bottom: B2_CEIL_Y, kind: 'cave', room: true },
  { x0: -37, x1: -33, z0: 24, z1: 36, bottom: B2_CEIL_Y, kind: 'cave', room: true },
  { x0: -27, x1: -19, z0: 36, z1: 40, bottom: B2_CEIL_Y, kind: 'cave', room: true },
  { x0: -27, x1: -23, z0: 31, z1: 36, bottom: B2_CEIL_Y, kind: 'cave', room: true },
  // 暗道北巷顶棚已按要求拆除，暗道改为露天
  // B1 入口通道顶与 B1 顶板：把中门到 B1 的下行段封成室内，视线和灯一路照进底层
  { x0: -11.1, x1: -4.66, z0: 27.98, z1: 36.02, bottom: MID_N_Y + 3.8, kind: 'cave', room: true },
  { x0: -23, x1: -11.0, z0: 27.9, z1: 36, bottom: MID_N_Y + 3.8, kind: 'cave', room: true },
  { x0: -19, x1: -11.0, z0: 36, z1: 40.1, bottom: MID_N_Y + 3.8, kind: 'cave', room: true },
  // A 门楼通道顶棚
  { x0: 26.1, x1: 33.9, z0: ADOOR_N_Z + 0.1, z1: ADOOR_S_Z + 0.3, bottom: LONG_Y + 5.15, kind: 'cobble', room: true },
];

export const ROOMS = [
  { x0: -39, x1: -27, z0: 36, z1: 48, y0: GARDEN_Y, y1: B2_CEIL_Y },
  { x0: -33, x1: -27, z0: 48, z1: SZ(46), y0: GARDEN_Y, y1: B2_CEIL_Y },
  { x0: -37, x1: -33, z0: 24, z1: 36, y0: GARDEN_Y, y1: B2_CEIL_Y },
  { x0: -27, x1: -23, z0: 31, z1: 36, y0: B1_Y, y1: B2_CEIL_Y },
  { x0: -27, x1: -19, z0: 36, z1: 40, y0: B1_Y, y1: B2_CEIL_Y },
  { x0: 10, x1: 21.4, z0: 4, z1: 16.4, y0: CT_Y, y1: CT_Y + 4.05 },
  { x0: -11.1, x1: -4.6, z0: 27.9, z1: 36.1, y0: B1_Y, y1: MID_N_Y + 3.8 },   // B1 入口通道
  { x0: -23, x1: -11, z0: 28, z1: 36, y0: B1_Y, y1: MID_N_Y + 3.8 },
  { x0: -19, x1: -11, z0: 36, z1: 40, y0: B1_Y, y1: MID_N_Y + 3.8 },          // B1
  { x0: 26.1, x1: 33.9, z0: ADOOR_N_Z + 0.1, z1: ADOOR_S_Z + 0.3, y0: LONG_Y, y1: LONG_Y + 5.15 }, // A 门楼
];

export const SPAWNS = {
  t: { x: -4, y: T_Y, z: SZ(76), yaw: Math.PI, label: '匪家' },
  garden: { x: -28, y: GARDEN_Y, z: SZ(58), yaw: Math.PI, label: '后花园' },
  b2: { x: -30, y: B2_Y, z: 38, yaw: Math.PI, label: 'B2' },
  b: { x: -19, y: B_Y, z: 14, yaw: 0, label: 'B 包点' },
  b1: { x: -17, y: B1_Y, z: 34, yaw: 0, label: 'B1' },
  mid: { x: 0, y: MID_N_Y, z: 28, yaw: Math.PI, label: '中路' },
  midfar: { x: -2.5, y: ROAD_Y, z: SZ(66), yaw: Math.PI, label: '暗道' },
  ct: { x: 16, y: CT_Y, z: 12, yaw: 0, label: '警家' },
  a: { x: 25, y: A_PLAT_Y, z: 20, yaw: 0, label: 'A 平台' },
  asmall: { x: 9.5, y: A_SMALL_Y, z: 43, yaw: Math.PI, label: 'A 小' },
  long: { x: 40, y: LONG_Y, z: 40, yaw: Math.PI, label: 'A 大' },
  yard: { x: 24, y: LONG_Y, z: SZ(64), yaw: -Math.PI / 2, label: '空地' },
  adoor: { x: 29.7, y: LONG_Y, z: ADOOR_S_Z + 4.2, yaw: Math.PI, label: 'A 门' },
  lane: { x: 24.0, y: CT_Y, z: 21.5, yaw: -Math.PI / 2, label: 'A 通道' },
  pit: { x: 40, y: PIT_Y, z: SZ(64), yaw: Math.PI, label: 'A 坑' },
};

export const ZONES = [
  { name: '匪家', x0: -10, x1: -5, z0: SZ(68), z1: SZ(84), y0: 2.4, y1: 4.4 },
  { name: 'T 平台', x0: -42, x1: -10, z0: SZ(74), z1: SZ(80), y0: 2.4, y1: 4.4 },
  { name: 'T 平台', x0: -31, x1: -18, z0: SZ(60), z1: SZ(74), y0: 2.4, y1: 4.4 },
  { name: 'T 平台', x0: -18, x1: -10, z0: SZ(68), z1: SZ(84), y0: 2.4, y1: 4.4 },
  { name: 'T 坡道', x0: -42, x1: -31, z0: SZ(60), z1: SZ(74), y0: -0.8, y1: 4.4 },
  { name: '东斜坡', x0: -5, x1: 15, z0: SZ(68), z1: SZ(84), y0: 0.2, y1: 4.2 },
  { name: '后花园', x0: -42, x1: -16, z0: SZ(50), z1: SZ(80), y0: -0.8, y1: 1.2 },
  { name: 'B2/B 通', x0: -39, x1: -27, z0: 36, z1: 48, y0: 0, y1: 2.4 },
  { name: 'B2/B 通', x0: -33, x1: -27, z0: 48, z1: SZ(50), y0: 0, y1: 2.4 },
  { name: 'B 洞通道', x0: -37, x1: -33, z0: 24, z1: 36, y0: 0, y1: 2.4 },
  { name: '旋转楼梯', x0: -27, x1: -19, z0: 36, z1: 40, y0: -2.4, y1: 2.4 },
  { name: 'B1', x0: -23, x1: -11, z0: 28, z1: 40, y0: -2.4, y1: -0.4 },
  { name: 'B1 入口', x0: -13, x1: -5, z0: 28, z1: 36, y0: -2.4, y1: 1.2 },
  { name: 'B 洞', x0: -37, x1: -33, z0: 20, z1: 24, y0: 0.8, y1: 3.4 },
  { name: 'B 包点', x0: -31, x1: -9, z0: 4, z1: 22, y0: 1.2, y1: 3.4 },
  { name: 'B 门', x0: -11, x1: -5, z0: 12, z1: 20, y0: -1.4, y1: 3.4 },
  { name: 'B 窗', x0: -11, x1: -5, z0: 6, z1: 11, y0: -1.4, y1: 4.4 },
  { name: '沙地', x0: -9, x1: 10, z0: 4, z1: 26, y0: -1.8, y1: 0.4 },
  { name: '警家', x0: 10, x1: 21.2, z0: 4, z1: 16, y0: -1.8, y1: 2.4 },
  // 与警家同一层、露天相接的楼北巷。新楼（asite.backBlock）压掉 z>26 那一片后只剩北侧一条。
  { name: 'A 后巷', x0: 18, x1: LONG_X0, z0: 23.6, z1: 26, y0: -1.8, y1: 2.6 },
  { name: 'A 通道', x0: 10, x1: LONG_X0, z0: 18.5, z1: 23.6, y0: -1.8, y1: 2.6 },
  { name: 'A 小楼梯', x0: 22, x1: 26, z0: 22, z1: 31, y0: 1.0, y1: 5.2 },
  { name: 'A 小道', x0: SHORT_X0, x1: 22, z0: 26, z1: SZ(56), y0: 0.8, y1: 2.2 },
  { name: '小道楼梯', x0: 8, x1: SHORT_X1, z0: SZ(56), z1: SZ(59), y0: 0.4, y1: 2.2 },
  { name: '中门', x0: -4, x1: 4, z0: 24, z1: 30, y0: -1.4, y1: 1.2 },
  { name: '中路', x0: -5, x1: 5, z0: 26, z1: SZ(56), y0: -1.4, y1: 1.8 },
  { name: '中路南口', x0: 0, x1: 8, z0: SZ(56), z1: SZ(59), y0: 0.4, y1: 2.0 },
  // 暗道：两栋楼中间那条小道（西楼东脸 x=-5 ↔ 铺面楼西脸 x=0）
  { name: '暗道', x0: -5, x1: 0, z0: SZ(56), z1: SZ(68), y0: -0.8, y1: 1.4 },
  { name: '斜坡北巷', x0: 0, x1: 22, z0: SZ(65), z1: SZ(68), y0: -0.8, y1: 1.2 },
  { name: '空地', x0: 14, x1: LONG_X0, z0: ADOOR_S_Z, z1: SZ(78), y0: 0.0, y1: 1.6 },
  { name: 'A 平台', x0: 22, x1: LONG_X1, z0: A_SITE_Z0, z1: 24.2, y0: 4.2, y1: 7.2 },
  { name: 'A 斜坡', x0: LONG_X0, x1: LONG_X1, z0: A_RAMP_TOP_Z, z1: A_RAMP_Z0, y0: 0.4, y1: 6.2 },
  { name: 'A 门', x0: 26, x1: LONG_X0, z0: ADOOR_YARD_Z0, z1: ADOOR_S_Z + 2, y0: 0.1, y1: 1.8 },
  { name: 'A 大', x0: LONG_X0, x1: LONG_X1, z0: A_RAMP_Z0, z1: ADOOR_S_Z, y0: 0.0, y1: 1.6 },
  { name: 'A 坑', x0: LONG_X0, x1: LONG_X1, z0: ADOOR_S_Z, z1: SZ(70), y0: -3.3, y1: 2.6 },
];
