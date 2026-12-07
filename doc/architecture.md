# 架构

## 目录

```text
README.md                  项目说明
AGENTS.md                  开发规范与文档检索
doc/                       按模块展开的实现说明
perf/baseline.md           历史性能记录
index.html                 场景目录页
vite.config.js             多页入口、@shared 别名
jsconfig.json              编辑器路径映射，与别名一致
src/shared/
  canvasTex.js             共用的 CanvasTexture 助手
  csT.js                   公共角色与动画
  firstPerson.js           第一人称切换、鼠标转向和准星
  playSettings.js          移动速度、鼠标灵敏度、第一人称视野、性能模式、阴影贴图说明和音效开关
  perfStats.js             ?stats 性能面板
  mergeStaticMeshes.js     静态网格合批与阴影代理
  atlasMerge.js            2D 图集合批、角色/树冠蒙皮
  bakePointLights.js       把 PointLight 打进图集顶点自发光后移除
  worldTrace.js            只查地图几何的射线助手
  shotResult.js            一次开火的 miss / wall / enemy 三态结算
  combat/                  波次防守：状态机、敌人、波次队列、特效、音效、HUD
  defuse/                  信标回合规则：时钟、交互进度、回合结算与比分
  weapons/                 第一人称武器：状态机、常量、近景枪模、特效、音效、HUD
src/scenes/bazaar/
  main.js                  页面入口：模式、玩家、镜头、输入和碰撞
  constants.js             MAP_SCALE = 1.5，由 world.js 重新导出
  world.js / world/        街区组装入口及分节（含 chunkBaked.js）
  materials.js / materials/ 程序化贴图与材质包
  physics.js               AABB 碰撞、地面高度与视线检测
  combatProfile.js         本图的出生点、阳台点位与每波编排
  combatAdapter.js         把本图物理与地图射线包成战斗可用的 arena
  operator.js              CT 玩家角色
src/scenes/dust2/
  main.js                  页面入口：出生点、输入、碰撞、镜头和点位 HUD
  constants.js             步行、跳跃、半径等移动常数
  layout.js                楼板、楼梯、坡道、墙体、房间、出生点和区域数据
  physics.js               AABB 碰撞、脚底感知地面高度、区域与镜头射线
  materials.js             贴图与材质包
  world.js / world/        世界组装入口及分节
src/scenes/nuke/
  main.js                  页面入口：出生点、输入、碰撞、镜头和点位 HUD
  constants.js             与炙热沙城相同的移动常数，另有爬梯速度
  layout.js                楼板、爬梯、密道楼梯、斜坡、墙体、房间、出生点和区域数据
  physics.js               AABB 碰撞、脚底感知地面高度、区域与镜头射线
  materials.js             贴图与材质包
  world.js / world/        世界组装入口及分节
  postBake.js              远景 atlas:basic| 按 48 米再切；点光烘焙走共享模块
src/scenes/defuse-lab/
  index.html / style.css   独立测试页及响应式回合 HUD
  main.js                  渲染、规则时钟、模式/阵营选择、鼠标锁定和 HUD 接线
  arena.js / player.js     平地灰盒场地、碰撞与第一人称控制
  combat.js                1v1 机器人、HP、射击命中与命中反馈
```

场景各有独立的 HTML 页面和 `main.js`，互不导入。共享代码从 `@shared/...` 导入。

`src/shared` 不导入任何场景，`combat/` 与 `weapons/` 也不互相导入：战斗与武器的接线由场景入口完成。地图只通过 `arena`（地面、移动、地图射线、重力、越界）和 `profile`（出生点与每波编排）进入战斗；武器只通过 `traceWorld` 或一个可选的 `onShot` 回调拿到命中结果。因此纯跑图页面不会加载战斗或武器模块。模块间的相对路径在 `src/shared` 内部直接写 `../xxx.js`，这样 Node 里跑 `node --test` 时不必解析 Vite 别名。

## 构建

`vite.config.js` 把 `@shared` 指向 `src/shared`；`jsconfig.json` 提供相同的编辑器路径映射。`sceneInputs()` 固定收录根目录 `index.html`，再扫描 `src/scenes/` 的一级子目录并收录其中的 `index.html`。当前生成首页、三个跑图场景和信标测试场五个独立页面。首页列出全部四个场景；信标测试场卡片先选择单人测试或 1v1 攻守。四个场景页面的右上角都有「返回目录」。

## 渲染约定

三个跑图场景都使用 `WebGLRenderer`，阴影类型为 `PCFShadowMap`，色调映射为 `ACESFilmicToneMapping`。主光是半球光加一盏投影定向光；炙热沙城和荒漠迷城另有一盏不投影的补光定向光。场景入口仍写 `antialias: true`、`shadowMap.enabled = true`、2048 阴影贴图和 `min(devicePixelRatio, 2)`；`playSettings.js` 默认保留 MSAA，`createPerfStats()` / `attachPixelRatioCap()` 把 `shadowMap.enabled` 关掉。`enableShadowProxyOn()` 仍把贴图收到 512×512 并收紧正交阴影相机（代理网格还在，pass 不画）。默认彩色缓冲上限 2，实际是 `min(devicePixelRatio, 2)`（1280×720 视口、DPR 1.5 时绘制缓冲 1920×1080）。设置里的「性能模式」默认关，打开后上限降到 1，并在下次刷新时关掉 MSAA。设置面板另有一条「阴影贴图：关」说明，没有开关。贴图运行时用 `CanvasTexture` 绘制，颜色贴图使用 `SRGBColorSpace`。帧间隔 `dt` 的上限为 0.05 秒；窗口 `resize` 时更新相机宽高比和渲染尺寸。

