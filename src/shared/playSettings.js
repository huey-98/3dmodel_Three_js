import './fastOutputEncode.js';

// 炙热沙城和荒漠迷城共用的移动速度、鼠标灵敏度和第一人称视野。数值记在 localStorage。
const STORAGE_KEY = '3dmodel.playSettings';
const MOVE_MIN = 0.5;
const MOVE_MAX = 2.5;
const LOOK_MIN = 0.25;
const LOOK_MAX = 3;
const FOV_MIN = 70;
const FOV_MAX = 110;
const FOV_DEFAULT = 90;
/** 默认画质：按设备像素比渲染，上限 2，和场景入口的 min(devicePixelRatio, 2) 一致。 */
export const PIXEL_RATIO_DEFAULT = 2;
/** 性能档：像素比上限 1，不再超采样。弱设备或核显才手动打开。 */
export const PIXEL_RATIO_PERFORMANCE = 1;
/**
 * 默认可接受约 15% 画质：3D 内部分辨率再乘这个系数。
 * CSS 画布仍按窗口铺满，测量视口下呈现仍是 1920×1080。
 * 性能模式不叠乘（已经降到 1 倍）。
 */
export const INTERNAL_PIXEL_SCALE = 0.85;
/** 默认开 MSAA。场景入口仍写 antialias: true，性能档在 getContext 里覆盖成 false。 */
export const ANTIALIAS_DEFAULT = true;
/**
 * 阴影贴图 pass 默认关：静态世界已合批成无光照 MeshBasic + 烘焙自发光，地面不接收阴影，
 * 开着只是多跑一遍阴影 pass，几乎看不到区别。场景入口仍写 shadowMap.enabled = true。
 */
export const SHADOW_MAP_DEFAULT = false;

/** 性能模式存在同一份设置里，而 getContext 在设置面板创建前就要读，所以单独取一次。 */
function storedPerformanceMode() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}').performance === true;
  } catch {
    return false;
  }
}

/** 场景入口仍写 antialias: true，真正建上下文时按画质档决定要不要 MSAA。 */
export function webglContextAttributes(attrs, performance = storedPerformanceMode()) {
  return { ...(attrs || {}), antialias: performance ? false : ANTIALIAS_DEFAULT };
}

if (typeof HTMLCanvasElement !== 'undefined') {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function getContextByQuality(type, attrs) {
    if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') {
      attrs = webglContextAttributes(attrs);
    }
    return originalGetContext.call(this, type, attrs);
  };
}

let pixelCap = storedPerformanceMode() ? PIXEL_RATIO_PERFORMANCE : PIXEL_RATIO_DEFAULT;
const wrappedRenderers = new WeakSet();
const tracked = [];

function qualityScale() {
  return pixelCap <= PIXEL_RATIO_PERFORMANCE ? 1 : INTERNAL_PIXEL_SCALE;
}

function applyPixelRatio(orig, requested) {
  const numeric = Number(requested);
  const value = Number.isFinite(numeric) ? numeric : PIXEL_RATIO_DEFAULT;
  return orig(Math.min(value, pixelCap) * qualityScale());
}

/**
 * 包住实例上的 setPixelRatio（Three 不走原型方法），按当前画质档夹住上限。
 * 同时按画质档设置阴影贴图 pass。场景在 createPerfStats 里传入 renderer。
 */
export function attachPixelRatioCap(renderer) {
  if (!renderer || wrappedRenderers.has(renderer)) return;
  wrappedRenderers.add(renderer);
  if (renderer.shadowMap) renderer.shadowMap.enabled = SHADOW_MAP_DEFAULT;
  const orig = renderer.setPixelRatio.bind(renderer);
  renderer.setPixelRatio = function setPixelRatioCapped(value) {
    return applyPixelRatio(orig, value);
  };
  tracked.push({ orig });
  renderer.setPixelRatio(renderer.getPixelRatio());
}

export function setPixelRatioCap(cap) {
  pixelCap = cap;
  const dpr = typeof devicePixelRatio === 'number' ? devicePixelRatio : PIXEL_RATIO_DEFAULT;
  for (const { orig } of tracked) applyPixelRatio(orig, dpr);
}

function clamp(value, min, max, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return {
      moveScale: clamp(raw.moveScale, MOVE_MIN, MOVE_MAX, 1),
      lookScale: clamp(raw.lookScale, LOOK_MIN, LOOK_MAX, 1),
      fov: clamp(raw.fov, FOV_MIN, FOV_MAX, FOV_DEFAULT),
      // 音效默认关闭，只有明确存过 true 才打开
      sound: raw.sound === true,
      // 性能模式默认关闭，默认走完整画质
      performance: raw.performance === true,
    };
  } catch {
    return { moveScale: 1, lookScale: 1, fov: FOV_DEFAULT, sound: false, performance: false };
  }
}

