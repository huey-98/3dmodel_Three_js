// 核子危机场景入口：第三人称 CS T 方跑图 + V 切第一人称。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCsT } from '@shared/csT.js';
import { createFirstPersonView } from '@shared/firstPerson.js';
import { createPlaySettings, createSceneRenderer } from '@shared/playSettings.js';
import { createPerfStats } from '@shared/perfStats.js';
import { createNukeWorld } from './world.js';
import { createSky } from './world/landscape.js';
import { CT_DOOR, MEZZ_Y, BRIDGE_Y, SPAWNS, A_WEST } from './layout.js';
import { GRAVITY, JUMP_SPEED, PERSON_R, WALK_SPEED, RUN_SPEED, CLIMB_SPEED, EYE_HEIGHT, STEP_UP } from './constants.js';
import { groundAt, blockedAt, zoneAt, roomAt, ceilingAt, cameraReach, roofCameraReach, ladderAt, stairAt, slideMove, walkGround } from './physics.js';

const scene = new THREE.Scene();
scene.background = createSky();
scene.fog = new THREE.Fog(0xc5d0dc, 40, 160);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 320);

const renderer = createSceneRenderer(1.08);
document.body.appendChild(renderer.domElement);
const perf = createPerfStats({ renderer, scene, camera, renderFrame, name: 'nuke' });
renderer.setPixelRatio(devicePixelRatio);
renderer.setSize(innerWidth, innerHeight);

// ---------- 光照：晴天冷色，地下点光由世界模块放进 group ----------
scene.add(new THREE.HemisphereLight(0xe4eef8, 0x93a6b8, 0.88));
const sun = new THREE.DirectionalLight(0xf4f8fc, 2.0);
sun.position.set(-24, 64, 4);
sun.target.position.set(6, 0, 34);
scene.add(sun);
scene.add(sun.target);

// ---------- 世界 ----------
const world = createNukeWorld();
scene.add(world.group);

// ---------- 人物（CS T 方） ----------
const spawnKey = new URLSearchParams(location.search).get('spawn') || 't';
let spawn = SPAWNS[spawnKey] || SPAWNS.t;
const person = createCsT();
person.group.position.set(spawn.x, spawn.y, spawn.z);
person.group.rotation.y = spawn.yaw;
scene.add(person.group);
// 初始机位：出生点身后 6 米、上方 4 米（室内出生点由房间夹取收回）
camera.position.set(spawn.x - Math.sin(spawn.yaw) * 6, spawn.y + 4, spawn.z - Math.cos(spawn.yaw) * 6);

// 外场全景从南侧围栏上方朝北，拉近时逐渐把焦点降回角色。
const yardView = spawn === SPAWNS.yard;
if (yardView) camera.position.set(spawn.x, 10, spawn.z + 27);
// 警家背靠东侧边界，抬高视线同时看清低层入口和天堂外廊。
const ctView = spawn === SPAWNS.ct;
if (ctView) camera.position.set(spawn.x + 4.15, spawn.y + 3.22, spawn.z);

// ---------- 相机控制 ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(spawn.x, spawn.y + (yardView ? 8 : ctView ? 2.8 : 1.4), spawn.z);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 3;
controls.maxDistance = 30;

const settings = createPlaySettings({ withSound: false });
const view = createFirstPersonView({
  camera,
  domElement: renderer.domElement,
  controls,
  subject: person.group,
  getLookScale: () => settings.lookScale(),
  getFov: () => settings.fov(),
});

// 对照机位按给定俯仰进入第一人称，不主动锁定鼠标。
if (Number.isFinite(spawn.pitch)) {
  view.enter({ lock: false });
  view.setFacingYaw(spawn.yaw, spawn.pitch);
}

// ---------- 键盘 ----------
const keys = new Set();
let jumpRequested = false;
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  keys.add(e.code);
  if (!e.repeat && e.code === 'Space') jumpRequested = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

// ---------- HUD ----------
const zoneEl = document.getElementById('zone');
let lastZone = '';
function setZone(name) {
  if (name === lastZone) return;
  lastZone = name;
  zoneEl.textContent = name;
  zoneEl.classList.add('flash');
  clearTimeout(setZone.timer);
  setZone.timer = setTimeout(() => zoneEl.classList.remove('flash'), 350);
}

// ---------- 移动与碰撞 ----------
const forward = new THREE.Vector3();
const right = new THREE.Vector3();
const move = new THREE.Vector3();
const eye = new THREE.Vector3();
const camDir = new THREE.Vector3();
let feetY = spawn.y;
let grounded = true;
let jumpVel = 0;
let climbLock = 0;
let elapsed = 0;
let last = performance.now();

function tryMove(dx, dz) {
  return slideMove(world, person.group.position, dx, dz, PERSON_R, feetY);
}

function renderFrame() {
  renderer.render(scene, camera);
}

