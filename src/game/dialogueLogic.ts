import type { DialogueLine, NPCId, SaveDataV1 } from './types';

/**
 * Rich, evolving, context-sensitive dialogues for all 4 core NPCs.
 * Every character remembers past player actions, quests, and world restoration!
 */
export function buildDialogueForNPC(npcId: NPCId, s: SaveDataV1): Record<string, DialogueLine> {
  const f = s.flags;
  const qs = s.questStatus;
  const qstep = s.questStep;

  if (npcId === 'mechanic_kai') {
    // Q1 Step 1: Pick up voltage module from Kai
    if (qs.q1_first_light === 'active' && qstep.q1_first_light === 1) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '哟，来得真快！这就是那套「耐潮稳压组件」，外面封了防雨胶，里面还是热乎的。麻烦帮我送到西侧的「微光咖啡馆」交给林诺，她那台老音箱等它稳压呢。',
          choices: [
            { label: '交给我吧，马上送过去。', next: 'note', action: { type: 'quest_event', event: 'q1_pickup_module' } },
            { label: '这雨夜路上会不会出什么状况？', next: 'warn' },
          ],
        },
        warn: {
          id: 'warn',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '最近主街的配电有点神经质，路过林伯面摊那边要是听见跳闸动静，多留个神。组件很结实，别担心。',
          choices: [
            { label: '拿稳了，我去送件。', next: 'note', action: { type: 'quest_event', event: 'q1_pickup_module' } },
          ],
        },
        note: {
          id: 'note',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '谢了邻居！等这趟送完，你手机终端的「商城」里也开了几件我淘来的公寓好物——赚了钱记得回去把自己住的地方收拾暖和点。',
          choices: [{ label: '好，待会见。', action: { type: 'close' } }],
        },
      };
    }

    // Q5 Step 0: Give Resonator Core to Kai
    if (qs.q5_relight === 'active' && qstep.q5_relight === 0 && f.coreRecovered) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '……天哪，你真的把它从零灯变电站带出来了？这外壳还在微微发烫——等等，你听里面是不是有低沉的节拍？和我爸留下的那张旧票据编号一模一样！',
          choices: [
            { label: '把核心递给陆凯，听听他的想法', next: 'plan', action: { type: 'quest_event', event: 'q5_give_core' } },
          ],
        },
        plan: {
          id: 'plan',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '我全明白了。当年他不是丢下不管，而是把整条街的余电锁进核心，撑住了大教堂那边最后的避难灯网。现在核心已经稳定下来——去「下沉星盘广场」南沿的枢纽开关，帮我把它接回主网吧！',
          choices: [
            { label: '这就去星盘枢纽，重新点亮这条街。', action: { type: 'close' } },
          ],
        },
      };
    }

    // After city is relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: '你看到外面了吗？整整三年，工坊门口第一次不用靠我拉临时飞线！刚才我爸以前的老搭档还给我发了句“干得漂亮”。嘿，搭档，下次有海港那边的活儿还找你！',
          choices: [
            { label: '能一起把灯点亮挺值。', next: 'shop' },
            { label: '买一瓶防水润滑油留着（¥12）', action: { type: 'buy', name: '防水润滑油', price: 12, note: '工坊日常用品' } },
            { label: '回头见，陆凯。', action: { type: 'close' } },
          ],
        },
        shop: {
          id: 'shop',
          speaker: '陆凯 · Kai',
          role: '余烬工坊 · 维修技师',
          npcId,
          text: f.chapter1Done
            ? '终端里刚收到一条怪讯号，好像是从海港二号浮标传来的……等雨停一阵，我们再去查查。'
            : '快去大教堂或回楼上看看吧——站高一点看这座重新亮起来的城，才不枉咱们熬这一整晚。',
          choices: [{ label: '好，我这就去。', action: { type: 'close' } }],
        },
      };
    }

    return {
      start: {
        id: 'start',
        speaker: '陆凯 · Kai',
        role: '余烬工坊 · 维修技师',
        npcId,
        text: f.streetLampsRestored
          ? '西侧路灯亮起来那一刻，我店里电表差点跳到天花板——居然是纯正的稳压直流！你和林伯那枚老线圈帮了大忙。'
          : '嘿，邻居！我刚把主街稳压器擦干，雨夜里最怕接线盒受潮。需要补给还是聊聊？',
        choices: [
          { label: '买一瓶防水润滑油备用（¥12）', action: { type: 'buy', name: '防水润滑油', price: 12, note: '实用维修喷剂' } },
          { label: '观景天桥从哪上去？', next: 'sky' },
          { label: '不打扰你忙了。', action: { type: 'close' } },
        ],
      },
      sky: {
        id: 'sky',
        speaker: '陆凯 · Kai',
        role: '余烬工坊 · 维修技师',
        npcId,
        text: '就在雨息庭院南侧的玻璃电梯，按 E 就能直上高架观景步道。站在正中央往北看，大教堂和整条潮汐街都收在眼底。',
        choices: [{ label: '知道了，谢啦。', action: { type: 'close' } }],
      },
    };
  }

  if (npcId === 'master_lin') {
    // Q1 Twist: Ramen stall breaker blows out while delivering module!
    if (qs.q1_first_light === 'active' && qstep.q1_first_light === 2 && !f.ramenBreakerFixed) {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '哎呀！你来得正好，刚才一道雷打下来，我摊子雨棚的漏电保护器噼啪一响直接黑了！锅里还熬着晚班工人的汤呢。你手里正好带着陆凯的稳压包，能不能搭把手把摊位侧面的分流开关拉一下？',
          choices: [
            { label: '没问题，我先帮你修摊子电闸！', next: 'fix', action: { type: 'quest_event', event: 'q1_help_lin' } },
            { label: '我这件包裹很急，送完立马回来帮你。', next: 'later' },
          ],
        },
        fix: {
          id: 'fix',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '好孩子！就在我面摊右侧木柱下的铜箱子，走近按 E 稳住两秒就行！这碗热汤我先替你温着！',
          choices: [{ label: '交给我。', action: { type: 'close' } }],
        },
        later: {
          id: 'later',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '懂，配送讲信用嘛，先去林诺那儿吧！等你忙完回头路过，我这盏灯可还等着你呢。',
          choices: [{ label: '送完一定回来。', action: { type: 'close' } }],
        },
      };
    }

    // Q2 Step 0: Start "沸腾的旧票据"
    if (qs.q2_warm_ticket === 'active' && qstep.q2_warm_ticket === 0) {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: f.helpedLinBeforeDelivery
            ? '先喝口热汤！刚才多亏你毫不犹豫就帮我顶住了电闸。这让我想起以前老码头一位修灯的老哥——他走前托我保管一卷油布包着的「铜质回流线圈」。'
            : '回来啦！刚才谢谢你惦记着老头子。我从锅灶后面翻出一件压箱底的东西——「铜质回流线圈」，以前老码头修灯人托我留着的。',
          choices: [
            { label: '接过线圈与保温壶，听林伯嘱咐', next: 'give', action: { type: 'quest_event', event: 'q2_pickup_soup' } },
          ],
        },
        give: {
          id: 'give',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '两件事顺路：先把这壶滚烫豚骨汤放到北边「静雨书店」门口投递台，守夜的老周怕冷；然后用这卷铜线圈，把主街西侧暗掉的那座配电箱接上。趁热去，别烫着！',
          choices: [{ label: '一定趁热送到！', action: { type: 'close' } }],
        },
      };
    }

    // After city is relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '林伯',
          role: '潮汐深夜面屋 · 店主',
          npcId,
          text: '三年了……这条街的暖光终于又映到我这口汤锅里了！刚才好几个老主顾从楼上跑下来拍灯笼，看得老头子眼眶都热了。今晚这碗面，算林伯请你！',
          choices: [
            { label: '谢谢林伯，这一碗特别香。（免费）', action: { type: 'buy', name: '纪念豚骨拉面（林伯请客）', price: 0, note: '温暖记忆' } },
            { label: '再带一杯热柚子蜂蜜茶（¥6）', action: { type: 'buy', name: '热柚子蜂蜜茶', price: 6, note: '暖胃热饮' } },
            { label: '有空我常下来陪您聊天。', action: { type: 'close' } },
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
        text: f.streetLampsRestored
          ? '主街灯一亮，连汤里的热气都显得好看了许多。街对面小年轻们刚才还夸我挑对了帮手呢。来点热的？'
          : '哟，雨还没小吧。锅里的豚骨汤正好熬透，加了炙烤橙皮和海带，坐下来暖暖手？',
        choices: [
          { label: '来一碗潮汐浓汤拉面（¥12）', action: { type: 'buy', name: '潮汐浓汤拉面', price: 12, note: '暖身热食' }, next: 'after' },
          { label: '热柚子蜂蜜茶（¥6）', action: { type: 'buy', name: '热柚子蜂蜜茶', price: 6, note: '温润热饮' }, next: 'after' },
          { label: '先去忙啦，林伯。', action: { type: 'close' } },
        ],
      },
      after: {
        id: 'after',
        speaker: '林伯',
        role: '潮汐深夜面屋 · 店主',
        npcId,
        text: '趁热吃！雨再大，只要面摊还亮着灯，这街就不算冷。',
        choices: [{ label: '谢谢林伯。', action: { type: 'close' } }],
      },
    };
  }

  if (npcId === 'barista_nora') {
    // Q1 Step 2: Deliver voltage module to Nora
    if (qs.q1_first_light === 'active' && qstep.q1_first_light === 2) {
      return {
        start: {
          id: 'start',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: f.ramenBreakerFixed
            ? '进来躲躲雨吧——我在窗边都看见你先替林伯抢修了电闸。这件稳压组件还是温的，谢谢你顺手把整条街都照亮了一点。'
            : '欢迎来到微光。这就是陆凯说的稳压组件吧？门外的雨声到了这扇玻璃后面就会变轻很多，先接过这份报酬。',
          choices: [
            { label: '将稳压组件交给林诺', next: 'paid', action: { type: 'quest_event', event: 'q1_deliver_nora' } },
          ],
        },
        paid: {
          id: 'paid',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '给，这是 ¥140 报酬' + (f.helpedLinBeforeDelivery ? '，加上刚才替林伯救急的 ¥30 谢礼！' : '。') + '老音箱一稳压，黑胶的低音立刻顺了。对了——你一会儿有空去林伯那儿坐坐，他好像有件压箱底的东西想托人照应。',
          choices: [
            { label: '好，顺便买杯燕麦暖拿铁（¥15）', action: { type: 'buy', name: '燕麦暖拿铁', price: 15, note: '暖心饮品' } },
            { label: '谢谢你，我这就去看看林伯。', action: { type: 'close' } },
          ],
        },
      };
    }

    // Q3 Step 0: Nora detects harmonic acoustic loop!
    if (qs.q3_glass_chime === 'active' && qstep.q3_glass_chime === 0) {
      return {
        start: {
          id: 'start',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '太好了你来了……刚才街灯配电一稳定，我店里那台接了屋顶天线的接收器突然捕捉到了一段极微弱的和弦。不是警报，也不是广告——是停电前一晚城市钟声的旋律！',
          choices: [
            { label: '这段声音是从哪里传来的？', next: 'clue', action: { type: 'quest_event', event: 'q3_heard_nora' } },
          ],
        },
        clue: {
          id: 'clue',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '它反复在高架玻璃观景步道附近回荡。乘雨息庭院旁的玻璃电梯上去看看吧，那儿离天空最近，也许能找到遗落的信标。',
          choices: [{ label: '我马上去天桥看看。', action: { type: 'close' } }],
        },
      };
    }

    // Side Quest: Borrowed Umbrella pickup
    if (qs.s1_umbrella_favor === 'active' && qstep.s1_umbrella_favor === 0) {
      return {
        start: {
          id: 'start',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '顺路帮我个小忙好不好？下午有位乘客把这把暖杏色雨伞落在我柜台了，她今晚还在「听雨巷口」公交亭等车呢。',
          choices: [
            { label: '把雨伞交给我吧。', action: { type: 'quest_event', event: 's1_pickup_umbrella' } },
            { label: '等会儿再来拿。', action: { type: 'close' } },
          ],
        },
      };
    }

    // After city is relit
    if (f.cityRelit) {
      return {
        start: {
          id: 'start',
          speaker: '林诺 · Nora',
          role: '微光咖啡馆 · 咖啡师',
          npcId,
          text: '听到了吗？窗外终于不再是单调的警报和嗡鸣了……《旧日和声》的尾音正顺着雨滴落在潮汐街上。谢谢你，真的让我重新听见这座城市原本的声音。',
          choices: [
            { label: '来一杯琥珀手冲咖啡（¥18）', action: { type: 'buy', name: '琥珀手冲咖啡', price: 18, note: '烘烤榛果与柑橘' } },
            { label: '能留这样一个角落真好。', action: { type: 'close' } },
          ],
        },
      };
    }

    return {
      start: {
        id: 'start',
        speaker: '林诺 · Nora',
        role: '微光咖啡馆 · 咖啡师',
        npcId,
        text: '外面雨还是有点大，挑个靠窗的位子坐一会儿吧。我正在放一张老黑胶。',
        choices: [
          { label: '琥珀手冲咖啡（¥18）', action: { type: 'buy', name: '琥珀手冲咖啡', price: 18, note: '微光招牌手冲' } },
          { label: '燕麦暖拿铁（¥15）', action: { type: 'buy', name: '燕麦暖拿铁', price: 15, note: '绵密温暖' } },
          { label: '你以前不是开咖啡馆的吧？', next: 'past' },
          { label: '我就坐一会儿。', action: { type: 'close' } },
        ],
      },
      past: {
        id: 'past',
        speaker: '林诺 · Nora',
        role: '微光咖啡馆 · 咖啡师',
        npcId,
        text: '我以前做城市声景设计——给地铁站和钟楼写报时和弦。三年前那场失压之后，所有广播只剩刺耳的警示音，我就开了这家小店，留一盏不催人的灯。',
        choices: [{ label: '总有一天会重新响起来的。', action: { type: 'close' } }],
      },
    };
  }

  // sister_serene
  if (qs.q3_glass_chime === 'active' && qstep.q3_glass_chime === 2) {
    return {
      start: {
        id: 'start',
        speaker: '守灯人 · 瑟琳',
        role: '圣光大教堂 · 守灯人',
        npcId,
        text: '你带着雨水和……半枚旧音叉来了。跨过那扇石门时，管风琴是不是自己慢了一拍？它在等你这样的人。',
        choices: [
          { label: '把在天桥找到的音叉递给她看', next: 'truth', action: { type: 'quest_event', event: 'q3_meet_serene' } },
        ],
      },
      truth: {
        id: 'truth',
        speaker: '守灯人 · 瑟琳',
        role: '圣光大教堂 · 守灯人',
        npcId,
        text: '这是当年最后一位守灯工程主管留下的信物。三年前的失压并非意外——而是有人为了保住整座避难教堂与沉睡的居民，主动切断了汐影巷深处的三号变电站，把仅存的能量锁在了共振核心里。',
        choices: [{ label: '所以那个还在跳动的信号……', next: 'key' }],
      },
      key: {
        id: 'key',
        speaker: '守灯人 · 瑟琳',
        role: '圣光大教堂 · 守灯人',
        npcId,
        text: '拿好这枚「圣堂铜钥匙」。它能打开汐影巷深处的检修铁门。里面很冷、很暗，还有失稳的脉冲光束——别硬撞，顺着混凝土柱影慢慢过去。把核心安全带出来，交给潮汐街等你的朋友。',
        choices: [{ label: '我会小心，谢谢你，瑟琳。', action: { type: 'close' } }],
      },
    };
  }

  if (f.cathedralClimaxDone) {
    return {
      start: {
        id: 'start',
        speaker: '守灯人 · 瑟琳',
        role: '圣光大教堂 · 守灯人',
        npcId,
        text: '五十六支祈愿烛火同时亮起来的时候，我听见了整座城市轻轻吐了一口气。抬头看吧，玫瑰花窗的光束已经穿过雨幕照回你的家了。今晚好好休息，旅人。',
        choices: [
          { label: '谢谢你一直守着这座教堂。', action: { type: 'close' } },
        ],
      },
    };
  }

  return {
    start: {
      id: 'start',
      speaker: '守灯人 · 瑟琳',
      role: '圣光大教堂 · 守灯人',
      npcId,
      text: '外面的雨还没停吧。每一次穿过那扇石门，城市的霓虹声都会慢下来，像沉到水面以下。侧廊还留着未点亮的祈愿蜡烛，如果你想为谁留一点光，随时可以过去点亮它。',
      choices: [
        { label: '这座教堂为什么还保留在钢铁城市里？', next: 'why' },
        { label: '我想安静坐一会儿。', action: { type: 'close' } },
      ],
    },
    why: {
      id: 'why',
      speaker: '守灯人 · 瑟琳',
      role: '圣光大教堂 · 守灯人',
      npcId,
      text: '越是往高处生长的城市，越需要一处让人愿意仰望却不赶路的地方。这里没有钟表提醒你迟到，只有风琴、彩窗和还没燃尽的烛火。',
      choices: [{ label: '谢谢你。', action: { type: 'close' } }],
    },
  };
}
