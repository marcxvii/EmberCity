# Ember City — 资产来源与许可证清单 (Asset Licenses)

本项目所有外部美术资源均为 **CC0 1.0 Public Domain（无版权限制，允许免费商用与二次修改）**，自定义建筑、家具与大教堂资产均通过本机 **Blender 5.3.1** 原创制作并附带 `.blend` 源文件。

## 1. 原创 Blender 资产（MIT / 项目自有）
| 文件 | 源文件 | 内容说明 |
| --- | --- | --- |
| `public/models/apartment_shell.glb` | `blender/ember_city_apartment.blend` | 约 84 m² 58 层全景落地窗公寓壳体、倒角挑檐与木格栅吊顶、低矮橡木飘窗台与黄铜地暖格栅、抬高卧室地台与竖向木隔断、开放式厨房半岛与复古青色冰箱、镂空发光书柜、室外露台与玻璃护栏 |
| `public/models/hero_furniture.glb` | `blender/ember_city_furniture.blend` | L 型模块布艺沙发与垂坠毛毯、胡桃木与洞石椭圆茶几、弧形工作桌与曲面超宽屏/机械键盘/监听音箱/人体工学椅、平台床与分层枕被、床头磨砂球灯、黑胶唱片柜/唱机/电子管功放/落地音箱、高脚吧台椅、24 段贝塞尔黄铜钓鱼落地灯、客厅与厨房吊灯、玄关长凳与雨伞桶 |
| `public/models/gothic_cathedral.glb` | `blender/ember_city_cathedral.blend` | 远景哥特式大教堂剪影（双钟楼镂空尖塔、交叉塔尖、7 对飞扶壁与小尖塔、三连拱门、带径向与内环石雕窗格的发光玫瑰花窗、尖拱钟楼长窗） |

## 2. 外部 CC0 HDRI / PBR 贴图（Poly Haven）
许可证：https://creativecommons.org/publicdomain/zero/1.0/

| 资产 ID | 类型 | 分辨率 | 来源页面 |
| --- | --- | --- | --- |
| `rooftop_night` | HDRI 环境光 | 2K | https://polyhaven.com/a/rooftop_night |
| `american_walnut_veneer` | PBR 贴图（Diffuse/Rough/Normal） | 1K | https://polyhaven.com/a/american_walnut_veneer |
| `wood_floor` | PBR 贴图（Diffuse/Rough/Normal） | 1K | https://polyhaven.com/a/wood_floor |
| `beige_wall_001` | PBR 贴图（Diffuse/Rough/Normal） | 1K | https://polyhaven.com/a/beige_wall_001 |
| `fabric_pattern_05` | PBR 贴图（Rough/Normal） | 1K | https://polyhaven.com/a/fabric_pattern_05 |
| `fabric_pattern_07` | PBR 贴图（Rough/Normal） | 1K | https://polyhaven.com/a/fabric_pattern_07 |
| `terrazzo_tiles` | PBR 贴图（Diffuse/Rough/Normal） | 1K | https://polyhaven.com/a/terrazzo_tiles |

## 3. 外部 CC0 3D 模型道具（Poly Haven）
许可证：CC0 1.0 Public Domain（完整下载清单见 `docs/polyhaven_manifest.json`）

| 资产 ID | 场景用途 | 来源页面 |
| --- | --- | --- |
| `mid_century_lounge_chair` | 客厅窗边中古风休闲皮椅 | https://polyhaven.com/a/mid_century_lounge_chair |
| `coffee_table_round_01` | 休闲椅旁圆几 | https://polyhaven.com/a/coffee_table_round_01 |
| `potted_plant_01` | 右侧落地窗大型观叶盆栽 | https://polyhaven.com/a/potted_plant_01 |
| `potted_plant_02` | 左侧落地窗盆栽 | https://polyhaven.com/a/potted_plant_02 |
| `potted_plant_04` | 窗台小绿植与卧室地台盆栽 | https://polyhaven.com/a/potted_plant_04 |
| `fern_02` | 厨房悬浮层架蕨类 | https://polyhaven.com/a/fern_02 |
| `ceramic_vase_01/02/03` | 边几、唱片柜、书架与厨房陶瓷花瓶 | https://polyhaven.com/a/ceramic_vase_01 |
| `brass_vase_02` | 飘窗黄铜细口花瓶 | https://polyhaven.com/a/brass_vase_02 |
| `book_encyclopedia_set_01` | 东墙镂空发光书柜精装书套 | https://polyhaven.com/a/book_encyclopedia_set_01 |
| `tea_set_01` | 茶几黄铜托盘茶具 | https://polyhaven.com/a/tea_set_01 |
| `alarm_clock_01` | 卧室床头复古闹钟 | https://polyhaven.com/a/alarm_clock_01 |
| `desk_lamp_arm_01` | 书桌摇臂台灯 | https://polyhaven.com/a/desk_lamp_arm_01 |
| `vintage_electric_kettle` | 厨房电磁炉复古电水壶 | https://polyhaven.com/a/vintage_electric_kettle |
| `throw_pillows_01` | 窗台装饰靠垫 | https://polyhaven.com/a/throw_pillows_01 |
| `Camera_01` | 唱片壁龛上层复古胶片相机 | https://polyhaven.com/a/Camera_01 |

