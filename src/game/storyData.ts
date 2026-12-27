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
    name: '防水包与电源箱',
    description: '旧黄铜转运箱装好的稳压电源，防水包侧袋里还压着沈岚那盘封签破了的 03:14 测试带。',
    color: 0xc99c5b,
    glow: 0xffb866,
  },
  ramen_thermos: {
    id: 'ramen_thermos',
    name: '热骨汤保温壶',
    description: '林伯刚灌满的骨汤，盖口垫了两层厨房纸防漏，趁热放到静雨书店避雨窗台。',
    color: 0xb86646,
    glow: 0xff9f5c,
  },
  resonator_core: {
    id: 'resonator_core',
    name: '三号站备用稳压芯',
    description: '从三号变电站主控柜拆回来的旧型稳压模块，铝壳上还带着余热。',
    color: 0xdca85c,
    glow: 0xffd088,
  },
  harmonic_reel: {
    id: 'harmonic_reel',
    name: '03:14 港口测试磁带',
    description: '林诺重新接好的四寸盘带，末尾多了四下新录进去的港口报时音。',
    color: 0x4ca6a8,
    glow: 0x72ebe4,
  },
  spare_umbrella: {
    id: 'spare_umbrella',
    name: '深灰折叠伞',
    description: '陆凯工坊门后挂着的备用伞，伞骨偏紧，挡潮汐街这种斜雨正好。',
    color: 0xc88a68,
    glow: 0xf4c494,
  },
};

export const SHOP_UPGRADES: ShopUpgradeDef[] = [
  {
    id: 'string_lights',
    name: '暖白窗框灯串',
    subtitle: 'Window Lights',
    price: 90,
    description: '沿北窗横梁拉一排低瓦数灯串，半夜不用开刺眼的顶灯。',
    locationLabel: '客厅北窗上方',
  },
  {
    id: 'feature_tree',
    name: '客厅龟背竹盆栽',
    subtitle: 'Indoor Plant',
    price: 85,
    description: '花鸟市场搬回来的大盆绿植，配一盏暖色夹式地灯，挡一挡格栅旁空着的墙角。',
    locationLabel: '客厅西侧格栅旁',
  },
  {
    id: 'paper_lantern',
    name: '折纸木架落地灯',
    subtitle: 'Floor Lamp',
    price: 100,
    description: '旧货摊淘来的竹骨宣纸灯，立在窗边单人椅旁，夜里翻账单和看书都不刺眼。',
    locationLabel: '窗边休闲椅旁',
  },
  {
    id: 'pourover_corner',
    name: '手冲滤杯角',
    subtitle: 'Kitchen Counter',
    price: 110,
    description: '一只黄铜细口壶、陶瓷滤杯和温杯垫，以后跑完夜班不用只泡速溶咖啡。',
    locationLabel: '开放式厨房半岛',
  },
  {
    id: 'vinyl_rack',
    name: '黑胶唱片展示架',
    subtitle: 'Record Shelf',
    price: 130,
    description: '把沈岚纸箱里没理完的唱片立上背光木架，省得梅雨天边角受潮卷边。',
    locationLabel: '东墙唱片角落',
  },
];

