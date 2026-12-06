import React from "react";
import { Check, Gift } from "lucide-react";
import { DailyReward } from "../types/game";

interface DailyRewardsProps {
  rewards: DailyReward[];
  onClaimReward: (day: number) => void;
}

const REWARD_ICON_BY_DAY: Record<number, { src: string; amount: string }> = {
  1: { src: "/assets/hud/icon-coin.png", amount: "500" },
  2: { src: "/assets/hud/icon-gem.png", amount: "50" },
  3: { src: "/assets/hud/icon-coin.png", amount: "1,000" },
  4: { src: "/assets/hud/icon-energy.png", amount: "120" },
  5: { src: "/assets/hud/icon-gem.png", amount: "100" },
  6: { src: "/assets/hud/icon-cash.png", amount: "5,000" },
  7: { src: "/assets/hud/icon-coin.png", amount: "2,500" },
};

export const DailyRewards: React.FC<DailyRewardsProps> = ({
  rewards,
  onClaimReward,
}) => {
  return (
    <aside
      aria-label="Daily Rewards"
      className="hidden md:flex w-[212px] shrink-0 flex-col rounded-2xl border-2 border-[#6e4f3e] bg-[#211411]/95 p-3 shadow-[0_6px_18px_rgba(0,0,0,0.45)] z-20"
    >
      <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-[#4a352a]">
        <div className="flex items-center gap-1.5 text-xs font-bold text-[#f5efe6]">
          <Gift className="w-4 h-4 text-[#d4a548]" />
          <span>Daily Rewards</span>
        </div>
        <span className="text-[11px] text-[#c9a96e]">→</span>
      </div>

      <div className="flex flex-col gap-1.5">
        {rewards.map((r) => {
          const isCurrent = Boolean(r.current && !r.claimed);
          const isDay7 = r.day === 7 && !r.claimed;
          const rewardMeta = REWARD_ICON_BY_DAY[r.day] ?? {
            src: "/assets/hud/icon-coin.png",
            amount: "250",
          };

          return (
            <button
              key={r.day}
              type="button"
              disabled={!isCurrent}
              onClick={() => isCurrent && onClaimReward(r.day)}
              className={`w-full px-2.5 py-1.5 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors ${
                r.claimed
                  ? "border-[#3c2b24] bg-[#19100d] text-[#9e8e82] cursor-default"
                  : isCurrent
                  ? "border-[#c45272] bg-[#4a1d2b] text-[#fff5f7] cursor-pointer hover:bg-[#592334]"
                  : isDay7
                  ? "border-[#c9a96e] bg-[#362514] text-[#f5d590] cursor-default"
                  : "border-[#453128] bg-[#291b16] text-[#d4c7bc] cursor-default"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {r.claimed ? (
                  <Check className="w-3.5 h-3.5 text-[#58a85c] shrink-0" strokeWidth={2.5} />
                ) : (
                  <Gift
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isCurrent
                        ? "text-[#f29eb8]"
                        : isDay7
                        ? "text-[#e3b964]"
                        : "text-[#9c8a7c]"
                    }`}
                  />
                )}
                <span className="font-semibold truncate">{r.label}</span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <img
                  src={rewardMeta.src}
                  alt=""
                  draggable={false}
                  className="w-4 h-4 object-contain"
                />
                <span className="text-[11px] font-bold tabular-nums">
                  {rewardMeta.amount}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
