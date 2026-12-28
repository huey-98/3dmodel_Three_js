import * as THREE from 'three';
import { RIFLE_VIEW, RIFLE_ROLL, PISTOL_VIEW } from './constants.js';
import { KNIFE_IDLE } from './knifeMotion.js';
import { samplePose } from './poseTrack.js';
import { firearmTracks } from './firearmTracks.js';
import { butterflyTracks } from './butterflyTracks.js';

// 相机空间中的手持姿态。show 控制检视取景与前臂，withdraw 单独控制副手先松开、后接住。
const rifle = { ...RIFLE_VIEW, roll: RIFLE_ROLL, show: 0, withdraw: 0 };
const pistol = { ...PISTOL_VIEW, roll: 0, show: 0, withdraw: 0 };
const knife = { ...KNIFE_IDLE, show: 0 };

const tracks = {
  ...firearmTracks,
  butterfly: butterflyTracks.inspect,
  // 横过枪身，略向自己倾斜，再转动手腕看一眼上机匣。
  rifle: [
    { t: 0, ...rifle },
    { t: 0.16, ...rifle, x: 0.17, y: -0.222, z: -0.5, dx: -0.23, withdraw: 1, show: 0.22 },
    { t: 0.62, x: 0.032, y: -0.092, z: -0.46, dx: -0.75, dy: 0.13, dz: -0.65, roll: -0.17, show: 1, withdraw: 1 },
    { t: 1.78, x: 0.018, y: -0.077, z: -0.448, dx: -0.8, dy: 0.10, dz: -0.59, roll: 0.08, show: 1, withdraw: 1 },
    { t: 2.53, x: 0.054, y: -0.093, z: -0.49, dx: -0.66, dy: 0.22, dz: -0.72, roll: -0.56, show: 1, withdraw: 1 },
    { t: 3.22, x: 0.047, y: -0.083, z: -0.475, dx: -0.69, dy: 0.18, dz: -0.7, roll: -0.47, show: 1, withdraw: 1 },
    { t: 3.64, ...rifle, x: 0.175, y: -0.21, dx: -0.21, withdraw: 1, show: 0.23 },
    { t: 3.9, ...rifle },
  ],
  // 先用右手举起消音器，再向内翻腕，让套筒顶部朝向镜头。
  pistol: [
    { t: 0, ...pistol },
    { t: 0.14, ...pistol, y: -0.15, dx: -0.24, show: 0.18, withdraw: 1 },
    { t: 0.52, x: 0.213, y: -0.023, z: -0.385, dx: -0.85, dy: 0.31, dz: -0.42, roll: 0.12, show: 1, withdraw: 1 },
    { t: 1.65, x: 0.22, y: -0.037, z: -0.36, dx: -0.76, dy: 0.24, dz: -0.6, roll: -0.12, show: 1, withdraw: 1 },
    { t: 2.06, x: 0.079, y: -0.084, z: -0.39, dx: -0.22, dy: 0.56, dz: -0.8, roll: -1.22, show: 1, withdraw: 1 },
    { t: 2.85, x: 0.096, y: -0.078, z: -0.41, dx: -0.28, dy: 0.52, dz: -0.8, roll: -1.08, show: 1, withdraw: 1 },
    { t: 3.18, ...pistol, x: 0.161, y: -0.135, dy: 0.17, show: 0.24, withdraw: 1 },
    { t: 3.42, ...pistol },
  ],
  // 手腕只负责翻掌和展示，指环上的刀身有独立转轴。
  knife: [
    { t: 0, ...knife },
    { t: 0.15, ...knife, x: 0.241, y: -0.117, z: -0.51, dx: 0.64, dy: -0.35, dz: -0.68, curl: 0.47, show: 0.36, withdraw: 0.8 },
    { t: 0.32, x: 0.117, y: -0.105, z: -0.55, dx: -0.47, dy: -0.68, dz: -0.56, roll: 3.42, curl: 0.12, elbowX: 0.33, show: 0.84, withdraw: 1 },
    { t: 0.61, x: 0.076, y: -0.053, z: -0.393, dx: -0.51, dy: -0.84, dz: -0.15, roll: 3.19, curl: 0.97, elbowX: 0.29, show: 1, withdraw: 1 },
    { t: 1.66, x: 0.069, y: -0.039, z: -0.374, dx: -0.43, dy: -0.89, dz: -0.16, roll: 3.01, curl: 0.91, elbowX: 0.28, show: 1, withdraw: 1 },
    { t: 2.06, x: 0.104, y: -0.071, z: -0.46, dx: -0.54, dy: -0.72, dz: -0.43, roll: 3.44, curl: 0.81, elbowX: 0.33, show: 1, withdraw: 1 },
    { t: 2.27, x: 0.162, y: -0.119, z: -0.54, dx: -0.16, dy: -0.52, dz: -0.83, roll: 3.12, curl: 0.1, elbowX: 0.38, show: 0.77, withdraw: 1 },
    { t: 2.5, ...knife, x: 0.252, y: -0.144, z: -0.49, dy: -0.23, dz: -0.37, curl: 0.7, show: 0.2, withdraw: 0.48 },
    { t: 2.71, ...knife },
  ],
};

export function idlePose(weapon) {
  return tracks[weapon][0];
}

export function inspectDuration(weapon) {
  return tracks[weapon].at(-1).t;
}

export function sampleInspect(weapon, time, out = {}) {
  const pose = samplePose(time, tracks[weapon], out);
  if (weapon === 'butterfly' && time >= inspectDuration(weapon)) pose.spin = 0;
  if (weapon === 'knife') {
    const turn = THREE.MathUtils.smoothstep;
    pose.spin = Math.PI * 2 * (turn(time, 0.11, 0.54) - turn(time, 2.04, 2.53));
    // 旋到外圈时伸臂，再拉回眼前。整圈使用连续角度，避免四元数走最短路径。
    const reach = turn(pose.spin, 0, 2.25) * (1 - turn(pose.spin, 4.7, 2 * Math.PI));
    pose.x -= 0.06 * reach;
    pose.y -= 0.036 * reach;
    pose.z -= 0.23 * reach;
  }
  return pose;
}
