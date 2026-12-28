// 临时工具：把武器近景的指定状态截成图。node scripts/shot-weapons.mjs <输出目录> [只截哪些]
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.argv[2] || 'shots');
const only = process.argv[3] ? process.argv[3].split(',') : null;
mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: 'new',
  args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto('http://127.0.0.1:4173/preview-weapons.html', { waitUntil: 'networkidle0' });
await page.waitForFunction('window.__preview && window.__preview.ready', { timeout: 20000 });

const shot = async (name, label, fn, ...args) => {
  if (only && !only.some((prefix) => name.startsWith(prefix))) return;
  await page.evaluate((labelText, body, a) => {
    window.__preview.setLabel(labelText);
    window.__preview[body](...a);
  }, label, fn, args);
  await page.screenshot({ path: path.join(outDir, `${name}.png`) });
  console.log('saved', name);
};

await shot('rifle-idle', 'rifle · 静止', 'idle', 'rifle');
await shot('pistol-idle', 'pistol · 静止', 'idle', 'pistol');
await shot('knife-idle', 'knife · 静止', 'idle', 'knife');
for (const t of [0.1, 0.2, 0.3, 0.42]) {
  await shot(`knife-slash-${t.toFixed(2)}`, `knife · 第 ${t.toFixed(2)} 秒（左键）`, 'swing', t, 0);
}
for (const t of [0.1, 0.2, 0.32, 0.5]) {
  await shot(`knife-stab-${t.toFixed(2)}`, `knife · 第 ${t.toFixed(2)} 秒（右键）`, 'swing', t, 2);
}

if (errors.length) console.log('页面报错：\n' + errors.join('\n'));
await browser.close();
