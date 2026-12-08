import test from 'node:test';
import assert from 'node:assert/strict';

import { createDefuseRound } from '../src/shared/defuse/createDefuseRound.js';

const site = { minX: -2, maxX: 2, minZ: -3, maxZ: 3 };
const center = { x: 0, y: 0, z: 0 };

function create(options = {}) {
  return createDefuseRound({ site, ...options });
}

function hold(round, dt, position = center, grounded = true) {
  round.step(dt, { holding: true, grounded, position });
}

function assertTime(round, expected) {
  assert.ok(Math.abs(round.getState().timeLeft - expected) < 1e-9);
}

function assertEnded(round, winner, reason, score) {
  const state = round.getState();
  assert.equal(state.phase, 'ended');
  assert.equal(state.winner, winner);
  assert.equal(state.reason, reason);
  assert.equal(state.interaction, null);
  assert.deepEqual(state.score, score);
}

function plantAndTakeDefense(round) {
  hold(round, 3);
  assert.equal(round.takeDefense(), true);
}

test('默认首回合，未下包超时后仅结算一次', () => {
  const round = create();
  assert.deepEqual(round.getState(), {
    phase: 'live', timeLeft: 45, score: { attack: 0, defense: 0 }, side: 'attack',
    bomb: null, interaction: null, winner: null, reason: null, matchOver: false, round: 1,
  });
  assert.equal(round.nextRound(), false);
  assert.equal(round.takeDefense(), false);
  round.step(45);
  assertEnded(round, 'defense', 'round-timeout', { attack: 0, defense: 1 });
  assert.equal(round.getState().timeLeft, 0);
  assert.equal(round.getState().bomb, null);
  round.step(Number.MAX_VALUE);
  assertEnded(round, 'defense', 'round-timeout', { attack: 0, defense: 1 });
});

test('只有进攻方在包点内同层着地时才能下包，矩形边界包含在内', () => {
  const round = create({ groundY: 1 });
  for (const position of [
    { x: 0, y: 0, z: 0 }, { x: 0, y: 2, z: 0 },
    { x: -2.01, y: 1, z: 0 }, { x: 2.01, y: 1, z: 0 },
    { x: 0, y: 1, z: -3.01 }, { x: 0, y: 1, z: 3.01 },
    { x: Number.NaN, y: 1, z: 0 },
  ]) {
    hold(round, 3, position);
    assert.equal(round.getState().phase, 'live');
    assert.equal(round.getState().interaction, null);
  }
  const edge = { x: site.minX, y: 1, z: site.maxZ };
  hold(round, 3, edge, false);
  assert.equal(round.getState().phase, 'live');
  hold(round, 3, edge);
  assert.equal(round.getState().phase, 'planted');
  assert.deepEqual(round.getState().bomb, edge);
  const defense = create({ initialSide: 'defense' });
  hold(defense, 3);
  assert.equal(defense.getState().phase, 'live');
  assert.equal(defense.getState().interaction, null);
});

test('下包进度在松开、走出包点、离地或显式取消时归零', () => {
  const round = create();
  for (const interrupt of [
    () => round.step(0.1),
    () => hold(round, 0.1, { ...center, x: 2.1 }),
    () => hold(round, 0.1, center, false),
    () => round.cancelInteraction(),
  ]) {
    hold(round, 2);
    assert.deepEqual(round.getState().interaction, { kind: 'plant', progress: 2 / 3 });
    interrupt();
    assert.equal(round.getState().interaction, null);
  }
  hold(round, 1.5);
  assert.equal(round.getState().interaction.progress, 0.5);
  hold(round, 1.5, { x: 1, y: 0, z: -1 });
  assert.deepEqual(round.getState().bomb, { x: 1, y: 0, z: -1 });
});

test('下包后接管防守不改变装置坐标、倒计时或比分', () => {
  const round = create();
  const position = { x: 1, y: 0, z: 2 };
  hold(round, 3.25, position);
  hold(round, 1, position);
  const before = round.getState();
  assert.equal(before.phase, 'planted');
  assert.equal(before.timeLeft, 18.75);
  assert.equal(before.interaction, null);
  assert.equal(round.takeDefense(), true);
  assert.deepEqual(round.getState(), { ...before, side: 'defense' });
  assert.equal(round.takeDefense(), false);
  assert.equal(round.nextRound(), false);
});

