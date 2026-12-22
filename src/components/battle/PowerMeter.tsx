import React from "react";
import { Zap } from "lucide-react";
import type { CardSpecialAbility } from "../../types/game";

interface PowerMeterProps {
  power: number;
  ability?: CardSpecialAbility;
  currentRound: number;
  cooldownUntilRound?: number;
  armed: boolean;
  disabled?: boolean;
  onToggleArm: () => void;
}

const CATEGORY_LABEL: Record<CardSpecialAbility["category"], string> = {
  power_strike: "Power Strike",
  critical_strike: "Critical Strike",
  stat_disruption: "Stat Disruption",
  comeback: "Comeback",
  shield_breaker: "Shield Breaker",
};

export const PowerMeter: React.FC<PowerMeterProps> = ({
  power,
  ability,
  currentRound,
  cooldownUntilRound = 0,
  armed,
  disabled = false,
  onToggleArm,
}) => {
  if (!ability || !ability.enabled || !ability.name) {
    return null;
  }

  const required = Math.max(50, Math.min(100, ability.powerRequired ?? 100));
  const clampedPower = Math.max(0, Math.min(100, Math.round(power)));
  const pct = Math.min(100, Math.round((clampedPower / required) * 100));
  const onCooldown = cooldownUntilRound > currentRound;
  const ready = clampedPower >= required && !onCooldown;

  return (
    <div
      className={`border px-3 py-2 transition-colors ${
        armed && ready
          ? "border-fuchsia-400 bg-fuchsia-950/50"
          : ready
          ? "border-amber-400 bg-amber-950/35"
          : "border-white/15 bg-black/45"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Zap
              size={13}
              className={ready ? "text-amber-300" : "text-zinc-400"}
            />
            <span className="truncate text-[11px] font-black uppercase tracking-wider text-white">
              {ability.name}
            </span>
            <span className="rounded-sm bg-white/10 px-1.5 py-0.5 text-[9px] font-bold uppercase text-zinc-300">
              {CATEGORY_LABEL[ability.category] ?? "Special"}
            </span>
          </div>
          {ability.description && (
            <p className="mt-0.5 truncate text-[10px] text-zinc-300/80">
              {ability.description}
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={!ready || disabled}
          onClick={onToggleArm}
          className={`shrink-0 px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider transition cursor-pointer disabled:cursor-not-allowed ${
            armed && ready
              ? "bg-fuchsia-500 text-white"
              : ready
              ? "bg-amber-400 text-black hover:bg-amber-300"
              : "bg-white/10 text-zinc-400"
          }`}
        >
          {onCooldown
            ? `CD ${cooldownUntilRound - currentRound}R`
            : armed && ready
            ? "Power Armed"
            : ready
            ? "Activate Power"
            : `${clampedPower}/${required}%`}
        </button>
      </div>

      <div className="mt-2 h-1.5 w-full overflow-hidden bg-white/10">
        <div
          className={`h-full transition-all duration-300 ${
            armed && ready
              ? "bg-fuchsia-400"
              : ready
              ? "bg-amber-400"
              : "bg-sky-400"
          }`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
