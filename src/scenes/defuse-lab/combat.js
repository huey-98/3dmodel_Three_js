import * as THREE from 'three';
import { LAB_GROUND_Y, LAB_SITE, LAB_SPAWNS } from './arena.js';
import { missShot, wallShot, enemyShot, pickShotTarget, WALL_OPTIONS } from '@shared/shotResult.js';

// 灰盒信标测试场的 1v1 战斗与训练机器人。
// 玩家使用共享枪械模块；这里只负责命中判定、生命值和机器人行为，不依赖 DOM。

export const LAB_COMBAT = {
  maxHp: 100,
  playerDamage: 34,
  botDamage: 15,
  weaponDamage: { rifle: 34, pistol: 34, knife: 100 },
  fireCooldown: 0.18,
  botInterval: 1.15,
  botReaction: 0.6,
  botSpeed: 2.6,
  botRange: 30,
  bodyRadius: 0.34,
  bodyHeight: 1.8,
};

const MAX_HP = LAB_COMBAT.maxHp;
const PLAYER_DAMAGE = LAB_COMBAT.playerDamage;
const WEAPON_DAMAGE = LAB_COMBAT.weaponDamage;
const BOT_DAMAGE = LAB_COMBAT.botDamage;
const FIRE_COOLDOWN = LAB_COMBAT.fireCooldown;
const BOT_INTERVAL = LAB_COMBAT.botInterval;
const BOT_REACTION = LAB_COMBAT.botReaction;
const BOT_SPEED = LAB_COMBAT.botSpeed;
const BOT_RANGE = LAB_COMBAT.botRange;
const BODY_RADIUS = LAB_COMBAT.bodyRadius;
const BODY_HEIGHT = LAB_COMBAT.bodyHeight;
const BOT_EYE = 1.5;
const PLAYER_CHEST = 1.25;
const SHOT_RANGE = 48;
const BOT_SPREAD = 0.055;
const FLASH_TIME = 0.22;
const FEEDBACK_TIME = 1.1;
const MAX_STEP = 0.05;
const TRACER_LIFE = 0.1;
const WALL_EPSILON = 1e-6;
const PLAYER_TRACER = 0x9df5d8;
const BOT_TRACER = { attack: 0xffb066, defense: 0x9fb7ff };

const SIDE_COLOR = { attack: 0xc28d65, defense: 0x718fce };

// 手工路线节点。只覆盖从攻方出生点到 A 点的两条通路中靠 +Z 侧的一条；
// 节点都在空地中心，机器人用 axis-separated 滑动处理贴墙，不引入导航库。
const ATTACK_ROUTE = [
  { x: -9.5, z: 3.0 },
  { x: -3.0, z: 6.5 },
  { x: 4.0, z: 6.5 },
  { x: 8.5, z: 5.0 },
];
const SITE_TARGET = { x: 8.5, z: 0.0 };
const DEFENSE_GUARD = { x: 8.5, z: -4.8 };

const tmpEye = new THREE.Vector3();
const tmpTarget = new THREE.Vector3();
const tmpDir = new THREE.Vector3();
const tmpEnd = new THREE.Vector3();
const tmpMid = new THREE.Vector3();
const tmpBeamDir = new THREE.Vector3();
const BEAM_AXIS = new THREE.Vector3(0, 0, 1);

function rayAabbDistance(origin, direction, minX, maxX, minY, maxY, minZ, maxZ, maxDistance) {
  let tMin = 0;
  let tMax = maxDistance;
  const axes = [
    [origin.x, direction.x, minX, maxX],
    [origin.y, direction.y, minY, maxY],
    [origin.z, direction.z, minZ, maxZ],
  ];
  for (const [o, d, min, max] of axes) {
    if (Math.abs(d) < 1e-9) {
      if (o < min || o > max) return null;
      continue;
    }
    let t1 = (min - o) / d;
    let t2 = (max - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tMin) tMin = t1;
    if (t2 < tMax) tMax = t2;
    if (tMin > tMax) return null;
  }
  return tMin;
}

