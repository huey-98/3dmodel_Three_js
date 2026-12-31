# 架构

## 目录

```text
README.md                  项目说明
AGENTS.md                  开发规范与文档检索
doc/                       按模块展开的实现说明
plans/                     改造计划与历史验收记录
perf/baseline.md           采样方式与历史性能记录
scripts/                   性能采样与武器截图脚本
tests/                     Node 测试、辅助模块和浏览器测试页
preview-weapons.html       开发用武器预览页，脚本为 preview-weapons.js
index.html                 场景目录页
vite.config.js             多页入口、@shared 别名
jsconfig.json              编辑器路径映射，与别名一致
src/shared/
  canvasTex.js             共用的 CanvasTexture 助手
  csT.js                   公共角色与动画
  firstPerson.js           第一人称切换、鼠标转向和准星
  playSettings.js          移动速度、鼠标灵敏度、第一人称视野、性能模式、阴影贴图说明和音效开关
  fastOutputEncode.js      sRGB 输出编码近似
  perfStats.js             ?stats 性能面板
  mergeStaticMeshes.js     静态网格合批与阴影代理
  hideInternalFaces.js     轴对齐盒子丢掉埋住的内面（炙热沙城与核子危机组装时调用）
  atlasOcclusion.js        包围盒采样遮挡算法，仅用于对照测试
  atlasMerge.js            2D 图集合批、角色/树冠蒙皮
  bakePointLights.js       把 PointLight 打进图集顶点自发光后移除
  worldTrace.js            只查地图几何的射线助手
  shotResult.js            一次开火的 miss / wall / enemy 三态结算
  combat/                  波次防守：状态机、敌人、波次队列、特效、音效、HUD
  defuse/                  信标测试场与炙热沙城共用的回合时钟、交互与计分
  weapons/                 第一人称武器：状态机、常量、近景枪模、特效、音效、HUD
src/scenes/bazaar/
  main.js                  页面入口：模式、玩家、镜头、输入和碰撞
  constants.js             MAP_SCALE = 1.5，由 world.js 重新导出
  world.js / world/        街区组装入口及分节（含 chunkBaked.js）
  materials.js / materials/ 程序化贴图与材质包
  physics.js               AABB 碰撞、地面高度、房间判断与镜头裁剪
  combatProfile.js         本图的出生点、阳台点位与每波编排
  combatAdapter.js         把本图物理与地图射线包成战斗可用的 arena
  operator.js              CT 玩家角色
src/scenes/dust2/
  main.js / match.js       渲染、人物移动及镜头，5v5 回合、观战、接管与 HUD
  matchClock.js            对战时钟步长与长帧交互中断
  match.css                对战 HUD、菜单和雷达面板样式
  matchLayout.js / radar.js 对战出生点及包点、全图地形和队员/炸弹图标
  combat.js / combatMath.js 机器人任务、枪击；圆柱命中盒的纯函数
  navigation.js            多楼层寻路
  bomb.js / bombVisual.js  单炸弹规则、模型和爆炸视觉
  constants.js             步行、跳跃、半径等移动常数
  layout.js                楼板、楼梯、坡道、墙体、房间、出生点和区域数据
  physics.js               AABB 碰撞、脚底感知地面高度、区域与镜头射线
  materials.js             贴图与材质包
  world.js / world/        世界组装入口及分节（含 hideInternalFaces.js）
src/scenes/nuke/
  main.js                  页面入口：出生点、输入、碰撞、镜头和点位 HUD
  constants.js             与炙热沙城相同的移动常数，另有爬梯速度
  layout.js                楼板、爬梯、密道楼梯、斜坡、墙体、房间、出生点和区域数据
  physics.js               AABB 碰撞、脚底感知地面高度、区域与镜头射线
  materials.js             贴图与材质包
  world.js / world/        世界组装入口及分节（含 hideInternalFaces.js）
  postBake.js              可选的远景切块助手，当前组装未调用
src/scenes/defuse-lab/
  index.html / style.css   独立测试页及响应式回合 HUD
  main.js                  渲染、规则时钟、模式/阵营选择、鼠标锁定和 HUD 接线
  arena.js / player.js     双包点场地、碰撞、寻路与第一人称控制
  combat.js                3v3 队员状态、机器人决策、射击命中与接管
```

