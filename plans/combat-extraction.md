# 荒漠迷城战斗系统拆分计划与历史任务卡

**当前状态**　A 阶段的共享战斗、武器、射线、命中结算和荒漠迷城适配已实现，见[共享模块](../doc/shared.md)和[荒漠迷城](../doc/bazaar.md)。B 阶段的 Dust2 波次试点未接入。炙热沙城已有独立的 [5v5 爆破与自由跑图](../doc/dust2.md)，`?mode=game` 不会启动波次。`tests/dust2-combat.test.mjs` 现用于 5v5 对战。

第 0–4、6 节保留基线 `bbcb848` 的原始任务安排、旧目录与拟定接口，供追溯拆分过程。第 5 节按现有实现列出复查条件，未记录的浏览器验收结果不作推定。

## 0. 原计划的派工与停点

**可直接复制的首轮指令：**

> 在本仓库执行 `plans/combat-extraction.md` 的 A00，且仅 A00。先读 `AGENTS.md`、本计划第 0–2 节和 A00；以当前工作树为准。按卡片列出的检查取证，按第 6 节回报，然后停下。不要直接实现后续卡，不提交、不推送。

后续指令把 `A00` 换为下一张卡号，并附上上一张卡的交接。不同会话继续时，用卡号与证据恢复，不依赖聊天历史。

| 授权范围 | 顺序 | 停点 |
| --- | --- | --- |
| A：提取共享能力，保持已有地图体验 | A00 → A01 → A02 → A03 → A04 → A05 → A06 → A07 → A08 | **A08 通过即交付**；Dust2、Nuke 不新增玩法，首页不变。 |
| B：用第二张地图验证复用，只在明确授权后执行 | B01 → B02 → B03，依赖 A08 | B02 可只通过直达 URL 验证；B03 才改首页。 |
| 不在范围 | Nuke 接入、跨层寻路、敌人爬梯、新武器、重做 AI、合并三张图的物理或主循环 | 不为这些功能预建框架。 |

**执行规则：** 每卡先读前置证据，再读列出的文件，按函数名定位；历史行号不是修改指令。只改白名单，目录搬迁只改路径，不顺手格式化。若需扩大白名单、改冻结接口或覆盖用户已有改动，列出路径与原因并停下。允许新增卡片明列的测试，但禁止安装新测试框架、批量清理文件或改锁文件。除非另获授权，不操作 Git 提交、切分支、重置或推送。每卡验证完成后停；只有明确收到“连续执行 A 阶段”时，才可在本卡通过后进入下一卡。

## 1. 拆分前的代码基线

| 从哪里读 | 基线行为与保留原因 |
| --- | --- |
| `src/scenes/bazaar/main.js`：`createCarbine`、`player`、`createCombat`、`animate` | 自由/游戏模式都创建武器；只有 `?mode=game` 创建战斗。第三人称不能开火，但波次继续。世界先渲染，武器近景后渲染。 |
| `bazaar/combat.js`：`beginWave`、`spawnDue`、`finishWave`、`restartWave`、`resolveShot`（本节场景简称均在 `src/scenes/` 下） | HP、护甲、击杀属于战斗。清波同时补弹匣和备弹；阵亡只重开当前波，不主动补弹。调度器会向波次条目写 `spawned`。 |
| `bazaar/gun.js`：`aimShot`、`tryFire`、`update` | 弹药与换弹属于武器；`setVitals` 仅更新显示。射线从相机位置发出，枪口只负责表现。当时 `onShot` 返回 `null` 会再查墙；枪和刀各有一个命中特效分支。 |
| `bazaar/combat/wavePlan.js`、`bazaar/enemy.js`、三个场景的 `physics.js` | 南凹槽、货车、阳台是地图内容；当时敌人直接读取 `world.rooms`，用本图物理，死亡下沉写死世界高度 0。Bazaar 无平台时地面是 0，Dust2/Nuke 无地面时是 `-Infinity`；不能互换。 |
| `bazaar/gun/constants.js`、`gun/resources.js`、`combat/effects.js` | 当时枪械射程是 `48 × MAP_SCALE = 72` 世界米。后两者在模块导入时就建 Canvas 贴图；未使用的地图不应因静态导入而付出这笔成本。 |
| `index.html`、`dust2/main.js`、`nuke/main.js` | 两张跑图有共享第一人称和设置，没有武器/波次。首页弹窗按钮写死 Bazaar 路径；给另一张卡片加 `data-modes` 本身不会修正跳转。 |

