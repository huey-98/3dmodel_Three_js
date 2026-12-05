#!/usr/bin/env node
// Headless Chrome sampler for ?stats scenes.
// Captures vsync-capped rAF gaps plus uncapped JS time, draw calls, triangles, and mesh counts.
// Viewport 1280×720, deviceScaleFactor 1.5（页面 devicePixelRatio 1.5）。
// 默认渲染器上限是 DPR 1.0，所以绘制缓冲是 1280×720；高清档才会到 1920×1080。

import puppeteer from 'puppeteer-core';

const BASE = process.env.PERF_BASE || 'http://127.0.0.1:4173';
const CHROME = process.env.CHROME || '/usr/bin/google-chrome-stable';
const VIEW = { width: 1280, height: 720, deviceScaleFactor: 1.5 };
const STATIC_FRAMES = 150;
const WARMUP = 40;

const PAGES = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
    '/src/scenes/dust2/?stats&spawn=a',
    '/src/scenes/dust2/?stats&spawn=t',
    '/src/scenes/nuke/?stats',
    '/src/scenes/bazaar/?stats&mode=free',
  ];

function pct(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.ceil(sorted.length * p) - 1);
  return sorted[Math.max(0, idx)];
}

function summarize(values) {
  const nums = values.filter((v) => Number.isFinite(v) && v > 0).sort((a, b) => a - b);
  if (!nums.length) return null;
  const sum = nums.reduce((a, b) => a + b, 0);
  return {
    n: nums.length,
    avg: sum / nums.length,
    p50: pct(nums, 0.5),
    p95: pct(nums, 0.95),
    max: nums[nums.length - 1],
  };
}

async function samplePage(browser, path) {
  const page = await browser.newPage();
  await page.setViewport(VIEW);
  page.setDefaultTimeout(120000);
  const url = `${BASE}${path}`;
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__perf && window.__perfRenderer && window.__perfScene, { timeout: 60000 });

  const result = await page.evaluate(async ({ frames, warmup }) => {
    const waitFrames = (n) => new Promise((resolve) => {
      let i = 0;
      const tick = () => {
        i += 1;
        if (i >= n) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    await waitFrames(warmup);

    const gaps = [];
    let last = performance.now();
    await new Promise((resolve) => {
      const tick = (now) => {
        gaps.push(now - last);
        last = now;
        if (gaps.length >= frames) resolve();
        else requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });

    const snap = window.__perf.snapshot();
    const renderer = window.__perfRenderer;
    const scene = window.__perfScene;
    let meshes = 0;
    const mat = new Set();
    const geo = new Set();
    const leftover = [];
    scene.traverse((obj) => {
      if (!obj.isMesh) return;
      meshes += 1;
      const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of materials) if (m) mat.add(m.uuid);
      if (obj.geometry) geo.add(obj.geometry.uuid);
      leftover.push({
        name: obj.name || '',
        type: obj.material && obj.material.type,
        atlas: Boolean(obj.userData.atlasMesh),
        layer: obj.layers.mask,
        cast: obj.castShadow,
        recv: obj.receiveShadow,
      });
    });

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const timer = gl.getExtension('EXT_disjoint_timer_query_webgl2')
      || gl.getExtension('EXT_disjoint_timer_query');

    return {
      snap,
      leftover,
      meshes,
      materials: mat.size,
      geometries: geo.size,
      gaps,
      webgl: {
        vendor: dbg ? gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR),
        renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER),
        gpuTimer: Boolean(timer),
      },
      pixelRatio: renderer.getPixelRatio(),
      drawingBuffer: [renderer.domElement.width, renderer.domElement.height],
      antialias: Boolean(gl.getContextAttributes()?.antialias),
      shadows: renderer.shadowMap.enabled,
      shadowType: renderer.shadowMap.type,
    };
  }, { frames: STATIC_FRAMES, warmup: WARMUP });

  await page.close();
  const gap = summarize(result.gaps);
  return {
    path,
    errors,
    webgl: result.webgl,
    pixelRatio: result.pixelRatio,
    drawingBuffer: result.drawingBuffer,
    antialias: result.antialias,
    shadows: result.shadows,
    leftover: result.leftover,
    meshes: result.meshes,
    materials: result.materials,
    geometries: result.geometries,
    calls: result.snap.calls,
    triangles: result.snap.triangles,
    jsAvgMs: result.snap.jsAvgMs,
    jsP95Ms: result.snap.jsP95Ms,
    panelFps: result.snap.fps,
    panelFrameAvgMs: result.snap.frameAvgMs,
    panelFrameP95Ms: result.snap.frameP95Ms,
    panelFrames: result.snap.frames,
    raf: gap,
  };
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--ignore-gpu-blocklist',
    '--use-gl=angle',
    '--use-angle=gl',
    `--window-size=${VIEW.width},${VIEW.height}`,
  ],
});

const rows = [];
for (const path of PAGES) {
  try {
    const row = await samplePage(browser, path);
    rows.push(row);
    console.log(JSON.stringify(row, null, 2));
  } catch (err) {
    console.error(`FAIL ${path}:`, err);
    rows.push({ path, error: String(err) });
  }
}

await browser.close();
console.log('--- summary ---');
console.log(JSON.stringify(rows.map((r) => ({
  path: r.path,
  calls: r.calls,
  triangles: r.triangles,
  meshes: r.meshes,
  jsAvgMs: r.jsAvgMs,
  jsP95Ms: r.jsP95Ms,
  rafAvg: r.raf?.avg,
  rafP95: r.raf?.p95,
  error: r.error,
})), null, 2));
