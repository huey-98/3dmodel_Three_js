# 不降画质的运行性能优化探索与实施计划

**当前状态**　P0（特效池化 + 预置枪口灯 + 空闲 `compileAsync` 预热）与 P1 的手指 pivot 共享几何合批已实现，并通过全量单元测试（262/262）、生产构建与新增回归测试；浏览器前后同口径复验数据见文末「落地复验」一节。画质档保持默认（MSAA 开、`INTERNAL_PIXEL_SCALE = 0.78`、阴影 pass 关、图集与材质参数不变）。此外顺手把 `src/scenes/defuse-lab/combat.js` 机器人曳光弹（原先每 0.11 秒新建并销毁一次几何和材质）改为池化复用 + 共享单位长度 BoxGeometry（`scale.z = length`），消除了 3v3 后期残余的曳光材质重编译。

## 落地清单（本次已实现）

1. **武器特效池化**（`src/shared/weapons/effects.js`）：枪焰、曳光、弹孔、双色碎屑、划痕、火花按池复用 `mesh + material`，回收只摘节点不 `dispose()` 材质；刀火花几何改为模块级共享。`createCarbine` 的特效到期和销毁路径统一走 `releaseGunEffect` + `disposeGunEffects()`（池内材质只在 `gun.dispose()` 释放一次）。
2. **战斗特效池化与伤害数字纹理缓存**（`src/shared/combat/effects.js`）：尘土、曳光、伤害数字池化复用，回收不释放材质；伤害数字 `CanvasTexture` 按 `String(amount)` 缓存，切换非空 `map` 只换 uniform 不换 program。`dispose()` 统一释放池材质与缓存纹理。
3. **预置敌人枪口灯**：`createCombat` 在传入 `renderer` 时让 `createCombatEffects` 预置 `intensity: 0` 的 `PointLight`，敌人首次开火不再让场景点光数 1→2；未传 `renderer` 保持原懒创建行为（兼容测试与 fixture）。
4. **空闲着色器预热**（新增 `src/shared/shaderPrewarm.js`）：`compileRootsAsync` 用游离 Group 借 `targetScene` 灯光做 `compileAsync` 且不挂场景节点。武器侧预热当前 `viewScene`、手枪/刀默认近景根节点与池化特效样本；战斗侧预热特效样本与主场景「两盏点光」变体。三个场景创建 `createCarbine`（及 bazaar 的 `createCombat`）均已传 `renderer`。
5. **手指关节合批与共享几何缓存**（`src/shared/weapons/hands.js`）：保留手指关节 pivot 层级与姿态接口，每个 pivot 内的 knuckle/seg/cap 合并为 1 个按 `(是否指根, 宽度, 节长)` 模块级缓存的几何（12 个缓存键，多手共享 GPU 缓冲，登记进 `sharedHandGeometries` 使枪 `dispose()` 不误释放）；单手从 36 降到 17 个 Mesh（不含前臂 16 个），步枪近景从 89 降到 51 个。手部全部 Mesh 统一 `frustumCulled = false` 并禁用 `raycast`（同时修好原先手掌孙级合批网格漏设的问题）。
6. **测试与文档**：新增 `tests/gun-effects-pool.test.mjs`、`tests/combat-effects-pool.test.mjs`、`tests/hands-merge.test.mjs`（覆盖不逐次释放、池复用峰值上限、销毁恰好释放一次、预热不挂残留节点、复用后双色/透明度正确、20 组姿态 3032 三角形世界空间位置误差 <2e-9 m / 法线 <1.2e-6°）；同步更新 `doc/shared.md`。


## 一、测量结论：瓶颈在哪里

测量环境：Windows，生产构建预览，视口 1280×720、DPR 1.5（绘制缓冲 1497×842，实际像素比 `1.17`），Chrome Headless，分别用 Intel UHD Graphics 与 RTX 4060 Laptop GPU（`--force-high-performance-gpu`）测试。用 CDP CPU Profiler 采样 dust2 5v5、bazaar 波次（第一人称交火）、defuse-lab 3v3 各约 7 秒活跃战斗。