## 4. 程序化艺术资产（项目原创，零外部授权风险）
- **画作纹理**：`src/scene/artTextures.ts` 生成的《Journey》风格沙漠信标、《ABZÛ》风格深海神庙柱廊、暮色月升山峦、几何编织地毯、曲面显示器界面与极简城市霓虹铭牌。
- **自定义 TSL 着色器**：`src/materials/tslShaders.ts` 实现午夜穹顶、落地窗动态雨痕、城市建筑世界空间程序化窗格与空气透视雾效、大教堂垂直光柱与湿润露台涟漪。
- **音频引擎**：`src/audio/AudioEngine.ts` 基于 Web Audio API 实时合成的立体声玻璃雨声（随距窗远近动态滤波）、远景城市低频底噪、黑胶微噪、木地板/地毯脚步声与舒缓毛毡钢琴环境乐。

---

## 5. 第二阶段《圣光大教堂》新增资产与许可证

### 5.1 原创 Blender 建筑与动画重定向资产
| 文件 | 源文件 / 脚本 | 说明 |
| --- | --- | --- |
| `public/models/cathedral_full.glb` | `blender/ember_city_cathedral_v2.blend` / `blender/scripts/build_cathedral_full.py` | 圣光大教堂完整内景、外景与前广场（6 跨 32m 高树状肋拱中殿、38m 八角交叉穹顶、7 边放射状后殿、双 70m 巴黎圣母院式钟楼、79m 镂空交叉尖塔、飞扶壁、管风琴、天使祭坛、16 排哥特长椅、4 座祈愿烛台、前广场镜面水池） |
| `public/models/gothic_cathedral.glb` | `blender/scripts/build_cathedral_full.py` | 由第二阶段外景集合同源导出的远景剪影，确保公寓北窗视角与实地教堂完全一致 |
| `public/models/npc/animated/*.glb` | `blender/scripts/build_npcs_animated.py` | 基于 Quaternius CC0 人物模型与 UAL 骨骼动作，通过世界空间四元数增量重定向并统一低饱和度教堂服饰配色 |

### 5.2 Poly Haven CC0 教堂 PBR 贴图、HDRI 与雕塑道具（CC0 1.0 Public Domain）
完整下载清单见 `docs/polyhaven_cathedral_manifest.json`：
- **HDRI**：`blue_lagoon_night_2k.hdr`、`blaubeuren_night_2k.hdr`
- **PBR 贴图（1K）**：`white_sandstone_blocks_02`、`sandstone_blocks_04`、`marble_01`、`slate_floor`、`roof_slates_02`、`cobblestone_pavement`、`granite_tile`、`dark_wood`、`black_oak_veneer`
- **3D 道具与雕塑**：`gothic_statue`（侧廊与圣所守护雕像）、`brass_candleholders`（祭坛烛台）、`wooden_candlestick`、`lantern_chandelier_01`、`street_lamp_01`（广场复古路灯）、`painted_wooden_bench`（广场长椅）、`marble_bust_01`、`brass_vase_01`、`planter_box_01`

### 5.3 Quaternius CC0 风格化人物模型与动作库（CC0 1.0 Public Domain）
- **人物与树木源镜像**：`trebeljahr/quaternius-showcase`（`modular_men`、`modular_women`、`nature_pack` 白桦树 `birch_1/2.glb`），原始作者 **Quaternius**（https://quaternius.com/），许可 **CC0 1.0 Public Domain**。
- **Universal Animation Library (UAL)**：`J-Ponzo/gltf-universal-animation-library`（原始作者 **Quaternius**，许可 **CC0 1.0 Public Domain**），提取 `Idle_Loop`、`Walk_Formal_Loop`、`Sitting_Idle_Loop`、`Idle_Talking_Loop`、`Fixing_Kneeling`、`Interact`。

### 5.4 Wikimedia Commons 真实古典音乐与环境音
完整元数据见 `docs/audio_manifest.json`：
| 文件 | 曲目 / 内容 | 许可证 | 来源与署名 |
| --- | --- | --- | --- |
| `public/audio/organ_bach_bwv639.ogg` | J. S. Bach — *Ich ruf zu dir, Herr Jesu Christ*, BWV 639（Heilig-Geist 管风琴实录） | **CC0 1.0** | 演奏：Yeonju Sarah Kim；Wikimedia Commons |
| `public/audio/choir_ave_maria.ogg` | *Schola Gregoriana — Ave Maria*（格里高利圣咏实录） | **CC BY-SA 3.0** | Wikimedia Commons（*File:Schola_Gregoriana-Ave_Maria.ogg*），按 CC BY-SA 3.0 保留署名与同许可共享说明 |
| `public/audio/bell_cathedral_chime.ogg` | 圣尼古拉大教堂钟声实录 | **CC0 1.0** | Zabuhailo；Wikimedia Commons |
| `public/audio/bell_downs.ogg` | 大教堂远景钟声 | **Public domain** | Wikimedia Commons |
| `public/audio/ambience_wind_night.ogg` | 室外风声与夜境环境音 | **Public domain** | Wikimedia Commons |

### 5.5 程序化教堂艺术资源（项目原创）
- **彩窗与地毯纹理**：`src/cathedral/cathedralTextures.ts`（铅条彩绘尖窗、12 瓣径向玫瑰花窗、地面彩窗投影贴花、蓝金几何编织中轴地毯、微尘粒子纹理）。
- **TSL 着色器**：`src/cathedral/cathedralShaders.ts`（暮光钴蓝穹顶与圆形微星、菲涅尔柔边体积光束、彩窗呼吸发光、雨后微湿花岗岩广场、浅水镜面水池、多相位烛火）。
