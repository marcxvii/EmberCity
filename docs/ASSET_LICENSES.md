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

---

## 6. 第三阶段《潮汐街区》新增资产与许可证

### 6.1 原创 Blender 建筑、街区与室内资产
| 文件 | 源文件 / 脚本 | 说明 |
| --- | --- | --- |
| `public/models/district_ground.glb` | `blender/ember_city_tide_district.blend` / `blender/scripts/build_district_full.py` | 潮汐主街沥青路面、抬高人行道、汐影霓虹小巷、听雨窄巷、雨息休憩广场、下沉式星盘广场及双侧阶梯、高架曲面玻璃观景步道与轻轨高架桥 |
| `public/models/district_buildings.glb` | `blender/scripts/build_district_full.py` | 18 栋差异化多风格立体建筑（退台、转角壁柱、内凹窗台与窗棂、外挑阳台、空调外机、排水管、雨棚与屋顶水箱/设备间）及星烬寓所主楼 |
| `public/models/district_interiors.glb` | `blender/scripts/build_district_full.py` | 可自由进入的完整室内空间：微光咖啡馆、余烬维修工坊、星潮 24H 便利店与星烬寓所 1F 电梯大堂 |
| `public/models/district_props.glb` | `blender/scripts/build_district_full.py` | 潮汐深夜面摊、公交候车亭、自动贩卖机、镂空辐条自行车、灯笼串与悬垂线缆、动能黄铜雕塑、路灯与防撞柱 |
| `public/models/district_skyline.glb` | `blender/scripts/build_district_full.py` | 38 栋退台式远景城市天际线建筑群（搭配 TSL 程序化世界空间窗格着色器） |

### 6.2 Poly Haven CC0 城市 PBR 贴图与道具（CC0 1.0 Public Domain）
完整下载清单见 `docs/polyhaven_district_manifest.json`：
- **PBR 贴图（1K）**：`asphalt_01`、`asphalt_02`、`red_brick_03`、`brick_wall_001`、`concrete_wall_004`、`corrugated_iron_02`、`grey_plaster`、`painted_plaster_wall`、`painted_metal_shutter`
- **3D 城市道具**：`wooden_crate_01`、`wooden_crate_02`、`metal_trash_can`、`cardboard_box_01`、`covered_car`、`utility_box_01`、`shrub_02`（以及复用第一/二阶段已收录的 CC0 绿植、灯具、书套、茶具与白桦树资产）

### 6.3 程序化潮汐街区艺术与着色器（项目原创）
- **纹理资产**：`src/district/districtTextures.ts`（霓虹/街铺铭牌、未来数字广告牌、下沉广场天文星盘钟面、深夜面摊暖帘布幅、维修工坊诊断终端屏幕、1F 电梯楼层屏、自动贩卖机商品灯箱、小巷海报与柔和蒸汽粒子）。
- **TSL 着色器**：`src/district/districtShaders.ts`（雨夜天穹、多尺度有机湿润沥青与局部积水 shader、湿润花岗岩与石板地砖、具有室内层次深度的程序化商铺橱窗着色器、动态广告扫描线）。
- **交通与 NPC**：`src/district/DistrictTraffic.ts`（主街双向复古科幻轿车/厢式车与高架轻轨电车）；`src/district/DistrictNPCs.ts`（复用 Quaternius CC0 骨骼人物与 UAL 动画库，24 位差异化市民含 3 位可交互具名角色与雨伞行人）。
- **空间音频**：`src/district/DistrictAudio.ts`（区域动态低通雨声、远景交通低频、HRTF 定位面摊煮汤声、咖啡馆温暖爵士钢琴、高架步道风声，以及复用 Wikimedia CC0/PD 钟声与夜风录音）。

---

## 7. 第三阶段补充《城市街区专项美术重制》新增 CC0 与原创资产

完整清单见 `docs/overhaul_assets_manifest.json`（均经许可证核验，允许免费商用与再分发）：

