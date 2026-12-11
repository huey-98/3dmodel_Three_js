# 共享模块

`src/shared` 中的模块不依赖场景。炙热沙城自由跑图和核子危机的玩家、炙热沙城 5v5 的机器人，以及荒漠迷城游戏模式中的非玩家角色，使用共享的 CS T 方；荒漠迷城的玩家使用场景内的 CT 干员。

## 共用贴图助手 `canvasTex.js`

`canvasTex(w, h, draw)` 创建宽 `w`、高 `h` 的 `CanvasTexture`，把 `(ctx, w, h)` 传给绘制回调，并设置 `SRGBColorSpace` 与 `anisotropy = 8`。调用方包括 `csT.js`、荒漠迷城的 `operator.js`、Dust2 的 `materials.js` 与 `world/backdrop.js`，以及核子危机的 `materials.js`、`world/props.js` 与 `world/outside.js`。荒漠迷城的材质包仍有自己的方形贴图助手。

## 埋住的内面 `hideInternalFaces.js`

`stripInternalBoxFaces(meshes)` 只处理轴对齐且带 `BoxGeometry.parameters` 的盒子。沿外法线探出 8 厘米，若该点落在另一只盒子内部，这块面就算被埋住。大面按 4 米切开再测，避免整面中心在楼里把露在外面的边一起删掉。带旋转的盒子不参与、也不当遮挡。炙热沙城与核子危机在 `commitBoxes()` 时调用；碰撞仍用原来的 AABB。

## 地下切块遮挡 `atlasOcclusion.js`

`cullOccludedAtlas(root, camera, solids, { includeUp } = {})` 默认关掉名字带 `|d` 的地下墙地图集切块。八个角和中心只要有一点能看见就保留；镜头在切块包围盒里也保留。`|d` 的采样点若全在实心里也关掉。炙热沙城传入 `includeUp: true` 时也处理 `|u`：射线全部被挡住才关掉，采样点全在实心里则保留，避免把看得见的外墙当体积内部删掉。核子危机只关 `|d`。荒漠迷城和信标测试场不走这套切块。

## 静态合批 `mergeStaticMeshes.js` / 图集 `atlasMerge.js`

`bakeStaticWorld(root, animated, { chunkSize, ySplitAt, ySplitPlane } = {})` 在三个场景的世界组装末尾调用。炙热沙城和核子危机传入 `ySplitAt: 0`，把不透明墙地标成地面以上 `|u` 和以下 `|d`。核子危机按包围盒质心 Y 归类、48 米 XZ 切块。炙热沙城传入 `chunkSize: 16` 与 `ySplitPlane: true`：沿 y=0 切开三角形（跨面切开），已经按 4 米切过的大地面顶点数会超过 72，不再细分，但仍按三角形质心进 16 米格。顺序：

1. 按「原来会不会投影」生成名为 `shadowProxy` 的网格并放到第 1 层。树冠和篷布按组装时的静止姿态打进代理，之后不再单独投影。
2. `atlasMergeStatic` 把不同 Canvas 贴图打进一张 2D `DataTexture` 图集（每格 `ATLAS_TILE` 256²，按格子排开），顶点带颜色、粗糙度、金属度、自发光和贴图格号；按管线合成网格：`std|opaque`、`std|cutout`、`std|blend`、`basic|opaque`、`basic|blend`。静态不透明 `std|opaque` 用无光照 `MeshBasicMaterial`（`receiveShadow = false`，`toneMapped = false`：世界反照率已在 0–1，跳过 ACES 片元）；镂空、半透明仍是 `MeshStandardMaterial`，可以收阴影。蒙皮角色也走 `std|opaque`，但是 FrontSide 的 Standard（有光照、无 `alphaTest`、仍走 ACES），不再打进镂空双面管线。MeshBasic 着色器在 `map_fragment` 里把顶点 `atlasEmissive` 加到 `diffuseColor.rgb`（r187 的 meshbasic 没有 `emissivemap_fragment`）；Standard 仍把 `totalEmissiveRadiance` 设成该属性。不透明管线再按根节点局部 XZ 切成 `ATLAS_CHUNK`（24 米）一块；整块地面那种大面会先细分再切开。MeshBasic 远景也按包围盒中心进格，但不大面细分，避免台地变成上百块。每块有紧包围球，视锥能裁掉屏幕外的块。UV 预先乘上原贴图的 `repeat`/`offset`，着色器里 `fract` 或 `clamp` 模拟 Repeat / Clamp。**格号在顶点取整后写成 `vAtlasBase`，片元用 `texture(map, uv)` 采样**：图集已关 mip，`minFilter` 是 `LinearFilter`，不必再 `textureGrad`。`fract` / `clamp` 仍在片元里做，Repeat 贴图跨整数 UV 才不会插坏。`anisotropy = 1`：只做 2×2 线性。同一管线的切块共用一份材质。
3. `bakePalmBones` 把带 `obj` 的棕榈树冠打成一张刚体蒙皮网格，每棵树冠 Group 一根骨骼。炙热沙城的树冠走 `noMerge` 加顶点着色器，不进这一步。
4. `bakeVertexAnimated` 把篷布/布帘打进同一张图集网格，调用方仍按顶点区间改 Y。

