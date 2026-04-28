# AGENT.md

## 项目概览

这是一个基于 React + Vite + Canvas 的《坦克大战》重构项目，项目名称为 `tank-battle-react`。

当前实现不是用 React 管理整套游戏状态和渲染，而是采用了以下分工：

- React 负责页面结构、信息面板、覆盖层文案和生命周期挂载。
- Canvas 负责地图、坦克、子弹、基地、粒子特效的逐帧绘制。
- `src/game/engine.js` 负责几乎全部游戏逻辑，包括输入、碰撞、AI、关卡、分数、重生、胜负判断等。

从代码内容看，这个项目的目标不只是“能玩”，还强调了对老版逻辑的一些修复和重构，例如：

- 玩家出生点安全化，避免出生即卡墙。
- 输入、碰撞、AI 拆分为相对独立的系统。
- 使用固定时间步长更新，提升移动与碰撞稳定性。
- 降低子弹速度，改善可玩性。
- 最高分写入 `localStorage` 持久化保存。

## 技术栈

- React 19.2.5
- React DOM 19.2.5
- Vite 8.0.10
- `@vitejs/plugin-react` 5.1.0

## 启动与构建

`package.json` 中可用脚本：

- `npm run dev`：启动本地开发服务器
- `npm run build`：构建生产产物到 `dist/`
- `npm run preview`：预览生产构建

入口文件关系：

- `index.html`：挂载点为 `#root`
- `src/main.jsx`：创建 React Root，加载 `App` 和全局样式
- `src/App.jsx`：应用主界面

## 目录与文件职责

### 根目录

- `index.html`：HTML 模板
- `package.json`：依赖与脚本配置
- `vite.config.js`：Vite 配置，当前仅启用 React 插件
- `dist/`：构建产物目录
- `node_modules/`：依赖目录

### src 目录

- `src/main.jsx`
  - React 入口
  - 通过 `ReactDOM.createRoot(...).render(...)` 启动应用

- `src/App.jsx`
  - 负责页面布局
  - 管理 `view` 视图态
  - 创建并销毁游戏引擎
  - 展示侧边栏统计信息、操作提示和覆盖层

- `src/styles.css`
  - 整个应用的视觉样式
  - 当前为深色科幻风 UI
  - 使用 CSS 变量管理颜色
  - 做了简单响应式适配，小屏下侧栏移到上方

- `src/game/engine.js`
  - 项目绝对核心
  - 包含常量定义、地图生成、输入控制、渲染器、主循环、状态更新、碰撞处理、AI、关卡推进等全部游戏逻辑

## UI 与交互结构

`App.jsx` 主要由两部分组成：

- 左侧游戏区域
  - 一个固定尺寸 `624 x 624` 的 `canvas`
  - 一个覆盖层 `Overlay`，用于展示菜单、暂停、失败、胜利状态

- 右侧信息栏
  - 品牌标题
  - 分数、最高分、生命、关卡、剩余敌人
  - “优化说明”
  - 操作说明

其中 `EnemyDots` 用点阵方式显示剩余敌人数，`Overlay` 根据 `view.mode` 切换不同文案。

## 当前支持的游戏状态

视图和引擎都围绕以下模式工作：

- `menu`：主菜单
- `playing`：游戏中
- `paused`：暂停
- `gameover`：游戏结束
- `victory`：三关通关后的胜利

React 侧通过 `view.mode` 控制覆盖层显示；引擎内部通过 `state.mode` 控制是否更新逻辑。

## 操作方式

当前键位如下：

- `方向键` 或 `WASD`：移动
- `Space` 或 `J`：射击
- `Enter`：开始游戏 / 重开
- `P`：暂停 / 继续

输入系统实现方式：

- 通过 `window.addEventListener("keydown" / "keyup")` 监听键盘
- `pressed` 集合保存当前按下键
- `shootQueued` 用于处理射击触发
- `Enter` 和 `P` 使用 latch 逻辑避免长按重复触发

## 游戏世界与基础参数

### 地图规格

- 地图格子：`26 x 26`
- 单格大小：`24`
- 游戏画布：`624 x 624`

### 实体规格

- 坦克尺寸：`44`
- 子弹尺寸：`6`

### 速度与节奏

- 玩家速度：`128`
- 敌人基础速度：`70 + 随机浮动`
- 子弹速度：`180`
- 玩家射击冷却：`0.28s`
- 屏幕上最多敌人：`4`
- 每关总敌人：`20`
- 固定更新步长：`1/60`