### 7.1 Poly Haven 新增 CC0 PBR 贴图与 3D 资产（CC0 1.0 Public Domain）
- **PBR 贴图（1K）**：`clay_roof_tiles_02`、`grey_roof_tiles_02`、`japanese_cedar_planks`、`japanese_wooden_wall`、`herringbone_pavement_02`、`patterned_concrete_pavers_02`、`japanese_stone_wall`、`dark_wooden_planks`
- **街道/小巷/建筑细节 3D 模型**：`exterior_aircon_unit`、`modular_fire_escape`、`modular_airduct_circular_01`、`trashbag`、`barrel_stove`、`wooden_lantern_01`、`planter_box_01`、`caged_hanging_light`、`street_lamp_02`
- **商铺/面馆/咖啡馆/书店/工坊 3D 模型**：`tool_cart`、`worn_metal_rack`、`old_tyre`、`spray_paint_bottles`、`tire_pump`、`wooden_bookshelf_worn`、`boombox`、`croissant`、`carrot_cake`、`brass_pot_01`、`wooden_bowl_01`、`chinese_stool`、`wine_bottles_01`、`CoffeeCart_01`、`bar_chair_round_01`

### 7.2 Quaternius CC0 科幻与自然道具（CC0 1.0 Public Domain）
- 来源镜像：`trebeljahr/quaternius-showcase`（原始作者 Quaternius）：`cyberpunk_pack/Antenna_2.glb`、`TV_2.glb`、`Computer.glb`、`Tank.glb`、`nature_pack/PalmTree_1.glb`

### 7.3 原创 Blender 精雕资产与程序化植物贴图（项目自有）
- **近未来流线概念车**：`blender/scripts/build_vehicles_hero.py` → `public/models/vehicles/`（`car_wedge_silver.glb`、`car_wedge_copper.glb`、`car_aero_indigo.glb`、`car_shuttle_ivory.glb`）
- **分支透明叶片簇风格化树木与棕榈**：`blender/scripts/build_trees_hero.py` + `scripts/gen_foliage_and_textures.py` → `public/models/trees/`（`tree_zelkova.glb`、`tree_ornamental.glb`、`tree_blossom.glb`、`tree_palm_fan.glb`）
- **平滑法线 NPC 重导出**：`blender/scripts/build_npcs_v2.py` → `public/models/npc/animated/*.glb`（保留 UAL 骨骼动画与交互，消除硬质三角面反光）
- **潮汐街区四大建筑语言 + 东方双层拉面亭 + 艺术装饰星盘广场**：`blender/scripts/district_lib.py`、`blender/scripts/build_district_full.py` → `public/models/district_*.glb`

---

## 8. 第四阶段《第一章：重新点亮》NPC 全面商业级升级与新内容

### 8.1 Microsoft Rocketbox Avatar Library（MIT License）
- **来源**：[microsoft/Microsoft-Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox)（Copyright © 2020 Microsoft，**MIT License**），引用文献：Gonzalez-Franco et al., *Frontiers in Virtual Reality* 2020 (doi:10.3389/frvir.2020.561558)。
- **预转换 GLB 资源包**：Hugging Face [`codepawl/rocketbox-avatars-glb`](https://huggingface.co/datasets/codepawl/rocketbox-avatars-glb) 与 [`codepawl/rocketbox-motions-glb`](https://huggingface.co/datasets/codepawl/rocketbox-motions-glb)，以及步态骨架参考 [`ch-bas/rocketbox-threejs`](https://github.com/ch-bas/rocketbox-threejs)（均遵循原 MIT License）。
- **加工脚本**：`blender/scripts/build_npcs_rocketbox.py`、`blender/scripts/build_npcs_rocketbox_walk.py` → `public/models/npc_v3/`（20 位独立高精度人物模型 + `anims_male.glb` / `anims_female.glb` 共享 `Bip01` 骨骼动画库，包含原地平滑 `Walk`、`Idle`、`Breathe`、`Talk`、`SitChair`、`SitTable`、`Work`、`Phone`，剥离冗余形态键并经 Blender 实测座椅高度以消除穿模）。
- **第四阶段原创系统与场景**：`src/substation/SubstationScene.ts`（潮汐三号变电站危险区域）、`src/game/ApartmentUpgrades.ts`（58F 公寓可见升级与藏品陈列）、`src/game/CarriedItemView.ts`（第一人称可见配送货物）、`src/game/GameStore.ts`（版本化本地存档）。
