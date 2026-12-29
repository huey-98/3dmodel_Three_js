// +Z 沿主柄指向刀尖，+X 朝手背。角度为弧度，手指通道从 0（放松）到 1（扣紧）。
const grip = { x: 0.185, y: -0.166, z: -0.474, dx: -0.81, dy: 0.28, dz: -0.53,
  roll: 0.98, curl: 1, index: 1, thumb: 1, thumbReach: 0, elbowX: 0.266, withdraw: 0, show: 0,
  turn: 0, spin: 0, handleB: 0, bladeTurn: 0 };
// 待机时拇指沿柄伸向刀根，发力时收回。翻刀使用单独的夹持姿势。
const ready = { z: -0.50, dx: -0.853, dy: 0.285, dz: -0.44, roll: 0.88 };
const idle = {
  ...ready, x: 0.224, y: -0.178, elbowX: 0.178, curl: 0.94, index: 0.93, thumbReach: 0.70,
};
const key = (t, changes = idle) => ({ t, ...grip, ...changes });
const folded = { handleB: 2 * Math.PI, bladeTurn: Math.PI };
// 掌根始终朝向右下，转刀由夹持点承担。刀轴保持朝左，避免经过竖直方向时翻腕。
const palm = { dx: -0.95, dy: 0.18, dz: -0.22, roll: 0.52, elbowX: 0.2,
  curl: 0.06, index: 0.28, thumb: 0.92 };
const display = { ...palm, x: 0.148, y: -0.066, z: -0.434, show: 1, withdraw: 1 };
const flourish = (t, changes) => key(t, { ...display, ...changes });
const strike = (t, pose) => key(t, { withdraw: 1, ...pose });

