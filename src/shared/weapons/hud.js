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

// 所有图形以 112×48 的逻辑坐标绘制，画布分辨率可由调用方提高。
export function drawWeaponIcon(icon, kind) {
  const ctx = icon.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, icon.width, icon.height);
  ctx.save();
  ctx.scale(icon.width / 112, icon.height / 48);
  ctx.lineJoin = 'round';
  const shape = (points, color) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
  };
  const rect = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
  const light = '#e2e8e4';
  const steel = '#a9b8b7';
  const dark = '#263232';
  const wood = '#b88a55';
  if (kind === 'rifle') {
    // 连续的枪托、机匣和护木，加长枪管与瞄具。
    shape([[3,19],[17,19],[21,16],[57,16],[61,18],[88,18],[88,21],[107,21],[107,24],[62,24],[57,27],[41,27],[37,40],[29,39],[32,27],[21,26],[17,31],[5,31],[7,27],[16,26],[16,23],[3,23]], light);
    shape([[43,26],[55,26],[59,40],[48,41],[44,34]], steel);
    rect(21,14,31,2,steel); rect(26,11,15,3,light); rect(27,12,11,1,dark);
    rect(60,19,25,2,steel); rect(62,22,22,2,dark); rect(89,19,2,3,steel);
    shape([[22,24],[30,24],[28,27],[22,27]],dark);
  } else if (kind === 'ak47') {
    shape([[3,23],[16,20],[25,17],[59,17],[63,19],[87,19],[89,17],[105,17],[105,20],[88,21],[62,23],[57,26],[42,26],[37,38],[30,37],[33,26],[25,25],[18,28],[5,30]],light);
    shape([[43,25],[54,25],[57,30],[61,35],[65,37],[60,41],[53,38],[48,34]],steel);
    shape([[4,23],[17,21],[24,19],[24,25],[18,28],[5,30]],wood);
    shape([[63,19],[83,19],[86,22],[62,23]],wood);
    rect(29,14,22,3,steel); rect(34,12,11,2,light); rect(86,15,2,4,light);
    shape([[26,22],[31,22],[30,24],[26,24]],dark);
  } else if (kind === 'pistol') {
    // USP 的细长消音器和方形套筒。
    shape([[15,14],[61,14],[65,17],[65,25],[55,26],[51,30],[46,30],[40,42],[27,40],[31,26],[17,26],[15,23]],light);
    shape([[28,28],[42,28],[38,39],[29,38]],steel);
    rect(65,18,38,6,steel); rect(70,19,31,2,light); rect(19,18,41,2,steel);
    rect(21,12,5,2,light); rect(55,12,4,2,light);
    shape([[43,26],[52,26],[49,29],[44,29]],dark);
  } else if (kind === 'glock') {
    // 短套筒、倾斜握把与底部弹匣区别于 USP。
    shape([[21,14],[78,14],[83,17],[83,24],[68,25],[59,27],[55,31],[48,31],[42,42],[28,40],[32,26],[22,25]],light);
    shape([[31,29],[44,29],[40,39],[30,38]],steel);
    rect(25,18,52,2,steel); rect(25,12,5,2,light); rect(72,12,4,2,light);
    shape([[47,26],[58,26],[55,30],[49,30]],dark);
    rect(26,39,17,3,light);
  } else if (kind === 'deagle') {
    // 厚重斜面套筒、加长枪管和宽握柄。
    shape([[15,11],[79,11],[91,16],[91,24],[72,25],[64,28],[58,32],[51,32],[46,43],[29,41],[33,27],[18,26],[15,23]],light);
    shape([[20,13],[78,13],[86,16],[86,20],[20,20]],steel);
    shape([[33,29],[47,29],[43,40],[31,39]],dark);
    shape([[49,26],[61,26],[57,30],[51,30]],dark);
    rect(22,9,5,2,light); rect(73,9,5,2,light); rect(77,22,9,2,dark);
  } else if (kind === 'butterfly') {
    // 展开的双柄和镂空，刀刃指向左侧。
    shape([[4,24],[45,14],[62,18],[68,22],[62,27],[45,28]],light);
    shape([[7,24],[46,23],[61,25],[45,28]],steel);
    shape([[64,18],[97,10],[103,14],[101,20],[68,25]],light);
    shape([[65,25],[99,29],[102,35],[98,39],[62,30]],steel);
    rect(76,17,4,2,dark); rect(84,15,4,2,dark); rect(92,13,4,2,dark);
    rect(75,28,4,2,dark); rect(83,30,4,2,dark); rect(91,32,4,2,dark);
    rect(64,22,3,3,dark);
  } else {
    // 爪子刀的弧形刀刃、握柄和指环。
    ctx.fillStyle = light;
    ctx.beginPath(); ctx.moveTo(61,15); ctx.quadraticCurveTo(27,8,7,38);
    ctx.quadraticCurveTo(33,24,61,27); ctx.closePath(); ctx.fill();
    shape([[56,15],[86,13],[91,17],[88,25],[57,28]],steel);
    shape([[60,18],[84,16],[85,23],[61,25]],dark);
    rect(65,19,3,4,steel); rect(73,18,3,5,steel); rect(81,17,3,5,steel);
    ctx.strokeStyle = light; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(96,19,7,0,Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}