1. **GPU 与像素填充不是瓶颈**：两卡全帧 GPU 耗时中位数仅约 `0.76–1.24 ms`（RTX）/ `0.76–1.05 ms`（Intel），静态 rAF 全部贴 vsync（16.66 ms）。继续降 DPR、关 MSAA 或减贴图都换不到帧率。
2. **着色器编译与销毁重建是最大的卡顿来源**：
   - 活跃 CPU 采样中，shader/program compile 占 dust2 **12.87%**、bazaar **33.63%**、defuse-lab **23.63%**（`getProgramInfoLog` 单项分别为 1.71% / 6.24% / 2.18%）。Three 的 `checkShaderErrors` 默认开启（`three.module.js:6802`），新程序首次使用会同步调 `getProgramInfoLog` 阻塞等待链接完成。
   - 特效材质（曳光、弹孔、碎屑、枪焰、尘土、伤害数字）每次发射都 `new Material`、到期 `material.dispose()`（`src/shared/weapons/effects.js:18,37,64,84`，`src/shared/weapons/createCarbine.js:700`，`src/shared/combat/effects.js:63,82`）。Three 的 `program.usedTimes` 归零即释放 GL 程序（`three.module.js:7743`），下一发子弹又重新编译完全相同的程序。
   - 实测长帧尖峰：
     - 进入第一人称 / 首次渲染武器近景：dust2 开局 **658ms** 长任务、bazaar 按 V **577ms**、defuse-lab 开始测试 **575ms**（`programs` 数 4→11 或 5→18）。
     - 玩家首次开火：dust2 **170ms**（programs 11→17）、bazaar **153ms**、defuse-lab **55+189ms**。
     - 敌人首次开火：`spawnMuzzleLight` 懒加 `PointLight` 使全场 `NUM_POINT_LIGHTS` 从 1 变 2，所有受光材质重编译，bazaar 出现 **200ms + 84ms** 长任务（`src/shared/combat/effects.js:146-157`）。
     - 交火中后期子弹命中墙面仍反复出现 **33–50ms** 帧，采样 60–91% 落在 `getProgramInfoLog`（特效程序反复释放重编译 + 新材质变体）。
3. **第一人称近景的第二遍 render 主要是 JS draw call 成本，不是 GPU 成本**：近景固定 **89 个 draw call / 15,716 三角 / 16 个材质**（双手 72 个 Mesh，其中 66 个在 14×2 个手指关节 pivot 里，每个 pivot 有 2–3 个同材质直接子 Mesh）。它占第一人称总 draw calls 的 46–93%，贡献近景 render JS 约 **0.9–1.1 ms/帧**，而 GPU 只占 0.15–0.34 ms。
4. **蒙皮骨骼矩阵更新开销**：每个角色 `csT.update` 在生产主循环约 44–50 µs（内部 `skin.update` 占约 76%，每根骨骼重复 `updateWorldMatrix(true, false)` 走祖先链，见 `src/shared/atlasMerge.js:764-773`）。dust2 5v5 平均每帧 `csT.update` 合计约 **0.38 ms**（P95 0.8 ms）；第一人称下隐藏的玩家模型（`person.visible = false`）仍在 bazaar 主循环里每帧更新，约 **72 µs/帧**（含 51 次 `updateWorldMatrix`）。
5. **`worldTrace` 递归扫全图**：dust2 每次 `Raycaster.intersectObject` 遍历 131 个 Mesh、平均实测 2,097 个三角形，孤立均值约 0.16–0.29 ms/次；真实战斗平均 0.59 次/帧，P95 帧射线开销 2.3 ms，战斗 profile 占比 dust2 9.13%（活跃）/ bazaar 4.56%。注意：**不能用碰撞 `solids` 的 `rayAabb` 提前返回**——实测 200 条视线中有 17 条与视觉命中不一致（楼梯/坡道/地面/道具等碰撞与视觉不符）。
6. **每帧小对象分配与 DOM 写入（非卡顿主因，GC 仅占采样 0.14–0.23%，但弱 CPU 上会放大）**：
   - `createCarbine.paint()` 每帧固定 **7 次 DOM 写入**（`textContent`、`style.display`、`style.color`），另建 `motion` 与 `reloadMotion()` 对象，一帧调 4 次 `isFirstPerson()`（`src/shared/weapons/createCarbine.js:168-194,625-629,243-259`）。
   - dust2 5v5 每帧约 14 次 `rules.getState()` 快照（约 70–110 个对象）+ `setActors`/`normalizeActors` 约 60–80 个拷贝对象 + 候选数组约 36 个 + `getElementById('crosshair')` 和约 7 次 `.hidden` 写入（`src/scenes/dust2/match.js`、`bomb.js`、`combat.js:525`）。
   - defuse-lab 3v3 每帧 11 次 `rules.getState()` + `slabEntry` 约 **152 个闭包/帧**（`arena.js:386-404` 的 `clip`）+ `getInteractionInputs()` 约 16 对象 + HUD 14–26 次 DOM 写入（菜单态 `updateSetup` 每帧 2 次 `querySelectorAll`）。