export const butterflyTracks = {
  draw: [
    key(0, { ...ready, ...folded, x: 0.17, y: -0.34, withdraw: 0.82 }),
    key(0.12, { ...palm, ...folded, x: 0.135, y: -0.154, roll: 0.72, curl: 0.72, withdraw: 0.48 }),
    key(0.23, { ...palm, x: 0.14, y: -0.046, z: -0.48, handleB: 5.31, bladeTurn: 3.08, thumb: 0.38, withdraw: 0.18 }),
    key(0.34, { ...palm, x: 0.146, y: -0.031, z: -0.48, handleB: 3.1, bladeTurn: 2.73, thumb: 0.12 }),
    key(0.45, { ...palm, x: 0.124, y: -0.044, z: -0.485, handleB: 1.46, bladeTurn: 1.03, thumb: 0.78 }),
    key(0.53, { ...palm, x: 0.119, y: -0.072, z: -0.49, handleB: 0.62, bladeTurn: 0.21, index: 0.57 }),
    key(0.61, { ...ready, x: 0.154, y: -0.134, roll: 0.7, handleB: 0.04, curl: 0.83 }),
    key(0.69, { ...idle, x: 0.228, y: -0.188, thumbReach: 0.5 }),
    key(0.79),
  ],
  inspect: [
    key(0),
    key(0.14, { ...ready, x: 0.186, y: -0.192, elbowX: 0.18, curl: 0.51, show: 0.26, withdraw: 0.68 }),
    key(0.28, { ...palm, x: 0.116, y: -0.079, z: -0.49, roll: 0.71, show: 0.8,
      withdraw: 1, handleB: 1.3, bladeTurn: 0.52, curl: 0.08, index: 0.48 }),
    flourish(0.43, { x: 0.105, y: -0.018, z: -0.51, spin: -0.52, handleB: 3.31, bladeTurn: 1.85 }),
    flourish(0.56, { x: 0.129, y: 0.003, z: -0.52, spin: -1.53, handleB: 5.75, bladeTurn: 2.98 }),
    flourish(0.68, { ...folded, x: 0.098, y: -0.046, z: -0.49, spin: -3.86, roll: 0.66 }),
    flourish(0.82, { x: 0.087, y: -0.078, z: -0.48, spin: -5.8, handleB: 4.84, bladeTurn: 2.92 }),
    flourish(0.97, { x: 0.101, y: -0.053, z: -0.47, spin: -6.13, handleB: 2.88, bladeTurn: 1.83, thumb: 0.45 }),
    flourish(1.12, { x: 0.111, z: -0.465, spin: -6.56, handleB: 1.1, bladeTurn: 0.46 }),
    // 两柄呈扇形停留，翻腕让刀面受光，拇指与食指保持接触。
    flourish(1.27, { spin: -7.13, handleB: 0.67, bladeTurn: 0.23, index: 0.44, thumb: 1, roll: 0.69, curl: 0.23 }),
    flourish(1.88, { x: 0.158, y: -0.079, z: -0.403, spin: -7.32, handleB: 0.59, bladeTurn: 0.19, roll: 0.31, index: 0.46, thumb: 1, curl: 0.29 }),
    flourish(2.07, { x: 0.143, y: -0.09, spin: -7.1, handleB: 0.83, bladeTurn: 0.24 }),
    flourish(2.22, { x: 0.123, y: -0.094, z: -0.47, spin: -6.6, handleB: 0.17, bladeTurn: 0.05, index: 0.78, curl: 0.28 }),
    key(2.34, { ...ready, x: 0.168, y: -0.134, spin: -2 * Math.PI, roll: 0.74, elbowX: 0.18, curl: 0.89, show: 0.68, withdraw: 0.6 }),
    key(2.59, { ...idle, spin: -2 * Math.PI }),
  ],
  // 沿用爪子刀的轻击节奏：沉腕到左下，斜向右上掠过中线，再从低位回收。
  // 双柄保持合拢，改由手腕带动刀面和纵深。
  slash: [
    key(0),
    strike(0.055, { x: 0.19, y: -0.271, z: -0.425, dx: -0.58, dy: -0.19, dz: -0.79,
      roll: 0.78, elbowX: 0.13, withdraw: 0.65 }),
    strike(0.115, { x: -0.17, y: -0.302, z: -0.427, dx: -0.91, dy: -0.09, dz: -0.4,
      roll: 0.58, elbowX: -0.13 }),
    strike(0.155, { x: -0.084, y: -0.162, z: -0.46, dx: -0.96, dy: 0.14, dz: -0.24,
      roll: 0.69, elbowX: -0.12 }),
    strike(0.20, { x: 0.218, y: -0.076, z: -0.535, dx: -0.92, dy: 0.28, dz: -0.28,
      roll: 0.86, elbowX: 0.02 }),
    strike(0.25, { x: 0.49, y: -0.071, z: -0.464, dx: -0.69, dy: 0.38, dz: -0.62,
      roll: 1.14, elbowX: 0.28 }),
    strike(0.32, { x: 0.478, y: -0.321, z: -0.415, dx: -0.43, dy: -0.29, dz: -0.85,
      roll: 0.96, elbowX: 0.34, withdraw: 0.89 }),
    key(0.405, { ...ready, x: 0.29, y: -0.229, elbowX: 0.22, thumbReach: 0.45, withdraw: 0.16 }),
    key(0.48),
  ],
  // 连击由右上向左下反扫，甩过中线后沉腕收刀。
  backslash: [
    key(0),
    strike(0.055, { x: 0.253, y: -0.259, z: -0.427, dx: -0.13, dy: 0.13, dz: -0.98,
      roll: 0.08, elbowX: 0.33, withdraw: 0.65 }),
    strike(0.115, { x: 0.267, y: -0.132, z: -0.438, dx: 0.85, dy: 0.34, dz: -0.40,
      roll: -0.51, elbowX: 0.44 }),
    strike(0.155, { x: 0.172, y: -0.026, z: -0.47, dx: 0.94, dy: 0.24, dz: -0.24,
      roll: -0.69, elbowX: 0.35 }),
    strike(0.20, { x: -0.222, y: -0.079, z: -0.535, dx: 0.90, dy: 0.31, dz: -0.30,
      roll: -0.83, elbowX: 0.17 }),
    strike(0.25, { x: -0.475, y: -0.207, z: -0.487, dx: 0.84, dy: 0.35, dz: -0.41,
      roll: -0.93, elbowX: -0.08 }),
    strike(0.32, { x: -0.322, y: -0.40, z: -0.43, dx: 0.43, dy: 0.12, dz: -0.89,
      roll: -0.25, elbowX: 0.01, withdraw: 0.89 }),
    key(0.405, { x: 0.123, y: -0.297, z: -0.445, dx: -0.70, dy: 0.12, dz: -0.70,
      roll: 0.57, elbowX: 0.18, thumbReach: 0.45, withdraw: 0.16 }),
    key(0.48),
  ],
  // 沉腕换向后从右下向左前伸臂。刺出后手腕继续向左，刀尖随翻腕抬起。
  stab: [
    key(0),
    key(0.064, { x: 0.235, y: -0.201, z: -0.426, dx: -0.85, dy: 0.03, dz: -0.51,
      roll: 0.9, thumbReach: 0.28, curl: 0.82, index: 0.86, withdraw: 0.52 }),
    key(0.129, { x: 0.156, y: -0.366, z: -0.445, dx: -0.97, dy: 0.08, dz: -0.23,
      roll: 0.68, turn: 1.49, curl: 0.52, index: 0.69, elbowX: 0.23, withdraw: 1 }),
    key(0.199, { x: 0.103, y: -0.208, z: -0.459, dx: -0.91, dy: 0.39, dz: 0.14,
      roll: 0.72, turn: Math.PI, elbowX: 0.175, withdraw: 1 }),
    key(0.252, { x: -0.075, y: -0.072, z: -0.567, dx: -0.89, dy: 0.04, dz: 0.45,
      roll: 0.84, turn: Math.PI, elbowX: 0.109, withdraw: 1 }),
    key(0.30, { x: -0.224, y: -0.046, z: -0.676, dx: -0.877, dy: -0.31, dz: 0.37,
      roll: 0.99, turn: Math.PI, elbowX: 0.078, withdraw: 1 }),
    key(0.359, { x: -0.268, y: -0.061, z: -0.655, dx: -0.825, dy: -0.49, dz: 0.28,
      roll: 0.85, turn: Math.PI, elbowX: 0.075, withdraw: 1 }),
    key(0.422, { x: -0.186, y: -0.246, z: -0.515, dx: -0.67, dy: -0.68, dz: 0.31,
      roll: 0.66, turn: Math.PI, elbowX: 0.129, withdraw: 1 }),
    key(0.493, { x: 0.072, y: -0.398, z: -0.435, dx: -0.92, dy: -0.18, dz: -0.26,
      roll: 0.55, turn: 1.32, curl: 0.51, index: 0.69, elbowX: 0.22, withdraw: 0.96 }),
    key(0.565, { x: 0.186, y: -0.192, z: -0.449, dx: -0.93, dy: 0.154, dz: -0.35,
      roll: 0.9, elbowX: 0.31, thumbReach: 0.53, withdraw: 0.33 }),
    key(0.62),
  ],
};
