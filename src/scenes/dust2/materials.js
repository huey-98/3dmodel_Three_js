// 炙热沙城的运行时材质：墙面与地面使用低对比度细节。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';

function noise(ctx, w, h, count, alpha, size = 2) {
  // 固定颜色配合 globalAlpha，避免每个颗粒都构造并解析 CSS 字符串。
  const previousAlpha = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = '#000';
    ctx.globalAlpha = Math.random() * alpha;
    ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
    ctx.fillStyle = '#fff0c8';
    ctx.globalAlpha = Math.random() * alpha * 0.8;
    ctx.fillRect(Math.random() * w, Math.random() * h, size, size);
  }
  ctx.globalAlpha = previousAlpha;
}

// 稀疏的灰泥磨痕，不画砖缝；各墙面共用纹理并通过材质色区分。
function wallDetailTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(72,58,42,0.09)';
    ctx.lineWidth = 2;
    for (const [x, y, length] of [[70, 110, 24], [308, 185, 18], [160, 360, 30], [410, 420, 20]]) {
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y + 3);
      ctx.stroke();
    }
    noise(ctx, w, h, 110, 0.025, 2);
  });
}

// 用底色覆盖大部分原图案，让地面近似纯色，仍保留少量铺装和颗粒。
function subtleGround(tex, color) {
  const source = tex.image;
  const result = canvasTex(source.width, source.height, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.18;
    ctx.drawImage(source, 0, 0);
    ctx.globalAlpha = 1;
  });
  tex.dispose();
  return result;
}

// 地面沙土：大块色斑 + 碎石
function dirtTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#bd9a5f';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = `rgba(${150 + Math.random() * 60 | 0},${118 + Math.random() * 50 | 0},${70 + Math.random() * 40 | 0},0.35)`;
      ctx.beginPath();
      ctx.ellipse(Math.random() * w, Math.random() * h, 12 + Math.random() * 60, 8 + Math.random() * 40, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    noise(ctx, w, h, 1600, 0.12, 3);
    ctx.strokeStyle = 'rgba(88,62,30,0.25)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * w, Math.random() * h);
      ctx.lineTo(Math.random() * w, Math.random() * h);
      ctx.stroke();
    }
  });
}

// 深色洞内石墙
function caveTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#937347';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = `rgba(${90 + Math.random() * 40 | 0},${66 + Math.random() * 30 | 0},${36 + Math.random() * 24 | 0},0.5)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 30 + Math.random() * 90, 14 + Math.random() * 40);
    }
    noise(ctx, w, h, 1300, 0.16, 3);
  });
}

// 木箱：竖板 + 边框
function crateTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c7440';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = x % 64 ? 'rgba(70,46,20,0.28)' : 'rgba(255,225,170,0.12)';
      ctx.fillRect(x, 0, 30, h);
    }
    ctx.strokeStyle = 'rgba(58,36,14,0.8)';
    ctx.lineWidth = 10;
    ctx.strokeRect(0, 0, w, h);
    ctx.lineWidth = 7;
    ctx.strokeRect(20, 20, w - 40, h - 40);
    noise(ctx, w, h, 500, 0.08);
  });
}