这些常量都集中定义在 `src/game/engine.js` 顶部，后续调手感时优先改这里。

## 地图与地形系统

地形类型常量：

- `EMPTY = 0`
- `BRICK = 1`
- `STEEL = 2`
- `WATER = 3`
- `FOREST = 4`

行为特点：

- `BRICK`：阻挡坦克，可被子弹打掉
- `STEEL`：阻挡坦克，子弹无法打穿
- `WATER`：阻挡坦克
- `FOREST`：更多是视觉遮罩，不阻挡，且在渲染顺序上覆盖在坦克和地图上方

关卡生成方式：

- `createLevel(level)` 通过程序化摆放格子构建地图
- 当前内置 3 关
- 每关都调用 `buildBaseWalls(map)` 构造基地周边砖墙
- 最后会把基地自身占用的 2x2 区域清空，避免墙体覆盖基地

## 出生点与基地

### 玩家出生点

- `PLAYER_SPAWN = { x: TILE * 11, y: TILE * 20 }`

这说明玩家出生在地图下部中央偏上位置，属于刻意留出的安全区。

### 敌人出生点

共 3 个顶部出生点：

- 左上：`TILE * 2, 0`
- 中上：`TILE * 11, 0`
- 右上：`TILE * 21, 0`

敌人生成采用轮换尝试策略，并会检查当前位置是否可放下坦克，避免重叠刷出。

### 基地

- 基地位置在底部中央
- `createBase()` 定义尺寸为 `2 x 2` 格
- 基地被击毁后立即进入 `gameover`

## 游戏主循环与架构特点

引擎通过 `createGameEngine({ canvas, onViewChange })` 创建，返回：

- `start()`：启动 `requestAnimationFrame`
- `stop()`：停止动画并销毁输入监听

主循环特点：

- 使用 `requestAnimationFrame`
- 通过 `accumulator + FIXED_STEP` 实现固定步长更新
- 每帧先处理动作键，再按固定时间片推进逻辑
- 非 `playing` 状态下不会推进完整游戏逻辑

这是当前项目非常关键的设计点，说明作者更关注玩法稳定性，而不是简单地“每帧直接按 delta 更新”。

## 核心状态结构

引擎内部 `state` 主要包含：

- `mode`
- `level`
- `score`
- `bestScore`
- `lives`
- `enemiesRemaining`
- `totalEnemies`
- `player`
- `enemies`
- `bullets`
- `particles`
- `map`
- `base`
- `spawnTimer`
- `spawnIndex`
- `respawnTimer`

React 侧不会直接持有完整游戏对象，只接收裁剪后的 `view`：

- `mode`
- `score`
- `bestScore`
- `lives`
- `level`
- `enemiesRemaining`
- `totalEnemies`

这种分层意味着：

- UI 展示和游戏逻辑相对解耦
- React 重渲染不会驱动画面渲染
- 真正的实时性能压力主要在 Canvas 和引擎，不在 React

## 坦克、子弹与碰撞

### 坦克

`createTank(x, y, isPlayer)` 创建玩家或敌方坦克，包含：

- 位置
- 朝向
- 速度
- 开火冷却
- AI 移动/射击计时器
- `hitFlash`

### 子弹

`createBullet(tank)` 会根据坦克朝向从炮口位置生成子弹。

### 碰撞判定

当前碰撞主要分为几类：

- 坦克与地图碰撞：`collidesMap`
- 坦克与基地碰撞：`collidesBase`
- 坦克与其他坦克碰撞：`collidesTanks`
- 子弹与地图碰撞：`hitTileAt`
- 子弹与基地碰撞
- 子弹与坦克碰撞
- 子弹与子弹碰撞

值得注意的实现细节：

- 坦克移动前统一走 `canMoveTank(...)`
- 子弹命中砖块会直接清空地图格
- 子弹互撞时双方同时失效，并生成粒子
- 命中敌人时玩家加 `100` 分

## 玩家逻辑

玩家更新在 `updatePlayer(dt)` 中处理：

- 只有玩家存活时才响应输入
- 每帧递减冷却与闪白时间
- 移动采用四方向互斥 `if / else if`
- 射击支持“按下触发”和“按住连发检查”

玩家死亡逻辑：

- `destroyPlayer()` 先把玩家标记为死亡
- 生命减一
- 若生命耗尽则进入 `gameover`
- 否则设置 `1.5s` 重生计时
- 到时通过 `respawnPlayer()` 重建玩家坦克

