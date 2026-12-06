import React from "react";
import { Film, LayoutGrid, Star, User } from "lucide-react";
import { Rarity } from "../../types/game";

export type FilterTab = "all" | "performers" | "series" | "rarity";

interface ShopFilterSidebarProps {
  filterTab: FilterTab;
  minPrice: number;
  maxPrice: number;
  selectedRarities: Rarity[];
  onChangeFilterTab: (tab: FilterTab) => void;
  onChangeMinPrice: (val: number) => void;
  onChangeMaxPrice: (val: number) => void;
  onToggleRarity: (rarity: Rarity) => void;
  onResetFilters: () => void;
}

const ALL_RARITIES: { id: Rarity; dot: string }[] = [
  { id: "Common", dot: "#9ca3af" },
  { id: "Rare", dot: "#38bdf8" },
  { id: "Epic", dot: "#c084fc" },
  { id: "Legendary", dot: "#f5c451" },
];

const COIN_ICON = "/Cozy_Candy_Demo/64px/Currency/coin.png";
const CLOSE_ICON = "/Cozy_Candy_Demo/64px/Navigation/close.png";
const CONFIRM_ICON = "/Cozy_Candy_Demo/64px/Navigation/confirm.png";
const STAR_ICON = "/Cozy_Candy_Demo/64px/Lives_and_Stars/star.png";

export const ShopFilterSidebar: React.FC<ShopFilterSidebarProps> = ({
  filterTab,
  minPrice,
  maxPrice,
  selectedRarities,
  onChangeFilterTab,
  onChangeMinPrice,
  onChangeMaxPrice,
  onToggleRarity,
  onResetFilters,
}) => {
  return (
    <aside className="lg:col-span-3 xl:col-span-2 rounded-xl border border-[#2c2426] bg-[#161214] p-3.5 flex flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        {/* Category Tabs */}
        <div className="flex flex-col gap-1">
          <FilterTabButton
            icon={<LayoutGrid className="w-3.5 h-3.5" />}
            label="All Cards"
            active={filterTab === "all"}
            onClick={() => onChangeFilterTab("all")}
          />
          <FilterTabButton
            icon={<User className="w-3.5 h-3.5" />}
            label="Performers"
            active={filterTab === "performers"}
            onClick={() => onChangeFilterTab("performers")}
          />
          <FilterTabButton
            icon={<Film className="w-3.5 h-3.5" />}
            label="Series"
            active={filterTab === "series"}
            onClick={() => onChangeFilterTab("series")}
          />
          <FilterTabButton
            icon={<Star className="w-3.5 h-3.5" />}
            label="Rarity"
            active={filterTab === "rarity"}
            onClick={() => onChangeFilterTab("rarity")}
          />
        </div>

        {/* Dual-Thumb Price Range */}
        <div className="pt-3 border-t border-[#261f21]">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b5aba3] mb-2.5">
            Price Range
          </div>
          <div className="relative h-5 flex items-center">
            <div className="w-full h-1.5 rounded-full bg-[#2a2224] relative">
              <div
                className="h-full rounded-full bg-[#c9a96e] absolute"
                style={{
                  left: `${((minPrice - 100) / 4900) * 100}%`,
                  right: `${100 - ((maxPrice - 100) / 4900) * 100}%`,
                }}
              />
            </div>
            <input
              type="range"
              min={100}
              max={5000}
              step={50}
              value={minPrice}
              onChange={(e) =>
                onChangeMinPrice(Math.min(Number(e.target.value), maxPrice - 50))
              }
              className="absolute inset-0 w-full opacity-0 cursor-pointer z-20"
              aria-label="Minimum price"
            />
            <input
              type="range"
              min={100}
              max={5000}
              step={50}
              value={maxPrice}
              onChange={(e) =>
                onChangeMaxPrice(Math.max(Number(e.target.value), minPrice + 50))
              }
              className="absolute inset-0 w-full opacity-0 cursor-pointer z-20"
              aria-label="Maximum price"
            />
            <div
              className="w-3.5 h-3.5 rounded-full bg-[#f5efe6] border-2 border-[#c9a96e] absolute -translate-x-1/2 pointer-events-none shadow"
              style={{ left: `${((minPrice - 100) / 4900) * 100}%` }}
            />
            <div
              className="w-3.5 h-3.5 rounded-full bg-[#f5efe6] border-2 border-[#c9a96e] absolute -translate-x-1/2 pointer-events-none shadow"
              style={{ left: `${((maxPrice - 100) / 4900) * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between mt-2 text-[11px] font-semibold tabular-nums text-[#e6dfd7]">
            <span className="px-2 py-0.5 rounded-md bg-[#1f191b] border border-[#32292b] flex items-center gap-1">
              <img src={COIN_ICON} alt="" className="w-3 h-3 object-contain" />
              {minPrice.toLocaleString()}
            </span>
            <span className="text-[#6e6765]">—</span>
            <span className="px-2 py-0.5 rounded-md bg-[#1f191b] border border-[#32292b] flex items-center gap-1">
              <img src={COIN_ICON} alt="" className="w-3 h-3 object-contain" />
              {maxPrice.toLocaleString()}
            </span>
          </div>
        </div>

        {/* Rarity Checkboxes */}
        <div className="pt-3 border-t border-[#261f21]">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#b5aba3] mb-2">
            <img src={STAR_ICON} alt="" className="w-3.5 h-3.5 object-contain" />
            <span>Rarity</span>
          </div>
          <div className="flex flex-col gap-1.5">
            {ALL_RARITIES.map(({ id, dot }) => {
              const checked = selectedRarities.includes(id);
              return (
                <label
                  key={id}
                  className="flex items-center justify-between px-2 py-1 rounded-lg hover:bg-[#1f191b] text-xs text-[#cfc7bf] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleRarity(id)}
                      className="sr-only"
                    />
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center transition ${
                        checked
                          ? "border-[#c9a96e] bg-[#2b2023]"
                          : "border-[#4a3e3b] bg-[#120e0f]"
                      }`}
                    >
                      {checked && (
                        <img src={CONFIRM_ICON} alt="" className="w-3 h-3 object-contain" />
                      )}
                    </span>
                    <span>{id}</span>
                  </span>
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: dot }}
                  />
                </label>
              );
            })}
          </div>
        </div>
      </div>

      <button
        type="button"
        onClick={onResetFilters}
        className="w-full py-2 rounded-xl border border-[#342b2d] bg-[#1e1819] text-xs font-medium text-[#d4ccc4] hover:border-[#c9a96e] flex items-center justify-center gap-2 transition cursor-pointer"
      >
        <img src={CLOSE_ICON} alt="" className="w-3.5 h-3.5 object-contain" />
        <span>Reset Filters</span>
      </button>
    </aside>
  );
};

const FilterTabButton: React.FC<{
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}> = ({ icon, label, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`w-full px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-2.5 transition cursor-pointer ${
      active
        ? "bg-[#2b2023] text-[#f5efe6] border border-[#7a4b38]"
        : "text-[#a89f97] hover:bg-[#1e1819] hover:text-white border border-transparent"
    }`}
  >
    <span className={active ? "text-[#c9a96e]" : ""}>{icon}</span>
    <span>{label}</span>
  </button>
);