export const COLLECTIBLE_DEFS: Record<CollectibleId, CollectibleDef> = {
  tuning_fork: {
    id: 'tuning_fork',
    name: '「03:14」铜质港口工牌',
    shortTag: '旧日遗物 · 01',
    zoneLabel: '高架观景天桥',
    lore: '卡在天桥收音盒底槽里的铜质工牌，正面压着港口声学组编号，背面用油性笔潦草写着「03:14」，底下划了个小「岚」字。',
    accentColor: '#f2c882',
  },
  harbor_vinyl: {
    id: 'harbor_vinyl',
    name: '《夜航轮渡 #07》试音盘',
    shortTag: '旧版唱片 · 02',
    zoneLabel: '静雨书店 · 唱片',
    lore: '夜班轮渡停航前压制的最后一批环境声样盘。封套里夹着一张手写测点表，三号站排水沟的位置被红笔圈了两回。',
    accentColor: '#f08ea6',
  },
  harbor_camera: {
    id: 'harbor_camera',
    name: '防水胶片傻瓜机',
    shortTag: '维修遗物 · 03',
    zoneLabel: '潮汐三号变电站',
    lore: '放在检修走廊配电箱顶上的旧胶片机，计数器停在 27。镜头盖内侧粘着张泛黄的地下线管手绘草图。',
    accentColor: '#82d8e8',
  },
  amber_crystal: {
    id: 'amber_crystal',
    name: '封胶测试电容块',
    shortTag: '工坊样本 · 04',
    zoneLabel: '潮汐三号变电站',
    lore: '北线隔离柜里拆出的琥珀色浇筑电容块，侧面还贴着条发灰的蓝字胶带：「陆振海签字 · 暂留核查」。',
    accentColor: '#ffb862',
  },
  wishing_bottle: {
    id: 'wishing_bottle',
    name: '潮汐广场玻璃药瓶',
    shortTag: '街坊便签 · 05',
    zoneLabel: '雨息广场',
    lore: '塞在石沿排水缝里的褐色小药瓶，里头卷着张泡皱的便利店小票，背面圆珠笔字歪歪扭扭：「夜渡哪天复航，请你吃双份葱花。」',
    accentColor: '#98e6c8',
  },
};