7. **dust2 物理线性扫描收益较小**：853 个 platform + 101 个 solid，真实 5v5 每帧物理查询仅 0.09 ms；换 nuke 同款 8 m 格子索引后降到 0.033 ms（省 **0.056 ms/帧**，20 万次随机查询结果 0 差异）。值得顺手做，但优先级低于上述项。
8. **首屏同步建图热点**：`createDust2World` Node 侧约 453 ms、`createNukeWorld` 约 758 ms，其中 `commitBoxes` 内 `stripInternalBoxFaces` / `clipCoplanarOverlaps`（`src/shared/hideInternalFaces.js:164,313`）占 **55–57%**（裁剪循环内大量 `new Vector3` 与 `poly.map`/`subtractRect`）；`createWeaponViews` 约 70 ms 一次建全 rifle/pistol/knife/knifeOff 四套（256 Mesh、12 张贴图），其中手部构建与合批占约 40–52%。

## 二、按收益与风险排序的实施顺序（全部不改画质）

### P0：消除 shader 编译尖峰（预计消除所有 >50 ms 交火卡顿）

1. **特效材质/对象池化 + 预置敌人枪口灯（不 dispose 共享材质）**
   - 位置：`src/shared/weapons/effects.js`、`src/shared/weapons/createCarbine.js:685-702`、`src/shared/combat/effects.js:48-182`。
   - 做法：弹孔、碎屑（固定 2 色）、曳光、枪焰、尘土按类型建对象池（隐藏回收、取出复用，重置 `opacity` 等），材质只在工厂 `dispose()` 时释放；若颜色/透明度需逐实例独立，池化复用同一批 `Material` 实例即可保证 `usedTimes` 不归零。伤害数字改为预生成 0–9 数字图集或缓存常用伤害值纹理，复用 `SpriteMaterial`（透明度走池化材质实例）。`spawnMuzzleLight` 的 `PointLight` 提前到 `createCombatEffects({scene})` 创建时 `scene.add`（`intensity: 0`），保证灯数从加载期起恒定。
   - 画质影响：材质参数、混合模式、贴图完全相同，像素不变；同时避免每次命中的 Canvas 绘制与纹理上传。
2. **加载期预编译近景与特效程序**
   - 位置：`createCarbine` 构造或场景加载阶段，以及 `createGunEffects` 特效材质。
   - 做法：用 `renderer.compileAsync(viewScene, viewCamera)`（走 `KHR_parallel_shader_compile` 不阻塞主线程）在首帧后预热近景程序；把各类特效材质各放一个临时 mesh 进小场景执行一次 `compileAsync`（或在首屏前离屏预渲染一帧后移除），玩家首次开火不再触发 150–250 ms 编译。生产环境可将 `renderer.debug.checkShaderErrors` 设为 `false` 减少同步 `getProgramInfoLog` 阻塞（保留开发期检查）。
   - 画质影响：零变化，只把编译时机挪到加载期。

### P1：减少每帧固定 draw call 与矩阵开销（弱 CPU / 集显直接受益）

