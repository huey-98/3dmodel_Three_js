export { FACE_TILE, OCCLUDE_EPS } from '../../../shared/hideInternalFaces.js';
export const UV_PER_M = 0.5;

import { stripInternalBoxFaces as strip } from '../../../shared/hideInternalFaces.js';

export function stripInternalBoxFaces(meshes, opts) {
  return strip(meshes, { uvPerM: UV_PER_M, ...opts });
}
