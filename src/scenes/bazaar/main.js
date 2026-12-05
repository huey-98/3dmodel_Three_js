import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCtOperator, CHAR_SCALE } from './operator.js';
import { createFirstPersonView } from '@shared/firstPerson.js';
import { createPlaySettings } from '@shared/playSettings.js';
import { createBazaar, MAP_SCALE } from './world.js';
import { createCarbine } from '@shared/weapons/createCarbine.js';
import { createPerfStats } from '@shared/perfStats.js';
import { enableShadowProxyOn } from '@shared/mergeStaticMeshes.js';
import { missShot } from '@shared/shotResult.js';
import { createBazaarCombatArena } from './combatAdapter.js';
import {
  GRAVITY,
  JUMP_SPEED,
  groundAt,
  blockedAt,
  roomAt,
  maxRayInside,
} from './physics.js';

// 大厅弹窗会带上 ?mode=free / ?mode=game，没有参数时按自由跑图。
const mode = new URLSearchParams(location.search).get('mode') === 'game' ? 'game' : 'free';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd2d8d4);
scene.fog = new THREE.Fog(0xd5d6cc, 28 * MAP_SCALE, 82 * MAP_SCALE);

const camera = new THREE.PerspectiveCamera(52, innerWidth / innerHeight, 0.1, 220 * MAP_SCALE);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
document.body.appendChild(renderer.domElement);
const perf = createPerfStats({ renderer, name: `bazaar-${mode}` });

scene.add(new THREE.HemisphereLight(0xfff6ea, 0xc6aa84, 0.78));
const sun = new THREE.DirectionalLight(0xfff1d2, 2.05);
sun.position.set(-20 * MAP_SCALE, 32, 18 * MAP_SCALE);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -28 * MAP_SCALE;
// 东侧空地伸到 X≈79，沿街房子北侧高台伸到 Z≈-53，阴影相机随扩。
sun.shadow.camera.right = 48 * MAP_SCALE;
sun.shadow.camera.top = 42 * MAP_SCALE;
sun.shadow.camera.bottom = -36 * MAP_SCALE;
sun.shadow.camera.near = 0.5;
sun.shadow.camera.far = 110 * MAP_SCALE;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.035;
sun.shadow.camera.updateProjectionMatrix();
enableShadowProxyOn(sun);
renderer.shadowMap.autoUpdate = false;
sun.shadow.needsUpdate = true;
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffe6cc, 0.28);
fill.position.set(16 * MAP_SCALE, 10, 6 * MAP_SCALE);
scene.add(fill);

const world = createBazaar();
scene.add(world.group);

// 游戏模式的出生点在棚子南缘，面朝 +Z，正对南凹槽这两个主攻口；自由跑图保持原来的位置。
// ?spawn=ct 调试出生点：直接落在凹槽（CT 出生点）里面朝北，便于查看警家街景。
// 可再带 &sx=&sz=（局部坐标，乘 MAP_SCALE 前的值）覆盖落点，如高台 sx=50&sz=-9。
const SPAWN_CT = { x: 46 * MAP_SCALE, z: 1.2 * MAP_SCALE, yaw: Math.PI };
const SPAWN_FREE = { x: 0.8 * MAP_SCALE, z: 7.2 * MAP_SCALE, yaw: Math.PI };
const SPAWN_GAME = { x: 0, z: 5.5 * MAP_SCALE, yaw: 0 };
const params = new URLSearchParams(location.search);
if (params.get('spawn') === 'ct') {
  const sx = params.get('sx');
  const sz = params.get('sz');
  if (sx !== null && sx !== '') {
    const v = Number(sx);
    if (Number.isFinite(v)) SPAWN_CT.x = v * MAP_SCALE;
  }
  if (sz !== null && sz !== '') {
    const v = Number(sz);
    if (Number.isFinite(v)) SPAWN_CT.z = v * MAP_SCALE;
  }
}

const person = createCtOperator();
scene.add(person.group);

const controls = new OrbitControls(camera, renderer.domElement);
camera.position.set(6.2 * MAP_SCALE, 13.2, 11.15 * MAP_SCALE);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minPolarAngle = 0.12;
controls.maxPolarAngle = Math.PI / 2 - 0.04;
controls.minDistance = 3;
controls.maxDistance = 42 * MAP_SCALE;
controls.enablePan = false;
const settings = createPlaySettings();
const view = createFirstPersonView({
  camera,
  domElement: renderer.domElement,
  controls,
  subject: person.group,
  getLookScale: () => settings.lookScale(),
  getFov: () => settings.fov(),
});

const arena = createBazaarCombatArena(world);

// 枪和战斗互相需要：战斗要枪的射线结果，枪要战斗的结算。用可空引用接线，
// 避免在构造期读到还没初始化的战斗实例。
const combatRef = { current: null };

const gun = createCarbine({
  scene,
  camera,
  domElement: renderer.domElement,
  isFirstPerson: () => view.isActive(),
  traceWorld: arena.traceWorld,
  hudRoot: document.body,
  getSound: () => settings.sound(),
  // 战斗模块按需加载，加载完成前开火按空击处理。
  onShot: mode === 'game'
    ? (shot) => (combatRef.current ? combatRef.current.resolveShot(shot) : missShot())
    : null,
});

