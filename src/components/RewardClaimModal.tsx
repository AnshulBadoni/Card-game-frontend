import React, { useEffect } from "react";
import { Check, Sparkles, X } from "lucide-react";

export interface ClaimedRewardPayload {
  title: string;
  subtitle?: string;
  gold?: number;
  shards?: number;
  exp?: number;
}

interface RewardClaimModalProps {
  reward: ClaimedRewardPayload | null;
  onClose: () => void;
}

export const RewardClaimModal: React.FC<RewardClaimModalProps> = ({
  reward,
  onClose,
}) => {
  useEffect(() => {
    if (!reward) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [reward, onClose]);

  if (!reward) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={reward.title}
      onClick={onClose}
      className="keep-card-dark fixed inset-0 z-[110] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md animate-[bentoFadeUp_220ms_ease-out]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-sm border border-[#F3C552]/50 bg-[#12141A] p-6 text-center text-white shadow-2xl [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 grid h-8 w-8 place-items-center border border-[#252830] bg-[#181B22] text-zinc-400 hover:text-white cursor-pointer"
        >
          <X size={14} />
        </button>

        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-[#F3C552]/50 bg-[#30240C] text-[#F3C552]">
          <Sparkles size={28} />
        </div>

        <div className="mt-3 text-[10px] font-black uppercase tracking-[0.22em] text-[#F3C552]">
          Reward Claimed
        </div>
        <h3
          style={{ color: "#FFFFFF" }}
          className="mt-1 font-display text-2xl font-black italic uppercase tracking-tight"
        >
          {reward.title}
        </h3>
        {reward.subtitle && (
          <p className="mt-1 text-xs text-zinc-400">{reward.subtitle}</p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {Boolean(reward.gold) && (
            <div className="flex items-center justify-center gap-2.5 border border-[#F3C552]/35 bg-[#1A160B] px-3.5 py-3">
              <img
                src="/assets/icons/gold.png"
                alt=""
                className="h-7 w-7 object-contain"
              />
              <div className="text-left">
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/80">
                  Gold
                </div>
                <div className="font-display text-lg font-black tabular-nums text-[#F3C552]">
                  +{reward.gold?.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {Boolean(reward.shards) && (
            <div className="flex items-center justify-center gap-2.5 border border-fuchsia-400/35 bg-[#1D1224] px-3.5 py-3">
              <img
                src="/assets/icons/diamond.png"
                alt=""
                className="h-7 w-7 object-contain"
              />
              <div className="text-left">
                <div className="text-[10px] font-bold uppercase tracking-wider text-fuchsia-300/80">
                  Shards
                </div>
                <div className="font-display text-lg font-black tabular-nums text-fuchsia-300">
                  +{reward.shards?.toLocaleString()}
                </div>
              </div>
            </div>
          )}

          {Boolean(reward.exp) && (
            <div className="flex items-center justify-center gap-2.5 border border-sky-400/35 bg-[#0F1B2B] px-3.5 py-3 sm:col-span-2">
              <img
                src="/assets/icons/exp-icon.jpg"
                alt=""
                className="h-7 w-7 rounded-full object-cover"
              />
              <div className="text-left">
                <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300/80">
                  Experience
                </div>
                <div className="font-display text-lg font-black tabular-nums text-sky-300">
                  +{reward.exp?.toLocaleString()} EXP
                </div>
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 bg-[#F3C552] text-xs font-black uppercase tracking-wider text-[#1A1200] hover:brightness-110 cursor-pointer [clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]"
        >
          <Check size={15} strokeWidth={3} />
          <span>Collect</span>
        </button>
      </div>
    </div>
  );
};
