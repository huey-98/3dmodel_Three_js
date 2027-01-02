import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorldHelpers } from '../src/scenes/nuke/world/helpers.js';
import { buildFloors } from '../src/scenes/nuke/world/floors.js';
import { buildLadders } from '../src/scenes/nuke/world/ladders.js';
import { buildWalls } from '../src/scenes/nuke/world/walls.js';
import { buildBSite } from '../src/scenes/nuke/world/bsite.js';
import { buildCtYard } from '../src/scenes/nuke/world/ctYard.js';
import { buildEastWing } from '../src/scenes/nuke/world/eastWing.js';
import { SPAWNS, B_Y, LOWER_H, MEZZ_Y, VENT_LADDER, B_SOUTH, CROSS_HALL, SINGLE_DOOR, DOUBLE_DOOR, FIRST_RAMP, SECOND_RAMP } from '../src/scenes/nuke/layout.js';
import { blockedAt, groundAt, indexWorld, ladderAt, stairAt, walkGround, zoneAt } from '../src/scenes/nuke/physics.js';
import { PERSON_R, RUN_SPEED } from '../src/scenes/nuke/constants.js';

const mat = new THREE.MeshBasicMaterial();
const kit = new Proxy({}, { get: () => mat });
const ctx = { kit, group: new THREE.Group(), solids: [], platforms: [], ladders: [], geoCache: new Map() };
Object.assign(ctx, createWorldHelpers(ctx));
buildFloors(ctx);
buildWalls(ctx);
buildLadders(ctx);
buildBSite(ctx);
buildCtYard(ctx);
buildEastWing(ctx);
const world = { solids: ctx.solids, platforms: ctx.platforms, ladders: ctx.ladders };
indexWorld(world);

function walk(points) {
  let [x, z, y] = points[0];
  for (const [tx, tz] of points.slice(1)) {
    const ox = x, oz = z, steps = Math.ceil(Math.hypot(tx - x, tz - z) / 0.08);
    for (let i = 1; i <= steps; i++) {
      const nx = ox + (tx - ox) * i / steps, nz = oz + (tz - oz) * i / steps;
      assert.equal(blockedAt(world, nx, nz, 0.34, y), false, `受阻于 ${nx.toFixed(2)}, ${nz.toFixed(2)}, ${y.toFixed(2)}`);
      const next = groundAt(world, nx, nz, 0.34, y);
      assert.ok(Number.isFinite(next) && y - next <= 1.5, `缺少落脚面于 ${nx.toFixed(2)}, ${nz.toFixed(2)}`);
      x = nx; z = nz; y = next;
    }
  }
  return y;
}

test('匪厅经售货机房、奖杯房和红廊双向走通铁板西门', () => {
  const path = [[-6.8, 18], [-6.8, 11], [-0.2, 11], [-0.2, 5], [12, 5], [12, 2.8]];
  assert.deepEqual(path.map(([x, z]) => zoneAt(x, z, 0)),
    ['大厅', '售货机', '奖杯房', '铁板红廊', '铁板西门', '铁板西门']);
  for (const route of [path, [...path].reverse()]) {
    assert.equal(walk(route.map(([x, z]) => [x, z, 0])), 0);
  }
  // 售货机房入口再东移一个门宽，旧门洞封闭；房间北墙南移、西墙东移收窄。
  assert.ok(blockedAt(world, -10.4, 14.3, 0.34, 0), '旧门洞已封');
  assert.ok(blockedAt(world, -6, 6.3, 0.34, 0), '售货机北墙');
  assert.ok(blockedAt(world, -9.7, 10, 0.34, 0), '售货机西墙');
  assert.ok(blockedAt(world, 7, 8.3, 0.34, 0), '原控制室凹室已用实墙填封');
  const { x, y, z } = SPAWNS.rampWest;
  assert.equal(walk([[12, 5, 0], [x, z]]), y);
  assert.equal(walk([[x, z, y], [12, 5]]), 0);
  assert.equal(y, 0, 'rampWest 出生点与西门齐平');
});