3. **手指关节 pivot 内直接子网格合批**
   - 位置：`src/shared/weapons/hands.js:7-33`（`addFinger`）、`viewmodels.js:387-394`。
   - 做法：对每个手指 `pivot` 调 `mergeStaticMeshes(pivot, { direct: true })`（只合 `knuckle/seg/cap` 直接子 Mesh，不碰子 pivot），然后**统一对手部整棵树的所有 Mesh 恢复 `frustumCulled = false` 和 `raycast = () => {}`**（当前 `buildHand` root 合出的孙级 Mesh 已漏设这两个属性）。
   - 已验证：rifle 89→51 calls、pistol 88→50、knife+offhand 79→41；顶点世界位置最大误差 ≤2.5e-9 m、法线夹角 ≤1.7e-6°（纯浮点舍入），关节旋转后依然严格一致。浏览器 A/B 实测近景 JS 提交省 **0.22–0.39 ms/帧**（−22%～−37%）。
   - 注意副作用与规避：直接逐手合批会增加约 +32 ms 启动 CPU 和约 +41% 手部顶点属性内存（非索引化复制），建议把指节合并几何按指型在模块级预合并缓存共享，避免六只手重复 clone/merge。
   - 同步文档：`doc/shared.md` 中「手指保留原有节点」说明改为「保留关节 pivot 节点，pivot 内网格合批」。
4. **第一人称隐藏时跳过玩家 `person.update`，并优化骨骼矩阵更新**
   - 位置：`src/scenes/bazaar/main.js:303`、`src/scenes/dust2/main.js:198`、`src/scenes/nuke/main.js:240`（`if (person.group.visible)` 或 update 内部早退）；`src/shared/atlasMerge.js:764-773`（先 `root.updateWorldMatrix(true, false)`，再按父→子顺序更新骨骼，避免每根骨骼重复遍历祖先）。
   - 收益：第一人称下省约 **0.07 ms/帧**；骨骼遍历优化对可见的 9–10 个角色最多再省 dust2 约 0.2–0.29 ms/帧、bazaar 约 0.1 ms/帧。隐藏模型不渲染，像素不变。

### P2：降低战斗峰值查询与日常 CPU/分配开销（低风险）

5. **`worldTrace` 候选 Mesh AABB 粗筛**
   - 位置：`src/shared/worldTrace.js:9-37`。
   - 做法：在 `createWorldTrace(target)` 内缓存静态 Mesh 清单与世界空间 AABB，射线先做带 `far` 的 slab 测试，只对候选块调 `intersectObjects(candidates, false)`；动态/蒙皮物体单独始终检查。保留原有 `visible/near/endMargin/requireFace` 过滤。不要用 `solids` 的 `rayAabb` 替代或提前返回。
   - 收益：实测 200 条射线全部结果一致（200/200），平均单次从 0.16–0.18 ms 降到 0.11 ms（约快 30–40%），可削减 dust2/bazaar 索敌与开火时的毫秒级尖峰（P95 帧从 2.3 ms 下降）。需跑通现有视线/爆破测试。
6. **清理每帧 DOM 写入与状态快照分配**
   - `createCarbine`：`paint()` 值不变不写（7 次 DOM 写 → 0）；`motion` 原地更新、`reloadMotion` 未换弹返回共享常量；每帧 `isFirstPerson()` 只取一次复用。
   - dust2 `match` / `bomb`：复用 `rules.step()` 返回的 state 作帧内缓存，`canMove/canFire` 读缓存；`setActors`/`normalizeActors` 复用行对象；`crosshair` 元素缓存、`.hidden` 加变更判断。
   - defuse-lab：`slabEntry`/`crossesExpandedSolid` 去掉每次调用的 `clip` 闭包；`main.js` 合并重复的 `rules.getState()`（约 11 次/帧降到 1–2 次），`getInteractionInputs` 复用行对象，`updateSetup` 只在状态变化时更新。
   - bazaar `createCombat` 与 `csT`：`playerState`/`enemyApi` 复用、循环替代 `filter`；`csT.js` 与 `operator.js` 的 `bend` 闭包提到 `update` 外。
