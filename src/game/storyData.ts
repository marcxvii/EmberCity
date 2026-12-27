import type {
  CargoDef,
  CargoId,
  CollectibleDef,
  CollectibleId,
  InboxMessage,
  NPCId,
  NewsEntry,
  QuestDef,
  QuestId,
  ShopUpgradeDef,
} from './types';

export const CARGO_DEFS: Record<CargoId, CargoDef> = {
  voltage_module: {
    id: 'voltage_module',
    name: '耐潮稳压组件',
    description: '陆凯封装好的琥珀色防潮模块，准备送往微光咖啡馆。',
    color: 0xc99c5b,
    glow: 0xffb866,
  },
  ramen_thermos: {
    id: 'ramen_thermos',
    name: '滚烫豚骨汤保温壶',
    description: '林伯刚熬好的一壶豚骨高汤，趁热送到静雨书店门口吧。',
    color: 0xb86646,
    glow: 0xff9f5c,
  },
  resonator_core: {
    id: 'resonator_core',
    name: '主谐振稳压芯',
    description: '在三号变电站深处仍在微弱呼吸的旧世代琥珀核心。',
    color: 0xdca85c,
    glow: 0xffd088,
  },
  harmonic_reel: {
    id: 'harmonic_reel',
    name: '旧日和声母盘',
    description: '林诺修复后的醋酸纤维母盘，录有停电前一晚的城市钟声。',
    color: 0x4ca6a8,
    glow: 0x72ebe4,
  },
  spare_umbrella: {
    id: 'spare_umbrella',
    name: '备用折叠雨伞',
    description: '微光咖啡馆借出的暖杏色雨伞，听雨巷口的旅人正需要它。',
    color: 0xc88a68,
    glow: 0xf4c494,
  },
};

export const SHOP_UPGRADES: ShopUpgradeDef[] = [
  {
    id: 'string_lights',
    name: '暖光窗畔星灯串',
    subtitle: 'Apartment Lighting',
    price: 90,
    description: '沿 58 层全景落地窗横梁垂挂柔和的爱迪生暖光灯泡，为雨夜客厅添上一圈温度。',
    locationLabel: '客厅北窗上方',
  },
  {
    id: 'feature_tree',
    name: '星烬观景室内树',
    subtitle: 'Botanical Accent',
    price: 85,
    description: '在客厅与卧室木格栅之间添置一株带着柔和地灯的枝叶绿植。',
    locationLabel: '客厅西侧格栅旁',
  },
  {
    id: 'paper_lantern',
    name: '暖玉落地纸灯',
    subtitle: 'Mood Lamp',
    price: 100,
    description: '在窗边中古休闲椅旁放下一盏温润的雕塑纸灯，夜间阅读与听雨更加安心。',
    locationLabel: '窗边休闲椅旁',
  },
  {
    id: 'pourover_corner',
    name: '微光手冲咖啡角',
    subtitle: 'Kitchen Ritual',
    price: 110,
    description: '林诺帮你配齐黄铜手冲壶、滤杯与温杯架，厨房半岛从此飘着咖啡香。',
    locationLabel: '开放式厨房半岛',
  },
  {
    id: 'vinyl_rack',
    name: '静雨黑胶珍藏架',
    subtitle: 'Audio Sanctuary',
    price: 130,
    description: '在东墙唱片柜旁增加背光黑胶展示槽与纪念封套，并解锁更饱满的夜间和弦氛围。',
    locationLabel: '东墙唱片角落',
  },
];

export const COLLECTIBLE_DEFS: Record<CollectibleId, CollectibleDef> = {
  tuning_fork: {
    id: 'tuning_fork',
    name: '半枚黄铜音叉',
    shortTag: '旧日遗物 · 01',
    zoneLabel: '高架玻璃观景步道',
    lore: '在高架步道栏杆下发现的黄铜密封筒里，静静躺着半枚被雨水打磨得温润的音叉，背面刻着「致下一个雨夜的修灯人」。',
    accentColor: '#f2c882',
  },
  harbor_vinyl: {
    id: 'harbor_vinyl',
    name: '《雨夜海港 #07》黑胶',
    shortTag: '稀有唱片 · 02',
    zoneLabel: '静雨书店 · 唱片',
    lore: '停电那晚之前发行的最后一张城市环境声唱片。放在 58 层唱机上，也许能听见曾经未熄灯的海港。',
    accentColor: '#f08ea6',
  },
  harbor_camera: {
    id: 'harbor_camera',
    name: '旧海港胶片相机',
    shortTag: '稀有纪念 · 03',
    zoneLabel: '潮汐三号变电站',
    lore: '遗落在变电站维修壁龛里的金属胶片机，快门还卡在半按的位置。取景器上贴着一张小小的潮汐街手绘地图。',
    accentColor: '#82d8e8',
  },
  amber_crystal: {
    id: 'amber_crystal',
    name: '潮汐零号琥珀晶',
    shortTag: '异常结晶 · 04',
    zoneLabel: '潮汐三号变电站',
    lore: '长期浸润在共振核心旁而凝结出的温热琥珀晶体。关掉房间主灯后，它依然会像呼吸一样散出微光。',
    accentColor: '#ffb862',
  },
  wishing_bottle: {
    id: 'wishing_bottle',
    name: '雨息庭院祈愿瓶',
    shortTag: '居民记忆 · 05',
    zoneLabel: '雨息休憩广场',
    lore: '藏在水槽石沿边的玻璃漂流瓶，里面折着一小张被潮气浸软的便签：「等这条街的灯再亮起来，我们一起去教堂听钟声。」',
    accentColor: '#98e6c8',
  },
};

