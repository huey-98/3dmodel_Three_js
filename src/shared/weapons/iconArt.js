const C = {
  pearl: '#eef0ea', shade: '#cfd6d1', orange: '#ff4b12', ink: '#1f252c',
  dark: '#2e353f', mag: '#23282f', steel: '#9aa8b8', steelDark: '#5c687a',
  tan: '#b8a07a', tanDark: '#7d6d52', brass: '#c79a52',
};
const EDGE_L = 'rgba(18,25,32,0.36)';
const EDGE_D = 'rgba(196,212,224,0.3)';

export function painter(icon) {
  const ctx = icon.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, icon.width, icon.height);
  ctx.save();
  ctx.scale(icon.width / 112, icon.height / 48);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.lineWidth = 0.65;
  const p = {
    ctx, C, edgeD: EDGE_D,
    poly(pts, fill, edge = EDGE_L) {
      ctx.fillStyle = fill; ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath(); ctx.fill();
      if (edge) { ctx.strokeStyle = edge; ctx.stroke(); }
    },
    rect(x, y, w, h, fill, edge = null) {
      ctx.fillStyle = fill; ctx.fillRect(x, y, w, h);
      if (edge) { ctx.strokeStyle = edge; ctx.strokeRect(x, y, w, h); }
    },
    seg(x1, y1, x2, y2, color, w = 0.7) {
      ctx.strokeStyle = color; ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.lineWidth = 0.65;
    },
    label(text, x, y, size = 4.4, color = C.ink) {
      ctx.fillStyle = color; ctx.font = `900 ${size}px Arial, sans-serif`;
      ctx.fillText(text, x, y);
    },
    grad(y0, y1) {
      const g = ctx.createLinearGradient(0, y0, 0, y1);
      g.addColorStop(0, '#f3f7fa'); g.addColorStop(0.5, '#9fb0c0'); g.addColorStop(1, '#dde6ed');
      return g;
    },
    finish() { ctx.restore(); },
  };
  return p;
}
