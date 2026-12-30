# 3dmodel

用 Three.js 写的四个场景项目。几何体、贴图和角色都在运行时生成，从同一个首页进入。

## 运行

```bash
npm install
npm run dev
```

运行后在浏览器打开终端显示的本地地址。生产构建与本地预览使用以下命令。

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

四个场景均支持 WASD 相对镜头移动、方向键按世界方向移动、Shift 加速和空格跳跃。

- **视角与设置**　炙热沙城自由跑图、核子危机和荒漠迷城两种模式都可按 `V` 切换视角。第三人称可拖拽旋转、滚轮缩放。三张地图右上角的「设置」可调移动速度、灵敏度、第一人称视野和性能模式。炙热沙城 5v5 与荒漠迷城另有音效开关。
- **武器**　荒漠迷城第一人称、炙热沙城 5v5 与信标测试场 3v3 可用武器。左键开火或轻击，持刀时右键重击，`R` 换弹，`F` 检视。按 `B` 后点击或按 `1–7` 选型号。面板关闭时 `1`、`2`、`3` 切换已装备的步枪、手枪和刀具。
- **攻守对战**　炙热沙城 5v5 与信标测试场固定第一人称。长按 `E` 安放或拆除。5v5 和 3v3 中阵亡后自动观战本队存活队员，按 `E` 接管。信标测试场单人模式放置后按 `T` 接管守方，详见[测试场说明](doc/architecture.md#信标测试场)。

炙热沙城默认进入 5v5。用 `?mode=free` 自由跑图，或用 `?spawn=lane` 等参数直接在指定点位跑图，完整列表见 [炙热沙城文档](doc/dust2.md#出生点与镜头)。核子危机可用 `?spawn=t` 等参数，缺省匪家，完整列表见 [核子危机文档](doc/nuke.md#出生点)。荒漠迷城直达地址默认自由跑图，`?mode=game` 进入游戏模式，按 G 开始第 1 波，详见 [荒漠迷城文档](doc/bazaar.md)。

四个场景均可加 `?stats` 查看性能面板，已有查询参数时追加 `&stats`。已记录的基线、分辨率及阴影对照见 [perf/baseline.md](perf/baseline.md)。

`npm test` 运行自动化测试。启动生产预览后，另开终端运行 `npm run perf` 可采样四个场景。浏览器未被自动识别时，用环境变量 `CHROME` 指定 Chrome 或 Edge 可执行文件。

## 目录

```text
index.html           场景目录
src/shared/          共享角色、贴图、视角、武器、战斗、回合规则、设置和性能面板
src/scenes/dust2/    炙热沙城
src/scenes/nuke/     核子危机
src/scenes/bazaar/   荒漠迷城
src/scenes/defuse-lab/  信标测试场
doc/                 实现说明
perf/                性能记录
AGENTS.md            开发规范与文档检索
```

实现细节见 [doc/README.md](doc/README.md)。代理改代码前先看 [AGENTS.md](AGENTS.md)。
