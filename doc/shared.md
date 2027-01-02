# 共享模块

`src/shared` 中的模块不依赖场景。炙热沙城自由跑图和核子危机的玩家、炙热沙城 5v5 的机器人，以及荒漠迷城游戏模式中的非玩家角色，使用共享角色模块 `csT.js`；荒漠迷城的玩家使用场景内的 CT 干员。`createCsT()` 通过 `side` 区分外观：默认 `'attack'` 是匪方，`'defense'`（或 `'ct'`）是警方。

## 共用贴图助手 `canvasTex.js`

`canvasTex(w, h, draw)` 创建宽 `w`、高 `h` 的 `CanvasTexture`，把 `(ctx, w, h)` 传给绘制回调，并设置 `SRGBColorSpace` 与 `anisotropy = 8`。调用方包括 `csT.js`、荒漠迷城的 `operator.js`、Dust2 的 `materials.js` 与 `world/backdrop.js`，以及核子危机的 `materials.js`、`world/props.js` 与 `world/outside.js`。荒漠迷城材质包的方形和矩形贴图助手也调用它，再设置各自的包裹模式。创建 2D 上下文时提示 `willReadFrequently: true`，减少生成图集时逐张从 GPU 读回像素的开销。

## 埋住的内面 `hideInternalFaces.js`

`stripInternalBoxFaces(meshes)` 在炙热沙城与核子危机的 `commitBoxes()` 中处理轴对齐盒子，大面按最多 4 米分格。遮挡盒按包含接触容差的范围登记到 8 米 XZ 网格，检测时只检查三角形及其外移副本的联合包围盒最小角所在格。只有整个三角形和沿外法线平移 8 厘米后的三角形都落在同一个不透明实体内，才移除这片内面。这样能保留柱子周围的地板、墙边和有间隙的表面。之后还会按创建顺序检查同向共面的重叠面：同一平面、同一法线的两块盒子面重叠时，只保留后创建的那块，把先创建的面沿重叠矩形裁掉（保留原 UV，凸多边形按扇形三角化）。墙拐角、围墙外皮与楼板端面、装饰压条与基层顶面这类共面会因此不再各画一张。带旋转的盒子不参与。碰撞仍用原来的 AABB。

共面裁剪先比较三角形与后创建矩形在该平面内的包围盒，跳过明显分离的候选。每次裁剪后再按剩余多边形的实际范围筛选下一块矩形。原来的投影、回写、顶点顺序和 UV 插值保持不变。

## 地图可见性

炙热沙城与核子危机在首次渲染前完成静态世界组装。上下层的图集切块都保留在场景中，由 Three.js 进行视锥裁剪，由深度测试处理楼板、墙体和角色之间的遮挡。`atlasOcclusion.js` 里的包围盒采样只用于对照测试。切块的八角和中心全部被挡住时，内部仍可能有可见的地板或墙面，因此场景渲染循环不调用它。

## 静态合批 `mergeStaticMeshes.js` / 图集 `atlasMerge.js`

`bakeStaticWorld(root, animated, { chunkSize, ySplitAt, ySplitPlane, shadowProxy = false } = {})` 在四个场景的世界组装末尾调用。炙热沙城和核子危机传入 `ySplitAt: 0`，把不透明墙地标成地面以上 `|u` 和以下 `|d`。核子危机按包围盒质心 Y 归类、48 米 XZ 切块。炙热沙城传入 `chunkSize: 16` 与 `ySplitPlane: true`：沿 y=0 切开三角形（跨面切开），已经按 4 米切过的大地面顶点数会超过 72，不再细分，但仍按三角形质心进 16 米格。荒漠迷城传 `chunkSize: 0` 跳过默认分格，再由本地 `chunkBakedWorld()` 按三角形质心在局部 X=18 分成东西两侧。信标测试场分别合批地图与路标。共享合批按以下顺序执行。

