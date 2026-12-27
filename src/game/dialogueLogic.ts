import type { DialogueLine, NPCId, SaveData } from './types';

/**
 * Distinct, grounded character dialogues driven by actual trust, flags, and player choices.
 * Voices:
 * - 陆凯 (Kai): blunt, short-tempered mechanic, drops subjects, hides guilt over his dad's 03:14 call
 * - 林伯 (Lin): crisp, gruff-soft stall owner, complains about damp socks & fuses, remembers Shen Lan's scallion order
 * - 林诺 (Nora): quiet, measured, observant of audio & small physical cues (never sees through walls)
 * - 瑟琳 (Serene): tired night-caretaker running a shelter ledger & diesel backup, dry humor, plays by the book
 */
export function buildDialogueForNPC(npcId: NPCId, s: SaveData): Record<string, DialogueLine> {
  const f = s.flags;
  const qs = s.questStatus;
  const qstep = s.questStep;
  const kai = s.npcs.mechanic_kai;
  const lin = s.npcs.master_lin;
  const nora = s.npcs.barista_nora;
  const serene = s.npcs.sister_serene;

  if (npcId === 'mechanic_kai') {
    // Q1 Step 1: Pick up sister's waterproof satchel & stabilizer power pack
    if (qs.q1_first_light === 'active' && qstep.q1_first_light === 1) {
      const hasSeal = Boolean(f.sealInspected || f.satchelChecked);
      return {
        start: {
          id: 'start',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: f.ramenBreakerFixed
            ? '刚才棚底不骂街了，是你顺手把林伯那闸推上去的？行，省得他再来敲我卷帘门。台面上那只黄铜电源箱，连着你姐去年塞我柜底的防水包，一并拎走——送去微光咖啡馆，林诺等着。'
            : hasSeal
              ? '你已经在楼上看过那片残签了？……动作真快。防水包和电源箱都在台面上，封签是我拖柜底时裂的，还是原来就松了，我没细看。林诺等着电源箱救急。'
              : '来了。台面上那只防水包，你姐去年塞我柜底的，刚才拖出来封签裂了，夹层露着张写你房号的条子。电源箱也封好了，顺路给微光咖啡馆捎过去，林诺等着用。',
          choices: [
            {
              label: hasSeal ? '出示「SUB-03 · 03:14」封签残片，当面对质' : '封签怎么裂的？',
              next: 'seal',
            },
            { label: '不追问封签了，先帮看看外头跳闸怎么回事。', next: 'spare_deal', action: { type: 'quest_event', event: 'q1_kai_seal_spare' } },
            { label: '行，东西给我，我直接送去咖啡馆。', next: 'pack', action: { type: 'quest_event', event: 'q1_pickup_module' } },
          ],
        },
        seal: {
          id: 'seal',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: hasSeal
            ? '……SUB-03？三号站那晚封仓的旧印怎么在你手上。行，我不瞒你，这只包上个月有人问过。你要追到底，先说怎么处理——别等林诺的咖啡机烧了。'
            : '潮气泡酥的，还是谁翻过，我没细看。她那堆磁带我也没动——我哪敢碰港口声学组的旧玩意儿。',
          choices: [
            { label: '强硬追查：拓下内袋编号「03:14-N3」带给林诺（陆凯戒备）', next: 'press_past', action: { type: 'quest_event', event: 'q1_kai_seal_press' } },
            { label: '退一步：先不逼他，接过短接夹去帮林伯修闸（信任 +1）', next: 'spare_deal', action: { type: 'quest_event', event: 'q1_kai_seal_spare' } },
          ],
        },
        press_past: {
          id: 'press_past',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '随你拓。那晚执照吊销三年，我现在修个烤面包机都算蹭活。伞我先不借你了——箱子拎走，工钱林诺现结。编号拿去问她，比审我管用。',
          choices: [
            { label: '收好编号与电源箱，出发去微光咖啡馆。', next: 'pack', action: { type: 'quest_event', event: 'q1_pickup_module' } },
          ],
        },
        spare_deal: {
          id: 'spare_deal',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '算你会处事。把这只「黄铜短接夹」拿着，等会儿路过林伯面屋，右柱下红灯乱闪的电箱正跳着闸——夹子接上去安全区宽一半。门后深灰折叠伞也塞你包侧了，公交亭那人等半天了。',
          choices: [
            { label: '谢了，电源箱也给我，我这就走。', next: 'pack', action: { type: 'quest_event', event: 'q1_pickup_module' } },
          ],
        },
        umbrella: {
          id: 'umbrella',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '门后挂着把深灰折叠伞，塞你包侧了。公交亭底下那人哆嗦半天，顺路不赶的话递一把。',
          choices: [
            { label: '记下了，电源箱也给我。', next: 'pack', action: { type: 'quest_event', event: 'q1_pickup_module' } },
          ],
        },
        pack: {
          id: 'pack',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: f.ramenBreakerFixed
            ? '出门右拐沿主街北上，进西侧微光咖啡馆。林伯那闸已经消停了，一路顺当。'
            : '出门沿主街北上，先路过林伯面屋——要是看他电箱红灯闪着，别碰左边那根破皮黑线。再往北西门就是微光咖啡馆。',
          choices: [{ label: '回头见。', action: { type: 'close' } }],
        },
      };
    }

    // Q5 Step 0: Hand Substation 03 backup core to Kai
    if (qs.q5_relight === 'active' && qstep.q5_relight === 0 && f.coreRecovered) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: kai.flags.pressed_past
            ? '还真给你抠出来了。放台子上，我测绝缘。……前头我冲你发火是我不对。' +
              (f.blackBoxHeard ? '你说侧廊记录仪里留了他的话？递近点，外壳蓝胶带上那行字也是他签的。' : '外壳蓝胶带上那行字，是我爸当年签的“暂留核查”。')
            : '真带出来了？放台子上，我量阻抗。壳还发烫——蓝胶带上那几个字我认得，是我爸签的“暂留核查”。',
          choices: [
            {
              label: f.blackBoxHeard ? '放稳压芯，顺便把记录仪的话转告他' : '把稳压芯放上工作台',
              next: 'admit',
              action: { type: 'quest_event', event: 'q5_give_core' },
            },
          ],
        },
        admit: {
          id: 'admit',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: f.blackBoxHeard
            ? '……这么说，不是他怂。这三年我缩在这间铺子里骂他签完字就跑路，连带我执照一块儿砸锅。原来那晚不拉北线，避雨点和教堂地下室全得跟着熔。'
            : '这三年我一直缩在这间铺子里骂他怂，骂他签个“暂留核查”就把烂摊子甩给我，连执照一块儿砸锅。可这东西明明留着余电……他当时是不是想护着底下那片街区？',
          choices: [
            { label: '你一直守着这间铺子没搬，其实早放不下。', next: 'go_warm', action: { type: 'quest_event', event: 'q5_kai_reassure' } },
            { label: '别扯远的，先说主街怎么并网。', next: 'go_blunt', action: { type: 'quest_event', event: 'q5_kai_blunt' } },
          ],
        },
        go_warm: {
          id: 'go_warm',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '行了，少灌鸡汤。下沉广场南沿星盘枢纽，压进去拧半圈。等街灯全通了，我请林伯加双份卤蛋。',
          choices: [{ label: '我去接主网。', action: { type: 'close' } }],
        },
        go_blunt: {
          id: 'go_blunt',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '爽快。阻抗过了，下沉广场南沿星盘枢纽，压进去拧半圈锁死。去吧。',
          choices: [{ label: '马上就去。', action: { type: 'close' } }],
        },
      };
    }

    // Umbrella pickup fallback if unlocked and not yet picked up
    if (qs.s1_umbrella_favor === 'active' && qstep.s1_umbrella_favor === 0 && !f.umbrellaPickedUp) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '来拿伞？门后挂着呢，深灰折叠伞，伞骨偏紧，甩两下就开。公交亭那边还在等末班车吧。',
          choices: [
            { label: '拿走备用伞', action: { type: 'quest_event', event: 's1_kai_pickup_umbrella' } },
            { label: '一会儿再来取。', action: { type: 'close' } },
          ],
        },
      };
    }

    // After city relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: kai.trust >= 2
            ? '门口那排老钠灯一亮，我电表差点没顶住。三年没见过不频闪的正经交流电了——回头码头要是真复工，给我留个位。'
            : '主街通电了，铺里这几盏应急灯总算能歇会儿。谢了，刚才没白跑。',
          choices: [
            { label: '买罐防水接点喷剂（¥12）', action: { type: 'buy', name: '防水接点喷剂', price: 12, note: '工坊日用备品' } },
            { label: '先去忙收尾。', action: { type: 'close' } },
          ],
        },
      };
    }

    return {
      start: {
        id: 'start',
        speaker: '陆凯',
        role: '余烬工坊 · 维修技师',
        npcId,
        text: f.streetLampsRestored
          ? '西侧路灯亮那一下，万用表针直接甩满。林伯旧箱底刨出来的铜线圈，倒真没锈透。'
          : '有事说事，刚拆开一台进水的逆变器。买喷剂还是问路？',
        choices: [
          { label: '买罐防水接点喷剂（¥12）', action: { type: 'buy', name: '防水接点喷剂', price: 12, note: '防潮维修备品' } },
          { label: '观景天桥怎么上去？', next: 'sky' },
          { label: '没事，你忙着。', action: { type: 'close' } },
        ],
      },
      sky: {
        id: 'sky',
        speaker: '陆凯',
        role: '余烬工坊 · 维修技师',
        npcId,
        text: '雨息广场南边那部玻璃电梯，刷卡或者按 E 就能上。上面风硬，没帽子别站久。',
        choices: [{ label: '谢了。', action: { type: 'close' } }],
      },
    };
  }

  if (npcId === 'master_lin') {
    // Q1 optional/on-path breaker complaint (before fixed)
    if (!f.ramenBreakerFixed && qs.q2_warm_ticket !== 'active') {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '鞋又湿透了吧？瞧这破棚子，雨一斜空开就蹦，骂了十分钟街都没人管。赶时间你先去；不急的话，右边木柱底那个铁箱，按 E 帮我顶两秒。',
          choices: [
            { label: '顺手帮你合上闸。', next: 'fix', action: { type: 'quest_event', event: 'q1_help_lin' } },
            { label: '先送完包，回头再来。', next: 'later' },
          ],
        },
        fix: {
          id: 'fix',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '好。别碰左边那根黑线，漏皮了。弄完回来喝汤，今天不算钱。',
          choices: [{ label: '马上弄。', action: { type: 'close' } }],
        },
        later: {
          id: 'later',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '成，正事要紧。你姐以前也老这样，跑一半折回来还要多讨一勺葱花。',
          choices: [{ label: '一会儿见，林伯。', action: { type: 'close' } }],
        },
      };
    }

    // Q2 Step 0: Collect hot broth thermos + 03:14 water-stained ferry/relay ticket
    if (qs.q2_warm_ticket === 'active' && qstep.q2_warm_ticket === 0) {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: f.ramenBreakerFixed
            ? '又回来了？刚才多亏你按那闸。炸闸震松铁盒，后头滑出来张旧联票——发潮发黄了，背上盖着「03:14」跟三号站夜班的戳。你姐以前常赶那班夜渡。'
            : '送完了？帮我瞄一眼右边电表盒——刚才跳闸那一下，铁盒后头掉出张湿透的旧联票，背上盖着「03:14」跟三号站夜班的戳。',
          choices: [
            { label: '接过热骨汤和 03:14 旧票', next: 'give', action: { type: 'quest_event', event: 'q2_pickup_soup' } },
          ],
        },
        give: {
          id: 'give',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '这卷铜线圈从旧工具箱底刨出来的，换进咖啡馆外头那个潮箱子，街灯能稳点。这壶骨汤趁热——静雨书店老周下地下室舀水去了，帮我搁他家避雨窗台，留张条子就行。别淋凉了。',
          choices: [{ label: '行，趁热我这就跑一趟。', action: { type: 'close' } }],
        },
      };
    }

    // After city relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '三年没见过这条街亮这么全乎。袜子干没？盛碗汤暖暖，今晚算我的，葱花双份——跟你姐一个吃法。',
          choices: [
            { label: '双份葱花骨汤面（林伯请客 · ¥0）', action: { type: 'buy', name: '双份葱花骨汤面', price: 0, note: '林伯记在账上免单' } },
            { label: '带杯热姜茶（¥6）', action: { type: 'buy', name: '热姜茶', price: 6, note: '驱寒暖胃' } },
            { label: '谢了林伯，先忙着。', action: { type: 'close' } },
          ],
        },
      };
    }

    return {
      start: {
        id: 'start',
        speaker: '林伯',
        role: '潮汐深夜面屋 · 店主',
        npcId,
        text: f.ramenBreakerFixed
          ? '灯亮了，连汤汽都瞅得清。说好请你喝清汤的，随时盛。要不加份面？'
          : '雨还没歇。锅里刚滚透，海带白胡椒。来一碗？',
        choices: [
          ...(f.ramenBreakerFixed
            ? [{ label: '喝碗林伯请的热清汤（¥0）', action: { type: 'buy' as const, name: '热骨清汤（免费）', price: 0, note: '修闸答谢' }, next: 'after' }]
            : []),
          { label: '潮汐豚骨面（¥12）', action: { type: 'buy', name: '潮汐豚骨面', price: 12, note: '夜班顶饱' }, next: 'after' },
          { label: '热姜茶（¥6）', action: { type: 'buy', name: '热姜茶', price: 6, note: '热饮' }, next: 'after' },
          { label: '先走了，林伯。', action: { type: 'close' } },
        ],
      },
      after: {
        id: 'after',
        speaker: '林伯',
        role: '潮汐深夜面屋 · 店主',
        npcId,
        text: '慢着点，刚出锅烫嘴。鞋湿了别往风口站。',
        choices: [{ label: '好，谢了。', action: { type: 'close' } }],
      },
    };
  }

  if (npcId === 'barista_nora') {
    // Q1 Step 2: Deliver satchel & power box to Nora (NO psychic wall-seeing!)
    if (qs.q1_first_light === 'active' && qstep.q1_first_light === 2) {
      const hasRubbing = f.kaiSealChoice === 'pressed' || Boolean(f.sealInspected);
      return {
        start: {
          id: 'start',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: f.ramenBreakerFixed
            ? '进来吧，门没锁。刚才门外灯闪了两下，南边面摊也亮了——你顺手帮林伯推的闸？箱子放干桌就行。'
            : '门没锁。袖口全湿了，包放里面那张干桌吧。咖啡机刚才电压又掉一回，这箱子来得正好。',
          choices: [
            { label: '把防水包和稳压电源箱推过去', next: 'paid', action: { type: 'quest_event', event: 'q1_deliver_nora' } },
            {
              label: hasRubbing ? '拿出「SUB-03 · 03:14」封签记号问她' : '问她认不认得包上的 03:14 封签',
              next: 'seal_q',
              action: { type: 'quest_event', event: 'q1_nora_ask_tape' },
            },
          ],
        },
        seal_q: {
          id: 'seal_q',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: f.kaiSealChoice === 'pressed'
            ? '03:14-N3……你居然把批次号拓下来了。陆凯肯定没给你好脸色吧？这组号只有港口声学组进出三号站北线才盖，停电那晚之后再没发过新的。包放我这儿，擦干水我上机器过一遍。'
            : hasRubbing
              ? 'SUB-03……这是三号变电站的仓号。港口声学组的夜班封签，停电那晚之后再没见过新的。包里压着磁带吧？放我这儿，擦干水我上机器过一遍。'
              : '认得。港口声学组的夜班封签，停电那晚之后没再见过新的。包里压着磁带吧？放我这儿，擦干水我上机器过一遍。',
          choices: [
            { label: '把包和电源箱交给她', next: 'paid', action: { type: 'quest_event', event: 'q1_deliver_nora' } },
          ],
        },
        paid: {
          id: 'paid',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text:
            '¥140 放桌沿了' +
            (f.helpedLinBeforeDelivery ? '。另外多三十，林伯刚才托话让我先替他垫上，说是修闸的谢礼。' : '。') +
            ' 往南走去面摊看一眼林伯吧，他刚让人捎信，说跳闸时电表后头卡出张旧票。',
          choices: [
            { label: '买杯热燕麦拿铁（¥15）', action: { type: 'buy', name: '热燕麦拿铁', price: 15, note: '提神暖手' } },
            { label: '好，我这就去找林伯。', action: { type: 'close' } },
          ],
        },
      };
    }

    // Q3 Step 0: Listen to the 03:14 tape playback -> trust choice (honest vs guarded)
    if (qs.q3_glass_chime === 'active' && qstep.q3_glass_chime === 0) {
      return {
        start: {
          id: 'start',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '来得正好。前头断的地方我粘上了，凑近听末尾这两秒。旧声底后头多了四下港口报时短音——干净得反常，像是这几天才接上去的。',
          choices: [
            { label: '凑近听完那四下报时码', next: 'clue', action: { type: 'quest_event', event: 'q3_heard_nora' } },
          ],
        },
        clue: {
          id: 'clue',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '停电前我在沈岚隔壁工位测声景，这套四音码只有三号站和天桥顶上的收音盒在用。……先说清楚，这只包你为什么这么上心？',
          choices: [
            { label: '实话讲：沈岚是我姐，东西没理完，我就一直住着。', next: 'honest', action: { type: 'quest_event', event: 'q3_nora_honest' } },
            { label: '绕开：替物业清旧物，顺路赚点跑腿费。', next: 'guarded', action: { type: 'quest_event', event: 'q3_nora_guarded' } },
          ],
        },
        honest: {
          id: 'honest',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '……难怪。她走前一周还找我借过干毛巾，说天桥收音盒老进水。这张旧卡拿着，雨息广场那部玻璃电梯还能刷，上去看看盒子通没通电。',
          choices: [{ label: '谢了，林诺。', action: { type: 'close' } }],
        },
        guarded: {
          id: 'guarded',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '行，各留各的底。旧卡放桌沿了，广场边那部玻璃电梯能上天桥。看完记得把卡放回门缝。',
          choices: [{ label: '知道了，谢了。', action: { type: 'close' } }],
        },
      };
    }

    // Side Quest: spare umbrella pickup fallback
    if (qs.s1_umbrella_favor === 'active' && qstep.s1_umbrella_favor === 0 && !f.umbrellaPickedUp) {
      return {
        start: {
          id: 'start',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '公交亭那位还没等到车，外套早透了。门口有把深灰备用伞，不赶时间的话顺路递过去。',
          choices: [
            { label: '拿上备用伞', action: { type: 'quest_event', event: 's1_pickup_umbrella' } },
            { label: '等会儿再来。', action: { type: 'close' } },
          ],
        },
      };
    }

    // After city relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '林诺',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: nora.flags.told_sister
            ? '主街灯通了，对面那台吵人的应急发电机总算停了。沈岚那盘带子我装防潮袋放抽屉里了，想听原声的时候敲玻璃。'
            : '主街电压稳住了，咖啡机总算不跟着闪灯。坐一会儿？',
          choices: [
            { label: '点一杯手冲黑咖啡（¥18）', action: { type: 'buy', name: '手冲黑咖啡', price: 18, note: '柑橘尾韵' } },
            { label: '先走了，林诺。', action: { type: 'close' } },
          ],
        },
      };
    }

    return {
      start: {
        id: 'start',
        speaker: '林诺',
        role: '微光咖啡馆 · 咖啡师',
        npcId,
        text: nora.flags.told_sister
          ? '风还没停。壶里水刚烧开，想问沈岚以前的事，坐窗边就行。'
          : '快十一点半了。喝杯热的再走，还是先避雨。',
        choices: [
          { label: '手冲黑咖啡（¥18）', action: { type: 'buy', name: '手冲黑咖啡', price: 18, note: '单品手冲' } },
          { label: '热燕麦拿铁（¥15）', action: { type: 'buy', name: '热燕麦拿铁', price: 15, note: '微光常备' } },
          ...(nora.trust >= 1 ? [{ label: '你以前也在港口声学组？', next: 'past' }] : []),
          { label: '不打扰你收摊了。', action: { type: 'close' } },
        ],
      },
      past: {
        id: 'past',
        speaker: '林诺',
        role: '微光咖啡馆 · 咖啡师',
        npcId,
        text: '做了四年，写雾警和钟楼报时。停电后组里散了，我就盘下这间门面。至少耳根清净。',
        choices: [{ label: '谢谢告诉我。', action: { type: 'close' } }],
      },
    };
  }

  // sister_serene — grounded, tired night caretaker managing shelter & harbor archive ledger
  if (qs.q3_glass_chime === 'active' && qstep.q3_glass_chime === 2) {
    return {
      start: {
        id: 'start',
        speaker: '瑟琳',
        role: '圣光大教堂 · 夜间值守管理员',
        npcId,
        text: '先在垫子上蹭两下鞋，大厅刚拖完地。这个点进来的，不是避雨就是找人。说吧，什么事？',
        choices: [
          { label: '递上在天桥收音盒里找到的铜质工牌', next: 'ledger', action: { type: 'quest_event', event: 'q3_meet_serene' } },
        ],
      },
      ledger: {
        id: 'ledger',
        speaker: '瑟琳',
        role: '圣光大教堂 · 夜间值守管理员',
        npcId,
        text: '……对着灯我瞧瞧。编号对上了，声学组，沈岚。当年借过地下机房钥匙的人。规矩上得本人签字，我值守九年丢过两把钥匙，实在怕了——不过你手里有她工牌，天桥那头也通了电。行吧，担保栏我替你画个押，字你自己签。',
        choices: [{ label: '那三号变电站的钥匙呢？', next: 'key' }],
      },
      key: {
        id: 'key',
        speaker: '瑟琳',
        role: '圣光大教堂 · 夜间值守管理员',
        npcId,
        text: '抽屉最里格，拿稳。汐影巷尽头铁门是老弹簧锁，拧到底往外拽。里头故障的扫描灯还通着电，贴墙根阴影走，别硬闯。出来记得还我，我还要赶着关账。',
        choices: [{ label: '记住了，谢谢。', action: { type: 'close' } }],
      },
    };
  }

  if (f.cathedralClimaxDone) {
    return {
      start: {
        id: 'start',
        speaker: '瑟琳',
        role: '圣光大教堂 · 夜间值守管理员',
        npcId,
        text: '柴油机刚才自己停了，市政那头负荷总算吃上来了。停电这三年，我头一回不用半个钟头跑下去看油表。行了，回去睡吧，别等我锁门。',
        choices: [
          { label: '辛苦了，瑟琳。', action: { type: 'close' } },
        ],
      },
    };
  }

  return {
    start: {
      id: 'start',
      speaker: '瑟琳',
      role: '圣光大教堂 · 夜间值守管理员',
      npcId,
      text: serene.met
        ? '又回来了？边上有热开水，纸杯在柜顶。别碰北角那台旧电箱，刚打完防潮胶。'
        : '避雨坐长椅，洗手间往东廊拐。借东西先报名字登记，我这儿丢不起工具。',
      choices: [
        { label: '这地方现在还归教会管吗？', next: 'why' },
        { label: '我就进来避会儿雨。', action: { type: 'close' } },
      ],
    },
    why: {
      id: 'why',
      speaker: '瑟琳',
      role: '圣光大教堂 · 夜间值守管理员',
      npcId,
      text: '早改成街道避雨点和档案库了，地下机房归我管。彩窗旧是旧，好在不大漏雨。',
      choices: [{ label: '谢了。', action: { type: 'close' } }],
    },
  };
}
