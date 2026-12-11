// 炙热沙城（Dust2）场景入口：5v5 对战和自由跑图共用地图及移动物理。
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createCsT } from '@shared/csT.js';
import { createFirstPersonView } from '@shared/firstPerson.js';
import { createPlaySettings } from '@shared/playSettings.js';
import { createPerfStats } from '@shared/perfStats.js';
import { enableShadowProxyOn } from '@shared/mergeStaticMeshes.js';
import { cullOccludedAtlas } from '@shared/atlasOcclusion.js';
import { createDust2World } from './world.js';
import { SPAWNS } from './layout.js';
import { createDust2Match } from './match.js';
import { DUST2_TEAM_SPAWNS } from './matchLayout.js';
import { createDust2Radar } from './radar.js';
import { GRAVITY, JUMP_SPEED, PERSON_R, WALK_SPEED, RUN_SPEED, EYE_HEIGHT, STEP_UP } from './constants.js';
import { groundAt, blockedAt, zoneAt, roomAt, maxRayInside } from './physics.js';
const params = new URLSearchParams(location.search);
const isMatch = params.get('mode') === '5v5' || (!params.has('spawn') && params.get('mode') !== 'free');

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xd9bd85);
scene.fog = new THREE.Fog(0xdcc494, 60, 210);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 320);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
document.body.appendChild(renderer.domElement);
const perf = createPerfStats({ renderer, name: 'dust2' });

// ---------- 光照：正午大漠 ----------
scene.add(new THREE.HemisphereLight(0xfff3da, 0xc99d61, 0.82));
const sun = new THREE.DirectionalLight(0xfff0cd, 2.0);
sun.position.set(-40, 60, -30);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -98;
sun.shadow.camera.right = 98;
sun.shadow.camera.top = 98;
sun.shadow.camera.bottom = -98;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 220;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
enableShadowProxyOn(sun);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xffe2b8, 0.22);
fill.position.set(30, 18, 40);
scene.add(fill);

// ---------- 世界 ----------
const world = createDust2World();
scene.add(world.group);

// 对战只用这个组作第一人称机位，人物模型由阵容统一管理。
let spawn = isMatch ? DUST2_TEAM_SPAWNS.attack[0] : SPAWNS[params.get('spawn')] || SPAWNS.t;
const person = isMatch ? { group: new THREE.Group(), update() {} } : createCsT();
person.group.position.set(spawn.x, spawn.y, spawn.z);
person.group.rotation.y = spawn.yaw;
scene.add(person.group);
// 初始机位：出生点身后 6 米、抬高 4 米（室内出生点由房间夹取收回）
camera.position.set(spawn.x - Math.sin(spawn.yaw) * 6, spawn.y + 4, spawn.z - Math.cos(spawn.yaw) * 6);

// ---------- 相机控制 ----------
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(spawn.x, spawn.y + 1.4, spawn.z);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 3;
controls.maxDistance = 30;
const settings = createPlaySettings({ withSound: isMatch });
const view = createFirstPersonView({
  camera,
  domElement: renderer.domElement,
  controls,
  subject: person.group,
  getLookScale: () => settings.lookScale(),
  getFov: () => settings.fov(),
  allowToggle: !isMatch,
  lockOnClick: !isMatch,
});
if (isMatch) view.enter({ lock: false });

