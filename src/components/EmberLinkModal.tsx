import React, { useState } from 'react';
import { X, Package, Mail, Newspaper, ShoppingBag, Sparkles, Check, MapPin } from 'lucide-react';
import { COLLECTIBLE_DEFS, EVOLVING_NEWS, INITIAL_NEWS, QUEST_DEFS, SHOP_UPGRADES } from '../game/storyData';
import type { CollectibleId, QuestId, SaveDataV1, UpgradeId } from '../game/types';

type TabKey = 'quests' | 'messages' | 'news' | 'shop' | 'collection';

interface Props {
  save: SaveDataV1;
  onClose: () => void;
  onMarkRead: (id: string) => void;
  onFocusQuest: (id: QuestId) => void;
  onBuyUpgrade: (id: UpgradeId) => void;
  initialTab?: TabKey;
}

export function EmberLinkModal({ save, onClose, onMarkRead, onFocusQuest, onBuyUpgrade, initialTab = 'quests' }: Props) {
  const [tab, setTab] = useState<TabKey>(initialTab);
  const unread = save.messages.filter((m) => !m.read).length;

  const allNews = [...INITIAL_NEWS, ...Object.values(EVOLVING_NEWS)];
  const visibleNews = save.newsIds
    .map((id) => allNews.find((n) => n.id === id))
    .filter((n): n is NonNullable<typeof n> => Boolean(n));

  const questIds = Object.keys(QUEST_DEFS) as QuestId[];
  const visibleQuests = questIds.filter((id) => save.questStatus[id] !== 'locked');

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 45,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(8, 12, 24, 0.56)',
        backdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(780px, 92vw)',
          height: 'min(560px, 84vh)',
          display: 'flex',
          flexDirection: 'column',
          borderRadius: 20,
          background: 'linear-gradient(160deg, rgba(16, 23, 40, 0.94) 0%, rgba(12, 17, 30, 0.96) 100%)',
          border: '1px solid rgba(244, 202, 140, 0.28)',
          boxShadow: '0 24px 64px rgba(0,0,0,0.55)',
          color: '#f2e8da',
          overflow: 'hidden',
        }}
      >
        {/* Device Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 22px', borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
          <div>
            <div style={{ fontSize: 11.5, letterSpacing: '0.24em', color: 'rgba(242, 200, 130, 0.78)' }}>EMBERLINK · PERSONAL TERMINAL</div>
            <div style={{ fontSize: 20, fontWeight: 500, letterSpacing: '0.08em', marginTop: 2 }}>星火终端</div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontSize: 10, color: 'rgba(220,226,238,0.55)', letterSpacing: '0.14em' }}>账户余额</div>
              <div style={{ fontSize: 18, color: '#f6cf8e', fontVariantNumeric: 'tabular-nums' }}>¥{save.credits}</div>
            </div>
            <button onClick={onClose} style={iconBtnStyle} aria-label="关闭终端">
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Tab Bar */}
        <div style={{ display: 'flex', gap: 6, padding: '10px 18px', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          {([
            ['quests', '委托', Package, 0],
            ['messages', '消息', Mail, unread],
            ['news', '资讯', Newspaper, 0],
            ['shop', '公寓商城', ShoppingBag, 0],
            ['collection', '藏品', Sparkles, 0],
          ] as Array<[TabKey, string, React.ElementType, number]>).map(([key, label, Icon, badge]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '7px 14px',
                borderRadius: 999,
                border: tab === key ? '1px solid rgba(244,202,140,0.45)' : '1px solid transparent',
                background: tab === key ? 'rgba(244,202,140,0.16)' : 'transparent',
                color: tab === key ? '#ffe8c2' : 'rgba(220,224,235,0.78)',
                fontSize: 13.5,
                cursor: 'pointer',
              }}
            >
              <Icon size={13} />
              <span>{label}</span>
              {badge > 0 && (
                <span style={{ minWidth: 16, height: 16, borderRadius: 99, background: '#f0866a', color: '#fff', fontSize: 10, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', padding: '0 4px' }}>
                  {badge}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Body */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '18px 22px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          {tab === 'quests' && visibleQuests.map((qid) => {
            const def = QUEST_DEFS[qid];
            const st = save.questStatus[qid];
            const step = save.questStep[qid] || 0;
            const obj = def.objectives[Math.min(def.objectives.length - 1, step)];
            const focused = save.activeQuestId === qid;
            return (
              <div
                key={qid}
                onClick={() => st === 'active' && onFocusQuest(qid)}
                style={{
                  padding: '14px 16px',
                  borderRadius: 14,
                  border: focused ? '1px solid rgba(244,202,140,0.52)' : '1px solid rgba(255,255,255,0.08)',
                  background: st === 'completed' ? 'rgba(255,255,255,0.03)' : focused ? 'rgba(244,202,140,0.08)' : 'rgba(255,255,255,0.04)',
                  cursor: st === 'active' ? 'pointer' : 'default',
                  opacity: st === 'completed' ? 0.65 : 1,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: 11.5, letterSpacing: '0.12em', padding: '2px 9px', borderRadius: 99, background: def.main ? 'rgba(244,202,140,0.18)' : 'rgba(110,224,218,0.16)', color: def.main ? '#f6d08f' : '#8ee8e2' }}>
                      {def.main ? '主线' : '支线'}
                    </span>
                    <span style={{ fontSize: 16, fontWeight: 500 }}>{def.title}</span>
                  </div>
                  <span style={{ fontSize: 13.5, color: st === 'completed' ? '#82dfb4' : '#f4cf8e' }}>
                    {st === 'completed' ? '已完成' : def.rewardCredits > 0 ? `+¥${def.rewardCredits}` : '章节尾声'}
                  </span>
                </div>
                <div style={{ fontSize: 13.5, lineHeight: 1.6, color: 'rgba(228,232,242,0.82)', marginTop: 6 }}>{def.summary}</div>
                {st === 'active' && (
                  <div style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: '#ffe3b2' }}>
                    <MapPin size={13} />
                    <span>当前目标：{obj.label}</span>
                  </div>
                )}
              </div>
            );
          })}

          {tab === 'messages' && save.messages.map((msg) => (
            <div
              key={msg.id}
              onClick={() => onMarkRead(msg.id)}
              style={{
                padding: '14px 16px',
                borderRadius: 14,
                border: msg.read ? '1px solid rgba(255,255,255,0.07)' : '1px solid rgba(244,176,120,0.45)',
                background: msg.read ? 'rgba(255,255,255,0.03)' : 'rgba(244,176,120,0.08)',
                cursor: 'pointer',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {!msg.read && <span style={{ width: 7, height: 7, borderRadius: 99, background: '#f0866a' }} />}
                  <span style={{ fontSize: 14, color: '#f6d194' }}>{msg.from}</span>
                  <span style={{ fontSize: 11, color: 'rgba(220,224,235,0.52)' }}>· {msg.role}</span>
                </div>
                <span style={{ fontSize: 11, color: 'rgba(220,224,235,0.48)' }}>{msg.time}</span>
              </div>
              <div style={{ fontSize: 15.5, fontWeight: 500, marginTop: 6 }}>{msg.title}</div>
              <div style={{ fontSize: 14.5, lineHeight: 1.7, color: 'rgba(240,234,226,0.9)', marginTop: 5 }}>{msg.body}</div>
            </div>
          ))}

          {tab === 'news' && visibleNews.map((n) => (
            <div key={n.id} style={{ padding: '15px 18px', borderRadius: 14, border: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)' }}>
              <span style={{ fontSize: 10, letterSpacing: '0.16em', color: '#7ce2dc' }}>{n.tag}</span>
              <div style={{ fontSize: 16, fontWeight: 500, marginTop: 5 }}>{n.title}</div>
              <div style={{ fontSize: 14, lineHeight: 1.72, color: 'rgba(234,228,220,0.86)', marginTop: 6 }}>{n.body}</div>
            </div>
          ))}

          {tab === 'shop' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(310px, 1fr))', gap: 12 }}>
              {SHOP_UPGRADES.map((u) => {
                const owned = save.upgrades.includes(u.id);
                const canAfford = save.credits >= u.price;
                return (
                  <div key={u.id} style={{ padding: '15px 16px', borderRadius: 14, border: owned ? '1px solid rgba(114,226,184,0.38)' : '1px solid rgba(255,255,255,0.09)', background: 'rgba(255,255,255,0.035)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                      <span style={{ fontSize: 15, fontWeight: 500 }}>{u.name}</span>
                      <span style={{ fontSize: 13, color: owned ? '#86e2b8' : '#f4cf8e' }}>{owned ? '已安置' : `¥${u.price}`}</span>
                    </div>
                    <div style={{ fontSize: 11, color: 'rgba(130,218,214,0.8)' }}>位置：{u.locationLabel}</div>
                    <div style={{ fontSize: 12, lineHeight: 1.6, color: 'rgba(232,226,216,0.78)', flex: 1 }}>{u.description}</div>
                    <button
                      disabled={owned || !canAfford}
                      onClick={() => onBuyUpgrade(u.id)}
                      style={{
                        marginTop: 4,
                        padding: '7px 12px',
                        borderRadius: 999,
                        border: owned ? '1px solid rgba(114,226,184,0.4)' : '1px solid rgba(244,202,140,0.45)',
                        background: owned ? 'rgba(114,226,184,0.12)' : canAfford ? 'rgba(244,202,140,0.18)' : 'rgba(255,255,255,0.04)',
                        color: owned ? '#9ef0c8' : canAfford ? '#ffe6bd' : 'rgba(220,224,235,0.4)',
                        fontSize: 12,
                        cursor: owned || !canAfford ? 'default' : 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      {owned ? <><Check size={13} /> 已呈现在 58F 公寓</> : canAfford ? '购买并送入 58F 公寓' : `还差 ¥${u.price - save.credits}`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'collection' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ fontSize: 11, letterSpacing: '0.18em', color: 'rgba(244,202,140,0.78)' }}>稀有收藏 · {save.collectibles.length} / {Object.keys(COLLECTIBLE_DEFS).length}（已带回 58F 公寓展示）</div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10 }}>
                {(Object.keys(COLLECTIBLE_DEFS) as CollectibleId[]).map((cid) => {
                  const def = COLLECTIBLE_DEFS[cid];
                  const found = save.collectibles.includes(cid);
                  return (
                    <div key={cid} style={{ padding: '12px 14px', borderRadius: 12, border: found ? `1px solid ${def.accentColor}66` : '1px dashed rgba(255,255,255,0.12)', background: found ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.015)', opacity: found ? 1 : 0.55 }}>
                      <div style={{ fontSize: 10, color: found ? def.accentColor : 'rgba(210,216,230,0.45)', letterSpacing: '0.14em' }}>{found ? def.shortTag : '尚未发现'}</div>
                      <div style={{ fontSize: 14, marginTop: 4 }}>{found ? def.name : '？？？'}</div>
                      <div style={{ fontSize: 11, color: 'rgba(210,216,230,0.58)', marginTop: 4 }}>{found ? def.lore : `线索区域：${def.zoneLabel}`}</div>
                    </div>
                  );
                })}
              </div>
              {save.inventory.length > 0 && (
                <>
                  <div style={{ fontSize: 11, letterSpacing: '0.18em', color: 'rgba(130,218,214,0.8)', marginTop: 6 }}>随身物品</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                    {save.inventory.map((it) => (
                      <div key={it.id} style={{ padding: '6px 12px', borderRadius: 999, border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', fontSize: 12 }}>
                        {it.name} ×{it.count}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const iconBtnStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 999,
  border: '1px solid rgba(255,255,255,0.14)',
  background: 'rgba(255,255,255,0.05)',
  color: '#f2e8da',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
};
