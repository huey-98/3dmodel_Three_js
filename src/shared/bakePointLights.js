// 把场景里的 PointLight 打进图集顶点 atlasEmissive，再从场景拿掉，
// 无光照 MeshBasic 墙面也能显示室内补光，标准材质不再逐像素循环这些灯。
import * as THREE from 'three';

const RECIPROCAL_PI = 1 / Math.PI;

function distanceAttenuation(dist, cutoff, decay) {
  let falloff = 1 / Math.max(dist ** decay, 0.01);
  if (cutoff > 0) {
    const t = Math.min(Math.max(1 - (dist / cutoff) ** 4, 0), 1);
    falloff *= t * t;
  }
  return falloff;
}

function atlasMeshes(root) {
  const meshes = [];
  root.traverse((obj) => {
    if (!obj.isMesh || !obj.userData.atlasMesh) return;
    if (obj.isSkinnedMesh) return;
    meshes.push(obj);
  });
  return meshes;
}

/** 静态点光改成顶点自发光后移出场景，外观接近原来的室内补光。 */
export function bakePointLightsIntoAtlas(root) {
  const lights = [];
  root.traverse((obj) => {
    if (obj.isPointLight) lights.push(obj);
  });
  if (!lights.length) return 0;

  root.updateMatrixWorld(true);
  const worldPos = new THREE.Vector3();
  const worldNrm = new THREE.Vector3();
  // 烘焙期间灯位固定，避免每个顶点都沿父链更新世界矩阵。
  const sources = lights.map((light) => ({
    light,
    position: light.getWorldPosition(new THREE.Vector3()),
    cutoffSq: light.distance > 0 ? light.distance ** 2 : Infinity,
  }));
  const toLight = new THREE.Vector3();
  const normalMatrix = new THREE.Matrix3();

  for (const mesh of atlasMeshes(root)) {
    const geo = mesh.geometry;
    const pos = geo.getAttribute('position');
    const nrm = geo.getAttribute('normal');
    const col = geo.getAttribute('color');
    const em = geo.getAttribute('atlasEmissive');
    const props = geo.getAttribute('matProps');
    if (!pos || !em) continue;

    mesh.updateWorldMatrix(true, false);
    normalMatrix.getNormalMatrix(mesh.matrixWorld);

    for (let i = 0; i < pos.count; i += 1) {
      worldPos.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      if (nrm) worldNrm.fromBufferAttribute(nrm, i).applyMatrix3(normalMatrix).normalize();
      else worldNrm.set(0, 1, 0);

      let extraR = 0;
      let extraG = 0;
      let extraB = 0;
      const albedoR = col ? col.getX(i) : 1;
      const albedoG = col ? col.getY(i) : 1;
      const albedoB = col ? col.getZ(i) : 1;
      const metal = props ? props.getY(i) : 0;
      const diffuse = 1 - metal;

      for (const { light, position, cutoffSq } of sources) {
        toLight.subVectors(position, worldPos);
        const distSq = toLight.lengthSq();
        if (distSq < 1e-10 || distSq >= cutoffSq) continue;
        const dist = Math.sqrt(distSq);
        const nDotL = Math.max(0, worldNrm.dot(toLight.multiplyScalar(1 / dist)));
        if (nDotL <= 0) continue;
        const atten = distanceAttenuation(dist, light.distance, light.decay);
        const scale = light.intensity * atten * nDotL * diffuse * RECIPROCAL_PI;
        extraR += albedoR * light.color.r * scale;
        extraG += albedoG * light.color.g * scale;
        extraB += albedoB * light.color.b * scale;
      }

      em.setXYZ(i, em.getX(i) + extraR, em.getY(i) + extraG, em.getZ(i) + extraB);
    }
    em.needsUpdate = true;
  }

  for (const light of lights) light.removeFromParent();
  return lights.length;
}