世界组装完成后调用 `bakeStaticWorld()`：先把原来会投影的几何合成第 1 层上的阴影代理（树冠和篷布按静止姿态打进代理），再把不同贴图打进一张 2D 图集，按管线合并彩色网格。静态不透明切块用无光照 MeshBasic；镂空、半透明和蒙皮保持 Standard，仍可收阴影。MeshBasic 片元在采样图集后把 `atlasEmissive` 加进漫反射（Three 的 MeshBasic 没有 `emissiveMap`），所以灯具自发光和 `bakePointLightsIntoAtlas()` 打进去的室内补光能显示。图集采样走 `textureGrad`，梯度取自未取模的 UV：`fract` 在每格边界跳变，隐式导数会让 mip 掉到最粗一级，接缝发糊并随视角闪烁。图集贴图 `anisotropy = 8`，否则掠射角的墙面和地面沿视线方向会被糊成条纹。标准材质仍走 `totalEmissiveRadiance = vAtlasEmissive`。核子危机和炙热沙城在合批后调用 `bakePointLightsIntoAtlas()`，把点光累加进顶点自发光再从场景移除；荒漠迷城用灯片顶点自发光，不再挂 `PointLight`。不透明管线（`std|opaque` 转成的 MeshBasic，以及远景 `basic|opaque`）再按 24 米 XZ 切块，让视锥裁掉屏幕外的几何；大面只对 `std|opaque` 细分。核子危机随后只把远景 `atlas:basic|` 再按 48 米切开，厂区 24 米块和阴影代理不再切。荒漠迷城再按未缩放局部 X=18 把静态图集网格和阴影代理切成东西两块（篷布/布帘不切）。炙热沙城的棕榈树冠标 `noMerge`，两棵合成一张网格后由顶点着色器摆动；共享的 `bakePalmBones` 仍会把未跳过的树冠打成蒙皮网格。篷布和布帘仍逐顶点摆动，但打进同一张图集网格。主相机仍只看第 0 层；定向光的阴影相机同时看第 0 层（角色）和第 1 层（静态世界）。默认开 MSAA。彩色缓冲默认上限 2，实际 `min(devicePixelRatio, 2)`。阴影贴图 pass 默认关。碰撞仍用 AABB，不读这些合并后的网格。

## 性能面板

场景地址加 `?stats`（例如 `/src/scenes/dust2/?stats`）会开启左上角的性能面板，标题对应 `dust2`、`nuke`、`bazaar-free`、`bazaar-game` 或 `defuse-lab`。面板统计帧率、帧时间、JS 耗时、绘制调用、几何体、贴图与绘制缓冲尺寸。一帧内的多次 `render` 都计入同一帧；完整接口见 [shared.md](./shared.md)，已记录的基线和性能对照见 [perf/baseline.md](../perf/baseline.md)。

## 输入约定

| 输入 | 行为 |
| --- | --- |
| WASD | 相对当前相机朝向移动。W 朝屏幕里走 |
| 方向键 | 固定世界方向（右 +X，下 +Z），优先于 WASD |
| Shift | 加速。荒漠迷城基准步行 3.6、加速 7；炙热沙城与核子危机基准步行 3.8、加速 7.2 |
| 空格 | 起跳。三个场景的起跳速度均为 8.6，重力加速度为 24 |
| V | 在第一人称和第三人称之间切换 |
| 鼠标拖拽 / 滚轮 | 第三人称旋转或缩放轨道相机 |

方向键和空格调用 `preventDefault`，窗口失焦时清空按键。右上角设置可把移动速度调到 50%–250%、第一人称鼠标灵敏度调到 25%–300%、第一人称视野调到 70°–110°（默认 90°），以及「性能模式」（默认关，走完整画质 `min(devicePixelRatio, 2)`；打开后像素比上限 1，刷新后关掉 MSAA）。面板注明阴影贴图已关、不可开。第三人称视野不变。音效开关只在荒漠迷城显示，默认关闭；炙热沙城与核子危机隐藏这项。三个场景共用 `localStorage` 键 `3dmodel.playSettings`。

第三人称每帧把轨道目标设到角色附近，相机跟着平移。荒漠迷城关闭轨道平移；炙热沙城与核子危机未关闭，但跟随逻辑会重新把目标设到角色附近。三个场景都只对已登记的房间执行第三人称相机裁剪，具体规则见各场景文档。

第一人称由 `createFirstPersonView()` 实现：进入时隐藏角色、显示准星，请求指针锁定，并把相机置于眼位。按 Esc 只释放鼠标，点击画面可再次锁定；按 V 退出并恢复轨道镜头。角色身体跟随水平视线转向，包括跳跃时。荒漠迷城另有场景专属的控制和波次界面，见 [bazaar.md](./bazaar.md)。

