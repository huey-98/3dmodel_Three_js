import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';

// Node 不读取 Vite 的共享模块别名。
const shared = new URL('../src/shared/', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    const mapped = specifier.startsWith('@shared/')
      ? new URL(specifier.slice(8), ${JSON.stringify(shared)}).href
      : specifier;
    return nextResolve(mapped, context);
  }
`)}`, import.meta.url);

const {
  createLabArena, LAB_GROUND_Y, LAB_SITE, LAB_SPAWNS,
} = await import('../src/scenes/defuse-lab/arena.js');
const { createLabCombat, LAB_COMBAT } = await import('../src/scenes/defuse-lab/combat.js');
const { createDefuseRound } = await import('../src/shared/defuse/createDefuseRound.js');

const FAR_PLAYER = { x: LAB_SPAWNS.attack.x, y: LAB_GROUND_Y, z: LAB_SPAWNS.attack.z };

function setup() {
  const scene = new THREE.Scene();
  const arena = createLabArena(scene);
  scene.updateMatrixWorld(true);
  const combat = createLabCombat({ scene, arena });
  return { scene, arena, combat };
}

function eyeOf(spawn) {
  return new THREE.Vector3(spawn.x, spawn.y + 1.65, spawn.z);
}

function aimAtBot(combat, origin) {
  const bot = combat.getOpponentInput().position;
  return new THREE.Vector3(
    bot.x - origin.x,
    bot.y + 1.25 - origin.y,
    bot.z - origin.z,
  ).normalize();
}

function advance(combat, frames, state) {
  for (let i = 0; i < frames; i += 1) {
    combat.update(0.05, { state, playerPosition: FAR_PLAYER, allowCombat: true });
  }
}

function beamCount(scene) {
  return scene.children.filter(
    (child) => child.isMesh && child.material?.blending === THREE.AdditiveBlending,
  ).length;
}

test('traceDistance 按 SOLIDS 高度 AABB 挡墙，空地返回 maxDistance', () => {
  const { arena } = setup();
  const from = eyeOf(LAB_SPAWNS.attack);
  const to = eyeOf(LAB_SPAWNS.defense);
  const delta = to.clone().sub(from);
  const distance = delta.length();
  delta.normalize();

  const blocked = arena.traceDistance(from, delta, distance);
  assert.ok(blocked < distance - 0.1, '出生点之间应被中央隔墙挡住');
  assert.ok(Math.abs(from.x + delta.x * blocked + 0.45) < 1e-3, '命中面应在隔墙西侧');

  const open = new THREE.Vector3(8.5, 1.65, 0);
  assert.equal(arena.traceDistance(open, new THREE.Vector3(1, 0, 0), 5), 5);
  assert.equal(arena.traceDistance(open, new THREE.Vector3(0, -1, 0), 0.5), 0.5);
});

test('reset 让对手在另一阵营出生，双方满结构值', () => {
  const { combat } = setup();
  combat.reset('attack');
  assert.deepEqual(combat.getState(), { playerHp: 100, botHp: 100, maxHp: 100, feedback: '' });
  assert.deepEqual(combat.getOpponentInput().position, {
    x: LAB_SPAWNS.defense.x, y: LAB_SPAWNS.defense.y, z: LAB_SPAWNS.defense.z,
  });

  combat.reset('defense');
  assert.deepEqual(combat.getOpponentInput().position, {
    x: LAB_SPAWNS.attack.x, y: LAB_SPAWNS.attack.y, z: LAB_SPAWNS.attack.z,
  });
});