function buildBotVisual(side) {
  const accent = SIDE_COLOR[side] ?? SIDE_COLOR.attack;
  const group = new THREE.Group();
  group.name = `defuse-lab-bot-${side}`;

  const materials = {
    shell: new THREE.MeshStandardMaterial({
      color: 0x4a5560,
      roughness: 0.42,
      metalness: 0.68,
      emissive: 0xff3b30,
      emissiveIntensity: 0,
    }),
    dark: new THREE.MeshStandardMaterial({
      color: 0x252c33,
      roughness: 0.55,
      metalness: 0.55,
      emissive: 0xff3b30,
      emissiveIntensity: 0,
    }),
    accent: new THREE.MeshStandardMaterial({
      color: accent,
      roughness: 0.4,
      metalness: 0.35,
      emissive: accent,
      emissiveIntensity: 0.35,
    }),
    eye: new THREE.MeshStandardMaterial({
      color: 0xf6fbff,
      roughness: 0.2,
      metalness: 0.1,
      emissive: accent,
      emissiveIntensity: 1.3,
    }),
  };

  function add(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }

  for (const sideSign of [-1, 1]) {
    add(new THREE.BoxGeometry(0.18, 0.62, 0.2), materials.dark, sideSign * 0.16, 0.42, 0);
    add(new THREE.BoxGeometry(0.22, 0.12, 0.32), materials.dark, sideSign * 0.16, 0.06, 0.05);
    add(new THREE.BoxGeometry(0.2, 0.1, 0.22), materials.accent, sideSign * 0.16, 0.74, 0);
  }
  add(new THREE.BoxGeometry(0.5, 0.62, 0.34), materials.shell, 0, 1.05, 0);
  add(new THREE.BoxGeometry(0.38, 0.3, 0.06), materials.accent, 0, 1.12, 0.19);
  for (const sideSign of [-1, 1]) {
    add(new THREE.BoxGeometry(0.16, 0.22, 0.26), materials.dark, sideSign * 0.33, 1.3, 0);
  }
  const head = add(new THREE.BoxGeometry(0.3, 0.26, 0.3), materials.shell, 0, 1.62, 0);
  add(new THREE.BoxGeometry(0.22, 0.07, 0.03), materials.eye, 0, 1.64, 0.16);
  add(new THREE.BoxGeometry(0.1, 0.1, 0.22), materials.dark, 0.22, 1.18, 0.2);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.4, 0.46, 32),
    new THREE.MeshBasicMaterial({
      color: accent,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.012;
  group.add(ring);

  return {
    group,
    materials,
    head,
    ring,
    flashMaterials: [materials.shell, materials.dark],
  };
}

export function createLabCombat({ scene, arena, defuseRadius = 1.65 }) {
  if (!scene || !arena || typeof arena.canOccupy !== 'function' || typeof arena.traceDistance !== 'function') {
    throw new TypeError('createLabCombat 需要 scene，以及带 canOccupy / traceDistance 的 arena');
  }

  let enabled = true;
  let playerSide = 'attack';
  let opponentSide = 'defense';
  let playerHp = MAX_HP;
  let botHp = MAX_HP;
  let botAlive = true;
  let feedback = '';
  let feedbackTimer = 0;
  let fireCd = 0;
  let botInterval = 0.35;
  let reactionLeft = BOT_REACTION;
  let flash = 0;
  let elapsed = 0;
  let deathTimer = 0;
  let holding = false;
  let routeIndex = 0;
  let stuckTimer = 0;
  let lastState = null;
  let visual = null;
  let muzzlePulse = 0;
  const eliminated = { attack: false, defense: false };
  const botPos = new THREE.Vector3();
  const playerPos = new THREE.Vector3();
  const effects = [];

  function createVisual() {
    if (visual) {
      visual.group.removeFromParent();
      visual.group.traverse((object) => {
        if (object.isMesh) {
          object.geometry.dispose();
          if (object.material && object.material.dispose) object.material.dispose();
        }
      });
    }
    visual = buildBotVisual(opponentSide);
    scene.add(visual.group);
    visual.group.visible = enabled;
  }

  function setFeedback(text, time = FEEDBACK_TIME) {
    feedback = text;
    feedbackTimer = time;
  }

  // 抽象的脉冲束：无论命中、打墙还是打空都画一条，短暂淡出，避免玩家以为没开火。
  function spawnTracer(from, to, color) {
    const length = from.distanceTo(to);
    if (!(length > 0.05)) return;
    const geometry = new THREE.BoxGeometry(0.05, 0.05, length);
    const material = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(geometry, material);
    beam.frustumCulled = false;
    tmpMid.copy(from).add(to).multiplyScalar(0.5);
    beam.position.copy(tmpMid);
    tmpBeamDir.copy(to).sub(from).normalize();
    beam.quaternion.setFromUnitVectors(BEAM_AXIS, tmpBeamDir);
    scene.add(beam);
    effects.push({ mesh: beam, life: TRACER_LIFE, maxLife: TRACER_LIFE });
  }

  function updateEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i -= 1) {
      const effect = effects[i];
      effect.life -= dt;
      if (effect.life <= 0) {
        effect.mesh.removeFromParent();
        effect.mesh.geometry.dispose();
        effect.mesh.material.dispose();
        effects.splice(i, 1);
      } else {
        effect.mesh.material.opacity = 0.95 * (effect.life / effect.maxLife);
      }
    }
  }

  function clearEffects() {
    for (const effect of effects) {
      effect.mesh.removeFromParent();
      effect.mesh.geometry.dispose();
      effect.mesh.material.dispose();
    }
    effects.length = 0;
  }

  function faceToward(x, z, dt, rate = 9) {
    const want = Math.atan2(x - botPos.x, z - botPos.z);
    let diff = want - visual.group.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    visual.group.rotation.y += diff * Math.min(1, dt * rate);
  }

  function insideSite(x, z) {
    return x >= LAB_SITE.minX && x <= LAB_SITE.maxX && z >= LAB_SITE.minZ && z <= LAB_SITE.maxZ;
  }

  function stepToward(target, dt, stopDistance = 0.25) {
    const dx = target.x - botPos.x;
    const dz = target.z - botPos.z;
    const distance = Math.hypot(dx, dz);
    if (distance <= stopDistance) return false;
    const step = Math.min(BOT_SPEED * dt, distance - stopDistance);
    if (step <= 0) return false;
    const nx = (dx / distance) * step;
    const nz = (dz / distance) * step;
    let moved = false;
    if (arena.canOccupy(botPos.x + nx, botPos.z + nz, BODY_RADIUS)) {
      botPos.x += nx;
      botPos.z += nz;
      moved = true;
    } else {
      if (arena.canOccupy(botPos.x + nx, botPos.z, BODY_RADIUS)) {
        botPos.x += nx;
        moved = true;
      }
      if (arena.canOccupy(botPos.x, botPos.z + nz, BODY_RADIUS)) {
        botPos.z += nz;
        moved = true;
      }
    }
    if (moved) faceToward(target.x, target.z, dt, 10);
    return moved;
  }

  function nextAttackWaypoint() {
    while (routeIndex < ATTACK_ROUTE.length) {
      const waypoint = ATTACK_ROUTE[routeIndex];
      if (Math.hypot(waypoint.x - botPos.x, waypoint.z - botPos.z) <= 0.7) {
        routeIndex += 1;
        continue;
      }
      return waypoint;
    }
    return SITE_TARGET;
  }

  function updateBotObjective(dt, state) {
    holding = false;

    if (opponentSide === 'attack') {
      if (state.phase !== 'live') return; // 放置后留在原地看守，不再跑动。
      if (insideSite(botPos.x, botPos.z)) {
        holding = true;
        return;
      }
      const moved = stepToward(nextAttackWaypoint(), dt, 0.25);
      if (moved) {
        stuckTimer = 0;
      } else {
        stuckTimer += dt;
        // 贴角卡住时跳过当前节点，下一帧继续往 A 点走，避免原地磨墙。
        if (stuckTimer > 1.2) {
          routeIndex += 1;
          stuckTimer = 0;
        }
      }
      return;
    }

    if (state.phase === 'live') {
      stepToward(DEFENSE_GUARD, dt, 0.3);
      return;
    }

    if (state.phase === 'planted' && state.bomb) {
      const bomb = state.bomb;
      const distance = Math.hypot(botPos.x - bomb.x, botPos.z - bomb.z);
      if (distance <= defuseRadius - 0.05) {
        holding = true;
        faceToward(bomb.x, bomb.z, dt, 10);
        return;
      }
      stepToward(bomb, dt, Math.max(0.2, defuseRadius - 0.35));
    }
  }

  function botEye(out) {
    return out.set(botPos.x, botPos.y + BOT_EYE, botPos.z);
  }

  function playerChest(out) {
    return out.set(playerPos.x, playerPos.y + PLAYER_CHEST, playerPos.z);
  }

  function botSeesPlayer() {
    const eye = botEye(tmpEye);
    const target = playerChest(tmpTarget);
    const direction = tmpDir.copy(target).sub(eye);
    const distance = direction.length();
    if (distance > BOT_RANGE) return false;
    if (distance < 1e-4) return true;
    direction.normalize();
    return arena.traceDistance(eye, direction, distance) >= distance - 0.05;
  }

  function botShoot() {
    const eye = botEye(tmpEye);
    const target = playerChest(tmpTarget);
    const direction = tmpDir.copy(target).sub(eye);
    const range = direction.length() + 2;
    direction.normalize();
    direction.x += (Math.random() * 2 - 1) * BOT_SPREAD;
    direction.y += (Math.random() * 2 - 1) * BOT_SPREAD * 0.6;
    direction.z += (Math.random() * 2 - 1) * BOT_SPREAD;
    direction.normalize();

    const wall = arena.traceDistance(eye, direction, range);
    const hit = rayAabbDistance(
      eye,
      direction,
      playerPos.x - BODY_RADIUS,
      playerPos.x + BODY_RADIUS,
      playerPos.y,
      playerPos.y + BODY_HEIGHT,
      playerPos.z - BODY_RADIUS,
      playerPos.z + BODY_RADIUS,
      range,
    );
    // 墙与目标等距时墙优先，避免贴墙的玩家被隔墙击中。
    const targetHit = hit !== null && hit + WALL_EPSILON < wall;
    tmpEnd.copy(eye).addScaledVector(direction, targetHit ? hit : wall);
    spawnTracer(eye, tmpEnd, BOT_TRACER[opponentSide] ?? 0xffffff);
    muzzlePulse = 0.12;
    if (!targetHit) return null;
    return damagePlayer(BOT_DAMAGE);
  }

  function updateCombat(dt, state) {
    if (playerHp <= 0 || !botAlive) return null;
    if (state?.alive && state.alive[playerSide] === false) return null;
    if (!botSeesPlayer()) {
      reactionLeft = BOT_REACTION;
      botInterval = Math.max(botInterval, 0.35);
      return null;
    }
    faceToward(playerPos.x, playerPos.z, dt, 9);
    reactionLeft = Math.max(0, reactionLeft - dt);
    if (reactionLeft > 0) return null;
    botInterval -= dt;
    if (botInterval > 0) return null;
    botInterval = BOT_INTERVAL;
    return botShoot();
  }

  function damageBot(amount) {
    if (!botAlive) return null;
    botHp = Math.max(0, botHp - amount);
    flash = FLASH_TIME;
    if (botHp > 0) {
      setFeedback('命中');
      return null;
    }
    botAlive = false;
    holding = false;
    deathTimer = 0;
    setFeedback('击倒对手');
    if (!eliminated[opponentSide]) {
      eliminated[opponentSide] = true;
      return { eliminated: opponentSide };
    }
    return null;
  }

  function damagePlayer(amount) {
    if (playerHp <= 0) return null;
    playerHp = Math.max(0, playerHp - amount);
    if (playerHp > 0) {
      setFeedback('受击');
      return null;
    }
    setFeedback('你已倒下');
    if (!eliminated[playerSide]) {
      eliminated[playerSide] = true;
      return { eliminated: playerSide };
    }
    return null;
  }

  function updateVisual() {
    const bob = botAlive ? Math.sin(elapsed * 2.2) * 0.012 : 0;
    visual.group.position.set(botPos.x, botPos.y + bob, botPos.z);
    visual.head.position.y = 1.62 + bob * 0.5;
    visual.materials.eye.emissiveIntensity = botAlive
      ? 1.15 + Math.sin(elapsed * 4) * 0.35 + muzzlePulse * 8
      : 0;
    visual.ring.material.opacity = botAlive
      ? 0.32 + 0.18 * (0.5 + 0.5 * Math.sin(elapsed * 3))
      : 0;
    const flashRatio = flash > 0 ? flash / FLASH_TIME : 0;
    for (const material of visual.flashMaterials) material.emissiveIntensity = flashRatio * 1.4;
    if (!botAlive) {
      visual.group.rotation.z = Math.min(Math.PI / 2, deathTimer * 4.5);
      if (deathTimer > 1.8) visual.group.visible = false;
    }
  }

  function reset(side) {
    playerSide = side === 'defense' ? 'defense' : 'attack';
    opponentSide = playerSide === 'attack' ? 'defense' : 'attack';
    playerHp = MAX_HP;
    botHp = MAX_HP;
    botAlive = true;
    feedback = '';
    feedbackTimer = 0;
    fireCd = 0;
    botInterval = 0.35;
    reactionLeft = BOT_REACTION;
    flash = 0;
    elapsed = 0;
    deathTimer = 0;
    muzzlePulse = 0;
    holding = false;
    routeIndex = 0;
    stuckTimer = 0;
    lastState = null;
    eliminated.attack = false;
    eliminated.defense = false;
    clearEffects();

    const botSpawn = LAB_SPAWNS[opponentSide];
    botPos.set(botSpawn.x, botSpawn.y, botSpawn.z);
    const playerSpawn = LAB_SPAWNS[playerSide];
    playerPos.set(playerSpawn.x, playerSpawn.y, playerSpawn.z);

    createVisual();
    visual.group.position.copy(botPos);
    visual.group.rotation.set(0, botSpawn.yaw, 0);
    visual.group.visible = enabled;
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    if (!enabled) {
      holding = false;
      clearEffects();
    }
    if (visual) visual.group.visible = enabled && botAlive;
  }

  function update(dt, { state = null, playerPosition = null, allowCombat = false } = {}) {
    const step = THREE.MathUtils.clamp(Number(dt) || 0, 0, MAX_STEP);
    if (state) lastState = state;
    if (playerPosition) {
      playerPos.set(playerPosition.x ?? 0, playerPosition.y ?? 0, playerPosition.z ?? 0);
    }

    if (fireCd > 0) fireCd = Math.max(0, fireCd - step);
    if (feedbackTimer > 0) {
      feedbackTimer = Math.max(0, feedbackTimer - step);
      if (feedbackTimer === 0) feedback = '';
    }
    if (flash > 0) flash = Math.max(0, flash - step);
    if (muzzlePulse > 0) muzzlePulse = Math.max(0, muzzlePulse - step);
    updateEffects(step);
    elapsed += step;

    if (!enabled) {
      holding = false;
      visual.group.visible = false;
      return null;
    }

    if (!botAlive) {
      deathTimer += step;
      updateVisual();
      return null;
    }

    visual.group.visible = true;

    const current = state || lastState;
    if (!current || current.phase === 'ended' || current.matchOver) {
      holding = false;
      clearEffects();
      updateVisual();
      return null;
    }

    if (!allowCombat) {
      holding = false;
      clearEffects();
      updateVisual();
      return null;
    }

    updateBotObjective(step, current);
    updateVisual();
    return updateCombat(step, current);
  }

  // direction 由页面从相机取得；这里会归一化，避免非单位向量把射程算错。
  // 无论命中、打墙还是打空都会生成一条短暂脉冲束；墙与目标等距时墙优先。
  function fire(origin, direction, state) {
    if (!enabled || !botAlive || playerHp <= 0) return null;
    if (fireCd > 0) return null;
    if (!state || state.matchOver) return null;
    if (state.phase !== 'live' && state.phase !== 'planted') return null;
    if (state.alive) {
      if (state.alive[playerSide] === false) return null;
      if (state.alive[opponentSide] === false) return null;
    }
    if (!origin || !direction) return null;
    const { x: ox, y: oy, z: oz } = origin;
    const { x: dx, y: dy, z: dz } = direction;
    if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite)) return null;

    const shotDir = tmpDir.set(dx, dy, dz);
    if (shotDir.lengthSq() < 1e-8) return null;
    shotDir.normalize();
    fireCd = FIRE_COOLDOWN;

    const wall = arena.traceDistance(origin, shotDir, SHOT_RANGE);
    const hit = rayAabbDistance(
      origin,
      shotDir,
      botPos.x - BODY_RADIUS,
      botPos.x + BODY_RADIUS,
      botPos.y,
      botPos.y + BODY_HEIGHT,
      botPos.z - BODY_RADIUS,
      botPos.z + BODY_RADIUS,
      SHOT_RANGE,
    );
    const targetHit = hit !== null && hit + WALL_EPSILON < wall;
    tmpEnd.copy(origin).addScaledVector(shotDir, targetHit ? hit : wall);
    spawnTracer(origin, tmpEnd, PLAYER_TRACER);
    if (!targetHit) return null;
    return damageBot(PLAYER_DAMAGE);
  }

  // 共享枪械模块的 onShot 走这里：地图与机器人各查一次，返回 miss/wall/enemy 三态，
  // 不在这里画玩家弹道，近景枪模和枪口特效由 createCarbine 负责。
  function resolveShot({ weapon = 'rifle', origin, direction, reach = SHOT_RANGE, state = null }) {
    if (!enabled || !botAlive || playerHp <= 0) return missShot();
    if (!state || state.matchOver) return missShot();
    if (state.phase !== 'live' && state.phase !== 'planted') return missShot();
    if (state.alive && (state.alive[playerSide] === false || state.alive[opponentSide] === false)) {
      return missShot();
    }
    if (!origin || !direction) return missShot();
    const { x: ox, y: oy, z: oz } = origin;
    const { x: dx, y: dy, z: dz } = direction;
    if (![ox, oy, oz, dx, dy, dz].every(Number.isFinite)) return missShot();

    const shotDir = tmpDir.set(dx, dy, dz);
    if (shotDir.lengthSq() < 1e-8) return missShot();
    shotDir.normalize();

    const pick = pickShotTarget({
      traceWorld: arena.traceWorld,
      pickTarget: (from, dir, maxDistance) => {
        const distance = rayAabbDistance(
          from,
          dir,
          botPos.x - BODY_RADIUS,
          botPos.x + BODY_RADIUS,
          botPos.y,
          botPos.y + BODY_HEIGHT,
          botPos.z - BODY_RADIUS,
          botPos.z + BODY_RADIUS,
          maxDistance,
        );
        if (distance === null) return null;
        return {
          distance,
          point: new THREE.Vector3(from.x, from.y, from.z).addScaledVector(dir, distance),
        };
      },
      origin,
      direction: shotDir,
      reach,
      options: WALL_OPTIONS,
    });

    if (pick.kind === 'enemy') {
      const damage = WEAPON_DAMAGE[weapon] ?? PLAYER_DAMAGE;
      const eliminated = damageBot(damage);
      const shot = enemyShot(
        { point: pick.target.point, normal: shotDir.clone().negate() },
        { killed: Boolean(eliminated), damage },
      );
      shot.eliminated = eliminated ? eliminated.eliminated : null;
      return shot;
    }
    if (pick.kind === 'wall') return wallShot(pick.wall);
    return missShot();
  }

  function getState() {
    return { playerHp, botHp, maxHp: MAX_HP, feedback };
  }

  // 页面把这份输入交给对手阵营的规则推进；position 是脚底，不是相机。
  function getOpponentInput() {
    return {
      holding: Boolean(enabled && botAlive && holding),
      grounded: Boolean(botAlive),
      position: { x: botPos.x, y: botPos.y, z: botPos.z },
    };
  }

  reset('attack');

  return {
    reset,
    setEnabled,
    update,
    fire,
    resolveShot,
    getState,
    getOpponentInput,
  };
}