`skipFromAnimated(animated)` 会跳过树冠子树（并标 `dynamicTransform`）以及篷布/布帘的几何，避免被静态图集吃掉。`enableShadowProxyOn(light)` 让定向光阴影相机同时看到第 0、1 层，把阴影贴图收到 `SHADOW_MAP_SIZE`（512）并按比例收紧正交范围。渲染器上的阴影贴图 pass 由 `playSettings` 关掉。`bakePointLightsIntoAtlas(root)`（`bakePointLights.js`）按 Lambert 点光把强度写进静态图集的 `atlasEmissive`，再把场景里的 `PointLight` 拿掉；核子危机和炙热沙城在 `bakeStaticWorld` 之后调用。`direct: true` 的按材质合批仍给角色四肢用，避免绑定时把关节组吃掉。碰撞 AABB 和 `traceWorld` 仍走原来的数据；阴影代理在第 1 层，默认射线不会打到它。

## CS T 方 `csT.js`

`createCsT()` 创建程序化角色，面朝局部 +Z，原点在脚底。`group` 可直接加入场景；`update(dt, moving = false)` 提供待机呼吸与行走动画。`createTerrorist` 是同一工厂的别名。炙热沙城自由跑图与核子危机使用默认外观；炙热沙城 5v5 机器人和荒漠迷城的非玩家角色传入 `{ armed: true }` 取得持枪造型（多余字段如 `side` / `slot` 会被忽略）。躯干、头、四肢分段在绑定后先按材质合批，再由 `bakeRiggedCharacter` 打成一张 `std|opaque` FrontSide 图集蒙皮网格（每关节一根骨骼、自带 `customDepthMaterial` 投阴影），走路动画不变。

## 地图射线 `worldTrace.js`

`createWorldTrace(target)` 返回 `traceWorld(origin, direction, reach, options)`：只对 `target`（通常是地图根 group）递归求交，取最近的有效命中，返回 `{ distance, point, normal }`（世界坐标）或 `null`。敌人、枪模和特效不在查询范围里。`options` 保留了原先散在各处的阈值差异：

| 选项 | 含义 | 用在哪 |
| --- | --- | --- |
| `near` | 小于等于该距离的命中忽略 | 玩家 0.05，敌人枪口 0.4 |
| `endMargin` | 距终点不足该值的命中忽略 | 视线检测排除最后 0.02 米 |
| `requireFace` | 必须带回命中面，否则跳过 | 玩家弹孔需要面法线 |
| `flipNormal` | 法线翻到朝向射线来的一侧 | 玩家射线 |

模块不碰 DOM，可以在 Node 里直接测。

## 开火结果 `shotResult.js`

一次开火只有三种结果，消费方必须显式判断 `kind`，不能用 `Boolean(result)`——`miss` 也是对象：

- `{ kind: 'miss' }`
- `{ kind: 'wall', point, normal }`
- `{ kind: 'enemy', point, normal, killed, damage }`

`shotHitKind({ wall, target })` 比较墙面与敌人命中盒的距离，等距时由墙挡住。`traceWorldShot(traceWorld, origin, direction, reach, options)` 只查一次地图，给不接战斗的场景用。`pickShotTarget({ traceWorld, pickTarget, origin, direction, reach })` 各查一次地图与敌人命中盒，返回 `{ wall, target, kind }` 供战斗结算伤害。`WALL_OPTIONS` 是玩家射线的那组过滤条件。

## 战斗 `combat/`

`createCombat({ scene, camera, arena, profile, player, hudRoot, getSound, onState })` 是波次防守的完整实现，不读 `location`、不注册全局按键、不挂全局对象：

