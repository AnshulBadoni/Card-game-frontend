import React from "react";
import { Performer, Rarity } from "../../types/game";

interface ShopCardProps {
  performer: Performer;
  mode: "buy" | "sell";
  isOwned: boolean;
  canAfford: boolean;
  onAction: (performer: Performer) => void;
}

const RARITY_ASSETS: Record<
  Rarity,
  {
    overlay: string;
    decor: string;
    accentColor: string;
    rimColor: string;
  }
> = {
  Common: {
    overlay: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/overlays/rarity_common.png",
    decor: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/decor/decor_rivets.png",
    accentColor: "#9ca3af",
    rimColor: "#4b5563",
  },
  Rare: {
    overlay: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/overlays/rarity_rare.png",
    decor: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/decor/decor_chevrons.png",
    accentColor: "#38bdf8",
    rimColor: "#0284c7",
  },
  Epic: {
    overlay: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/overlays/rarity_epic.png",
    decor: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/decor/decor_fins.png",
    accentColor: "#c084fc",
    rimColor: "#7e22ce",
  },
  Legendary: {
    overlay: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/overlays/rarity_mega.png",
    decor: "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/decor/decor_fins.png",
    accentColor: "#f5c451",
    rimColor: "#ca8a04",
  },
};

const CARD_BASE_URL =
  "/ArenaHeroCards_v1.0/ArenaHeroCards_v1.0/PNG/1000x1400/frame_layers/card_base.png";
const COIN_ICON = "/Cozy_Candy_Demo/64px/Currency/coin.png";
const HEART_ICON = "/Cozy_Candy_Demo/64px/Lives_and_Stars/heart.png";
const STAR_ICON = "/Cozy_Candy_Demo/64px/Lives_and_Stars/star.png";
const CONFIRM_ICON = "/Cozy_Candy_Demo/64px/Navigation/confirm.png";