## 2. 原计划的接口约定

以下是跨卡交接契约。使用 JS ESM、显式 `.js`、既有 `@shared` 别名；不加 TypeScript、ECS、全局事件总线或第二个动画循环。

| 接口 | 输入/返回及职责 |
| --- | --- |
| `profile` | `{ id, spawns, planWave(n) }`。`spawns[key] = {x,y,z,path}`，出生坐标为最终世界米，Y 必填、可为负；`path` 为世界 `{x,z}` 数组，固定敌人可为空。计划条目为 `{spawnKey,kind,delay}`，`kind` 仅 `walker` 或 `stationary`，`delay` 为非负有限秒。地图数据只读；每波创建独立的运行队列。难度曲线 `waveTuning(n)` 为共享默认值。 |
| `arena` | `{groundAt(x,z,r,feetY), tryMove(position,dx,dz,r), traceWorld(origin,dir,reach,options), gravity, isOutOfBounds(position)}`。`tryMove` 原地改 X/Z，并返回是否移动。`groundAt` 保留各图脚底语义；没有地面不是 0。`traceWorld` 只查地图几何，返回最近的 `{distance,point,normal}`（世界坐标）或 `null`；不混入敌人、枪模、特效。 |
| `player` | 沿用 `{group,setVitals({hp,armor,kills}),refillAmmo(),respawn()}`。场景负责重生位置、朝向、脚底、跳跃和镜头；战斗不得读取 CT 模型或修改地图的移动状态。 |
| `createCombat` | `createCombat({scene,camera,arena,profile,player,hudRoot,getSound,onState})`。`start()` 只从 idle 开第一波；`restart()` 只在 dead 时重开当前波；保留 `update(dt)`、`resolveShot(shot)`、`dispose()`。现有 `hurt`、`playing`、调试查询若有调用方须保留；`?debug` 由入口按需挂载，发布版不新增全局对象。 |
| `createCarbine` | 保留当前工厂名和 `isFirstPerson/getSound`、`update/kick/render/crosshairGap/setVitals/refillAmmo`；以 `traceWorld` 替代 `target`，增加 `hudRoot`、`dispose()`。`onShot` **可不传**；若已传，它是唯一结算者，不允许按返回值真假决定是否再查地图。 |
| `shot` / `ShotResult` | 输入 `{weapon,origin,direction,reach}`，方向归一化。输出三选一：`{kind:'miss'}`、`{kind:'wall',point,normal}`、`{kind:'enemy',point,normal,killed,damage}`。只有 wall 留墙痕；敌人命中反馈只触发一次；miss 的视觉终点为 `origin + direction × reach`。消费方显式分支，不可用 `Boolean(result)` 判断是否命中。 |

**三条不变量：** `shared` 不 import 任何 `scenes`；`weapons` 和 `combat` 不互相 import，由场景接线；`world`/碰撞/相机/玩家移动仍归各场景。枪械和角色数值除卡中明确写出的兼容修复外，一律不调。

## 3. A 阶段原任务卡（已实现共享模块）

以下每卡“写”列就是源码与测试白名单。统一门槛：凡改 JS，执行本卡验证后再跑仓库根目录的 `npm run build`，退出码必须为 0；已有测试从建立之日起不得退化。浏览器项不能用构建代替。

### A00｜取基线，不改源码

- **前置/写：** 用户授权执行；不写跟踪文件。读 `AGENTS.md`、`package.json`、`doc/{architecture,bazaar,shared}.md` 和第 1 节的入口函数。
- **动作：** `git rev-parse --short HEAD`、`git status --short`。基线不同不回退：只对比本计划涉及的导出和行为。若冲突影响目标文件，先报差异。执行 `npm run build`；必要时用 `npm run dev -- --host 127.0.0.1` 打开本地页面，使用终端实际返回的端口。
- **验收：** `/src/scenes/bazaar/?mode=free` 按 V 可试枪，无波次 HUD；`/src/scenes/bazaar/?mode=game&debug` 初始 idle，按 G 后 countdown→fight，`window.__combat.debugPlayer()` 可读；Dust2/Nuke 无参页无武器 HUD。记下构建结果、实际行为、已有偏差。依赖缺失或没有交互环境时标为 BLOCKED，不伪造基线。

### A01｜隔离地图波次数据和可变队列

