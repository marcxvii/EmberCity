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
- **点击「进入公寓」**：解锁音频与鼠标自由环视
- **`WASD` / 方向键**：自由行走（`Shift` 轻快移动）
- **`E`**：坐在沙发欣赏雨夜城市 / 起身
- **`L`**：开关主要室内照明（切换主灯模式 / 私密夜灯氛围）
- **`M`**：播放 / 暂停黑胶唱片音乐（唱片同步旋转）
- **`R`**：切换雨势强弱

## 文档与资产
- 美术方向与空间规划：[docs/ART_DIRECTION.md](docs/ART_DIRECTION.md)
- 资产来源与许可证：[docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md)
- Blender 源文件：`blender/ember_city_apartment.blend`、`blender/ember_city_furniture.blend`、`blender/ember_city_cathedral.blend`
- 多视角 WebGPU 截图：`tests/screenshots/`
