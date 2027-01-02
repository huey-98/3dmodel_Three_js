import { painter } from './iconArt.js';
import { drawRifle, drawAk } from './rifleIcons.js';
import { drawUsp, drawGlock, drawDeagle } from './pistolIcons.js';
import { drawKarambit, drawButterfly } from './knifeIcons.js';

const DRAW = {
  rifle: drawRifle, ak47: drawAk, pistol: drawUsp,
  glock: drawGlock, deagle: drawDeagle,
  knife: drawKarambit, butterfly: drawButterfly,
};

export function drawWeaponIcon(icon, kind) {
  const p = painter(icon);
  if (!p) return;
  (DRAW[kind] || drawKarambit)(p);
  p.finish();
}
