export interface DistrictPreset {
  id: string;
  label: string;
  pos: [number, number, number];
  target: [number, number, number];
  fov?: number;
  seated?: boolean;
}

export interface DistrictDialogueNode {
  speaker: string;
  role: string;
  text: string;
  replies: Array<{
    label: string;
    next?: number;
    buyItem?: { name: string; price: number };
    action?: 'enter_cathedral' | 'enter_apartment';
  }>;
}

export const DISTRICT_PRESETS: DistrictPreset[] = [
  { id: 'd01_main_street_hero', label: '潮汐主街全景', pos: [0.0, 2.35, 57.5], target: [0.0, 6.8, -50.0], fov: 56 },
  { id: 'd02_sidewalk_fpv', label: '人行道第一人称', pos: [-5.2, 1.72, 30.0], target: [-1.2, 2.6, -12.0], fov: 54 },
  { id: 'd03_ramen_stall', label: '深夜餐饮面摊', pos: [-4.55, 2.04, 16.8], target: [-8.8, 2.42, 16.1], fov: 64 },
  { id: 'd04_cafe_interior', label: '微光咖啡馆室内', pos: [-11.8, 1.72, 10.6], target: [-14.2, 1.48, 2.2], fov: 58 },
  { id: 'd05_repair_station', label: '余烬维修工坊', pos: [10.8, 1.76, 26.8], target: [18.8, 1.42, 24.0], fov: 56 },
  { id: 'd06_west_alley', label: '汐影霓虹小巷', pos: [-24.6, 1.85, 38.0], target: [-24.8, 3.2, 2.0], fov: 56 },
  { id: 'd07_pocket_plaza', label: '雨息休憩广场', pos: [11.6, 1.88, -0.2], target: [18.2, 2.2, -4.6], fov: 56 },
  { id: 'd08_skywalk_night', label: '高架玻璃步道', pos: [0.0, 8.42, -14.7], target: [0.0, 2.8, 36.0], fov: 58 },
  { id: 'd09_cathedral_vista', label: '广场远眺大教堂', pos: [0.0, 8.45, -18.3], target: [0.0, 22.0, -135.0], fov: 56 },
  { id: 'd10_sunken_plaza', label: '下沉星盘广场', pos: [-11.8, 3.1, -24.8], target: [0.0, 12.5, -96.0], fov: 60 },
  { id: 'd11_lobby_elevator', label: '公寓大堂电梯', pos: [2.8, 1.82, 66.2], target: [0.0, 1.6, 72.8], fov: 56 },
  { id: 'd12_east_lane', label: '听雨静谧窄巷', pos: [10.4, 1.78, 42.0], target: [32.0, 2.6, 42.0], fov: 54 },
  { id: 'd14_bookshop_vinyl', label: '静雨旧书与黑胶', pos: [-4.6, 1.72, -11.2], target: [-13.5, 1.85, -14.8], fov: 58 },
  { id: 'd15_vehicles_closeup', label: '近未来车辆近景', pos: [15.4, 1.55, 46.8], target: [19.8, 0.95, 43.8], fov: 50 },
];

export type NamedNPCId = 'master_lin' | 'barista_nora' | 'mechanic_kai';