test('大厅南墙北移到 z=31.4，原墙外的檐下空间向院子敞开', () => {
  // 新南墙接在吱吱南墙上，从匪家东墙 (x=-16) 连到 x=6.6。
  for (const x of [-15.2, -12, -8, -4.5]) {
    assert.ok(blockedAt(world, x, 31.7, 0.34, 0), `新南墙 ${x}`);
  }
  // 原 z=39.15 南墙拆除，从外场可直接走到檐下。
  for (const x of [-14, -10, -6, 0, 4, 8]) {
    assert.equal(blockedAt(world, x, 39.3, 0.34, 0), false, `原南墙位置 ${x}`);
  }
  for (const [x, z] of [[-12, 36], [0, 36], [6, 38]]) {
    assert.equal(blockedAt(world, x, z, 0.34, 0), false, `檐下 ${x}, ${z}`);
    assert.equal(groundAt(world, x, z, 0.34, 0), 0, `地面 ${x}, ${z}`);
    assert.equal(zoneAt(x, z, 0), '外场');
  }
  // 吱吱与大厅西墙之间的凹室已填成实心墙，大厅南界收到 z=26.2。
  for (const [x, z] of [[-15, 27], [-12, 29], [-9, 31], [-7.3, 30]]) {
    assert.ok(blockedAt(world, x, z, 0.34, 0), `凹室已填实 (${x}, ${z})`);
  }
  assert.equal(zoneAt(-12, 25, 0), '大厅');
  assert.ok(!blockedAt(world, -12, 25, 0.34, 0), '大厅西侧仍可通行');
  assert.equal(walk([[-12, 45, 0], [-12, 34]]), 0);
  assert.equal(walk([[-8, 45, 0], [-8, 34]]), 0);
  // 檐下西墙和屋顶也已拆除：匪家可直接走到院子，檐下露天且大厅屋顶只到 z=32。
  for (const z of [32.5, 36, 40.5]) {
    assert.equal(blockedAt(world, -16, z, 0.34, 0), false, `原西墙 ${z}`);
  }
  assert.equal(walk([[-24, 36, 0], [-8, 36]]), 0);
  assert.equal(groundAt(world, -10, 36, 0.34, MEZZ_Y), 0, '檐下露天');
  assert.equal(groundAt(world, -10, 29, 0.34, MEZZ_Y), MEZZ_Y, '大厅屋顶保留');
});

test('铁板红廊必须经转角通行，旧直线和绕过西门的路径已封闭', () => {
  for (const [x, z] of [[-2.7, 5], [3, 8.3], [6.3, 11], [9.7, 7.3], [12, 8.3]]) {
    assert.ok(blockedAt(world, x, z, 0.34, 0), `墙体缺失 (${x}, ${z})`);
  }
  assert.equal(blockedAt(world, 14.6, 2.3, 0.34, 0), false, '铁板大厅南侧通行政');
});

test('铁板大厅东墙通行政的门洞已填实，行政仍从南侧开口进出', () => {
  assert.ok(blockedAt(world, 27, 5, 0.34, 0), '原东墙门洞已封');
  assert.equal(blockedAt(world, 25.8, 8, 0.34, 0), false, '南侧行政开口保留');
  assert.equal(zoneAt(25.8, 10, 0), '行政');
});

test('铁板第一坡、休息厅和 B 第二坡双向连通', () => {
  // 从西门和三楼下两侧进入，分别绕过卷帘的两侧门，反向也能走回一层。
  for (const [side, door] of [[12, 12.25], [25.5, 20.2]]) {
    const path = [
      [side, side === 12 ? 5 : 15.6, 0], [side, -14], [16.5, -14], [16.5, 0],
      [door, 0], [door, 3.5], [15.5, 3.5], [15.5, 15.5, B_Y],
    ];
    assert.equal(walk(path), B_Y);
    assert.equal(walk([...path].reverse()), 0);
  }
  assert.ok(blockedAt(world, 16.5, 1.7, 0.34, LOWER_H), '中间卷帘关闭');
});

test('从玻璃房门口经东、南、西走道回到第二坡顶', () => {
  const route = [
    [24, 12.8, LOWER_H], [20.7, 12.8], [20.7, 28.3], [9.7, 28.3],
    [9.7, 3.5], [15.5, 3.5, LOWER_H],
  ];
  assert.equal(walk(route), LOWER_H);
  assert.equal(walk([...route].reverse()), LOWER_H);
  assert.ok(blockedAt(world, 19.85, 17, 0.34, LOWER_H));
  assert.ok(blockedAt(world, 16, 21.45, 0.34, B_Y), '反应罐不可穿行');
});

