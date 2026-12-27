import type { GameStore } from './GameStore';
import { COLLECTIBLE_DEFS } from './storyData';
import type { CollectibleId } from './types';

export interface QuestEventOutcome {
  toast?: string;
  playChime?: boolean;
  playBell?: boolean;
  collected?: CollectibleId;
  triggerCityWave?: boolean;
  triggerClimax?: boolean;
  blackBoxModal?: boolean;
  showEnding?: boolean;
}

/**
 * Centralized state-transition rules for Chapter 1: 重新点亮.
 * Guarantees zero stuck quests, consistent rewards, evolving messages/news & NPC trust!
 */
export function applyQuestEvent(store: GameStore, event: string): QuestEventOutcome {
  const f = store.state.flags;
  const qs = store.state.questStatus;

  switch (event) {
    case 'check_terminal': {
      if (!f.terminalChecked) {
        f.terminalChecked = true;
        store.setQuest('q1_first_light', 'active', 1);
        store.markMessageRead('msg_kai_intro');
        return { toast: '已接收委托：前往 1F 潮汐街区「余烬工坊」取件', playChime: true };
      }
      return {};
    }
    case 'q1_pickup_module': {
      store.markNPCMet('mechanic_kai', 1, 'gave_module');
      store.setCarrying('voltage_module');
      store.setQuest('q1_first_light', 'active', 2);
      return { toast: '已领取「耐潮稳压组件」· 前往微光咖啡馆交给林诺', playChime: true };
    }
    case 'q1_help_lin': {
      store.markNPCMet('master_lin', 1, 'asked_help');
      return { toast: '前往面摊右侧铜箱，按 E 修复分流开关' };
    }
    case 'ramen_breaker_fixed': {
      if (f.ramenBreakerFixed) return {};
      f.ramenBreakerFixed = true;
      if (qs.q1_first_light === 'active' && store.state.questStep.q1_first_light === 2) {
        f.helpedLinBeforeDelivery = true;
      }
      store.markNPCMet('master_lin', 1, 'breaker_fixed');
      store.addMessage({
        id: 'msg_lin_thanks',
        from: '林伯',
        role: '潮汐深夜面屋',
        title: '面摊灯又亮起来啦',
        body: '刚才那一下真及时！这锅汤替你温着，忙完顺路过来，我有件压箱底的东西给你。',
        time: '23:04',
      });
      return { toast: '面摊雨棚暖灯已恢复！林伯对你刮目相看', playChime: true };
    }
    case 'q1_deliver_nora': {
      store.markNPCMet('barista_nora', 1, 'got_module');
      store.setCarrying(null);
      const bonus = f.helpedLinBeforeDelivery ? 30 : 0;
      store.addCredits(140 + bonus);
      store.setQuest('q1_first_light', 'completed');
      store.setQuest('q2_warm_ticket', 'active', 0);
      store.setQuest('s1_umbrella_favor', 'active', 0);
      store.setActiveQuestFocus('q2_warm_ticket');
      store.addMessage({
        id: 'msg_shop_open',
        from: '陆凯 · Kai',
        role: '余烬工坊',
        title: '报酬到账 · 公寓商城已开启',
        body: '林诺跟我说你送到了！按 Tab 打开「星火终端 → 公寓商城」，买来的灯串和家具会直接送到你 58F 公寓里。',
        time: '23:12',
      });
      return {
        toast: `配送完成！报酬 +¥${140 + bonus} · 公寓商城已开放 · 新委托已更新`,
        playChime: true,
      };
    }
    case 'q2_pickup_soup': {
      store.markNPCMet('master_lin', 1, 'gave_coil');
      store.setCarrying('ramen_thermos');
      store.setQuest('q2_warm_ticket', 'active', 1);
      return { toast: '已领取「滚烫豚骨汤保温壶」与「铜质回流线圈」', playChime: true };
    }
    case 'q2_deliver_soup': {
      if (f.bookshopThermosDelivered) return {};
      f.bookshopThermosDelivered = true;
      store.setCarrying(null);
      const warmBonus = store.state.thermosWarmth > 60 ? 25 : 0;
      if (warmBonus > 0) store.addCredits(warmBonus);
      store.setQuest('q2_warm_ticket', 'active', 2);
      return {
        toast: warmBonus > 0 ? `趁热送达！（热度奖励 +¥${warmBonus}）接下来修复主街西侧配电箱` : '已送达豚骨汤！接下来修复主街西侧配电箱',
        playChime: true,
      };
    }
    case 'street_lamps_restored': {
      if (f.streetLampsRestored) return {};
      f.streetLampsRestored = true;
      store.addCredits(120);
      store.setQuest('q2_warm_ticket', 'completed');
      store.setQuest('q3_glass_chime', 'active', 0);
      store.addNews('lamps_on');
      store.addMessage({
        id: 'msg_nora_chime',
        from: '林诺 · Nora',
        role: '微光咖啡馆',
        title: '你听到了吗？屋顶接收器响了',
        body: '路灯亮起来那一刻，我这边捕捉到了一段很旧很温柔的钟声和弦。方便来咖啡馆一趟吗？',
        time: '23:28',
      });
      return { toast: '主街西侧暖灯已重新亮起！报酬 +¥120', playChime: true };
    }
    case 'q3_heard_nora': {
      store.markNPCMet('barista_nora', 1, 'shared_chime');
      store.setQuest('q3_glass_chime', 'active', 1);
      return { toast: '新目标：乘玻璃电梯上高架观景步道' };
    }
    case 'skywalk_capsule': {
      if (f.skywalkCapsuleFound) return {};
      f.skywalkCapsuleFound = true;
      store.collect('tuning_fork');
      store.setQuest('q3_glass_chime', 'active', 2);
      return {
        toast: '发现「半枚黄铜音叉」！信号指向圣光大教堂',
        playBell: true,
        collected: 'tuning_fork',
      };
    }
    case 'q3_meet_serene': {
      store.markNPCMet('sister_serene', 1, 'gave_key');
      f.substationUnlocked = true;
      store.addCredits(100);
      store.addItem('key_substation', '圣堂铜钥匙', '打开汐影巷深处的检修铁门');
      store.setQuest('q3_glass_chime', 'completed');
      store.setQuest('q4_substation_03', 'active', 0);
      return { toast: '获得「圣堂铜钥匙」· 汐影巷深处检修门已解锁（+¥100）', playBell: true };
    }
    case 'substation_blackbox': {
      if (!f.blackBoxHeard) {
        f.blackBoxHeard = true;
        store.addItem('log_surge', '失压夜黑匣子记录', '三年前切断三号变电站的真相');
      }
      return { blackBoxModal: true, playChime: true };
    }
    case 'substation_core': {
      if (f.coreRecovered) return {};
      f.coreRecovered = true;
      store.setCarrying('resonator_core');
      store.setQuest('q4_substation_03', 'active', 2);
      return { toast: '已取得「主谐振稳压芯」！脉冲光束已趋于平静，撤离变电站', playBell: true };
    }
    case 'substation_exit_complete': {
      if (f.coreRecovered && qs.q4_substation_03 === 'active') {
        store.addCredits(180);
        store.setQuest('q4_substation_03', 'completed');
        store.setQuest('q5_relight', 'active', 0);
        return { toast: '安全返回潮汐街区！（+¥180）把核心交给陆凯', playChime: true };
      }
      return { toast: '已返回汐影巷' };
    }
    case 'q5_give_core': {
      store.markNPCMet('mechanic_kai', 1, 'got_core');
      store.setCarrying('harmonic_reel');
      store.setQuest('q5_relight', 'active', 1);
      return { toast: '前往星盘广场南沿的「星盘枢纽」，重启全街暖光！', playChime: true };
    }
    case 'city_relit': {
      if (f.cityRelit) return {};
      f.cityRelit = true;
      store.addNews('city_relit');
      store.setQuest('q5_relight', 'active', 2);
      return {
        toast: '潮汐街区全线重新点亮！最后一步：进入圣光大教堂点亮共振灯芯',
        playBell: true,
        triggerCityWave: true,
      };
    }
    case 'cathedral_climax': {
      if (f.cathedralClimaxDone) return {};
      f.cathedralClimaxDone = true;
      store.setCarrying(null);
      store.addCredits(220);
      store.markNPCMet('sister_serene', 1, 'climax');
      store.setQuest('q5_relight', 'completed');
      store.setQuest('q6_home', 'active', 0);
      store.setPhase('climax');
      store.addMessage({
        id: 'msg_everyone_after',
        from: '林诺 · 陆凯 · 林伯',
        role: '潮汐街区',
        title: '抬头看，教堂的光照到整条街了',
        body: '我们都在楼下看着那道光穿过雨幕。今晚谢谢你，快回 58 楼暖和一下，看看窗外属于你的风景吧。',
        time: '00:12',
      });
      return {
        toast: '圣光共振启动！（+¥220）',
        playBell: true,
        triggerClimax: true,
      };
    }
    case 'q6_arrive_home': {
      if (qs.q6_home === 'active' && store.state.questStep.q6_home === 0) {
        store.setQuest('q6_home', 'active', 1);
        return { toast: '回到家了。去窗边沙发坐下（E），听一会儿雨声吧。', playChime: true };
      }
      return {};
    }
    case 'chapter1_ending': {
      if (!f.chapter1Done) {
        f.chapter1Done = true;
        store.setQuest('q6_home', 'completed');
        store.addNews('buoy_hint');
        store.addMessage({
          id: 'msg_buoy_02',
          from: '未知应答 · 频段 02',
          role: '外海浮标站',
          title: '……收到圣光钟声……',
          body: '「二号海港浮标站」潮位记录仪正在请求连接……余烬之城第二章即将启程。',
          time: '00:24',
        });
        store.setPhase('ending');
        return { playBell: true, showEnding: true };
      }
      return {};
    }
    case 's1_pickup_umbrella': {
      store.setCarrying('spare_umbrella');
      store.setQuest('s1_umbrella_favor', 'active', 1);
      return { toast: '已领取备用雨伞 · 送给公交亭旁等车的乘客', playChime: true };
    }
    case 's1_deliver_umbrella': {
      if (f.umbrellaDelivered) return {};
      f.umbrellaDelivered = true;
      store.setCarrying(null);
      store.addCredits(60);
      store.setQuest('s1_umbrella_favor', 'completed');
      return { toast: '乘客道谢不已！报酬 +¥60', playChime: true };
    }
    case 'collect_harbor_vinyl':
    case 'collect_wishing_bottle':
    case 'collect_harbor_camera':
    case 'collect_amber_crystal': {
      const cid = event.replace('collect_', '') as CollectibleId;
      if (store.collect(cid)) {
        return { toast: `发现稀有藏品「${COLLECTIBLE_DEFS[cid].name}」（+¥40）`, playBell: true, collected: cid };
      }
      return {};
    }
    default:
      return {};
  }
}
