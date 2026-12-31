// 雪松溪核电站的运行时材质。晴天清水混凝土、白墙板、安全色，不是沙漠也不是锈蚀废土。
import * as THREE from 'three';
import { canvasTex } from '@shared/canvasTex.js';

function speckle(ctx, w, h, count, alpha) {
  // 固定颜色配合 globalAlpha，避免每个颗粒都构造并解析 CSS 字符串。
  const previousAlpha = ctx.globalAlpha;
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = '#141c24';
    ctx.globalAlpha = Math.random() * alpha;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    ctx.fillStyle = '#ecf2f6';
    ctx.globalAlpha = Math.random() * alpha;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
  ctx.globalAlpha = previousAlpha;
}

function concreteTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d5dae0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(92,102,112,0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, w - 2, h - 2);
    ctx.beginPath();
    ctx.moveTo(0, h / 2);
    ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.fillStyle = 'rgba(70,78,88,0.28)';
    ctx.beginPath();
    ctx.arc(28, 36, 2.2, 0, Math.PI * 2);
    ctx.arc(96, 88, 2.2, 0, Math.PI * 2);
    ctx.fill();
    speckle(ctx, w, h, 80, 0.16);
  });
}

function panelTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f3f5f7';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(168,176,184,0.95)';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h / 2 - 8);
    ctx.strokeRect(4, h / 2 + 4, w - 8, h / 2 - 8);
    speckle(ctx, w, h, 30, 0.08);
  });
}

// 两米一格的蓝灰色观察格栅，暗底与交错金属条区分开口和压边。
function reactorFloorTex() {
  return canvasTex(256, 256, (c) => {
    c.fillStyle = '#263b49';
    c.fillRect(0, 0, 256, 256);
    for (const x of [0, 128]) for (const y of [0, 128]) {
      c.fillStyle = '#182d3b';
      c.fillRect(x + 6, y + 6, 116, 116);
      c.fillStyle = '#27495c';
      for (let v = 12; v < 118; v += 16) c.fillRect(x + 9, y + v, 110, 3);
      for (let u = 10; u < 120; u += 9) {
        c.fillStyle = '#344e60';
        c.fillRect(x + u, y + 8, 5, 112);
        c.fillStyle = '#567387';
        c.fillRect(x + u, y + 8, 2, 112);
      }
      c.strokeStyle = '#506879';
      c.lineWidth = 5;
      c.strokeRect(x + 4, y + 4, 120, 120);
      c.strokeStyle = '#718797';
      c.lineWidth = 1;
      c.strokeRect(x + 2, y + 2, 124, 124);
      c.fillStyle = '#23323c';
      for (const dx of [5, 120]) for (const dy of [5, 120]) c.fillRect(x + dx, y + dy, 3, 3);
    }
  });
}

// 工区标牌共用底色和字号，文字在静态图集里烘焙。
function areaSign(text, color) {
  return std(canvasTex(384, 128, (c, w, h) => {
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#dce5df';
    c.lineWidth = 4;
    c.strokeRect(5, 5, w - 10, h - 10);
    c.fillStyle = '#f3f1e4';
    c.font = 'bold 60px "Microsoft YaHei", sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 2, w - 32);
  }), 0.8, 0.03);
}

function metalTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#8f989f';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x++) {
      const s = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 8);
      ctx.fillStyle = `rgba(255,255,255,${(0.22 * s).toFixed(3)})`;
      ctx.fillRect(x, 0, 1, h);
    }
  });
}

// 两米一块的压花钢板。由细密交错的短棱和四角铆钉区分坡面与导轨。
function plateTex() {
  return canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#74808c';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 1.5;
    for (let y = 4; y < h; y += 8) {
      for (let x = 4; x < w; x += 8) {
        const k = ((x + y) / 8) % 2 === 0 ? 2 : -2;
        for (const offset of [1, 0]) {
          ctx.strokeStyle = offset ? '#606b76' : '#88929b';
          ctx.beginPath();
          ctx.moveTo(x - 2, y - k + offset);
          ctx.lineTo(x + 2, y + k + offset);
          ctx.stroke();
        }
      }
    }
    ctx.strokeStyle = '#495461';
    ctx.strokeRect(0, 0, w, h);
    ctx.fillStyle = '#56606c';
    for (const x of [5, w - 5]) {
      for (const y of [5, h - 5]) ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    speckle(ctx, w, h, 1100, 0.09);
  });
}