## 信标测试场

独立页面 `/src/scenes/defuse-lab/` 使用专用第一人称控制、平地灰盒场景与程序生成的抽象信标，不共享现有地图。1v1 复用 `src/shared/weapons/createCarbine.js` 的第一人称枪械、弹药、近景枪模、枪口特效、提示音和 HUD；单人测试不显示枪。渲染器使用 PCF 阴影类型（不启用阴影贴图）、ACES 色调映射和默认 DPR 上限 2；移动的帧间隔上限是 0.05 秒，规则时钟另按实际经过时间推进。

页面有两种模式：**单人测试**（默认，无 AI）和 **1v1 对战**。首页卡片提供单人、1v1 攻方、1v1 守方三个入口，对应 `?mode=solo`、`?mode=1v1&side=attack`、`?mode=1v1&side=defense`；页面内的模式/阵营选择在首次开始、回合结束和解锁时可见，对局进行中禁用。切换模式或阵营会重建规则实例、清零比分并重置双方 HP 和位置。

单人测试：开局后 45 秒内，攻方须在标记区着地并长按 E 3 秒。放置后进入 20 秒的信标倒计时；T（锁定鼠标时）和「接管防守方」按钮（解锁时）仅供此阶段且作为攻方时使用。接管立即传送到守方出生点，不改变信标位置、剩余时间或比分。守方须在信标周围 1.65 米内着地并长按 E 5 秒。松开 E、失焦、切换页面可见性、释放鼠标、换边和重置都会清除长按及进度。仍锁定鼠标且页面有焦点时，帧间隔超过 0.5 秒只清除交互进度，不清除按键状态；持续按 E 会从下一次有效帧重新累计，移动仍按封顶的步长更新，回合时钟照常扣除全部时间。标记区或圆环以外、跳跃中也不能推进交互。回合结束后主动开始下一回合，仍从攻方出生点开始，先得 3 分结束比赛。

1v1 对战：`createDefuseRound({ combat: true })` 额外维护 `alive.attack/defense`，`eliminate(side)` 只在首次归零时结算；放置阶段攻方淘汰不结束回合，守方仍可解除，live 阶段任意一方淘汰由对方获胜，守方淘汰立即由攻方获胜。`takeDefense` 在对抗模式禁用，页面隐藏 T 和接管按钮。玩家只控制所选阵营，机器人由 `combat.js` 驱动，会走位、交战并按当前阶段放置或解除信标。玩家使用共享枪械：`createCarbine()` 负责左键开火、`1`/`2`/`3` 切枪、`R` 换弹、弹药和近景表现；它的 `onShot` 先推进规则时钟，再由 `combat.resolveShot()` 查询地图与机器人命中盒，返回 `miss` / `wall` / `enemy`，命中伤害按武器计。每回合和切换模式/阵营会补满弹药；单人测试不创建可见武器 HUD。每帧先用机器人上一份有效样本推进规则，再更新机器人本帧行动；命中或淘汰再通知规则，回合结束时统一清空输入并释放鼠标。HUD 显示双方 HP、当前阵营、命中反馈和弹药；测试场自己的生命面板替代共享枪械的通用生命面板。

玩家在 1v1 中阵亡时：守方阵亡立即结束回合；攻方在信标已放置后阵亡不结束回合，页面保持鼠标锁定并禁止移动、射击，机器人继续走位和解除，玩家可移动鼠标观战。不会为了进入观战主动释放鼠标锁，避免机器人因解锁而停住；玩家可手动按 Esc 解锁。解锁、失焦、切页或长帧会冻结机器人和双方交互进度，但真实回合计时继续。每回合结束可开始下一回合或重开比赛，先得 3 分者获胜。

## 碰撞与高度

水平碰撞使用 AABB `{ minX, maxX, minZ, maxZ }`，角色半径为荒漠迷城 `0.32 × 0.9`、炙热沙城与核子危机 `0.34`。移动先试完整位移，被挡再按轴滑动。荒漠迷城先试 X，成功后不再试 Z；炙热沙城与核子危机试完 X 仍以更新后的位置继续试 Z。

脚底高度分开计算。荒漠迷城默认地面高度为 0，平台顶面只有在脚底够得到时才可站立，板底高于膝盖的悬空平台允许从下方穿过。炙热沙城的楼板、楼梯和坡道各自登记平台；部分障碍只在指定高度段挡人，避免低层通道与上层互相阻挡。核子危机的移动常数与炙热沙城相同，楼层见 [nuke.md](./nuke.md)。详见 [bazaar.md](./bazaar.md)、[dust2.md](./dust2.md) 和 [nuke.md](./nuke.md)。

## 角色动画

荒漠迷城的玩家使用场景内的 `createCtOperator()`。游戏模式的非玩家角色，以及炙热沙城和核子危机的玩家，共用 `createCsT()`。场景通过 `update(dt, moving)` 驱动待机或行走动画，见 [shared.md](./shared.md)。