test('铁板开口有护栏，玻璃房门窗分别允许和阻止通行', () => {
  assert.ok(blockedAt(world, 13.9, -7, 0.34, 0.2), '第一坡西缘应有护栏');
  assert.ok(blockedAt(world, 13, 7, 0.34, LOWER_H), '第二坡西侧应有护栏');
  assert.equal(zoneAt(24, 13, LOWER_H), '玻璃房');
  assert.equal(SPAWNS.ramp.z, -13);
  assert.equal(SPAWNS.glass.y, LOWER_H);
  assert.equal(SPAWNS.bWalk.y, LOWER_H);
  assert.equal(blockedAt(world, 22, 12.8, 0.34, LOWER_H), false, '玻璃房西门应保留通路');
  assert.ok(blockedAt(world, 22, 10, 0.34, LOWER_H), '玻璃房墙体应封闭门洞之外的位置');
});
test('从外场沿 K1 到单双门，沿途楼梯都可逆向返回', () => {
  const common = [[28.8, 59.5, 0], [40.3, 59.5], [40.3, 41.1]];
  const double = [...common, [24.7, 41.1], [24.7, 25.3], [21, 25.3, B_Y]];
  const single = [...common, [5, 41.1], [5, 27.6], [9.6, 27.6, B_Y]];
  for (const path of [single, double]) {
    assert.equal(walk(path), B_Y);
    assert.equal(walk([...path].reverse()), 0);
  }
  for (const [x, z, top, axis] of [[34, 59.5, 0, 'x'], [24.7, 29.55, LOWER_H, 'z'], [10.5, 41.1, LOWER_H, 'x'], [28, 18, LOWER_H, 'z']]) {
    const y = groundAt(world, x, z, 0.34, top);
    assert.equal(stairAt(world, x, z, y)?.stair, axis);
  }
});

test('双门向东再向北上楼到玻璃房，经门口回 B 东走道，可原路返回', () => {
  const route = [[20, 25.3, B_Y], [28, 25.3], [28, 10], [24, 10], [24, 12.8], [20.9, 12.8, LOWER_H]];
  assert.equal(walk(route), LOWER_H);
  assert.equal(walk([...route].reverse()), B_Y);
});
test('第二坡两侧的下层地板连通，坡上和玻璃房出生点均可落脚', () => {
  for (const x of [11.5, 19]) assert.equal(walk([[x, 15, B_Y], [x, 10.55]]), B_Y);
  for (const { x, y, z } of [SPAWNS.bSouth, SPAWNS.glassInside, SPAWNS.bWalk, SPAWNS.glass]) {
    assert.equal(blockedAt(world, x, z, 0.34, y), false);
    assert.ok(Math.abs(groundAt(world, x, z, 0.34, y) - y) < 0.2);
  }
});
test('B 区西南单门双向通行，旧门段封闭，双门沿东墙南移', () => {
  assert.ok(B_SOUTH > 27.4);
  for (const [door, offset] of [[DOUBLE_DOOR, 4.1], [SINGLE_DOOR, 1.8]]) {
    assert.ok(Math.abs(B_SOUTH - (door[0] + door[1]) / 2 - offset) < 1e-6);
  }
  assert.ok(blockedAt(world, 8.3, 25.6, 0.34, B_Y));
  assert.ok(blockedAt(world, 22.3, 23.3, 0.34, B_Y));
  assert.ok(SINGLE_DOOR[1] < B_SOUTH && B_SOUTH - SINGLE_DOOR[1] < 1);
  assert.ok(blockedAt(world, 8.3, 20.5, 0.34, B_Y), '扩建前的单门洞应封闭');
  const route = [[7.1, 27.6, B_Y], [9, 27.6], [13, 27.6, B_Y]];
  assert.equal(walk(route), B_Y);
  assert.equal(walk([...route].reverse()), B_Y);
  assert.ok(blockedAt(world, 8.3, 15.4, 0.34, B_Y), '旧单门洞应封闭');
  assert.equal(blockedAt(world, 8.3, 27.6, 0.34, B_Y), false, '新单门洞应打开');
  assert.equal(blockedAt(world, 22.3, 25.3, 0.34, B_Y), false, '双门新位置打开');
  assert.ok(blockedAt(world, 22.3, 18.7, 0.34, B_Y), '原双门洞封闭');
});
test('两段主坡减小落差，B 厅新南段可以上下分层通行', () => {
  assert.ok(LOWER_H > -3.8 && B_Y > -7.6);
  for (const ramp of [FIRST_RAMP, SECOND_RAMP]) {
    assert.ok(ramp.from > ramp.to && ramp.from - ramp.to < 3.8);
    assert.ok(Math.abs(groundAt(world, 16, (ramp.z0 + ramp.z1) / 2, 0.34, ramp.from)
      - (ramp.from + ramp.to) / 2) < 0.2);
  }
  assert.equal(walk([[13, 19, B_Y], [13, 28], [18, 28], [18, 24]]), B_Y);
  assert.equal(zoneAt(13, 28, B_Y), 'B 包点');
  assert.equal(zoneAt(13, 28, LOWER_H), 'B 走道');
  assert.equal(zoneAt(8.3, 27.6, B_Y), '单门');
  assert.equal(zoneAt(22.3, 25.3, B_Y), '双门');
  for (const y of [LOWER_H, B_Y]) assert.ok(blockedAt(world, 13, B_SOUTH, 0.34, y));
});