test('防守方必须同层、在半径内且着地才能拆除，离开后重新累计', () => {
  const round = create();
  plantAndTakeDefense(round);
  const edge = { x: 0, y: 0, z: 1.65 };
  const interrupts = [
    () => hold(round, 0.1, { ...edge, y: 1 }),
    () => hold(round, 0.1, { ...edge, z: 1.66 }),
    () => hold(round, 0.1, { ...edge, x: 1.2, z: 1.2 }),
    () => hold(round, 0.1, edge, false),
    () => round.step(0.1),
    () => round.cancelInteraction(),
  ];
  for (const interrupt of interrupts) {
    hold(round, 1, edge);
    assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.2 });
    interrupt();
    assert.equal(round.getState().interaction, null);
  }
  hold(round, 4, edge);
  assert.equal(round.getState().phase, 'planted');
  hold(round, 1, edge);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
  assertTime(round, 8.5);
});

test('下包恰好赶上原倒计时归零失败，包括分帧浮点误差', () => {
  const single = create({ roundSeconds: 3 });
  hold(single, 3);
  assertEnded(single, 'defense', 'round-timeout', { attack: 0, defense: 1 });
  const split = create({ roundSeconds: 0.3, plantSeconds: 0.1 + 0.2 });
  for (let i = 0; i < 3; i += 1) hold(split, 0.1);
  assertEnded(split, 'defense', 'round-timeout', { attack: 0, defense: 1 });
});

test('同一帧下包早于原倒计时归零，新倒计时消耗该帧余量', () => {
  const round = create({ roundSeconds: 4 });
  hold(round, 2);
  hold(round, 5);
  assert.equal(round.getState().phase, 'planted');
  assert.equal(round.getState().timeLeft, 16);
  assert.deepEqual(round.getState().score, { attack: 0, defense: 0 });
});

test('拆除恰好赶上装置倒计时归零判进攻方获胜，包括分帧误差', () => {
  const single = create({ bombSeconds: 5 });
  plantAndTakeDefense(single);
  hold(single, 5);
  assertEnded(single, 'attack', 'detonated', { attack: 1, defense: 0 });
  const split = create({ bombSeconds: 0.1 + 0.2, defuseSeconds: 0.3 });
  plantAndTakeDefense(split);
  for (let i = 0; i < 3; i += 1) hold(split, 0.1);
  assertEnded(split, 'attack', 'detonated', { attack: 1, defense: 0 });
});

test('拆除早于倒计时，即使本帧跨过归零也只结算拆除', () => {
  const round = create({ bombSeconds: 6 });
  plantAndTakeDefense(round);
  hold(round, 4);
  hold(round, Number.MAX_VALUE);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
  assert.equal(round.getState().timeLeft, 1);
  round.step(Number.MAX_VALUE);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
});

test('超大帧可连续下包并耗尽新倒计时，但不能跨到下一回合', () => {
  const round = create();
  hold(round, Number.MAX_VALUE);
  assertEnded(round, 'attack', 'detonated', { attack: 1, defense: 0 });
  assert.equal(round.getState().timeLeft, 0);
  assert.deepEqual(round.getState().bomb, center);
  assert.equal(round.getState().round, 1);
  assert.equal(round.takeDefense(), false);
  hold(round, Number.MAX_VALUE);
  assertEnded(round, 'attack', 'detonated', { attack: 1, defense: 0 });
});

test('抢三比分跨回合保留，下一回合恢复初始阵营，重开可改初始阵营', () => {
  const round = create();
  plantAndTakeDefense(round);
  hold(round, 5);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
  assert.equal(round.nextRound(), true);
  assert.deepEqual(round.getState(), {
    phase: 'live', timeLeft: 45, score: { attack: 0, defense: 1 }, side: 'attack',
    bomb: null, interaction: null, winner: null, reason: null, matchOver: false, round: 2,
  });
  for (let wins = 1; wins <= 3; wins += 1) {
    hold(round, 23);
    assertEnded(round, 'attack', 'detonated', { attack: wins, defense: 1 });
    assert.equal(round.getState().round, wins + 1);
    assert.equal(round.getState().matchOver, wins === 3);
    assert.equal(round.nextRound(), wins < 3);
  }
  round.resetMatch('defense');
  assert.deepEqual(round.getState(), {
    phase: 'live', timeLeft: 45, score: { attack: 0, defense: 0 }, side: 'defense',
    bomb: null, interaction: null, winner: null, reason: null, matchOver: false, round: 1,
  });
  round.step(45);
  assert.equal(round.nextRound(), true);
  assert.equal(round.getState().side, 'defense');
  round.resetMatch();
  assert.equal(round.getState().side, 'attack');
});