| 接口 | 说明 |
| --- | --- |
| `arena` | `{ groundAt(x,z,r,feetY), tryMove(position,dx,dz,r), traceWorld, gravity, isOutOfBounds(position) }`，由地图提供 |
| `profile` | `{ id, spawns, planWave(n) }`；`spawns[key] = { x, y, z, path }`，`path` 是 `{x,z}` 数组 |
| `player` | `{ group, setVitals, refillAmmo, respawn }`，由场景接线到武器和角色 |
| `hudRoot` / `getSound` | HUD 挂载的根节点、音效开关读取函数 |

返回 `{ mode, playing(), hurt(damage, dir), resolveShot(shot), update(dt), start(), restart(), debugPlayer(), debugEnemies(), debugEnemiesRaw(), dispose() }`。`start()` 只从 `idle` 开第一波，`restart()` 只在 `dead` 时重开当前波，两者重复调用都没有副作用；销毁后阶段变成 `disposed`，`hurt` / `resolveShot` / `update` / `start` / `restart` 全部直接返回。`dispose()` 可重复调用，清掉 HUD、敌人、伤害数字、进行中的特效（连同每个特效自己 new 的材质）、枪口灯和音频上下文；共享的几何与贴图不释放。

`wavePlan.js` 是纯函数：`waveTuning(n)` 给出移速、点射间隔和反应时间；`buildWaveQueue(profile, n)` 校验计划（非空、点位存在、坐标与延迟有限、类型合法）后返回全新的可变队列，错误信息带地图 id 和波号。`enemy.js` 的 `spawnEnemy({ arena, scene, kind, spawn, path, speed, interval, reaction })` 只通过 arena 移动、落地和查遮挡；死亡时沉到脚下最低的地面，多层地图没有兜底时停在死亡瞬间的楼面。`effects.js` / `audio.js` / `hudDom.js` 分别负责敌人侧特效、枪声和波次界面。

## 武器 `weapons/`

`createCarbine({ scene, camera, domElement, isFirstPerson, traceWorld, hudRoot, getSound, onShot })` 返回 `{ update, kick, render, setVitals, refillAmmo, crosshairGap, dispose }`。调用方是荒漠迷城、炙热沙城 5v5，以及信标测试场（含 3v3）。

- 命中只走一条路：传了 `onShot` 就由它结算（战斗模块），没传就直接用 `traceWorld` 查地图。两种情况射线都从相机出发，枪口只做视觉。`onShot` 的返回值就是唯一结果，不会因为返回值再查一次地图。
- 射程固定 72 世界米，刀距 2.1，不再乘任何地图比例。
- `dispose()` 可重复调用：移除键鼠与失焦监听、HUD、进行中的特效、加在世界场景上的枪口灯，以及实例独占的近景几何与材质；`resources.js` 里的共享几何与贴图不释放。


## 第一人称 `firstPerson.js`

四个场景都调用 `createFirstPersonView({ camera, domElement, controls, subject, getLookScale, getFov })`。`getLookScale` 缺省时为 1，`getFov` 缺省时保持相机视野。默认监听 V，并忽略按住连发以及 Ctrl / Alt / Meta 组合键。信标测试场通过 `allowToggle: false` 固定第一人称。炙热沙城 5v5 同样 `allowToggle: false`，并设 `lockOnClick: false`，指针锁定改由对战菜单和点击画布处理。它通过 `setFacingYaw(yaw, pitch = 0)` 在开局和接管队友时设置视线。

- 进入时保存相机相对轨道目标的偏移（过短时用 `(3.5, 2.2, 5)`）。有 `subject` 时按它的世界朝向设水平角，俯仰归零；否则从轨道偏移计算角度。随后关闭轨道控制、隐藏角色、显示准星并请求指针锁定。
- 锁定时用 `movementX/Y`；未锁定时只接收画布上的鼠标位移。基础灵敏度是 `0.0026` 弧度/像素，再乘 `getLookScale()`。俯仰限制为 `±(π/2 - 0.02)`。锁定变化附近丢弃约 90 毫秒内的鼠标事件，切换移动来源时重建坐标基准；单轴锁定位移夹到 110 像素，未锁定且任一轴跳变超过该值时丢弃事件。
- `apply(eyeWorld)` 设置相机世界坐标及视线方向。未处于第一人称时直接返回 `false`。`facingYaw()` 返回水平视线对应的角色 Y 轴旋转角。
- `setCrosshairSpread(px)` 将绿色准星四条线向外推，最多 40 像素，中心圆点不动。荒漠迷城和炙热沙城 5v5 调用它；炙热沙城自由跑图与核子危机的准星保持合拢。
- Esc 只释放指针锁定，不退出第一人称；点击画布可再次请求锁定。按 V 退出时，恢复轨道视野与相对目标的偏移，恢复角色可见性并隐藏准星。

