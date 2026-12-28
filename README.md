# 3dmodel

用 Three.js 写的四个场景项目。几何体、贴图和角色都在运行时生成，从同一个首页进入。

## 运行

```bash
npm install
npm run dev
```

开发服务器打开根目录首页。生产构建与本地预览：

```bash
npm run build
npm run preview
```

## 场景

| 场景 | 地址 | 说明 |
| --- | --- | --- |
| 炙热沙城（Dust2） | `/src/scenes/dust2/` | 5v5 人机爆破对战、全图雷达和自由跑图 |
| 核子危机 | `/src/scenes/nuke/` | 核电站跑图，A 在上、B 在下，可选出生点 |
| 荒漠迷城 | `/src/scenes/bazaar/` | 可探索旧街区，首页提供自由跑图和波次防守两种模式 |
| 信标测试场 | `/src/scenes/defuse-lab/` | A、B 双包点，支持单人测试和 3v3 对战 |

四个场景均从同一个首页进入，都支持 WASD 相对镜头移动、方向键固定方向移动、Shift 加速和空格跳跃。信标测试场和炙热沙城 5v5 固定第一人称，对战时阵亡后自动观战本队存活队员，按 E 接管。荒漠迷城第一人称、炙热沙城 5v5 与信标测试场 3v3 均可左键开火，`B` 选武器，`1`/`2`/`3` 切换已装备的步枪、手枪、刀具，`R` 换弹，`F` 检视当前武器。炙热沙城自由跑图、核子危机和荒漠迷城可按 V 切换第一人称和第三人称，第三人称可拖拽旋转镜头和滚轮缩放，右上角「设置」可调移动速度、第一人称鼠标灵敏度和视野。炙热沙城 5v5 和荒漠迷城的设置另有音效开关。

炙热沙城可用 `?spawn=lane` 等参数切换出生点，完整列表见 [炙热沙城文档](doc/dust2.md#出生点与镜头)。核子危机可用 `?spawn=t` 等参数，缺省匪家，完整列表见 [核子危机文档](doc/nuke.md#出生点)。荒漠迷城游戏模式按 G 开始第 1 波，详见 [荒漠迷城文档](doc/bazaar.md)。

四个场景均可加 `?stats` 查看性能面板。已记录的基线、分辨率及阴影对照见 [perf/baseline.md](perf/baseline.md)。

`npm test` 运行自动化测试。启动生产预览后，另开终端运行 `npm run perf` 可采样四个场景。浏览器未被自动识别时，用环境变量 `CHROME` 指定 Chrome 或 Edge 可执行文件。

## 目录

```text
index.html           场景目录
src/shared/          共享角色、贴图、视角、设置和性能面板
src/scenes/dust2/    炙热沙城
src/scenes/nuke/     核子危机
src/scenes/bazaar/   荒漠迷城
src/scenes/defuse-lab/  信标测试场
doc/                 实现说明
perf/                性能记录
AGENTS.md            开发规范与文档检索
```

实现细节见 [doc/README.md](doc/README.md)。代理改代码前先看 [AGENTS.md](AGENTS.md)。