test('玩家三发脉冲击倒对手，只在首次归零时返回 eliminated', () => {
  const { combat } = setup();
  combat.reset('attack');
  const origin = new THREE.Vector3(8.5, 1.65, 0);
  const live = { phase: 'live' };

  assert.equal(combat.fire(origin, aimAtBot(combat, origin), live), null);
  assert.equal(combat.getState().botHp, 66);
  assert.equal(combat.getState().feedback, '命中');
  advance(combat, 4, live);

  assert.equal(combat.fire(origin, aimAtBot(combat, origin), live), null);
  assert.equal(combat.getState().botHp, 32);
  advance(combat, 4, live);

  assert.deepEqual(combat.fire(origin, aimAtBot(combat, origin), live), { eliminated: 'defense' });
  assert.equal(combat.getState().botHp, 0);
  assert.equal(combat.getState().feedback, '击倒对手');
  advance(combat, 4, live);

  assert.equal(combat.fire(origin, aimAtBot(combat, origin), live), null);
});

test('射线不能穿墙：从攻方出生点打守方出生点不掉结构值', () => {
  const { combat } = setup();
  combat.reset('attack');
  const origin = eyeOf(LAB_SPAWNS.attack);
  assert.equal(combat.fire(origin, aimAtBot(combat, origin), { phase: 'live' }), null);
  assert.equal(combat.getState().botHp, 100);
});

test('setEnabled(false) 隐藏并禁止战斗，重新启用后恢复', () => {
  const { combat } = setup();
  combat.reset('attack');
  const origin = new THREE.Vector3(8.5, 1.65, 0);

  combat.setEnabled(false);
  const frozen = combat.getOpponentInput().position;
  assert.equal(combat.fire(origin, aimAtBot(combat, origin), { phase: 'live' }), null);
  assert.equal(combat.getState().botHp, 100);
  advance(combat, 20, { phase: 'live' });
  assert.deepEqual(combat.getOpponentInput().position, frozen);

  combat.setEnabled(true);
  assert.equal(combat.fire(origin, aimAtBot(combat, origin), { phase: 'live' }), null);
  assert.equal(combat.getState().botHp, 66);
});

test('攻方机器人走到 A 点并长按，放置后停止操作', () => {
  const { combat } = setup();
  combat.reset('defense');
  const defensePlayer = { x: LAB_SPAWNS.defense.x, y: LAB_GROUND_Y, z: LAB_SPAWNS.defense.z };
  const live = { phase: 'live', matchOver: false };

  let input = combat.getOpponentInput();
  for (let i = 0; i < 500 && !input.holding; i += 1) {
    combat.update(0.05, { state: live, playerPosition: defensePlayer, allowCombat: true });
    input = combat.getOpponentInput();
  }
  assert.equal(input.holding, true);
  assert.ok(input.position.x >= LAB_SITE.minX && input.position.x <= LAB_SITE.maxX);
  assert.ok(input.position.z >= LAB_SITE.minZ && input.position.z <= LAB_SITE.maxZ);

  const planted = {
    phase: 'planted',
    bomb: { x: input.position.x, y: LAB_GROUND_Y, z: input.position.z },
    matchOver: false,
  };
  combat.update(0.05, { state: planted, playerPosition: defensePlayer, allowCombat: true });
  assert.equal(combat.getOpponentInput().holding, false);
});

test('开火即使打墙或打空也有可见脉冲束，且短暂消失', () => {
  const { combat, scene } = setup();
  combat.reset('attack');
  const wallOrigin = eyeOf(LAB_SPAWNS.attack);
  assert.equal(combat.fire(wallOrigin, aimAtBot(combat, wallOrigin), { phase: 'live' }), null);
  assert.equal(combat.getState().botHp, 100);
  assert.equal(beamCount(scene), 1);
  advance(combat, 4, { phase: 'live' });
  assert.equal(beamCount(scene), 0);

  const open = new THREE.Vector3(8.5, 1.65, 0);
  assert.equal(combat.fire(open, new THREE.Vector3(0, 1, 0), { phase: 'live' }), null);
  assert.equal(combat.getState().botHp, 100);
  assert.equal(beamCount(scene), 1);
});

