import React, { useCallback, useEffect, useState } from "react";
import { BookOpen, Save, Shield, Swords, Users } from "lucide-react";
import { GangStoryStudio } from "./GangStoryStudio";
import { api } from "../../api/client";
import type { GangDeckCard, GangEnemyDef, GangStageDef } from "../../gang/types";

interface GangAdminStudioProps {
  onToast: (msg: string) => void;
}

export const GangAdminStudio: React.FC<GangAdminStudioProps> = ({ onToast }) => {
  const [subTab, setSubTab] = useState<"stages" | "enemies" | "cards" | "stories">("stages");
  const [loading, setLoading] = useState(true);
  const [stages, setStages] = useState<GangStageDef[]>([]);
  const [enemies, setEnemies] = useState<GangEnemyDef[]>([]);
  const [cardConfigs, setCardConfigs] = useState<
    (GangDeckCard & { movementBehavior?: string })[]
  >([]);
  const [abilities, setAbilities] = useState<
    Record<string, { id: string; name: string; description: string; energyCost: number; cooldown: number }>
  >({});

  const [selectedStageId, setSelectedStageId] = useState<string>("");
  const [selectedEnemyId, setSelectedEnemyId] = useState<string>("");
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.gang.adminOverview();
      setStages(res.stages);
      setEnemies(res.enemies);
      setCardConfigs(res.cardConfigs);
      setAbilities(res.abilities);
      if (res.stages[0] && !selectedStageId) setSelectedStageId(res.stages[0].stageId);
      if (res.enemies[0] && !selectedEnemyId) setSelectedEnemyId(res.enemies[0].enemyId);
      if (res.cardConfigs[0] && !selectedCardId) setSelectedCardId(res.cardConfigs[0].cardId);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load Gang Mode admin data");
    } finally {
      setLoading(false);
    }
  }, [onToast, selectedStageId, selectedEnemyId, selectedCardId]);

  useEffect(() => {
    void load();
  }, [load]);

  const stage = stages.find((s) => s.stageId === selectedStageId);
  const enemy = enemies.find((e) => e.enemyId === selectedEnemyId);
  const cardCfg = cardConfigs.find((c) => c.cardId === selectedCardId);

  const updateStageField = <K extends keyof GangStageDef>(key: K, val: GangStageDef[K]) => {
    setStages((prev) =>
      prev.map((s) => (s.stageId === selectedStageId ? { ...s, [key]: val } : s))
    );
  };

  const updateEnemyField = <K extends keyof GangEnemyDef>(key: K, val: GangEnemyDef[K]) => {
    setEnemies((prev) =>
      prev.map((e) => (e.enemyId === selectedEnemyId ? { ...e, [key]: val } : e))
    );
  };

  const updateCardField = (key: string, val: unknown) => {
    setCardConfigs((prev) =>
      prev.map((c) => (c.cardId === selectedCardId ? { ...c, [key]: val } : c))
    );
  };

  const saveStage = async () => {
    if (!stage) return;
    if (stage.baseMaxHp <= 0 || stage.startingEnergy < 20) {
      onToast("Base HP must be > 0 and starting energy >= 20.");
      return;
    }
    setSaving(true);
    try {
      await api.gang.adminSaveStage(stage.stageId, stage);
      onToast(`Saved stage "${stage.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save stage");
    } finally {
      setSaving(false);
    }
  };

  const saveEnemy = async () => {
    if (!enemy) return;
    if (enemy.maxHp <= 0 || enemy.moveSpeed <= 0) {
      onToast("Enemy HP and speed must be positive.");
      return;
    }
    setSaving(true);
    try {
      await api.gang.adminSaveEnemy(enemy.enemyId, enemy);
      onToast(`Saved enemy "${enemy.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save enemy");
    } finally {
      setSaving(false);
    }
  };

  const saveCardConfig = async () => {
    if (!cardCfg) return;
    if (cardCfg.deploymentCost < 10 || cardCfg.maxHp < 20) {
      onToast("Deployment cost >= 10 and HP >= 20 required.");
      return;
    }
    setSaving(true);
    try {
      await api.gang.adminSaveCardConfig(cardCfg.cardId, {
        category: cardCfg.category,
        deploymentCost: Number(cardCfg.deploymentCost),
        deployCooldown: Number(cardCfg.deployCooldown),
        maxHp: Number(cardCfg.maxHp),
        damage: Number(cardCfg.damage),
        attackSpeed: Number(cardCfg.attackSpeed),
        attackRange: Number(cardCfg.attackRange),
        movementBehavior: cardCfg.movementBehavior ?? "stationary",
        targetingBehavior: cardCfg.targetingBehavior,
        abilityId: cardCfg.abilityId,
        abilityCooldown: Number(cardCfg.abilityCooldown),
        abilityCost: Number(cardCfg.abilityCost),
        animations: cardCfg.animations,
      });
      onToast(`Saved Gang config for "${cardCfg.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save card config");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="p-6 text-sm text-zinc-400">Loading Gang Mode Studio...</div>;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h2 className="text-lg font-black uppercase tracking-wider text-white">
            Gang Mode Studio
          </h2>
          <p className="text-xs text-zinc-400">
            Configure stages, wave schedules, enemy archetypes, and per-card lane defense combat stats.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab("stages")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === "stages" ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300"
            }`}
          >
            <Shield className="w-3.5 h-3.5" /> Stages ({stages.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("enemies")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === "enemies" ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300"
            }`}
          >
            <Swords className="w-3.5 h-3.5" /> Enemies ({enemies.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("cards")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === "cards" ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300"
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Card Stats ({cardConfigs.length})
          </button>
          <button
            type="button"
            onClick={() => setSubTab("stories")}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
              subTab === "stories" ? "bg-amber-400 text-black" : "bg-white/5 text-zinc-300"
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" /> Battle Stories
          </button>
        </div>
      </div>

      {subTab === "stages" && stage && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {stages.map((s) => (
              <button
                key={s.stageId}
                type="button"
                onClick={() => setSelectedStageId(s.stageId)}
                className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                  s.stageId === selectedStageId
                    ? "bg-amber-400/15 border-amber-400"
                    : "bg-[#121622] border-white/10 hover:border-white/25"
                }`}
              >
                <div className="text-[10px] font-bold uppercase text-amber-400">{s.areaName}</div>
                <div className="text-sm font-bold text-white">{s.name}</div>
                <div className="text-[11px] text-zinc-400">
                  {s.waves.length} Waves · {s.firstClearReward.coins}G First Clear
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="text-zinc-400">Stage Name</span>
                <input
                  value={stage.name}
                  onChange={(e) => updateStageField("name", e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Background Image URL</span>
                <input
                  value={stage.backgroundUrl}
                  onChange={(e) => updateStageField("backgroundUrl", e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Base Max HP</span>
                <input
                  type="number"
                  min={20}
                  value={stage.baseMaxHp}
                  onChange={(e) => updateStageField("baseMaxHp", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Starting Energy</span>
                <input
                  type="number"
                  min={20}
                  value={stage.startingEnergy}
                  onChange={(e) => updateStageField("startingEnergy", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">First Clear Gold</span>
                <input
                  type="number"
                  min={0}
                  value={stage.firstClearReward.coins}
                  onChange={(e) =>
                    updateStageField("firstClearReward", {
                      ...stage.firstClearReward,
                      coins: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Repeat Clear Gold</span>
                <input
                  type="number"
                  min={0}
                  value={stage.repeatReward.coins}
                  onChange={(e) =>
                    updateStageField("repeatReward", {
                      ...stage.repeatReward,
                      coins: Number(e.target.value),
                    })
                  }
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
            </div>

            <div className="border-t border-white/10 pt-3">
              <div className="font-bold text-white mb-2">Waves ({stage.waves.length})</div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {stage.waves.map((w, idx) => (
                  <div key={w.waveNumber} className="rounded-lg bg-black/35 border border-white/10 p-2">
                    <div className="font-bold text-amber-300">W{w.waveNumber}</div>
                    <div className="text-[10px] text-zinc-400 truncate">{w.title}</div>
                    <div className="text-[10px] text-zinc-300 mt-1">
                      Spawns: {w.spawns.length}
                    </div>
                    <input
                      type="number"
                      step="0.05"
                      min={0.5}
                      value={w.difficultyMultiplier}
                      onChange={(e) => {
                        const next = [...stage.waves];
                        next[idx] = { ...w, difficultyMultiplier: Number(e.target.value) };
                        updateStageField("waves", next);
                      }}
                      className="mt-1 w-full rounded bg-black/50 border border-white/10 px-1.5 py-0.5 text-[11px] text-white"
                    />
                  </div>
                ))}
              </div>
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void saveStage()}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Stage"}
            </button>
          </div>
        </div>
      )}

      {subTab === "enemies" && enemy && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-2">
            {enemies.map((e) => (
              <button
                key={e.enemyId}
                type="button"
                onClick={() => setSelectedEnemyId(e.enemyId)}
                className={`w-full rounded-xl border p-3 text-left transition cursor-pointer ${
                  e.enemyId === selectedEnemyId
                    ? "bg-amber-400/15 border-amber-400"
                    : "bg-[#121622] border-white/10"
                }`}
              >
                <div className="text-sm font-bold text-white">{e.name}</div>
                <div className="text-[11px] text-zinc-400">
                  HP {e.maxHp} · DMG {e.damage} · SPD {e.moveSpeed}
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-zinc-400">Name</span>
                <input
                  value={enemy.name}
                  onChange={(e) => updateEnemyField("name", e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Max HP</span>
                <input
                  type="number"
                  min={10}
                  value={enemy.maxHp}
                  onChange={(e) => updateEnemyField("maxHp", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Damage</span>
                <input
                  type="number"
                  min={0}
                  value={enemy.damage}
                  onChange={(e) => updateEnemyField("damage", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Move Speed (cols/s)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0.05}
                  value={enemy.moveSpeed}
                  onChange={(e) => updateEnemyField("moveSpeed", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Armor (0..0.8)</span>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={0.8}
                  value={enemy.armor}
                  onChange={(e) => updateEnemyField("armor", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Walk GIF URL</span>
                <input
                  value={enemy.animations.walk}
                  onChange={(e) =>
                    updateEnemyField("animations", { ...enemy.animations, walk: e.target.value })
                  }
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveEnemy()}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Enemy"}
            </button>
          </div>
        </div>
      )}

      {subTab === "cards" && cardCfg && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-4 space-y-2 max-h-[520px] overflow-y-auto pr-1">
            {cardConfigs.map((c) => (
              <button
                key={c.cardId}
                type="button"
                onClick={() => setSelectedCardId(c.cardId)}
                className={`w-full rounded-xl border p-2.5 flex items-center gap-2.5 text-left transition cursor-pointer ${
                  c.cardId === selectedCardId
                    ? "bg-amber-400/15 border-amber-400"
                    : "bg-[#121622] border-white/10"
                }`}
              >
                <img
                  src={c.portraitUrl}
                  alt={c.name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-11 rounded object-cover object-top shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{c.name}</div>
                  <div className="text-[10px] text-zinc-400">
                    {c.category} · {c.deploymentCost}E · {c.damage} DMG
                  </div>
                </div>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 rounded-xl bg-[#121622] border border-white/10 p-4 space-y-4 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="text-zinc-400">Category</span>
                <select
                  value={cardCfg.category}
                  onChange={(e) => updateCardField("category", e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                >
                  <option value="Attacker">Attacker</option>
                  <option value="Tank">Tank</option>
                  <option value="Support">Support</option>
                  <option value="Control">Control</option>
                  <option value="Specialist">Specialist</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Deploy Cost (Energy)</span>
                <input
                  type="number"
                  min={10}
                  value={cardCfg.deploymentCost}
                  onChange={(e) => updateCardField("deploymentCost", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Max HP</span>
                <input
                  type="number"
                  min={20}
                  value={cardCfg.maxHp}
                  onChange={(e) => updateCardField("maxHp", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Damage</span>
                <input
                  type="number"
                  min={0}
                  value={cardCfg.damage}
                  onChange={(e) => updateCardField("damage", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Attack Range (cols)</span>
                <input
                  type="number"
                  step="0.5"
                  min={0.5}
                  max={9}
                  value={cardCfg.attackRange}
                  onChange={(e) => updateCardField("attackRange", Number(e.target.value))}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                />
              </label>
              <label className="space-y-1">
                <span className="text-zinc-400">Special Ability</span>
                <select
                  value={cardCfg.abilityId}
                  onChange={(e) => updateCardField("abilityId", e.target.value)}
                  className="w-full rounded-lg bg-black/40 border border-white/10 px-3 py-2 text-white"
                >
                  {Object.values(abilities).map((ab) => (
                    <option key={ab.id} value={ab.id}>
                      {ab.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={() => void saveCardConfig()}
              className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs uppercase flex items-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" /> {saving ? "Saving..." : "Save Card Config"}
            </button>
          </div>
        </div>
      )}
      {subTab === "stories" && <GangStoryStudio stages={stages} onToast={onToast} />}
    </div>
  );
};
