# 详细文档

给人看的项目说明在根目录 [README.md](../README.md)。代理检索文档和开发规范在根目录 [AGENTS.md](../AGENTS.md)。

本目录只记录当前代码已经实现的行为。仓库根目录 `plans/` 存放计划和历史改造记录，按文件标注的阶段阅读。性能采样方式与历次结果见 [perf/baseline.md](../perf/baseline.md)。

| 文档 | 作用 |
| --- | --- |
| [overview.md](./overview.md) | 项目概述、运行方式、四个场景的差异、坐标与朝向 |
| [architecture.md](./architecture.md) | 目录、Vite 多页入口、渲染器、图集合批、键位、碰撞、角色动画接口与[信标测试场](./architecture.md#信标测试场) |
| [shared.md](./shared.md) | 共享角色、贴图与图集、射线、波次战斗、回合规则、第一人称武器、设置与性能面板 |
| [bazaar.md](./bazaar.md) | 荒漠迷城：场地布局、材质、碰撞、棚内镜头、CT 干员、武器与波次防守 |
| [dust2.md](./dust2.md) | 炙热沙城：5v5 爆破、机器人寻路、雷达、地图、物理与出生点 |
| [nuke.md](./nuke.md) | 核子危机：楼层、路线、出生点和点位 HUD |