1. 默认直接跳过阴影代理。显式传入 `shadowProxy: true` 才会在合批前将静态投影体合成第 1 层的 `shadowProxy` 网格。
2. `atlasMergeStatic` 把不同 Canvas 贴图打进一张 2D `DataTexture` 图集（每格 `ATLAS_TILE` 256²，按格子排开），顶点带颜色、粗糙度、金属度、自发光和贴图格号；按管线合成网格：`std|opaque`、`std|cutout`、`std|blend`、`basic|opaque`、`basic|cutout`、`basic|blend`。静态不透明 `std|opaque` 用无光照 `MeshBasicMaterial`（`receiveShadow = false`，`toneMapped = false`：世界反照率已在 0–1，跳过 ACES 片元）；`std` 的镂空、半透明仍用 `MeshStandardMaterial`，原本的 `basic` 管线保留 `MeshBasicMaterial`。蒙皮角色也走 `std|opaque`，但是 FrontSide 的 Standard（有光照、无 `alphaTest`、仍走 ACES），不再打进镂空双面管线。MeshBasic 着色器在 `map_fragment` 里把顶点 `atlasEmissive` 加到 `diffuseColor.rgb`（r187 的 meshbasic 没有 `emissivemap_fragment`）；Standard 仍把 `totalEmissiveRadiance` 设成该属性。不透明 MeshBasic 在烘焙后无需向片元传递 `matProps`，也不执行 `discard`，允许 GPU 提前进行深度测试。镂空材质保留透明度阈值。仅静态 `std|opaque` 默认按根节点局部 XZ 切成 `ATLAS_CHUNK`（48 米）一块；仅当跨度大于分块尺寸且顶点数不超过 72 时才预先细分。MeshBasic 远景在共享合批阶段不分格。每块有紧包围球，视锥能裁掉屏幕外的块。UV 预先乘上原贴图的 `repeat`/`offset`，着色器里 `fract` 或 `clamp` 模拟 Repeat / Clamp。**顶点按格号计算行号，再用格号减去前面各行的总格数得到列号，写成 `vAtlasBase`，片元用 `texture(map, uv)` 采样**：图集已关 mip，`minFilter` 是 `LinearFilter`，不必再 `textureGrad`。`fract` / `clamp` 仍在片元里做，Repeat 贴图跨整数 UV 才不会插坏。`anisotropy = 1`：只做 2×2 线性。同一管线的切块共用一份材质。拷贝贴图时保留透明度，空贴图或无法绘制的格子使用白色。
3. `bakePalmBones` 把带 `obj` 的棕榈树冠打成一张刚体蒙皮网格，每棵树冠 Group 一根骨骼。炙热沙城的树冠走 `noMerge` 加顶点着色器，不进这一步。
4. `bakeVertexAnimated` 把篷布/布帘打进同一张图集网格，调用方仍按顶点区间改 Y。只有这一步会传入 `collectRanges: true`，保留合并前的位置数组作为动画基准。静态和骨骼网格均跳过区间采集。

`skipFromAnimated(animated)` 会跳过树冠子树（并标 `dynamicTransform`）以及篷布/布帘的几何，避免被静态图集吃掉。可选的 `enableShadowProxyOn(light)` 让定向光阴影相机同时看到第 0、1 层，把阴影贴图收到 `SHADOW_MAP_SIZE`（512）并按比例收紧正交范围。渲染器上的阴影贴图 pass 由 `playSettings` 关掉。`bakePointLightsIntoAtlas(root)`（`bakePointLights.js`）在顶点循环前记录每盏灯的世界位置和作用半径平方，按 Lambert 点光把强度写进静态图集的 `atlasEmissive`，再把场景里的 `PointLight` 拿掉；核子危机和炙热沙城在 `bakeStaticWorld` 之后调用。`direct: true` 的按材质合批仍给角色四肢用，避免绑定时把关节组吃掉。碰撞 AABB 和 `traceWorld` 仍走原来的数据；阴影代理在第 1 层，默认射线不会打到它。

## CS 双方角色 `csT.js`

`createCsT({ armed = false, side = 'attack', atlasCache = null })` 创建程序化角色，面朝局部 +Z，原点在脚底。双方共用同一套骨骼尺寸、关节分组和 `update(dt, moving = false)` 待机呼吸与行走动画，但外观和武器不同：

- `side: 'attack'`（默认，也是 `createTerrorist` 别名）：红格纹衬衫、橄榄绿迷彩裤、橄榄绿头套、深色背心；`armed` 时持手枪。炙热沙城自由跑图与核子危机使用默认外观，荒漠迷城游戏模式的非玩家角色传入 `{ armed: true }` 也使用这套造型。
- `side: 'defense'`（`createCounterTerrorist(options)` 是固定警方的别名）：深蓝制服、黑色战术背心与护肩、带护目镜和耳罩的防弹头盔、黑色护膝、胸前 `POLICE` 识别牌；`armed` 时双手持卡宾枪（枪身更长，枪口位置不同）。炙热沙城 5v5 的防守方使用这套造型，进攻方使用匪方造型。

返回对象包含 `group`、`update`、`resetAnimation`、`setAimPitch`、`recoil`、`muzzleWorld`、`armed`、`side`、`rig`、`chest`、`body`、`legL`、`legR`、`arms`、`weapon`（`pistol` 为同一武器对象的旧字段名）与 `skin`。躯干、头、四肢分段在绑定后先按材质合批，再由 `bakeRiggedCharacter` 打成一张 `std|opaque` FrontSide 图集蒙皮网格（每关节一根骨骼、自带 `customDepthMaterial` 投阴影），走路动画不变。

共享角色的 `CHAR_SCALE` 为 1。荒漠迷城玩家使用本地 `operator.js` 的 0.9 缩放，波次敌人使用共享角色的缩放。

