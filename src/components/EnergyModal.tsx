import React, { useCallback, useEffect, useState } from "react";
import { Clock, Coins, X, Zap } from "lucide-react";
import { api } from "../api/client";
import type { UserProfile } from "../types/game";

interface EnergyModalProps {
  user: UserProfile;
  onUserUpdated: (user: UserProfile, toastMsg?: string) => void;
  onClose: () => void;
}

export const EnergyModal: React.FC<EnergyModalProps> = ({
  user,
  onUserUpdated,
  onClose,
}) => {
  const [loading, setLoading] = useState(true);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [bundles, setBundles] = useState<
    { id: string; energy: number; goldCost: number; enabled: boolean }[]
  >([]);
  const [liveUser, setLiveUser] = useState<UserProfile>(user);
  const [progressionInfo, setProgressionInfo] = useState<{
    highestBotRank: string;
    highestRarity: string;
    maxCardLevel: number;
    nextLevelExpRemaining: number;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.progression.getSummary();
      setLiveUser(res.user);
      setBundles(res.energyBundles);
      setProgressionInfo(res.progression);
      onUserUpdated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Energy info");
    } finally {
      setLoading(false);
    }
  }, [onUserUpdated]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleBuy = async (bundleId: string) => {
    setBuyingId(bundleId);
    setError(null);
    try {
      const key = `ebuy-${bundleId}-${Date.now()}`;
      const res = await api.progression.buyEnergy(bundleId, key);
      setLiveUser(res.user);
      onUserUpdated(
        res.user,
        `Purchased +${res.purchasedEnergy} Energy for ${res.goldSpent}G!`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Purchase failed");
    } finally {
      setBuyingId(null);
    }
  };

  const energy = liveUser.energy ?? 100;
  const maxEnergy = liveUser.maxEnergy ?? 100;
  const regenSec = liveUser.nextRegenInSeconds ?? 0;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#2c303a] bg-[#15171c] p-5 space-y-4 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#252830] pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-amber-400" />
            <h2 className="font-display text-lg font-black text-white">
              Account Energy &amp; Progression
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Energy & Gold Summary */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl bg-black/35 border border-white/10 p-3">
            <div className="text-zinc-400">Energy</div>
            <div className="text-lg font-black text-amber-300 tabular-nums">
              {energy} / {maxEnergy}
            </div>
            <div className="mt-1 flex items-center gap-1 text-[10px] text-zinc-400">
              <Clock className="w-3 h-3" />
              {energy >= maxEnergy
                ? "At maximum capacity"
                : `Next +1 in ${Math.floor(regenSec / 60)}m ${regenSec % 60}s`}
            </div>
          </div>
          <div className="rounded-xl bg-black/35 border border-white/10 p-3">
            <div className="text-zinc-400">Gold Balance</div>
            <div className="text-lg font-black text-white tabular-nums flex items-center gap-1">
              <Coins className="w-4 h-4 text-amber-400" />
              {liveUser.coins.toLocaleString()}G
            </div>
            {progressionInfo && (
              <div className="mt-1 text-[10px] text-zinc-400">
                {progressionInfo.nextLevelExpRemaining} EXP to Lv.{liveUser.level + 1}
              </div>
            )}
          </div>
        </div>

        {progressionInfo && (
          <div className="rounded-xl bg-black/25 border border-white/10 px-3 py-2 text-[11px] text-zinc-300 flex flex-wrap gap-x-4 gap-y-1">
            <span>
              Bot Rank: <strong className="text-white">{progressionInfo.highestBotRank}</strong>
            </span>
            <span>
              Market Rarity: <strong className="text-amber-300">{progressionInfo.highestRarity}</strong>
            </span>
            <span>
              Max Card Lv: <strong className="text-emerald-300">{progressionInfo.maxCardLevel}</strong>
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 px-3 py-2 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Energy Bundles */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Buy Energy (1 Energy = 50 Gold)
          </div>
          {loading ? (
            <div className="text-xs text-zinc-400 py-4 text-center">Loading bundles...</div>
          ) : (
            bundles.map((b) => {
              const exceedsCap = energy + b.energy > maxEnergy;
              const cannotAfford = liveUser.coins < b.goldCost;
              const disabled = exceedsCap || cannotAfford || buyingId === b.id;

              return (
                <div
                  key={b.id}
                  className="flex items-center justify-between rounded-xl bg-black/35 border border-white/10 px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="px-2 py-1 rounded-lg bg-amber-400/20 text-amber-300 font-black text-xs tabular-nums">
                      +{b.energy} Energy
                    </span>
                    <span className="text-xs font-bold text-zinc-300 tabular-nums">
                      {b.goldCost.toLocaleString()} Gold
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => void handleBuy(b.id)}
                    className="px-3.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-black font-black text-xs uppercase cursor-pointer"
                  >
                    {buyingId === b.id
                      ? "Buying..."
                      : exceedsCap
                      ? "Near Cap"
                      : cannotAfford
                      ? "Low Gold"
                      : "Buy"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