- **前置：** A00 PASS。**写：** `src/scenes/bazaar/{combat.js,combatProfile.js,main.js,combat/wavePlan.js}`、`tests/combat-wave.test.mjs`。
- **动作：** 把原 `SPAWNS`、`BALCONY` 和 `wavePlan` 的**编排**原样转到 `combatProfile.js`，导出 `bazaarCombatProfile`；地面点补 `y:0`，阳台保留 `3.7`。把本地 `combat/wavePlan.js` 改为纯函数 `waveTuning(n)`、`buildWaveQueue(profile,n)`；后者按第 2 节校验非空计划、点位名、有限坐标/延迟、类型，再返回全新的可变队列。`beginWave` 调用它，`spawnDue` 只写队列不写 profile。`main.js` 注入 profile；历史 re-export 先查消费者再调整。
- **验收：** `node --test tests/combat-wave.test.mjs`。断言首波 3 人、延迟 `[0,1.4,3.2]`；第 2 波 5 人，第 3 波 7 名移动敌人+2 名固定敌人，第 5 波 9+1；冻结输入仍能两次构建同波，第一次标记不影响第二次。空计划/未知点位/非法 Y 报出地图及波号，不进入 fight。此卡不改 AI、伤害或波间奖励。

### A02｜让敌人只向地图询问移动、地面和遮挡

- **前置：** A01 PASS。**写：** `src/scenes/bazaar/{combatAdapter.js,enemy.js,combat.js,main.js}`、`src/shared/worldTrace.js`、`tests/combat-arena.test.mjs`。
- **动作：** `createBazaarCombatArena(world)` 包装原 `groundAt`、`slideMove`、`GRAVITY`；原先非 `open` 房间的 X/Z 禁入检查移入 `tryMove`，不改 `rooms` 和玩家镜头。Bazaar 有地面兜底，可对有限且正常的地图位置返回不越界。`worldTrace.js` 提供无 DOM 的 `createWorldTrace(target)`，由 arena 绑定 `world.group`；调用方传近端阈值、末端余量、是否要求面/翻转法线。保留原差异：玩家命中阈值 `>0.05`；敌人发射 `>0.4`；视线检测排除终点前最后 `0.02` 米。自由试枪原有法线朝向不要改。
- **动作：** `spawnEnemy` 改收 `arena`，控制器和敌人的世界射线均走 `traceWorld`；敌人固定站位仍不做地面吸附。死亡动画按死亡位置和当地楼面处理，不再夹到世界 0：保留 Bazaar 地面死亡不向下穿地、原阳台敌人可缓慢下沉的观感，负楼层绝不瞬移。若敌人越过地图下界，回收该实例、释放活跃名额，不给击杀奖励。不要把单次 `groundAt === -Infinity` 当成立即死亡。
- **验收：** `node --test tests/combat-arena.test.mjs`。用轻量地图几何/本图物理验证封闭房间不可进、开放棚子可进、射线取最近有效墙面和端点容差；用浏览器或独立无 DOM 高度函数测试负高度死亡帧和越界清波。`enemy.js` 不再读取 `world.rooms`、`world.group` 或导入本地 `physics.js`。本卡先保留武器旧回调协议。

### A03｜统一一次开火的结算，防止空击二次查询

- **前置：** A02 PASS。**写：** `src/scenes/bazaar/{combat.js,gun.js,main.js}`、`src/shared/shotResult.js`、`tests/combat-shot.test.mjs`。
- **动作：** 在无 DOM 的 `shotResult.js` 放最小的结果分派/最近命中选择函数，供实际代码与测试共同调用。`resolveShot` 比较最近墙面与存活敌人命中盒；等距按原逻辑由墙挡住，伤害只结算一次。`aimShot` 只选一个解析器：game 调战斗，free 不传 `onShot`、直接调用 `traceWorld`。保持射线从相机出发。`main.js` 用已初始化的可空引用或惰性回调解决 gun/combat 相互接线，禁止构造期读取未初始化的 `const combat`。
- **动作：** 同时检查 `tryFire`（枪）与 `update` 内延时刀刺两处分支。显式消费三态，miss 对象虽为真也不能生成弹孔/划痕；敌人返回值不再靠旧 `impact.enemy` 识别。不要把 `mark` 近景节点暴露给战斗。
- **验收：** `node --test tests/combat-shot.test.mjs`。用计数替身断言 game 的 miss、wall、enemy 均只查一次地图；free 不调用战斗且只查一次。墙更近/等距不扣血，敌人更近只扣一次；浏览器核对枪和刀各自的墙痕、空击、敌人命中表现。

