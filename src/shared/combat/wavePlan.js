// 波次难度与运行队列。这里不读任何地图数据：
// profile 提供 id / spawns / planWave(n)，本模块只校验并生成每波独立的可变队列。

const KINDS = new Set(['walker', 'stationary']);

function fail(profile, n, message) {
  const id = profile?.id || '未命名地图';
  throw new Error(`[combat] 地图 ${id} 第 ${n} 波：${message}`);
}

function finite(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

// 波次难度曲线：三张图共用同一份默认值。
export function waveTuning(n) {
  return {
    speed: Math.min(4.2, 2.4 + 0.3 * (n - 1)),
    interval: Math.max(0.45, 1.7 - 0.11 * (n - 1)),
    reaction: Math.max(0.55, 1.4 - 0.15 * (n - 1)),
  };
}

// 按 profile 的计划生成本波队列。返回全新对象，写入 spawned 不会污染 profile。
export function buildWaveQueue(profile, n) {
  if (!profile || typeof profile.planWave !== 'function' || !profile.spawns) {
    throw new Error('[combat] profile 必须提供 spawns 与 planWave(n)');
  }
  const plan = profile.planWave(n);
  if (!Array.isArray(plan) || plan.length === 0) {
    fail(profile, n, '计划为空');
  }

  return plan.map((entry, index) => {
    const where = `第 ${index + 1} 项`;
    if (!entry || typeof entry !== 'object') fail(profile, n, `${where}不是对象`);

    const spawnKey = entry.spawnKey;
    if (typeof spawnKey !== 'string' || spawnKey === '') {
      fail(profile, n, `${where}缺少 spawnKey`);
    }
    const spawn = profile.spawns[spawnKey];
    if (!spawn) fail(profile, n, `${where}未知点位 "${spawnKey}"`);
    if (!finite(spawn.x) || !finite(spawn.y) || !finite(spawn.z)) {
      fail(profile, n, `点位 "${spawnKey}" 坐标非法（y 必填且必须是有限数）`);
    }

    const kind = entry.kind ?? 'walker';
    if (!KINDS.has(kind)) fail(profile, n, `${where}类型 "${kind}" 不合法`);

    const delay = entry.delay ?? 0;
    if (!finite(delay) || delay < 0) fail(profile, n, `${where}延迟非法`);

    const path = spawn.path ?? [];
    if (!Array.isArray(path)) fail(profile, n, `点位 "${spawnKey}" 的 path 不是数组`);
    const points = path.map((point, i) => {
      if (!point || !finite(point.x) || !finite(point.z)) {
        fail(profile, n, `点位 "${spawnKey}" 路径第 ${i + 1} 点坐标非法`);
      }
      return { x: point.x, z: point.z };
    });

    return {
      spawnKey,
      kind,
      delay,
      spawned: false,
      spawn: { x: spawn.x, y: spawn.y, z: spawn.z, path: points },
    };
  });
}
