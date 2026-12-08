import { DUST2_RADAR_BOUNDS, DUST2_SITES } from './matchLayout.js';
import { blockedAt, roomAt } from './physics.js';

const SIZE = 236;
const SCALE = 1.99;
const PAD = 15;
const { minX, maxX, minZ, maxZ } = DUST2_RADAR_BOUNDS;
const WIDTH = maxX - minX;
const HEIGHT = maxZ - minZ;
const CELL = 1;
const ALLY_COLOR = { attack: '#f1b872', defense: '#88dbff' };

function radarX(x) { return PAD + (x - minX) * SCALE; }
function radarZ(z) { return PAD + (z - minZ) * SCALE; }

function drawMap(world) {
  const map = document.createElement('canvas');
  map.width = map.height = SIZE * 2;
  const ctx = map.getContext('2d');
  ctx.scale(2, 2);
  ctx.fillStyle = '#141b1e';
  ctx.fillRect(0, 0, SIZE, SIZE);
  ctx.strokeStyle = '#222c30';
  ctx.lineWidth = 0.6;
  for (let p = PAD; p <= SIZE - PAD; p += 10 * SCALE) {
    ctx.beginPath();
    ctx.moveTo(p, PAD);
    ctx.lineTo(p, SIZE - PAD);
    ctx.moveTo(PAD, p);
    ctx.lineTo(SIZE - PAD, p);
    ctx.stroke();
  }

  // 投影实际的可站立表面，楼板重叠处仍保留下面的通道。
  const cells = Array.from({ length: WIDTH * HEIGHT }, () => null);
  for (const platform of world.platforms.toSorted((a, b) => a.top - b.top)) {
    for (let row = Math.max(0, Math.ceil(platform.minZ - minZ - CELL / 2)); row < HEIGHT; row++) {
      const z = minZ + row + CELL / 2;
      if (z > platform.maxZ) break;
      for (let col = Math.max(0, Math.ceil(platform.minX - minX - CELL / 2)); col < WIDTH; col++) {
        const x = minX + col + CELL / 2;
        if (x > platform.maxX) break;
        const index = row * WIDTH + col;
        const previous = cells[index];
        const y = platform.top;
        if ((previous?.y ?? -Infinity) >= y || blockedAt(world, x, z, 0.025, y)) continue;
        cells[index] = { y, indoor: Boolean(roomAt(world, x, z, y)), layered: Boolean(previous && y - previous.y > 2) };
      }
    }
  }

  cells.forEach((cell, index) => {
    if (!cell) return;
    const x = PAD + (index % WIDTH) * SCALE;
    const z = PAD + Math.floor(index / WIDTH) * SCALE;
    ctx.fillStyle = cell.layered ? '#a79170' : cell.indoor ? '#67777c' : cell.y > 3.8 ? '#c7b291' : '#9d8d73';
    ctx.fillRect(x, z, SCALE + 0.25, SCALE + 0.25);
  });

  for (const [label, site] of Object.entries(DUST2_SITES)) {
    const x = radarX(site.center.x);
    const z = radarZ(site.center.z);
    ctx.fillStyle = '#28211b';
    ctx.fillRect(x - 7, z - 7, 14, 14);
    ctx.strokeStyle = '#edbf82';
    ctx.strokeRect(x - 7, z - 7, 14, 14);
    ctx.fillStyle = '#ffe0a9';
    ctx.font = 'bold 10px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x, z + 0.4);
  }
  ctx.fillStyle = '#a3b6bc';
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('北 ↑', 12, 14);
  return map;
}

export function createDust2Radar({ canvas, world }) {
  const map = drawMap(world);
  canvas.width = map.width;
  canvas.height = map.height;
  const ctx = canvas.getContext('2d');
  ctx.scale(2, 2);

  function dot(position, color, radius, alpha = 1) {
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    ctx.arc(radarX(position.x), radarZ(position.z), radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#13191b';
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  function drawBomb(position) {
    ctx.save();
    ctx.translate(radarX(position.x), radarZ(position.z));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#ffca60';
    ctx.strokeStyle = '#3d250e';
    ctx.lineWidth = 1.6;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.strokeRect(-4, -4, 8, 8);
    ctx.restore();
  }

  function update({ position, yaw = 0, actors = [], viewedId, side, bomb } = {}) {
    ctx.drawImage(map, 0, 0, SIZE, SIZE);
    for (const actor of actors) {
      if (actor.hp <= 0 || actor.side !== side || actor.id === viewedId) continue;
      const sameLevel = !position || Math.abs(position.y - actor.position.y) < 2.4;
      dot(actor.position, ALLY_COLOR[side], 3.1, sameLevel ? 1 : 0.52);
    }
    if (position) {
      ctx.save();
      ctx.translate(radarX(position.x), radarZ(position.z));
      ctx.rotate(-yaw);
      ctx.beginPath();
      ctx.moveTo(0, 7);
      ctx.lineTo(-4.7, -4.4);
      ctx.lineTo(0, -2.7);
      ctx.lineTo(4.7, -4.4);
      ctx.closePath();
      ctx.fillStyle = '#fff9eb';
      ctx.fill();
      ctx.strokeStyle = '#162025';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    if (bomb?.position && (bomb.status === 'dropped' || bomb.status === 'planted')) drawBomb(bomb.position);
    if (bomb?.status === 'carried' && side === 'attack') {
      const carrier = actors.find(({ id, hp }) => id === bomb.carrierId && hp > 0);
      if (carrier) {
        ctx.strokeStyle = '#ffcb63';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.arc(radarX(carrier.position.x), radarZ(carrier.position.z), 6.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  return { update };
}