test('非正数或非有限 dt 不改倒计时和进行中的操作', () => {
  const round = create();
  hold(round, 1.5);
  const before = round.getState();
  for (const dt of [0, -1, Number.NaN, Infinity, -Infinity, undefined, null, '1']) {
    round.step(dt);
    assert.deepEqual(round.getState(), before);
  }
  hold(round, 1.5);
  assert.equal(round.getState().phase, 'planted');
});

test('快照以及传入的坐标值不会泄漏内部状态', () => {
  const round = create();
  const position = { x: 1, y: 0, z: 2 };
  hold(round, 1, position);
  const before = round.getState();
  before.interaction.progress = 1;
  before.score.attack = 10;
  hold(round, 2, position);
  const planted = round.getState();
  position.x = 100;
  planted.bomb.z = 100;
  assert.deepEqual(round.getState().bomb, { x: 1, y: 0, z: 2 });
  assert.deepEqual(round.getState().score, { attack: 0, defense: 0 });
});

test('无对抗模式快照不新增字段，且忽略 opponent', () => {
  const round = create();
  assert.equal('alive' in round.getState(), false);
  assert.equal(typeof round.eliminate, 'function');
  assert.equal(round.eliminate('attack'), false);
  round.step(3, {
    holding: false,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  });
  assert.equal(round.getState().phase, 'live');
  assert.equal(round.getState().interaction, null);

  hold(round, 1);
  const interaction = round.getState().interaction;
  assert.deepEqual(interaction, { kind: 'plant', progress: 1 / 3 });
  assert.equal('side' in interaction, false);
});

test('对抗模式初始快照保留原有字段并附带存活状态', () => {
  const round = create({ combat: true });
  assert.deepEqual(round.getState(), {
    phase: 'live', timeLeft: 45, score: { attack: 0, defense: 0 }, side: 'attack',
    alive: { attack: true, defense: true },
    bomb: null, interaction: null, winner: null, reason: null, matchOver: false, round: 1,
  });
  const state = round.getState();
  state.alive.attack = false;
  assert.deepEqual(round.getState().alive, { attack: true, defense: true });
});

test('eliminate 对非对抗、非法阵营、重复淘汰和已结束回合返回 false', () => {
  const plain = create();
  assert.equal(plain.eliminate('attack'), false);
  assert.equal(plain.eliminate('defense'), false);

  const round = create({ combat: true });
  for (const target of ['bogus', '', undefined, null, 'Attack']) {
    assert.equal(round.eliminate(target), false);
  }
  assert.equal(round.eliminate('attack'), true);
  assert.equal(round.eliminate('attack'), false);
  assertEnded(round, 'defense', 'elimination', { attack: 0, defense: 1 });
  assert.equal(round.eliminate('defense'), false);
});

test('live 阶段任意一方淘汰由对方获胜并结算为 elimination', () => {
  const attackDown = create({ combat: true });
  assert.equal(attackDown.eliminate('attack'), true);
  assertEnded(attackDown, 'defense', 'elimination', { attack: 0, defense: 1 });
  assert.deepEqual(attackDown.getState().alive, { attack: false, defense: true });

  const defenseDown = create({ combat: true });
  assert.equal(defenseDown.eliminate('defense'), true);
  assertEnded(defenseDown, 'attack', 'elimination', { attack: 1, defense: 0 });
  assert.deepEqual(defenseDown.getState().alive, { attack: true, defense: false });
});

test('planted 阶段守方淘汰由攻方获胜并中断拆除', () => {
  const round = create({ combat: true });
  hold(round, 3);
  round.step(2, {
    holding: true,
    grounded: true,
    position: { x: 9, y: 0, z: 9 },
    opponent: { holding: true, grounded: true, position: center },
  });
  assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.4, side: 'defense' });
  assert.equal(round.eliminate('defense'), true);
  assertEnded(round, 'attack', 'elimination', { attack: 1, defense: 0 });
  assert.deepEqual(round.getState().alive, { attack: true, defense: false });
});

test('planted 阶段攻方淘汰保留信标与倒计时，守方仍可完成拆除', () => {
  const round = create({ combat: true });
  hold(round, 3);
  const planted = round.getState();
  round.step(2, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  });
  const beforeEliminate = round.getState();
  assert.deepEqual(beforeEliminate.interaction, { kind: 'defuse', progress: 0.4, side: 'defense' });

  assert.equal(round.eliminate('attack'), true);
  const afterEliminate = round.getState();
  assert.equal(afterEliminate.phase, 'planted');
  assert.equal(afterEliminate.alive.attack, false);
  assert.deepEqual(afterEliminate.bomb, planted.bomb);
  assert.equal(afterEliminate.timeLeft, beforeEliminate.timeLeft);
  assert.deepEqual(afterEliminate.interaction, beforeEliminate.interaction);

  round.step(3, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  });
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
});