const PERSON_R = 0.32 * CHAR_SCALE;
let jumpVel = 0;
let grounded = true;
// 逻辑脚底高度（碰撞/落地判定用，按台阶吸附）；渲染高度 p.y 平滑逼近它，
// 避免上下台阶时整级跳变造成画面抖动。
let feetY = 0;

// 战斗模块只需要这几个跟玩家有关的方法，弹药和血量都还留在武器模块里。
const player = {
  group: person.group,
  setVitals(state) {
    gun.setVitals(state);
  },
  refillAmmo() {
    gun.refillAmmo();
  },
  respawn() {
    placePlayer(SPAWN_GAME);
    placeCamera();
    jumpVel = 0;
    grounded = true;
  },
};

let dismissHint = () => {};
let combat = null;
// 入口新增的监听、全局引用和实例都从这里撤掉，销毁路径只有一条。
let detachCombat = () => {};
// 页面已经真正离开：此时才加载完的战斗模块不再创建实例。
let pageGone = false;

if (mode === 'game') {
  // 战斗模块只在游戏模式按需加载：自由跑图和另两张跑图页都不会请求它。
  Promise.all([
    import('@shared/combat/createCombat.js'),
    import('./combatProfile.js'),
  ]).then(([{ createCombat }, { bazaarCombatProfile }]) => {
    if (pageGone) return;
    const instance = createCombat({
      scene,
      camera,
      arena,
      profile: bazaarCombatProfile,
      player,
      hudRoot: document.body,
      getSound: () => settings.sound(),
      onState: (state) => {
        if (state !== 'idle') dismissHint();
      },
    });
    combat = instance;
    combatRef.current = instance;
    dismissHint = showModeHint('游戏模式：按 G 开始第 1 波');

    // 全页唯一的 G 处理器：只在 idle 时开第一波，后续阶段由战斗自己推进。
    const onStartKey = (event) => {
      if (event.code !== 'KeyG' || event.repeat) return;
      instance.start();
    };
    addEventListener('keydown', onStartKey);

    // ?debug 由入口挂载，发布版不新增全局对象。
    if (params.has('debug')) window.__combat = instance;

    detachCombat = () => {
      removeEventListener('keydown', onStartKey);
      if (window.__combat === instance) delete window.__combat;
      instance.dispose();
      combat = null;
    };
  }).catch((error) => {
    console.error('[bazaar] 战斗模块加载失败', error);
  });
}

function placePlayer(spawn) {
  person.group.position.set(spawn.x, groundAt(world, spawn.x, spawn.z, 0.29), spawn.z);
  person.group.rotation.y = spawn.yaw;
  feetY = person.group.position.y;
  controls.target.set(spawn.x, 1.6, spawn.z);
}

// 初始机位沿用原版从东南俯视的角度，两种出生点共用同一组偏移。
const CAMERA_OFFSET = { x: 8.1, y: 13.2, z: 5.9 };

function placeCamera() {
  const p = person.group.position;
  camera.position.set(p.x + CAMERA_OFFSET.x, CAMERA_OFFSET.y, p.z + CAMERA_OFFSET.z);
  controls.target.set(p.x, 1.6, p.z);
  controls.update();
}

placePlayer(params.get('spawn') === 'ct' ? SPAWN_CT : (mode === 'game' ? SPAWN_GAME : SPAWN_FREE));
// 调试机位偏移 &cam=x,y,z（米）：默认东南俯视；看朝北立面用 cam=0,3,10（正南低机位）。
const camOverride = (params.get('cam') || '').split(',').map(Number);
if (camOverride.length === 3 && camOverride.every(Number.isFinite)) {
  [CAMERA_OFFSET.x, CAMERA_OFFSET.y, CAMERA_OFFSET.z] = camOverride;
}
placeCamera();

function showModeHint(text) {
  const hint = document.createElement('div');
  hint.textContent = text;
  hint.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:14%',
    'transform:translateX(-50%)',
    'z-index:6',
    'pointer-events:none',
    'user-select:none',
    'color:#fff',
    'font:15px "Microsoft YaHei", sans-serif',
    'background:rgba(0,0,0,.55)',
    'padding:9px 16px',
    'border-radius:8px',
    'transition:opacity .4s ease',
  ].join(';');
  document.body.appendChild(hint);
  let done = false;
  function dismiss() {
    if (done) return;
    done = true;
    hint.style.opacity = '0';
    setTimeout(() => hint.remove(), 500);
  }
  return dismiss;
}

const keys = new Set();
let jumpRequested = false;
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (!e.repeat && e.code === 'Space') jumpRequested = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const move = new THREE.Vector3();
const followTarget = new THREE.Vector3();
const camDir = new THREE.Vector3();
const eye = new THREE.Vector3();
let last = performance.now();
let elapsed = 0;
let shadowWarm = 0;