### A04｜只搬战斗文件，不改玩法

- **前置：** A03 PASS。**写：** 下列源/目标文件，以及 `src/scenes/bazaar/main.js`、`tests/combat-wave.test.mjs` 内的导入路径。
- **迁移表：** `src/scenes/bazaar/combat.js` → `src/shared/combat/createCombat.js`；`bazaar/enemy.js` → `src/shared/combat/enemy.js`；`bazaar/combat/{wavePlan,effects,audio,hudDom}.js` → `src/shared/combat/` 下同名文件（后几项的 `bazaar/` 都是 `src/scenes/bazaar/`）。保留地图的 `combatProfile.js`、`combatAdapter.js`。入口改从 `@shared/combat/createCombat.js` 导入。测试在 Node 中用相对路径，不依赖 Vite 的别名解析。
- **验收：** 全仓搜索旧文件的导入和坐标引用：生产代码无旧导入；共享战斗里无 `BALCONY`、`southLeft`、Bazaar 物理/常量导入。测试中地图配置用本地 profile，规则用共享纯函数。`node --test tests/combat-wave.test.mjs tests/combat-arena.test.mjs tests/combat-shot.test.mjs` 通过。不要搬 `operator.js`。

### A05｜只搬武器文件，解除对地图比例的依赖

- **前置：** A04 PASS。**写：** `src/scenes/bazaar/gun.js` → `src/shared/weapons/createCarbine.js`；`src/scenes/bazaar/gun/*.js` → `src/shared/weapons/` 下同名文件；`src/scenes/bazaar/main.js` 的武器导入。通配仅表示白名单，移动前逐个核对文件清单。
- **动作：** 改内部相对路径，`constants.js` 的 `RANGE` 固定为当前世界米 `72`，刀距保持 `2.1`；删除对 Bazaar `MAP_SCALE` 的导入。不改模型、材质、动画、武器输入、数值或设置；不在公共入口静态重导出带 Canvas 初始化的模块。
- **验收：** 搜索 `src/shared/weapons` 无 `scenes`、`MAP_SCALE`、`combat/` 导入。Bazaar free 能切 1/2/3、开火、R 换弹、显示准星；第三人称不开火、无武器近景。无参 Dust2/Nuke 未导入武器模块。运行 A04 三个测试和构建。

### A06｜收回战斗侧生命周期与调试副作用

- **前置：** A05 PASS。**写：** `src/shared/combat/{createCombat,hudDom,effects,audio}.js`、`src/scenes/bazaar/main.js`。不改武器模块。
- **动作：** `createCombat` 接受 `hudRoot/getSound`，不读取 `location`、不注册全局 G 键；在 Bazaar 入口注册唯一 G 处理器，直接用 `onState` 消除提示，删除提示里的重复监听。点击遮罩与 3 秒自动重开共走 `restart()`；阶段保护允许重复调用无副作用。维持 `?debug` 的 `debugPlayer/debugEnemies/debugEnemiesRaw` 行为，入口负责挂载/解除 `window.__combat`，仅清理属于自己的引用。
- **动作：** HUD 追加到传入根节点；`dispose()` 可重复调用。清除 banner 和枪口灯的 timeout、HUD 监听/节点、敌人、伤害数字和实例独有特效/灯光，关闭实例创建过的音频上下文。`Sprite.geometry` 或攻击效果模块缓存的几何/贴图可能是共享资源，不因某一个实例退出而释放；伤害数字独有的材质与 CanvasTexture 由本实例释放。入口新增的监听也需有对称销毁路径。
- **验收：** 在同一页面、同一宿主根节点中“创建→启动→销毁两次→再创建”；不通过整页刷新代替。按一次 G 只出现一次倒计时，只有一组波次 HUD；销毁后旧实例不响应；伤害数字和灯光未自然消失时销毁也无残留/延时异常。调试开关开/关各查一次。

### A07｜补齐武器销毁，保持两种模式与帧顺序

