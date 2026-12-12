#!/usr/bin/env node
// Headless Chrome sampler for ?stats scenes.
// Captures vsync-capped rAF gaps plus uncapped full-frame rendering time:
// several draws inside one rAF, then a 1×1 readPixels GPU fence, divided by count.
// gl.finish() on ANGLE/Chromium does not wait for GPU, so it is not used as the fence.
// Viewport 1280×720, deviceScaleFactor 1.5（页面 devicePixelRatio 1.5）。
// 默认渲染器上限是 2，再乘 INTERNAL_PIXEL_SCALE 0.78（本脚本视口下绘制缓冲约 1497×842）。
// 每次采样使用干净的浏览器配置，默认档与历史低分辨率数据分开比较。

import puppeteer from 'puppeteer-core';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.PERF_BASE || 'http://127.0.0.1:4173';
const CHROME = process.env.CHROME || [
  ...[process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).flatMap((dir) => [
      join(dir, 'Google/Chrome/Application/chrome.exe'),
      join(dir, 'Microsoft/Edge/Application/msedge.exe'),
    ]),
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome-stable', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((path) => existsSync(path));
if (!CHROME) throw new Error('请将 CHROME 设为 Chrome 或 Edge 可执行文件的路径。');
const VIEW = { width: 1280, height: 720, deviceScaleFactor: 1.5 };
const STATIC_FRAMES = 150;
const WARMUP = 40;
const RENDER_INNER = 8;
const RENDER_SAMPLES = 40;
const RENDER_WARMUP = 4;

const PAGES = process.argv.slice(2).length
  ? process.argv.slice(2)
  : [
    '/src/scenes/dust2/?stats&spawn=a',
    '/src/scenes/dust2/?stats&spawn=t',
    '/src/scenes/nuke/?stats',
    '/src/scenes/bazaar/?stats&mode=free',
    '/src/scenes/defuse-lab/?stats',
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

async function samplePage(page, path) {
  await page.setViewport(VIEW);
  page.setDefaultTimeout(120000);
  const url = `${BASE}${path}`;
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error' && /WebGL|THREE|Shader Error/i.test(msg.text())) errors.push(msg.text());
  });
  await page.goto(url, { waitUntil: 'networkidle0' });
  await page.waitForFunction(
    () => window.__perf?.renderFrame && window.__perfScene && window.__perfCamera && window.__perf.snapshot().frames > 0,
    { timeout: 60000 },
  );

  const result = await page.evaluate(async ({ frames, warmup, inner, renderSamples, renderWarmup }) => {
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
    const renderFrame = window.__perf.renderFrame;
    const gl = renderer.getContext();
    const fence = new Uint8Array(4);

    const uncapped = [];
    for (let s = 0; s < renderWarmup + renderSamples; s += 1) {
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const t0 = performance.now();
      for (let i = 0; i < inner; i += 1) renderFrame();
      // Force GPU completion. Chromium ANGLE often returns from gl.finish()
      // before the draws land; a 1×1 readPixels is a real client-side fence.
      gl.flush();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, fence);
      const dt = (performance.now() - t0) / inner;
      if (s >= renderWarmup) uncapped.push(dt);
    }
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
      uncapped,
    };
  }, {
    frames: STATIC_FRAMES,
    warmup: WARMUP,
    inner: RENDER_INNER,
    renderSamples: RENDER_SAMPLES,
    renderWarmup: RENDER_WARMUP,
  });

  const gap = summarize(result.gaps);
  const render = summarize(result.uncapped);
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
    render,
  };
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: [
    '--disable-dev-shm-usage',
    `--window-size=${VIEW.width},${VIEW.height}`,
  ],
});

const rows = [];
for (const path of PAGES) {
  const page = await browser.newPage();
  try {
    const row = await samplePage(page, path);
    if (row.errors.length) process.exitCode = 1;
    rows.push(row);
    console.log(JSON.stringify(row, null, 2));
  } catch (err) {
    process.exitCode = 1;
    console.error(`FAIL ${path}:`, err);
    rows.push({ path, error: String(err) });
  } finally {
    await page.close();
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
  renderAvg: r.render?.avg,
  renderP95: r.render?.p95,
  error: r.error || r.errors?.join('\n') || undefined,
})), null, 2));
