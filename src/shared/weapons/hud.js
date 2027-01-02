// 弹药与血量 HUD 的 DOM 工厂，以及武器简图绘制。节点挂到调用方传入的根节点。
export function createHudDom(root = document.body) {
  const font = '"Microsoft YaHei", sans-serif';
  const hud = document.createElement('div');
  hud.id = 'ammo';
  hud.style.cssText = [
    'position:fixed',
    'right:28px',
    'bottom:28px',
    'display:none',
    'flex-direction:column',
    'align-items:flex-end',
    'gap:6px',
    'pointer-events:none',
    'user-select:none',
    'z-index:5',
    `font:18px ${font}`,
    'color:#fff',
    'text-shadow:0 1px 2px rgba(0,0,0,.85)',
  ].join(';');
  const icon = document.createElement('canvas');
  icon.width = 112;
  icon.height = 48;
  icon.style.cssText = 'display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.85))';
  const bar = document.createElement('div');
  bar.style.cssText = [
    'width:112px',
    'height:6px',
    'border-radius:3px',
    'background:rgba(255,255,255,.28)',
    'overflow:hidden',
    'display:none',
  ].join(';');
  const fill = document.createElement('div');
  fill.style.cssText = 'height:100%;width:0;background:#fff';
  bar.appendChild(fill);
  const readout = document.createElement('div');
  readout.style.cssText = 'display:flex;align-items:baseline;gap:6px';
  const magEl = document.createElement('div');
  magEl.style.cssText = 'font-size:28px;font-weight:700;line-height:1';
  const sepEl = document.createElement('div');
  sepEl.textContent = '/';
  sepEl.style.cssText = 'font-size:16px;opacity:.8';
  const reserveEl = document.createElement('div');
  reserveEl.style.cssText = 'font-size:16px;line-height:1';
  readout.append(magEl, sepEl, reserveEl);
  const killLine = document.createElement('div');
  killLine.style.cssText = 'font-size:13px;opacity:.9;letter-spacing:.5px;min-height:18px';
  const labelEl = document.createElement('div');
  labelEl.style.cssText = 'font-size:13px;font-weight:700;letter-spacing:1px;color:#e4c88d';
  const hint = document.createElement('div');
  hint.textContent = 'B  选择武器';
  hint.style.cssText = 'font-size:11px;opacity:.7;letter-spacing:.5px';
  hud.append(killLine, labelEl, icon, bar, readout, hint);
  root.appendChild(hud);

  const vitalsEl = document.createElement('div');
  vitalsEl.id = 'vitals';
  vitalsEl.style.cssText = [
    'position:fixed',
    'left:28px',
    'bottom:28px',
    'display:none',
    'flex-direction:column',
    'gap:8px',
    'pointer-events:none',
    'user-select:none',
    'z-index:5',
    `font:13px ${font}`,
    'color:#fff',
    'text-shadow:0 1px 2px rgba(0,0,0,.85)',
  ].join(';');
  const hpRow = vitalRow('血量', '#7CFF6B');
  const armorRow = vitalRow('护甲', '#8EB6FF');
  vitalsEl.append(hpRow.row, armorRow.row);
  root.appendChild(vitalsEl);

  function vitalRow(name, color) {
    const row = document.createElement('div');
    row.style.cssText = 'display:flex;align-items:center;gap:8px';
    const label = document.createElement('div');
    label.textContent = name;
    label.style.cssText = 'width:36px';
    const track = document.createElement('div');
    track.style.cssText = 'width:120px;height:8px;border-radius:2px;background:rgba(255,255,255,.22);overflow:hidden';
    const meter = document.createElement('div');
    meter.style.cssText = `width:100%;height:100%;background:${color};transition:width .12s linear`;
    track.appendChild(meter);
    const num = document.createElement('div');
    num.textContent = '100';
    num.style.cssText = 'font-size:18px;font-weight:700;min-width:32px';
    row.append(label, track, num);
    return { row, meter, num };
  }

  return { hud, icon, bar, fill, readout, magEl, sepEl, reserveEl, killLine, labelEl, vitalsEl, hpRow, armorRow };
}

// 武器图标实现见 weaponIcons.js，此处继续导出供 HUD 与武器选择面板共用。
export { drawWeaponIcon } from './weaponIcons.js';