test('对抗模式按阶段选择唯一有资格的一方，玩家与 bot 同时按住不串线', () => {
  const round = create({ combat: true, initialSide: 'defense' });
  // live 阶段只有攻方有资格：玩家（守方）按住无效，由 bot（攻方）完成下包。
  round.step(3, {
    holding: true,
    grounded: true,
    position: { x: 9, y: 0, z: 9 },
    opponent: { holding: true, grounded: true, position: center },
  });
  assert.equal(round.getState().phase, 'planted');
  assert.deepEqual(round.getState().bomb, center);

  // planted 阶段只有守方有资格：玩家（守方）拆除，bot（攻方）继续按住也不会打断。
  round.step(1, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: { x: 9, y: 0, z: 9 } },
  });
  assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.2, side: 'defense' });
  round.step(4, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: { x: 9, y: 0, z: 9 } },
  });
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
});

test('对抗模式下下包交互归属攻方，且 bot 的下包坐标被采用', () => {
  const round = create({ combat: true, initialSide: 'defense' });
  const botPosition = { x: 1, y: 0, z: -1 };
  round.step(1, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: botPosition },
  });
  assert.deepEqual(round.getState().interaction, { kind: 'plant', progress: 1 / 3, side: 'attack' });
  round.step(2, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: botPosition },
  });
  assert.equal(round.getState().phase, 'planted');
  assert.deepEqual(round.getState().bomb, botPosition);
});

test('对抗模式忽略不合格的 opponent 输入', () => {
  const round = create({ combat: true, initialSide: 'defense' });
  round.step(3, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: { x: 0, y: 1, z: 0 } },
  });
  assert.equal(round.getState().phase, 'live');
  assert.equal(round.getState().interaction, null);
});

test('对抗模式禁止 takeDefense，下一回合与重开重置存活状态', () => {
  const round = create({ combat: true });
  assert.equal(round.takeDefense(), false);
  hold(round, 3);
  assert.equal(round.getState().phase, 'planted');
  assert.equal(round.takeDefense(), false);

  assert.equal(round.eliminate('defense'), true);
  assertEnded(round, 'attack', 'elimination', { attack: 1, defense: 0 });
  assert.equal(round.nextRound(), true);
  assert.equal(round.getState().phase, 'live');
  assert.deepEqual(round.getState().alive, { attack: true, defense: true });

  assert.equal(round.eliminate('attack'), true);
  assertEnded(round, 'defense', 'elimination', { attack: 1, defense: 1 });
  round.resetMatch();
  assert.deepEqual(round.getState().alive, { attack: true, defense: true });
  assert.equal(round.getState().round, 1);
  assert.deepEqual(round.getState().score, { attack: 0, defense: 0 });
});

test('对抗模式保留原超时优先的计时冲突规则', () => {
  const plantRace = create({ combat: true, roundSeconds: 3 });
  hold(plantRace, 3);
  assertEnded(plantRace, 'defense', 'round-timeout', { attack: 0, defense: 1 });

  const defuseRace = create({ combat: true, bombSeconds: 5 });
  hold(defuseRace, 3);
  defuseRace.step(5, {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  });
  assertEnded(defuseRace, 'attack', 'detonated', { attack: 1, defense: 0 });
});

test('玩家攻方时 bot 守方可持续解除：攻方中途淘汰保留进度且完成只结算一次', () => {
  const round = create({ combat: true });
  hold(round, 3);
  const botDefuse = {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  };
  round.step(2, botDefuse);
  assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.4, side: 'defense' });

  assert.equal(round.eliminate('attack'), true);
  assert.equal(round.getState().phase, 'planted');
  assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.4, side: 'defense' });

  round.step(2.5, botDefuse);
  assert.ok(Math.abs(round.getState().interaction.progress - 4.5 / 5) < 1e-9);
  round.step(0.5, botDefuse);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });

  // 结束后继续 step 不重复计分。
  round.step(10, botDefuse);
  assertEnded(round, 'defense', 'defused', { attack: 0, defense: 1 });
});