// 蓝色垃圾斗（A 大蓝箱）
function blueMetalTex() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a6f9e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(18,42,64,0.7)';
    ctx.lineWidth = 4;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    ctx.strokeRect(2, 2, w - 4, h - 4);
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = `rgba(90,64,40,${0.1 + Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 6 + Math.random() * 40, 4 + Math.random() * 26);
    }
    noise(ctx, w, h, 700, 0.07);
  });
}

// 木板门：粗竖板 + 铁件
function doorTex() {
  return canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#7c5a30';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 42) {
      ctx.fillStyle = 'rgba(30,16,4,0.5)';
      ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = `rgba(${140 + Math.random() * 30 | 0},${100 + Math.random() * 20 | 0},${55 + Math.random() * 18 | 0},0.5)`;
      ctx.fillRect(x + 5, 0, 36, h);
    }
    ctx.fillStyle = 'rgba(48,32,14,0.85)';
    ctx.fillRect(0, 26, w, 26);
    ctx.fillRect(0, h - 60, w, 26);
    ctx.fillStyle = '#38352f';
    for (let y = 40; y < h; y += 84) ctx.fillRect(10, y, 20, 20);
    noise(ctx, w, h, 400, 0.1);
  });
}

function metalDoorTex() {
  return canvasTex(256, 512, (ctx, w, h) => {
    ctx.fillStyle = '#6a7580';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#4e5964';
    ctx.fillRect(10, 10, w - 20, h - 20);
    ctx.strokeStyle = 'rgba(30,36,42,0.7)';
    ctx.lineWidth = 6;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.strokeRect(18, h / 2 - 8, w - 36, 16);
    ctx.fillStyle = '#8a96a2';
    for (const [x, y] of [[28, 32], [w - 36, 32], [28, h - 44], [w - 36, h - 44], [28, h / 2 - 6], [w - 36, h / 2 - 6]]) {
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#2c333a';
    ctx.fillRect(w - 48, h * 0.46, 18, 36);
    noise(ctx, w, h, 280, 0.08);
  });
}

// 屋顶檐口/木梁
function beamTex() {
  return canvasTex(256, 128, (ctx, w, h) => {
    ctx.fillStyle = '#6d5433';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10; i++) {
      ctx.strokeStyle = `rgba(40,26,10,${0.3 + Math.random() * 0.3})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, Math.random() * h);
      ctx.bezierCurveTo(w * 0.3, Math.random() * h, w * 0.7, Math.random() * h, w, Math.random() * h);
      ctx.stroke();
    }
  });
}

// 包点字母贴图（红圈 + 字母）
function siteLetterTex(letter) {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(178,38,32,0.9)';
    ctx.lineWidth = 14;
    ctx.strokeRect(18, 18, w - 36, h - 36);
    ctx.fillStyle = 'rgba(178,38,32,0.85)';
    ctx.font = 'bold 150px "Arial Black", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, w / 2, h / 2 + 8);
  });
}

// 石板路（包点/大院地面）
function cobbleTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b39a72';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 42) {
      const inset = (y / 42) % 2 ? 21 : 0;
      for (let x = -21; x < w + 21; x += 42) {
        ctx.fillStyle = `rgba(${150 + Math.random() * 55 | 0},${128 + Math.random() * 45 | 0},${92 + Math.random() * 35 | 0},0.75)`;
        ctx.beginPath();
        ctx.roundRect(x + inset + 2, y + 2, 38, 38, 6);
        ctx.fill();
      }
    }
    noise(ctx, w, h, 1200, 0.1, 2);
  });
}

