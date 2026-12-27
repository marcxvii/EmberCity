import type { GameStore } from './GameStore';
import { COLLECTIBLE_DEFS } from './storyData';
import type { CollectibleId } from './types';

export interface QuestEventOutcome {
  toast?: string;
  playChime?: boolean;
  playBell?: boolean;
  playTapeClue?: boolean;
  playBreakerFix?: boolean;
  playSkywalkClimax?: boolean;
  playDoorUnlock?: boolean;
  collected?: CollectibleId;
  triggerCityWave?: boolean;
  triggerClimax?: boolean;
  blackBoxModal?: boolean;
  showEnding?: boolean;
  unlockUmbrellaNpc?: boolean;
}

export type QuestEventResult = QuestEventOutcome;

function maybeCompleteQ2(store: GameStore): boolean {
  const f = store.state.flags;
  if (f.streetLampsRestored && f.bookshopThermosDelivered && store.state.questStatus.q2_warm_ticket !== 'completed') {
    store.addCredits(120);
    store.setQuest('q2_warm_ticket', 'completed');
    store.setQuest('q3_glass_chime', 'active', 0);
    store.addNews('lamps_on');
    store.addMessage({
      id: 'msg_nora_chime',
      from: '林诺',
      role: '微光咖啡馆',
      title: '那盘带子后面还有东西',
      body: '我把粘断的地方接好了。后半段不是三年前的底噪，多了四下很短的港口报时音。有空回来听一耳朵。',
      time: '23:28',
    });
    return true;
  }
  return false;
}

function giveSpareUmbrella(store: GameStore): QuestEventOutcome {
  const f = store.state.flags;
  f.umbrellaUnlocked = true;
  f.umbrellaPickedUp = true;
  if (store.state.questStatus.s1_umbrella_favor === 'locked') {
    store.setQuest('s1_umbrella_favor', 'active', 1);
  } else if (store.state.questStatus.s1_umbrella_favor === 'active') {
    store.state.questStep.s1_umbrella_favor = 1;
  }
  // Keep main quest cargo intact if player's hands are already full.
  if (!store.state.carrying) {
    store.setCarrying('spare_umbrella');
  } else {
    store.addItem('item_spare_umbrella', '深灰折叠伞', '挂在包侧，送给听雨巷口公交亭乘客');
  }
  return {
    toast: '拿到「深灰折叠伞」· 顺路交给听雨巷口公交亭旁的乘客',
    playChime: true,
    unlockUmbrellaNpc: true,
  };
}

