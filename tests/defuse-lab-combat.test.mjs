import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from 'three';

// Resolve the scene's Vite alias in Node's built-in test runner.
const shared = new URL('../src/shared/', import.meta.url).href;
register(`data:text/javascript,${encodeURIComponent(`
  export function resolve(specifier, context, nextResolve) {
    const mapped = specifier.startsWith('@shared/')
      ? new URL(specifier.slice(8), ${JSON.stringify(shared)}).href
      : specifier;
    return nextResolve(mapped);
  }
`)}`, import.meta.url);

const {
  createLabArena,
  LAB_GROUND_Y,
  LAB_SITES,
  LAB_TEAM_SPAWNS,
} = await import('../src/scenes/defuse-lab/arena.js');
const { createLabCombat, LAB_COMBAT } = await import('../src/scenes/defuse-lab/combat.js');
const { createDefuseRound } = await import('../src/shared/defuse/createDefuseRound.js');

const LIVE = { phase: 'live', matchOver: false };
const TEAM_IDS = {
  attack: ['attack-1', 'attack-2', 'attack-3'],
  defense: ['defense-1', 'defense-2', 'defense-3'],
};

function setup({ quietBotSight = false } = {}) {
  const scene = new THREE.Scene();
  const arena = createLabArena(scene);
  scene.updateMatrixWorld(true);
  if (quietBotSight) {
    // Keep navigation and player shot traces intact, but prevent AI from
    // acquiring targets during objective-only rule simulations.
    arena.traceDistance = () => 0;
  }
  return { scene, arena, combat: createLabCombat({ scene, arena }) };
}

function actorsBySide(combat, side) {
  return combat.getState().actors.filter((actor) => actor.side === side);
}

function runRound({ playerSide, quietBotSight = true, maxFrames = 1600, stopAtPlanted = false }) {
  const { combat } = setup({ quietBotSight });
  combat.reset(playerSide);
  const rules = createDefuseRound({
    sites: LAB_SITES,
    groundY: LAB_GROUND_Y,
    roster: TEAM_IDS,
    combat: true,
    initialSide: playerSide,
  });

  for (let frame = 0; frame < maxFrames && rules.getState().phase !== 'ended'; frame += 1) {
    const team = combat.getState();
    const human = team.actors.find(({ id }) => id === team.controlledId);
    const humanInput = {
      id: human.id,
      holding: false,
      grounded: true,
      position: human.position,
    };
    rules.step(0.05, {
      actors: [humanInput, ...combat.getInteractionInputs()],
    });
    const eliminated = combat.update(0.05, { state: rules.getState(), allowCombat: true });
    if (eliminated) rules.eliminate(eliminated);
    if (stopAtPlanted && rules.getState().phase === 'planted') break;
  }

  return { combat, rules };
}

function withFixedAim(run) {
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    return run();
  } finally {
    Math.random = originalRandom;
  }
}

test('reset creates six actors and initially controls the chosen side’s first slot', () => {
  const { combat } = setup();
  combat.reset('defense');

  const state = combat.getState();
  assert.equal(state.controlledId, 'defense-1');
  assert.equal(state.actors.length, 6);
  for (const side of ['attack', 'defense']) {
    for (let slot = 1; slot <= 3; slot += 1) {
      const actor = state.actors.find(({ id }) => id === `${side}-${slot}`);
      const spawn = LAB_TEAM_SPAWNS[side][slot - 1];
      assert.equal(actor.hp, 100);
      assert.deepEqual(actor.position, { x: spawn.x, y: spawn.y, z: spawn.z });
    }
  }
});

test('enemy slot one acts as an AI on either player side; defenders get distinct A/B roles', () => {
  const { combat } = setup();

  combat.reset('attack');
  combat.update(0.05, { state: LIVE, allowCombat: true });
  assert.ok(combat.getInteractionInputs().some(({ id }) => id === 'defense-1'));
  const defenseRoles = actorsBySide(combat, 'defense').map(({ role }) => role);
  assert.ok(defenseRoles.includes('guard-a'));
  assert.ok(defenseRoles.includes('guard-b'));
  assert.equal(new Set(defenseRoles).size, 3, 'the defense squad should occupy three separate guard roles');

  combat.reset('defense');
  combat.update(0.05, { state: LIVE, allowCombat: true });
  assert.equal(combat.getState().actors.find(({ id }) => id === 'attack-1').role, 'carrier');
  assert.ok(combat.getInteractionInputs().some(({ id }) => id === 'attack-1'));
});