export const DISTRICT_DIALOGUES: Record<NamedNPCId, DistrictDialogueNode[]> = {
  master_lin: [
    {
      speaker: '林伯',
      role: '潮汐深夜面摊 · 店主',
      text: '哟，刚从楼上下来？这雨下得像要把整条街泡软了。锅里的豚骨高汤正好熬透，先坐下暖暖手吧。',
      replies: [
        { label: '来一碗潮汐浓汤拉面（¥12）', buyItem: { name: '潮汐浓汤拉面', price: 12 }, next: 1 },
        { label: '给我一杯热柚子蜂蜜茶（¥6）', buyItem: { name: '热柚子蜂蜜茶', price: 6 }, next: 1 },
        { label: '今晚生意怎么样？', next: 2 },
        { label: '我先去逛逛，待会再来。' },
      ],
    },
    {
      speaker: '林伯',
      role: '潮汐深夜面摊 · 店主',
      text: '趁热吃！汤里加了一点炙烤橙皮和海带。以前老码头还在的时候，夜班修灯人下工都爱围着我这口锅聊天。',
      replies: [
        { label: '谢谢林伯，很暖胃。', next: 2 },
        { label: '慢慢聊，我先坐一会儿。' },
      ],
    },
    {
      speaker: '林伯',
      role: '潮汐深夜面摊 · 店主',
      text: '街对面工坊的小凯今晚也在赶修信号箱。你要是往北走到星盘广场，大教堂的钟声快响了——听一听，心会静下来。',
      replies: [
        { label: '谢谢林伯，我去看看。' },
      ],
    },
  ],
  barista_nora: [
    {
      speaker: '林诺 · Nora',
      role: '微光咖啡馆 · 咖啡师',
      text: '欢迎来到微光。门外的雨声到了这扇玻璃后面就会变轻很多——我正在放一张老黑胶，挑个靠窗的位子坐吧。',
      replies: [
        { label: '点一杯琥珀手冲咖啡（¥18）', buyItem: { name: '琥珀手冲咖啡', price: 18 }, next: 1 },
        { label: '来一杯燕麦暖拿铁（¥15）', buyItem: { name: '燕麦暖拿铁', price: 15 }, next: 1 },
        { label: '这里的音乐很舒服，是你选的吗？', next: 2 },
        { label: '我只是进来躲一会儿雨。' },
      ],
    },
    {
      speaker: '林诺 · Nora',
      role: '微光咖啡馆 · 咖啡师',
      text: '刚萃取好，带一点烘烤榛果和柑橘尾韵。窗外能直接看到雨落在潮汐主街上，再往北抬头还能望见圣光大教堂的尖塔。',
      replies: [
        { label: '谢谢你，我坐一会儿。' },
      ],
    },
    {
      speaker: '林诺 · Nora',
      role: '微光咖啡馆 · 咖啡师',
      text: '我以前是做城市声景设计的。后来发现大家每天听太多警报和广告，就开了这家小店，留一个可以安静听雨、听唱片的角落。',
      replies: [
        { label: '能留这样一个地方真好。' },
      ],
    },
  ],
  mechanic_kai: [
    {
      speaker: '陆凯 · Kai',
      role: '余烬工坊 · 城市维修技师',
      text: '嘿，邻居！这么晚还在外面转悠？我刚把潮汐主街第三组路灯稳压器调好，雨夜里最怕接线盒受潮。',
      replies: [
        { label: '工坊平时都负责些什么？', next: 1 },
        { label: '天桥那边夜景怎么样？', next: 2 },
        { label: '买一瓶防水润滑油备用（¥12）', buyItem: { name: '防水润滑油', price: 12 }, next: 1 },
        { label: '不打扰你忙了，回头见。' },
      ],
    },
    {
      speaker: '陆凯 · Kai',
      role: '余烬工坊 · 城市维修技师',
      text: '配送包裹、维护路灯、给老街的招牌换灯管——等过阵子街区重新联调，你如果愿意搭把手，我这儿正好缺个靠谱的夜行搭档。',
      replies: [
        { label: '听起来很有意思，到时候算我一份。' },
        { label: '那我先熟悉一下街区。' },
      ],
    },
    {
      speaker: '陆凯 · Kai',
      role: '余烬工坊 · 城市维修技师',
      text: '顺着雨息庭院旁边的玻璃电梯上去就是高架观景步道。站在正中央往北看是圣光大教堂，回头看就是整条发光的潮汐街——绝佳机位。',
      replies: [
        { label: '谢了，我马上上去看看！' },
      ],
    },
  ],
};
