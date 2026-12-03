// 暗道西侧楼 ↔ 斜坡北侧新楼之间的天桥。桥面 +5.6，横跨新修的暗道→中路缓坡，桥下净空约 4 米。
// 只做构件与碰撞，地形数据在 layout 的 T_BRIDGE。
import { T_BRIDGE } from '../layout.js';

export function buildTunnelBridge(ctx) {
  const { kit, box, volume, solid } = ctx;
  const { x0, x1, z0, z1, top, thick } = T_BRIDGE;
  const cz = (z0 + z1) / 2;
  const span = z1 - z0;

  // 桥面板 + 桥面石板。桥面不登记可站平台：两侧楼顶都上不去，桥本身只是造型，
  // 登记成平台会在死格扫描里留下一片够不到也出不去的格子。
  volume(x0, x1, top - thick, top, z0, z1, kit.mass);
  volume(x0 + 0.06, x1 - 0.06, top, top + 0.05, z0 + 0.06, z1 - 0.06, kit.cobble);

  // 两侧矮栏：栏身 + 压顶，只在桥面高度挡人
  for (const zc of [z0 + 0.2, z1 - 0.2]) {
    volume(x0, x1, top, top + 0.85, zc - 0.14, zc + 0.14, kit.ochre);
    volume(x0 - 0.04, x1 + 0.04, top + 0.85, top + 0.98, zc - 0.2, zc + 0.2, kit.mass);
    solid(x0, x1, zc - 0.14, zc + 0.14, top, top + 0.98);
  }

  // 两端挑出的石托，压在两侧楼墙上，让桥看起来是搭过去的
  box(0.6, 0.36, span - 0.6, kit.stone, x0 + 0.3, top - thick - 0.18, cz);
  box(0.6, 0.36, span - 0.6, kit.stone, x1 - 0.3, top - thick - 0.18, cz);

  // 桥底面腰线
  box(x1 - x0 + 0.08, 0.22, 0.34, kit.stone, (x0 + x1) / 2, top - thick - 0.11, cz);
}
