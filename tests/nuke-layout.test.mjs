import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createWorldHelpers } from '../src/scenes/nuke/world/helpers.js';
import { buildFloors } from '../src/scenes/nuke/world/floors.js';
import { buildLadders } from '../src/scenes/nuke/world/ladders.js';
import { buildWalls } from '../src/scenes/nuke/world/walls.js';
import { buildBSite } from '../src/scenes/nuke/world/bsite.js';
import { SPAWNS, B_Y, LOWER_H, VENT_LADDER, B_SOUTH, SINGLE_DOOR, DOUBLE_DOOR, FIRST_RAMP, SECOND_RAMP } from '../src/scenes/nuke/layout.js';
import { blockedAt, groundAt, indexWorld, ladderAt, stairAt, zoneAt } from '../src/scenes/nuke/physics.js';

const mat = new THREE.MeshBasicMaterial();
const kit = new Proxy({}, { get: () => mat });
const ctx = { kit, group: new THREE.Group(), solids: [], platforms: [], ladders: [], geoCache: new Map() };
Object.assign(ctx, createWorldHelpers(ctx));
buildFloors(ctx);
buildWalls(ctx);
buildLadders(ctx);
buildBSite(ctx);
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
  const path = [[-11.4, 18], [-11.4, 11], [-0.2, 11], [-0.2, 5], [12, 5], [12, 2.8]];
  assert.deepEqual(path.map(([x, z]) => zoneAt(x, z, 0)),
    ['大厅', '售货机', '奖杯房', '铁板红廊', '铁板西门', '铁板西门']);
  for (const route of [path, [...path].reverse()]) {
    assert.equal(walk(route.map(([x, z]) => [x, z, 0])), 0);
  }
  assert.equal(walk([[7, 5, 0], [7, 10]]), 0, '控制室仍能进入');
  const { x, y, z } = SPAWNS.rampWest;
  assert.equal(walk([[12, 5, 0], [x, z]]), y);
  assert.equal(walk([[x, z, y], [12, 5]]), 0);
  assert.equal(y, 0, 'rampWest 出生点与西门齐平');
});

test('铁板红廊必须经转角通行，旧直线和绕过西门的路径已封闭', () => {
  for (const [x, z] of [[-3.7, 5], [3, 8.3], [5.3, 11], [9.7, 7.3], [12, 8.3]]) {
    assert.ok(blockedAt(world, x, z, 0.34, 0), `墙体缺失 (${x}, ${z})`);
  }
  assert.equal(blockedAt(world, 14.6, 2.3, 0.34, 0), false, '铁板大厅南侧通行政');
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
    [24, 12.8, LOWER_H], [20.7, 12.8], [20.7, 26.3], [9.7, 26.3],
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
test('从外场沿 K1 到单双门，三段楼梯都可逆向返回', () => {
  const common = [[28.8, 59.5, 0], [40.3, 59.5], [40.3, 34]];
  const double = [...common, [40.3, 18.7], [21, 18.7, B_Y]];
  const single = [...common, [4.3, 34], [4.3, 15.45], [7.1, 15.45], [7.1, 25.6], [9.6, 25.6, B_Y]];
  for (const path of [single, double]) {
    assert.equal(walk(path), B_Y);
    assert.equal(walk([...path].reverse()), 0);
  }
  for (const [x, z, top, axis] of [[34, 59.5, 0, 'x'], [33.1, 18.7, LOWER_H, 'x'], [4.3, 20.7, LOWER_H, 'z']]) {
    const y = groundAt(world, x, z, 0.34, top);
    assert.equal(stairAt(world, x, z, y)?.stair, axis);
  }
});

test('双门向东再向北上坡到玻璃房，经门口回 B 东走道，可原路返回', () => {
  const route = [[20, 18.5, B_Y], [28, 18.5], [28, 10], [24, 10], [24, 12.8], [20.9, 12.8, LOWER_H]];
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
test('B 区西南单门双向通行，旧门段封闭，双门位于东墙中段', () => {
  assert.ok(Math.abs((DOUBLE_DOOR[0] + DOUBLE_DOOR[1]) / 2 - (10 + B_SOUTH) / 2) < 0.001);
  assert.ok(SINGLE_DOOR[1] < B_SOUTH && B_SOUTH - SINGLE_DOOR[1] < 1);
  assert.ok(blockedAt(world, 8.3, 20.5, 0.34, B_Y), '扩建前的单门洞应封闭');
  const route = [[7.1, 25.6, B_Y], [9, 25.6], [13, 25.6, B_Y]];
  assert.equal(walk(route), B_Y);
  assert.equal(walk([...route].reverse()), B_Y);
  assert.ok(blockedAt(world, 8.3, 15.4, 0.34, B_Y), '旧单门洞应封闭');
  assert.equal(blockedAt(world, 8.3, 25.6, 0.34, B_Y), false, '新单门洞应打开');
  assert.equal(blockedAt(world, 22.3, 18.7, 0.34, B_Y), false, '双门仍打开');
});
test('两段主坡减小落差，B 厅新南段可以上下分层通行', () => {
  assert.ok(LOWER_H > -4.6 && B_Y > -9.2);
  for (const ramp of [FIRST_RAMP, SECOND_RAMP]) {
    assert.ok(ramp.from > ramp.to && ramp.from - ramp.to < 4.6);
    assert.ok(Math.abs(groundAt(world, 16, (ramp.z0 + ramp.z1) / 2, 0.34, ramp.from)
      - (ramp.from + ramp.to) / 2) < 0.2);
  }
  assert.equal(walk([[13, 19, B_Y], [13, 26], [18, 26], [18, 24]]), B_Y);
  assert.equal(zoneAt(13, 26, B_Y), 'B 包点');
  assert.equal(zoneAt(13, 26, LOWER_H), 'B 走道');
  assert.equal(zoneAt(8.3, 25.6, B_Y), '单门');
  assert.equal(zoneAt(22.3, 18.7, B_Y), '双门');
  for (const y of [LOWER_H, B_Y]) assert.ok(blockedAt(world, 13, B_SOUTH, 0.34, y));
  assert.ok(blockedAt(world, 6, 25.6, 0.34, B_Y), '前室与楼梯上方走廊之间的下半墙不得穿过');
});

test('中层休息厅绕过卷门，从z=3.5侧向穿行到玻璃房', () => {
  const route = [[12.25, 1.7, LOWER_H], [12.25, 3.5], [20.2, 3.5], [20.2, 12.8], [24, 12.8]];
  assert.ok(Math.abs(walk(route) - LOWER_H) < 0.2);
});
test('从双门楼梯左侧进管道，可直达 A 梯，或从侧口进横廊', () => {
  const a = VENT_LADDER;
  const bend = [[37.5, 18.7, LOWER_H], [37.5, 31.1], [14.5, 31.1]];
  for (const end of [[a.x, a.z, LOWER_H], [14.5, 34, LOWER_H]]) {
    const path = [...bend, end];
    assert.equal(walk(path), LOWER_H);
    assert.equal(walk([...path].reverse()), LOWER_H);
  }
  assert.equal(zoneAt(37.5, 25, LOWER_H), '通风');
  for (const [x, z] of [[12, 32.1], [16, 32.1], [38.5, 28], [36.5, 28], [35.3, 20.4]]) {
    assert.ok(blockedAt(world, x, z, 0.34, LOWER_H));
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

test('东门正对三楼下梯子并可通往北侧铁板', () => assert.equal(walk([[34, 15.6, 0], [25, 15.6], [25, 13], [26, 11]]), 0));