test('单门前室北侧封闭，南侧宽门右边是东向上行的楼梯', () => {
  for (const x of [3, 5, 7.4]) assert.ok(blockedAt(world, x, 26, 0.34, B_Y));
  assert.equal(groundAt(world, 7.1, 20, 0.34, B_Y), -Infinity);
  assert.ok(blockedAt(world, 7.25, 31.9, 0.34, B_Y));
  assert.equal(zoneAt(5, 28, B_Y), '消毒');
  assert.equal(zoneAt(9, 41.1, B_Y + 1), '单门楼梯');
  assert.equal(zoneAt(28, 18, B_Y + 1.6), '玻璃房楼梯');
  for (const { x, y, z, label } of [SPAWNS.double, SPAWNS.single, SPAWNS.doubleStairs, SPAWNS.ventEast, SPAWNS.ventSouth, SPAWNS.crossHall]) {
    assert.equal(zoneAt(x, z, y), label);
    assert.equal(blockedAt(world, x, z, 0.34, y), false);
    assert.equal(groundAt(world, x, z, 0.34, y), y);
  }
});

test('中层休息厅绕过卷门，从z=3.5侧向穿行到玻璃房', () => {
  const route = [[12.25, 1.7, LOWER_H], [12.25, 3.5], [20.2, 3.5], [20.2, 12.8], [24, 12.8]];
  assert.ok(Math.abs(walk(route) - LOWER_H) < 0.2);
});
test('面西看双门，左手楼梯接横廊，右手楼梯接玻璃房，东侧封闭', () => {
  for (const [x, z] of [[24.7, 29], [28, 19]]) {
    const y = groundAt(world, x, z, 0.34, LOWER_H);
    assert.equal(stairAt(world, x, z, y)?.stair, 'z');
    assert.ok(y > B_Y && y < LOWER_H);
  }
  assert.ok(blockedAt(world, 33.65, 25.3, 0.34, B_Y));
  assert.ok(blockedAt(world, 28, 27, 0.34, B_Y));
  assert.ok(blockedAt(world, 24.7, 23.6, 0.34, B_Y));
  assert.equal(groundAt(world, 35, 25.3, 0.34, LOWER_H), -Infinity);
  assert.equal(walk([[31.25, 25.3, B_Y], [21, 25.3]]), B_Y);
});

test('横廊南移缩短 K1 东廊，旧横廊不再横穿双门楼梯和风管', () => {
  assert.ok(CROSS_HALL.z0 > 32.2 && CROSS_HALL.z1 > 36);
  assert.equal(groundAt(world, 40.3, 34, 0.34, LOWER_H), -Infinity);
  assert.equal(groundAt(world, 19, 34, 0.34, LOWER_H), -Infinity);
  assert.ok(blockedAt(world, 40.3, 39.1, 0.34, LOWER_H));
  assert.equal(zoneAt(40.3, 46, LOWER_H), 'K1 回环');
  assert.equal(zoneAt(34, 41.1, LOWER_H), '横廊');
  for (const x of [5, 10, 14, 18, 21, 29, 34, 40]) {
    assert.equal(groundAt(world, x, 42.6, 0.34, 0), 0);
  }
});