test('attack bots advance along routes and expose one carrier input at the selected site', () => {
  const { combat } = setup({ quietBotSight: true });
  combat.reset('attack');
  const initial = actorsBySide(combat, 'attack').map(({ position }) => ({ ...position }));

  for (let frame = 0; frame < 900; frame += 1) {
    combat.update(0.05, { state: LIVE, allowCombat: true });
    const carrier = actorsBySide(combat, 'attack').find(({ role }) => role === 'carrier');
    if (carrier?.holding) break;
  }

  const attackers = actorsBySide(combat, 'attack');
  assert.ok(attackers.some((actor, index) =>
    Math.hypot(actor.position.x - initial[index].x, actor.position.z - initial[index].z) > 8,
  ), 'at least one attacker should make substantial route progress');
  const carrier = attackers.find(({ role }) => role === 'carrier');
  assert.ok(carrier, 'an AI attacker should carry when the human occupies slot one');
  assert.ok(Object.values(LAB_SITES).some((site) =>
    carrier.position.x >= site.minX && carrier.position.x <= site.maxX
      && carrier.position.z >= site.minZ && carrier.position.z <= site.maxZ,
  ));
  assert.ok(combat.getInteractionInputs().some(({ id, holding }) => id === carrier.id && holding));
});

test('attack bots split between the west site door and the middle gate on either site call', () => {
  const { combat } = setup({ quietBotSight: true });
  for (const [round, siteZ] of [[1, -12], [2, 12]]) {
    combat.reset('defense');
    const throughMiddle = new Set();
    const throughSiteDoor = new Set();
    for (let frame = 0; frame < 300; frame += 1) {
      combat.update(0.05, { state: { ...LIVE, round }, allowCombat: true });
      for (const { id, position } of actorsBySide(combat, 'attack')) {
        if (Math.abs(position.x + 8.5) > 0.3) continue;
        if (Math.abs(position.z) < 2.1) throughMiddle.add(id);
        if (Math.abs(position.z - siteZ) < 1.6) throughSiteDoor.add(id);
      }
    }
    const carrier = actorsBySide(combat, 'attack').find(({ role }) => role === 'carrier');
    assert.ok(carrier.holding, 'the carrier reaches the selected site');
    assert.ok(throughSiteDoor.has(carrier.id), 'the carrier uses the west site door');
    assert.equal(throughMiddle.size, 1, 'one attacker splits through middle');
    assert.ok(!throughMiddle.has(carrier.id), 'the middle approach is used by the support bot');
  }
});

test('actual round rules accept the AI teammate’s plant for an attacking player', () => {
  const { rules } = runRound({ playerSide: 'attack', stopAtPlanted: true });
  assert.equal(rules.getState().phase, 'planted', JSON.stringify(rules.getState()));
  assert.ok(['A', 'B'].includes(rules.getState().bomb.siteId));
});

test('actual round rules let an AI defender defuse while a defender player is controlled', () => {
  const { rules } = withFixedAim(() => runRound({ playerSide: 'defense' }));
  assert.equal(rules.getState().phase, 'ended');
  assert.equal(rules.getState().reason, 'defused', JSON.stringify(rules.getState()));
  assert.equal(rules.getState().winner, 'defense');
});

test('a CT bot can reach a planted signal from the CT base with time to defuse', () => {
  for (const [siteId, bounds] of Object.entries(LAB_SITES)) {
    const { combat } = setup({ quietBotSight: true });
    const bomb = { x: (bounds.minX + bounds.maxX) / 2, y: 0, z: (bounds.minZ + bounds.maxZ) / 2, siteId };
    const state = { phase: 'planted', bomb };
    let holding = false;
    for (let frame = 0; frame < 300 && !holding; frame++) {
      combat.update(0.05, { state, allowCombat: true });
      holding = combat.getInteractionInputs().some(({ id, holding }) => id.startsWith('defense-') && holding);
    }
    assert.ok(holding, `CT reaches ${siteId} within the 15-second travel budget`);
  }
});

test('player shots hit the closest opposing actor and report its ID on elimination', () => {
  const { combat } = setup();
  combat.reset('attack');
  const spawn = LAB_TEAM_SPAWNS.defense[0];
  const position = { x: spawn.x, y: spawn.y, z: spawn.z - 3 };
  combat.syncPlayer({ position, yaw: 0 });
  const origin = { ...position, y: 1.25 };
  let shot;
  for (let hit = 0; hit < 3; hit += 1) {
    shot = combat.resolveShot({
      weapon: 'rifle', origin, direction: { x: 0, y: 0, z: 1 }, reach: 8, state: LIVE,
    });
  }

  assert.equal(shot.kind, 'enemy');
  assert.equal(shot.damage, LAB_COMBAT.weaponDamage.rifle);
  assert.equal(shot.eliminated, 'defense-1');
  assert.equal(combat.getState().actors.find(({ id }) => id === 'defense-1').hp, 0);
  assert.equal(combat.getState().actors.find(({ id }) => id === 'defense-2').hp, 100);
});

