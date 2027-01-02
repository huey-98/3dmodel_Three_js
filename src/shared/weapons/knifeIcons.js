export function drawKarambit(p) {
  const { ctx, C, poly, rect, seg, grad } = p;
  ctx.fillStyle = grad(8, 36);
  ctx.beginPath(); ctx.moveTo(60, 14); ctx.quadraticCurveTo(26, 7, 6, 37);
  ctx.quadraticCurveTo(32, 23, 60, 27); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(20,28,36,.45)'; ctx.stroke();
  seg(16, 31, 48, 18, '#ffffff', 0.6);
  poly([[56, 14.5], [85, 12.5], [91, 16], [88, 25], [57, 28]], C.dark, p.edgeD);
  for (let i = 0; i < 4; i++) seg(66 + i * 5, 15.5, 65 + i * 5, 26, C.steelDark, 0.8);
  rect(58, 15, 2.5, 12, C.brass);
  ctx.strokeStyle = '#d6dfe8'; ctx.lineWidth = 3.1;
  ctx.beginPath(); ctx.arc(97, 19.5, 6.2, 0, Math.PI * 2); ctx.stroke(); ctx.lineWidth = 0.65;
}

export function drawButterfly(p) {
  const { C, poly, rect, seg } = p;
  poly([[5, 23], [44, 15], [62, 18], [66, 23], [60, 27], [44, 27]], p.grad(14, 28));
  seg(18, 22.5, 52, 21, C.steelDark, 0.8);
  poly([[63, 18], [99, 10], [105, 12.5], [103, 19.5], [66, 24]], '#cdd6df');
  poly([[65, 25], [99, 29.5], [104, 35], [100, 39.5], [62, 30]], C.steelDark, p.edgeD);
  for (let i = 0; i < 4; i++) {
    rect(75 + i * 7, 16.5 - i * 1.3, 3, 2, C.ink);
    rect(74 + i * 7, 27.5 + i * 1.5, 3, 2, C.ink);
  }
  rect(62, 20.5, 3, 3, C.brass); rect(63, 27, 2.5, 3, C.brass);
}