场景各有独立的 HTML 页面和 `main.js`，互不导入。共享代码从 `@shared/...` 导入。

`src/shared` 不导入任何场景，`combat/` 与 `weapons/` 也不互相导入：战斗与武器的接线由场景入口完成。荒漠迷城通过 `arena`（地面、移动、地图射线、重力、越界）和 `profile`（出生点与每波编排）接入共享波次防守。5v5 和 3v3 各用本场景的 `combat.js`，共用 [`createDefuseRound`](./shared.md#回合规则-defuse)。武器只通过 `traceWorld` 或一个可选的 `onShot` 回调拿到命中结果。核子危机不加载战斗或武器。荒漠迷城自由跑图仍加载 `createCarbine`，只在 `?mode=game` 时动态导入波次战斗。炙热沙城入口始终静态导入 `match.js`（因而会带上武器和对战模块），但仅在 5v5 时创建对战实例。显式 `mode=5v5` 优先，其余情况下有 `spawn` 参数或 `mode=free` 就进入自由跑图，否则进入 5v5。模块间的相对路径在 `src/shared` 内部直接写 `../xxx.js`，这样 Node 里跑 `node --test` 时不必解析 Vite 别名。

## 构建

`vite.config.js` 把 `@shared` 指向 `src/shared`；`jsconfig.json` 提供相同的编辑器路径映射。`sceneInputs()` 固定收录根目录 `index.html`，再扫描 `src/scenes/` 的一级子目录并收录其中的 `index.html`。当前生成首页、三个跑图场景和信标测试场五个独立页面。首页列出全部四个场景，信标测试场卡片可选单人测试或 3v3 攻守。四个场景页面的右上角都有「返回目录」。

`preview-weapons.html` 和 `tests/fixtures/combat-lifecycle.html` 都在场景目录以外，只能通过开发服务或单独提供的页面访问。`scripts/shot-weapons.mjs` 固定访问 `http://127.0.0.1:4173/preview-weapons.html`，需要在该端口运行开发服务（`npm run dev -- --port 4173`）。脚本写死了 Windows Chrome 路径。生产预览不包含这个页面。

## 渲染约定

四个场景共用 `createSceneRenderer()`，创建 `WebGLRenderer` 时显式传入 MSAA 设置，阴影类型为 `PCFShadowMap`，色调映射为 `ACESFilmicToneMapping`。输出 sRGB 编码采用 Chilliant 三次 sqrt 逼近。四个场景都使用半球光和定向光，炙热沙城和荒漠迷城另有一盏补光定向光。阴影贴图默认关闭，场景跳过阴影相机配置和静态代理生成。默认彩色缓冲上限 2，再乘 `INTERNAL_PIXEL_SCALE` 0.78，实际是 `min(devicePixelRatio, 2) * 0.78`（1280×720 视口、DPR 1.5 时绘制缓冲约 1497×842；CSS 画布仍按窗口铺满，呈现尺寸不变）。设置里的「性能模式」默认关，打开后上限降到 1（不再叠乘 0.78），并在下次刷新时关掉 MSAA。设置面板另有一条「阴影贴图：关」说明，没有开关。贴图运行时用 `CanvasTexture` 绘制，颜色贴图使用 `SRGBColorSpace`。移动步长 `dt` 的上限为 0.05 秒。信标测试场的规则时钟单独使用实际经过时间；窗口 `resize` 时更新相机宽高比和渲染尺寸。

世界组装完成后调用 `bakeStaticWorld()`，将贴图打进保留透明度的 2D 图集，按管线合并彩色网格。静态不透明切块用无光照 MeshBasic，并关掉 `toneMapped`（反照率已在 0–1，ACES 几乎看不出差别，但片元矩阵和 RRT 除法在 llvmpipe 上按像素要钱）；`std` 的镂空和半透明保持 Standard，`basic` 材质沿用 MeshBasic。蒙皮角色走 `std|opaque` FrontSide Standard，不再当镂空双面，避免背面和 `alphaTest` 多填一遍。角色仍走 ACES。MeshBasic 片元在采样图集后把 `atlasEmissive` 加进漫反射（Three 的 MeshBasic 没有 `emissiveMap`），所以灯具自发光和 `bakePointLightsIntoAtlas()` 打进去的室内补光能显示。图集格号在顶点取整，片元用 `texture()` 采样：已关 mip，不必再 `textureGrad` 和 `dFdx`。图集贴图不生成 mip，`minFilter` 是 `LinearFilter`，`anisotropy = 1`：只做 2×2 线性，避开 mip 链和各向异性在 llvmpipe 上的采样成本。标准材质仍走 `totalEmissiveRadiance = vAtlasEmissive`。核子危机和炙热沙城在合批后调用 `bakePointLightsIntoAtlas()`，把点光累加进顶点自发光再从场景移除；荒漠迷城用灯片顶点自发光，不再挂 `PointLight`。不透明管线（`std|opaque` 转成的 MeshBasic）默认再按 48 米 XZ 切块。炙热沙城改为 16 米，并沿 y=0 切开三角形（跨面切开），便于对较小的墙地块做视锥裁剪；已经按 4 米切过的大地面仍按三角形质心进格。核子危机仍按包围盒质心 Y=0 分成地面以上 / 以下。两个场景在首帧前完成地图组装，所有楼层的切块保持可见。Three.js 按视锥裁剪，墙地遮挡由深度测试处理。核子危机保留 `atlas:basic|` 远景的合批结果，未调用 `postBake.js` 的二次切块助手。荒漠迷城传入 `chunkSize: 0` 跳过默认分格，再按未缩放局部 X=18 把静态图集网格切成东西两块（篷布/布帘不切）。炙热沙城的棕榈树冠标 `noMerge`，两棵合成一张网格后由顶点着色器摆动；共享的 `bakePalmBones` 仍会把未跳过的树冠打成蒙皮网格。篷布和布帘仍逐顶点摆动，但打进同一张图集网格。主相机只看第 0 层。碰撞仍用 AABB，不读这些合并后的网格。

## 性能面板

场景地址加 `?stats`（例如 `/src/scenes/dust2/?stats`）会开启左上角的性能面板，标题对应 `dust2`、`nuke`、`bazaar-free`、`bazaar-game` 或 `defuse-lab`。面板统计帧率、帧时间、JS 耗时、绘制调用、几何体、贴图与绘制缓冲尺寸。一帧内的多次 `render` 都计入同一帧；完整接口见 [shared.md](./shared.md)，已记录的基线和性能对照见 [perf/baseline.md](../perf/baseline.md)。

## 输入约定

| 输入 | 行为 |
| --- | --- |
| WASD | 相对当前相机朝向移动。W 朝屏幕里走 |
| 方向键 | 固定世界方向（右 +X，下 +Z），优先于 WASD |
| Shift | 加速。荒漠迷城基准步行 3.6、加速 7；炙热沙城、核子危机与信标测试场基准步行 3.8、加速 7.2 |
| 空格 | 起跳。四个场景的起跳速度均为 8.6，重力加速度为 24 |
| V | 三个跑图场景及荒漠迷城游戏模式可切换第一、第三人称。炙热沙城 5v5 与信标测试场固定第一人称，按 V 无效 |
| B | 在可用武器的模式中打开武器选择面板，点击或按 1–7 装备。按 B 或 Esc 取消。面板关闭时按 1 / 2 / 3 切换步枪、手枪和刀具 |
| F | 检视当前武器。适用于荒漠迷城第一人称、炙热沙城 5v5 和信标测试场 3v3 中可操作武器时 |
| 左键 / 右键 / R | 枪械左键开火，R 换弹。持刀时左键轻击、右键重击 |
| E | 炙热沙城 5v5 和信标测试场长按操作目标。5v5、3v3 观战时按下接管队友 |
| G / T | 荒漠迷城游戏模式用 G 开始第一波。信标测试场单人放置信标后用 T 接管守方 |
| 鼠标拖拽 / 滚轮 | 第三人称旋转或缩放轨道相机 |

方向键和空格调用 `preventDefault`，窗口失焦时清空按键。三个跑图场景的右上角设置可把移动速度调到 50%–250%、第一人称鼠标灵敏度调到 25%–300%、第一人称视野调到 70°–110°（默认 90°），以及「性能模式」（默认关，走 `min(devicePixelRatio, 2) * 0.78`；打开后像素比上限 1，刷新后关掉 MSAA）。面板注明阴影贴图已关、不可开。第三人称视野不变。荒漠迷城和炙热沙城 5v5 对战提供音效开关，默认关闭。三个跑图场景共用 `localStorage` 键 `3dmodel.playSettings`。信标测试场只读取其中的性能模式，不显示设置面板。

第三人称每帧把轨道目标设到角色附近，相机跟着平移。荒漠迷城关闭轨道平移；炙热沙城与核子危机未关闭，但跟随逻辑会重新把目标设到角色附近。三个场景按已登记的房间边界裁剪第三人称镜头。核子危机在大厅和 Mini 屋顶还会单独检测主楼南墙，详见[核子危机的镜头与点位](./nuke.md#镜头与点位)。

第一人称由 `createFirstPersonView()` 实现。在允许切换的模式中按 V 进入时隐藏角色、显示准星并请求指针锁定，按 Esc 释放鼠标，点击画面可再次锁定。再按 V 恢复轨道镜头。角色身体跟随水平视线转向，包括跳跃时。炙热沙城 5v5 传入 `allowToggle: false` 与 `lockOnClick: false`，加载时就进入第一人称，通过对战菜单或对战中的画布点击锁定鼠标。测试场由自己的操作面板管理锁定和准星。荒漠迷城另有场景专属的控制和波次界面，见 [bazaar.md](./bazaar.md)。

## 信标测试场

`/src/scenes/defuse-lab/` 是平地双包点灰盒。A 点在北，B 点在南。T 在西侧集中出生，CT 在东侧集中出生，每队三个出生位。用地图寻路测量，到包点中心的可走距离 T 约 22.6–26.4 米、CT 约 21.1–25.0 米。同号出生位去同一包点时，CT 路程短约 1.3–1.6 米。

| 路线 | 走法 |
| --- | --- |
| 进攻 A 点 | 从 T 出生区到西侧分岔，沿绿色的 A 通向北，再穿西门进点 |
| 进攻 B 点 | 从 T 出生区到西侧分岔，沿蓝色的 B 通向南，再穿西门进点 |
| A、B 进攻副线 | 从西侧分岔顺金色箭头从两侧绕过掩体，穿中门进入中转，再按 A、B 路牌从内侧进点 |
| A ↔ B 转点 | 从包点内侧进入金色双向中转，绕过挡墙可到另一个点 |
| CT 回防 | 从东侧分岔沿紫色的 A、B 回防道，从包点东门进入。两条回防道也可经东侧分岔连通 |

西侧中门前的掩体挡住了 T 出生位与中转中央之间的站立视线。`arena.js` 的 `LAB_ROUTES` 登记通道中心线，用于绘制地面箭头和指定机器人进攻入口及防守站位。墙体、碰撞和寻路共用同一套障碍数据，可用 `findPath(from, to, radius)` 查询带碰撞净空的路径。地图和路标分别静态合批，路标不参与射线。渲染器使用 PCF 阴影类型、ACES 色调映射和默认绘制像素比 `min(devicePixelRatio, 2) * 0.78`，阴影贴图 pass 关闭。

首页提供 `?mode=solo`、`?mode=3v3&side=attack` 和 `?mode=3v3&side=defense`。默认单人，旧 `?mode=1v1` 链接进入 3v3。开始前或回合结束可换模式或阵营，切换时重置比分。镜头固定第一人称，视野 90°，眼高 1.65 米。按 Esc 释放鼠标，点「继续控制」重新锁定。准星使用本页的 `#reticle`。

未放置阶段 45 秒，放置后 20 秒。攻方在任意包点着地长按 E 3 秒可放置信标，守方在信标 1.65 米范围内着地长按 E 5 秒可解除。单人模式放置后可按 T 或点「接管防守方（测试）」移到守方出生点。多队员模式维护每个队员的存活状态，按当前阶段选择一名有效交互者。中断、换人或换包点都会让进度重新累计，交互完成与超时同刻时按超时结算。放置前任一队全灭，另一队获胜。放置后守方全灭立即结算，攻方全灭后继续计时。先得 3 分结束比赛。

3v3 中，每帧先用玩家状态和机器人的上一份有效交互样本推进规则，再更新机器人。玩家开火由共享 `createCarbine()` 处理，`onShot` 先推进真实时钟，再交给 `combat.resolveShot()` 结算命中与淘汰。`LAB_COMBAT` 规定步枪和手枪每发伤害都是 34，刀为 100，机器人每发 15。玩家武器音效始终启用。HUD 显示每位队员的生命值、存活数和放置包点。回合结束时清空输入并释放鼠标。失焦、解锁、切页或超过 0.5 秒的长帧会重置交互进度并停止该帧机器人行动，真实倒计时继续。角色移动步长封顶 0.05 秒。

攻方机器人根据到包点的步行路径选点，轮次改变时会偏向另一个点。主攻走对应的 A 通或 B 通，一名队友经西侧中门到包点内侧支援，第三名机器人从正面跟进。守方机器人从东门分守 A、B 点，第三名机器人补中转。信标放置后由路线最短的存活守方机器人尝试解除，其余守方占据周边位置掩护，攻方围绕所选包点防守。机器人遇到队员或对手挡路时会尝试侧绕，开火受反应时间、掩体和途中的队员影响。

玩家阵亡时，镜头自动跟随本方仍存活的机器人。观战队友依然由 AI 控制，当前队友再阵亡时切到下一个。按 E 接管当前观战队友，并继承其脚底坐标、朝向和生命值，同时补满弹药。按下接管的 E 只用于接管，重新长按才会操作信标。下一回合重新使用本方 1 号出生位。

## 碰撞与高度

水平碰撞使用 AABB `{ minX, maxX, minZ, maxZ }`，角色半径为荒漠迷城 `0.32 × 0.9`、炙热沙城、核子危机与信标测试场 `0.34`。移动先试完整位移，被挡再按轴滑动。荒漠迷城先试 X，成功后不再试 Z；炙热沙城、核子危机与信标测试场试完 X 仍以更新后的位置继续试 Z。

脚底高度分开计算。荒漠迷城默认地面高度为 0，平台顶面只有在脚底够得到时才可站立，板底高于膝盖的悬空平台允许从下方穿过。炙热沙城的楼板、楼梯和坡道各自登记平台；部分障碍只在指定高度段挡人，避免低层通道与上层互相阻挡。核子危机的移动常数与炙热沙城相同，楼层见 [nuke.md](./nuke.md)。详见 [bazaar.md](./bazaar.md)、[dust2.md](./dust2.md) 和 [nuke.md](./nuke.md)。

## 角色动画

荒漠迷城的玩家使用场景内的 `createCtOperator()`。荒漠迷城游戏模式的非玩家角色、炙热沙城 5v5 的机器人，以及炙热沙城自由跑图和核子危机的玩家，共用 `createCsT()`。5v5 机器人和荒漠迷城敌人传入 `{ armed: true }`，5v5 再按阵营传入 `side`（`attack` 匪方造型、`defense` 警方造型）；5v5 玩家本体是空 Group，外观由阵容里的队员网格承担。场景通过 `update(dt, moving)` 驱动待机或行走动画，见 [shared.md](./shared.md)。