test('风管南支从主风管延伸至横廊北墙，管口两侧没有可走入的凹槽', () => {
  assert.equal(zoneAt(14.5, 36, LOWER_H), '通风');
  for (const x of [13.3, 15.7, 16.4]) {
    assert.ok(blockedAt(world, x, CROSS_HALL.z0, 0.34, LOWER_H));
    assert.equal(blockedAt(world, x, CROSS_HALL.z0 + 0.5, 0.34, LOWER_H), false);
  }
  for (const z of [32.5, 35, 38.8]) {
    for (const x of [13.6, 15.4]) assert.ok(blockedAt(world, x, z, 0.34, LOWER_H));
  }
});

test('南口和东口均能往返 A 梯与新横廊', () => {
  const { x, z } = VENT_LADDER;
  const east = [[24.7, 41.1], [24.7, 33.3], [22, 33.3], [22, 31.1]];
  const south = [[14.5, 41.1], [14.5, 32.2], [14.5, 31.1]];
  for (const path of [[...east, [x, z]], [...south, [x, z]], [...east, ...south.toReversed()]]) {
    const route = path.map(([px, pz]) => [px, pz, LOWER_H]);
    assert.equal(walk(route), LOWER_H);
    assert.equal(walk(route.reverse()), LOWER_H);
  }
  assert.equal(zoneAt(22.8, 33.3, LOWER_H), '通风');
  assert.equal(zoneAt(24.7, 33.3, LOWER_H), '双门楼梯');
  for (const [px, pz] of [[12, 32.1], [16, 32.1], [22.7, 30.1], [26.4, 33.3], [23, 31.1], [15.4, 36]]) {
    assert.ok(blockedAt(world, px, pz, 0.34, LOWER_H));
  }
});

test('井筒可抓梯，上下落脚面和 A 层开口一致', () => {
  const { x, z, exitX, exitZ } = VENT_LADDER;
  assert.equal(groundAt(world, x, z, 0.34, 0), LOWER_H);
  assert.equal(groundAt(world, exitX, exitZ, 0.34, 0), 0);
  assert.ok(ladderAt(world, exitX, exitZ, 0));
  assert.equal(blockedAt(world, exitX, exitZ, 0.34, 0), false);
  for (let y = LOWER_H; y <= 0; y += 0.1) {
    assert.ok(ladderAt(world, x, z, y));
    assert.equal(blockedAt(world, x, z, 0.34, y), false);
  }
});

test('警家高台可双向经西梯到三楼下、经南坡到外场，北侧爬梯仍可用', () => {
  const { x, y, z, yaw } = SPAWNS.ct;
  assert.equal(yaw, -Math.PI / 2);
  assert.ok(y > 0);
  assert.equal(zoneAt(x, z, y), '警家');
  assert.equal(groundAt(world, x, z, 0.34, y), y);
  assert.equal(walk([[x, z, y], [30, z]]), 0);
  assert.equal(walk([[30, z, 0], [x, z]]), y);
  assert.equal(stairAt(world, 37.3, z, 0.8).stair, 'x');
  assert.equal(walk([[x, z, y], [43, z], [43, 32]]), 0);
  assert.equal(walk([[43, 32, 0], [43, z]]), y);
  assert.ok(blockedAt(world, 43, 12.5, 0.34, y), '围网不可穿越');
  assert.ok(blockedAt(world, 39.3, 19, 0.34, y), '梯口外有护栏');
  const north = ladderAt(world, 42, 10.7, 0);
  assert.equal(groundAt(world, north.exitX, north.exitZ, 0.34, north.top), north.top);
  assert.equal(blockedAt(world, north.exitX, north.exitZ, 0.34, north.top), false);
});

test('东门向左进更衣室，南侧整排玻璃封闭，向右双向通铁板', () => {
  const { x, z } = SPAWNS.hell;
  assert.equal(zoneAt(x, z, 0), '三楼下');
  assert.equal(zoneAt(SPAWNS.locker.x, SPAWNS.locker.z, 0), '更衣室');
  const path = [[28, 29.5, 0], [28, z], [26.5, z], [26.5, 6, 0]];
  assert.equal(walk(path), 0);
  assert.equal(walk(path.toReversed()), 0);
  assert.equal(zoneAt(26.5, 6, 0), '铁板大厅');
  for (const px of [20.5, 31.5, 22.4, 29.6]) assert.ok(blockedAt(world, px, 24, 0.34, 0), '柜子和长凳挡人');
  for (const px of [21, 24, 28, 31]) {
    assert.ok(blockedAt(world, px, 30, 0.34, 0));
    assert.ok(blockedAt(world, px, 30, 0.34, 1.5));
  }
  for (const [px, pz] of [[24, 18.7], [31, 18.7], [32, 24], [20, 24]]) {
    assert.ok(blockedAt(world, px, pz, 0.34, 0), '更衣室只有北侧内门');
  }
});