7. **dust2 物理格子索引**：复用 nuke 的 `indexWorld`/`forNearby`（保留 `world._platCells` 不存在时的线性回退，不改 `blockedAt` 语义）。收益约 0.056 ms/帧，20 万次随机查询 0 差异。

### P3：改善首屏加载体验（可选，不改变最终画面）

8. **`stripInternalBoxFaces` / `clipCoplanarOverlaps` 优化**：先用平面 key + 重叠 AABB 预筛减少无效 `subtractRect`，复用临时向量、避免 `poly.map`；可将 `commitBoxes` 分批 `yield` 让加载界面刷新。预计削减 dust2 首屏约 240 ms、nuke 约 380 ms 的 JS 阻塞大头。
9. **武器四套懒建 + 空闲预建**：`createWeaponViews` 首建只建当前默认步枪，其余手枪/刀在首帧后 `requestIdleCallback`（或 `setTimeout`）预建，兼顾首屏提速约 35–45 ms（Node 口径）与切枪零卡顿。注意 `dispose()` 兼容未创建视图。

## 三、不建议投入的方向

- 继续降 `INTERNAL_PIXEL_SCALE`、关 MSAA 或降低图集单格分辨率：GPU 余量很大，只会损画质。
- 把近景武器并进主场景或去掉第二遍 render 来省 GPU：近景 GPU 仅 0.15–0.34 ms，合并反而增加深度穿插风险与状态切换。
- 移除常驻 0 强度 `flashLight`：A/B 实测开关差异在 ±0.05 ms 噪声内（主场景大部分已是 MeshBasic）。
- 用 `solids` 碰撞盒直接替代 `worldTrace` 视觉射线：实测约 8.5% 视线结果不一致，会改弹道/视线玩法。

## 四、复现与数据位置

- 临时测量脚本与原始 JSON 保存在 `.tmp_ref/perf-render/`、`.tmp_ref/perf-cpu/`、`.tmp_ref/perf-verify/`（均被 gitignore，不入库）。
- 实测时无头 Chrome 默认落在 **Intel UHD**；测 RTX 4060 需给 Chrome 加 `--use-angle=d3d11 --force-high-performance-gpu`（现有 `scripts/measure-perf.mjs` 未加该参数，其历史默认表实际反映 Intel UHD 或软件渲染）。
- 验收口径：每步改完跑 `npm test`、`npm run build`，用 `PERF_BASE` 跑基线与持枪第一人称对照（关注 `calls`、`jsAvgMs/jsP95Ms` 和战斗期 `>25ms/>33ms` 帧数，以及 Long Tasks 中是否还出现 >50 ms 尖峰）。

## 落地复验（2027-01-02 浏览器前后同口径实测）

同一台机器、Chrome Headless（RTX 4060 由 `--force-high-performance-gpu` 启用）、1280×720 / DPR 1.5，同一脚本在改造前后分别跑 dust2 5v5、bazaar 波次（V 进第一人称 + G 开波 + 点射移动）、defuse-lab 3v3，每段约 9.2 s 活跃交火窗口。原始数据在 `.tmp_ref/perf-cpu/`（before）与 `.tmp_ref/perf-cpu/after/`。

### 活跃窗口帧间隔与统计

| 场景 | 版本 | P95 / P99（ms） | max（ms） | >25ms 帧 | >50ms 帧 | 快照 jsAvg（ms） | 快照总 draw calls |
| --- | --- | --- | ---: | ---: | ---: | ---: | ---: |
| dust2 5v5 | 前 | 16.8 / 16.9 | 133.2 | 4 | 1 | 4.25 | 198 |
| dust2 5v5 | 后 | 16.9 / 17.0 | 149.9（无 longtask，非编译停顿） | 3 | 1 | 4.71 | 161 |
| bazaar 波次 | 前 | 16.9 / 33.2 | 199.9 | 6 | 3 | 3.79 | 102 |
| bazaar 波次 | 后 | 16.8 / **16.9** | **66.5** | **1** | **1** | **2.78** | **64** |
| defuse 3v3 | 前 | 16.9 / 17.2 | 66.5 | 4 | 1 | 3.50 | 145 |
| defuse 3v3 | 后 | 16.9 / 16.9 | 66.6 | 2 | 1 | 2.98 | 118 |