// 柏油/砂石街道（散砖）
function roadTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#a89066';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) {
      ctx.fillStyle = `rgba(${130 + Math.random() * 60 | 0},${108 + Math.random() * 50 | 0},${70 + Math.random() * 40 | 0},0.4)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 90, 10 + Math.random() * 40);
    }
    noise(ctx, w, h, 900, 0.08, 2);
  });
}

// 木板（猫道栈道）
function woodFloorTex() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a6234';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) {
      ctx.fillStyle = `rgba(${120 + Math.random() * 40 | 0},${88 + Math.random() * 30 | 0},${48 + Math.random() * 20 | 0},0.7)`;
      ctx.fillRect(0, y + 2, w, 28);
      ctx.strokeStyle = 'rgba(50,30,10,0.5)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    noise(ctx, w, h, 500, 0.08);
  });
}

// 公寓地砖
function aptFloorTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c9b492';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(90,68,40,0.35)';
    ctx.lineWidth = 3;
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    noise(ctx, w, h, 400, 0.07, 2);
  });
}
// 蓝布（默认箱顶盖）
function tarpTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#2f6fb0';
    ctx.fillRect(0, 0, w, h);
    for (let i = -h; i < w; i += 26) {
      ctx.strokeStyle = 'rgba(150,195,235,0.35)';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.strokeStyle = 'rgba(16,44,80,0.4)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(i + 12, 0); ctx.lineTo(i + 12 + h, h); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(12,34,64,0.7)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    noise(ctx, w, h, 400, 0.08);
  });
}

// 沙袋堆叠
function sandbagTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b8a06a';
    ctx.fillRect(0, 0, w, h);
    const rows = 4, cols = 3;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (w / cols / 2);
      for (let c = -1; c < cols; c++) {
        const x = c * (w / cols) + off, y = r * (h / rows);
        ctx.fillStyle = `rgba(${150 + Math.random() * 40 | 0},${126 + Math.random() * 34 | 0},${80 + Math.random() * 28 | 0},0.9)`;
        ctx.beginPath();
        ctx.ellipse(x + w / cols / 2, y + h / rows / 2, w / cols / 2 - 3, h / rows / 2 - 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(80,60,32,0.5)';
        ctx.lineWidth = 2; ctx.stroke();
      }
    }
    noise(ctx, w, h, 500, 0.1);
  });
}

// FRAGILE 白木箱（警家拱廊下）
function fragileTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d8d2c0';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 42) {
      ctx.fillStyle = 'rgba(120,104,76,0.25)';
      ctx.fillRect(x, 0, 3, h);
    }
    ctx.strokeStyle = 'rgba(90,74,50,0.7)';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, w - 12, h - 12);
    ctx.fillStyle = 'rgba(40,32,20,0.8)';
    ctx.font = 'bold 28px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FRAGILE', w / 2, h / 2 - 8);
    ctx.font = 'bold 48px Arial, sans-serif';
    ctx.fillText('14', w / 2, h / 2 + 48);
    // 向上箭头
    for (const ax of [w * 0.25, w * 0.75]) {
      ctx.beginPath();
      ctx.moveTo(ax, h * 0.78); ctx.lineTo(ax - 10, h * 0.88); ctx.lineTo(ax + 10, h * 0.88);
      ctx.closePath(); ctx.fill();
      ctx.fillRect(ax - 3, h * 0.88, 6, 14);
    }
    noise(ctx, w, h, 400, 0.07);
  });
}

// 沥青街道（A 大）：深灰砂石
// 错缝铺石，边缘留一条受光面。
function coursesTex(base, rows, cols) {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#736e65';
    ctx.fillRect(0, 0, w, h);
    const dx = w / cols, dy = h / rows;
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i <= cols; i++) {
        const x = (i - (j % 2) / 2) * dx, y = j * dy;
        const delta = Math.round(Math.random() * 20 - 10);
        ctx.fillStyle = 'rgb(' + base.map(c => c + delta).join(',') + ')';
        ctx.fillRect(x, y, dx - 2, dy - 2);
        ctx.fillStyle = 'rgba(255,255,255,.25)';
        ctx.fillRect(x, y, dx - 2, 2);
      }
    }
    noise(ctx, w, h, 16000, 0.1);
  });
}

function asphaltTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8a8680';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 80; i++) {
      ctx.fillStyle = `rgba(${90 + Math.random() * 50 | 0},${88 + Math.random() * 46 | 0},${80 + Math.random() * 40 | 0},0.45)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 12 + Math.random() * 70, 8 + Math.random() * 36);
    }
    noise(ctx, w, h, 1100, 0.08, 2);
  });
}

// 风化灰木（警家木拱廊立柱与拱梁）
function timberTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#9c9486';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = `rgba(${150 + Math.random() * 36 | 0},${140 + Math.random() * 28 | 0},${118 + Math.random() * 22 | 0},0.55)`;
      ctx.fillRect(x + 1, 0, 28, h);
      ctx.fillStyle = 'rgba(62,54,42,0.45)';
      ctx.fillRect(x, 0, 2, h);
    }
    for (let i = 0; i < 16; i++) {
      ctx.strokeStyle = `rgba(48,40,30,${0.18 + Math.random() * 0.22})`;
      ctx.lineWidth = 1.5;
      const x = Math.random() * w;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 4, h * 0.3, x - 3, h * 0.7, x + 2, h);
      ctx.stroke();
    }
    noise(ctx, w, h, 240, 0.07);
  });
}

