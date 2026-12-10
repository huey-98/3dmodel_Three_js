export { FACE_TILE, OCCLUDE_EPS } from '../../../shared/hideInternalFaces.js';
import { stripInternalBoxFaces as strip } from '../../../shared/hideInternalFaces.js';

export function stripInternalBoxFaces(meshes, opts) {
  return strip(meshes, { uvPerM: 0.48, ...opts });
}
