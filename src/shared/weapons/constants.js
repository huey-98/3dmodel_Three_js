// 武器数值、射程与时序常量：调手感只改这里。
// 射程用世界米，不再乘任何地图比例：原 48 × MAP_SCALE(1.5) = 72。
import * as THREE from 'three';

export const RANGE = 72;
export const KNIFE_REACH = 2.1;
export const KNIFE_SCALE = 1.5;
/** 轻击（左键横斩）与重击（右键上挑）各自的时长、命中时刻与冷却。 */
export const KNIFE_ATTACKS = {
  slash: { time: 0.48, hit: 0.2, gap: 0.48 },
  stab: { time: 0.62, hit: 0.3, gap: 0.62 },
};
/** 武器近景层视野：Three.js 垂直 FOV，独立于世界视野。 */
export const VIEWMODEL_FOV = 60;
// 取景宽度下限由待机轮廓决定，窄屏时扩展画面上沿。
function viewmodelAspect(aspect, knife) {
  return Math.max(aspect, knife ? 1.55 : 1.15);
}

export function frameViewmodel(camera, aspect, knife, show = 0, anchor = 1) {
  // 检视时窄屏逐渐拉开取景并靠近画面中间，避免横放的消音器和转刀被边缘裁切。
  const width = THREE.MathUtils.lerp(viewmodelAspect(aspect, knife), Math.max(1.7, aspect), show);
  const height = width / aspect;
  camera.setViewOffset(width, 1, 0, (1 - height) * THREE.MathUtils.lerp(anchor, 0.5, show), width, height);
}

const halfHeight = Math.tan(THREE.MathUtils.degToRad(VIEWMODEL_FOV / 2));
export function knifeLift(pose, aspect) {
  // 主挥与上挑以准星为中心。副手退下、主手进入攻击时逐渐补偿底对齐的偏移。
  const extra = viewmodelAspect(aspect, true) / aspect - 1;
  const inFrame = THREE.MathUtils.smoothstep(pose.y, -0.31, -0.09);
  return -pose.z * halfHeight * Math.min(extra, 1) * pose.withdraw * inFrame;
}
export const RIFLE_MUZZLE_Z = 0.9;
export const RIFLE_ROLL = THREE.MathUtils.degToRad(8);
export const PISTOL_MUZZLE_Z = 0.415;
/** 静止姿态：近景层相机空间里的位置，以及枪口朝向（未归一化）。 */
export const RIFLE_VIEW = { x: 0.219, y: -0.195, z: -0.555, dx: -0.057, dy: 0.039, dz: -1 };
export const PISTOL_VIEW = { x: 0.178, y: -0.163, z: -0.465, dx: -0.12, dy: 0.016, dz: -1 };
export const WEAPONS = {
  rifle: { slot: 'rifle', label: 'M4A1', mag: 30, reserve: 90, auto: true, gap: 0.09, reload: 1.65, flame: 1, recoil: 0.028 },
  ak47: { slot: 'rifle', label: 'AK-47', mag: 30, reserve: 90, auto: true, gap: 0.1, reload: 2.1, flame: 1.16, recoil: 0.041 },
  pistol: { slot: 'pistol', label: 'USP', mag: 12, reserve: 36, auto: false, gap: 0.2, reload: 1.3, flame: 0.62, recoil: 0.018 },
  glock: { slot: 'pistol', label: '格洛克 18', mag: 20, reserve: 120, auto: false, gap: 0.16, reload: 1.45, flame: 0.68, recoil: 0.016 },
  deagle: { slot: 'pistol', label: '沙漠之鹰', mag: 7, reserve: 35, auto: false, gap: 0.32, reload: 1.8, flame: 1.24, recoil: 0.065 },
  // 刀的时长、命中时刻与冷却统一放在 KNIFE_ATTACKS，这里不再重复一份 gap。
  knife: { slot: 'knife', label: '爪子刀', auto: false },
  butterfly: { slot: 'knife', label: '蝴蝶刀', auto: false },
};

export const FLAME_LEN = 0.4;
export const HOLE_LIFE = 3;
export const TRACER_SPEED = 120;