export const ShopCard: React.FC<ShopCardProps> = ({
  performer,
  mode,
  isOwned,
  canAfford,
  onAction,
}) => {
  const assets = RARITY_ASSETS[performer.rarity];
  const sellPrice = Math.round(performer.price * 0.8);
  const stats = [
    { label: "FACE", value: performer.attributes.face },
    { label: "ASS", value: performer.attributes.ass },
    { label: "KINK", value: performer.attributes.kink },
    { label: "BUST", value: performer.attributes.breasts },
    { label: "NASTY", value: performer.attributes.nasty },
  ];

  return (
    <div className="flex flex-col gap-2.5 w-[224px] shrink-0 group">
      {/* ArenaHeroCards 5:7 Collectible Card */}
      <div className="relative w-full aspect-[5/7] rounded-xl overflow-hidden shadow-[0_12px_28px_rgba(0,0,0,0.55)] transition-transform duration-200 group-hover:-translate-y-1 select-none">
        {/* Layer 1: ArenaHeroCards dark card base */}
        <img
          src={CARD_BASE_URL}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />

        {/* Layer 2: Performer Portrait cropped cleanly inside the bracket art window */}
        <div
          className="absolute left-[5.4%] right-[5.4%] top-[3.8%] bottom-[22.8%] overflow-hidden rounded-lg bg-[#111318]"
          style={{
            boxShadow: `inset 0 0 0 2px ${assets.rimColor}`,
          }}
        >
          <img
            src={performer.portraitUrl}
            alt={performer.name}
            referrerPolicy="no-referrer"
            draggable={false}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />

          {/* Subtle bottom gradient for Name readability */}
          <div
            className="absolute inset-x-0 bottom-0 h-20 pointer-events-none"
            style={{
              background:
                "linear-gradient(to top, rgba(13,15,20,0.96) 15%, rgba(13,15,20,0.55) 60%, rgba(13,15,20,0) 100%)",
            }}
          />

          {/* Top-Left Overall Rating */}
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 border border-white/15 flex items-center gap-1">
            <img src={STAR_ICON} alt="" className="w-3.5 h-3.5 object-contain" />
            <span className="text-xs font-bold text-[#f5efe6] tabular-nums">
              {performer.overall}
            </span>
          </div>

          {/* Top-Right Hearts */}
          <div className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-black/70 border border-white/15 flex items-center gap-1">
            <img src={HEART_ICON} alt="" className="w-3.5 h-3.5 object-contain" />
            <span className="text-[10px] font-semibold text-[#f5efe6] tabular-nums">
              {performer.hearts}/{performer.maxHearts}
            </span>
          </div>

          {/* Owned Pill (if owned in Buy mode) */}
          {isOwned && mode === "buy" && (
            <div className="absolute top-9 right-2 px-1.5 py-0.5 rounded bg-[#14291b]/90 border border-[#3d7a4f] flex items-center gap-1">
              <img src={CONFIRM_ICON} alt="" className="w-3 h-3 object-contain" />
              <span className="text-[9px] font-semibold text-[#8be098]">Owned</span>
            </div>
          )}

          {/* Performer Name + Series/Year */}
          <div className="absolute inset-x-2 bottom-2 text-center">
            <div className="text-[13px] font-bold tracking-wide text-white truncate drop-shadow">
              {performer.name}
            </div>
            <div className="text-[9.5px] font-medium text-[#b8b4ad] truncate">
              {performer.series} · {performer.countryCode} · {performer.year}
            </div>
          </div>
        </div>

        {/* Layer 3: Side-gutter metallic decor (rivets / chevrons / fins) */}
        <img
          src={assets.decor}
          alt=""
          draggable={false}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none opacity-90"
        />

        {/* Layer 4: Top-center Rarity Pill Overlay */}
        <img
          src={assets.overlay}
          alt={performer.rarity}
          draggable={false}
          className="absolute inset-0 w-full h-full object-fill pointer-events-none"
        />

        {/* Layer 5: 5-Attribute Stat Row in the bottom dark plate */}
        <div className="absolute left-[6%] right-[6%] bottom-[3.2%] h-[16%] grid grid-cols-5 gap-1 items-center text-center">
          {stats.map((st) => (
            <div key={st.label} className="flex flex-col items-center justify-center min-w-0">
              <span className="text-[7.5px] font-semibold tracking-wider text-[#9ca3af] uppercase">
                {st.label}
              </span>
              <span
                className="text-[12.5px] font-bold tabular-nums leading-tight mt-0.5"
                style={{ color: assets.accentColor }}
              >
                {st.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Purchase / Sell Action Bar */}
      {mode === "buy" ? (
        <button
          type="button"
          disabled={!canAfford}
          onClick={() => onAction(performer)}
          className={`w-full h-10 px-3.5 rounded-xl border text-xs font-bold flex items-center justify-between transition cursor-pointer ${
            canAfford
              ? "border-[#7a4b38] bg-[#2a1a16] hover:border-[#c9a96e] hover:bg-[#36221c] text-[#f5efe6] active:translate-y-px"
              : "border-[#2a2220] bg-[#171314] text-[#6e6765] cursor-not-allowed"
          }`}
        >
          <span className="flex items-center gap-2 tabular-nums">
            <img src={COIN_ICON} alt="Coins" className="w-4 h-4 object-contain" />
            <span>{performer.price.toLocaleString()}</span>
          </span>
          <span className="text-[11px] uppercase tracking-wider text-[#c9a96e]">
            {isOwned ? "Buy Copy" : canAfford ? "Buy Card" : "Locked"}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => onAction(performer)}
          className="w-full h-10 px-3.5 rounded-xl border border-[#755e34] bg-[#2b2213] hover:border-[#e3b964] hover:bg-[#382c18] text-[#f5efe6] text-xs font-bold flex items-center justify-between transition cursor-pointer active:translate-y-px"
        >
          <span className="flex items-center gap-2 tabular-nums">
            <img src={COIN_ICON} alt="Coins" className="w-4 h-4 object-contain" />
            <span>+{sellPrice.toLocaleString()}</span>
          </span>
          <span className="text-[11px] uppercase tracking-wider text-[#e3b964]">
            Sell Card
          </span>
        </button>
      )}
    </div>
  );
};
