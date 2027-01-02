export function drawUsp(p) {
  const { C, poly, rect, seg, label } = p;
  rect(58, 13.8, 47, 7, C.pearl); rect(57, 13.6, 1.6, 7.4, C.dark); rect(104, 14.4, 1.2, 5.8, C.shade);
  rect(17, 13, 41, 9.2, C.pearl);
  for (let i = 0; i < 5; i++) seg(21 + i * 1.4, 14, 21 + i * 1.4, 21, C.shade, 0.6);
  label('XX', 33, 19.8, 4.5);
  for (let i = 0; i < 3; i++) rect(44 + i * 1.6, 16, 0.7, 3.4, C.ink);
  rect(19, 11, 4, 2, C.ink); rect(52, 11, 3, 2, C.ink);
  rect(18, 22.2, 40, 1.8, C.pearl); rect(19, 24, 32, 2, C.dark);
  seg(33, 25, 35, 30, C.ink, 1.1); seg(35, 30, 41, 29, C.ink, 1.1); seg(41.5, 24, 41, 29, C.ink, 1.1);
  poly([[22, 24], [35, 25], [30, 40], [18, 39]], C.dark, p.edgeD);
  poly([[17, 38.4], [31.5, 39.4], [31, 41.4], [16.5, 40.4]], C.pearl);
  seg(23, 33, 27, 33.4, C.shade, 0.8); seg(22.5, 34.8, 26.5, 35.2, C.shade, 0.8);
}

export function drawGlock(p) {
  const { C, poly, rect, seg } = p;
  rect(18, 12.8, 63, 9.2, C.steelDark); rect(19, 13.2, 61, 1.3, C.steel); rect(18, 21.4, 63, 0.8, C.ink);
  for (let i = 0; i < 7; i++) seg(68 + i * 1.8, 13.6, 68 + i * 1.8, 21, C.ink, 0.8);
  rect(20, 11, 4, 1.8, C.ink); rect(73, 11, 4, 1.8, C.ink);
  rect(18, 22.2, 63, 4.5, C.tan);
  seg(57, 23, 57, 26, C.tanDark, 0.7); seg(62, 23, 62, 26, C.tanDark, 0.7);
  seg(40, 23, 41.5, 27, C.ink, 1.3);
  seg(35, 29.5, 49, 28.8, C.tan, 2.1); seg(49.5, 23, 49, 28.8, C.tan, 2.1);
  poly([[24, 26], [38, 26], [42, 40.5], [27, 42]], C.tan);
  poly([[28, 28], [34.5, 28], [38, 38.5], [30.5, 39.5]], C.tanDark, null);
  poly([[26, 41.2], [42.5, 39.8], [43.2, 42.3], [26.5, 43.8]], C.ink, p.edgeD);
}

export function drawDeagle(p) {
  const { ctx, C, poly, rect, seg, label } = p;
  poly([[13, 10.5], [76, 10.5], [89, 14.5], [89, 22.5], [76, 24.5], [13, 24.5]], C.pearl);
  rect(18, 10, 52, 1.2, C.shade);
  for (let i = 0; i < 6; i++) seg(67 + i * 2, 12, 65.5 + i * 2, 23, C.shade, 0.9);
  label('XX', 33, 19.5, 5);
  rect(49, 15, 1.4, 1.4, C.ink); rect(51.6, 16.4, 1.4, 1.4, C.ink); rect(49, 18.4, 1.4, 1.4, C.ink);
  seg(28, 22.2, 56, 22.2, C.ink, 0.6);
  rect(15, 8.5, 4.5, 2, C.shade); rect(82, 8.5, 3, 2.5, C.shade);
  ctx.fillStyle = C.shade; ctx.beginPath(); ctx.arc(72, 13.5, 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(72, 13.5, 0.9, 0, Math.PI * 2); ctx.fill();
  poly([[13, 19], [6, 18], [4, 21], [12, 25]], C.pearl);
  poly([[12, 14], [8, 11], [9.5, 16], [13, 17]], C.shade);
  rect(15, 24.5, 68, 2.4, C.pearl); rect(17, 26.9, 60, 2.5, C.dark);
  for (let i = 0; i < 5; i++) rect(54 + i * 4.5, 29.2, 2.8, 1.2, C.ink);
  seg(33, 27, 34, 32.5, C.ink, 1.3); seg(34, 32.5, 44, 32, C.ink, 1.3); seg(45, 27, 44, 32, C.ink, 1.3);
  poly([[23, 28], [40, 28], [37, 42], [20, 41]], C.mag, p.edgeD);
  poly([[25, 30], [37, 30], [34.5, 40.5], [23, 39.8]], '#38414b', null);
  seg(25, 37.5, 30, 37.8, C.shade, 0.7); seg(25, 39, 30, 39.3, C.shade, 0.7);
  poly([[19.5, 40.5], [37.5, 41.5], [37, 44], [19, 43]], C.ink, p.edgeD);
}