function ductTex() {
  return canvasTex(256, 256, (c, w, h) => {
    // 压制风管板的四面折痕、咬边和铆钉。
    const corners = [[0, 0], [w, 0], [w, h], [0, h], [0, 0]];
    ['#656c6c', '#505759', '#777d7b', '#596162'].forEach((tone, i) => {
      c.fillStyle = tone;
      c.beginPath();
      c.moveTo(...corners[i]);
      c.lineTo(...corners[i + 1]);
      c.lineTo(w / 2, h / 2);
      c.fill();
    });
    speckle(c, w, h, 640, 0.08);
    c.strokeStyle = '#303637';
    c.lineWidth = 4;
    c.strokeRect(0, 0, w, h);
    c.strokeStyle = '#919896';
    c.lineWidth = 1;
    c.strokeRect(3, 3, w - 6, h - 6);
    c.fillStyle = '#282d2f';
    for (let x = 8; x < w; x += 40) {
      for (const y of [6, h - 8]) c.fillRect(x, y, 3, 3);
    }
  });
}

function hazardTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const yellow = Math.floor((x + y) / 8) % 2 === 0;
        const i = (y * w + x) * 4;
        img.data[i] = yellow ? 240 : 22;
        img.data[i + 1] = yellow ? 195 : 24;
        img.data[i + 2] = yellow ? 26 : 28;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  });
}

function yardTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#626971';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 2300, 0.16);
  });
}

function fenceTex() {
  const map = canvasTex(128, 128, (c, w, h) => {
    for (const [color, dy] of [['#354453', 2], ['#acbdc7', 0]]) {
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.beginPath();
      for (let x = -2 * w; x <= 3 * w; x += 32) {
        c.moveTo(x, dy - h);
        c.lineTo(x + 2 * w, dy + h);
        c.moveTo(x, dy - h);
        c.lineTo(x - 2 * w, dy + h);
      }
      c.stroke();
    }
  });
  map.repeat.set(18, 2);
  return map;
}

function voltageTex() {
  return canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#f9f9f6';
    c.fillRect(0, 0, w, h);
    c.fillStyle = '#ffda29';
    c.fillRect(6, 6, w - 12, h - 12);
    c.fillStyle = c.strokeStyle = '#1f262b';
    c.lineWidth = 5;
    c.lineJoin = 'round';
    c.beginPath();
    c.moveTo(58, 19);
    c.lineTo(13, 105);
    c.lineTo(103, 105);
    c.closePath();
    c.stroke();
    c.beginPath();
    c.moveTo(56, 41);
    for (const [x, y] of [[68, 41], [57, 64], [71, 60], [54, 94], [57, 71], [45, 74]]) c.lineTo(x, y);
    c.closePath();
    c.fill();
    c.textAlign = 'center';
    c.font = 'bold 38px "Microsoft YaHei", sans-serif';
    c.fillText('危险', 171, 54);
    c.font = 'bold 28px "Microsoft YaHei", sans-serif';
    c.fillText('高压设备', 171, 95);
  });
}

function roofTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#d7dde2';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(120,130,140,0.35)';
    for (let y = 0; y < h; y += 8) ctx.fillRect(0, y, w, 2);
  });
}

function crateTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#c6a36c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(92,64,32,0.28)';
    for (let y = 0; y < h; y += 16) ctx.fillRect(0, y, w, 2);
    speckle(ctx, w, h, 24, 0.12);
  });
}

function redBoxTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d1252b';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(86,12,16,0.4)';
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 3, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, Math.floor(h * 0.46), w, 5);
  });
}

function doorTex() {
  return canvasTex(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e36a1c';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(112,48,12,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 8, w - 12, h / 2 - 14);
    ctx.strokeRect(6, h / 2 + 6, w - 12, h / 2 - 14);
    ctx.fillStyle = 'rgba(255,214,170,0.2)';
    ctx.fillRect(8, 12, w - 16, 8);
  });
}

function blueDoorTex() {
  return canvasTex(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1f5f9e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(10,32,64,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 8, w - 12, h / 2 - 14);
    ctx.strokeRect(6, h / 2 + 6, w - 12, h / 2 - 14);
    ctx.fillStyle = 'rgba(190,220,245,0.22)';
    ctx.fillRect(8, 12, w - 16, 8);
  });
}

function tankWhiteTex() {
  return canvasTex(512, 256, (ctx, w, h) => {
    ctx.fillStyle = '#e1dcca';
    ctx.fillRect(0, 0, w, h);
    speckle(ctx, w, h, 1200, 0.065);
    ctx.fillStyle = '#aa1822';
    ctx.font = 'bold 33px Arial, sans-serif';
    ctx.textAlign = 'center';
    for (let x = 40; x < w; x += 128) {
      ctx.fillText('A1', x, 136);
      ctx.fillStyle = '#eec543';
      ctx.fillRect(x + 43, 114, 33, 19);
      ctx.fillStyle = '#332d26';
      for (const y of [116, 119, 124, 128]) ctx.fillRect(x + 45, y, 29, 2);
      ctx.fillStyle = '#aa1822';
    }
  });
}

