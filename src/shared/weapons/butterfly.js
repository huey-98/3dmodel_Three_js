import * as THREE from 'three';
import { createButterflyGloves } from './butterflyGloves.js';
import { viewMesh } from './resources.js';
import { block } from './finish.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';

import { butterflyTracks } from './butterflyTracks.js';

const idle = butterflyTracks.inspect[0];

// 夹板在局部 YZ 平面挤出。槽孔贯穿夹板，内侧留空让刀片收回。
function handlePlate(side) {
  const shape = new THREE.Shape();
  shape.moveTo(-8, 0);
  shape.bezierCurveTo(-8, 11, 8, 11, 8, 0);
  shape.bezierCurveTo(7, -43, 6.8, -116, 15.5, -170);
  shape.quadraticCurveTo(17, -181, 6, -181);
  shape.quadraticCurveTo(-1, -181, -2, -171);
  shape.bezierCurveTo(-10, -113, -9, -46, -8, 0);
  for (const [y, z, length] of [[0,-23,12],[-0.5,-48,17],[0,-78,23],[1,-111,21],[3.8,-142,16]]) {
    const hole = new THREE.Path();
    const lo = z - length / 2, hi = z + length / 2;
    hole.moveTo(y - 3, lo);
    hole.lineTo(y - 3, hi);
    hole.absarc(y, hi, 3, Math.PI, 0, true);
    hole.lineTo(y + 3, lo);
    hole.absarc(y, lo, 3, 0, -Math.PI, true);
    shape.holes.push(hole);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 3.4, bevelThickness: 0.8, bevelSize: 0.65, bevelSegments: 2, curveSegments: 6,
  });
  // 两柄分别翻到销轴两侧。同步反转厚度轴以保持正面绕序。
  geo.applyMatrix4(new THREE.Matrix4().set(
    0, 0, side, -1.7 * side, side, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1,
  ));
  return geo.scale(0.001, 0.001, 0.001);
}

// 按刀根到刀尖依次给出截面的纵向位置、刃线、刀背和半厚度。
// 两面都沿刃口、主磨面、刀脊和背斜面放样，光照会随翻腕变化。
function bladeFaces(blade, steel, edge, bevel) {
  const sections = [
    [-9,-17,17,3.6], [8,-18,19,3.6], [19,-18,20,3.4], [24,-14,20,3.2],
    [29,-13,20,3.1], [35,-17,20,3],
    // 刀根防滑齿直接改变刀背轮廓。
    ...Array.from({ length: 6 }, (_, i) => [
      [36 + i * 4, -17, 17, 3], [37 + i * 4, -17, 20, 3], [39 + i * 4, -17, 20, 3],
    ]).flat(),
    [82,-16,17,2.9],
    [112,-16,16,2.8], [138,-19,16,2.7], [162,-22,17,2.5], [178,-23,18,2.3],
    [188,-22.5,16.5,2.1], [203,-19,10,1.8], [220,-12,5.5,1.3], [233,-5,3.6,0.8],
    [245,3,3,0],
  ];
  const bands = [[], [], [], [], [], [], []];
  for (const side of [-1, 1]) {
    let previous;
    for (const [z, low, high, thick] of sections) {
      const w = high - low;
      const point = (depth, offset) => [side * thick * depth, low + w * offset, z];
      const groove = THREE.MathUtils.smoothstep(z, 35, 60) * (1 - THREE.MathUtils.smoothstep(z, 155, 199));
      const row = [point(0, 0), point(0.48, 0.115), point(1, 0.61),
        point(1 - 0.24 * groove, 0.665), point(1 - 0.24 * groove, 0.76),
        point(1, 0.82), point(0.48, 1), point(0, 1)];
      if (previous) {
        for (let i = 0; i < bands.length; i++) {
          const a = previous[i], b = previous[i+1], c = row[i], d = row[i+1];
          if (side > 0) {
            bands[i].push(...a, ...b, ...c);
            if (thick) bands[i].push(...b, ...d, ...c);
          } else {
            bands[i].push(...a, ...c, ...b);
            if (thick) bands[i].push(...b, ...c, ...d);
          }
        }
      }
      previous = row;
    }
  }
  const materials = [edge, steel, bevel, bevel, edge, steel, edge];
  for (const [i, vertices] of bands.entries()) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geo.scale(0.001, 0.001, 0.001);
    geo.computeVertexNormals();
    blade.add(viewMesh(geo, materials[i]));
  }
}