test('fire 拒绝非法坐标、已阵亡与比赛结束状态', () => {
  const { combat, scene } = setup();
  combat.reset('attack');
  const origin = new THREE.Vector3(8.5, 1.65, 0);
  const dir = aimAtBot(combat, origin);

  assert.equal(combat.fire({ x: NaN, y: 1.65, z: 0 }, dir, { phase: 'live' }), null);
  assert.equal(combat.fire(origin, { x: 0, y: NaN, z: 1 }, { phase: 'live' }), null);
  assert.equal(combat.fire(origin, dir, { phase: 'live', matchOver: true }), null);
  assert.equal(
    combat.fire(origin, dir, { phase: 'live', alive: { attack: false, defense: true } }),
    null,
  );
  assert.equal(
    combat.fire(origin, dir, { phase: 'live', alive: { attack: true, defense: false } }),
    null,
  );
  assert.equal(combat.getState().botHp, 100);
  assert.equal(beamCount(scene), 0);
});

test('墙与目标等距时墙优先，只有目标更近才命中', () => {
  const origin = new THREE.Vector3(8, 1.25, LAB_SPAWNS.defense.z);
  const dir = new THREE.Vector3(1, 0, 0);
  const hitDistance = LAB_SPAWNS.defense.x - LAB_COMBAT.bodyRadius - origin.x;

  function shot(wallDistance) {
    const scene = new THREE.Scene();
    const combat = createLabCombat({
      scene,
      arena: { canOccupy: () => true, traceDistance: () => wallDistance },
    });
    combat.reset('attack');
    const result = combat.fire(origin, dir, {
      phase: 'live',
      alive: { attack: true, defense: true },
    });
    return { result, hp: combat.getState().botHp };
  }

  assert.deepEqual(shot(hitDistance), { result: null, hp: 100 });
  assert.deepEqual(shot(hitDistance + 0.01), { result: null, hp: 66 });
});

test('机器人有反应延迟，玩家在交火前有开火窗口', () => {
  const { combat } = setup();
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    combat.reset('attack');
    const live = { phase: 'live', matchOver: false, alive: { attack: true, defense: true } };
    const playerPosition = { x: 8.5, y: LAB_GROUND_Y, z: 0 };
    for (let i = 0; i < 10; i += 1) {
      combat.update(0.05, { state: live, playerPosition, allowCombat: true });
    }
    assert.equal(combat.getState().playerHp, 100);
    for (let i = 0; i < 300 && combat.getState().playerHp === 100; i += 1) {
      combat.update(0.05, { state: live, playerPosition, allowCombat: true });
    }
    assert.ok(combat.getState().playerHp < 100);
  } finally {
    Math.random = originalRandom;
  }
});

test('守方机器人放置后走向信标，进入半径即长按并保持', () => {
  const { combat } = setup();
  combat.reset('attack');
  const bomb = { x: 8.5, y: LAB_GROUND_Y, z: 0 };
  const state = { phase: 'planted', bomb, matchOver: false };

  let input = combat.getOpponentInput();
  for (let i = 0; i < 400 && !input.holding; i += 1) {
    combat.update(0.05, { state, playerPosition: FAR_PLAYER, allowCombat: true });
    input = combat.getOpponentInput();
  }

  assert.equal(input.holding, true);
  assert.equal(input.grounded, true);
  assert.ok(Math.hypot(input.position.x - bomb.x, input.position.z - bomb.z) <= 1.65);

  // 停留在信标旁长按时仍然可被命中。
  const shotOrigin = new THREE.Vector3(bomb.x, 1.65, bomb.z);
  assert.equal(combat.fire(shotOrigin, aimAtBot(combat, shotOrigin), state), null);
  assert.equal(combat.getState().botHp, 66);
});