可传入 `atlasCache` 让同一场对战中贴图和排列顺序相同的角色共用一张图集：双方造型贴图不同，因此匪方和警方各共用一张图集。缓存归调用方管理，释放时逐张调用 `dispose()`。每个角色有独立的 `skin`、材质和骨骼矩阵，`resetAnimation()` 恢复初始姿态（匪方手枪回正到 `rotation.x = 0.28 / position.z = 0.28`，警方卡宾枪回正到 `0.02 / 0.14`）。

## 地图射线 `worldTrace.js`

`createWorldTrace(target)` 返回 `traceWorld(origin, direction, reach, options)`：只对 `target`（通常是地图根 group）递归求交，取最近的有效命中，返回 `{ distance, point, normal }`（世界坐标）或 `null`。敌人、枪模和特效不在查询范围里。`options` 保留了原先散在各处的阈值差异：

| 选项 | 含义 | 用在哪 |
| --- | --- | --- |
| `near` | 小于等于该距离的命中忽略 | 玩家 0.05，敌人枪口 0.4 |
| `endMargin` | 正值时，距终点不超过该值的命中忽略 | 视线检测排除最后 0.02 米 |
| `requireFace` | 必须带回命中面，否则跳过 | 玩家弹孔需要面法线 |
| `flipNormal` | 法线翻到朝向射线来的一侧 | 玩家射线 |

`atlasMergeStatic` 只为静态合批结果标记 `userData.staticAtlas`。创建地图射线时，对其中至少 100 个三角形的普通非索引网格，按顶点原顺序每 24 个三角形预建一个局部包围盒。射线变换到网格局部空间后，先检查整块和各小组的包围盒。候选组仍由 Three.js 对原三角形求交。射线代理共享原顶点属性，只修改自己的 `drawRange`，不加入场景。交点按距离排序后应用上表过滤条件。

动态篷布、蒙皮、未标记网格和自定义 `raycast` 仍走对象自身的求交方法。静态网格的几何、位置属性或其版本改变后也回退到原方法。模块不依赖 DOM。

## 开火结果 `shotResult.js`

一次开火只有三种结果，消费方必须显式判断 `kind`，不能用 `Boolean(result)`——`miss` 也是对象：

- `{ kind: 'miss' }`
- `{ kind: 'wall', point, normal }`
- `{ kind: 'enemy', point, normal, killed, damage }`

`shotHitKind({ wall, target })` 比较墙面与敌人命中盒的距离，等距时由墙挡住。`traceWorldShot(traceWorld, origin, direction, reach, options)` 只查一次地图，给不接战斗的场景用。`pickShotTarget({ traceWorld, pickTarget, origin, direction, reach, options = WALL_OPTIONS })` 各查一次地图与敌人命中盒，返回 `{ wall, target, kind }` 供战斗结算伤害。`WALL_OPTIONS` 是玩家射线的那组过滤条件。

## 战斗 `combat/`

`createCombat({ scene, camera, arena, profile, player, hudRoot, getSound, onState, renderer = null })` 是波次防守的完整实现，不读 `location`、不注册全局按键、不挂全局对象：

| 接口 | 说明 |
| --- | --- |
| `arena` | `{ groundAt(x,z,r,feetY), tryMove(position,dx,dz,r), traceWorld, gravity, isOutOfBounds(position) }`，由地图提供 |
| `profile` | `{ id, spawns, planWave(n) }`；`spawns[key]` 必须提供 `x, y, z`，可选 `path` 是 `{x,z}` 数组，省略时用空数组 |
| `player` | `{ group, setVitals, refillAmmo, respawn }`，由场景接线到武器和角色 |
| `hudRoot` / `getSound` | HUD 挂载的根节点、音效开关读取函数 |

返回 `{ mode, playing(), hurt(damage, dir), resolveShot(shot), update(dt), start(), restart(), debugPlayer(), debugEnemies(), debugEnemiesRaw(), dispose() }`。`mode` 固定为 `'game'`，`playing()` 仅在 `fight` 和 `break` 返回真。`start()` 只从 `idle` 开第一波，`restart()` 只在 `dead` 时重开当前波，两者重复调用都没有副作用；销毁后阶段变成 `disposed`，`hurt` / `resolveShot` / `update` / `start` / `restart` 全部直接返回。`dispose()` 可重复调用，清掉 HUD、敌人、进行中的池化特效与伤害数字（池内材质与缓存伤害数字纹理在此一次性释放，运行中不逐次 dispose）、枪口灯和音频上下文。传入 `renderer` 时，创建时即在场景预置一盏 `intensity: 0` 的敌人枪口 `PointLight`（避免敌人首次开火时灯数变化触发全场重编译），并在空闲调度里用 `compileAsync` 预热尘土、曳光、伤害数字样本以及主场景的两盏点光材质变体；未传 `renderer` 时不预置灯也不预热。敌人角色在单局 combat 内按阵营复用图集；移除敌人时释放其独占几何、蒙皮材质和深度材质，战斗销毁时释放该局持有的共享图集。