export const QUEST_DEFS: Record<QuestId, QuestDef> = {
  q1_first_light: {
    id: 'q1_first_light',
    title: '雨夜来信：第一盏灯',
    subtitle: '序幕配送',
    main: true,
    rewardCredits: 140,
    summary: '查看书桌上的星火终端，下楼去余烬工坊取件，并送到微光咖啡馆。',
    objectives: [
      { id: 'check_terminal', label: '在书桌终端查看陆凯的委托（或按 Tab）', scene: 'apartment', pos: [-4.65, 1.15, -1.5] },
      { id: 'pickup_module', label: '前往「余烬工坊」向陆凯领取稳压组件', scene: 'district', pos: [18.35, 2.25, 24.5] },
      { id: 'deliver_nora', label: '将组件送到「微光咖啡馆」交给林诺', scene: 'district', pos: [-17.55, 2.25, 5.0] },
    ],
  },
  q2_warm_ticket: {
    id: 'q2_warm_ticket',
    title: '沸腾的旧票据',
    subtitle: '街区微光',
    main: true,
    rewardCredits: 120,
    summary: '帮林伯把滚烫的汤送到静雨书店，并用他珍藏的铜质线圈修复主街配电箱。',
    objectives: [
      { id: 'talk_lin', label: '回到「潮汐深夜面屋」找林伯聊聊', scene: 'district', pos: [-9.2, 1.6, 16.0] },
      { id: 'deliver_soup', label: '趁热将豚骨汤送到「静雨书店」门口投递点', scene: 'district', pos: [-8.2, 1.4, -13.8] },
      { id: 'fix_street_box', label: '启动潮汐主街西侧路灯配电箱，恢复整条街暖灯', scene: 'district', pos: [-7.6, 1.4, 8.8] },
    ],
  },
  q3_glass_chime: {
    id: 'q3_glass_chime',
    title: '沉在玻璃上的和声',
    subtitle: '云端线索',
    main: true,
    rewardCredits: 100,
    summary: '林诺在修复后的街区信号里听到了熟悉的和弦。去观景天桥，再前往圣光大教堂寻找答案。',
    objectives: [
      { id: 'talk_nora_clue', label: '去「微光咖啡馆」听林诺讲刚才捕捉到的声音', scene: 'district', pos: [-17.6, 1.6, 5.0] },
      { id: 'find_capsule', label: '乘玻璃电梯上「高架观景步道」，寻找异常信号源', scene: 'district', pos: [0.0, 7.6, -16.5] },
      { id: 'meet_serene', label: '前往「圣光大教堂」拜访守灯人·瑟琳', scene: 'cathedral', pos: [2.85, 3.45, -39.6] },
    ],
  },
  q4_substation_03: {
    id: 'q4_substation_03',
    title: '零灯变电站：余烬心跳',
    subtitle: '危险区域',
    main: true,
    rewardCredits: 180,
    summary: '带着圣堂铜钥匙打开汐影巷深处的检修闸门，避开失稳脉冲，找回还在跳动的共振核心。',
    objectives: [
      { id: 'enter_substation', label: '前往「汐影巷」深处开启变电检修门', scene: 'district', pos: [-24.8, 1.6, -11.5] },
      { id: 'recover_core', label: '避开脉冲光束，抵达主核心室取回谐振稳压芯', scene: 'substation', pos: [0.0, 1.8, -31.5] },
      { id: 'exit_substation', label: '沿侧廊撤离变电站，返回潮汐街区', scene: 'substation', pos: [0.0, 1.8, 6.2] },
    ],
  },
  q5_relight: {
    id: 'q5_relight',
    title: '重新点亮',
    subtitle: '高潮篇章',
    main: true,
    rewardCredits: 220,
    summary: '将共振核心带给陆凯，然后带着和声母盘走进圣光大教堂，替整座余烬之城按下那个停摆三年的开关。',
    objectives: [
      { id: 'give_core_kai', label: '回到「余烬工坊」将共振核心交给陆凯', scene: 'district', pos: [18.4, 1.6, 24.5] },
      { id: 'restore_hub', label: '启动潮汐主街星盘枢纽，点亮整个街区', scene: 'district', pos: [0.0, 0.2, -33.5] },
      { id: 'cathedral_climax', label: '进入「圣光大教堂」，在祈愿烛台前点亮共振灯芯', scene: 'cathedral', pos: [-11.4, 2.2, 8.5] },
    ],
  },
  q6_home: {
    id: 'q6_home',
    title: '回到雨夜之上的家',
    subtitle: '第一章尾声',
    main: true,
    rewardCredits: 0,
    summary: '一切重新亮起之后，乘电梯回到 58 层公寓，看看窗口之外，也为自己留一段安静的夜晚。',
    objectives: [
      { id: 'return_home', label: '返回 58F 公寓，看看你的家与窗外焕然一新的城市', scene: 'apartment', pos: [0.1, 1.2, -0.3] },
      { id: 'sit_window', label: '坐在窗边沙发静听片刻（E），迎接第一章落幕', scene: 'apartment', pos: [-0.15, 1.24, 0.24] },
    ],
  },
  s1_umbrella_favor: {
    id: 's1_umbrella_favor',
    title: '听雨巷的借伞人',
    subtitle: '支线小事',
    main: false,
    rewardCredits: 60,
    summary: '雨夜里有个常客把伞落在了咖啡馆，顺路帮林诺递过去吧。',
    objectives: [
      { id: 'get_umbrella', label: '在「微光咖啡馆」柜台领取备用雨伞', scene: 'district', pos: [-17.6, 1.6, 5.0] },
      { id: 'give_umbrella', label: '将雨伞交给「听雨巷口」公交亭旁的乘客', scene: 'district', pos: [5.4, 1.6, 37.8] },
    ],
  },
};

