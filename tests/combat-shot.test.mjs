import test from 'node:test';
import assert from 'node:assert/strict';

import {
  WALL_OPTIONS, enemyShot, missShot, pickShotTarget, shotHitKind,
  traceWorldShot, wallShot,
} from '../src/shared/shotResult.js';

const ORIGIN = { x: 0, y: 1, z: 0 };
const DIRECTION = { x: 0, y: 0, z: 1 };
const SHOT = { weapon: 'rifle', origin: ORIGIN, direction: DIRECTION, reach: 72 };

function countingTrace(result) {
  const calls = [];
  const traceWorld = (origin, direction, reach, options) => {
    calls.push({ origin, direction, reach, options });
    return result;
  };
  return { traceWorld, calls };
}

function countingPicker(result) {
  const calls = [];
  const pickTarget = (origin, direction, reach) => {
    calls.push({ origin, direction, reach });
    return result;
  };
  return { pickTarget, calls };
}

// 与 createCarbine.aimShot 相同的单解析器规则：传了 onShot 就只走战斗，否则只查一次地图。
function aimShot({ onShot, traceWorld }) {
  if (onShot) return onShot(SHOT);
  return traceWorldShot(traceWorld, SHOT.origin, SHOT.direction, SHOT.reach, WALL_OPTIONS);
}

test('最近命中：敌人更近取敌人，墙更近或等距由墙挡住', () => {
  assert.equal(shotHitKind({ wall: { distance: 9 }, target: { distance: 4 } }), 'enemy');
  assert.equal(shotHitKind({ wall: { distance: 4 }, target: { distance: 9 } }), 'wall');
  assert.equal(shotHitKind({ wall: { distance: 4 }, target: { distance: 4 } }), 'wall');
  assert.equal(shotHitKind({ wall: { distance: 4 }, target: null }), 'wall');
  assert.equal(shotHitKind({ wall: null, target: { distance: 4 } }), 'enemy');
  assert.equal(shotHitKind({ wall: null, target: null }), 'miss');
});

test('三态结果：miss 也是对象，不能靠真假判断命中', () => {
  const miss = missShot();
  assert.equal(miss.kind, 'miss');
  assert.equal(Boolean(miss), true, 'miss 对象为真，消费方必须显式看 kind');
  assert.equal(wallShot({ point: { x: 1 }, normal: { x: -1 } }).kind, 'wall');
  assert.equal(enemyShot({ point: { x: 1 }, normal: { x: -1 } }, { killed: true, damage: 132 }).kind, 'enemy');
});

test('free：不接战斗，地图只查一次', () => {
  const wallHit = { distance: 3, point: { x: 0, y: 0, z: 3 }, normal: { x: 0, y: 0, z: -1 } };
  const withWall = countingTrace(wallHit);
  const result = aimShot({ traceWorld: withWall.traceWorld });
  assert.equal(withWall.calls.length, 1);
  assert.equal(result.kind, 'wall');
  assert.equal(withWall.calls[0].options, WALL_OPTIONS, '玩家射线要带近端/面/法线过滤');

  const withMiss = countingTrace(null);
  const miss = aimShot({ traceWorld: withMiss.traceWorld });
  assert.equal(withMiss.calls.length, 1);
  assert.equal(miss.kind, 'miss');
});

test('free：没有地图射线时直接 miss，不报错', () => {
  assert.equal(aimShot({ traceWorld: null }).kind, 'miss');
});

test('game：一次开火只查一次地图 + 一次敌人命中盒，三态都成立', () => {
  const cases = [
    { name: 'miss', wall: null, target: null, kind: 'miss' },
    { name: 'wall', wall: { distance: 6 }, target: null, kind: 'wall' },
    { name: 'enemy', wall: { distance: 12 }, target: { distance: 5 }, kind: 'enemy' },
  ];
  for (const item of cases) {
    const trace = countingTrace(item.wall);
    const pick = countingPicker(item.target);
    const { kind } = pickShotTarget({
      traceWorld: trace.traceWorld,
      pickTarget: pick.pickTarget,
      origin: ORIGIN,
      direction: DIRECTION,
      reach: SHOT.reach,
    });
    assert.equal(kind, item.kind, `${item.name} 分派错误`);
    assert.equal(trace.calls.length, 1, `${item.name} 地图查询次数`);
    assert.equal(pick.calls.length, 1, `${item.name} 敌人查询次数`);
    assert.equal(trace.calls[0].options, WALL_OPTIONS);
  }
});

test('game：战斗结算后枪不再自己查地图，返回的 enemy 结果原样透传', () => {
  const trace = countingTrace({ distance: 2 });
  let resolved = 0;
  const onShot = (shot) => {
    resolved += 1;
    assert.equal(shot.reach, SHOT.reach);
    return enemyShot(
      { point: { x: 0, y: 1, z: 2 }, normal: { x: 0, y: 0, z: -1 } },
      { killed: true, damage: 132 },
    );
  };
  const result = aimShot({ onShot, traceWorld: trace.traceWorld });
  assert.equal(resolved, 1);
  assert.equal(trace.calls.length, 0, '传了 onShot 就不能再查地图');
  assert.equal(result.kind, 'enemy');
  assert.equal(result.killed, true);
  assert.equal(result.damage, 132);
});

test('墙更近时不扣血：只有 enemy 分派才带伤害', () => {
  const trace = countingTrace({ distance: 3 });
  const pick = countingPicker({ distance: 8, object: {}, record: { damage: () => false } });
  const { kind, target } = pickShotTarget({
    traceWorld: trace.traceWorld,
    pickTarget: pick.pickTarget,
    origin: ORIGIN,
    direction: DIRECTION,
    reach: SHOT.reach,
  });
  assert.equal(kind, 'wall');
  assert.ok(target, '敌人确实在射线里，只是被墙挡住');
});