test('机器人阵亡后不再移动或操作，即使信标已放置', () => {
  const { combat } = setup();
  combat.reset('attack');
  const origin = new THREE.Vector3(8.5, 1.65, 0);
  const live = { phase: 'live' };

  for (let i = 0; i < 3; i += 1) {
    combat.fire(origin, aimAtBot(combat, origin), live);
    advance(combat, 4, live);
  }
  assert.equal(combat.getState().botHp, 0);
  const frozen = combat.getOpponentInput().position;

  const planted = { phase: 'planted', bomb: { x: 8.5, y: LAB_GROUND_Y, z: 0 }, matchOver: false };
  for (let i = 0; i < 60; i += 1) {
    combat.update(0.05, { state: planted, playerPosition: FAR_PLAYER, allowCombat: true });
  }
  const after = combat.getOpponentInput();
  assert.equal(after.holding, false);
  assert.equal(after.position.x, frozen.x);
  assert.equal(after.position.z, frozen.z);
});

test('攻击方淘汰后守方机器人仍会走向信标解除，且淘汰只结算一次', () => {
  const { combat } = setup();
  const originalRandom = Math.random;
  Math.random = () => 0.5; // 去掉机器人弹道散布，让测试稳定。
  try {
    combat.reset('attack');
    const live = { phase: 'live', matchOver: false };
    const playerPosition = { x: 8.5, y: LAB_GROUND_Y, z: 0 };

    let result = null;
    let frames = 0;
    while (!result && frames < 400) {
      result = combat.update(0.05, { state: live, playerPosition, allowCombat: true });
      frames += 1;
    }
    assert.deepEqual(result, { eliminated: 'attack' });
    assert.equal(combat.getState().playerHp, 0);
    assert.equal(
      combat.update(0.05, { state: live, playerPosition, allowCombat: true }),
      null,
    );

    const planted = { phase: 'planted', bomb: { x: 8.5, y: LAB_GROUND_Y, z: 0 }, matchOver: false };
    let input = combat.getOpponentInput();
    for (let i = 0; i < 400 && !input.holding; i += 1) {
      combat.update(0.05, { state: planted, playerPosition, allowCombat: true });
      input = combat.getOpponentInput();
    }
    assert.equal(input.holding, true);
    assert.ok(Math.hypot(input.position.x - 8.5, input.position.z - 0) <= 1.65);
  } finally {
    Math.random = originalRandom;
  }
});

test('对抗规则下攻方机器人能完成放置，切到信标阶段后停止长按', () => {
  const { combat } = setup();
  const rules = createDefuseRound({
    site: LAB_SITE, groundY: LAB_GROUND_Y, combat: true, initialSide: 'defense',
  });
  combat.reset('defense');
  // 把玩家放到射程外，只观察机器人推进规则，排除交火对回合的干扰。
  const playerPosition = { x: 0, y: -50, z: 0 };

  let planted = false;
  for (let i = 0; i < 800 && !planted; i += 1) {
    rules.step(0.05, {
      holding: false,
      grounded: true,
      position: playerPosition,
      opponent: combat.getOpponentInput(),
    });
    const result = combat.update(0.05, {
      state: rules.getState(), playerPosition, allowCombat: true,
    });
    if (result) rules.eliminate(result.eliminated);
    planted = rules.getState().phase === 'planted';
  }

  assert.equal(planted, true);
  assert.equal(rules.getState().bomb.y, LAB_GROUND_Y);
  combat.update(0.05, { state: rules.getState(), playerPosition, allowCombat: true });
  assert.equal(combat.getOpponentInput().holding, false);
});