`wavePlan.js` 是纯函数：`waveTuning(n)` 给出移速、点射间隔和反应时间；`buildWaveQueue(profile, n)` 校验计划（非空、点位存在、出生点与路径坐标有限、延迟有限且非负、类型合法）后返回全新的可变队列，错误信息带地图 id 和波号。`enemy.js` 的 `spawnEnemy({ arena, scene, kind, spawn, path, speed, interval, reaction, atlasCache })` 只通过 arena 移动、落地和查遮挡；同局敌人使用 combat 持有的 `atlasCache` 复用角色图集。敌人移除时释放自身几何、蒙皮材质和深度材质，命中盒材质是模块共享资源，不由敌人释放。死亡后以每秒 0.9 米向 `deathSinkTarget` 给出的高度下沉，超过 3 秒即隐藏。`effects.js` 的尘土、曳光和伤害数字网格/材质按池复用，伤害数字 `CanvasTexture` 按数值字符串缓存到实例销毁时统一释放；`audio.js` / `hudDom.js` 分别负责枪声和波次界面。

## 回合规则 `defuse/`

[`createDefuseRound.js`](../src/shared/defuse/createDefuseRound.js) 管理 `live → planted → ended`，也可在放置前直接结束回合。`step(dt, input)` 推进计时与交互，`getState()` 读取状态。单人模式用 `takeDefense()` 接管守方。多人模式传入 `combat: true` 和双方 `roster`，由 `eliminate(id)` 登记淘汰。`cancelInteraction()` 取消交互，`nextRound()` 在比赛未结束时进入下一回合，`resetMatch()` 重置比赛。