- **前置：** A06 PASS。**写：** `src/shared/weapons/{createCarbine,hud,audio,effects,viewmodels}.js`、`src/scenes/bazaar/main.js`。仅若 A06/A07 需要可重复装卸，允许这两卡共用 `tests/fixtures/combat-lifecycle.html` 作局部浏览器夹具，不建测试服务框架。
- **动作：** 武器 HUD 使用 `hudRoot`；键鼠/blur 监听使用可移除的具名函数或实例级 `AbortController`。`dispose()` 移除 HUD、进行中的效果和加在**世界 scene** 的武器闪光灯，释放实例独占近景几何/材质与音频；`gun/resources.js` 迁来的缓存不随实例释放。把本次新增的战斗/武器拆卸接到场景释放流程；若使用 `pagehide`，不要在可恢复的 bfcache 页面销毁而不重建。
- **动作：** 保留 free 有枪无战斗；仅 game 导入/创建战斗，按 G 才启动。保持帧顺序：玩家/世界 → 可选战斗 `update` → 相机与 `kick` → 武器 `update` 与准星 → 主场景 `render` → 武器 `render`。不替换 `createFirstPersonView`，不改 WASD 或 `?spawn=ct` 的首次覆盖；战斗重生仍回 `SPAWN_GAME`。
- **验收：** 同页重建后，在第一人称单点一次手枪只消耗 1 发，旧 HUD/灯光不叠加；连续两次 `dispose` 不报错。切 V 时近景消失、波次不停。free 页面无 `#wave`，仍有武器；game 的 `?spawn=ct` 首次覆盖与阵亡返回默认游戏点都成立。

### A08｜验收首轮并同步实现文档，停在这里

- **前置：** A07 PASS。**写：** `doc/{shared,architecture,bazaar}.md`；仅当 `AGENTS.md` 的原检索条目确因迁移失效时更新对应条。发现代码缺陷回到所属卡修，不在本卡顺手修。
- **自动验收：** 运行 A04 的三个具名测试、`npm run build`、`git diff --check`。检查 `src/shared` 无场景反向导入，`combat`/`weapons` 互不导入，Dust2/Nuke 源码与首页在 A 阶段未改。将已实施接口写入 `doc/`，不要写入 B 阶段设想。
- **浏览器验收：** 按第 5 节 R1–R6 全部核对；对比 A00。附实际使用的 URL、观测值、未验证项。`?stats` 有可比环境时记录相同模式/机位/敌人数的 JS 与绘制调用；不可比就注明，不设虚构门槛。
- **完成条件：** 自动及必需浏览器检查均 PASS。交付 A 阶段文件清单、测试摘要、剩余 B 阶段范围；不自动接 Dust2 或修改首页。

## 4. B 阶段原提案（未接入，入口和测试假设已过时）

### B01｜仅编写 Dust2 地图配置与适配，不启用入口

- **前置：** A08 PASS + 明确授权 B。**写：** `src/scenes/dust2/{combatProfile,combatAdapter}.js`、`tests/dust2-combat.test.mjs`。
- **动作：** 对照当前 `layout.js` 的 `FLOORS/RAMPS` 和 `physics.js`，沿 A 大→A 斜坡挑一条不需跳跃的短路线；通过物理查询逐段核实，不凭旧地图截图或玩家出生点表猜值。明确敌人出生 Y、世界路点、非空一波；试点 `planWave(n)` 对所有正整数重复这套阵容，继续借用默认难度，避免清完首波卡死。复用本图 `groundAt/slideMove` 与共享 `createWorldTrace`，保留无地面 `-Infinity`，以本图既有坠出边界判越界。不要将 `rooms` 整体禁入。
- **验收：** `node --test tests/dust2-combat.test.mjs` 验配置/适配的纯部分；浏览器真实 world 验证 `x=24,z=21.5` 附近的桥下（脚底 `-1`）与桥面（脚底 `5`）分别能站在各自层、上下射线被板挡，并实走候选路线。若工作树地图坐标已变化，记录经重新实测的替代点，不改地形来迁就测试。

### B02｜只给 Dust2 的显式 game 模式接入

- **前置：** B01 PASS。**写：** `src/scenes/dust2/main.js`、`doc/dust2.md`。**不得改任何 `src/shared` 或 Bazaar 文件**；需要改共享接口说明复用验证未通过，应停下回报。
- **动作：** `?mode=game` 才动态导入两套共享能力、启用音效选项并装配 `player/profile/arena`；无参及 free 继续原有无枪跑图。游戏模式首次出生/重生选 B01 已核实、能到试点路线的玩家点；已有 `?spawn=` 跑图语义保持。接入 A07 的帧顺序与销毁；复用本地图玩家、相机、点位 HUD。不开首页入口。
- **验收：** 直达 `/src/scenes/dust2/?mode=game` 可完整清一波、进下一波、阵亡重开；无参、`?mode=free` 和原有 `?spawn=lane` 均无武器和波次 HUD，点位/镜头/跑图正常。核对波次 HUD 不遮挡现有操作或点位提示。跑四个具名测试与构建。