## 游玩设置 `playSettings.js`

`createPlaySettings({ withSound = true } = {})` 在「返回目录」旁添加「设置」按钮。打开面板时会释放指针锁定。核子危机和炙热沙城自由跑图传 `withSound: false`，设置面板不显示音效。炙热沙城 5v5 传 `withSound: true`。荒漠迷城使用默认值。音效本身默认关闭。信标测试场不创建这块面板。

| 设置 | 范围 | 默认 | 步进 |
| --- | --- | --- | --- |
| 移动速度倍率 | 50%–250% | 100% | 5% |
| 第一人称鼠标灵敏度倍率 | 25%–300% | 100% | 5% |
| 第一人称视野 | 70°–110° | 90° | 1° |
| 性能模式 | 关 / 开 | 关（默认画质：`min(devicePixelRatio, 2) * 0.85`） | — |
| 阴影贴图 | 说明文字 | 关（不可开） | — |

模块加载时 `fastOutputEncode.js` 把 `sRGBTransferOETF` 换成 Chilliant 三次 sqrt 逼近，避开片元 `pow(rgb, 1/2.4)`。默认画质：`createPerfStats()` 调用 `attachPixelRatioCap(renderer)`，包住实例上的 `setPixelRatio`（Three 在构造函数里赋实例方法，改原型无效），把上限夹到 2 再乘 `INTERNAL_PIXEL_SCALE`（0.85），所以场景里写的 `min(devicePixelRatio, 2)` 变成约 85% 内部分辨率（1280×720 视口、DPR 1.5 时绘制缓冲约 1632×917；CSS 画布仍铺满窗口）。打开「性能模式」后上限降到 1（不再叠乘 0.85），并在下次刷新时关掉 MSAA。它同时把 `shadowMap.enabled` 关掉（场景入口仍写 `true`）：静态世界已合批成无光照 MeshBasic + 烘焙自发光，地面不接收阴影，这个 pass 开着只有成本没有可见收益。`webglContextAttributes(attrs, performance)` 默认读同一份设置，决定 `antialias`；性能模式为 `false`，否则 `ANTIALIAS_DEFAULT`（当前为 `true`）。模块加载时拦截 `HTMLCanvasElement.getContext`，用这个函数覆盖场景入口写的 `antialias: true`。

返回 `{ moveScale, lookScale, fov, sound, performance }`，各属性都是读取当前值的函数。三个跑图场景共用 `localStorage` 键 `3dmodel.playSettings`。无法读取或解析时用默认值；数值非有限用默认值，有限但越界则夹到边界。只有显式保存 `sound: true` 或 `performance: true` 才打开对应项（旧版本存过的 `highDpr` 不再读取，默认就是完整画质）。存储写入失败不影响当前页操作。

## 性能面板 `perfStats.js`

`createPerfStats({ renderer, name = '' })` 返回 `{ beginFrame, endFrame }`，用于包住每帧。标题名为 `dust2`、`nuke`、`bazaar-free`、`bazaar-game` 或 `defuse-lab`。无论是否带 `?stats`，都会先给渲染器挂上默认像素比上限（2）再乘 `INTERNAL_PIXEL_SCALE`（0.85），并关掉阴影贴图 pass。未带 `?stats` 时不创建 DOM，两个方法为空。

开启时把 `renderer.info.autoReset` 设为 `false`。`beginFrame()` 重置渲染统计并记下 JS 起点，`endFrame(now)` 记录 JS 耗时与帧间隔；同帧多次 `render` 的绘制统计会累加。

- 用最近 120 帧的环形缓冲；帧间隔只计大于 0 且小于 300 毫秒的值，JS 耗时不受此过滤。攒够 8 帧后约每 250 毫秒刷新左上角的 `#perf-stats`。
- 面板包含帧率、平均 / P95 / 最大帧时间、JS 平均 / P95、调用数、三角面、几何体、贴图、像素比及绘制缓冲尺寸。
- 最后一次渲染的场景、相机及渲染器挂在 `window.__perfScene`、`window.__perfCamera`、`window.__perfRenderer`；`window.__perf.snapshot()` 返回当前统计数值。已记录的采样及测量口径见 [perf/baseline.md](../perf/baseline.md)。
