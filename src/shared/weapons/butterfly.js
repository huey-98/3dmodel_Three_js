import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { buildHand, pointHand, addArm } from './hands.js';
import { viewMesh, remember, leatherMap, clothMap } from './resources.js';
import { mergeStaticMeshes } from '../mergeStaticMeshes.js';

import { butterflyTracks } from './butterflyTracks.js';

const idle = butterflyTracks.inspect[0];

export function createButterfly() {
  const knifeView = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0xc6d2db, metalness: 0.38, roughness: 0.34 });
  const edge = new THREE.MeshStandardMaterial({ color: 0xf8fbff, metalness: 0.08, roughness: 0.25 });
  const bevel = new THREE.MeshStandardMaterial({ color: 0x718896, metalness: 0.2, roughness: 0.42, side: THREE.DoubleSide });
  const handle = new THREE.MeshStandardMaterial({ color: 0x5a6b79, metalness: 0.45, roughness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x121b23, metalness: 0.3, roughness: 0.52 });
  const leather = new THREE.MeshStandardMaterial({ map: leatherMap, roughness: 0.69 });
  const suede = new THREE.MeshStandardMaterial({ color: 0x887869, roughness: 0.93 });
  const binding = new THREE.MeshStandardMaterial({ color: 0x353b3e, roughness: 0.82 });
  const cloth = new THREE.MeshStandardMaterial({ map: clothMap, roughness: 0.88 });
  const sleeve = new THREE.MeshStandardMaterial({ map: clothMap, color: 0x77818b, roughness: 0.92 });
  const box = (parent, mat, size, pos) => {
    const m = viewMesh(new THREE.BoxGeometry(...size), mat);
    m.position.set(...pos); parent.add(m); return m;
  };
  const pin = (parent, y, z, radius = 0.004) => {
    const m = viewMesh(new THREE.CylinderGeometry(radius, radius, 0.025, 16), steel);
    m.rotation.z = Math.PI / 2; m.position.set(0, y, z); parent.add(m);
    const core = viewMesh(new THREE.CylinderGeometry(radius * 0.47, radius * 0.47, 0.0255, 6), dark);
    core.rotation.z = Math.PI / 2; core.position.copy(m.position); parent.add(core);
  };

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
    for (const x of [-0.008, 0.008]) {
      box(pivot, handle, [0.005, 0.016, 0.117], [x, 0, -0.055]);
      const tail = box(pivot, handle, [0.005, 0.016, 0.069], [x, side * 0.004, -0.146]);
      tail.rotation.x = side * 0.12;
      for (const z of [-0.027, -0.066, -0.105, -0.144]) {
        box(pivot, dark, [0.001, 0.007, 0.024], [x * 1.32, z < -0.12 ? side * 0.004 : 0, z]);
      }
    }
    box(pivot, dark, [0.016, 0.015, 0.013], [0, side * 0.008, -0.175]);
    pin(pivot, 0, 0, 0.007);
    pin(pivot, side * 0.007, -0.169, 0.004);
    return pivot;
  });
  const blade = new THREE.Group();
  blade.name = 'butterfly-steel';
  blade.position.y = spacing / 2;
  blade.scale.set(1, 0.78, 0.68);
  bladePivot.add(blade);
  box(blade, steel, [0.007, 0.038, 0.038], [0, 0, 0.008]);
  // 以挤出的多边形形成刀背、斜刃和尖端，刀刃面在局部 YZ 平面。
  const shape = new THREE.Shape();
  shape.moveTo(-0.020, 0.016); shape.lineTo(0.020, 0.016); shape.lineTo(0.020, 0.18);
  shape.lineTo(0.003, 0.245); shape.lineTo(-0.020, 0.19); shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.004, bevelEnabled: false });
  geo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -0.002, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  blade.add(viewMesh(geo, steel));
  const stripe = new THREE.Shape();
  stripe.moveTo(-0.020, 0.025); stripe.lineTo(-0.012, 0.025); stripe.lineTo(-0.012, 0.19);
  stripe.lineTo(0.003, 0.245); stripe.lineTo(-0.020, 0.19); stripe.closePath();
  const stripeGeo = new THREE.ShapeGeometry(stripe);
  stripeGeo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0.0021, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  edge.side = THREE.DoubleSide;
  blade.add(viewMesh(stripeGeo, edge));
  const rearStripe = stripeGeo.clone();
  rearStripe.translate(-0.0042, 0, 0);
  blade.add(viewMesh(rearStripe, edge));
  // 两面刀脊采用较暗的拉丝区域，与窄亮刃形成清晰反差。
  const ridgeShape = new THREE.Shape();
  ridgeShape.moveTo(0.006, 0.026); ridgeShape.lineTo(0.019, 0.026);
  ridgeShape.lineTo(0.019, 0.18); ridgeShape.lineTo(0.003, 0.242);
  ridgeShape.lineTo(0.008, 0.17); ridgeShape.closePath();
  const ridgeGeo = new THREE.ShapeGeometry(ridgeShape);
  ridgeGeo.applyMatrix4(new THREE.Matrix4().set(0, 0, 1, 0.0022, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
  blade.add(viewMesh(ridgeGeo, bevel));
  const rearRidge = ridgeGeo.clone(); rearRidge.translate(-0.0044, 0, 0);
  blade.add(viewMesh(rearRidge, bevel));
  // 固定刀体和各柄分别合批，转轴组仍可独立转动。
  for (const part of [...hinges, blade]) mergeStaticMeshes(part, { direct: true });

  const knifeHand = buildHand(leather, cloth, 'left', true);
  knifeView.add(knifeHand.group);
  knifeHand.group.scale.setScalar(1.28);
  knifeHand.group.position.set(0.03, -0.026, 0);
  pointHand(knifeHand.group, new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0));
  remember(knifeHand.group);
  const knifeArm = addArm(knifeHand.group, sleeve, new THREE.Vector3(0, 0, 1), 0.6);
  knifeArm.position.set(-0.011, 0, -0.07);
  knifeArm.scale.set(0.86, 0.86, 1);
  const knifeOff = new THREE.Group();
  const offHand = buildHand(leather, cloth, 'right', true);
  knifeOff.add(offHand.group);
  offHand.group.position.set(0.083, -0.032, -0.035);
  pointHand(offHand.group, new THREE.Vector3(0.38, 0.37, -0.86), new THREE.Vector3(-0.2, 0.82, 0.55));
  offHand.group.scale.setScalar(1.14);
  addArm(offHand.group, sleeve, new THREE.Vector3(-0.78, -0.38, 0.49), 0.5);

  // 护腕跟掌根而非袖筒旋转。弧形护垫沿四指的指根起伏，便于分辨手背与掌面。
  for (const hand of [knifeHand, offHand]) {
    const trim = new THREE.Group();
    hand.group.add(trim);
    const patch = (mat, size, radius, x, y, z) => {
      const m = viewMesh(new RoundedBoxGeometry(...size, 2, radius), mat);
      m.position.set(x, y, z);
      trim.add(m);
      return m;
    };
    const offset = hand === knifeHand ? -0.006 : 0;
    patch(binding, [0.082, 0.052, 0.037], 0.016, offset, -0.001, -0.05);
    patch(cloth, [0.084, 0.054, 0.022], 0.01, offset, -0.001, -0.05);
    patch(leather, [0.086, 0.021, 0.045], 0.01, 0, 0.009, -0.008);
    patch(cloth, [0.069, 0.004, 0.018], 0.002, 0, 0.02, -0.007).rotation.y = 0.08;
    patch(binding, [0.087, 0.022, 0.036], 0.01, 0, 0.012, 0.031);
    for (const [base] of hand.fingers) {
      const { x, z } = base.position;
      patch(leather, [0.021, 0.019, 0.037], 0.009, x, 0.016, z - 0.015).rotation.x = -0.19;
    }
    patch(suede, [0.072, 0.009, 0.066], 0.004, 0, -0.013, 0.013);
    mergeStaticMeshes(trim, { direct: true });
  }

  const { fingers, thumb } = knifeHand;
  // 四指从小指到食指，指根沿柄排开。拇指从虎口绕到主柄近侧。
  thumb[0].position.set(0.032, -0.007, -0.004);
  thumb[0].scale.set(1.12, 1.12, 1.06);
  thumb[1].name = 'butterfly-thumb';
  const spread = [-0.12, -0.045, 0.025, 0.045];
  const pads = new THREE.Group();
  knifeHand.group.add(pads);
  function pad(mat, x, y, z, w, h, d) {
    const m = viewMesh(new THREE.SphereGeometry(1, 14, 10), mat);
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
    pads.add(m);
    return m;
  }
  // 虎口、掌缘和腕带在张手时也要连接到指根。
  pad(suede, 0.024, -0.012, -0.011, 0.021, 0.014, 0.032).rotation.y = 0.45;
  pad(suede, -0.025, -0.012, -0.004, 0.017, 0.007, 0.036);
  for (const [base] of fingers) {
    base.scale.set(1.1, 1.08, 1.04);
    pad(suede, base.position.x, 0.001, base.position.z, 0.011, 0.014, 0.018);
  }
  // 指腹在翻掌挥刀时朝向镜头，沿用现有的指节网格。
  for (const joints of [...fingers, thumb]) {
    for (const joint of joints.slice(1)) {
      for (const mesh of joint.children) if (mesh.isMesh) mesh.material = suede;
    }
  }
  mergeStaticMeshes(pads, { direct: true });
  function animate(pose = idle) {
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
        base.position.y = -0.005 + 0.015 * close;
        base.position.z = 0.025 + 0.019 * close;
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
    thumb[0].rotation.set(1.75 - 0.49 * pose.thumb + 0.45 * reach,
      0.41 - 0.39 * pose.thumb + 0.98 * reach - 0.55 * turn, 0);
    thumb[1].rotation.set(-1.12 + 0.76 * reach + 0.34 * turn,
      -0.15 + 0.12 * pose.thumb + 0.28 * reach - 0.14 * turn, 0);

    const pull = pose.withdraw;
    offHand.pose({ curl: 0.26 + pull * 0.29, index: 0.12 + pull * 0.36, thumbCurl: 0.14 + pull * 0.42 });
    offHand.fingers.forEach(([base], i) => {
      base.rotation.y = (1.5 - i) * 0.085 * (1 - pull);
    });
  }
  animate();
  return { knifeView, knifeHand, knifeArm, knifeOff, animate };
}
