# 项目概述

`3dmodel` 是纯前端的 Three.js 场景项目。没有后端或外部模型文件，几何体、贴图和角色都在浏览器里生成。炙热沙城、核子危机和荒漠迷城共用 `three`，从根目录首页进入，各自可返回首页。

版本 `0.1.0`，`"type": "module"`。运行时依赖是 `three`（`^0.187.0`），开发依赖是 `vite`（`^8.3.8`）。

## 运行

```bash
npm install
npm run dev
```

开发服务器打开根目录 `index.html`，标题为「3D 场景」。三个入口：

| 卡片 | 开发地址 | 说明 |
| --- | --- | --- |
| 炙热沙城（Dust2） | `/src/scenes/dust2/` | 多层跑图，可按点位出生 |
| 核子危机 | `/src/scenes/nuke/` | 核电站跑图，A 在上、B 在下，可按点位出生 |
| 荒漠迷城 | `/src/scenes/bazaar/` | 旧街区，可选自由跑图或波次防守 |

生产构建与本地预览：

```bash
npm run build
npm run preview
```

`vite.config.js` 自动发现 `src/scenes/<name>/index.html`。三个场景和首页都是独立的构建入口。

## 场景在做什么

**炙热沙城**是 Dust2 多层跑图场景，底部 HUD 随位置显示点位名。`?spawn=` 可选择 15 个出生点（含 `lane` 即 A 通道，以及 `yard`、`adoor`）。详见 [dust2.md](./dust2.md)。

**核子危机**是 CS2 核电站跑图。A 在上层，B 在下层，外场连接西侧匪家和东侧警家。没有下包、枪械或敌人。`?spawn=` 缺省匪家。详见 [nuke.md](./nuke.md)。

**荒漠迷城**是围绕绿篷搭建的旧街区，包含可进入的小卖部、带顶通道和室外高台。从首页进入时可选择**自由跑图**或**游戏模式**，两种模式共用同一街区。详见 [bazaar.md](./bazaar.md)。

任一场景地址后加 `?stats` 可开启性能面板，见 [architecture.md](./architecture.md)。默认是完整画质：MSAA 开、彩色缓冲按 `min(devicePixelRatio, 2)`、静态世界走 MeshBasic 图集加烘焙自发光；阴影贴图 pass 关（静态世界已烘焙，开着没有可见收益）。设置里的「性能模式」默认关，弱设备才手动打开。已记录的基线和性能对照见 [perf/baseline.md](../perf/baseline.md)。

## 单位与朝向

场景单位按米使用，Y 轴向上。角色正面是局部 +Z；面向移动方向时，`rotation.y = atan2(move.x, move.z)`。