export const QUEST_DEFS: Record<QuestId, QuestDef> = {
  q1_first_light: {
    id: 'q1_first_light',
    title: '封签破了',
    subtitle: '序幕 · 下楼',
    main: true,
    rewardCredits: 140,
    summary: '看一眼书桌上的留言，下楼找陆凯拿回沈岚寄放的防水包，顺手把电源箱送去微光咖啡馆。',
    objectives: [
      { id: 'check_terminal', label: '靠近书桌查验破损封签（E）或查看终端（Tab）', scene: 'apartment', pos: [-4.75, 1.05, -1.5] },
      { id: 'pickup_module', label: '下楼沿主街进余烬工坊（西门），找陆凯查防水包与电源箱', scene: 'district', pos: [18.35, 1.9, 24.5] },
      { id: 'deliver_nora', label: '沿主街进微光咖啡馆（东门），把防水包与电源箱交给林诺', scene: 'district', pos: [-17.55, 1.9, 5.0] },
    ],
  },
  q2_warm_ticket: {
    id: 'q2_warm_ticket',
    title: '借一盏街灯',
    subtitle: '街区 · 检修',
    main: true,
    rewardCredits: 120,
    summary: '回面屋找林伯问清楚跳闸时掉出的旧票据，修好咖啡馆外的潮湿路灯箱，再把热汤留在书店避雨窗台。',
    objectives: [
      { id: 'talk_lin', label: '去潮汐深夜面屋找林伯，收好热汤和旧票据', scene: 'district', pos: [-9.22, 1.85, 16.0] },
      { id: 'fix_street_box', label: '检修微光咖啡馆外潮湿的路灯配电箱', scene: 'district', pos: [-7.6, 0.78, 8.8] },
      { id: 'deliver_soup', label: '把热汤留在静雨书店避雨窗台（老周下地下室舀水了）', scene: 'district', pos: [-8.2, 0.85, -13.8] },
    ],
  },
  q3_glass_chime: {
    id: 'q3_glass_chime',
    title: '雨幕另一头的回音',
    subtitle: '主线 · 线索',
    main: true,
    rewardCredits: 100,
    summary: '听林诺放完那盘旧磁带，乘玻璃电梯上观景天桥查收音盒，再去大教堂找管理员瑟琳对证。',
    objectives: [
      { id: 'talk_nora_clue', label: '回微光咖啡馆听林诺放完那盘旧磁带', scene: 'district', pos: [-17.55, 1.85, 5.0] },
      { id: 'find_capsule', label: '乘玻璃电梯上观景天桥，接通收音盒', scene: 'district', pos: [0.0, 7.2, -16.5] },
      { id: 'meet_serene', label: '沿亮起的广场走进圣光大教堂，找管理员瑟琳', scene: 'cathedral', pos: [2.85, 2.2, -39.6] },
    ],
  },
  q4_substation_03: {
    id: 'q4_substation_03',
    title: '三号变电站',
    subtitle: '主线 · 地下',
    main: true,
    rewardCredits: 180,
    summary: '用钥匙打开汐影巷尽头的检修铁门，避开故障光束，去主控柜拆回备用稳压芯。侧廊有台旧记录仪。',
    objectives: [
      { id: 'enter_substation', label: '前往汐影巷深处，打开三号变电站检修闸门', scene: 'district', pos: [-24.8, 1.52, -11.2] },
      { id: 'recover_core', label: '避开扫描束，到主控室拆回备用稳压芯', scene: 'substation', pos: [0.0, 1.55, -31.5] },
      { id: 'exit_substation', label: '沿侧廊撤离三号变电站，返回潮汐街区', scene: 'substation', pos: [0.0, 1.8, 6.2] },
    ],
  },
  q5_relight: {
    id: 'q5_relight',
    title: '恢复主街',
    subtitle: '主线 · 并网',
    main: true,
    rewardCredits: 220,
    summary: '把稳压芯交给陆凯测完阻抗，启动下沉广场星盘枢纽，再去教堂侧廊烛台旁接通应急总线。',
    objectives: [
      { id: 'give_core_kai', label: '回余烬工坊把备用稳压芯交给陆凯', scene: 'district', pos: [18.35, 1.9, 24.5] },
      { id: 'restore_hub', label: '启动下沉广场星盘枢纽，恢复整条潮汐街主灯', scene: 'district', pos: [0.0, 0.62, -23.5] },
      { id: 'cathedral_climax', label: '前往圣光大教堂侧廊烛台处，接通应急总线', scene: 'cathedral', pos: [-11.4, 2.2, 8.5] },
    ],
  },
  q6_home: {
    id: 'q6_home',
    title: '回家',
    subtitle: '尾声 · 58F',
    main: true,
    rewardCredits: 0,
    summary: '街灯都通上了。乘电梯回 58 楼沈岚留下的公寓，坐下歇一会儿。',
    objectives: [
      { id: 'return_home', label: '返回 58F 公寓，看看窗外重新通电的潮汐街', scene: 'apartment', pos: [0.1, 1.2, -0.3] },
      { id: 'sit_window', label: '坐在窗边沙发歇一会儿（E）', scene: 'apartment', pos: [-0.15, 1.24, 0.24] },
    ],
  },
  s1_umbrella_favor: {
    id: 's1_umbrella_favor',
    title: '雨衣之外',
    subtitle: '支线 · 顺路',
    main: false,
    rewardCredits: 60,
    summary: '公交亭等末班车的人没带伞，顺路把备用折叠伞递过去。',
    objectives: [
      { id: 'get_umbrella', label: '去余烬工坊或微光咖啡馆拿那把深灰折叠伞', scene: 'district', pos: [-17.55, 1.85, 5.0] },
      { id: 'give_umbrella', label: '把伞递给听雨巷口公交亭下等车的人', scene: 'district', pos: [5.35, 1.6, 37.8] },
    ],
  },
};