| 调用方 | 放置前 / 放置后 | 放置 / 解除 | 获胜分数 | 计时方式 |
| --- | --- | --- | --- | --- |
| [信标测试场](./architecture.md#信标测试场) | 45 / 20 秒 | 3 / 5 秒 | 3 | 真实经过时间，解锁和切后台仍计时 |
| [炙热沙城 5v5](./dust2.md#5v5-爆破对战) | 115 / 38 秒 | 3 / 5 秒 | 5 | 页面可见时每帧最多推进 0.05 秒 |

规则按同一地面高度判断着地、包点范围和解除半径。炙热沙城的 `bomb.js` 先检查实际楼层、携带者和交互条件，再把有效位置映射到规则平面。多人交互优先保留仍满足条件的操作者，否则按输入顺序选择。更换操作者或包点会重新累计进度。交互恰好在倒计时结束时完成，按超时结算。

## 武器 `weapons/`

`createCarbine({ scene, camera, domElement, isFirstPerson, canSelect, traceWorld, hudRoot, getSound, onShot, renderer = null })` 返回 `{ update, kick, render, setVitals, refillAmmo, crosshairGap, dispose }`。调用方是荒漠迷城、炙热沙城 5v5，以及信标测试场（仅 3v3 可使用武器），三处均传入 `renderer`。传入支持 `compileAsync` 的 `renderer` 时，武器在空闲调度里用 `shaderPrewarm.js` 的 `compileRootsAsync` 预热当前 `viewScene`、手枪与刀默认近景根节点，以及池化的世界与近景特效材质样本（样本放游离 Group 借对应场景灯光编译，不进场景）；每次从非第一人称切入第一人称时还会再对池化的世界特效样本做一次串行预热（已缓存程序直接命中缓存，用于补齐异步战斗枪口灯就位后的点光变体）。预热任务通过互斥标记避免并发占用同一份池样本，销毁后完成只归还样本不再挂节点。

按 `B` 打开选择面板，点击卡片或按下面的编号立即装备。再次按 `B`、按 Esc、点背景或关闭按钮可取消。面板关闭后，`1` / `2` / `3` 分别切换当前装备的步枪、手枪、刀具，默认是 M4A1、USP、爪子刀。装备选择保存在当前场景的武器实例中，换装不补弹。每把枪单独保存弹匣和备弹，`refillAmmo()` 会补满全部五把枪。

| 面板编号 | 武器 | 弹匣 / 备弹 | 射击方式 | 间隔（秒） | 换弹（秒） |
| --- | --- | --- | --- | --- | --- |
| 1 | M4A1 | 30 / 90 | 连发 | 0.09 | 1.65 |
| 2 | AK-47 | 30 / 90 | 连发 | 0.10 | 2.10 |
| 3 | USP | 12 / 36 | 单点 | 0.20 | 1.30 |
| 4 | 格洛克 18 | 20 / 120 | 单点 | 0.16 | 1.45 |
| 5 | 沙漠之鹰 | 7 / 35 | 单点 | 0.32 | 1.80 |
| 6 | 爪子刀 | — | 横扫 / 上挑 | 0.48 / 0.62 | — |
| 7 | 蝴蝶刀 | — | 横扫 / 前刺 | 0.48 / 0.62 | — |

- `picker.js` 首次打开时生成卡片，图标由 `weaponIcons.js` 的 `drawWeaponIcon` 按当前模型涂装绘制彩色侧视矢量图（M4A1-S/USP-S/沙鹰印花集、AK 二西莫夫、格洛克原版、渐变钢刃刀具），画布 672×288 放大绘制；`hud.js` 重新导出同一函数供右下角弹药 HUD 的 112×48 小图标共用。打开面板会结束检视、连发和挥刀，暂时解除鼠标锁定。原本已锁定时，选中或取消后尝试重新锁定。对战倒计时仍继续。可选的 `canSelect` 默认为 `isFirstPerson`，两处固定第一人称对战另行判断存活和回合状态，避免失去鼠标锁定就关闭面板。
- `constants.js` 的 `WEAPONS` 以型号为键，`slot` 代表类别。`onShot({ weapon, weaponId, origin, direction, reach })` 中的 `weapon` 保持为 `rifle`、`pistol` 或 `knife`，沿用各场景原有伤害规则，`weaponId` 区分具体型号。
- `firearmVariants.js` 与 `firearmTracks.js` 提供三把新枪的模型、待机与检视。AK-47 横转展示双色护木与弧形弹匣，格洛克 18 抬枪翻腕，沙漠之鹰较慢地侧转展示斜面套筒。新型号首次选中时创建，切走时从近景层取下并缓存。销毁时一并释放缓存型号的专属几何、材质与贴图。
- `finish.js` 提供近景金属反射贴图、双面型号印字、握把菱形压纹和通用小部件。贴图由 Canvas 生成，使用 sRGB 色彩空间，同一武器控制器内共用一张反射贴图，销毁时释放。反射贴图只用于近景金属。
- M4A1 为消音型「印花集」外观：珍珠白机匣、圆肋护木、连续弧面弹匣与长消音器（520–900mm），用 CanvasTexture 包裹生成斜线、空心爱心与方格印花，机匣与弹匣侧面贴有黑色 XX、爱心、条形码贴片；配黑色外露枪管、A 字三角准星、缓冲管、后托与握把。提把加长到 184mm、顶面降到 103.5mm，保留调节轮与环形照门，中段镂空。AK-47 为「二西莫夫」外观：拱形白顶盖与珍珠白机匣、枪托，配亮橙色斜切块、环带与黑色斜杠/横线贴花；枪托有黑色斜杠和橙色后段，下护木前白后橙带黑色 `+` 标，上护木白底绕橙色环带，枪管前端有一圈橙色环；弧形弹匣为黑色（带交叉格线、白 `+` 与橙色底段白条纹贴花），黑色握把底部带橙色斜标。弹匣底板随弹匣退出。
- 三把手枪的照门、准星、背板和印字与套筒一起运动，弹匣沿握把倾角退出。USP 的消音器留在枪身上。USP 为消音型「印花集」外观：珍珠白套筒与长消音器（146–415mm，套筒前端细黑环过渡），套筒侧面贴黑色 `XX`、十字小标与条形码贴片并带后部防滑纹；下枪身细白导轨条配黑色下部，黑色握把带白色条纹与弹匣底部一圈白色底板。格洛克 18 为原版配色：蓝黑金属套筒、后部竖直防滑槽与暗刻型号字标，沙色（tan）套筒座/护圈/握把、细颗粒防滑贴片与黑色弹匣底板。沙漠之鹰为「印花集」外观：保留上部斜面套筒，珍珠白套筒配爱心、`XX`、棋盘方格与条形码贴片、后部细斜防滑槽、圆盘保险杆、白色海狸尾与照门准星；白色上导轨条下接黑色下枪身与皮卡汀尼导轨齿，黑色细颗粒握把带底部浅色条纹。
- `butterflyGloves.js` 沿腕部到指根生成连续手套曲面，指根有独立起伏，四指和拇指分节弯曲，袖筒从腕带下方渐宽。待机时右手横握双柄，掌根向小指侧偏转，拇指沿柄伸向刀根，刀尖在准星下方朝向左前。右袖口内圈固定在腕带下，沿袖筒逐圈过渡到前臂方向，前臂相对腕带最多弯折 0.56 弧度。左手在左下方微张，攻击时屈指撤下。手背缝边与腕带随手掌翻转。
- `butterfly.js` 用连续截面生成双面刀刃、凹槽、刀背防滑齿和磨面。双柄带贯穿槽孔、黄铜饰条、尾部间隔块与扣片，两侧销轴带垫圈和六角芯。每个转动部件内的固定网格按材质合批。
- `butterflyTracks.js` 的切出轨道长 0.79 秒，从合柄提腕开始，甩开副柄，再展开刀片、扣拇指、收拢其余手指。检视长 2.59 秒，右手和袖筒沿腕轴一起翻转露出掌心，刀柄绕拇指与食指间的夹持点翻转，双柄张开停留后收回。刀根绕主柄销轴转，副柄销轴随刀根移动。提前按 F 会等切出完成。切出或检视中按攻击键，从当前姿势过渡到挥刀轨道，轻击需 0.10 秒，重击需 0.12 秒。
- 蝴蝶刀首刀参考爪子刀的节奏，先沉腕至左下蓄力，约 0.15 秒开始抬腕，刀尖斜向右上掠过准星附近，随后从低位收回。首刀冷却结束后 0.32 秒内再点左键，第二刀翻腕后从右上向左下反扫。两刀都合拢双柄，由持刀手带动刀面转动并向前送腕。主挥期间左手退让，收刀时恢复出刀前的走动起伏相位。冷却中点击不排队。第二刀后、超时、重击、检视、打开选择面板、切换武器、补给、失焦或退出第一人称后，下次轻击从首刀开始。
- 右键重击先压腕，四指让出柄尾，合拢的双柄绕掌心换向后重新握紧。前臂伸向左前方，刺出后继续向左送腕，刀尖抬起，随后沉腕换回正握。`turn` 控制合柄换向，`spin` 控制检视翻转，`thumbReach` 控制拇指伸展。两次轻击都在各自出刀后 0.20 秒结算，重击在 0.30 秒结算。
- 命中只走一条路：传了 `onShot` 就由它结算（战斗模块），没传就直接用 `traceWorld` 查地图。两种情况射线都从相机出发，枪口只做视觉。`onShot` 的返回值就是唯一结果，不会因为返回值再查一次地图。
- 近景武器按同一部件内的材质合并固定网格。步枪机匣、枪机、弹匣各自合批，手枪套筒和弹匣保留独立网格。手指保留各节关节 pivot 层级与 `pose`/`indexJoint` 接口，每个关节 pivot 内的指根球/指节/指尖合并为 1 个按 `(是否指根, 宽度, 节长)` 模块级缓存共享的几何（登记在 `hands.js` 的 `sharedHandGeometries` 中），单手网格从 36 个降到 17 个（含前臂）、默认步枪近景从 89 降到 51 个 Mesh。手部所有 Mesh（含手掌合批网格）统一设 `frustumCulled = false` 并禁用 `raycast`。扳机和枪口保留原有节点。枪口火焰、曳光、弹孔、碎屑、划痕与火花特效使用 `weapons/effects.js` 的材质/网格池，回收时只隐藏归还、不在每发生命周期结束时 `dispose()` 材质，`createCarbine.dispose()` 才统一释放池内材质（共享几何、贴图与共享手指几何不释放）。
- 射程固定 72 世界米，刀距 2.1，不再乘任何地图比例。
- 近景层用独立相机，基准垂直视野为 60°，与世界相机的视野设置互不影响。`frameViewmodel()` 在枪械窗口宽高比低于 1.15、持刀低于 1.55 时扩展纵向取景。枪械和爪子刀待机时按底边对齐，爪子刀主挥段用 `knifeLift()` 补偿取景偏移。蝴蝶刀待机时把新增高度的四分之一留在下方，给武器图标留出空间，攻击时随抬腕逐渐居中。
- M4A1、AK-47 共用 `constants.js` 的 `RIFLE_VIEW` 与 `RIFLE_ROLL`。枪身从画面右下延伸，待机侧倾 8°，枪口位于准星右下。两把步枪的支撑手锚点分别贴合各自的护木，左掌从下方托住枪身，拇指沿护木近侧搭住，其余手指绕向另一侧。右手三指扣握把，拇指贴住后侧，食指单独随扳机屈伸。USP 的双手握持使用 `PISTOL_VIEW`。掌面、手背护垫与护腕按材质合批。
- `knifeMotion.js` 分别生成爪子刀的深色刀脊、主磨面、内弧刃口和带指槽的握柄。指环两面有金属衬圈，柄身带防滑纹和三枚固定销。固定部件在 `knifeView` 下的 `knifeParts` 内缩放后合批，以指环中心为旋转支点。右手反握，待机时指环朝中线，刀尖朝右上。左手在左下微张。
- 从其他武器切到爪子刀时播放 0.66 秒的 `KNIFE_DRAW`。右手从右下提起，食指扣住指环，刀尖先下垂再经左上方顺时针翻向右侧，约 0.39 秒接柄，随后左手抬起、右手落回反握。提前按 F 会等切出结束，攻击会从当前姿势过渡到挥刀并沿用原命中时刻。已持爪子刀时重复按 3 不重播。
- 左键轻击 `KNIFE_SLASH` 先下沉到左下，刀尖朝左，向右上方横扫，随后从右下复位。右键重击 `KNIFE_STAB` 沉腕后翻掌上挑，再从外侧收回。两条轨道使用共享切线的三次插值，从 `KNIFE_IDLE` 开始并回到同一姿态。`placeKnifeArms()` 将肘部锚点换算到手腕局部，`elbowX` 决定前臂来向，`withdraw` 控制左手退让。
- `KNIFE_ATTACKS` 规定轻击 0.48 秒、0.20 秒命中，重击 0.62 秒、0.30 秒命中。两种攻击仍通过同一条 `onShot({ weapon: 'knife', ... })` 结算，伤害相同。画布上的 `contextmenu` 被屏蔽。
- 第一人称按 `F` 检视一次，切换武器时按下会等新武器抬稳。按住左键、攻击冷却、挥刀或换弹期间不接受检视。重复按键不会重播。开火、挥刀、有效换弹、切换武器、补满弹药、失焦或退出第一人称会终止检视。检视本身不消耗弹药，不触发命中。
- `inspectMotion.js` 与挥刀共用 `poseTrack.js` 插值。M4A1 横过枪身展示机匣（3.90 秒），USP 举枪后翻腕展示套筒（3.42 秒），爪子刀绕食指转一圈、翻掌停留、反转收刀（2.71 秒）。`withdraw` 控制副手退让，`show` 让窄屏近景逐渐居中并扩大取景范围，世界相机保持不变。
- `tests/weapon-inspect.test.mjs` 检查七种武器的切换与检视、独立弹药、打断和两种刀具的刀尖投影。蝴蝶刀另测静止与跑动中的斜向挥刀、沉腕收刀、检视期间的腕角和袖口接缝、双销轴间距、展示时的拇指位置、提前检视和抢攻命中时机，并在四种窗口比例下检查翻腕方向、命中时的刀尖位置、合柄和复位。
- `tests/weapon-views.test.mjs` 检查两把步枪的护木握点、食指与扳机的配合，以及各武器的活动组件层级。
- `tests/viewmodel-pose.test.mjs` 检查 16∶9、4∶3 和 811×850 侧栏的枪口与刀尖投影、命中方向、插值和复位。
- `dispose()` 可重复调用：移除键鼠与失焦监听、HUD、进行中的池化特效（先归还池再统一释放池内材质）、加在世界场景上的枪口灯，以及实例独占的近景几何与材质；`resources.js` 里的共享几何与贴图、`sharedHandGeometries` 里的共享手指合并几何不释放。


## 第一人称 `firstPerson.js`

四个场景都调用 `createFirstPersonView({ camera, domElement, controls, subject, getLookScale, getFov, allowToggle = true, showCrosshair = true, lockOnClick = true })`。`getLookScale` 缺省时为 1，`getFov` 缺省时保持相机视野。默认监听 V，并忽略按住连发以及 Ctrl / Alt / Meta 组合键。信标测试场将三个布尔选项都设为 `false`，固定第一人称并使用自己的 `#reticle` 和操作面板。炙热沙城 5v5 同样 `allowToggle: false`，并设 `lockOnClick: false`，指针锁定改由对战菜单和点击画布处理。它通过 `setFacingYaw(yaw, pitch = 0)` 在开局和接管队友时设置视线。

- 进入时保存相机相对轨道目标的偏移（过短时用 `(3.5, 2.2, 5)`）。有 `subject` 时按它的世界朝向设水平角，俯仰归零；否则从轨道偏移计算角度。随后关闭已传入的轨道控制、隐藏角色并显示已启用的准星。`enter()` 默认请求指针锁定，`enter({ lock: false })` 略过该请求。
- 锁定时用 `movementX/Y`；未锁定时只接收画布上的鼠标位移。基础灵敏度是 `0.0026` 弧度/像素，再乘 `getLookScale()`。俯仰限制为 `±(π/2 - 0.02)`。锁定变化附近丢弃约 90 毫秒内的鼠标事件，切换移动来源时重建坐标基准；单轴锁定位移夹到 110 像素，未锁定且任一轴跳变超过该值时丢弃事件。
- `apply(eyeWorld)` 设置相机世界坐标及视线方向。未处于第一人称时直接返回 `false`。`facingYaw()` 返回水平视线对应的角色 Y 轴旋转角。
- `setCrosshairSpread(px)` 将准星四条线向外推，最多 40 像素，中心圆点不动。准星样式来自 `playSettings.js` 的 `getCrosshairSettings()`：颜色（默认 `#3ddc6a`）、大小倍率（0.5–2，缩放线长、线宽与圆点）与形状（`cross-dot` 十字加圆点、`cross` 十字、`dot` 圆点、`circle` 圆环），订阅 `onCrosshairSettingsChange` 实时重排，纯布局函数为 `applyCrosshairStyle(nodes, config, spread)`。荒漠迷城叠加移动、腾空与开火间距，炙热沙城 5v5 只使用开火间距。炙热沙城自由跑图与核子危机的准星保持合拢。
- Esc 释放指针锁定并保持第一人称。默认点击画布可重新锁定。炙热沙城 5v5 由场景接管点击事件，信标测试场点「继续控制」。允许按 V 退出时，恢复轨道视野与相对目标的偏移，恢复角色可见性并隐藏准星。

## 游玩设置 `playSettings.js`

`createPlaySettings({ withSound = true } = {})` 在「返回目录」旁添加「设置」按钮。打开面板时会释放指针锁定。核子危机和炙热沙城自由跑图传 `withSound: false`，设置面板不显示音效。炙热沙城 5v5 传 `withSound: true`。荒漠迷城使用默认值。设置中的音效默认关闭。信标测试场没有设置面板，创建渲染器时会读取已保存的性能模式，视野固定为 90°，3v3 的玩家武器传 `getSound: () => true`。

| 设置 | 范围 | 默认 | 步进 |
| --- | --- | --- | --- |
| 移动速度倍率 | 50%–250% | 100% | 5% |
| 第一人称鼠标灵敏度倍率 | 25%–300% | 100% | 5% |
| 第一人称视野 | 70°–110° | 90° | 1° |
| 性能模式 | 关 / 开 | 关（默认画质：`min(devicePixelRatio, 2) * 0.78`） | — |
| 阴影贴图 | 说明文字 | 关（不可开） | — |
| 准星颜色 | 取色器 + 6 个预设色块 | `#3ddc6a` | — |
| 准星大小 | 50%–200% | 100% | 10% |
| 准星形状 | 十字加圆点 / 十字 / 圆点 / 圆环 | 十字加圆点 | — |

准星设置与移动、视野等设置写入同一个 `localStorage` 键 `3dmodel.playSettings`（字段 `crosshairColor`、`crosshairSize`、`crosshairShape`），读取时校验颜色格式、夹住大小范围并校验形状枚举。修改后立即通过 `onCrosshairSettingsChange` 通知第一人称准星刷新，无需重新进入第一人称。

模块加载时 `fastOutputEncode.js` 把 `sRGBTransferOETF` 换成 Chilliant 三次 sqrt 逼近，避开片元 `pow(rgb, 1/2.4)`。四个场景都调用 `createSceneRenderer(exposure)`，通过 `webglContextAttributes()` 将抗锯齿设置直接传给 Three.js，其他画布的 `getContext` 不受影响。默认开 MSAA。性能模式下刷新后关闭 MSAA。

`createPerfStats()` 调用 `attachPixelRatioCap(renderer)`，关闭阴影贴图并包装实例的 `setPixelRatio`。默认绘制像素比为 `min(devicePixelRatio, 2) * 0.78`。1280×720 视口、DPR 1.5 时对应 1497×842，CSS 画布铺满窗口。性能档为 `min(devicePixelRatio, 1)`，在 DPR 为 1 的屏幕上会比默认档绘制更多像素。

返回 `{ moveScale, lookScale, fov, sound, performance }`，各属性都是读取当前值的函数。三个跑图场景共用 `localStorage` 键 `3dmodel.playSettings`。无法读取或解析时用默认值；数值非有限用默认值，有限但越界则夹到边界。只有显式保存 `sound: true` 或 `performance: true` 才打开对应项（旧版本存过的 `highDpr` 不再读取，默认就是完整画质）。存储写入失败不影响当前页操作。

## 性能面板 `perfStats.js`

`createPerfStats({ renderer, scene, camera, renderFrame, name = '' })` 返回 `{ beginFrame, endFrame }`，用于包住每帧。标题名为 `dust2`、`nuke`、`bazaar-free`、`bazaar-game` 或 `defuse-lab`。无论是否带 `?stats`，都会先调用 `attachPixelRatioCap(renderer)` 应用当前画质档的像素比规则，并关掉阴影贴图 pass。未带 `?stats` 时不创建面板，两个方法为空。

开启时把 `renderer.info.autoReset` 设为 `false`。`beginFrame()` 重置渲染统计并记下 JS 起点，`endFrame(now)` 记录 JS 耗时与帧间隔；同帧多次 `render` 的绘制统计会累加。

- 用最近 120 帧的环形缓冲；帧间隔只计大于 0 且小于 300 毫秒的值，JS 耗时不受此过滤。攒够 8 帧后约每 250 毫秒刷新左上角的 `#perf-stats`。
- 面板包含帧率、平均 / P95 / 最大帧时间、JS 平均 / P95、调用数、三角面、几何体、贴图、像素比及绘制缓冲尺寸。
- 主场景、主相机及渲染器挂在 `window.__perfScene`、`window.__perfCamera`、`window.__perfRenderer`；`window.__perf.snapshot()` 返回当前统计数值。面板和脚本均按排序后的第 `ceil(N × 0.95)` 个样本计算 P95。`window.__perf.renderFrame()` 使用与主循环相同的绘制函数重画当前画面，包含启用的近景层，不推进模拟。信标测试场还会挂载 `window.__defuseLab`，可用 `getState()`、`getPlayerPosition()` 和 `getViewActorId()` 检查回合和观战状态。炙热沙城 5v5 在导航就绪后挂载 `window.__dust2Match`，提供 `combat`、`navigation`、`rules`、`world`、`camera`、`bombVisual` 与 `getViewedId()`。已记录的采样及测量口径见 [perf/baseline.md](../perf/baseline.md)。

炙热沙城的导航缓存预热由场景自身调度，具体行为见 [炙热沙城](dust2.md)。共享静态合批接口未因本轮导航调整而改变。