### B03｜试点通过后再开放首页

- **前置：** B02 PASS + 确认公开试点入口。**写：** 根 `index.html`、`doc/{overview,dust2,bazaar}.md` 中受影响的入口描述。
- **动作：** 给已支持模式的卡片配置标题和各自的模式说明；两个按钮根据当前卡片的实际 `href` 构造 URL，不复用硬编码的 Bazaar 地址和“自由试枪”文案。Nuke 保持普通链接。保留取消、Esc、遮罩和带修饰键的原生链接行为。
- **验收：** 从首页分别核对 Bazaar 两模式、Dust2 两模式、Nuke 直达共五个目的地址，并验证取消不跳转。完成后停止。Nuke 地下 `-9.2`、垂直爬梯和跨层追踪只作为未来独立需求，不纳入本计划完成条件。

## 5. 当前浏览器回归检查项

| ID | 怎么验证 | PASS 标准 |
| --- | --- | --- |
| R1 模式隔离 | Bazaar 默认/free 各进一次，按 V 试枪；再进 game；访问 Dust2 默认页与 `?mode=free`、Nuke 默认页。 | Bazaar free 有武器无波次；game 初始 idle；Dust2 默认 5v5 可使用武器，自由跑图不创建对战实例但静态导入对战与武器模块。Nuke 不加载战斗和武器。两个场景均无波次 UI。 |
| R2 波次与补给 | Bazaar game 按 G；连续清前三波；清波前先消耗弹药，观察 HUD 与调试快照。 | 3 秒开战；前三波 3/5/9 人，第 3 波含 2 名固定敌人；同时存活 ≤5；清波间隔 6 秒，血 +25、甲 +20（上限 100），五把枪的弹匣和备弹补满。 |
| R3 阵亡与重开 | 在非首波、持未满弹匣时阵亡。分别试点击与等待，不在过程中换弹。 | 点击或 3 秒后只重开一次同一波，队列重新进场，HP/甲 100、击杀 0；重开本身不补弹。`?spawn=ct` 只覆盖首次出生。 |
| R4 击中、遮挡与漏击 | 对同一路径验证地图在前/敌人在前/完全落空；分别试枪与刀；再试第三人称。 | 墙挡住时不扣敌人血；敌人在前只受伤一次且不留墙痕；落空无墙痕；第一人称可用，第三人称不可用但波次继续。查询次数以 A03 的计数测试为准。 |
| R5 高度 | 检查 Bazaar 禁区/开放棚子和阳台固定敌人；使用 A02 的负高度样例。Dust2 可在自由跑图中单独检查桥下与桥面。 | 没引入一刀切的“室内禁入”；地下死亡不跳到 0；临时悬空可下落，越界敌人不永久占名额。 |
| R6 资源 | 同页挂载、运行至出现特效、销毁两次、再挂载。记录前后本实例节点/对象与一次输入结果。 | 不重复开波/开火，不重复 HUD，无悬挂回调报错；旧实例的敌人、伤害数字、灯光已移除，第二个实例贴图/材质仍正常。整页刷新或只看一帧不能证明通过。 |

## 6. 失败处理与交接模板

状态只用 `PASS` / `FAIL` / `BLOCKED`。若依赖未装、缺浏览器、起点已有失败，或需越过文件白名单，记 `BLOCKED`，附缺失条件；断言或行为不符记 `FAIL`，保留可复现步骤。在当前卡内修正后重跑；仍未通过就停，不删测试、不放宽断言、不用 Git 重置抹掉他人改动。**不把“测试已编写”“命令已给出”或“构建成功”当作交互验收完成。**

每卡结束复制以下交接到回复或派工记录；不必另建日志文件。接手者先检查前置证据与当前工作树一致，再开下一卡。

```text
卡号与状态：
基线提交 / 开始前已有改动：
实际读写文件（或只读）：
命令 → 退出码 / 关键断言：
浏览器 URL + 操作 → 实测结果（不适用注明原因）：
未验证项 / 阻塞 / 需用户决定：
下一张可执行卡；是否需要新授权：
```