export const INITIAL_MESSAGES: InboxMessage[] = [
  {
    id: 'msg_kai_intro',
    from: '陆凯',
    role: '余烬工坊',
    title: '语音转字 · 下来一趟，你姐那只包',
    body: '沈砚，睡没？雨一急林伯那破空开又跳了，老头在棚底下骂半天。顺便说声，我清柜底拖出你姐去年放我这儿那只防水包，封签裂了，夹层压着张写你房号的条子。下来拿，再不管我就当废品扔角落了。',
    time: '22:41',
    read: false,
  },
  {
    id: 'msg_lease_final',
    from: '周女士 · 物业账务',
    role: '潮汐公寓 58F',
    title: '退租与下月水电结清提醒',
    body: '沈先生您好，登记在沈岚名下的公司续租协议将于下月底到期。若不再延租，请在本月结清尾期电费及宽带，并把两把门禁卡交回一楼值班台。',
    time: '21:18',
    read: false,
  },
  {
    id: 'msg_nora_intro',
    from: '林诺',
    role: '微光咖啡馆',
    title: '卷帘门留到十一点半',
    body: '陆凯说今晚会把电源箱和一只旧防水包转过来。我不急着收摊，十一点半前敲西侧玻璃就行。雨斜，贴屋檐走。',
    time: '22:50',
    read: false,
  },
];

export const INITIAL_NEWS: NewsEntry[] = [
  {
    id: 'news_surge',
    tag: '街区公告',
    title: '港口大停电三周年：北区夜航轮渡仍未恢复',
    body: '市政电网通知，潮汐三号变电站北线继续保持隔离。下街沿街商户夜间维持自备逆变器供电，请雨天远离潮湿配电箱。',
  },
  {
    id: 'news_cathedral',
    tag: '社区通知',
    title: '圣光大教堂避雨点夜间值守照常',
    body: '值守室提醒，教堂地下柴油发电机与机械报时装置运行正常，大雨时段开放至午夜，一楼大厅备有热开水与折叠毯。',
  },
];

export const EVOLVING_NEWS: Record<string, NewsEntry> = {
  lamps_on: {
    id: 'news_lamps_on',
    tag: '街区动态',
    title: '主街西侧老路灯今晚恢复通电',
    body: '咖啡馆外到静雨书店一线的几盏路灯刚刚重新亮起，电表负荷稳定，已经有几户开窗看动静了。',
  },
  city_relit: {
    id: 'news_city_relit',
    tag: '头条 · 潮汐晚报',
    title: '停电三年后，潮汐街区主干照明全线恢复',
    body: '下沉广场星盘枢纽完成并网后，汐影巷、听雨巷及北侧主街恢复常态供电，老钟楼同步重新报时。',
  },
  buoy_hint: {
    id: 'news_buoy_hint',
    tag: '短波杂讯',
    title: '外海二号浮标站出现间歇性应答',
    body: '[杂音] 二号浮标 / 记录仪剩两格电 / 北面钟响收到了 [信号中断]（第二章线索）',
  },
};

export const AMBIENT_BARKS: string[] = [
  '这鞋底早透了，走哪儿都咯吱响。',
  '末班车又晚二十分钟，站牌连个挡风的地儿都没有。',
  '房租月底又要催了，下礼拜还得再接两趟夜班活。',
  '面屋那锅汤味儿飘过两条街，闻着就饿。',
  '林伯摊子那破空开一遇大雨就跳，早该换新的了。',
  '老码头以前凌晨三点还有夜航船进港。',
  '雨棚漏水漏到我后脖颈上了，烦死了。',
  '咖啡馆今天十一点半还开着？门口那盏灯刚才闪了两下。',
  '大教堂后头柴油机刚才好像启动了，突突响了半天。',
  '汐影巷铁门锁了快三年，谁还记得钥匙在谁手里。',
  '明早要是还下，这趟货真得加两层塑料袋。',
  '刚才天桥顶上是不是有人开过手电？可能是我眼花。',
];

export const NPC_DISPLAY_NAMES: Record<NPCId, { name: string; role: string }> = {
  master_lin: { name: '林伯', role: '潮汐深夜面屋 · 店主' },
  barista_nora: { name: '林诺', role: '微光咖啡馆 · 咖啡师' },
  mechanic_kai: { name: '陆凯', role: '余烬工坊 · 维修技师' },
  sister_serene: { name: '瑟琳', role: '圣光大教堂 · 夜间值守管理员' },
};
