// 荒漠迷城的战斗配置：出生点、阳台固定点位与每波编排。
// 只描述地图内容，波次规则（难度曲线、队列校验）在 @shared/combat/wavePlan.js。

// 世界坐标，y 必填。南凹槽两个口子是主攻方向，东拱门和货车旁是侧翼，北面从背后压过来。
// path 的每一点都是世界坐标 {x,z}，敌人不会走进任何 rooms 范围里。
const SPAWNS = {
  southLeft: {
    x: -6, y: 0, z: 26.5,
    path: [{ x: -6, z: 19 }, { x: -6, z: 12 }, { x: -6, z: 8.6 }],
  },
  southRight: {
    x: 7, y: 0, z: 26.5,
    path: [{ x: 7, z: 19 }, { x: 7, z: 12 }, { x: 7, z: 8.6 }],
  },
  north: {
    x: 3, y: 0, z: -17,
    path: [{ x: 3, z: -12 }, { x: 2, z: -9 }, { x: 2, z: -7.4 }],
  },
  northWest: {
    x: -10, y: 0, z: -17,
    path: [{ x: -10, z: -12 }, { x: -8, z: -9.5 }, { x: -8, z: -7.4 }],
  },
  northEast: {
    x: 10, y: 0, z: -17,
    path: [{ x: 10, z: -12 }, { x: 8, z: -9.5 }, { x: 8, z: -7.4 }],
  },
  // 东拱门在蓝楼西侧，进门后斜穿广场，停在棚子东侧外沿。
  arch: {
    x: 14.5, y: 0, z: 13.05,
    path: [{ x: 12.2, z: 13.05 }, { x: 9.5, z: 10 }, { x: 9.4, z: 8.4 }],
  },
  // 货车停在广场西南，从车身东南侧的摊位间绕进来。
  van: {
    x: -16.5, y: 0, z: 17.5,
    path: [{ x: -15, z: 11 }, { x: -11, z: 8.6 }, { x: -8.6, z: 8.4 }],
  },
};

// 阳台居高临下，不从地面走；固定站位不做地面吸附，所以 y 直接写台面高度。
const BALCONY = { x: -19.5, y: 3.7, z: 6 };

// 第 1 波只从南凹槽两侧来，玩家先熟悉正面交火；北面从第 2 波开始压过来。
function planWave(n) {
  if (n === 1) {
    return [
      { spawnKey: 'southLeft', kind: 'walker', delay: 0 },
      { spawnKey: 'southRight', kind: 'walker', delay: 1.4 },
      { spawnKey: 'southLeft', kind: 'walker', delay: 3.2 },
    ];
  }
  if (n === 2) {
    return [
      { spawnKey: 'southLeft', kind: 'walker', delay: 0 },
      { spawnKey: 'southRight', kind: 'walker', delay: 0.8 },
      { spawnKey: 'north', kind: 'walker', delay: 2 },
      { spawnKey: 'arch', kind: 'walker', delay: 3 },
      { spawnKey: 'van', kind: 'walker', delay: 4.2 },
    ];
  }
  const plan = [];
  const order = [
    'southLeft', 'southRight', 'arch',
    'north', 'northWest', 'northEast', 'van',
  ];
  const count = n === 3 ? 7 : Math.min(16, 7 + (n - 3));
  for (let i = 0; i < count; i++) {
    plan.push({
      spawnKey: order[i % order.length],
      kind: 'walker',
      delay: i * Math.max(0.6, 1.6 - n * 0.1),
    });
  }
  if (n === 3) {
    plan.push({ spawnKey: 'balcony', kind: 'stationary', delay: 2.4 });
    plan.push({ spawnKey: 'balcony', kind: 'stationary', delay: 3.6 });
  } else if (n >= 5) {
    plan.push({ spawnKey: 'balcony', kind: 'stationary', delay: 2 });
  }
  return plan;
}

export const bazaarCombatProfile = {
  id: 'bazaar',
  spawns: { ...SPAWNS, balcony: BALCONY },
  planWave,
};
