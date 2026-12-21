
import React, { useRef, useState } from "react";
import { ChevronUp, Heart, Lock, Skull } from "lucide-react";
import { Performer, PerformerAttributes, Rarity } from "../types/game";
import { CardInspect3DModal } from "./CardInspect3DModal";
import { CountryFlag } from "../utils/countryFlag";

export const RARITY_CARD_STYLES: Record<
  Rarity,
  { borderGradient: string; swatch: string; label: string }
> = {
  Legendary: {
    borderGradient: "from-[#a5f3fc] via-[#38bdf8] to-[#1d4ed8]",
    swatch: "bg-[#38bdf8]",
    label: "Legendary (Diamond)",
  },
  Epic: {
    borderGradient: "from-[#fef08a] via-[#eab308] to-[#92400e]",
    swatch: "bg-[#eab308]",
    label: "Epic (Gold)",
  },
  Rare: {
    borderGradient: "from-[#f8fafc] via-[#94a3b8] to-[#475569]",
    swatch: "bg-[#cbd5e1]",
    label: "Rare (Silver)",
  },
  Common: {
    borderGradient: "from-[#fdba74] via-[#b4693c] to-[#7c2d12]",
    swatch: "bg-[#b4693c]",
    label: "Common (Bronze)",
  },
};

/** Rarity colors used for rating and rarity identity */
const RARITY_PRINT_COLORS: Record<
  Rarity,
  { ink: string }
> = {
  Legendary: { ink: "#7dd3fc" },
  Epic: { ink: "#facc15" },
  Rare: { ink: "#cbd5e1" },
  Common: { ink: "#d6a17b" },
};

const STAT_LIST: { key: keyof PerformerAttributes; label: string }[] = [
  { key: "face", label: "FACE" },
  { key: "ass", label: "ASS" },
  { key: "kink", label: "KINK" },
  { key: "breasts", label: "BUST" },
  { key: "nasty", label: "NASTY" },
  { key: "pop", label: "POP" },
];

interface GameCardProps {
  card: Performer;
  selected?: boolean;
  hp?: number;
  maxHp?: number;
  destroyed?: boolean;
  cooldownTurns?: number;
  usedAttributes?: (keyof PerformerAttributes)[];
  allowedAttribute?: keyof PerformerAttributes | null;
  interactiveStats?: boolean;
  alwaysShowStats?: boolean;
  disableHoldInspect?: boolean;
  disabled?: boolean;
  locked?: boolean;
  onClick?: () => void;
  onSelectStat?: (attr: keyof PerformerAttributes) => void;
  className?: string;
}

