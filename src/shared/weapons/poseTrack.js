import * as THREE from 'three';

// 相邻段共享切线，局部极值和首尾速度归零，避免过冲和段间停顿。
function tangents(keys, channels) {
  return keys.map((c, i) => {
    const p = keys[i - 1], n = keys[i + 1];
    return Object.fromEntries(channels.map(key => {
      if (!p || !n) return [key, 0];
      const l = (c[key] - p[key]) / (c.t - p.t), r = (n[key] - c[key]) / (n.t - c.t);
      return [key, l * r > 0 ? 2 * l * r / (l + r) : 0];
    }));
  });
}

const cache = new WeakMap();

export function samplePose(elapsed, keys, out) {
  if (!cache.has(keys)) {
    const channels = Object.keys(keys[0]).filter(key => key !== 't');
    cache.set(keys, { channels, slopes: tangents(keys, channels) });
  }
  const { channels, slopes: m } = cache.get(keys);
  let i = 0;
  while (i < keys.length - 2 && elapsed >= keys[i + 1].t) i++;
  const a = keys[i], b = keys[i + 1], span = b.t - a.t;
  const u = THREE.MathUtils.clamp((elapsed - a.t) / span, 0, 1);
  const u2 = u * u, v = 1 - u;
  for (const key of channels) {
    out[key] = a[key] * v * v * (1 + 2 * u) + b[key] * u2 * (3 - 2 * u)
      + span * u * v * (v * m[i][key] - u * m[i + 1][key]);
  }
  return out;
}
