// 着色器预热助手：用游离对象借目标场景的灯光与相机参数预编译材质，
// 不改场景子节点、不要求对象挂载，renderer 缺失或不支持 compileAsync 时静默跳过。
export function compileRootsAsync(renderer, roots, camera, targetScene = null) {
  if (!renderer || typeof renderer.compileAsync !== 'function') return Promise.resolve();
  const list = (Array.isArray(roots) ? roots : [roots]).filter(Boolean);
  if (!list.length) return Promise.resolve();
  return Promise.all(list.map((root) => {
    try {
      return Promise.resolve(renderer.compileAsync(root, camera, targetScene ?? root)).catch(() => {});
    } catch {
      return Promise.resolve();
    }
  })).then(() => undefined);
}

export function scheduleIdlePrewarm(task) {
  const timer = setTimeout(() => { task(); }, 0);
  if (typeof timer === 'object' && timer && 'unref' in timer) timer.unref();
  return timer;
}
