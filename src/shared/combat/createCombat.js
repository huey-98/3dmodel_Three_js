import * as THREE from 'three';
import { spawnEnemy } from './enemy.js';
import { createCombatEffects } from './effects.js';
import { createCombatAudio } from './audio.js';
import { createCombatHudDom } from './hudDom.js';
import { buildWaveQueue, waveTuning } from './wavePlan.js';
import { scheduleIdlePrewarm } from '../shaderPrewarm.js';
import {
  enemyShot, missShot, pickShotTarget, wallShot,
} from '../shotResult.js';

// 波次防守。地图只通过 arena / profile 接入，武器只通过 player 回调接入：
// 这个模块不 import 任何场景，也不 import 武器模块。

const MAX_ALIVE = 5;
const WAVE_BREAK = 6;
const RESPAWN_DELAY = 3;
const ARMOR_MAX = 100;
const HP_MAX = 100;
const HEALTH_PER_WAVE = 25;
const ARMOR_PER_WAVE = 20;
const HIT_DAMAGE = 33;

export function createCombat({
  scene, camera, renderer = null, arena, profile, player, hudRoot = document.body,
  getSound = () => true, onState,
}) {
  let enemies = [];
  let hp = HP_MAX;
  let armor = ARMOR_MAX;
  let kills = 0;
  let wave = 0;
  let phase = 'idle'; // idle | countdown | fight | break | dead
  let timer = 0;
  let plan = [];
  let queue = 0;
  let planStart = 0;
  let tuning = waveTuning(1);
  let hurtTimer = 0;
  let hurtDir = new THREE.Vector3();
  let hitMarker = 0;
  let killMarker = 0;
  let markerShown = 0;
  let disposed = false;
  const raycaster = new THREE.Raycaster();
  const tmp = new THREE.Vector3();
  // 同局敌人共用角色图集；Combat 独占缓存并在终止时释放。
  const enemyAtlasCache = new Map();

  const combatFx = createCombatEffects({
    scene, prewarmLight: Boolean(renderer), camera, renderer,
  });
  if (renderer) scheduleIdlePrewarm(() => combatFx.prewarm?.());
  const toneShot = createCombatAudio();
  const {
    top, waveLine, waveSub, banner, bannerMain, bannerSub, vignette,
    hurtRow, hurtArrow, marker, markerPath, over, overTitle, overSub,
  } = createCombatHudDom(hudRoot);

  function setState(state) {
    if (state) onState?.(state);
  }

  let bannerTimer = 0;

  function showBanner(main, sub, hold = 1.4) {
    bannerMain.textContent = main;
    bannerSub.textContent = sub;
    banner.style.opacity = '1';
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => {
      banner.style.opacity = '0';
    }, hold * 1000);
  }

  // 每帧都会调 paintHud，只有内容真的变了才写 DOM，避免持续的样式重算。
  let hudMain = null;
  let hudSub = null;
  function setText(el, text) {
    if (el.textContent !== text) el.textContent = text;
  }

  function paintHud() {
    const remaining = enemies.filter((e) => e.alive).length;
    let main = '';
    let sub = '';
    if (phase === 'idle') {
      main = '准备';
      sub = '按 G 开始';
    } else if (phase === 'countdown') {
      main = `第 ${wave} 波`;
      sub = `${Math.ceil(timer)} 秒后敌人进场`;
    } else if (phase === 'fight') {
      main = `第 ${wave} 波`;
      sub = `剩余敌人 ${remaining}${queue > 0 ? `（待进场 ${queue}）` : ''}`;
    } else if (phase === 'break') {
      main = `第 ${wave} 波已清空`;
      sub = `下一波 ${Math.ceil(timer)} 秒`;
    } else {
      main = '阵亡';
      sub = `${Math.ceil(timer)} 秒后从第 ${wave} 波重开`;
    }
    if (main === hudMain && sub === hudSub) return;
    hudMain = main;
    hudSub = sub;
    waveLine.textContent = main;
    waveSub.textContent = sub;
  }

  function paintVitals() {
    player.setVitals?.({ hp, armor, kills });
    const low = hp / HP_MAX;
    vignette.style.opacity = low < 0.55 ? String(Math.min(0.9, (0.55 - low) * 2.4)) : '0';
  }

  // ---------- 敌人生命周期 ----------

  function spawnFrom(entry, waveTuningNow) {
    const record = spawnEnemy({
      arena,
      scene,
      kind: entry.kind,
      spawn: entry.spawn,
      path: entry.spawn.path,
      speed: waveTuningNow.speed,
      interval: waveTuningNow.interval,
      reaction: waveTuningNow.reaction,
      atlasCache: enemyAtlasCache,
    });
    enemies.push(record);
    return record;
  }

  // 敌人淡出后释放独占几何与材质；图集由 combat 实例统一持有。
  function discardEnemy(e) {
    e.group.removeFromParent();
    e.dispose();
  }

  // 越界（掉出地图下界）的敌人直接回收：移出队列、释放活跃名额，不给击杀奖励。
  function recycleStrayEnemies() {
    if (!arena.isOutOfBounds) return;
    const kept = [];
    for (const e of enemies) {
      if (e.alive && arena.isOutOfBounds(e.group.position)) discardEnemy(e);
      else kept.push(e);
    }
    enemies = kept;
  }

  function beginWave(n) {
    // 先校验并生成队列：计划非法时抛出，阶段保持不变，不会进入 fight。
    const nextPlan = buildWaveQueue(profile, n);
    wave = n;
    plan = nextPlan;
    planStart = 0;
    queue = 0;
    tuning = waveTuning(n);
    for (const e of enemies) discardEnemy(e);
    enemies = [];
    showBanner(`第 ${n} 波`, `敌人 ${plan.length} 名`, 1.8);
    phase = 'countdown';
    timer = 3;
    setState('countdown');
    paintHud();
  }

  function beginFight() {
    phase = 'fight';
    timer = 0;
    queue = plan.length;
    setState('fight');
  }

  function spawnDue(dt) {
    planStart += dt;
    let room = MAX_ALIVE - enemies.filter((e) => e.alive).length;
    for (const entry of plan) {
      if (entry.spawned) continue;
      if (entry.delay > planStart) continue;
      if (room <= 0) break;
      entry.spawned = true;
      queue -= 1;
      room -= 1;
      spawnFrom(entry, tuning);
    }
  }

  function finishWave() {
    phase = 'break';
    timer = WAVE_BREAK;
    hp = Math.min(HP_MAX, hp + HEALTH_PER_WAVE);
    armor = Math.min(ARMOR_MAX, armor + ARMOR_PER_WAVE);
    player.refillAmmo?.();
    paintVitals();
    showBanner(`第 ${wave} 波完成`, `血量 +${HEALTH_PER_WAVE}　护甲 +${ARMOR_PER_WAVE}　备弹已补满`, 2.2);
    setState('break');
  }

  function playerDied() {
    phase = 'dead';
    timer = RESPAWN_DELAY;
    over.style.display = 'flex';
    overSub.textContent = `第 ${wave} 波，击杀 ${kills}`;
    setState('dead');
  }

  // 阵亡重开：点击遮罩和 3 秒倒计时都走这里，重复调用无副作用。
  function restart() {
    if (disposed || phase !== 'dead') return;
    over.style.display = 'none';
    hp = HP_MAX;
    armor = ARMOR_MAX;
    kills = 0;
    player.respawn?.();
    paintVitals();
    beginWave(wave);
  }

  // ---------- 开火结算 ----------

  function pickEnemyHit(origin, direction, reach) {
    const meshes = [];
    for (const e of enemies) {
      if (!e.alive) continue;
      for (const box of e.boxes) meshes.push(box);
    }
    if (meshes.length === 0) return null;
    raycaster.set(origin, direction);
    raycaster.far = reach;
    const hit = raycaster.intersectObjects(meshes, false)
      .find((item) => item.object.visible && item.distance > 0.05);
    if (!hit) return null;
    const record = enemies.find((e) => e.boxes.includes(hit.object));
    return { distance: hit.distance, point: hit.point, object: hit.object, record };
  }

  // ---------- 对外接口 ----------

  const api = {
    mode: 'game',
    playing() {
      if (disposed) return false;
      return phase === 'fight' || phase === 'break';
    },
    // 销毁后不再接受伤害：旧实例的引用（比如还挂在别处的回调）不能改血量。
    hurt(damage, dir) {
      if (disposed) return;
      if (phase === 'dead' || phase === 'idle') return;
      let left = damage;
      if (armor > 0) {
        const absorbed = Math.min(armor, left * 0.5);
        armor -= absorbed;
        left -= absorbed;
      }
      hp = Math.max(0, hp - left);
      hurtTimer = 0.9;
      hurtDir.copy(dir || hurtDir);
      paintVitals();
      if (hp <= 0) playerDied();
    },
    // 武器每开一枪调一次：地图墙面与存活敌人命中盒各查一次，最近者胜出。
    resolveShot({ origin, direction, reach }) {
      if (disposed) return missShot();
      const { wall, target, kind } = pickShotTarget({
        traceWorld: arena.traceWorld,
        pickTarget: pickEnemyHit,
        origin,
        direction,
        reach,
      });

      if (kind === 'enemy') {
        const record = target.record;
        const mult = target.object.userData.scale;
        const killed = record ? record.damage(mult) : false;
        if (record && killed) {
          kills += 1;
          killMarker = 0.25;
          paintHud();
          paintVitals();
        } else if (record) {
          hitMarker = 0.14;
        }
        combatFx.spawnDamageNumber(target.point, Math.round(HIT_DAMAGE * mult));
        return enemyShot(
          { point: target.point, normal: direction.clone().negate() },
          { killed, damage: HIT_DAMAGE * mult },
        );
      }

      if (kind === 'wall') return wallShot(wall);
      return missShot();
    },
    update(dt) {
      if (disposed) return;
      if (phase === 'idle') {
        paintHud();
        return;
      }
      if (phase === 'dead') {
        timer -= dt;
        if (timer <= 0) {
          restart();
          return;
        }
        setText(overSub, `第 ${wave} 波，击杀 ${kills}　${Math.ceil(timer)} 秒后重开`);
        paintHud();
        combatFx.tickEffects(dt);
        return;
      }
      if (phase === 'countdown') {
        timer -= dt;
        if (timer <= 0) beginFight();
      } else if (phase === 'break') {
        timer -= dt;
        if (timer <= 0) beginWave(wave + 1);
      } else if (phase === 'fight') {
        spawnDue(dt);
        recycleStrayEnemies();
        const anyAlive = enemies.some((e) => e.alive);
        const pending = plan.some((entry) => !entry.spawned);
        if (!anyAlive && !pending && plan.length > 0) finishWave();
      }

      const playerState = {
        x: player.group.position.x,
        y: player.group.position.y,
        z: player.group.position.z,
      };
      const enemyApi = {
        player: playerState,
        fire: fireFromEnemy,
        hitPlayer: (dmg, from) => {
          const dir = tmp.copy(player.group.position).sub(from);
          dir.y = 0;
          if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
          dir.normalize();
          api.hurt(dmg, dir);
        },
      };
      for (const e of enemies) e.update(dt, enemyApi);
      enemies = enemies.filter((e) => {
        if (e.alive || e.group.visible) return true;
        discardEnemy(e);
        return false;
      });
      combatFx.tickEffects(dt);
      if (hurtTimer > 0) hurtTimer = Math.max(0, hurtTimer - dt);
      if (hitMarker > 0) hitMarker = Math.max(0, hitMarker - dt);
      if (killMarker > 0) killMarker = Math.max(0, killMarker - dt);
      const markerAlpha = Math.max(hitMarker > 0 ? 0.85 : 0, killMarker > 0 ? 1 : 0);
      if (markerAlpha !== markerShown) {
        markerShown = markerAlpha;
        marker.style.opacity = String(markerAlpha);
        markerPath.setAttribute('stroke', killMarker > 0 ? '#ff5a4a' : '#fff');
      }
      const hurtAlpha = hurtTimer > 0 ? '0.95' : '0';
      if (hurtArrow.style.opacity !== hurtAlpha) hurtArrow.style.opacity = hurtAlpha;
      if (hurtTimer > 0) {
        camera.getWorldDirection(tmp);
        const angle = Math.atan2(tmp.x, tmp.z) - Math.atan2(hurtDir.x, hurtDir.z);
        hurtArrow.style.transform = `rotate(${angle + Math.PI}rad)`;
      }
      paintHud();
    },
    start() {
      if (disposed || phase !== 'idle') return;
      beginWave(1);
      over.style.display = 'none';
    },
    restart,
    debugEnemies() {
      return enemies.map((e) => ({
        state: e.state,
        alive: e.alive,
        x: e.group.position.x,
        y: e.group.position.y,
        z: e.group.position.z,
      }));
    },
    debugEnemiesRaw() {
      return enemies.map((e) => e.debug?.());
    },
    debugPlayer() {
      return {
        hp, armor, wave, phase, kills,
        x: player.group.position.x,
        y: player.group.position.y,
        z: player.group.position.z,
      };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      // 置一个终态：即使外部还留着旧引用，playing() / debugPlayer() 也不会再报成在打。
      phase = 'disposed';
      clearTimeout(bannerTimer);
      bannerTimer = 0;
      for (const e of enemies) discardEnemy(e);
      enemies = [];
      for (const texture of enemyAtlasCache.values()) texture.dispose();
      enemyAtlasCache.clear();
      combatFx.dispose();
      toneShot.dispose();
      over.removeEventListener('click', onOverClick);
      top.remove();
      banner.remove();
      vignette.remove();
      hurtRow.remove();
      marker.remove();
      over.remove();
      player.setVitals?.({ hp: HP_MAX, armor: ARMOR_MAX, kills: 0 });
    },
  };

  function fireFromEnemy(payload) {
    combatFx.spawnMuzzleLight(payload.muzzle);
    combatFx.spawnTracer(payload.muzzle, payload.dir, payload.end, true);
    if (payload.hitWall && payload.wallPoint) {
      combatFx.spawnDust(payload.wallPoint, payload.wallNormal || payload.dir.clone().negate());
    }
    // 离得远时音量按距离衰减，近处能听到枪声方向。
    if (getSound()) {
      toneShot(payload.muzzle.distanceTo(camera.position));
    }
  }

  function onOverClick() {
    if (phase === 'dead') restart();
  }

  over.addEventListener('click', onOverClick);

  paintHud();
  paintVitals();

  return api;
}