/**
 * Grounded state-transition rules for 《余烬之城》 Chapter 1.
 * No world interaction depends on activeQuestId, preventing side-quest deadlocks.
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
        return { toast: '已读陆凯留言：按 G 下楼，沿主街进余烬工坊拿回防水包', playChime: true };
      }
      return {};
    }
    case 'seal_inspected': {
      if (!f.sealInspected) {
        f.sealInspected = true;
        store.addItem('seal_tag_0314', '破损封签残片（SUB-03）', '撕开蜡层后露出压印：SUB-03 // 03:14 // 港口声学组，背面写着「勿交管处 · 问陆凯」');
      }
      if (!f.terminalChecked) {
        f.terminalChecked = true;
        store.setQuest('q1_first_light', 'active', 1);
        store.markMessageRead('msg_kai_intro');
      }
      return {
        toast: '已揭开封签夹层：SUB-03 · 03:14（港口声学组）· 按 G 下楼找陆凯对质',
        playChime: true,
      };
    }
    case 'q1_satchel_checked': {
      if (!f.satchelChecked) {
        f.satchelChecked = true;
        store.addItem('satchel_check_note', '防水包拉链异常记录', '包口蜡封是新补的，但内袋少了一小角编号贴，正好能对上书桌那片残签');
        return {
          toast: '亲手检查防水包：封签是被人拆开又重新抹蜡的！和陆凯对质看看',
          playChime: true,
        };
      }
      return { toast: '防水包内袋的缺角与书桌残签正好吻合' };
    }
    case 'msg_read_lease': {
      store.markMessageRead('msg_lease_final');
      return {};
    }
    case 'q1_kai_seal_press': {
      f.kaiSealChoice = 'pressed';
      store.setDialogueTone('blunt');
      store.markNPCMet('mechanic_kai', 0, 'pressed_past');
      store.addItem('seal_rubbing_0314', '手抄封签编号（03:14-N3）', '你在工坊强行拓下的批次号，陆凯脸色沉了，但林诺一定认得这组编码');
      return {
        toast: '强硬追查：获得「封签编号 03:14-N3」（陆凯对你起了戒备，暂未借出备用伞）',
        playChime: true,
      };
    }
    case 'q1_kai_seal_spare': {
      f.kaiSealChoice = 'spared';
      f.kaiJumperGiven = true;
      f.umbrellaUnlocked = true;
      f.umbrellaPickedUp = true;
      store.setDialogueTone('warm');
      store.markNPCMet('mechanic_kai', 1, 'gave_space');
      store.addItem('brass_jumper', '黄铜短接夹', '陆凯给的防潮短接夹，检修面屋或路灯电箱时安全区更宽');
      store.addItem('item_spare_umbrella', '深灰折叠伞（备用）', '陆凯顺手塞在包侧，给公交亭没带伞的乘客');
      if (qs.s1_umbrella_favor === 'locked') {
        store.setQuest('s1_umbrella_favor', 'active', 1);
        if (qs.q1_first_light === 'active') store.setActiveQuestFocus('q1_first_light');
      } else if (qs.s1_umbrella_favor === 'active') {
        store.state.questStep.s1_umbrella_favor = 1;
      }
      return {
        toast: '留出余地：陆凯信任 +1 · 获得「黄铜短接夹」与备用折叠伞（检修电闸更稳）',
        playChime: true,
        unlockUmbrellaNpc: true,
      };
    }
    case 'q1_pickup_module': {
      store.markNPCMet('mechanic_kai', f.kaiSealChoice === 'spared' ? 0 : 1, 'gave_module');
      store.setCarrying('voltage_module');
      store.addItem('satchel_0314', '沈岚的旧防水包', '封签已裂，里面压着一盘盖有 03:14 印记的测试带');
      store.setQuest('q1_first_light', 'active', 2);
      const hint = !f.ramenBreakerFixed
        ? '路过面屋可顺手修跳闸电箱（E · 额外 +¥30）'
        : '沿主街西侧门进入微光咖啡馆交给林诺';
      return { toast: `拿到防水包与电源箱 · ${hint}`, playChime: true };
    }
    case 'q1_kai_ask_rain': {
      f.umbrellaUnlocked = true;
      store.markNPCMet('mechanic_kai', 0, 'mentioned_umbrella');
      if (qs.s1_umbrella_favor === 'locked') {
        store.setQuest('s1_umbrella_favor', 'active', 0);
        // Keep focus on Q1 so main objective stays visible unless player chooses otherwise
        if (qs.q1_first_light === 'active') store.setActiveQuestFocus('q1_first_light');
      }
      store.addItem('item_spare_umbrella', '深灰折叠伞（备用）', '陆凯顺手塞在包侧，给公交亭没带伞的乘客');
      f.umbrellaPickedUp = true;
      if (qs.s1_umbrella_favor === 'active') store.state.questStep.s1_umbrella_favor = 1;
      return {
        toast: '陆凯把门口备用折叠伞塞进了你包侧（支线：雨衣之外）',
        playChime: true,
        unlockUmbrellaNpc: true,
      };
    }
    case 'q1_kai_press_past': {
      store.setDialogueTone('blunt');
      store.markNPCMet('mechanic_kai', 0, 'pressed_past');
      return {};
    }
    case 'q1_kai_give_space': {
      store.setDialogueTone('warm');
      store.markNPCMet('mechanic_kai', 1, 'gave_space');
      return {};
    }
    case 'q1_help_lin': {
      store.markNPCMet('master_lin', 1, 'asked_help');
      return { toast: '走到面摊右侧木柱下的铁箱按 E，帮林伯把闸合上' };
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
        title: '灯合上了，热汤给你留着',
        body: '手脚倒没生疏。这锅骨汤一直温着，以后来摊子上喝清汤不收你钱。顺路过来时提醒我一声，刚才炸闸的时候铁盒后面掉出张纸条。',
        time: '23:04',
      });
      return {
        toast: '面屋雨棚灯亮起来了 · 林伯记下你的人情（免费热汤已解锁）',
        playBreakerFix: true,
        playChime: true,
      };
    }
    case 'q1_nora_ask_tape': {
      store.markNPCMet('barista_nora', 1, 'knows_seal');
      return {};
    }
    case 'q1_deliver_nora': {
      store.markNPCMet('barista_nora', 1, 'got_module');
      store.setCarrying(null);
      const bonus = f.helpedLinBeforeDelivery ? 30 : 0;
      store.addCredits(140 + bonus);
      store.setQuest('q1_first_light', 'completed');
      store.setQuest('q2_warm_ticket', 'active', 0);
      if (qs.s1_umbrella_favor === 'locked') {
        f.umbrellaUnlocked = true;
        store.setQuest('s1_umbrella_favor', 'active', 0);
      }
      store.setActiveQuestFocus('q2_warm_ticket');
      store.addMessage({
        id: 'msg_shop_open',
        from: '陆凯',
        role: '余烬工坊',
        title: '工钱结了，顺手添点东西',
        body: '林诺转告我东西到了。手头那点工钱够把你 58 楼收拾一下——按 Tab 翻到「商城」，灯串和木架我都托货车司机带过去。',
        time: '23:12',
      });
      return {
        toast: `电源箱已送到（+¥${140 + bonus}）· 终端商城已开启`,
        playChime: true,
        unlockUmbrellaNpc: true,
      };
    }
    case 'q2_pickup_soup': {
      store.markNPCMet('master_lin', 1, 'gave_coil');
      f.ticket0314Found = true;
      store.setCarrying('ramen_thermos');
      store.addItem('ticket_0314', '受潮的 03:14 渡轮检修票', '卡在林伯电表盒后面的旧联票，背盖着三号站夜班戳');
      store.addItem('copper_coil', '铜质回流线圈', '林伯从旧工具箱底翻出的备件，正好换进西侧路灯箱');
      if (qs.q2_warm_ticket !== 'completed') {
        const nextStep = f.streetLampsRestored ? 2 : 1;
        store.setQuest('q2_warm_ticket', 'active', nextStep);
      }
      return {
        toast: '收到热骨汤和受潮旧票（03:14）· 先去修路灯配电箱，或绕汐影巷避雨',
        playChime: true,
      };
    }
    case 'q2_relay_awning': {
      f.relayChoiceTideAlley = true;
      return applyQuestEvent(store, 'street_lamps_restored');
    }
    case 'q2_relay_direct':
    case 'street_lamps_restored': {
      if (f.streetLampsRestored) return {};
      f.streetLampsRestored = true;
      const done = maybeCompleteQ2(store);
      if (!done && qs.q2_warm_ticket === 'active') {
        store.setQuest('q2_warm_ticket', 'active', f.ticket0314Found ? 2 : 0);
      }
      const routeNote = f.relayChoiceTideAlley ? '（沿雨棚绕行，包裹没淋湿）' : '';
      return {
        toast: done
          ? `主街路灯亮起来了 ${routeNote}· 报酬 +¥120`
          : `路灯配电箱接通了 ${routeNote}· 趁热把骨汤放去静雨书店避雨窗台`,
        playBreakerFix: true,
        playChime: true,
      };
    }
    case 'q2_deliver_soup': {
      if (f.bookshopThermosDelivered) return {};
      f.bookshopThermosDelivered = true;
      store.setCarrying(null);
      const warmBonus = store.state.thermosWarmth > 60 ? 25 : 0;
      if (warmBonus > 0) store.addCredits(warmBonus);
      const done = maybeCompleteQ2(store);
      if (!done && qs.q2_warm_ticket === 'active') {
        store.setQuest('q2_warm_ticket', 'active', 1);
      }
      const baseMsg = warmBonus > 0
        ? `骨汤还是烫的，连纸条一起压在窗檐下了（保温奖励 +¥${warmBonus}）`
        : '已放在静雨书店避雨窗台，留了纸条给老周';
      return {
        toast: done ? `${baseMsg} · 街区报酬 +¥120` : `${baseMsg} · 接着修咖啡馆外路灯配电箱`,
        playChime: true,
      };
    }
    case 'q3_heard_nora': {
      f.noraTapePlayed = true;
      store.markNPCMet('barista_nora', 0, 'played_tape');
      if (qs.q3_glass_chime !== 'completed') {
        store.setQuest('q3_glass_chime', 'active', 1);
      }
      store.addItem('skywalk_pass', '观景天桥检修门卡', '林诺早年留在港口声学组的旧磁卡，能开玻璃电梯');
      return {
        toast: '听完磁带里的四音报时信号 · 乘玻璃电梯上观景天桥接通收音盒',
        playTapeClue: true,
        playChime: true,
      };
    }
    case 'q3_nora_honest': {
      store.setDialogueTone('warm');
      store.markNPCMet('barista_nora', 1, 'told_sister');
      return {};
    }
    case 'q3_nora_guarded': {
      store.setDialogueTone('guarded');
      store.markNPCMet('barista_nora', 0, 'guarded_answer');
      return {};
    }
    case 'skywalk_capsule': {
      if (f.skywalkCapsuleFound) return {};
      f.skywalkCapsuleFound = true;
      store.collect('tuning_fork');
      if (qs.q3_glass_chime !== 'completed') {
        store.setQuest('q3_glass_chime', 'active', 2);
      }
      return {
        toast: '收音盒接通，北面教堂玫瑰窗回闪了两下 · 拾得「03:14 铜质港口工牌」',
        playSkywalkClimax: true,
        playBell: true,
        collected: 'tuning_fork',
      };
    }
    case 'q3_meet_serene': {
      store.markNPCMet('sister_serene', 1, 'gave_key');
      f.substationUnlocked = true;
      store.addCredits(100);
      store.addItem('key_substation', '三号变电站闸门钥匙', '瑟琳查完值守登记本后交给你，能开汐影巷深处的铁门');
      store.setQuest('q3_glass_chime', 'completed');
      store.setQuest('q4_substation_03', 'active', 0);
      return {
        toast: '瑟琳核对完登记本，给了三号变电站钥匙（+¥100）',
        playDoorUnlock: true,
        playBell: true,
      };
    }
    case 'substation_blackbox': {
      if (!f.blackBoxHeard) {
        f.blackBoxHeard = true;
        store.addItem('log_surge', '三号站停电夜值班记录', '停电当晚 03:14，陆振海与沈岚拉断北线隔离闸的录音');
      }
      return { blackBoxModal: true, playChime: true };
    }
    case 'substation_core': {
      if (f.coreRecovered) return {};
      f.coreRecovered = true;
      store.setCarrying('resonator_core');
      if (qs.q4_substation_03 !== 'completed') {
        store.setQuest('q4_substation_03', 'active', 2);
      }
      return { toast: '拆下「三号站备用稳压芯」· 指示灯转绿，沿侧廊退出', playBell: true };
    }
    case 'substation_exit_complete': {
      if (f.coreRecovered && qs.q4_substation_03 === 'active') {
        store.addCredits(180);
        store.setQuest('q4_substation_03', 'completed');
        store.setQuest('q5_relight', 'active', 0);
        return { toast: '已回到汐影巷（+¥180）· 把稳压芯拿去给陆凯测试', playChime: true };
      }
      return { toast: '已回到汐影巷' };
    }
    case 'q5_give_core': {
      store.markNPCMet('mechanic_kai', 1, 'got_core');
      store.setCarrying('harmonic_reel');
      store.setQuest('q5_relight', 'active', 1);
      return { toast: '稳压芯测完了 · 去下沉广场星盘枢纽接通主街照明', playChime: true };
    }
    case 'q5_kai_reassure': {
      store.setDialogueTone('warm');
      store.markNPCMet('mechanic_kai', 1, 'made_peace');
      return {};
    }
    case 'q5_kai_blunt': {
      store.setDialogueTone('blunt');
      store.markNPCMet('mechanic_kai', 0, 'kept_edge');
      return {};
    }
    case 'city_relit': {
      if (f.cityRelit) return {};
      f.cityRelit = true;
      store.addNews('city_relit');
      store.setQuest('q5_relight', 'active', 2);
      return {
        toast: '潮汐主街主灯恢复供电 · 去教堂侧廊烛台处接通备用应急总线',
        playBreakerFix: true,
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
        from: '陆凯 · 林诺 · 林伯',
        role: '潮汐街区',
        title: '整条街都亮了',
        body: '钟楼底下那道光打出来了。面屋刚下了两锅新汤，不下来吃也没事，先回 58 楼换双干袜子吧。',
        time: '00:12',
      });
      return {
        toast: '教堂应急总线并网完成（+¥220）',
        playBell: true,
        triggerClimax: true,
      };
    }
    case 'q6_arrive_home': {
      if (qs.q6_home === 'active' && store.state.questStep.q6_home === 0) {
        store.setQuest('q6_home', 'active', 1);
        return { toast: '到家了。坐窗边沙发（E）歇一会儿吧。', playChime: true };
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
          from: '短波频段 02',
          role: '外海二号浮标站',
          title: '收到北面钟响',
          body: '二号浮标站潮位仪在线。刚才那四声报时码已核对。第二章未完待续。',
          time: '00:24',
        });
        store.setPhase('ending');
        return { playBell: true, showEnding: true };
      }
      return {};
    }
    case 's1_pickup_umbrella':
    case 's1_kai_pickup_umbrella': {
      return giveSpareUmbrella(store);
    }
    case 's1_deliver_umbrella': {
      if (f.umbrellaDelivered) return {};
      f.umbrellaDelivered = true;
      if (store.state.carrying === 'spare_umbrella') store.setCarrying(null);
      store.removeItem('item_spare_umbrella');
      store.addCredits(60);
      store.setQuest('s1_umbrella_favor', 'completed');
      return { toast: '乘客反复道谢，把湿漉漉的零钱塞进你手里（+¥60）', playChime: true };
    }
    case 'collect_harbor_vinyl':
    case 'collect_wishing_bottle':
    case 'collect_harbor_camera':
    case 'collect_amber_crystal': {
      const cid = event.replace('collect_', '') as CollectibleId;
      if (store.collect(cid)) {
        return { toast: `拾得「${COLLECTIBLE_DEFS[cid].name}」（+¥40）`, playBell: true, collected: cid };
      }
      return {};
    }
    default:
      return {};
  }
}