test('central cover blocks shots; a nearer friendly actor blocks a clear lane', () => {
  const { combat } = setup();
  combat.reset('attack');

  combat.syncPlayer({ position: { x: -15, y: 0, z: 5 } });
  const throughWall = combat.resolveShot({
    origin: { x: -15, y: 1.25, z: 5 },
    direction: { x: 1, y: 0, z: 0 },
    reach: 48,
    state: LIVE,
  });
  assert.equal(throughWall.kind, 'wall');

  const middleSpawn = LAB_TEAM_SPAWNS.attack[1];
  const behindTeammate = { x: middleSpawn.x - 2, y: middleSpawn.y, z: middleSpawn.z };
  combat.syncPlayer({ position: behindTeammate });
  const throughTeammate = combat.resolveShot({
    origin: { ...behindTeammate, y: 1.25 },
    direction: { x: 1, y: 0, z: 0 },
    reach: 48,
    state: LIVE,
  });
  assert.equal(throughTeammate.kind, 'miss');
});

test('spectated bots continue acting; takeover preserves the living teammate state', () => {
  const { combat, arena } = setup();
  // Give the bots a clear sight lane and deterministic aim so the controlled
  // actor can be eliminated without depending on arena cover or random spread.
  arena.traceWorld = () => null;
  arena.traceDistance = (_origin, _direction, distance) => distance;
  combat.reset('attack');
  combat.syncPlayer({ position: { x: 16, y: 0, z: -7 } });
  const teammateBefore = combat.getState().actors.find(({ id }) => id === 'attack-2');
  assert.equal(combat.takeControl('attack-2'), false, 'a living controlled actor cannot switch slots');
  combat.setViewActor('attack-2');

  let controlled = combat.getState().actors.find(({ id }) => id === 'attack-1');
  for (let frame = 0; frame < 2400 && controlled.alive; frame += 1) {
    withFixedAim(() => combat.update(0.05, { state: LIVE, allowCombat: true }));
    controlled = combat.getState().actors.find(({ id }) => id === 'attack-1');
  }
  assert.equal(controlled.alive, false, 'the opponents should eliminate the controlled actor');
  const spectated = combat.getState().actors.find(({ id }) => id === 'attack-2');
  assert.ok(
    Math.hypot(spectated.position.x - teammateBefore.position.x, spectated.position.z - teammateBefore.position.z) > 1,
    'the viewed teammate should remain autonomous before takeover',
  );
  const exactState = { position: { ...spectated.position }, hp: spectated.hp };
  assert.equal(combat.takeControl('attack-2'), true);
  const state = combat.getState();
  assert.equal(state.controlledId, 'attack-2');
  assert.deepEqual(state.actors.find(({ id }) => id === 'attack-2').position, exactState.position);
  assert.equal(state.actors.find(({ id }) => id === 'attack-2').hp, exactState.hp);
});

test('movement clamps long frame deltas to the bot speed budget', () => {
  const { combat } = setup({ quietBotSight: true });
  combat.reset('attack');
  const before = combat.getState().actors.find(({ id }) => id === 'attack-2').position;

  combat.update(8, { state: LIVE, allowCombat: true });

  const after = combat.getState().actors.find(({ id }) => id === 'attack-2').position;
  assert.ok(Math.hypot(after.x - before.x, after.z - before.z) <= LAB_COMBAT.botSpeed * 0.05 + 0.01);
});

test('bot tracer meshes and materials are pooled across shots and round resets', () => {
  const { scene, arena, combat } = setup();
  arena.traceWorld = () => null;
  arena.traceDistance = (_origin, _direction, distance) => distance;
  combat.reset('attack');
  combat.syncPlayer({ position: { x: 16, y: 0, z: -7 } });

  const tracers = new Set();
  const disposeCounts = new Map();
  const isTracer = (obj) => obj.isMesh && obj.geometry?.parameters?.width === 0.035
    && obj.material?.blending === THREE.AdditiveBlending;
  for (let step = 0; step < 800; step++) {
    withFixedAim(() => combat.update(0.05, { state: LIVE, allowCombat: true }));
    if (step % 120 === 119) combat.reset('attack');
    for (const obj of scene.children) {
      if (!isTracer(obj) || tracers.has(obj)) continue;
      tracers.add(obj);
      disposeCounts.set(obj, 0);
      obj.material.addEventListener('dispose', () => disposeCounts.set(obj, disposeCounts.get(obj) + 1));
    }
  }
  for (let step = 0; step < 5; step++) combat.update(0.05, { state: LIVE, allowCombat: false });
  assert.ok(tracers.size > 0, 'bots spawned tracer meshes');
  assert.ok(tracers.size <= 20, `tracer pool stayed bounded (${tracers.size})`);
  for (const [mesh, count] of disposeCounts) assert.equal(count, 0, `pooled tracer material not disposed (${count})`);
});