// 棚内望板（浅色木条）
function plankTex() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#c4ae86';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 22) {
      ctx.fillStyle = `rgba(${180 + Math.random() * 40 | 0},${150 + Math.random() * 30 | 0},${100 + Math.random() * 24 | 0},0.7)`;
      ctx.fillRect(0, y + 1, w, 19);
      ctx.strokeStyle = 'rgba(90,70,42,0.45)';
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    noise(ctx, w, h, 360, 0.07);
  });
}

// 竹席顶（警家拱廊）
function bambooTex() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#8a6a3c';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 10) {
      ctx.fillStyle = `rgba(${140 + Math.random() * 40 | 0},${100 + Math.random() * 30 | 0},${50 + Math.random() * 20 | 0},0.85)`;
      ctx.fillRect(0, y + 1, w, 8);
      ctx.strokeStyle = 'rgba(50,32,12,0.45)';
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x < w; x += 48) {
      ctx.fillStyle = 'rgba(40,24,8,0.25)';
      ctx.fillRect(x, 0, 3, h);
    }
    noise(ctx, w, h, 400, 0.08);
  });
}

// A 包点淡绿铁箱
function aCrateTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b8c4b0';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9aada0';
    ctx.fillRect(12, 12, w - 24, h - 24);
    ctx.strokeStyle = 'rgba(50,64,56,0.7)';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(w / 2, 12); ctx.lineTo(w / 2, h - 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(12, h / 2); ctx.lineTo(w - 12, h / 2); ctx.stroke();
    ctx.fillStyle = 'rgba(40,56,48,0.7)';
    ctx.font = 'bold 36px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('A', w / 2, h / 2 + 12);
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(90,70,40,${0.08 + Math.random() * 0.18})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 8 + Math.random() * 30, 4 + Math.random() * 16);
    }
    noise(ctx, w, h, 350, 0.07);
  });
}

// Short Stairs 灰石踏步
function stoneTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#8a8680';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 48) {
      const inset = (y / 48) % 2 ? 36 : 0;
      for (let x = -36; x < w + 36; x += 72) {
        ctx.fillStyle = `rgba(${120 + Math.random() * 40 | 0},${118 + Math.random() * 36 | 0},${110 + Math.random() * 30 | 0},0.7)`;
        ctx.fillRect(x + inset + 2, y + 2, 68, 44);
        ctx.strokeStyle = 'rgba(50,48,44,0.45)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + inset + 2, y + 2, 68, 44);
      }
    }
    noise(ctx, w, h, 700, 0.08, 2);
  });
}

// 石板排水篦子
function grateTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#3a3834';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#6a6660';
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.strokeStyle = '#2a2824';
    ctx.lineWidth = 5;
    for (let x = 28; x < w - 20; x += 22) {
      ctx.beginPath();
      ctx.moveTo(x, 18);
      ctx.lineTo(x, h - 18);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(20,18,14,0.45)';
    ctx.fillRect(16, 16, w - 32, h - 32);
  });
}

// A 门券心：米白几何星纹，贴在拱肩 alfiz 上
function archLatticeTex() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#b89668';
    ctx.fillRect(0, 0, w, h);
    const step = 48;
    function star(x, y, r) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 8;
        const px = x + Math.cos(a) * r;
        const py = y + Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        const b = a + Math.PI / 8;
        ctx.lineTo(x + Math.cos(b) * r * 0.42, y + Math.sin(b) * r * 0.42);
      }
      ctx.closePath();
    }
    ctx.fillStyle = '#f3ece0';
    ctx.strokeStyle = '#e8dcc8';
    ctx.lineWidth = 1.4;
    for (let y = 0; y <= h + step; y += step) {
      for (let x = 0; x <= w + step; x += step) {
        star(x, y, 21);
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#efe6d4';
    for (let y = step / 2; y <= h + step; y += step) {
      for (let x = step / 2; x <= w + step; x += step) {
        star(x, y, 13);
        ctx.fill();
      }
    }
    ctx.strokeStyle = 'rgba(90,70,40,0.18)';
    ctx.lineWidth = 2;
    for (let y = 0; y <= h; y += step) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    for (let x = 0; x <= w; x += step) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    noise(ctx, w, h, 280, 0.05);
  });
}

function pharmacyCrossTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#2f7a48';
    const arm = 52;
    ctx.fillRect(w / 2 - arm / 2, 18, arm, h - 36);
    ctx.fillRect(18, h / 2 - arm / 2, w - 36, arm);
    ctx.fillStyle = 'rgba(20,40,24,0.25)';
    ctx.fillRect(w / 2 - arm / 2 + 6, 24, arm - 12, h - 48);
  });
}

function pharmacySignTex() {
  return canvasTex(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#eee6cd';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ctx.fillStyle = '#185849';
    ctx.lineWidth = 4;
    ctx.strokeRect(7, 7, w - 14, h - 14);
    ctx.textAlign = 'center';
    ctx.font = 'bold 54px Arial, sans-serif';
    ctx.fillText('صيدلية الزيتون', w / 2, 64, 460);
    ctx.font = 'bold 29px Arial, sans-serif';
    ctx.fillText('PHARMACIE  LES OLIVES', w / 2, 105);
    noise(ctx, w, h, 550, 0.08);
  });
}

function pharmacyBannerTex() {
  return canvasTex(128, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1f5c48';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#2a6e56';
    ctx.fillRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#e8e4d4';
    ctx.beginPath();
    ctx.arc(w / 2, 70, 28, Math.PI * 0.15, Math.PI * 1.85, false);
    ctx.arc(w / 2 + 10, 70, 22, Math.PI * 1.75, Math.PI * 0.25, true);
    ctx.fill();
    ctx.save();
    ctx.translate(w / 2, 280);
    ctx.rotate(-Math.PI / 2);
    ctx.fillStyle = '#f2eee0';
    ctx.font = 'bold 22px "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('PHARMACIE  LES OLIVES', 0, 6);
    ctx.restore();
    noise(ctx, w, h, 200, 0.06);
  });
}