### 关键事件尖峰前后

| 事件 | 改造前 | 改造后 |
| --- | --- | --- |
| bazaar 按 V 进第一人称 | longtask 577 ms（programs 4→11） | longtask 50 ms（programs 不变；预热已在加载期完成，残余为近景首帧上传/指针锁定） |
| bazaar 玩家首次开火 | longtask 153 ms（programs 11→17） | 首轮复测残余 102 ms（24→26 程序变体早于战斗灯预热）→ **补进第一人称串行重预热后：longtask 0，最大帧间隔 18.9 ms，开火前后 programs 恒为 26** |
| bazaar 敌人首次开火 | longtask 200+84 ms（灯数 1→2，programs 19→22） | **longtask 0，后 10 帧最大 16.8 ms；PointLight 全程恒为 2** |
| bazaar 中后期命中墙面 | 3 次 33–50 ms 重编译帧 | **活跃窗口无 >25 ms 射击帧** |
| bazaar 首次敌人进入视野 | 66.6 ms 帧 | 66.5 ms（programs 不变，`getProgramInfoLog` 主导已排除，疑似首次图集纹理上传） |
| dust2 开局点「加入匪方」 | longtask 658 ms（programs 4→11） | longtask 145 ms（programs 17→17 不变，近景程序已在加载期预编译） |
| dust2 玩家首次开火 | longtask 170 ms（programs 11→17） | **longtask 0，最大帧间隔 16.9 ms，programs 不变** |
| defuse 点「开始测试」 | longtask 575 ms（programs 5→18） | longtask 125 ms（programs 18→18 不变） |
| defuse 玩家首次开火 | longtask 55+189 ms（gap 250 ms） | 长任务降至 59 ms（gap 49.8 ms），189 ms 长任务消失 |
| defuse 机器人曳光 | 每发新建/销毁 BoxGeometry 与材质，后期 33 ms 帧含 `getProgramInfoLog` | 池化后 420 帧交火复验：**加法曳光材质仅 2 个池实例、dispose 0 次，programs 恒为 18，longtask 0，>25 ms 帧 0，max gap 19 ms** |

### 采样器占比与近景 draw call

- 采样器内 `getProgramInfoLog` 占比：dust2 **1.713% → 0%**，bazaar **6.237% → 0%**，defuse-lab **2.182% → 0.212%**（随后 bot 曳光池化已消除最后来源）。shader compile 总占比（占总采样 / 活跃占比）：dust2 **3.98% / 12.87% → 2.48% / 8.23%**，bazaar **9.53% / 33.63% → 3.36% / 15.39%**，defuse-lab **6.48% / 23.63% → 5.04% / 19.37%**。
- 代价转移到加载期：改造前编译集中在按 V / 开局 / 首枪；现在加载期多出约 360–435 ms 的并行/分批编译 longtask，换来交火期程序数不再跳变、编译不再打断操作。
- 近景：默认步枪 `view` 场景实测 **89 → 51 个 Mesh**、近景 pass draw calls **89 → 51**（开火帧含枪焰约 57）；bazaar 第一人称空闲总 calls **93 → 55**（主场景 4 + 近景 51）。截图确认持枪与手指姿态正常、无关节错位或缺块。
- 伤害数字切纹理正确性：同时渲染 27 与 58 的左右两半像素与单独渲染 27、58 的结果 **0 像素差异**，两个 Sprite 同值共享纹理、异值用不同纹理。
- 手动 fixture `/tests/fixtures/combat-lifecycle.html`（vite dev 下）：**RESULT PASS，45 行 PASS、0 FAIL**。
- 最终全量 `npm test`：**262/262 通过**；`npm run build`：通过。临时预览/dev 服务（4175、5179）已关闭。
