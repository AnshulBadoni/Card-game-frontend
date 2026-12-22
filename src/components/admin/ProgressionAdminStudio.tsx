import React, { useCallback, useEffect, useState } from "react";
import { Clock, Plus, Save, Trash2 } from "lucide-react";
import { api, AvatarItem } from "../../api/client";
import { MediaUrlField } from "./MediaUrlField";
import type { BotOpponent, Performer } from "../../types/game";
import {
  encodeVideoUrlWithStart,
  parseStartTimeInput,
  parseVideoUrlAndStart,
} from "../../utils/videoTimestamp";

interface ProgressionAdminStudioProps {
  cards: Performer[];
  bots: BotOpponent[];
  onToast: (msg: string) => void;
}

type SubSection = "levels" | "milestones" | "bots" | "rarities" | "energy" | "upgrades" | "scenes" | "powers" | "announcements";

export const ProgressionAdminStudio: React.FC<ProgressionAdminStudioProps> = ({
  cards,
  bots,
  onToast,
}) => {
  const [section, setSection] = useState<SubSection>("levels");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [config, setConfig] = useState<Record<string, any> | null>(null);
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);
  const [broadcast, setBroadcast] = useState({ title: "", message: "", gifUrl: "" });
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.progression.adminGetConfig();
      setConfig({ ...res.config, levelMilestoneRewards: res.config.levelMilestoneRewards ?? [] });
      try {
        const avatarRes = await api.users.avatars();
        setAvatars(avatarRes.avatars.filter((avatar) => avatar.active !== false));
      } catch {
        setAvatars([]);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load progression config");
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const handleSave = async () => {
    if (!config) return;
    if (config.energy.initialEnergy > config.energy.maxEnergy) {
      onToast("Initial Energy cannot exceed Maximum Energy.");
      return;
    }
    setSaving(true);
    try {
      const res = await api.progression.adminSaveConfig({
        expPerLevel: Number(config.expPerLevel),
        levelGoldPerLevelScale: Number(config.levelGoldPerLevelScale),
        levelRewardTiers: config.levelRewardTiers,
        levelMilestoneRewards: config.levelMilestoneRewards ?? [],
        botRanks: config.botRanks,
        rarityUnlocks: config.rarityUnlocks,
        energy: config.energy,
        cardUpgrades: {
          ...config.cardUpgrades,
          shardBaseCost: config.cardUpgrades.shardBaseCost ?? 15,
          shardCostStep: config.cardUpgrades.shardCostStep ?? 15,
          costOverrides: config.cardUpgrades.costOverrides instanceof Map
            ? Object.fromEntries(config.cardUpgrades.costOverrides.entries())
            : (config.cardUpgrades.costOverrides ?? {}),
          shardCostOverrides: config.cardUpgrades.shardCostOverrides instanceof Map
            ? Object.fromEntries(config.cardUpgrades.shardCostOverrides.entries())
            : (config.cardUpgrades.shardCostOverrides ?? {}),
        },
        scenes: config.scenes,
        specialAbilities: config.specialAbilities ?? {
          enabled: true,
          chargeOnWin: 35,
          chargeOnLoss: 20,
          chargeOnDraw: 15,
          chargeOnBigDiffBonus: 15,
          bigDiffThreshold: 10,
          maxBonusDamage: 6,
        },
      });
      setConfig(res.config);
      onToast("Progression & Economy configuration saved!");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save progression config");
    } finally {
      setSaving(false);
    }
  };

  if (loading || !config) {
    return <div className="p-6 text-sm text-zinc-400">Loading Progression &amp; Economy config...</div>;
  }

  const tabs: { id: SubSection; label: string }[] = [
    { id: "levels", label: "A. Level Progression" },
    { id: "milestones", label: "B. Level Gifts" },
    { id: "bots", label: "C. Bot Unlocks" },
    { id: "rarities", label: "D. Market Rarities" },
    { id: "energy", label: "E. Energy" },
    { id: "upgrades", label: "F. Card Upgrades" },
    { id: "scenes", label: "G. Character Scenes" },
    { id: "powers", label: "H. Special Powers" },
    { id: "announcements", label: "I. Broadcast Message" },
  ];

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-lg font-black uppercase tracking-wider text-white">
            Progression &amp; Economy
          </h2>
          <p className="text-zinc-400">
            Configure level rewards, bot &amp; rarity gates, energy regen/costs, card upgrades, and character scenes.
          </p>
        </div>
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black uppercase tracking-wider flex items-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving..." : "Save All Settings"}
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`px-3 py-1.5 rounded-lg font-bold transition cursor-pointer ${
              section === t.id
                ? "bg-amber-400 text-black"
                : "bg-white/5 text-zinc-300 hover:bg-white/10"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* A. LEVEL PROGRESSION */}
      {section === "levels" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-400">EXP Required Per Level</span>
              <input
                type="number"
                min={10}
                value={config.expPerLevel}
                onChange={(e) => setConfig({ ...config, expPerLevel: Number(e.target.value) })}
                className="input-admin"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Level-Up Gold Scale Per Level</span>
              <input
                type="number"
                step="0.01"
                min={0}
                value={config.levelGoldPerLevelScale}
                onChange={(e) =>
                  setConfig({ ...config, levelGoldPerLevelScale: Number(e.target.value) })
                }
                className="input-admin"
              />
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Weighted Level-Up Gold Reward Tiers</span>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    levelRewardTiers: [
                      ...config.levelRewardTiers,
                      { label: "New Tier", minGold: 50, maxGold: 80, probabilityWeight: 10, enabled: true },
                    ],
                  })
                }
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Tier
              </button>
            </div>
            {config.levelRewardTiers.map((tier: any, idx: number) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 items-center bg-black/30 p-2.5 rounded-lg border border-white/10">
                <input
                  value={tier.label}
                  onChange={(e) => {
                    const next = [...config.levelRewardTiers];
                    next[idx] = { ...tier, label: e.target.value };
                    setConfig({ ...config, levelRewardTiers: next });
                  }}
                  className="input-admin"
                  placeholder="Label"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.minGold}
                  onChange={(e) => {
                    const next = [...config.levelRewardTiers];
                    next[idx] = { ...tier, minGold: Number(e.target.value) };
                    setConfig({ ...config, levelRewardTiers: next });
                  }}
                  className="input-admin"
                  placeholder="Min Gold"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.maxGold}
                  onChange={(e) => {
                    const next = [...config.levelRewardTiers];
                    next[idx] = { ...tier, maxGold: Number(e.target.value) };
                    setConfig({ ...config, levelRewardTiers: next });
                  }}
                  className="input-admin"
                  placeholder="Max Gold"
                />
                <input
                  type="number"
                  min={0}
                  value={tier.probabilityWeight}
                  onChange={(e) => {
                    const next = [...config.levelRewardTiers];
                    next[idx] = { ...tier, probabilityWeight: Number(e.target.value) };
                    setConfig({ ...config, levelRewardTiers: next });
                  }}
                  className="input-admin"
                  placeholder="Weight"
                />
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={tier.enabled}
                    onChange={(e) => {
                      const next = [...config.levelRewardTiers];
                      next[idx] = { ...tier, enabled: e.target.checked };
                      setConfig({ ...config, levelRewardTiers: next });
                    }}
                  />
                  Enabled
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`Delete reward tier "${tier.label}"?`)) return;
                    setConfig({
                      ...config,
                      levelRewardTiers: config.levelRewardTiers.filter((_: any, i: number) => i !== idx),
                    });
                  }}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded justify-self-end cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* LEVEL MILESTONE GIFTS */}
      {section === "milestones" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><h3 className="font-bold text-white">Level Milestone Gifts</h3><p className="mt-1 text-zinc-400">Automatically grant configured gifts the first time a player reaches a level. Existing levels are not rewarded retroactively.</p></div>
            <button type="button" onClick={() => setConfig({ ...config, levelMilestoneRewards: [...(config.levelMilestoneRewards ?? []), { level: 5, type: "gold", quantity: 500, enabled: true }] })} className="px-3 py-2 rounded-lg bg-white/10 text-white font-bold flex items-center gap-2"><Plus size={14}/> Add level gift</button>
          </div>
          {(config.levelMilestoneRewards ?? []).length === 0 && <p className="rounded-lg border border-dashed border-white/10 p-6 text-center text-zinc-500">No milestone gifts configured yet.</p>}
          {(config.levelMilestoneRewards ?? []).map((reward: any, idx: number) => {
            const update = (patch: Record<string, any>) => { const next = [...(config.levelMilestoneRewards ?? [])]; next[idx] = { ...reward, ...patch }; setConfig({ ...config, levelMilestoneRewards: next }); };
            return <div key={idx} className="grid grid-cols-1 gap-3 rounded-xl border border-white/10 bg-black/25 p-3 sm:grid-cols-6 sm:items-end">
              <label className="space-y-1"><span className="text-zinc-400">Required level</span><input type="number" min={2} value={reward.level} onChange={e => update({ level: Number(e.target.value) })} className="input-admin"/></label>
              <label className="space-y-1"><span className="text-zinc-400">Gift type</span><select value={reward.type} onChange={e => update({ type: e.target.value, cardId: undefined, avatarId: undefined, quantity: e.target.value === "avatar" ? 1 : reward.quantity || 1 })} className="input-admin"><option value="gold">Gold</option><option value="card">Character card</option><option value="avatar">Avatar</option></select></label>
              {reward.type === "card" && <label className="space-y-1 sm:col-span-2"><span className="text-zinc-400">Card to gift</span><select value={reward.cardId ?? ""} onChange={e => update({ cardId: e.target.value })} className="input-admin"><option value="">Select a card</option>{cards.map(card => <option key={card.id} value={card.id}>{card.name} · {card.rarity}</option>)}</select></label>}
              {reward.type === "avatar" && <label className="space-y-1 sm:col-span-2"><span className="text-zinc-400">Avatar to gift</span><select value={reward.avatarId ?? ""} onChange={e => update({ avatarId: e.target.value })} className="input-admin"><option value="">Select an avatar</option>{avatars.map(avatar => <option key={avatar.id} value={avatar.id}>{avatar.name}</option>)}</select></label>}
              {reward.type !== "avatar" && <label className="space-y-1"><span className="text-zinc-400">{reward.type === "gold" ? "Gold amount" : "Card quantity"}</span><input type="number" min={1} value={reward.quantity} onChange={e => update({ quantity: Number(e.target.value) })} className="input-admin"/></label>}
              <label className="flex items-center gap-2 text-zinc-300"><input type="checkbox" checked={reward.enabled} onChange={e => update({ enabled: e.target.checked })}/> Enabled</label>
              <button type="button" onClick={() => setConfig({ ...config, levelMilestoneRewards: config.levelMilestoneRewards.filter((_: any, i: number) => i !== idx) })} className="justify-self-end rounded p-2 text-rose-400 hover:bg-rose-500/10"><Trash2 size={16}/></button>
            </div>;
          })}
          <p className="text-[11px] text-zinc-500">Gold is credited immediately. Cards and avatars are added to the player's collection/ownership automatically. A milestone is granted once, even if the player gains multiple levels in one battle.</p>
        </div>
      )}

      {/* C. BOT UNLOCKS */}
      {section === "bots" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Bot Rank Unlocks</span>
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  botRanks: [
                    ...config.botRanks,
                    {
                      rankId: `rank_${Date.now()}`,
                      name: "New Rank",
                      requiredLevel: 10,
                      description: "",
                      difficulties: [],
                      botIds: [],
                      enabled: true,
                    },
                  ],
                })
              }
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rank
            </button>
          </div>
          {config.botRanks.map((rank: any, idx: number) => (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-6 gap-2 items-center bg-black/30 p-2.5 rounded-lg border border-white/10">
              <input
                value={rank.name}
                onChange={(e) => {
                  const next = [...config.botRanks];
                  next[idx] = { ...rank, name: e.target.value };
                  setConfig({ ...config, botRanks: next });
                }}
                className="input-admin"
                placeholder="Rank Name"
              />
              <input
                type="number"
                min={1}
                value={rank.requiredLevel}
                onChange={(e) => {
                  const next = [...config.botRanks];
                  next[idx] = { ...rank, requiredLevel: Number(e.target.value) };
                  setConfig({ ...config, botRanks: next });
                }}
                className="input-admin"
                placeholder="Req Level"
              />
              <div className="min-w-0 space-y-1">
                <select value="" onChange={(e) => {
                  const value = e.target.value;
                  if (!value || (rank.difficulties || []).includes(value)) return;
                  const next = [...config.botRanks]; next[idx] = { ...rank, difficulties: [...(rank.difficulties || []), value] }; setConfig({ ...config, botRanks: next });
                }} className="input-admin">
                  <option value="">Add difficulty…</option>
                  {["rookie", "amateur", "semi-pro", "professional", "expert", "master", "elite", "champion", "legendary", "boss"].map(value => <option key={value} value={value}>{value.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                </select>
                <div className="flex flex-wrap gap-1">{(rank.difficulties || []).map((value: string) => <button key={value} type="button" onClick={() => { const next = [...config.botRanks]; next[idx] = { ...rank, difficulties: rank.difficulties.filter((d: string) => d !== value) }; setConfig({ ...config, botRanks: next }); }} className="rounded bg-amber-400/10 px-2 py-0.5 text-[10px] text-amber-200">{value} ×</button>)}</div>
              </div>
              <label className="min-w-0 space-y-1">
                <span className="text-zinc-400">Featured bot artwork</span>
                <select value={rank.showcaseBotId ?? ""} onChange={(e) => { const next = [...config.botRanks]; next[idx] = { ...rank, showcaseBotId: e.target.value }; setConfig({ ...config, botRanks: next }); }} className="input-admin">
                  <option value="">Auto / no featured bot</option>
                  {bots.map((bot) => <option key={bot.id} value={bot.id}>{bot.name} · {bot.title}</option>)}
                </select>
                {rank.showcaseBotId && bots.find((bot) => bot.id === rank.showcaseBotId)?.avatarUrl && <img src={bots.find((bot) => bot.id === rank.showcaseBotId)?.avatarUrl} alt="Featured bot preview" className="h-16 w-12 rounded object-cover" />}
              </label>
              <input
                value={rank.description}
                onChange={(e) => {
                  const next = [...config.botRanks];
                  next[idx] = { ...rank, description: e.target.value };
                  setConfig({ ...config, botRanks: next });
                }}
                className="input-admin"
                placeholder="Description"
              />
              <label className="flex items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={rank.enabled}
                  onChange={(e) => {
                    const next = [...config.botRanks];
                    next[idx] = { ...rank, enabled: e.target.checked };
                    setConfig({ ...config, botRanks: next });
                  }}
                />
                Enabled
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Delete bot rank "${rank.name}"?`)) return;
                  setConfig({
                    ...config,
                    botRanks: config.botRanks.filter((_: any, i: number) => i !== idx),
                  });
                }}
                className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded justify-self-end cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* C. MARKET RARITIES */}
      {section === "rarities" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Market Rarity Unlocks</span>
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  rarityUnlocks: [
                    ...config.rarityUnlocks,
                    { rarity: "Mythic", requiredLevel: 50, marketAvailable: true, enabled: true },
                  ],
                })
              }
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Rarity
            </button>
          </div>
          {config.rarityUnlocks.map((r: any, idx: number) => (
            <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2 items-center bg-black/30 p-2.5 rounded-lg border border-white/10">
              <input
                value={r.rarity}
                onChange={(e) => {
                  const next = [...config.rarityUnlocks];
                  next[idx] = { ...r, rarity: e.target.value };
                  setConfig({ ...config, rarityUnlocks: next });
                }}
                className="input-admin"
              />
              <input
                type="number"
                min={1}
                value={r.requiredLevel}
                onChange={(e) => {
                  const next = [...config.rarityUnlocks];
                  next[idx] = { ...r, requiredLevel: Number(e.target.value) };
                  setConfig({ ...config, rarityUnlocks: next });
                }}
                className="input-admin"
              />
              <label className="min-w-0 space-y-1 sm:col-span-2">
                <span className="text-zinc-400">Featured card artwork</span>
                <select value={r.showcaseCardId ?? ""} onChange={(e) => { const next = [...config.rarityUnlocks]; next[idx] = { ...r, showcaseCardId: e.target.value }; setConfig({ ...config, rarityUnlocks: next }); }} className="input-admin">
                  <option value="">Auto / no featured card</option>
                  {cards.filter((card) => card.rarity.toLowerCase() === String(r.rarity).toLowerCase()).map((card) => <option key={card.id} value={card.id}>{card.name} · {card.rarity}</option>)}
                </select>
                {r.showcaseCardId && cards.find((card) => card.id === r.showcaseCardId)?.portraitUrl && <img src={cards.find((card) => card.id === r.showcaseCardId)?.portraitUrl} alt="Featured card preview" className="h-20 w-14 rounded object-cover" />}
              </label>
              <label className="flex items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={r.marketAvailable}
                  onChange={(e) => {
                    const next = [...config.rarityUnlocks];
                    next[idx] = { ...r, marketAvailable: e.target.checked };
                    setConfig({ ...config, rarityUnlocks: next });
                  }}
                />
                In Market
              </label>
              <label className="flex items-center gap-1.5 text-zinc-300">
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={(e) => {
                    const next = [...config.rarityUnlocks];
                    next[idx] = { ...r, enabled: e.target.checked };
                    setConfig({ ...config, rarityUnlocks: next });
                  }}
                />
                Enabled
              </label>
              <button
                type="button"
                onClick={() => {
                  if (!window.confirm(`Delete rarity rule "${r.rarity}"?`)) return;
                  setConfig({
                    ...config,
                    rarityUnlocks: config.rarityUnlocks.filter((_: any, i: number) => i !== idx),
                  });
                }}
                className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded justify-self-end cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* D. ENERGY CONFIGURATION */}
      {section === "energy" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-400">Initial Energy</span>
              <input
                type="number"
                min={1}
                value={config.energy.initialEnergy}
                onChange={(e) =>
                  setConfig({ ...config, energy: { ...config.energy, initialEnergy: Number(e.target.value) } })
                }
                className="input-admin"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Maximum Energy</span>
              <input
                type="number"
                min={1}
                value={config.energy.maxEnergy}
                onChange={(e) =>
                  setConfig({ ...config, energy: { ...config.energy, maxEnergy: Number(e.target.value) } })
                }
                className="input-admin"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Regen Amount</span>
              <input
                type="number"
                min={0}
                value={config.energy.regenAmount}
                onChange={(e) =>
                  setConfig({ ...config, energy: { ...config.energy, regenAmount: Number(e.target.value) } })
                }
                className="input-admin"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Regen Interval (min)</span>
              <input
                type="number"
                min={1}
                value={config.energy.regenIntervalMinutes}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    energy: { ...config.energy, regenIntervalMinutes: Number(e.target.value) },
                  })
                }
                className="input-admin"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="flex items-center gap-2 text-zinc-200">
              <input
                type="checkbox"
                checked={config.energy.regenEnabled}
                onChange={(e) =>
                  setConfig({ ...config, energy: { ...config.energy, regenEnabled: e.target.checked } })
                }
              />
              Enable Natural Regeneration
            </label>
            <label className="flex items-center gap-2 text-zinc-200">
              <input
                type="checkbox"
                checked={config.energy.offlinePracticeFree}
                onChange={(e) =>
                  setConfig({ ...config, energy: { ...config.energy, offlinePracticeFree: e.target.checked } })
                }
              />
              Offline Practice Free
            </label>
          </div>

          <div className="border-t border-white/10 pt-3">
            <div className="font-bold text-white mb-2">Activity Energy Costs</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {Object.entries(config.energy.activityCosts).map(([key, val]) => (
                <label key={key} className="space-y-1">
                  <span className="text-zinc-400 uppercase text-[10px]">{key.replace("_", " ")}</span>
                  <input
                    type="number"
                    min={0}
                    value={Number(val)}
                    onChange={(e) =>
                      setConfig({
                        ...config,
                        energy: {
                          ...config.energy,
                          activityCosts: {
                            ...config.energy.activityCosts,
                            [key]: Number(e.target.value),
                          },
                        },
                      })
                    }
                    className="input-admin"
                  />
                </label>
              ))}
            </div>
          </div>

          <div className="border-t border-white/10 pt-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Energy Purchase Bundles</span>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    energy: {
                      ...config.energy,
                      bundles: [
                        ...config.energy.bundles,
                        { id: `bundle-${Date.now()}`, energy: 15, goldCost: 750, enabled: true },
                      ],
                    },
                  })
                }
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Bundle
              </button>
            </div>
            {config.energy.bundles.map((b: any, idx: number) => (
              <div key={idx} className="grid grid-cols-4 gap-2 items-center bg-black/30 p-2 rounded-lg border border-white/10">
                <input
                  type="number"
                  min={1}
                  value={b.energy}
                  onChange={(e) => {
                    const next = [...config.energy.bundles];
                    next[idx] = { ...b, energy: Number(e.target.value) };
                    setConfig({ ...config, energy: { ...config.energy, bundles: next } });
                  }}
                  className="input-admin"
                  placeholder="Energy"
                />
                <input
                  type="number"
                  min={1}
                  value={b.goldCost}
                  onChange={(e) => {
                    const next = [...config.energy.bundles];
                    next[idx] = { ...b, goldCost: Number(e.target.value) };
                    setConfig({ ...config, energy: { ...config.energy, bundles: next } });
                  }}
                  className="input-admin"
                  placeholder="Gold Cost"
                />
                <label className="flex items-center gap-1.5 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={b.enabled}
                    onChange={(e) => {
                      const next = [...config.energy.bundles];
                      next[idx] = { ...b, enabled: e.target.checked };
                      setConfig({ ...config, energy: { ...config.energy, bundles: next } });
                    }}
                  />
                  Enabled
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setConfig({
                      ...config,
                      energy: {
                        ...config.energy,
                        bundles: config.energy.bundles.filter((_: any, i: number) => i !== idx),
                      },
                    })
                  }
                  className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded justify-self-end cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* E. CARD UPGRADE CONFIGURATION */}
      {section === "upgrades" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-zinc-400">Base Upgrade Cost (Shards)</span>
              <input
                type="number"
                min={1}
                value={config.cardUpgrades.shardBaseCost ?? 15}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cardUpgrades: { ...config.cardUpgrades, shardBaseCost: Number(e.target.value) },
                  })
                }
                className="input-admin"
              />
            </label>
            <label className="space-y-1">
              <span className="text-zinc-400">Cost Increase Per Card Level (Shards)</span>
              <input
                type="number"
                min={0}
                value={config.cardUpgrades.shardCostStep ?? 15}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cardUpgrades: { ...config.cardUpgrades, shardCostStep: Number(e.target.value) },
                  })
                }
                className="input-admin"
              />
            </label>
          </div>

          <div className="border-t border-white/10 pt-3 space-y-2">
            <div>
              <span className="font-bold text-white">Shard Price by Card Upgrade Level</span>
              <p className="mt-1 text-[11px] text-zinc-500">Card upgrades require Shards only (not Gold). Calculated from Base Shards + (Card Level − 2) × Shard Step. Set an override for any level to replace the formula.</p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-2">
              {Array.from({ length: Math.max(5, Math.min(30, ...((config.cardUpgrades.thresholds ?? []).map((t: any) => Number(t.maxCardLevel) || 1)))) - 1 }, (_, i) => i + 2).map((level) => {
                const overrides = config.cardUpgrades.shardCostOverrides instanceof Map
                  ? Object.fromEntries(config.cardUpgrades.shardCostOverrides.entries())
                  : (config.cardUpgrades.shardCostOverrides ?? {});
                const hasOverride = Object.prototype.hasOwnProperty.call(overrides, String(level));
                const calculated = Math.max(1, Number(config.cardUpgrades.shardBaseCost ?? 15) + Math.max(0, level - 2) * Number(config.cardUpgrades.shardCostStep ?? 15));
                const shown = hasOverride ? Number(overrides[String(level)]) : calculated;
                return (
                  <label key={level} className="space-y-1 rounded-lg border border-white/10 bg-black/25 p-2">
                    <span className="flex items-center justify-between text-[10px] font-bold uppercase text-zinc-400">
                      <span>To level {level}</span><span className="text-fuchsia-300">{shown.toLocaleString()} Shards</span>
                    </span>
                    <input
                      type="number"
                      min={0}
                      placeholder={`Auto: ${calculated}`}
                      value={hasOverride ? String(overrides[String(level)]) : ""}
                      onChange={(e) => {
                        const nextOverrides = { ...overrides };
                        if (e.target.value === "") delete nextOverrides[String(level)];
                        else nextOverrides[String(level)] = Math.max(0, Number(e.target.value));
                        setConfig({ ...config, cardUpgrades: { ...config.cardUpgrades, shardCostOverrides: nextOverrides } });
                      }}
                      className="input-admin"
                    />
                    <span className="text-[9px] text-zinc-600">{hasOverride ? "Custom price" : "Using automatic price"}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-white">Account-Level Upgrade Thresholds</span>
              <button
                type="button"
                onClick={() =>
                  setConfig({
                    ...config,
                    cardUpgrades: {
                      ...config.cardUpgrades,
                      thresholds: [
                        ...config.cardUpgrades.thresholds,
                        { accountLevel: 150, maxCardLevel: 30 },
                      ],
                    },
                  })
                }
                className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Threshold
              </button>
            </div>
            {config.cardUpgrades.thresholds.map((t: any, idx: number) => (
              <div key={idx} className="grid grid-cols-3 gap-2 items-center bg-black/30 p-2 rounded-lg border border-white/10">
                <input
                  type="number"
                  min={1}
                  value={t.accountLevel}
                  onChange={(e) => {
                    const next = [...config.cardUpgrades.thresholds];
                    next[idx] = { ...t, accountLevel: Number(e.target.value) };
                    setConfig({ ...config, cardUpgrades: { ...config.cardUpgrades, thresholds: next } });
                  }}
                  className="input-admin"
                  placeholder="Account Level"
                />
                <input
                  type="number"
                  min={1}
                  value={t.maxCardLevel}
                  onChange={(e) => {
                    const next = [...config.cardUpgrades.thresholds];
                    next[idx] = { ...t, maxCardLevel: Number(e.target.value) };
                    setConfig({ ...config, cardUpgrades: { ...config.cardUpgrades, thresholds: next } });
                  }}
                  className="input-admin"
                  placeholder="Max Card Level"
                />
                <button
                  type="button"
                  onClick={() =>
                    setConfig({
                      ...config,
                      cardUpgrades: {
                        ...config.cardUpgrades,
                        thresholds: config.cardUpgrades.thresholds.filter((_: any, i: number) => i !== idx),
                      },
                    })
                  }
                  className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded justify-self-end cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* F. CHARACTER SCENES */}
      {section === "scenes" && (
        <div className="rounded-xl bg-[#121622] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white">Character Scene Unlock Mappings</span>
            <button
              type="button"
              onClick={() =>
                setConfig({
                  ...config,
                  scenes: [
                    ...config.scenes,
                    {
                      sceneId: `scene-${Date.now()}`,
                      name: "New Victory Scene",
                      cardId: cards[0]?.id ?? "",
                      category: "victory",
                      requiredCardLevel: 2,
                      assetUrl: "",
                      enabled: true,
                    },
                  ],
                })
              }
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> Add Scene
            </button>
          </div>
          {config.scenes.length === 0 && (
            <p className="text-zinc-400">No character scenes configured yet. Click "Add Scene" to map an asset to a card level.</p>
          )}
          {config.scenes.length > 0 && (
            <div className="hidden lg:grid lg:grid-cols-12 gap-2 px-2.5 text-[10px] font-black uppercase tracking-wider text-zinc-400">
              <div className="col-span-2">Scene Name</div>
              <div className="col-span-2">Character Card</div>
              <div className="col-span-1">Category</div>
              <div className="col-span-1">Card Lv.</div>
              <div className="col-span-3">Video / Asset URL</div>
              <div className="col-span-2">Start Time</div>
              <div className="col-span-1 text-right">Active</div>
            </div>
          )}
          {config.scenes.map((sc: any, idx: number) => {
            const { baseUrl, startSeconds } = parseVideoUrlAndStart(sc.assetUrl ?? "");
            return (
            <div key={idx} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2 items-center bg-black/30 p-2.5 rounded-lg border border-white/10">
              <label className="lg:col-span-2 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Scene Name</span>
                <input
                  value={sc.name}
                  onChange={(e) => {
                    const next = [...config.scenes];
                    next[idx] = { ...sc, name: e.target.value };
                    setConfig({ ...config, scenes: next });
                  }}
                  className="input-admin"
                  placeholder="Scene Name"
                />
              </label>
              <label className="lg:col-span-2 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Character Card</span>
                <select
                  value={sc.cardId}
                  onChange={(e) => {
                    const next = [...config.scenes];
                    next[idx] = { ...sc, cardId: e.target.value };
                    setConfig({ ...config, scenes: next });
                  }}
                  className="input-admin"
                >
                  {cards.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="lg:col-span-1 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Category</span>
                <select
                  value={sc.category}
                  onChange={(e) => {
                    const next = [...config.scenes];
                    next[idx] = { ...sc, category: e.target.value };
                    setConfig({ ...config, scenes: next });
                  }}
                  className="input-admin"
                >
                  <option value="victory">Victory</option>
                  <option value="defeat">Defeat</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="lg:col-span-1 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Unlock Card Lv.</span>
                <input
                  type="number"
                  min={1}
                  value={sc.requiredCardLevel}
                  onChange={(e) => {
                    const next = [...config.scenes];
                    next[idx] = { ...sc, requiredCardLevel: Number(e.target.value) };
                    setConfig({ ...config, scenes: next });
                  }}
                  className="input-admin"
                  placeholder="Card Lv"
                />
              </label>
              <label className="lg:col-span-3 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Video / Asset URL</span>
                <input
                  value={baseUrl}
                  onChange={(e) => {
                    const next = [...config.scenes];
                    next[idx] = {
                      ...sc,
                      assetUrl: encodeVideoUrlWithStart(e.target.value, startSeconds),
                    };
                    setConfig({ ...config, scenes: next });
                  }}
                  className="input-admin"
                  placeholder="Video / Image URL"
                />
              </label>
              <label className="lg:col-span-2 space-y-1">
                <span className="lg:hidden block text-[10px] font-bold uppercase text-zinc-400">Start Timestamp (s / MM:SS)</span>
                <div className="flex items-center gap-1.5 input-admin">
                  <Clock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  <input
                    type="text"
                    defaultValue={startSeconds > 0 ? String(startSeconds) : ""}
                    key={`${sc.sceneId ?? idx}-${startSeconds}`}
                    onBlur={(e) => {
                      const next = [...config.scenes];
                      next[idx] = {
                        ...sc,
                        assetUrl: encodeVideoUrlWithStart(
                          baseUrl,
                          parseStartTimeInput(e.target.value)
                        ),
                      };
                      setConfig({ ...config, scenes: next });
                    }}
                    className="w-full bg-transparent text-xs text-white outline-none placeholder:text-zinc-500"
                    placeholder="0s (e.g. 15 or 1:30)"
                  />
                </div>
              </label>
              <div className="lg:col-span-1 flex items-center justify-end gap-2">
                <label className="flex items-center gap-1 text-zinc-300">
                  <input
                    type="checkbox"
                    checked={sc.enabled}
                    onChange={(e) => {
                      const next = [...config.scenes];
                      next[idx] = { ...sc, enabled: e.target.checked };
                      setConfig({ ...config, scenes: next });
                    }}
                  />
                  On
                </label>
                <button
                  type="button"
                  onClick={() => {
                    if (!window.confirm(`Delete scene "${sc.name}"?`)) return;
                    setConfig({
                      ...config,
                      scenes: config.scenes.filter((_: any, i: number) => i !== idx),
                    });
                  }}
                  className="p-1.5 text-rose-400 hover:bg-rose-500/20 rounded cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            );
          })}
        </div>
      )}

      {section === "powers" && (
        <div className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-white">Global Special Powers &amp; Power Meter</h3>
              <p className="mt-1 text-zinc-400">
                Enable or disable character special abilities globally and balance Power Meter charge rates.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 font-bold text-white cursor-pointer">
              <input
                type="checkbox"
                checked={config.specialAbilities?.enabled ?? true}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    specialAbilities: {
                      ...(config.specialAbilities ?? {
                        chargeOnWin: 35,
                        chargeOnLoss: 20,
                        chargeOnDraw: 15,
                        chargeOnBigDiffBonus: 15,
                        bigDiffThreshold: 10,
                        maxBonusDamage: 6,
                      }),
                      enabled: e.target.checked,
                    },
                  })
                }
                className="accent-amber-400"
              />
              <span>Special Powers Enabled</span>
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {[
              { key: "chargeOnWin", label: "Charge on Win (%)", fallback: 35, min: 0, max: 100 },
              { key: "chargeOnLoss", label: "Charge on Loss (%)", fallback: 20, min: 0, max: 100 },
              { key: "chargeOnDraw", label: "Charge on Draw (%)", fallback: 15, min: 0, max: 100 },
              { key: "chargeOnBigDiffBonus", label: "Big Stat Diff Bonus (%)", fallback: 15, min: 0, max: 100 },
              { key: "bigDiffThreshold", label: "Big Diff Threshold", fallback: 10, min: 1, max: 99 },
              { key: "maxBonusDamage", label: "Max Bonus Damage Cap", fallback: 6, min: 1, max: 15 },
            ].map((field) => (
              <label key={field.key} className="space-y-1">
                <span className="text-zinc-400">{field.label}</span>
                <input
                  type="number"
                  min={field.min}
                  max={field.max}
                  value={config.specialAbilities?.[field.key] ?? field.fallback}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      specialAbilities: {
                        ...(config.specialAbilities ?? { enabled: true }),
                        [field.key]: Number(e.target.value),
                      },
                    })
                  }
                  className="input-admin"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {section === "announcements" && (
        <div className="rounded-xl border border-white/10 bg-[#121622] p-4 space-y-4">
          <div><h3 className="font-bold text-white">Send a message to every player</h3><p className="mt-1 text-zinc-400">This creates an inbox announcement for all current player accounts. You can include an optional GIF by pasting its hosted URL.</p></div>
          <label className="block space-y-1"><span className="text-zinc-400">Announcement title</span><input maxLength={100} value={broadcast.title} onChange={e => setBroadcast({ ...broadcast, title: e.target.value })} className="input-admin" placeholder="A message from the club"/></label>
          <label className="block space-y-1"><span className="text-zinc-400">Message</span><textarea rows={4} maxLength={2000} value={broadcast.message} onChange={e => setBroadcast({ ...broadcast, message: e.target.value })} className="input-admin min-h-24" placeholder="Write your announcement…"/></label>
          <MediaUrlField label="Optional announcement GIF" kind="image" value={broadcast.gifUrl} onChange={gifUrl => setBroadcast({ ...broadcast, gifUrl })} placeholder="Paste a GIF URL or upload a GIF to Backblaze" />
          <button type="button" disabled={sendingBroadcast || !broadcast.title.trim()} onClick={async () => { if (!window.confirm("Send this announcement to every player account?")) return; setSendingBroadcast(true); try { const result = await api.inbox.adminBroadcast(broadcast); onToast(`Announcement sent to ${result.sent} players.`); setBroadcast({ title: "", message: "", gifUrl: "" }); } catch (err) { onToast(err instanceof Error ? err.message : "Unable to send announcement"); } finally { setSendingBroadcast(false); } }} className="rounded-lg bg-amber-400 px-4 py-2.5 font-black text-black disabled:opacity-50">{sendingBroadcast ? "Sending…" : "Send to all players"}</button>
          <p className="text-[11px] text-zinc-500">Sent announcements are not reward claims; they appear in each player's Inbox. GIFs are displayed inline and do not autoplay audio.</p>
        </div>
      )}
    </div>
  );
};
