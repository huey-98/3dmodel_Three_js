# AGENTS.md

本文件是代理在本仓库里动手前的入口。行为以当前代码为准；`doc/` 是按代码整理的说明。代码和文档不一致时，先相信代码，改完后同步对应文档。

## 子代理模型选择

- 分配子任务时，优先使用 GPT-6 Luna（`gpt-6-luna`）。
- 子任务需要操作浏览器或电脑界面时，使用 GPT-6.1 Terra（`gpt-6.1-terra`）。

## 先查哪份文档

按任务打开一份，不必通读全部。

| 要做的事 | 打开 |
| --- | --- |
| 确认项目是什么、怎么运行、四个场景各做什么 | [doc/overview.md](doc/overview.md) |
| 改目录结构、Vite 入口、渲染器、键位、碰撞或角色动画接口 | [doc/architecture.md](doc/architecture.md) |
| 改共享角色、贴图助手、第一人称、武器、波次战斗、游玩设置或性能面板 | [doc/shared.md](doc/shared.md) |
| 改荒漠迷城的街区、贴图、碰撞、棚内镜头、CT 干员或武器 | [doc/bazaar.md](doc/bazaar.md) |
| 改炙热沙城的地图、出生点、5v5 爆破、寻路、雷达或 HUD | [doc/dust2.md](doc/dust2.md) |
| 改核子危机的楼层、路线、出生点或点位 HUD | [doc/nuke.md](doc/nuke.md) |
| 改信标测试场的路线、单人测试、3v3 或接管 | [doc/architecture.md](doc/architecture.md#信标测试场) |
| 改信标与爆破共用的回合规则 | [doc/shared.md](doc/shared.md#回合规则-defuse) |
| 看文档目录 | [doc/README.md](doc/README.md) |

场景之间不互相引用。改某个场景时只读该场景文档和它用到的共享模块；修改跨场景的共享接口时，同时看 [doc/shared.md](doc/shared.md) 和调用方。

## 仓库分层

```
README.md          给人看的项目说明
AGENTS.md          本文件：规范与文档检索
doc/               按模块展开的实现说明
plans/             修改计划、历史改造与验收记录
index.html         场景目录页
src/shared/        跨场景代码
src/scenes/<name>/ 单个场景的页面和逻辑（内部可再分子文件夹拆分模块，子文件夹不放 index.html）
```

## 开发规范

规范来自现有实现。新代码沿用这些约定，而不是另起一套框架或资源管线。

### 语言与依赖

- 使用 JavaScript ESM（`package.json` 的 `"type": "module"`）。不引入 TypeScript、UI 框架或状态库。
- 运行时依赖保持为 `three`。新增 npm 包前先确认现有 Three.js API 做不到。
- import 写明 `.js` 后缀。共享代码用别名：`import { createPerfStats } from '@shared/perfStats.js'`。`@shared` 由 `vite.config.js` 和 `jsconfig.json` 一起指向 `src/shared`。
- 场景只 import 自己的模块和 `@shared`。`bazaar`、`dust2`、`nuke` 与 `defuse-lab` 不互相引用。

### 场景怎么加

1. 在 `src/scenes/<name>/` 放 `index.html` 和 `main.js`。页面用 `<script type="module" src="./main.js">`。
2. `vite.config.js` 的 `sceneInputs()` 会扫描一级子目录里的 `index.html`，构建入口不用手改。
3. 根目录 `index.html` 的卡片链接要手写，地址形如 `/src/scenes/<name>/`。
4. 可交互页面右上角放「返回目录」，链到 `/`。界面文案用中文，字体 `"Microsoft YaHei", sans-serif`。

### 画面怎么做

- 几何体、角色和贴图在运行时用代码生成。用 `CanvasTexture`，并设置 `THREE.SRGBColorSpace`。不加载 glTF，不新增 `public/` 模型目录。
- 渲染器用 `playSettings.js` 的 `createSceneRenderer(exposure)` 创建（四个场景统一调用，显式传入 MSAA 设置）：`PCFShadowMap`、`ACESFilmicToneMapping`。默认画质：MSAA 开，彩色缓冲上限 2，再乘 `INTERNAL_PIXEL_SCALE` 0.78（实际 `min(devicePixelRatio, 2) * 0.78`，`createPerfStats` 包住实例 `setPixelRatio` 实现）。1280×720 视口、DPR 1.5 时绘制缓冲约 1497×842，CSS 画布仍铺满窗口。阴影贴图 pass 默认关（`SHADOW_MAP_DEFAULT = false`，场景不再写 `shadowMap.enabled = true`，也不配置阴影相机和静态代理）：静态世界已合批成无光照 MeshBasic + 烘焙自发光，地面不接收阴影，开着只有成本没有可见收益。设置面板的「性能模式」是弱设备的退路，默认关；打开后像素比上限降到 1（不再叠乘 0.78），并在刷新后关掉 MSAA。保持性能模式默认关、MSAA 默认开。静态世界在组装后走 `bakeStaticWorld()`，不要为了加几块静态盒子关掉合批。
- 角色移动步长夹到最多 `0.05` 秒。信标测试场的回合倒计时按实际经过时间推进。`resize` 时更新相机宽高比和 `renderer.setSize`。
- 单位按米，Y 轴向上。角色局部 +Z 是正面；按移动方向设置朝向时用 `rotation.y = atan2(move.x, move.z)`。

### 操作与碰撞

可走动场景沿用同一套输入。速度、重力和角色半径见 [doc/architecture.md](doc/architecture.md)。

- WASD 相对相机，方向键是世界方向且优先于 WASD。
- Shift 加速，空格跳跃。方向键和空格要 `preventDefault`。窗口失焦时清空按键。
- 水平碰撞是 AABB：`{ minX, maxX, minZ, maxZ }`。先试整步，受阻后按 X、Z 顺序滑动。荒漠迷城玩家沿 X 移动成功后跳过 Z。
- 高度单独计算。荒漠迷城的地面与可站平台见 [doc/bazaar.md](doc/bazaar.md)，炙热沙城的楼板、楼梯和坡道见 [doc/dust2.md](doc/dust2.md)，核子危机的楼层、路线和出生点见 [doc/nuke.md](doc/nuke.md)。信标测试场用 `arena.js` 的平地与障碍物。

### 角色

`createCsT()` 的 `update(dt, moving = false)` 处理待机与行走动画。修改共享接口时同时检查炙热沙城自由跑图与核子危机的玩家、炙热沙城 5v5 双方队员，以及荒漠迷城波次敌人的调用。荒漠迷城的玩家角色由本地 `createCtOperator()` 提供。

### 改完代码之后

- 行为有变化时，更新上表里对应的 `doc/*.md`，让文档继续描述当前代码。
- 只写已经实现的行为。计划中的功能放在仓库根目录 `plans/`，不要写进 `doc/`。