export function createDust2Kit() {
  const mk = (tex, rough = 0.92) => new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0.02 });
  const wallDetail = wallDetailTex();
  const wall = (color) => new THREE.MeshStandardMaterial({ color, map: wallDetail, roughness: 0.92, metalness: 0.02 });
  const sand = wall(0xc8ab77);
  const cave = mk(subtleGround(caveTex(), '#937347'));
  const caveWall = wall(0x937347);
  const dirt = mk(subtleGround(dirtTex(), '#bd9a5f'));
  const crate = mk(crateTex());
  const blue = mk(blueMetalTex(), 0.7);
  const door = mk(doorTex());
  const metalDoor = new THREE.MeshStandardMaterial({ map: metalDoorTex(), roughness: 0.45, metalness: 0.55 });
  const beam = mk(beamTex());
  const mass = wall(0xc8ab77);
  const cobble = mk(subtleGround(cobbleTex(), '#b39a72'));
  const road = mk(subtleGround(roadTex(), '#a89066'));
  const wood = mk(subtleGround(woodFloorTex(), '#8a6234'));
  const apt = mk(subtleGround(aptFloorTex(), '#c9b492'));
  const plaster = wall(0xe9e1cf);
  const tarp = mk(tarpTex(), 0.8);
  const facade = wall(0xece4d3);
  const sandbag = mk(sandbagTex());
  const fragile = mk(fragileTex());
  const asphalt = mk(subtleGround(asphaltTex(), '#706d6b'), 0.88);
  const weathered = wall(0xe4dccb);
  const bamboo = mk(bambooTex(), 0.9);
  const timber = mk(timberTex(), 0.88);
  const plank = mk(plankTex(), 0.9);
  const aCrate = mk(aCrateTex(), 0.75);
  const banner = mk(pharmacyBannerTex(), 0.85);
  const ochre = wall(0xd2a05a);
  const stone = mk(subtleGround(stoneTex(), '#8a8680'), 0.9);
  const stoneWall = wall(0x8a8680);
  const archLattice = mk(archLatticeTex(), 0.82);
  const grate = new THREE.MeshStandardMaterial({ map: grateTex(), roughness: 0.55, metalness: 0.45 });
  const cross = new THREE.MeshStandardMaterial({
    map: pharmacyCrossTex(), transparent: true, roughness: 0.7, metalness: 0.05,
  });
  const kit = {
    pharmacySign: mk(pharmacySignTex(), 0.85),
    sand,
    cobble,
    road,
    wood,
    apt,
    cave,
    caveWall,
    dirt,
    crate,
    blue,
    door,
    metalDoor,
    beam,
    mass,
    plaster,
    tarp,
    facade,
    sandbag,
    fragile,
    asphalt,
    court: mk(coursesTex([202,183,157], 8, 5)),
    paving: mk(coursesTex([131,133,135], 8, 5)),
    limestone: mk(coursesTex([177,158,132], 4, 2)),
    pitSign: mk(canvasTex(256, 96, (ctx, w, h) => {
      ctx.fillStyle = '#315667';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#f4eee2';
      ctx.font = 'bold 64px Arial';
      ctx.fillText('←  A', 32, 70);
    })),
    jade: wall(0x659b99),
    weathered,
    bamboo,
    timber,
    plank,
    aCrate,
    banner,
    ochre,
    stone,
    stoneWall,
    archLattice,
    grate,
    shutter: new THREE.MeshStandardMaterial({ color: 0x8a3a32, roughness: 0.75, metalness: 0.05 }),
    cross,
    teal: new THREE.MeshStandardMaterial({ color: 0x2e8b8b, roughness: 0.5, metalness: 0.1 }),
    tealRail: new THREE.MeshStandardMaterial({ color: 0x3aa0a0, roughness: 0.4, metalness: 0.25 }),
    curbRed: new THREE.MeshStandardMaterial({ color: 0xa33a3a, roughness: 0.7, metalness: 0.05 }),
    curbWhite: new THREE.MeshStandardMaterial({ color: 0xe8e2d4, roughness: 0.7, metalness: 0.05 }),
    greenPaint: new THREE.MeshStandardMaterial({ color: 0x2f7a48, roughness: 0.65, metalness: 0.08 }),
    iron: new THREE.MeshStandardMaterial({ color: 0x3a3a38, roughness: 0.55, metalness: 0.4 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x241a0e, roughness: 1 }),
    recess: new THREE.MeshStandardMaterial({ color: 0x1c130a, roughness: 1 }),
    letter: new THREE.MeshStandardMaterial({ map: siteLetterTex('A'), transparent: true, roughness: 1 }),
    letterB: new THREE.MeshStandardMaterial({ map: siteLetterTex('B'), transparent: true, roughness: 1 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x5d7a35, roughness: 0.95, side: THREE.DoubleSide }),
    trunk: new THREE.MeshStandardMaterial({ color: 0x6b502c, roughness: 0.95 }),
    lampGlow: new THREE.MeshStandardMaterial({ color: 0x120c06, emissive: 0xffb45c, emissiveIntensity: 1.6 }),
    shade: new THREE.MeshBasicMaterial({ color: 0x241606, transparent: true, opacity: 0.34 }),
    wire: new THREE.MeshStandardMaterial({ color: 0x2a2824, roughness: 0.8 }),
    carBody: new THREE.MeshStandardMaterial({ color: 0xd8d3c4, roughness: 0.6, metalness: 0.25 }),
    carWheel: new THREE.MeshStandardMaterial({ color: 0x241f1a, roughness: 1 }),
  };
  // 楼板/坡面的 UV 按米放大，默认 ClampToEdge 会把贴图拉成边缘色和条纹。
  for (const mat of Object.values(kit)) {
    if (mat && mat.map) {
      mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
      mat.map.needsUpdate = true;
    }
  }
  return kit;
}
