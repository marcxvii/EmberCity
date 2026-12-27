# Ember City — 雨夜之上的家

电影级高级风格化低多边形 × 梦幻极简氛围的实时 WebGPU 3D 视觉原型。

## 技术栈
- **Three.js 0.188.0**（`three/webgpu` · `WebGPURenderer` + `RenderPipeline`）
- **TSL（Three.js Shading Language）& NodeMaterial**（午夜天空穹顶、动态玻璃雨痕、程序化城市窗格、大教堂体积光柱、湿润露台涟漪、蜡烛微光、GTAO、克制 Bloom）
- **TypeScript + Vite 8.4.6 + React**（极简无干扰 HUD）
- **Blender 5.3.1**（原创建筑壳体、家具陈设与远景哥特式大教堂 `.blend` 源文件 + `.glb` 导出）
- **@dimforge/rapier3d-compat 0.21.0**（真实墙体/家具/抬高卧室地台台阶物理碰撞与角色控制器）
- **Web Audio API**（窗距实时滤波雨声、城市夜噪、黑胶底噪、脚步声、舒缓毛毡钢琴和弦）
- **Playwright + Chrome WebGPU**（隔离无头真实 GPU 截图与 2K 性能验收）

## 本地启动
```powershell
cd E:\01_游戏娱乐\Three\ember-city
npm install
npm run dev
```
浏览器访问 `http://127.0.0.1:5173/`（推荐使用支持 WebGPU 的 Chrome / Edge）。

生产构建与截图验收：
```powershell
npm run build
node tests/capture.mjs
```

## 交互操作
### 第一阶段：58层雨夜公寓
- **点击「进入公寓」**：解锁音频与鼠标自由环视
- **`WASD` / 方向键**：自由行走（`Shift` 轻快移动）
- **`E`**：坐在沙发欣赏雨夜城市 / 起身
- **`L`**：开关主要室内照明（切换主灯模式 / 私密夜灯氛围）
- **`M`**：播放 / 暂停黑胶唱片音乐（唱片同步旋转）
- **`R`**：切换雨势强弱
- **`G`** 或左上角按钮：无缝前往 **圣光大教堂**

### 第二阶段：圣光大教堂
- **`WASD` / 方向键**：自由探索前广场、正门石阶、门厅、32m 高中殿、侧廊、圣所与长椅区（`Shift` 轻快行走，`Space` 跳跃）
- **`E`**：情景交互 —— 靠近 **守灯人·瑟琳** 交谈 / 靠近未点亮祈愿蜡烛点烛 / 靠近空闲长椅静坐或起身
- **`M`**：开关空间管风琴、圣咏与环境声
- **`G` / `H`** 或左上角按钮：前往 **潮汐街区** / 返回 **58层公寓**

### 第三阶段：潮汐街区（Tide District）
- **核心路线**：58F 公寓 → 乘坐电梯下行至 1F **星烬寓所大堂** → 步入 **潮汐主街** → 自由探索 **潮汐深夜面摊 / 微光咖啡馆 / 余烬维修工坊 / 星潮 24H 便利店 / 汐影霓虹小巷 / 听雨窄巷 / 雨息庭院 / 高架玻璃观景步道 / 下沉星盘广场** → 北门前往 **圣光大教堂** → 随时乘电梯返回公寓
- **`WASD` / 方向键**：自由探索（`Shift` 轻快移动，`Space` 跳跃）
- **`E`**：情景交互 —— 与 **林伯（深夜面摊）**、**林诺（微光咖啡馆）**、**陆凯（余烬工坊）** 交谈并可简易购买拉面/咖啡/润滑油 / 坐在面摊凳、咖啡馆窗座、公交亭或休憩长椅 / 乘坐公寓或高架步道电梯 / 步入圣光大教堂
- **`M`**：开关街区空间雨声、咖啡馆音乐与环境音
- **左上角按钮**：快速切换 **58F 公寓 / 潮汐街区 / 圣光大教堂**，以及 **高 / 中 / 低** 画质档位

## 验收脚本
```powershell
npm run build
node tests/capture.mjs           # 第一阶段公寓 WebGPU 截图
node tests/capture_cathedral.mjs # 第二阶段大教堂 WebGPU 截图 + 交互与回归检查
node tests/capture_district.mjs  # 第三阶段潮汐街区 13 视角 WebGPU 截图 + 交互/跳跃/10 次场景切换测试
```

## 文档与资产
- **核心技术与美术总纲（多 Agent 协作基准）**：[docs/ART_DIRECTION_MASTER.md](docs/ART_DIRECTION_MASTER.md)
- 第一阶段美术方向：[docs/ART_DIRECTION.md](docs/ART_DIRECTION.md)
- 第二阶段美术方向：[docs/CATHEDRAL_ART_DIRECTION.md](docs/CATHEDRAL_ART_DIRECTION.md)
- 第三阶段潮汐街区记录：[docs/TIDE_DISTRICT_ART_DIRECTION.md](docs/TIDE_DISTRICT_ART_DIRECTION.md)
- 资产来源与许可证：[docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md)
- Blender 源文件：`blender/ember_city_apartment.blend`、`blender/ember_city_furniture.blend`、`blender/ember_city_cathedral_v2.blend`、`blender/ember_city_tide_district.blend`
- 多视角 WebGPU 截图：`tests/screenshots/`