function animate(now) {
  requestAnimationFrame(animate);
  perf.beginFrame();
  const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;
  elapsed += dt;

  const p = person.group.position;

  // 输入：方向键世界方向优先于 WASD 相对相机
  const arrowX = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  const arrowZ = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  const wasdX = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const wasdZ = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  const worldDir = arrowX !== 0 || arrowZ !== 0;
  const ix = worldDir ? arrowX : wasdX;
  const iz = worldDir ? arrowZ : wasdZ;
  if (climbLock > 0) climbLock = Math.max(0, climbLock - dt);

  // 爬梯：W / ↑ 向上，S / ↓ 向下。axis='z' 的梯子贴 x 线，其余贴 z 线。
  const wantUp = keys.has('KeyW') || keys.has('ArrowUp');
  const wantDown = keys.has('KeyS') || keys.has('ArrowDown');
  const lad = climbLock > 0 ? null : ladderAt(world, p.x, p.z, feetY);
  const alongZ = lad ? lad.axis === 'z' : false;
  const supportedTop = lad
    && groundAt(world, p.x, p.z, PERSON_R, lad.top) >= lad.top - 0.25;
  let onLadder = false;
  let moving = false;
  if (lad && (
    (wantDown && feetY > lad.bottom + 0.12)
    || (wantUp && feetY < lad.top - 0.2)
    || (feetY > lad.bottom + 0.18 && !supportedTop)
  )) {
    const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const climbRate = (sprint ? CLIMB_SPEED * RUN_SPEED / WALK_SPEED : CLIMB_SPEED) * settings.moveScale();
    const climb = (wantUp ? 1 : 0) - (wantDown ? 1 : 0);
    let nextY = feetY + climb * climbRate * dt;
    if (nextY > lad.top) nextY = lad.top;
    if (nextY < lad.bottom) nextY = lad.bottom;
    const exitGround = groundAt(world, lad.exitX, lad.exitZ, PERSON_R, lad.top);
    const onLine = alongZ ? Math.abs(p.x - lad.x) < 0.28 : Math.abs(p.z - lad.z) < 0.28;
    const canMount = onLine && wantUp && nextY >= lad.top - 0.05
      && exitGround >= lad.top - 0.25
      && !blockedAt(world, lad.exitX, lad.exitZ, PERSON_R, lad.top);
    if (jumpRequested) {
      jumpRequested = false;
      const ax = p.x - lad.exitX;
      const az = p.z - lad.exitZ;
      const len = Math.hypot(ax, az) || 1;
      p.x += (ax / len) * 0.7;
      p.z += (az / len) * 0.7;
      feetY = nextY;
      jumpVel = JUMP_SPEED * 0.55;
      grounded = false;
      climbLock = 0.45;
    } else if (canMount) {
      p.x = lad.exitX;
      p.z = lad.exitZ;
      feetY = exitGround;
      grounded = true;
      jumpVel = 0;
    } else if (nextY <= lad.bottom + 0.02 && !wantUp) {
      feetY = nextY;
    } else {
      onLadder = true;
      feetY = nextY;
      if (alongZ) p.x = lad.x; else p.z = lad.z;
      // 梯梁沿 Z 时，W/S 只负责上下，横移改用 A/D；否则 W/S 会同时触发横移导致侧滑。
      const strafe = alongZ ? wasdX : (worldDir ? arrowX : wasdX);
      if (strafe !== 0) {
        const step = Math.sign(strafe) * WALK_SPEED * settings.moveScale() * dt;
        if (alongZ) {
          tryMove(0, step);
          p.x = lad.x;
        } else {
          tryMove(step, 0);
          p.z = lad.z;
        }
        moving = true;
      }
      if (climb !== 0) moving = true;
      person.group.rotation.y = lad.yaw;
      grounded = true;
      jumpVel = 0;
    }
  }
  if (!onLadder && (ix !== 0 || iz !== 0)) {
    if (worldDir) move.set(ix, 0, iz).normalize();
    else {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
      forward.normalize();
      right.crossVectors(forward, camera.up).normalize();
      move.copy(forward).multiplyScalar(-iz).addScaledVector(right, ix).normalize();
    }
    moving = true;
    const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? RUN_SPEED : WALK_SPEED) * settings.moveScale();
    let dx = move.x * speed * dt;
    let dz = move.z * speed * dt;
    // 站在楼梯踏面上时只保留沿楼梯方向的分量，斜向输入不会把人带出踏面。
    const stair = stairAt(world, p.x, p.z, feetY);
    if (stair?.stair === 'x') dz = 0;
    else if (stair) dx = 0;
    // 没按向下时，上层平台的梯口当墙，避免直接走空。
    const mouth = ladderAt(world, p.x + dx, p.z + dz, feetY);
    const steppingOff = mouth
      && !wantDown
      && feetY >= mouth.top - 0.2
      && groundAt(world, p.x + dx, p.z + dz, PERSON_R, mouth.top) < mouth.top - 0.25;
    if (!steppingOff) {
      if (grounded) feetY = walkGround(world, p, dx, dz, PERSON_R, feetY);
      else tryMove(dx, dz);
    }
    person.group.rotation.y = Math.atan2(move.x, move.z);
  }
  person.update(dt, moving);

  // 高度：地面 / 平台 / 跳跃。爬梯期间脚底由梯子决定，不能被脚下的低楼板拽下去。
  if (onLadder) {
    p.y = feetY;
  } else {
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
      // 地下通道、风管和桥下的净高与相机共用同一组边界，竖井仍可向上爬。
      const inAHall = p.x >= A_WEST + 0.6 && p.x <= 19.4 && p.z >= 12.6 && p.z <= 32;
      const underEastBalcony = p.x >= 25.6 && p.x <= 28 && p.z >= 12.2 && p.z <= 19.5
        && p.y >= MEZZ_Y - 0.1 && p.y < BRIDGE_Y;
      if (jumpVel > 0 && (p.y < 0 || inAHall || underEastBalcony)) {
        const ceiling = ceilingAt(roomAt(world, p.x, p.z, p.y), p);
        if (feetY + EYE_HEIGHT > ceiling - 0.18) {
          feetY = ceiling - EYE_HEIGHT - 0.18;
          jumpVel = 0;
        }
      }
      if (jumpVel <= 0 && feetY <= floorY) {
        feetY = floorY;
        jumpVel = 0;
        grounded = true;
      }
    // 下楼按台阶余量吸附，避免每级踏步都短暂离地。
    } else if (feetY - floorY > STEP_UP + 0.06) {
      grounded = false;
      jumpVel = 0;
    } else {
      feetY = floorY;
    }
    if (grounded) {
      p.y += (feetY - p.y) * (1 - Math.exp(-dt * 16));
      if (Math.abs(feetY - p.y) < 0.002) p.y = feetY;
    } else {
      p.y = feetY;
    }
  }

  if (feetY < -13) {
    p.x = spawn.x; p.y = spawn.y; p.z = spawn.z;
    feetY = spawn.y; jumpVel = 0; grounded = true;
  }
  setZone(zoneAt(p.x, p.z, feetY));
  world.update(elapsed);
  if (view.isActive()) person.group.rotation.y = view.facingYaw();

  // 相机
  if (view.isActive()) {
    eye.set(0, EYE_HEIGHT, 0);
    person.group.localToWorld(eye);
    view.apply(eye);
    controls.target.set(p.x, p.y + EYE_HEIGHT, p.z);
  } else {
    let lift = yardView ? 6.6 * THREE.MathUtils.smoothstep(controls.getDistance(), 9, 27) : 0;
    if (ctView) lift = 1.4 * (1 - THREE.MathUtils.smoothstep(Math.hypot(p.x - spawn.x, p.z - spawn.z), 0, 7));
    const ty = p.y + 1.4 + lift;
    const dx = p.x - controls.target.x;
    const dy = ty - controls.target.y;
    const dz = p.z - controls.target.z;
    controls.target.set(p.x, ty, p.z);
    camera.position.x += dx;
    camera.position.y += dy;
    camera.position.z += dz;

    const room = roomAt(world, p.x, p.z, p.y);
    controls.maxDistance = room ? 4.2 : 30;
    controls.minDistance = 2.6;
    controls.update();
    // 从三楼下朝西观察时，东门门楣会遮住梯井。压低门内的第三人称机位，
    // 让镜头从门洞中看过去。离开门区或转向后恢复普通轨道。
    if (p.y >= 0 && p.y < 0.5 && p.x > 25 && p.x < 32
      && camera.position.x > 31 && camera.position.x > p.x) {
      const t = (32 - p.x) / (camera.position.x - p.x);
      const doorZ = THREE.MathUtils.lerp(p.z, camera.position.z, t);
      const nearDoor = doorZ > CT_DOOR[0] && doorZ < CT_DOOR[1]
        ? THREE.MathUtils.smoothstep(camera.position.x, 31, 32.3) : 0;
      const lowY = Math.min(camera.position.y, controls.target.y + 0.35);
      camera.position.y = THREE.MathUtils.lerp(camera.position.y, lowY, nearDoor);
    }
    if (room) {
      camDir.copy(camera.position).sub(controls.target);
      const dist = camDir.length();
      if (dist > 1e-4) {
        camDir.multiplyScalar(1 / dist);
        const maxD = cameraReach(world, controls.target, camDir, room, dist + 0.12) - 0.12;
        // 保留极小的轨道半径，避免相机与目标重合时丢失水平朝向。
        const roomD = Math.max(0.001, maxD);
        camera.position.copy(controls.target).addScaledVector(camDir, Math.min(dist, roomD));
      }
    }
    if (Math.abs(p.y - MEZZ_Y) < 0.2 && p.x >= 9.2 && p.x <= 20.6 && p.z >= 32.6 && p.z <= 41.2) {
      camDir.copy(camera.position).sub(controls.target);
      const dist = camDir.length();
      if (dist > 1e-4) {
        camDir.multiplyScalar(1 / dist);
        camera.position.copy(controls.target).addScaledVector(camDir, roofCameraReach(controls.target, camDir, dist));
      }
    }
  }

  renderFrame();
  perf.endFrame(now);
}
requestAnimationFrame(animate);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(devicePixelRatio);
  renderer.setSize(innerWidth, innerHeight);
});