## 敌人 AI

敌人 AI 在 `updateEnemy(enemy, dt)` 中完成，整体是“简单规则 + 随机行为”：

- 按独立计时器决定何时射击
- 按独立计时器决定何时重新选方向
- 有一定概率优先朝玩家所在方向移动
- 否则按预设方向序列尝试
- 如果能移动，会更新 `moveDir`
- 每帧继续沿 `moveDir` 前进

这是一套轻量 AI，不复杂，但已足以形成基础战斗节奏。

## 关卡推进与胜负条件

### 开始与重开

- `menu` 按 `Enter`：调用 `startLevel()`
- `gameover` / `victory` 按 `Enter`：调用 `resetGame()`

### 关卡推进

`checkLevelProgress()` 的逻辑：

- 当 `enemiesRemaining === 0`
- 且屏幕上 `enemies.length === 0`
- 则进入下一关

### 胜利条件

- 当前共 3 关
- `state.level >= 3` 时进入 `victory`

### 失败条件

- 玩家生命归零
- 或基地被子弹击毁

## 渲染系统

渲染器由 `createRenderer(ctx)` 创建，包含以下绘制职责：

- `drawMap(map)`：绘制砖、钢、水
- `drawForest(map)`：绘制树林遮罩
- `drawTank(tank)`：绘制玩家和敌人坦克
- `drawBullet(bullet)`：绘制子弹
- `drawBase(base)`：绘制基地
- `drawParticles(particles)`：绘制粒子效果

渲染顺序是：

1. 清屏与背景
2. 地图主体
3. 基地
4. 玩家坦克
5. 敌人坦克
6. 子弹
7. 森林覆盖层
8. 粒子

这个顺序说明森林被设计成“遮挡层”，可以营造藏身感。

## 分数与本地存储

最高分存储键名：

- `tankBattleBestScore`

相关函数：

- `loadBestScore()`
- `saveBestScore(value)`
- `syncBestScore()`

实现特点：

- 使用 `window.localStorage`
- 有 `try/catch` 保护，存储失败不会让游戏崩溃
- 只在当前分数超过最高分时写入

## 当前项目的明显特征

从现有代码可以总结出几个很重要的项目特征：

- 项目规模小，但逻辑完整，适合作为单人可控的前端小游戏项目。
- 游戏核心逻辑高度集中在 `src/game/engine.js`，后续维护时要特别注意单文件膨胀。
- UI 层和引擎层边界相对清楚，这是当前架构的优点。
- 目前没有看到测试文件、类型系统、状态图或文档说明，知识主要依赖源码本身。
- 当前玩法参数、地图和 AI 都是硬编码形式，后续若要扩展内容，比较适合先抽配置。

## 后续协作建议

如果后面继续迭代这个项目，优先级建议如下：

### 1. 先守住引擎边界

尽量不要把实时游戏逻辑重新塞回 React 状态里。当前“React 展示 + Canvas 渲染 + engine 管逻辑”的分工是合理的。

### 2. 优先拆分 `engine.js`

如果功能继续加，建议按职责拆分为多个模块，例如：

- `constants`
- `input`
- `level`
- `renderer`
- `physics`
- `entities`
- `ai`
- `gameEngine`

### 3. 地图与参数配置化

目前关卡和常量全写死在代码里。若要加新关卡、敌人类型、难度档，最好改成配置驱动。

### 4. 补充测试或最少的行为校验

当前最容易回归出问题的区域：

- 出生点是否卡住
- 子弹打砖/打钢/打基地是否符合预期
- 敌人刷新是否可能重叠
- 关卡推进和重生时机是否正确

### 5. 注意 StrictMode 生命周期

`src/main.jsx` 使用了 `React.StrictMode`。当前 `App.jsx` 中 `useEffect` 会创建并清理引擎，理论上是安全的，但以后如果新增一次性副作用，要注意开发模式下的重复挂载行为。

## 我对项目的简要判断

这是一个已经完成“可玩闭环”的 React Canvas 小游戏项目。它的强项是：

- 结构直接
- 可读性不错
- 玩法链路完整
- 已有一些针对老问题的工程化修复

它目前的主要风险不是“功能不够”，而是：

- 引擎逻辑集中度过高
- 缺少文档
- 缺少测试
- 扩展时容易继续往单文件堆逻辑

因此，这份 `AGENT.md` 的核心用途应该是帮助后续协作者快速建立项目心智模型，并在修改时尽量不破坏现有架构边界。
