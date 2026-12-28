// +Z 沿主柄指向刀尖，+X 朝手背。角度为弧度，手指通道从 0（放松）到 1（扣紧）。
const grip = { x: 0.185, y: -0.166, z: -0.474, dx: -0.81, dy: 0.28, dz: -0.53,
  roll: 0.98, curl: 1, index: 1, thumb: 1, thumbReach: 0, elbowX: 0.266, withdraw: 0, show: 0,
  turn: 0, spin: 0, handleB: 0, bladeTurn: 0 };
// 待机时拇指沿柄伸向刀根，发力时收回。翻刀使用单独的夹持姿势。
const idle = { curl: 0.87, index: 0.87, thumbReach: 1 };
const key = (t, changes = idle) => ({ t, ...grip, ...changes });
const folded = { handleB: 2 * Math.PI, bladeTurn: Math.PI };
const palm = { dx: 0.49, dy: 0.8, dz: -0.31, roll: -0.15, curl: 0.06, index: 0.28, thumb: 0.92 };
const display = { ...palm, x: 0.16, y: -0.066, z: -0.434, show: 1, withdraw: 1 };
const flourish = (t, changes) => key(t, { ...display, ...changes });

export const butterflyTracks = {
  // 提腕时先露出合拢的双柄。副柄先甩出，刀片跟随，拇指先扣回，最后三指接柄。
  draw: [
    key(0, { ...folded, x: 0.14, y: -0.32, dx: -0.64, dy: 0.69, roll: 0.3, withdraw: 0.82 }),
    key(0.12, { ...folded, x: 0.108, y: -0.154, dx: -0.44, dy: 0.79, roll: 0.28, curl: 0.72, withdraw: 0.48 }),
    key(0.23, { ...palm, x: 0.14, y: -0.046, z: -0.48, handleB: 5.31, bladeTurn: 3.08, thumb: 0.38, withdraw: 0.18 }),
    key(0.34, { ...palm, x: 0.146, y: -0.031, z: -0.48, handleB: 3.1, bladeTurn: 2.73, thumb: 0.12 }),
    key(0.45, { ...palm, x: 0.124, y: -0.044, z: -0.485, handleB: 1.46, bladeTurn: 1.03, thumb: 0.78 }),
    key(0.53, { ...palm, dx: 0.15, x: 0.095, y: -0.072, z: -0.49, handleB: 0.62, bladeTurn: 0.21, index: 0.57 }),
    key(0.61, { dx: -0.59, dy: 0.68, x: 0.112, y: -0.124, z: -0.5, roll: 0.39, handleB: 0.04, curl: 0.83 }),
    key(0.69, { x: 0.18, y: -0.165, roll: 0.87, dy: 0.2 }),
    key(0.79),
  ],
  inspect: [
    key(0),
    key(0.14, { x: 0.17, y: -0.17, dx: -0.73, dy: 0.41, curl: 0.51, show: 0.26, withdraw: 0.68 }),
    key(0.28, { x: 0.072, y: -0.079, z: -0.49, dx: -0.15, dy: 0.86, roll: 0.17, show: 0.8,
      withdraw: 1, handleB: 1.3, bladeTurn: 0.52, curl: 0.08, index: 0.48 }),
    // 先收拢，再以食指与拇指的夹持点为中心翻转。手腕只走一个小弧。
    flourish(0.43, { x: 0.095, y: -0.018, z: -0.51, spin: -0.52, handleB: 3.31, bladeTurn: 1.85 }),
    flourish(0.56, { x: 0.129, y: 0.003, z: -0.52, spin: -1.53, handleB: 5.75, bladeTurn: 2.98 }),
    flourish(0.68, { ...folded, x: 0.098, y: -0.046, z: -0.49, spin: -3.86, roll: -0.4 }),
    flourish(0.82, { x: 0.069, y: -0.078, z: -0.48, spin: -5.8, handleB: 4.84, bladeTurn: 2.92 }),
    flourish(0.97, { x: 0.123, y: -0.053, z: -0.47, spin: -6.13, handleB: 2.88, bladeTurn: 1.83, thumb: 0.45 }),
    flourish(1.12, { x: 0.147, spin: -6.56, handleB: 1.1, bladeTurn: 0.46 }),
    // 两柄呈扇形停留，翻腕让刀面受光，拇指与食指保持接触。
    flourish(1.27, { spin: -6.86, handleB: 0.67, bladeTurn: 0.23, index: 0.44, thumb: 1, roll: -0.36, curl: 0.23 }),
    flourish(1.88, { x: 0.158, y: -0.079, z: -0.403, spin: -7.02, handleB: 0.59, bladeTurn: 0.19, roll: 0.18, index: 0.46, thumb: 1, curl: 0.29 }),
    flourish(2.07, { x: 0.143, y: -0.09, spin: -6.86, handleB: 0.83, bladeTurn: 0.24 }),
    flourish(2.22, { dx: 0.14, x: 0.095, y: -0.094, z: -0.47, spin: -6.43, handleB: 0.17, bladeTurn: 0.05, index: 0.78, curl: 0.28 }),
    key(2.34, { x: 0.137, y: -0.134, dx: -0.6, dy: 0.56, spin: -2 * Math.PI, roll: 0.46, curl: 0.89, show: 0.68, withdraw: 0.6 }),
    key(2.59, { ...idle, spin: -2 * Math.PI }),
  ],
  // 右侧翻掌起手，握住双柄由右上斜落，刀尖越过中线后手腕才沉到底。
  slash: [
    key(0),
    key(0.055, { x: 0.264, y: -0.15, z: -0.445, dx: -0.46, dy: 0.39, dz: -0.78, roll: 0.66,
      thumbReach: 0.42, curl: 0.96, withdraw: 0.28 }),
    key(0.11, { x: 0.346, y: -0.082, z: -0.455, dx: 0.44, dy: 0.68, dz: -0.59, roll: -0.16,
      elbowX: 0.44, withdraw: 0.96 }),
    key(0.15, { x: 0.244, y: -0.046, z: -0.546, dx: 0.55, dy: 0.67, dz: -0.5, roll: -0.24,
      elbowX: 0.408, withdraw: 1 }),
    key(0.20, { x: -0.05, y: -0.119, z: -0.658, dx: 0.22, dy: 0.46, dz: -0.86, roll: -0.45,
      elbowX: 0.244, withdraw: 1 }),
    key(0.248, { x: -0.144, y: -0.213, z: -0.581, dx: 0.08, dy: 0.69, dz: -0.73, roll: -0.25,
      elbowX: 0.136, withdraw: 1 }),
    key(0.31, { x: -0.058, y: -0.286, z: -0.478, dx: -0.37, dy: 0.62, dz: -0.7, roll: 0.37,
      elbowX: 0.165, withdraw: 0.95 }),
    key(0.386, { x: 0.16, y: -0.225, z: -0.45, dx: -0.88, dy: 0.12, dz: -0.46, roll: 1.14,
      elbowX: 0.29, withdraw: 0.46, thumbReach: 0.42, index: 0.95 }),
    key(0.48),
  ],
  // 沉腕时在掌心换向。turn 达到半圈后，刀尖指向手部局部 -Z，前臂从右下跟进。
  stab: [
    key(0),
    key(0.066, { x: 0.226, y: -0.204, z: -0.443, dx: -0.81, dy: 0.08, dz: -0.55, roll: 0.91,
      thumbReach: 0.34, curl: 0.74, index: 0.8, withdraw: 0.4 }),
    key(0.121, { x: 0.194, y: -0.345, z: -0.454, dx: -0.94, dy: 0.12, dz: -0.3, roll: 0.61,
      turn: 1.33, curl: 0.51, index: 0.61, elbowX: 0.25, withdraw: 0.95 }),
    key(0.18, { x: 0.108, y: -0.192, z: -0.51, dx: -0.92, dy: 0.46, dz: 0.28, roll: 0.67,
      turn: Math.PI, elbowX: 0.19, withdraw: 1 }),
    key(0.226, { x: 0.001, y: -0.091, z: -0.616, dx: -0.87, dy: 0.2, dz: 0.45, roll: 0.86,
      turn: Math.PI, elbowX: 0.155, withdraw: 1 }),
    key(0.264, { x: -0.112, y: -0.064, z: -0.672, dx: -0.84, dy: -0.1, dz: 0.5, roll: 1.04,
      turn: Math.PI, elbowX: 0.153, withdraw: 1 }),
    key(0.30, { x: -0.183, y: -0.091, z: -0.702, dx: -0.715, dy: -0.36, dz: 0.6, roll: 1.05,
      turn: Math.PI, elbowX: 0.189, withdraw: 1 }),
    key(0.367, { x: -0.198, y: -0.113, z: -0.68, dx: -0.67, dy: -0.47, dz: 0.59, roll: 0.95,
      turn: Math.PI, elbowX: 0.213, withdraw: 1 }),
    key(0.433, { x: -0.14, y: -0.239, z: -0.571, dx: -0.69, dy: -0.59, dz: 0.43, roll: 0.83,
      turn: Math.PI, elbowX: 0.2, withdraw: 1 }),
    key(0.503, { x: 0.063, y: -0.357, z: -0.46, dx: -0.92, dy: -0.18, dz: -0.19, roll: 0.58,
      turn: 1.41, curl: 0.53, index: 0.61, elbowX: 0.27, withdraw: 0.85 }),
    key(0.563, { x: 0.202, y: -0.205, z: -0.46, dx: -0.87, dy: 0.16, dz: -0.46,
      thumbReach: 0.47, withdraw: 0.27 }),
    key(0.62),
  ],
};