export function createButterfly() {
  const knifeView = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xb7c8dc, metalness: 0.64, roughness: 0.23, side: THREE.DoubleSide });
  const edge = new THREE.MeshStandardMaterial({ color: 0xf8fbff, metalness: 0.08, roughness: 0.25, side: THREE.DoubleSide });
  const bevel = new THREE.MeshStandardMaterial({ color: 0x43566c, metalness: 0.2, roughness: 0.42, side: THREE.DoubleSide });
  const handle = new THREE.MeshStandardMaterial({ color: 0x47566b, metalness: 0.34, roughness: 0.37 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x121b23, metalness: 0.3, roughness: 0.52 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc49357, metalness: 0.4, roughness: 0.38 });
  function pin(parent, y, z, radius) {
    const disk = (r, width, mat, sides = 24) => {
      const mesh = viewMesh(new THREE.CylinderGeometry(r, r, width, sides), mat);
      mesh.rotation.z = Math.PI / 2;
      mesh.position.set(0, y, z);
      parent.add(mesh);
    };
    disk(radius, 0.022, dark);
    disk(radius * 0.83, 0.0228, brass);
    disk(radius * 0.65, 0.0235, steel);
    disk(radius * 0.31, 0.024, dark, 6);
  }

  // 掌面位于 YZ 平面。握点在食指下，主柄围绕握点转，第二根销轴跟随刀根。
  // 重击换向时以合拢的两柄中点为轴。检视仍绕食指下的夹持点转动。
  const spacing = 0.019;
  const palmTurn = new THREE.Group();
  palmTurn.name = 'butterfly-palm-turn';
  palmTurn.position.y = spacing / 2;
  knifeView.add(palmTurn);
  const grip = new THREE.Group();
  grip.name = 'butterfly-grip';
  grip.position.set(0, -spacing / 2, 0.04);
  palmTurn.add(grip);
  const hingeZ = 0.047;
  const bladePivot = new THREE.Group();
  bladePivot.name = 'butterfly-blade';
  bladePivot.position.z = hingeZ;
  grip.add(bladePivot);
  const hinges = [grip, bladePivot].map((parent, i) => {
    const pivot = new THREE.Group();
    pivot.name = i ? 'butterfly-free' : 'butterfly-held';
    pivot.position.set(0, i * spacing, i ? 0 : hingeZ);
    parent.add(pivot);
    // 两侧夹板留出收刃槽。尾端略向外张，合柄时仍能辨认两根柄。
    const side = i ? 1 : -1;
    const plate = handlePlate(side);
    for (const x of [-0.008, 0.008]) {
      const body = viewMesh(plate, handle);
      body.position.x = x;
      pivot.add(body);
      const face = Math.sign(x) * 10.55;
      block(pivot, brass, 0.6, 1.1, 39, face, side * 5.1, -32);
      for (let j = 0; j < 5; j++) {
        block(pivot, dark, 0.9, 3.4, 1.5, face, side * 8.8, -137 - j * 4).rotation.x = side * 0.38;
      }
    }
    // 柄尾的间隔块留在两片夹板之间，随各自的柄一起运动。
    block(pivot, dark, 13, 13, 21, 0, side * 6, -167, 2);
    if (i) block(pivot, brass, 7, 9, 12, 0, side * 7, -179, 2);
    pin(pivot, 0, 0, 0.0077);
    pin(pivot, side * 0.0068, -0.171, 0.0053);
    pin(pivot, side * 0.0054, -0.159, 0.0027);
    return pivot;
  });
  const blade = new THREE.Group();
  blade.name = 'butterfly-steel';
  blade.position.y = spacing / 2;
  blade.scale.set(1, 0.78, 0.68);
  bladePivot.add(blade);
  bladeFaces(blade, steel, edge, bevel);
  // 固定刀体和各柄分别合批，转轴组仍可独立转动。
  for (const part of [...hinges, blade]) mergeStaticMeshes(part, { direct: true });

  const { knifeHand, knifeArm, knifeOff, offHand } = createButterflyGloves(knifeView);
  const { fingers, thumb } = knifeHand;
  thumb[0].scale.set(1.12, 1.12, 1.06);
  thumb[1].name = 'butterfly-thumb';
  const spread = [-0.12, -0.045, 0.025, 0.045];

  function animate(pose = idle) {
    // 检视时沿前臂纵轴转向掌心，腕带和手一起转，翻柄仍绕食指下的握点。
    knifeView.quaternion.setFromAxisAngle(knifeHand.wristAxis, 2.45 * pose.show);
    const turn = Math.sin(pose.turn);
    palmTurn.rotation.x = pose.turn;
    // 换向时拇指将双柄顶离掌面，四指放松让出柄尾的转动空间。
    palmTurn.position.x = -0.009 * turn;
    grip.rotation.x = pose.spin;
    bladePivot.rotation.x = pose.bladeTurn;
    // 轨道记录的是副柄相对主柄的角度，局部旋转扣除父节点已转过的量。
    hinges[1].rotation.x = pose.handleB - pose.bladeTurn;

    for (let i = 0; i < fingers.length; i++) {
      const [base, middle, tip] = fingers[i];
      const delay = (2 - i) * 0.1;
      const squeeze = i === 3
        ? THREE.MathUtils.smoothstep(pose.index, 0.33, 1)
        : THREE.MathUtils.smoothstep(pose.curl, delay, 0.8 + delay);
      const close = squeeze * (1 - 0.86 * turn);
      if (i === 3) {
        // 接柄前，食指根贴在握点背面，指尖让开副柄的扫过区域。
        base.position.y = -0.004 + 0.011 * close;
        base.position.z = 0.033 + 0.014 * close;
      }
      const relax = (1 - close) * (0.14 + (2 - i) * 0.055);
      // 食指和小指较短，近节绕过外侧夹板后由末节扣回，避免指端埋在柄内。
      const short = i === 0 || i === 3;
      base.rotation.set(relax + close * 1.31, spread[i] * (1 - close), 0);
      middle.rotation.x = 0.15 + close * (short ? 0.34 : 0.73);
      tip.rotation.x = 0.08 + close * (short ? 1.38 : 0.94);
    }
    // 拇指近节从柄侧绕过，末节向掌心压回，指腹落在旋转中心外侧。
    const reach = pose.thumbReach;
    thumb[0].rotation.set(1.75 - 0.49 * pose.thumb + 0.12 * reach,
      0.41 - 0.39 * pose.thumb + 0.96 * reach - 0.55 * turn, 0);
    thumb[1].rotation.set(-1.12 + 0.76 * reach + 0.34 * turn,
      -0.15 + 0.12 * pose.thumb + 0.28 * reach - 0.14 * turn, 0);

    const pull = pose.withdraw;
    offHand.fingers.forEach(([base, middle, tip], i) => {
      const bend = 0.22 + (3 - i) * 0.074 + pull * 0.3;
      base.rotation.set(0.12 + bend, (1.5 - i) * 0.085 * (1 - pull), 0);
      middle.rotation.x = 0.16 + bend;
      tip.rotation.x = 0.1 + bend * 0.62;
    });
    offHand.thumb[0].rotation.set(0.33 + 0.28 * pull, -0.58, 0.4);
    offHand.thumb[1].rotation.x = 0.34 + 0.28 * pull;
  }
  animate();
  return { knifeView, knifeHand, knifeArm, knifeOff, animate };
}