test('eliminate 不推进时钟：精确归零仍由下一次 step 按超时优先结算', () => {
  const round = create({ combat: true, bombSeconds: 5 });
  hold(round, 3);
  const botDefuse = {
    holding: true,
    grounded: true,
    position: center,
    opponent: { holding: true, grounded: true, position: center },
  };
  round.step(4, botDefuse);
  assert.equal(round.getState().timeLeft, 1);
  assert.ok(Math.abs(round.getState().interaction.progress - 0.8) < 1e-9);

  assert.equal(round.eliminate('attack'), true);
  // 淘汰只改存活标记，不动倒计时；剩余 1 秒的结算留给下一次 step。
  assert.equal(round.getState().timeLeft, 1);

  round.step(1, botDefuse);
  assertEnded(round, 'attack', 'detonated', { attack: 1, defense: 0 });
});

test('team roster 支持 B 点下包并保持位置快照与点位身份', () => {
  const round = createDefuseRound({ combat: true, sites: { A: site, B: { minX: 8, maxX: 12, minZ: 8, maxZ: 12 } }, roster: { attack: ['a1', 'a2'], defense: ['d1', 'd2'] } });
  const p = { x: 9, y: 0, z: 10 };
  round.step(3, { actors: [{ id: 'a1', holding: true, grounded: true, position: p, siteId: 'B' }] });
  assert.deepEqual(round.getState().bomb, { x: 9, y: 0, z: 10, siteId: 'B' });
  round.step(2, { actors: [{ id: 'd1', holding: true, grounded: true, position: p, siteId: 'B' }] });
  assert.deepEqual(round.getState().interaction, { kind: 'defuse', progress: 0.4, side: 'defense', actorId: 'd1', siteId: 'B' });
});

test('team rules wipe live side as a team; planted last attacker may still win on timer', () => {
  const live = createDefuseRound({ combat: true, site, roster: { attack: ['a1', 'a2'], defense: ['d1', 'd2'] } });
  assert.equal(live.eliminate('a1'), true);
  assert.deepEqual(live.getState().aliveCount, { attack: 1, defense: 2 });
  assert.equal(live.getState().phase, 'live');
  assert.equal(live.eliminate('a2'), true);
  assertEnded(live, 'defense', 'elimination', { attack: 0, defense: 1 });

  const planted = createDefuseRound({ combat: true, site, roster: { attack: ['a1'], defense: ['d1'] }, bombSeconds: 2 });
  planted.step(3, { actors: [{ id: 'a1', holding: true, grounded: true, position: center }] });
  assert.equal(planted.eliminate('a1'), true);
  assert.equal(planted.getState().phase, 'planted');
  planted.step(2);
  assertEnded(planted, 'attack', 'detonated', { attack: 1, defense: 0 });
});

test('team contention keeps current valid actor, identity switches and invalidation reset progress', () => {
  const round = createDefuseRound({ combat: true, site, roster: { attack: ['a1', 'a2'], defense: ['d1'] } });
  const actor = id => ({ id, holding: true, grounded: true, position: center });
  round.step(1, { actors: [actor('a1')] });
  round.step(1, { actors: [actor('a2'), actor('a1')] });
  assert.deepEqual(round.getState().interaction, { kind: 'plant', progress: 2 / 3, side: 'attack', actorId: 'a1', siteId: 'A' });
  round.step(1, { actors: [actor('a2')] });
  assert.equal(round.getState().interaction.progress, 1 / 3);
  assert.equal(round.cancelInteraction('a1'), false);
  assert.equal(round.cancelInteraction('a2'), true);
  round.step(1, { actors: [actor('a2')] });
  round.eliminate('a2');
  assert.equal(round.getState().interaction, null);
});

test('未传 siteId 时按坐标推断 B 点，solo 与 team 快照都保留点位', () => {
  const sites = { A: site, B: { minX: 8, maxX: 12, minZ: 8, maxZ: 12 } };
  const position = { x: 9, y: 0, z: 10 };
  const solo = createDefuseRound({ sites });
  solo.step(1, { holding: true, grounded: true, position });
  assert.deepEqual(solo.getState().interaction, { kind: 'plant', progress: 1 / 3, siteId: 'B' });
  solo.step(2, { holding: true, grounded: true, position });
  assert.equal(solo.getState().bomb.siteId, 'B');

  const team = createDefuseRound({
    combat: true,
    sites,
    roster: { attack: ['a1'], defense: ['d1'] },
  });
  team.step(1, { actors: [{ id: 'a1', holding: true, grounded: true, position }] });
  assert.deepEqual(team.getState().interaction, {
    kind: 'plant', progress: 1 / 3, side: 'attack', actorId: 'a1', siteId: 'B',
  });
  team.step(2, { actors: [{ id: 'a1', holding: true, grounded: true, position }] });
  assert.equal(team.getState().bomb.siteId, 'B');
});