test('对抗规则下守方机器人能完成解除并让守方获胜', () => {
  const { combat } = setup();
  const rules = createDefuseRound({
    site: LAB_SITE, groundY: LAB_GROUND_Y, combat: true, initialSide: 'attack',
  });
  const bombPosition = { x: 8.5, y: LAB_GROUND_Y, z: 0 };
  for (let i = 0; i < 80; i += 1) {
    rules.step(0.05, { holding: true, grounded: true, position: bombPosition });
  }
  assert.equal(rules.getState().phase, 'planted');

  combat.reset('attack');
  const playerPosition = { x: 0, y: -50, z: 0 };
  let opponent = combat.getOpponentInput();
  let ended = null;
  for (let i = 0; i < 800 && !ended; i += 1) {
    rules.step(0.05, {
      holding: false,
      grounded: false,
      position: playerPosition,
      opponent,
    });
    const result = combat.update(0.05, {
      state: rules.getState(), playerPosition, allowCombat: true,
    });
    if (result) rules.eliminate(result.eliminated);
    opponent = combat.getOpponentInput();
    if (rules.getState().phase === 'ended') ended = rules.getState();
  }

  assert.ok(ended);
  assert.equal(ended.reason, 'defused');
  assert.equal(ended.winner, 'defense');
});

test('resolveShot 把共享枪械的命中分派为 miss / wall / enemy', () => {
  const { combat, scene } = setup();
  combat.reset('attack');
  const live = { phase: 'live', matchOver: false, alive: { attack: true, defense: true } };
  const open = new THREE.Vector3(8.5, 1.65, 0);
  const hit = combat.resolveShot({
    weapon: 'rifle', origin: open, direction: aimAtBot(combat, open), reach: 72, state: live,
  });
  assert.equal(hit.kind, 'enemy');
  assert.equal(hit.damage, LAB_COMBAT.weaponDamage.rifle);
  assert.equal(hit.killed, false);
  assert.equal(combat.getState().botHp, 66);
  // 玩家弹道与弹孔由 createCarbine 负责，resolveShot 不再重复生成。
  assert.equal(beamCount(scene), 0);

  const wallOrigin = eyeOf(LAB_SPAWNS.attack);
  const wall = combat.resolveShot({
    weapon: 'rifle', origin: wallOrigin, direction: aimAtBot(combat, wallOrigin), reach: 72, state: live,
  });
  assert.equal(wall.kind, 'wall');
  assert.equal(combat.getState().botHp, 66);

  const miss = combat.resolveShot({
    weapon: 'rifle', origin: open, direction: new THREE.Vector3(0, 1, 0), reach: 72, state: live,
  });
  assert.equal(miss.kind, 'miss');
});

test('resolveShot 按武器伤害结算，匕首在短距离可一次淘汰', () => {
  const { combat } = setup();
  combat.reset('attack');
  const live = { phase: 'live', matchOver: false, alive: { attack: true, defense: true } };
  const bot = combat.getOpponentInput().position;
  const close = new THREE.Vector3(bot.x, bot.y + 1.65, bot.z - 1.2);
  const direction = new THREE.Vector3(bot.x - close.x, bot.y + 1.25 - close.y, bot.z - close.z).normalize();
  const result = combat.resolveShot({
    weapon: 'knife', origin: close, direction, reach: 2.1, state: live,
  });
  assert.equal(result.kind, 'enemy');
  assert.equal(result.damage, LAB_COMBAT.weaponDamage.knife);
  assert.equal(result.killed, true);
  assert.equal(result.eliminated, 'defense');
  assert.equal(combat.getState().botHp, 0);
});

test('结算阶段不再战斗，结构值与机器人位置保持', () => {
  const { combat } = setup();
  combat.reset('attack');
  const origin = new THREE.Vector3(8.5, 1.65, 0);
  const ended = { phase: 'ended', matchOver: false };
  const frozen = combat.getOpponentInput().position;

  assert.equal(combat.fire(origin, aimAtBot(combat, origin), ended), null);
  assert.equal(combat.getState().botHp, 100);
  for (let i = 0; i < 20; i += 1) {
    combat.update(0.05, { state: ended, playerPosition: { x: 8.5, y: 0, z: 0 }, allowCombat: true });
  }
  assert.deepEqual(combat.getOpponentInput().position, frozen);
  assert.ok(LAB_COMBAT.playerDamage === 34 && LAB_COMBAT.botDamage === 15);
});