function tankBandTex() {
  return canvasTex(64, 32, (ctx, w, h) => {
    ctx.fillStyle = '#e10600';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,186,176,0.55)';
    ctx.fillRect(0, 2, w, 5);
    ctx.fillStyle = 'rgba(90,0,0,0.45)';
    ctx.fillRect(0, h - 6, w, 6);
  });
}

function craneYellowTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#f2b21c';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,236,170,0.28)';
    ctx.fillRect(0, 0, w, 8);
    ctx.fillStyle = 'rgba(140,90,10,0.22)';
    ctx.fillRect(0, h - 10, w, 10);
  });
}

function safetyYellowTex() {
  return canvasTex(32, 32, (ctx, w, h) => {
    ctx.fillStyle = '#f6d125';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(0, 0, w, 4);
  });
}

function columnYellowTex() {
  return canvasTex(64, 128, (ctx, w, h) => {
    ctx.fillStyle = '#e8be12';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(255,244,180,0.45)';
    ctx.fillRect(0, 0, 10, h);
    ctx.fillStyle = 'rgba(120,84,8,0.28)';
    ctx.fillRect(w - 12, 0, 12, h);
  });
}

function greenWallTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#2f7a3e';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(18,60,28,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeRect(6, 6, w - 12, h / 2 - 12);
    ctx.strokeRect(6, h / 2 + 6, w - 12, h / 2 - 12);
    ctx.fillStyle = 'rgba(210,230,190,0.14)';
    ctx.fillRect(10, 10, w - 20, 6);
    speckle(ctx, w, h, 24, 0.1);
  });
}

function aSignTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#d01218';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#f4f7fa';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, w - 16, h - 16);
    ctx.fillStyle = '#f7f8fa';
    ctx.font = 'bold 92px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', w / 2, h / 2 + 6);
  });
}

function blueBoxTex() {
  return canvasTex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#1a5aa8';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(8,28,64,0.4)';
    for (let x = 0; x < w; x += 16) ctx.fillRect(x, 0, 3, h);
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(0, Math.floor(h * 0.46), w, 5);
  });
}

function grateTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#1a1e22';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#8d969e';
    ctx.lineWidth = 2;
    for (let i = 0; i <= w; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, h);
      ctx.moveTo(0, i);
      ctx.lineTo(w, i);
      ctx.stroke();
    }
  });
}

function eastSign(text) {
  return std(canvasTex(256, 72, (c, w, h) => {
    c.fillStyle = '#23495f';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = c.fillStyle = '#f6f9ff';
    c.lineWidth = 3;
    c.strokeRect(3, 3, w - 6, h - 6);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 44px "Microsoft YaHei", sans-serif';
    c.fillText(text, w / 2, h / 2 + 1, w - 16);
  }), 0.65, 0.2);
}

function shaftSign(title, sub, bg) {
  return std(canvasTex(512, 224, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#f5e9cd'; c.lineWidth = 5; c.strokeRect(7, 7, w - 14, h - 14);
    c.fillStyle = '#fff5df'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 76px "Microsoft YaHei", sans-serif'; c.fillText(title, w / 2, 87, w - 32);
    c.font = '32px "Microsoft YaHei", sans-serif'; c.fillText(sub, w / 2, 174, w - 32);
  }), 0.8, 0.05);
}

function toxicTex() {
  return canvasTex(64, 64, (ctx, w, h) => {
    ctx.fillStyle = '#3f8f46';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#d5de3e';
    ctx.fillRect(0, Math.floor(h * 0.38), w, 8);
    ctx.fillStyle = 'rgba(12,40,16,0.35)';
    ctx.fillRect(0, h - 8, w, 8);
    speckle(ctx, w, h, 20, 0.14);
  });
}

function std(map, roughness, metalness) {
  return new THREE.MeshStandardMaterial({ map, roughness, metalness });
}