function animate(now) {
  requestAnimationFrame(animate);
  perf.beginFrame();
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  elapsed += dt;

  const p = person.group.position;
  const groundedNow = grounded;
  const arrowX = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  const arrowZ = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  const wasdX = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const wasdZ = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  const worldDir = arrowX !== 0 || arrowZ !== 0;
  const ix = worldDir ? arrowX : wasdX;
  const iz = worldDir ? arrowZ : wasdZ;

  let moving = false;
  if (ix !== 0 || iz !== 0) {
    if (worldDir) {
      move.set(ix, 0, iz).normalize();
    } else {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
      forward.normalize();
      right.crossVectors(forward, camera.up).normalize();
      move.copy(forward).multiplyScalar(-iz).addScaledVector(right, ix).normalize();
    }
    moving = true;
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 7 : 3.6) * settings.moveScale();
    const nx = p.x + move.x * speed * dt;
    const nz = p.z + move.z * speed * dt;
    if (!blockedAt(world, nx, nz, PERSON_R, feetY)) {
      p.x = nx;
      p.z = nz;
    } else if (!blockedAt(world, nx, p.z, PERSON_R, feetY)) {
      p.x = nx;
    } else if (!blockedAt(world, p.x, nz, PERSON_R, feetY)) {
      p.z = nz;
    }
    person.group.rotation.y = Math.atan2(move.x, move.z);
  }
  person.update(dt, moving);

  // 带 feetY 求地面：悬空跳台（板底高于膝）不算脚下落脚处，人可以从台面下走过。
  const floorY = groundAt(world, p.x, p.z, PERSON_R, feetY);
  if (jumpRequested) {
    if (grounded) {
      jumpVel = JUMP_SPEED;
      grounded = false;
    }
    jumpRequested = false;
  }
  if (!grounded) {
    jumpVel -= GRAVITY * dt;
    feetY += jumpVel * dt;
    if (jumpVel <= 0 && feetY <= floorY) {
      feetY = floorY;
      jumpVel = 0;
      grounded = true;
    }
  } else if (feetY - floorY > 0.12) {
    grounded = false;
    jumpVel = 0;
  } else {
    feetY = floorY;
  }
  // 渲染高度平滑逼近逻辑脚底高度：落地时把台阶的整级跳变抹成连续升降，
  // 跳跃/下落（离地）时直接跟随，保持干脆的抛物线。
  if (grounded) {
    p.y += (feetY - p.y) * (1 - Math.exp(-dt * 16));
    if (Math.abs(feetY - p.y) < 0.002) p.y = feetY;
  } else {
    p.y = feetY;
  }

  world.update(elapsed);
  if (combat) combat.update(dt);

  if (view.isActive()) person.group.rotation.y = view.facingYaw();

  followTarget.set(p.x, p.y + 1.5 * CHAR_SCALE, p.z);
  if (view.isActive()) {
    controls.target.copy(followTarget);
    eye.set(0, 1.64, 0); // 护目镜中线，干员的眼睛高度
    person.group.localToWorld(eye);
    view.apply(eye);
    gun.kick();
  } else {
    const dx = followTarget.x - controls.target.x;
    const dy = followTarget.y - controls.target.y;
    const dz = followTarget.z - controls.target.z;
    controls.target.copy(followTarget);
    camera.position.x += dx;
    camera.position.y += dy;
    camera.position.z += dz;

    const room = roomAt(world, p.x, p.z);
    controls.maxDistance = room ? 5.2 * MAP_SCALE : 42 * MAP_SCALE;
    controls.minDistance = room ? 1.6 * MAP_SCALE : 3;
    controls.update();

    if (room) {
      camDir.copy(camera.position).sub(controls.target);
      const dist = camDir.length();
      if (dist > 1e-4) {
        camDir.multiplyScalar(1 / dist);
        const maxD = maxRayInside(controls.target, camDir, room) - 0.12;
        camera.position.copy(controls.target).addScaledVector(camDir, Math.min(dist, Math.max(0.6, maxD)));
      }
    }
  }

  const liveCombat = combat && combat.playing();
  if (moving || !grounded || liveCombat) {
    sun.shadow.needsUpdate = true;
    shadowWarm = 0;
  } else if (shadowWarm < 3) {
    sun.shadow.needsUpdate = true;
    shadowWarm += 1;
  } else {
    sun.shadow.needsUpdate = false;
  }

  const running = moving && (keys.has('ShiftLeft') || keys.has('ShiftRight'));
  gun.update(dt, { moving, running, airborne: !grounded });
  const moveGap = view.isActive()
    ? (running ? 16 : moving ? 9 : 0) + (groundedNow ? 0 : 6) + gun.crosshairGap()
    : 0;
  view.setCrosshairSpread(moveGap);
  renderer.render(scene, camera);
  gun.render(renderer);
  perf.endFrame(now);
}
requestAnimationFrame(animate);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});

// 页面真正离开时拆掉本页新增的战斗与武器实例。bfcache 可恢复时保留，
// 回到页面还能继续跑，不在可恢复的页面里销毁却不重建。
addEventListener('pagehide', (event) => {
  if (event.persisted) return;
  pageGone = true;
  detachCombat();
  gun.dispose();
});