function save(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // 隐私模式等环境写不进本地存储时，本次会话内的滑杆仍然有效
  }
}

export function createPlaySettings({ withSound = true } = {}) {
  const state = load();
  const font = '"Microsoft YaHei", sans-serif';

  const corner = document.createElement('div');
  corner.style.cssText = [
    'position:absolute',
    'top:12px',
    'right:12px',
    'z-index:6',
    'display:flex',
    'flex-direction:column',
    'align-items:flex-end',
    'gap:8px',
    `font-family:${font}`,
  ].join(';');

  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:8px;align-items:center';

  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '设置';
  button.setAttribute('aria-expanded', 'false');
  button.style.cssText = [
    'color:#fff',
    'font:13px "Microsoft YaHei", sans-serif',
    'background:rgba(0,0,0,.55)',
    'padding:8px 12px',
    'border-radius:8px',
    'border:0',
    'cursor:pointer',
  ].join(';');

  const panel = document.createElement('div');
  panel.style.cssText = [
    'color:#fff',
    'font-size:13px',
    'line-height:1.4',
    'background:rgba(0,0,0,.72)',
    'padding:12px 14px',
    'border-radius:8px',
    'width:232px',
    'display:none',
    'flex-direction:column',
    'gap:12px',
    'user-select:none',
  ].join(';');

  addSlider(panel, '移动速度', state.moveScale * 100, MOVE_MIN * 100, MOVE_MAX * 100, 5, (n) => `${n}%`, (n) => {
    state.moveScale = n / 100;
    save(state);
  });
  addSlider(panel, '鼠标灵敏度', state.lookScale * 100, LOOK_MIN * 100, LOOK_MAX * 100, 5, (n) => `${n}%`, (n) => {
    state.lookScale = n / 100;
    save(state);
  });
  addSlider(panel, '视野', state.fov, FOV_MIN, FOV_MAX, 1, (n) => `${n}°`, (n) => {
    state.fov = n;
    save(state);
  });
  addToggle(panel, '性能模式', state.performance, (on) => {
    state.performance = on;
    setPixelRatioCap(on ? PIXEL_RATIO_PERFORMANCE : PIXEL_RATIO_DEFAULT);
    save(state);
  });
  addNote(panel, '默认可接受约 15% 画质：内部分辨率约为窗口像素的 85%，显示尺寸不变。');
  addNote(panel, '性能模式把分辨率降到 1 倍，刷新后同时关掉抗锯齿。');
  addNote(panel, '阴影贴图：关（静态世界已烘焙，开它没有可见收益）');
  setPixelRatioCap(state.performance ? PIXEL_RATIO_PERFORMANCE : PIXEL_RATIO_DEFAULT);
  if (withSound) {
    addToggle(panel, '音效', state.sound, (on) => {
      state.sound = on;
      save(state);
    });
  }

  button.addEventListener('click', () => {
    const open = panel.style.display === 'none';
    panel.style.display = open ? 'flex' : 'none';
    button.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (document.pointerLockElement) document.exitPointerLock();
  });

  const home = document.getElementById('home');
  if (home) home.style.position = 'static';
  row.append(button);
  if (home) row.append(home);
  corner.append(row, panel);
  document.body.append(corner);

  return {
    moveScale() { return state.moveScale; },
    lookScale() { return state.lookScale; },
    fov() { return state.fov; },
    sound() { return state.sound; },
    performance() { return state.performance; },
  };
}

function addNote(panel, text) {
  const note = document.createElement('div');
  note.style.cssText = 'color:#c8c8c8;font-size:12px;line-height:1.4';
  note.textContent = text;
  panel.append(note);
}

function addToggle(panel, name, current, onChange) {
  const label = document.createElement('label');
  label.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer';
  const caption = document.createElement('span');
  caption.textContent = name;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.checked = current;
  input.style.cssText = 'width:16px;height:16px;accent-color:#9ecbff;margin:0;cursor:pointer';
  input.addEventListener('change', () => {
    onChange(input.checked);
  });
  label.append(caption, input);
  panel.append(label);
}

function addSlider(panel, name, current, min, max, step, format, onChange) {
  const label = document.createElement('label');
  label.style.cssText = 'display:flex;flex-direction:column;gap:6px;cursor:pointer';
  const title = document.createElement('span');
  title.style.cssText = 'display:flex;justify-content:space-between';
  const caption = document.createElement('span');
  caption.textContent = name;
  const value = document.createElement('span');
  title.append(caption, value);
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(min);
  input.max = String(max);
  input.step = String(step);
  input.value = String(current);
  input.style.cssText = 'width:100%;accent-color:#9ecbff;margin:0';
  const show = () => {
    value.textContent = format(Number(input.value));
  };
  show();
  input.addEventListener('input', () => {
    show();
    onChange(Number(input.value));
  });
  label.append(title, input);
  panel.append(label);
}
