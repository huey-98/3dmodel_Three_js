// 武器数值、射程与时序常量：调手感只改这里。
// 射程用世界米，不再乘任何地图比例：原 48 × MAP_SCALE(1.5) = 72。
import * as THREE from 'three';

export const RANGE = 72;
export const KNIFE_REACH = 2.1;
/** 轻击（左键横斩）与重击（右键前刺）各自的时长、命中时刻与冷却。 */
export const KNIFE_ATTACKS = {
  slash: { time: 0.48, hit: 0.2, gap: 0.48 },
  stab: { time: 0.62, hit: 0.3, gap: 0.62 },
};
/** 武器近景层视野：对应 CS2 的 viewmodel_fov 默认 60，独立于世界视野。 */
export const VIEWMODEL_FOV = 60;
export const RIFLE_MUZZLE_Z = 0.9;
export const RIFLE_ROLL = THREE.MathUtils.degToRad(2);
export const PISTOL_MUZZLE_Z = 0.415;
/** 静止姿态：近景层相机空间里的位置，以及枪口朝向（未归一化）。 */
export const RIFLE_VIEW = { x: 0.3, y: -0.24, z: -0.58, dx: -0.14, dy: 0.04, dz: -1 };
export const PISTOL_VIEW = { x: 0.24, y: -0.25, z: -0.52, dx: -0.26, dy: 0.02, dz: -0.96 };
export const WEAPONS = {
  rifle: { label: 'M4A1', mag: 30, reserve: 90, auto: true, gap: 0.09, reload: 1.65, flame: 1, recoil: 0.028 },
  pistol: { label: 'USP', mag: 12, reserve: 36, auto: false, gap: 0.2, reload: 1.3, flame: 0.62, recoil: 0.018 },
  // 刀的时长、命中时刻与冷却统一放在 KNIFE_ATTACKS，这里不再重复一份 gap。
  knife: { label: '爪子刀', auto: false },
};

export const FLAME_LEN = 0.4;
export const HOLE_LIFE = 3;
export const TRACER_SPEED = 120;