export function createNukeKit() {
  const concreteMap = concreteTex();
  const kit = {
    concrete: std(concreteMap, 0.92, 0.02),
    hallTile: std(concreteMap, 0.85, 0.04),
    panel: std(panelTex(), 0.74, 0.04),
    metal: std(metalTex(), 0.42, 0.58),
    plate: std(plateTex(), 0.56, 0.4),
    duct: std(ductTex(), 0.58, 0.52),
    service: std(canvasTex(128, 128, (c, w, h) => {
      c.fillStyle = '#8b8b84';
      c.fillRect(0, 0, w, h);
      speckle(c, w, h, 480, 0.12);
    }), 0.89, 0.04),
    linePaint: new THREE.MeshStandardMaterial({ color: 0xd9a732 }),
    stepFace: new THREE.MeshStandardMaterial({ color: 0x545651 }),
    hazard: std(hazardTex(), 0.52, 0.18),
    yard: std(yardTex(), 0.9, 0.02),
    fence: new THREE.MeshBasicMaterial({ map: fenceTex(), alphaTest: 0.26, side: THREE.DoubleSide }),
    voltage: std(voltageTex(), 0.5, 0.15),
    roof: std(roofTex(), 0.55, 0.32),
    dark: new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.96, metalness: 0.05 }),
    crate: std(crateTex(), 0.88, 0.02),
    redBox: std(redBoxTex(), 0.5, 0.42),
    blueBox: std(blueBoxTex(), 0.5, 0.42),
    door: std(doorTex(), 0.46, 0.36),
    blueDoor: std(blueDoorTex(), 0.46, 0.36),
    lockerArrow: eastSign('← 更衣室'),
    rampArrow: eastSign('铁板 →'),
    lockerSign: eastSign('更衣室'),
    rampSign: eastSign('铁板'),
    shaftUp: shaftSign('A  ↑  天堂', '梯井 · 7.2 m', '#286164'),
    shaftRamp: shaftSign('B  →  铁板', '北侧行政通道', '#8a3828'),
    shaftUpper: shaftSign('天堂  A', '天桥层 · 7.2 m', '#286164'),
    reactorFloor: std(reactorFloorTex(), 0.78, 0.18),
    signSingle: areaSign('单门 · 消毒间', '#845722'),
    signDouble: areaSign('双门 · 楼梯', '#24566a'),
    signDoubleRight: areaSign('双门 →', '#24566a'),
    signB: areaSign('B 厅 · 地下', '#943d35'),
    signVent: areaSign('风管 · A 厅', '#376650'),
    signK1: areaSign('K1 · 外场', '#376650'),
    reactorLabel: std(canvasTex(288, 112, (c, w, h) => {
      c.fillStyle = '#f3f5fa';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#b0182d';
      c.font = 'bold 96px Arial, sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('B1', w / 2, h / 2 + 4);
    }), 0.45, 0.22),
    tankWhite: std(tankWhiteTex(), 0.42, 0.48),
    tankBand: std(tankBandTex(), 0.4, 0.35),
    craneYellow: std(craneYellowTex(), 0.48, 0.4),
    safetyYellow: std(safetyYellowTex(), 0.55, 0.12),
    columnYellow: std(columnYellowTex(), 0.5, 0.28),
    greenWall: std(greenWallTex(), 0.72, 0.06),
    lobbyBlue: new THREE.MeshStandardMaterial({ color: 0x377183 }),
    lobbyGold: new THREE.MeshStandardMaterial({ color: 0xd18b25 }),
    aFloor: std(canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#74736e';
      c.fillRect(0, 0, w, h);
      speckle(c, w, h, 2400, 0.1);
      c.strokeStyle = '#686967';
      c.strokeRect(0, 0, w, h);
    }), 0.84, 0.12),
    aWall: std(canvasTex(256, 256, (c, w, h) => {
      c.fillStyle = '#a7a397';
      c.fillRect(0, 0, w, h);
      speckle(c, w, h, 1400, 0.09);
      c.fillStyle = '#868476';
      c.fillRect(0, 0, w, 2);
      for (const x of [18, 236]) for (const y of [19, 235]) c.fillRect(x, y, 3, 3);
    }), 0.9, 0.05),
    lobbyLight: new THREE.MeshBasicMaterial({ color: 0xfff4db }),
    aPaint: new THREE.MeshStandardMaterial({ color: 0xad2823 }),
    escapeSign: eastSign('逃生梯'),
    warningSign: eastSign('⚠  辐射危险'),
    aSign: std(aSignTex(), 0.5, 0.2),
    grate: std(grateTex(), 0.4, 0.55),
    glass: new THREE.MeshStandardMaterial({
      color: 0xc9e0ea,
      transparent: true,
      opacity: 0.35,
      roughness: 0.08,
      metalness: 0.12,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
    toxic: std(toxicTex(), 0.48, 0.12),
    trim: new THREE.MeshStandardMaterial({ color: 0xd5dde4, roughness: 0.36, metalness: 0.4 }),
    mass: std(concreteMap, 0.95, 0.03),
    beam: new THREE.MeshStandardMaterial({ color: 0x9aa4ad, roughness: 0.38, metalness: 0.62 }),
  };
  kit.mass.color.set(0xb7c0c8);
  kit.hallTile.color.set(0xbfc2c0);
  for (const mat of Object.values(kit)) {
    if (mat && mat.map) {
      mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;
      mat.map.needsUpdate = true;
    }
  }
  return kit;
}