// ---------- 键盘 ----------
const keys = new Set();
let jumpRequested = false;
function clearMovement() {
  keys.clear();
  jumpRequested = false;
}
addEventListener('keydown', (e) => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (match && !match.canMove()) return;
  keys.add(e.code);
  if (!e.repeat && e.code === 'Space') jumpRequested = true;
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', clearMovement);

// ---------- HUD ----------
const zoneEl = document.getElementById('zone');
document.body.classList.add(isMatch ? 'dust-match' : 'dust-free');
document.getElementById('info').hidden = isMatch;
const modeLink = document.getElementById('dust-mode');
if (!isMatch) {
  modeLink.href = '?mode=5v5';
  modeLink.textContent = '5v5 对战';
}
const radar = createDust2Radar({ canvas: document.getElementById('radar'), world });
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
let elapsed = 0;
let last = performance.now();
let nextRadarAt = 0;
const match = isMatch ? createDust2Match({
  scene, camera, renderer, world, view, settings, radar, clearMovement, repositionPlayer,
}) : null;

function repositionPlayer(actor) {
  spawn = DUST2_TEAM_SPAWNS[actor.side][0];
  person.group.position.copy(actor.position);
  person.group.rotation.y = actor.yaw;
  feetY = actor.position.y;
  jumpVel = 0;
  grounded = actor.grounded !== false;
  view.setFacingYaw(actor.yaw);
  eye.copy(actor.position).y += EYE_HEIGHT;
  view.apply(eye);
}

function tryMove(dx, dz) {
  const p = person.group.position;
  if (!blockedAt(world, p.x + dx, p.z + dz, PERSON_R, feetY)) {
    p.x += dx;
    p.z += dz;
    return true;
  }
  let moved = false;
  if (!blockedAt(world, p.x + dx, p.z, PERSON_R, feetY)) {
    p.x += dx;
    moved = true;
  }
  if (!blockedAt(world, p.x, p.z + dz, PERSON_R, feetY)) {
    p.z += dz;
    moved = true;
  }
  return moved;
}

function animate(now) {
  requestAnimationFrame(animate);
  perf.beginFrame();
  const frameTime = (now - last) / 1000;
  const dt = Math.min(frameTime, 0.05);
  last = now;
  elapsed += dt;

  const p = person.group.position;

  // 输入：方向键世界方向优先于 WASD 相对相机
  const allowMove = !match || match.canMove();
  const arrowX = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0);
  const arrowZ = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);
  const wasdX = (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0);
  const wasdZ = (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0);
  const worldDir = arrowX !== 0 || arrowZ !== 0;
  const ix = worldDir ? arrowX : wasdX;
  const iz = worldDir ? arrowZ : wasdZ;

  let moving = false;
  let running = false;
  if (allowMove && (ix !== 0 || iz !== 0)) {
    if (worldDir) move.set(ix, 0, iz).normalize();
    else {
      camera.getWorldDirection(forward);
      forward.y = 0;
      if (forward.lengthSq() < 1e-6) forward.set(0, 0, -1);
      forward.normalize();
      right.crossVectors(forward, camera.up).normalize();
      move.copy(forward).multiplyScalar(-iz).addScaledVector(right, ix).normalize();
    }
    running = keys.has('ShiftLeft') || keys.has('ShiftRight');
    const speed = (running ? RUN_SPEED : WALK_SPEED) * settings.moveScale();
    moving = tryMove(move.x * speed * dt, move.z * speed * dt);
    person.group.rotation.y = Math.atan2(move.x, move.z);
  }
  person.update(dt, moving);

  if (allowMove) updateHeight(p, dt);
  if (view.isActive()) person.group.rotation.y = view.facingYaw();
  if (match && allowMove) match.syncPlayer({ position: p, yaw: person.group.rotation.y, grounded });

  world.update(elapsed);
  if (match) match.update(dt, frameTime, { moving, running, airborne: !grounded });
  const focus = match?.viewActor();
  const focusPosition = focus?.position ?? p;
  setZone(zoneAt(focusPosition.x, focusPosition.z, match ? focusPosition.y : feetY));

  if (view.isActive()) {
    eye.copy(focusPosition).y += EYE_HEIGHT;
    if (focus && focus.id !== match.player()?.id) view.setFacingYaw(focus.yaw);
    view.apply(eye);
    controls.target.copy(eye);
  } else {
    updateOrbit(p);
  }

  if (!match && elapsed >= nextRadarAt) {
    nextRadarAt = elapsed + 1 / 20;
    radar.update({ position: p, yaw: person.group.rotation.y });
  }
  match?.applyRecoil();
  cullOccludedAtlas(world.group, camera, world.solids, { includeUp: true });
  renderer.render(scene, camera);
  match?.renderWeapon();
  perf.endFrame(now);
}

function updateHeight(p, dt) {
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
  // 下楼按台阶余量吸附：阈值要覆盖一整级踏步（0.14–0.32 米），否则每级都会短暂离地。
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

  if (p.y < -6.2) {
    p.x = spawn.x; p.y = spawn.y; p.z = spawn.z;
    feetY = spawn.y; jumpVel = 0; grounded = true;
  }
}

function updateOrbit(p) {
  const ty = p.y + 1.4;
  camera.position.x += p.x - controls.target.x;
  camera.position.y += ty - controls.target.y;
  camera.position.z += p.z - controls.target.z;
  controls.target.set(p.x, ty, p.z);

  const room = roomAt(world, p.x, p.z, p.y);
  controls.maxDistance = room ? 4.2 : 30;
  controls.minDistance = 2.6;
  controls.update();
  if (room) {
    camDir.copy(camera.position).sub(controls.target);
    const dist = camDir.length();
    if (dist > 1e-4) {
      camDir.multiplyScalar(1 / dist);
      const maxD = maxRayInside(controls.target, camDir, room) - 0.12;
      camera.position.copy(controls.target).addScaledVector(camDir, Math.min(dist, Math.max(0.8, maxD)));
    }
  }
}
requestAnimationFrame(animate);

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