export const GameCard: React.FC<GameCardProps> = ({
  card,
  selected = false,
  hp,
  maxHp,
  destroyed = false,
  cooldownTurns = 0,
  usedAttributes = [],
  allowedAttribute = null,
  interactiveStats = false,
  alwaysShowStats = false,
  disableHoldInspect = false,
  disabled = false,
  locked = false,
  onClick,
  onSelectStat,
  className = "",
}) => {
  const [statsExpanded, setStatsExpanded] = useState(false);
  const [inspectOpen, setInspectOpen] = useState(false);
  const holdTimerRef = useRef<number | null>(null);
  const didHoldRef = useRef(false);
  const showStats = interactiveStats || alwaysShowStats || statsExpanded;
  const colors = RARITY_PRINT_COLORS[card.rarity];
  const cardLevel = card.cardLevel ?? 1;
  const stars = card.stars ?? 1;
  const isUpgraded = cardLevel > 1 || stars > 1;
  const isMaxed =
    stars >= 5 ||
    (typeof card.maxCardLevel === "number" && card.maxCardLevel > 1 && cardLevel >= card.maxCardLevel);
  const evoTier = isMaxed
    ? 4
    : cardLevel >= 5 || stars >= 3
    ? 3
    : isUpgraded
    ? 2
    : 1;

  const displayHp =
    hp !== undefined && maxHp !== undefined
      ? `${hp}/${maxHp}`
      : `${card.hearts}/${card.maxHearts}`;

  return (
    <div
      className={`
        isolate relative mx-auto
        w-72 min-w-44 max-w-72
        h-108 min-h-64 max-h-108
        shrink-0 grow-0
        overflow-hidden rounded-lg border
        bg-[#101114]
        shadow-[0_4px_12px_rgba(0,0,0,0.4)]
        ${
          selected
            ? "border-[#9ca3af]"
            : evoTier === 4
            ? "border-amber-300 ring-2 ring-inset ring-amber-300/70 shadow-[0_0_26px_rgba(250,204,21,0.42)]"
            : evoTier === 3
            ? "border-cyan-400/90 ring-2 ring-inset ring-cyan-400/45 shadow-[0_0_24px_rgba(34,211,238,0.35)]"
            : evoTier === 2
            ? "border-amber-400/85 ring-1 ring-inset ring-amber-400/30 shadow-[0_0_18px_rgba(251,191,36,0.22)]"
            : "border-[#292a30]"
        }
        ${
          destroyed
            ? "opacity-[0.45]"
            : cooldownTurns > 0
              ? "opacity-75"
              : ""
        }
        ${className}
      `}
    >
      {/* Card click target */}
      {onClick && (
        <button
          type="button"
          onPointerDown={() => {
            if (disableHoldInspect || interactiveStats || locked) return;
            didHoldRef.current = false;
            if (holdTimerRef.current) window.clearTimeout(holdTimerRef.current);
            holdTimerRef.current = window.setTimeout(() => {
              didHoldRef.current = true;
              setInspectOpen(true);
            }, 260);
          }}
          onPointerUp={() => {
            if (holdTimerRef.current) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
          }}
          onPointerCancel={() => {
            if (holdTimerRef.current) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
          }}
          onPointerMove={(e) => {
            if (holdTimerRef.current && (Math.abs(e.movementX) > 4 || Math.abs(e.movementY) > 4)) {
              window.clearTimeout(holdTimerRef.current);
              holdTimerRef.current = null;
            }
          }}
          onClick={() => {
            if (didHoldRef.current) {
              didHoldRef.current = false;
              return;
            }
            onClick();
          }}
          aria-label={card.name}
          title={card.name}
          className="
            absolute inset-0 z-10 cursor-pointer
            rounded-[7px] bg-transparent
            focus-visible:outline-none
            focus-visible:ring-1
            focus-visible:ring-inset
            focus-visible:ring-[#999999]
          "
        />
      )}

      {/* Card face */}
      <div
        className={`
          pointer-events-none absolute inset-y-[3px] left-[5px] right-[3px]
          flex flex-col overflow-hidden rounded-[5px]
          border border-[#292a30]
          bg-[#17181c]
          ${locked ? "grayscale opacity-60" : ""}
        `}
      >
        {/* Portrait */}
        <div className="relative min-h-0 flex-1 overflow-hidden bg-[#101114]">
          <img
            src={card.portraitUrl}
            alt={card.name}
            referrerPolicy="no-referrer"
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover object-top"
          />

          {evoTier >= 2 && !locked && (
            <div
              aria-hidden="true"
              style={{
                background:
                  evoTier === 4
                    ? "linear-gradient(120deg, transparent 15%, rgba(250,204,21,0.32) 32%, rgba(34,211,238,0.28) 48%, rgba(236,72,153,0.28) 64%, transparent 82%)"
                    : evoTier === 3
                    ? "linear-gradient(115deg, transparent 22%, rgba(34,211,238,0.22) 38%, rgba(250,204,21,0.22) 50%, rgba(168,85,247,0.2) 62%, transparent 78%)"
                    : "linear-gradient(115deg, transparent 28%, rgba(250,204,21,0.18) 48%, rgba(255,255,255,0.16) 54%, transparent 72%)",
              }}
              className="pointer-events-none absolute inset-0 z-[5] mix-blend-screen"
            />
          )}

          {locked && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-white/25 bg-[#101114]/90 text-white shadow-lg">
                <Lock className="h-5 w-5" />
              </span>
            </div>
          )}

          {/* Overall rating — number color reflects upgrade & max level */}
          <div
            className="
              absolute left-2 top-2
              flex min-w-[32px] flex-col items-center
              rounded-[4px] border border-[#3b3c42]
              bg-[#15161a]/95 px-1.5 py-1
            "
          >
            <span
              className="
                font-display text-[20px] font-black
                leading-none tracking-tight tabular-nums
              "
              style={{
                color: isMaxed
                  ? "#f472b6"
                  : isUpgraded
                  ? evoTier >= 3
                    ? "#22d3ee"
                    : "#34d399"
                  : colors.ink,
              }}
            >
              {card.overall}
            </span>

            <span
              className="
                mt-0.5 text-[6px] font-bold uppercase
                leading-none tracking-[0.14em]
                text-[#92949c]
              "
            >
              OVR
            </span>
          </div>

          {/* Health */}
          <div
            className="
              absolute right-2 top-2
              flex items-center gap-1
              rounded-[4px] border border-[#3b3c42]
              bg-[#15161a]/95 px-1.5 py-1 text-[#eeeeef]
            "
          >
            <Heart className="h-3 w-3 shrink-0 fill-[#c97676] text-[#c97676]" />

            <span className="text-[10px] font-bold leading-none tabular-nums">
              {displayHp}
            </span>
          </div>

          {/* Stars centered at bottom of portrait (transparent, no dark pill) */}
          <div
            className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 z-10 flex items-center gap-0.5 text-[11px] leading-none tracking-tight drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)]"
            aria-label={`${stars} stars`}
          >
            {Array.from({ length: Math.min(5, Math.max(1, stars)) }, (_, idx) => (
              <span key={idx} className={isMaxed ? "text-fuchsia-300" : "text-amber-400"}>
                ★
              </span>
            ))}
          </div>

          {card.cardType && card.cardType !== "UNCLASSIFIED" && (
            <div
              className={`absolute left-2 bottom-2 rounded-[4px] border px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider ${
                card.cardType === "CUMSLUT"
                  ? "border-fuchsia-400/50 bg-fuchsia-950/90 text-fuchsia-200"
                  : card.cardType === "MILF"
                  ? "border-emerald-400/40 bg-emerald-950/90 text-emerald-200"
                  : card.cardType === "BRAT"
                  ? "border-amber-400/40 bg-amber-950/90 text-amber-200"
                  : "border-rose-400/40 bg-rose-950/90 text-rose-200"
              }`}
            >
              {card.cardType}
            </div>
          )}
        </div>

        {/* Player name + collapsible stats drawer */}
        <div
          className="
            flex min-w-0 shrink-0 items-center justify-between
            gap-1.5 border-t border-[#292a30]
            bg-[#111216] pl-[5px] pr-2 py-1.5
          "
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <CountryFlag
              code={card.countryCode}
              className="h-3.5 w-5 shrink-0 rounded-[2px] object-cover"
            />

            <div
              className="
                min-w-0 truncate font-display
                text-[12px] font-extrabold uppercase
                leading-tight tracking-[0.025em]
                text-[#eeeeef] sm:text-[13px]
              "
            >
              {card.name}
            </div>
          </div>

          {!interactiveStats && !alwaysShowStats && !locked && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setStatsExpanded((v) => !v);
              }}
              aria-label={statsExpanded ? "Hide stats" : "Show stats"}
              className="pointer-events-auto relative z-20 inline-flex shrink-0 items-center gap-0.5 rounded bg-[#1e2027] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#b6b9c2] hover:bg-[#2a2d36] hover:text-white cursor-pointer"
            >
              <span>Stats</span>
              <ChevronUp
                className={`h-3 w-3 transition-transform duration-200 ${
                  statsExpanded ? "rotate-180" : ""
                }`}
              />
            </button>
          )}
        </div>

        {/* Stats — collapsed down by default when !interactiveStats so full image shows, slides up on click */}
        <div
          className={`grid shrink-0 grid-cols-2 gap-px bg-[#101114] pl-[5px] transition-all duration-200 ease-out overflow-hidden ${
            showStats ? "max-h-[140px] opacity-100" : "max-h-0 opacity-0"
          }`}
        >
          {STAT_LIST.map((st) => {
            const statVal = card.attributes[st.key] ?? 80;
            const statUsed = usedAttributes.includes(st.key);
            const wrongCounter =
              allowedAttribute !== null && allowedAttribute !== st.key;

            const statDisabled =
              disabled ||
              destroyed ||
              cooldownTurns > 0 ||
              statUsed ||
              wrongCounter;

            const cellClasses = `
              relative flex min-w-0 items-center
              justify-between gap-1 bg-[#1c1d21] py-1 px-2
            `;

            const content = (
              <>
                <span
                  className="
                    max-w-full truncate text-[8px]
                    font-semibold uppercase leading-none
                    tracking-[0.04em] text-[#92949c]
                  "
                >
                  {st.label}
                </span>

                <span className="
                  text-[14px] font-extrabold
                  leading-none tabular-nums text-[#eeeeef]
                ">
                  {statVal}
                </span>
              </>
            );

            if (interactiveStats && onSelectStat) {
              return (
                <button
                  key={st.key}
                  type="button"
                  disabled={statDisabled}
                  aria-label={`${st.label}: ${statVal}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectStat(st.key);
                  }}
                  className={`
                    ${cellClasses}
                    pointer-events-auto z-20 cursor-pointer
                    enabled:hover:bg-[#25262b]
                    focus-visible:outline-none
                    focus-visible:ring-1
                    focus-visible:ring-inset
                    focus-visible:ring-[#999999]
                    disabled:cursor-not-allowed
                    disabled:opacity-30
                    ${
                      statUsed || wrongCounter
                        ? "text-[#777980]"
                        : "text-[#eeeeef]"
                    }
                  `}
                >
                  {content}
                </button>
              );
            }

            return (
              <div
                key={st.key}
                className={`${cellClasses} text-[#eeeeef]`}
              >
                {content}
              </div>
            );
          })}
        </div>


        {/* Animated rarity fire footer */}
        <div
          className={`rarity-flames rarity-flames--${card.rarity.toLowerCase()}`}
        >
          <span className="rarity-flames__glow" aria-hidden="true" />
          <span className="rarity-flames__peaks" aria-hidden="true" />
          <span className="rarity-flames__ember" aria-hidden="true" />
          <span
            className="rarity-flames__label"
            style={{
              color: card.rarity === "Legendary" ? "#f5c6f0" : colors.ink,
              textShadow: "0 1px 4px #000, 0 0 8px rgba(0,0,0,0.9)",
            }}
          >
            {card.rarity}
          </span>
        </div>

        {/* Destroyed state */}
        {destroyed && (
          <div
            className="
              absolute inset-0 z-30
              flex flex-col items-center justify-center
              gap-2 bg-[#101114]/90
            "
          >
            <Skull className="h-7 w-7 text-[#d99a93]" />

            <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#e2aaa3]">
              Destroyed
            </span>
          </div>
        )}

        {/* Cooldown state */}
        {!destroyed && cooldownTurns > 0 && (
          <div
            className="
              absolute inset-0 z-30
              flex flex-col items-center justify-center
              gap-1.5 bg-[#101114]/90
            "
          >
            <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#d4c49f]">
              Cooldown
            </span>

            <span className="text-xl font-extrabold leading-none text-[#eee2c5] tabular-nums">
              {cooldownTurns}T
            </span>
          </div>
        )}
      </div>
      {!disableHoldInspect && (
        <CardInspect3DModal
          card={inspectOpen ? card : null}
          onClose={() => setInspectOpen(false)}
        />
      )}
    </div>
  );
};