export const INITIAL_MESSAGES: InboxMessage[] = [
  {
    id: 'msg_kai_intro',
    from: '陆凯 · Kai',
    role: '余烬工坊',
    title: '救急！今晚有件耐潮模块',
    body: '邻居，醒了没？我刚封好一套耐潮稳压组件，原本要送去林诺那边给老音箱稳压。结果主街雨水倒灌，我走不开工坊。方便下楼搭把手吗？报酬 ¥140，现结！',
    time: '22:41',
    read: false,
  },
  {
    id: 'msg_nora_intro',
    from: '林诺 · Nora',
    role: '微光咖啡馆',
    title: '留了一个靠窗的位置',
    body: '今晚雨势有点密，但黑胶机刚暖好。陆凯说你会顺路送东西过来，不用赶，我给你留了一杯温热的燕麦拿铁。',
    time: '22:46',
    read: false,
  },
];

export const INITIAL_NEWS: NewsEntry[] = [
  {
    id: 'news_surge',
    tag: '城市档案',
    title: '潮涌失压事故三周年：北区微光电网仍未全面复通',
    body: '市政调度处宣布潮汐三号变电巷继续维持封闭检修状态。居民委员会感谢沿街商户以自备储能维持夜间照明。',
  },
  {
    id: 'news_cathedral',
    tag: '人文',
    title: '圣光大教堂夜间照常开放至午夜',
    body: '守灯人团队表示，教堂地下独立蓄电系统运行稳定，欢迎雨夜归途的市民入内避雨、点烛或静坐聆听管风琴。',
  },
];

export const EVOLVING_NEWS: Record<string, NewsEntry> = {
  lamps_on: {
    id: 'news_lamps_on',
    tag: '街区快讯',
    title: '潮汐主街西侧灯带异常恢复供电！',
    body: '今晚早些时候，停摆多日的旧街路灯与静雨书店招牌重新亮起，不少附近住户自发下楼散步。',
  },
  city_relit: {
    id: 'news_city_relit',
    tag: '头条 · 余烬日报',
    title: '三年来的第一束暖光：潮汐街区全线重新点亮',
    body: '随星盘枢纽并网运行，汐影巷、听雨巷与星盘广场同时恢复暖白照明，城市时钟重新开始转动。',
  },
  buoy_hint: {
    id: 'news_buoy_hint',
    tag: '无线电杂讯',
    title: '检测到来自「二号海港浮标站」的微弱应答信号',
    body: '……这里……潮位记录仪……还剩半格电池……有人听见大教堂的钟声了吗……（第二章预告）',
  },
};

export const AMBIENT_BARKS: string[] = [
  '今晚的雨听起来比昨天温柔了一点。',
  '听说林伯又熬了一锅新汤，路过都觉得香。',
  '再往北走就能看见大教堂的玫瑰花窗了。',
  '这几年路灯时亮时暗，真希望有天能一直亮着。',
  '星盘广场那座钟停好久了……不知道还能不能转。',
  '汐影巷里面以前有条老检修道，后来铁门一直锁着。',
  '微光咖啡馆的黑胶声音不大，但下雨天听刚刚好。',
  '天桥上的风挺凉的，不过抬头看城市真好看。',
];

export const NPC_DISPLAY_NAMES: Record<NPCId, { name: string; role: string }> = {
  master_lin: { name: '林伯', role: '潮汐深夜面屋 · 店主' },
  barista_nora: { name: '林诺 · Nora', role: '微光咖啡馆 · 咖啡师' },
  mechanic_kai: { name: '陆凯 · Kai', role: '余烬工坊 · 维修技师' },
  sister_serene: { name: '守灯人 · 瑟琳', role: '圣光大教堂 · 守灯人' },
};