test('警家直行可抓天堂梯，梯顶可进 A 厅和东侧外廊', () => {
  const { x, z, y } = SPAWNS.ct;
  const ladder = world.ladders.find(l => l.top === SPAWNS.heaven.y);
  assert.equal(ladder.z, z);
  assert.equal(walk([[x, z, y], [ladder.x, z]]), ladder.bottom);
  for (let h = 0; h < ladder.top; h += 0.2) {
    assert.equal(ladderAt(world, ladder.x, z, h), ladder);
    assert.equal(blockedAt(world, ladder.x, z, 0.34, h), false);
  }
  const { exitX, exitZ, top } = ladder;
  assert.equal(ladderAt(world, exitX, exitZ, top), ladder);
  assert.equal(groundAt(world, exitX, exitZ, 0.34, top), top);
  assert.equal(walk([[exitX, exitZ, top], [18.5, z]]), top);
  const balcony = [[exitX, exitZ, top], [exitX, 13.9], [27, 13.9], [27, 18.8, top]];
  assert.equal(walk(balcony), top);
  assert.equal(walk(balcony.toReversed()), top);
  assert.equal(zoneAt(27, 18.8, top), '天堂');
  assert.ok(blockedAt(world, 28, 15, 0.34, top));
});

test('双门楼梯在 20/30 FPS 以 250% 跑速完整双向通行', () => {
  for (const fps of [20, 30]) {
    const p = { x: 24.7, y: B_Y, z: 25.3 };
    let feet = B_Y;
    const speed = RUN_SPEED * 2.5;
    const walkDistance = (targetZ) => {
      const startZ = p.z;
      const total = Math.abs(targetZ - startZ);
      const direction = Math.sign(targetZ - startZ);
      const frameStep = speed / fps;
      const frameCount = Math.ceil(total / frameStep);
      for (let frame = 1; frame <= frameCount; frame += 1) {
        const distance = Math.min(total, frame * frameStep) - Math.min(total, (frame - 1) * frameStep);
        const expectedZ = startZ + direction * Math.min(total, frame * frameStep);
        const dz = direction * distance;
        feet = walkGround(world, p, 0, dz, PERSON_R, feet);
        assert.ok(Math.abs(p.z - expectedZ) < 1e-8, `${fps} FPS 第 ${frame} 帧应到 z=${expectedZ.toFixed(3)}，实际 ${p.z.toFixed(3)}`);
        const floor = groundAt(world, p.x, p.z, PERSON_R, feet);
        assert.ok(Number.isFinite(floor), `${fps} FPS 在 z=${p.z.toFixed(2)} 有落脚面`);
        assert.equal(feet, floor, `${fps} FPS 脚底跟随踏面 z=${p.z.toFixed(2)}`);
      }
    };
    walkDistance(33.3);
    assert.ok(Math.abs(p.z - 33.3) < 1e-8);
    assert.equal(feet, LOWER_H, `${fps} FPS 到上层平台`);
    walkDistance(25.3);
    assert.ok(Math.abs(p.z - 25.3) < 1e-8);
    assert.equal(feet, B_Y, `${fps} FPS 回到 B 层`);
  }
});

test('走下高处边缘时保留脚高，由帧更新处理下落', () => {
  const ledge = {
    solids: [],
    platforms: [
      { minX: -1, maxX: 1, minZ: 0, maxZ: 1, bottom: 3.4, top: 4 },
      { minX: -1, maxX: 1, minZ: 1.2, maxZ: 2.2, bottom: -0.6, top: 0 },
    ],
  };
  const p = { x: 0, y: 4, z: 0.8 };
  const feet = walkGround(ledge, p, 0, 0.6, PERSON_R, 4);
  assert.ok(p.z > 1.2, '角色已走离高处边缘');
  assert.equal(feet, 4, '脚高保留给后续下落更新');
  assert.equal(groundAt(ledge, p.x, p.z, PERSON_R, feet), 0, '低层仍在脚下，但没有被吸附上去');
});
