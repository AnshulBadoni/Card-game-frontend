import React from "react";
import { History, ShoppingCart, Tag } from "lucide-react";

interface ShopHeaderProps {
  shopMode: "buy" | "sell";
  ownedCount: number;
  coins: number;
  transactionCount: number;
  onChangeMode: (mode: "buy" | "sell") => void;
  onOpenHistory: () => void;
}

const GIFT_ICON = "/Cozy_Candy_Demo/128px/Rewards/gift.png";
const COIN_ICON = "/Cozy_Candy_Demo/64px/Currency/coin.png";

export const ShopHeader: React.FC<ShopHeaderProps> = ({
  shopMode,
  ownedCount,
  coins,
  transactionCount,
  onChangeMode,
  onOpenHistory,
}) => {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#2c2426]">
      {/* Left: Shop Emblem & Title */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl border border-[#4a3832] bg-[#1e1718] flex items-center justify-center p-1.5">
          <img src={GIFT_ICON} alt="Shop" className="w-full h-full object-contain" />
        </div>
        <div>
          <h1 className="text-base font-bold tracking-tight text-[#f5efe6]">
            Card Marketplace
          </h1>
          <p className="text-[11px] text-[#9e948c]">
            Acquire performers for your deck or trade duplicates for coins
          </p>
        </div>
      </div>

      {/* Center: Segmented Buy / Sell Control */}
      <div className="flex items-center rounded-xl border border-[#3a2f32] bg-[#151112] p-1">
        <button
          type="button"
          onClick={() => onChangeMode("buy")}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
            shopMode === "buy"
              ? "bg-[#c9a96e] text-[#140f0c]"
              : "text-[#b5aba3] hover:text-white"
          }`}
        >
          <ShoppingCart className="w-3.5 h-3.5" />
          Buy Cards
        </button>
        <button
          type="button"
          onClick={() => onChangeMode("sell")}
          className={`px-4 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
            shopMode === "sell"
              ? "bg-[#c9a96e] text-[#140f0c]"
              : "text-[#b5aba3] hover:text-white"
          }`}
        >
          <Tag className="w-3.5 h-3.5" />
          Sell Cards ({ownedCount})
        </button>
      </div>

      {/* Right: Balance Pill + Transaction History */}
      <div className="flex items-center gap-2.5">
        <div className="px-3 py-1.5 rounded-xl border border-[#4a3832] bg-[#1a1415] flex items-center gap-2">
          <img src={COIN_ICON} alt="Coins" className="w-4 h-4 object-contain" />
          <span className="text-xs font-bold tabular-nums text-[#f5efe6]">
            {coins.toLocaleString()}
          </span>
        </div>

        <button
          type="button"
          onClick={onOpenHistory}
          className="px-3.5 py-1.5 rounded-xl border border-[#3a2f32] bg-[#1a1415] text-xs font-medium text-[#d4ccc4] hover:border-[#c9a96e] flex items-center gap-2 transition cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-[#c9a96e]" />
          <span>History ({transactionCount})</span>
        </button>
      </div>
    </header>
  );
};
