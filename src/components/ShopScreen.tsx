import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  ChevronRight,
  FastForward,
  History,
  Package,
  Search,
  SlidersHorizontal,
  Sparkles,
  User,
  X,
  Zap,
} from "lucide-react";
import { Performer, Rarity, TransactionItem, UserProfile } from "../types/game";
import { api, AvatarItem, PackItem } from "../api/client";
import { CountryFlag } from "../utils/countryFlag";
import { GameCard, RARITY_CARD_STYLES } from "./GameCard";
import { MobileRaritySliders } from "./MobileRaritySliders";
import { ScratchCardReveal } from "./ScratchCardReveal";
import { MediaPlayer } from "./MediaPlayer";
import { ExchangeMarketPanel } from "./exchange/ExchangeMarketPanel";
import { CardMarketTerminal } from "./exchange/CardMarketTerminal";

interface ShopScreenProps {
  performers: Performer[];
  ownedIds: string[];
  coins: number;
  shards?: number;
  packPityCounter?: number;
  wishlistCardIds?: string[];
  transactions: TransactionItem[];
  onBuyCard: (card: Performer) => void;
  onSellCard: (card: Performer) => void;
  onUserUpdated?: (user: UserProfile) => void;
  onRefreshData?: () => Promise<void>;
  onToast?: (message: string) => void;
}

type ShopTab = "buy" | "exchange" | "auctions" | "releases" | "sell" | "packs" | "avatars" | "energy";
type SortOption = "ovr-desc" | "price-asc" | "price-desc";

/* ───────────── Shared style tokens (matches Dashboard & Profile) ───────────── */

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";
const INPUT =
  `bg-[#101216] border border-[#252830] text-white outline-none ` +
  `focus:border-[var(--accent)] transition-colors ${FOCUS}`;

const RARITIES: Rarity[] = ["Legendary", "Epic", "Rare", "Common"];

const STAT_BARS: { key: keyof Performer["attributes"]; label: string }[] = [
  { key: "face", label: "Face" },
  { key: "ass", label: "Ass" },
  { key: "kink", label: "Kink" },
  { key: "breasts", label: "Bust" },
  { key: "nasty", label: "Nasty" },
  { key: "pop", label: "Pop" },
];

const PACK_ART_BY_TIER: Record<string, string> = {
  Common: "/assets/packs/pack-common.jpg",
  Rare: "/assets/packs/pack-rare.jpg",
  Epic: "/assets/packs/pack-epic.jpg",
  Legendary: "/assets/packs/pack-legendary.jpg",
};

const PACK_TIER_META: Record<
  Rarity,
  { border: string; badge: string; odds: string }
> = {
  Common: {
    border: "border-[#343946]",
    badge: "bg-zinc-700 text-white",
    odds: "3 Common + 1 Guaranteed Common",
  },
  Rare: {
    border: "border-sky-500/45",
    badge: "bg-sky-500 text-black",
    odds: "3 Common + 1 Guaranteed Rare",
  },
  Epic: {
    border: "border-fuchsia-500/45",
    badge: "bg-fuchsia-500 text-white",
    odds: "3 Rare + 1 Guaranteed Epic",
  },
  Legendary: {
    border: "border-amber-400/55",
    badge: "bg-amber-400 text-black",
    odds: "3 Epic + 1 Guaranteed Legendary",
  },
};

const Coin: React.FC = () => (
  <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

export const ShopScreen: React.FC<ShopScreenProps> = ({
  performers,
  ownedIds,
  coins,
  shards = 0,
  packPityCounter = 0,
  wishlistCardIds = [],
  transactions,
  onBuyCard,
  onSellCard,
  onUserUpdated,
  onRefreshData,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<ShopTab>("buy");
  const [searchQuery, setSearchQuery] = useState("");
  const [showMobileFilters, setShowMobileFilters] = useState(false);
  const [selectedRarities, setSelectedRarities] = useState<Rarity[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<string>("all");
  const [sortBy, setSortBy] = useState<SortOption>("ovr-desc");
  const [visibleCount, setVisibleCount] = useState(24);
  const [selectedId, setSelectedId] = useState<string>(performers[0]?.id ?? "");
  const [popupCard, setPopupCard] = useState<Performer | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: "buy" | "sell";
    card: Performer;
  } | null>(null);
  const [acquiredCard, setAcquiredCard] = useState<{
    card: Performer;
    videoUrl: string;
  } | null>(null);
  const [fadeAcquiredOverlay, setFadeAcquiredOverlay] = useState(false);
  const [packCatalog, setPackCatalog] = useState<PackItem[]>([]);
  const [packInventory, setPackInventory] = useState<PackItem[]>([]);
  const [packBusy, setPackBusy] = useState<string | null>(null);
  const [revealedCards, setRevealedCards] = useState<Performer[] | null>(null);
  const [revealedPulls, setRevealedPulls] = useState<
    { card: Performer; isNew: boolean; shardsGained: number }[] | null
  >(null);
  const [revealedIndices, setRevealedIndices] = useState<number[]>([]);
  const [energyBundles, setEnergyBundles] = useState<
    { id: string; energy: number; goldCost: number; enabled: boolean }[]
  >([]);
  const [energyInfo, setEnergyInfo] = useState<{
    energy: number;
    maxEnergy: number;
    nextRegenInSeconds: number;
  } | null>(null);
  const [buyingEnergyId, setBuyingEnergyId] = useState<string | null>(null);
  const [playerLevel, setPlayerLevel] = useState<number>(1);
  const [rarityUnlocks, setRarityUnlocks] = useState<
    { rarity: string; requiredLevel: number; marketAvailable: boolean; enabled: boolean }[]
  >([]);

  useEffect(() => {
    void api.progression
      .getSummary()
      .then((res) => {
        setPlayerLevel(res.user.level ?? 1);
        setRarityUnlocks(res.rarityUnlocks ?? []);
        setEnergyBundles(res.energyBundles);
        setEnergyInfo({
          energy: res.user.energy ?? 100,
          maxEnergy: res.user.maxEnergy ?? 100,
          nextRegenInSeconds: res.user.nextRegenInSeconds ?? 0,
        });
      })
      .catch(() => {});
  }, []);

  const getRarityLock = (rarity: string): { locked: boolean; requiredLevel: number } => {
    const rule = rarityUnlocks.find(
      (r) => r.enabled && r.rarity.toLowerCase() === rarity.toLowerCase()
    );
    if (!rule) return { locked: false, requiredLevel: 1 };
    if (!rule.marketAvailable || playerLevel < rule.requiredLevel) {
      return { locked: true, requiredLevel: rule.requiredLevel };
    }
    return { locked: false, requiredLevel: rule.requiredLevel };
  };
  const [packRevealMeta, setPackRevealMeta] = useState<{
    totalShardsGained: number;
    pityTriggered: boolean;
  }>({ totalShardsGained: 0, pityTriggered: false });
  const [avatarCatalog, setAvatarCatalog] = useState<AvatarItem[]>([]);
  const [ownedAvatarIds, setOwnedAvatarIds] = useState<string[]>([]);
  const [terminalCardId, setTerminalCardId] = useState<string | null>(null);

  const isCardTab = activeTab === "buy" || activeTab === "sell";
  const shopMode: "buy" | "sell" = activeTab === "sell" ? "sell" : "buy";

  const refreshPacks = async () => {
    const [catalog, inventory, avatarResult, avatarOwnership] =
      await Promise.all([
        api.marketplace.packs(),
        api.marketplace.packInventory(),
        api.users.avatars(),
        api.users.avatarOwnership(),
      ]);
    setPackCatalog(catalog.packs);
    setPackInventory(inventory.packs);
    setAvatarCatalog(avatarResult.avatars);
    setOwnedAvatarIds(avatarOwnership.ownedAvatarIds);
  };

  useEffect(() => {
    void refreshPacks().catch(() => undefined);
  }, []);

  const buyPack = async (pack: PackItem) => {
    setPackBusy(pack.id);
    try {
      const result = await api.marketplace.buyPack(pack.id);
      onUserUpdated?.(result.user);
      await refreshPacks();
      await onRefreshData?.();
      onToast?.(`${pack.name} added to your pack inventory.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Pack purchase failed");
    } finally {
      setPackBusy(null);
    }
  };

  const openPack = async (pack: PackItem) => {
    setPackBusy(pack.id);
    try {
      const result = await api.marketplace.openPack(pack.id);
      if (result.user) onUserUpdated?.(result.user);
      setRevealedCards(result.cards);
      setRevealedPulls(
        result.pulls ??
          result.cards.map((card) => ({
            card,
            isNew: true,
            shardsGained: 0,
          }))
      );
      setRevealedIndices([]);
      setPackRevealMeta({
        totalShardsGained: result.totalShardsGained ?? 0,
        pityTriggered: Boolean(result.pityTriggered),
      });
      await refreshPacks();
      await onRefreshData?.();
      onToast?.(
        result.totalShardsGained
          ? `${pack.name} opened! +${result.totalShardsGained} Shards from duplicates.`
          : `${pack.name} opened. Four cards added to your collection.`
      );
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Could not open pack");
    } finally {
      setPackBusy(null);
    }
  };

  const buyAvatar = async (avatar: AvatarItem) => {
    setPackBusy(avatar.id);
    try {
      const result = await api.marketplace.buyAvatar(avatar.id);
      onUserUpdated?.(result.user);
      await refreshPacks();
      await onRefreshData?.();
      onToast?.(`${avatar.name} added to your avatar collection.`);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Avatar purchase failed");
    } finally {
      setPackBusy(null);
    }
  };

  useEffect(() => {
    setVisibleCount(24);
  }, [activeTab, searchQuery, selectedRarities, selectedSeries, sortBy]);

  useEffect(() => {
    setFadeAcquiredOverlay(false);
    if (!acquiredCard) return;
    const t = setTimeout(() => setFadeAcquiredOverlay(true), 2500);
    return () => clearTimeout(t);
  }, [acquiredCard]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmAction) setConfirmAction(null);
      else if (revealedCards) setRevealedCards(null);
      else if (popupCard) setPopupCard(null);
      else if (showHistory) setShowHistory(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmAction, revealedCards, popupCard, showHistory]);

  const allSeries = useMemo(
    () => Array.from(new Set(performers.map((p) => p.series))).filter(Boolean),
    [performers]
  );

  const unopenedPackCount = useMemo(
    () => packInventory.reduce((sum, p) => sum + (p.quantity ?? 0), 0),
    [packInventory]
  );

  const rarityCounts = useMemo(() => {
    const base =
      shopMode === "sell"
        ? performers.filter((c) => ownedIds.includes(c.id))
        : performers;
    const counts: Record<Rarity, number> = {
      Legendary: 0,
      Epic: 0,
      Rare: 0,
      Common: 0,
    };
    base.forEach((c) => {
      counts[c.rarity] += 1;
    });
    return counts;
  }, [performers, ownedIds, shopMode]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return performers
      .filter((card) => {
        if (shopMode === "buy" && card.limitedOnly) return false;
        if (shopMode === "sell" && !ownedIds.includes(card.id)) return false;
        if (selectedSeries !== "all" && card.series !== selectedSeries)
          return false;
        if (
          selectedRarities.length > 0 &&
          !selectedRarities.includes(card.rarity)
        )
          return false;
        if (q) {
          const bioText = [
            card.bio?.nationality,
            card.bio?.eyeColor,
            card.bio?.hairColor,
            card.bio?.cupSize,
            ...(card.bio?.traits ?? []),
          ]
            .filter(Boolean)
            .join(" ")
            .toLowerCase();
          const match =
            card.name.toLowerCase().includes(q) ||
            card.series.toLowerCase().includes(q) ||
            card.rarity.toLowerCase().includes(q) ||
            bioText.includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "ovr-desc") return b.overall - a.overall;
        if (sortBy === "price-asc") return a.price - b.price;
        return b.price - a.price;
      });
  }, [
    performers,
    ownedIds,
    shopMode,
    selectedSeries,
    selectedRarities,
    searchQuery,
    sortBy,
  ]);

  useEffect(() => {
    if (
      filteredCards.length > 0 &&
      !filteredCards.some((c) => c.id === selectedId)
    ) {
      setSelectedId(filteredCards[0].id);
    }
  }, [filteredCards, selectedId]);

  const selectedCard =
    filteredCards.find((c) => c.id === selectedId) ?? filteredCards[0] ?? null;

  const toggleRarity = (r: Rarity) => {
    setSelectedRarities((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  };

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedRarities([]);
    setSelectedSeries("all");
    setSortBy("ovr-desc");
  };

  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedRarities.length > 0 ||
    selectedSeries !== "all";

  const tabs: {
    id: ShopTab;
    label: string;
    badge?: string | number;
    accentBadge?: boolean;
  }[] = [
    { id: "buy", label: "Buy Cards", badge: performers.length },
    { id: "exchange", label: "Player Market" },
    { id: "auctions", label: "Auctions" },
    { id: "releases", label: "Limited Drops" },
    { id: "sell", label: "Sell Cards", badge: ownedIds.length },
    {
      id: "packs",
      label: "Packs",
      badge: unopenedPackCount > 0 ? `${unopenedPackCount} Ready` : packCatalog.length || undefined,
      accentBadge: unopenedPackCount > 0,
    },
    {
      id: "avatars",
      label: "Avatars",
      badge:
        avatarCatalog.length > 0
          ? `${ownedAvatarIds.length}/${avatarCatalog.length}`
          : undefined,
    },
    {
      id: "energy",
      label: "Energy",
      badge: energyInfo ? `${energyInfo.energy}/${energyInfo.maxEnergy}` : undefined,
    },
  ];

  return (
    <main className="flex-1 min-h-0 overflow-y-auto touch-pan-y bg-transparent text-white">
      <div className="max-w-[1440px] w-full mx-auto px-0 md:px-6 pt-3 md:pt-4 pb-28 sm:pb-24 flex flex-col gap-3 md:gap-4">
        {/* ── Header Bar (matches Dashboard & Profile) ── */}
        <header className="anim-enter-top px-3 pt-[env(safe-area-inset-top)] md:px-0 lg:pt-0 flex items-center justify-between gap-2 md:gap-3">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <h1 className="truncate font-display text-base sm:text-2xl font-black italic uppercase tracking-tight">
              Transfer Market
            </h1>
            {unopenedPackCount > 0 && activeTab !== "packs" && (
              <button
                type="button"
                onClick={() => setActiveTab("packs")}
                className={`hidden md:inline-flex items-center gap-1.5 bg-[var(--accent)] text-[var(--accent-fg)] px-2.5 py-1 text-[10px] font-black italic uppercase tracking-wider hover:brightness-110 transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
              >
                <Package className="w-3 h-3" />
                {unopenedPackCount} Unopened{" "}
                {unopenedPackCount === 1 ? "Pack" : "Packs"}
                <ChevronRight className="w-3 h-3 stroke-[3]" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="flex items-center border border-[#252830] bg-[#15171c]/90 divide-x divide-[#252830] overflow-hidden">
              <div className="px-2.5 sm:px-4 py-1.5 sm:py-2">
                <div className="text-[8px] sm:text-[9px] font-black tracking-[0.16em] sm:tracking-[0.2em] text-[#8e95a2] uppercase">
                  Balance
                </div>
                <div className="mt-0.5 flex items-center gap-1 sm:gap-1.5 font-display text-sm sm:text-lg font-black tabular-nums leading-none">
                  <Coin />
                  <span>{coins.toLocaleString()}</span>
                </div>
              </div>
              <div className="hidden sm:block px-4 py-2">
                <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                  Owned
                </div>
                <div className="mt-0.5 font-display text-base sm:text-lg font-black tabular-nums leading-none">
                  {ownedIds.length}
                  <span className="text-xs text-[#8e95a2]">
                    /{performers.length}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowHistory(true)}
              className={`h-[52px] px-3.5 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] text-xs font-bold flex items-center gap-2 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
            >
              <History className="w-4 h-4" />
              <span className="hidden sm:inline">History</span>
              {transactions.length > 0 && (
                <span className="bg-[#0b0c0e] border border-[#252830] px-1.5 py-0.5 text-[10px] font-black text-white tabular-nums">
                  {transactions.length}
                </span>
              )}
            </button>
          </div>
        </header>

        {/* ── Main Bordered Market Container (full-width on mobile) ── */}
        <section
          className={`anim-enter-bottom border-y md:border border-[#252830] bg-transparent md:bg-[#15171c] flex flex-col md:${CUT}`}
        >
          {/* Tab Strip */}
          <div
            role="tablist"
            aria-label="Market sections"
            className="flex items-stretch overflow-x-auto border-b border-[#252830]"
          >
            {tabs.map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(t.id)}
                  className={`relative shrink-0 px-4 sm:px-6 py-3.5 font-display text-sm sm:text-base font-black italic uppercase tracking-tight transition-colors cursor-pointer whitespace-nowrap ${FOCUS} ${
                    active ? "text-white" : "text-[#8e95a2] hover:text-white"
                  }`}
                >
                  {t.label}
                  {t.badge !== undefined && (
                    <span
                      className={`ml-2 text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic ${
                        t.accentBadge
                          ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "bg-[#0b0c0e] text-[var(--accent)]"
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* ── TAB 1 & 2: BUY / SELL CARDS ── */}
          {isCardTab && (
            <div className="py-3 px-0 md:p-5 flex flex-col gap-3">
              {/* Integrated Search, Sort & Inline Rarity Filters */}
              <div className="px-3 md:px-0 flex flex-col gap-2.5">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-[#8e95a2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search performers, series, traits..."
                      aria-label="Search performers"
                      className={`w-full h-10 pl-9 pr-8 text-xs placeholder:text-[#8e95a2] ${INPUT}`}
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value as SortOption)}
                    aria-label="Sort performers"
                    className={`h-10 px-2.5 sm:px-3 text-xs font-medium text-zinc-200 cursor-pointer shrink-0 ${INPUT}`}
                  >
                    <option value="ovr-desc" className="bg-[#14161d] text-white">
                      Highest OVR
                    </option>
                    <option value="price-desc" className="bg-[#14161d] text-white">
                      Price: High–Low
                    </option>
                    <option value="price-asc" className="bg-[#14161d] text-white">
                      Price: Low–High
                    </option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setShowMobileFilters((v) => !v)}
                    aria-expanded={showMobileFilters}
                    className={`sm:hidden h-10 px-3 border flex items-center gap-1.5 text-xs font-bold transition-colors cursor-pointer shrink-0 ${FOCUS} ${
                      showMobileFilters || hasActiveFilters
                        ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                        : "border-[#252830] bg-[#101216] text-[#9ca3af]"
                    }`}
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Rarity chips + Series dropdown */}
                <div
                  className={`${
                    showMobileFilters ? "flex" : "hidden"
                  } sm:flex flex-wrap items-center gap-1.5`}
                >
                  {RARITIES.map((r) => {
                    const active = selectedRarities.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleRarity(r)}
                        aria-pressed={active}
                        className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-[0.16em] flex items-center gap-2 transition cursor-pointer ${FOCUS} ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-white"
                            : "border-[#252830] bg-[#101216] text-[#8e95a2] hover:text-white"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${RARITY_CARD_STYLES[r].swatch}`}
                        />
                        <span>{r}</span>
                        <span className="tabular-nums text-[9px] opacity-60">
                          {rarityCounts[r]}
                        </span>
                      </button>
                    );
                  })}

                  {allSeries.length > 0 && (
                    <select
                      value={selectedSeries}
                      onChange={(e) => setSelectedSeries(e.target.value)}
                      aria-label="Filter by series"
                      className={`h-8 px-2.5 text-xs text-zinc-200 cursor-pointer sm:ml-auto ${INPUT}`}
                    >
                      <option value="all" className="bg-[#14161d] text-white">
                        All Series
                      </option>
                      {allSeries.map((s) => (
                        <option key={s} value={s} className="bg-[#14161d] text-white">
                          {s}
                        </option>
                      ))}
                    </select>
                  )}

                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="h-8 px-2 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Card Grid */}
              {filteredCards.length === 0 ? (
                <div className="py-20 text-center flex flex-col items-center gap-2 border border-dashed border-[#252830] bg-[#101216]">
                  <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                    {shopMode === "sell"
                      ? "You don't own any cards matching these filters"
                      : "No performers match your current filters"}
                  </p>
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="mt-1 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Reset filters
                    </button>
                  )}
                </div>
              ) : (
                <>
                  <MobileRaritySliders
                    cards={filteredCards}
                    selectedId={selectedCard?.id}
                    isLocked={(card) =>
                      shopMode === "buy" && getRarityLock(card.rarity).locked
                    }
                    onCardClick={(card) => {
                      if (shopMode === "buy" && getRarityLock(card.rarity).locked) return;
                      setSelectedId(card.id);
                      setPopupCard(card);
                    }}
                    renderCardFooter={(card) => {
                      const isOwned = ownedIds.includes(card.id);
                      const rarityLock =
                        shopMode === "buy"
                          ? getRarityLock(card.rarity)
                          : { locked: false, requiredLevel: 1 };
                      const displayPrice =
                        shopMode === "buy" ? card.price : Math.round(card.price * 0.8);
                      const cantAfford = shopMode === "buy" && coins < card.price;
                      return (
                        <div
                          style={{ backgroundColor: "#101216", borderColor: "#252830" }}
                          className="flex items-center justify-between gap-1.5 rounded-lg border px-2.5 py-2"
                        >
                          <span
                            style={{ color: "#FFFFFF" }}
                            className="flex items-center gap-1 text-xs font-black tabular-nums truncate"
                          >
                            <Coin />
                            <span>{displayPrice.toLocaleString()}</span>
                          </span>
                          {shopMode === "buy" ? (
                            <button
                              type="button"
                              disabled={isOwned || cantAfford || rarityLock.locked}
                              onClick={() => setConfirmAction({ type: "buy", card })}
                              className={`h-7 px-2.5 text-[10px] font-black uppercase rounded transition shrink-0 ${
                                rarityLock.locked
                                  ? "bg-[#1b1e26] text-amber-400"
                                  : isOwned
                                  ? "bg-[#1b1e26] text-[#8e95a2]"
                                  : cantAfford
                                  ? "bg-[#1b1e26] text-zinc-500"
                                  : "bg-[var(--accent)] text-[var(--accent-fg)]"
                              }`}
                            >
                              {rarityLock.locked
                                ? `Lv.${rarityLock.requiredLevel}`
                                : isOwned
                                ? "Owned"
                                : cantAfford
                                ? "Low"
                                : "Buy"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmAction({ type: "sell", card })}
                              className="h-7 px-2.5 text-[10px] font-black uppercase rounded bg-rose-600 text-white shrink-0"
                            >
                              Sell
                            </button>
                          )}
                        </div>
                      );
                    }}
                  />
                  <div className="hidden md:grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4 content-start">
                    {filteredCards.slice(0, visibleCount).map((card) => {
                    const isSelected = selectedCard?.id === card.id;
                    const isOwned = ownedIds.includes(card.id);
                    const rarityLock =
                      shopMode === "buy"
                        ? getRarityLock(card.rarity)
                        : { locked: false, requiredLevel: 1 };
                    const displayPrice =
                      shopMode === "buy"
                        ? card.price
                        : Math.round(card.price * 0.8);
                    const cantAfford = shopMode === "buy" && coins < card.price;

                    return (
                      <div
                        key={card.id}
                        className="relative flex flex-col border border-[#252830] bg-[#101216] p-2 gap-2 hover:border-[#373c48] transition-colors"
                      >
                        {wishlistCardIds.includes(card.id) && !isOwned && (
                          <span className="absolute right-3 top-3 z-20 bg-rose-600/95 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider text-white">
                            ♥ Wishlisted
                          </span>
                        )}
                        <GameCard
                          card={card}
                          selected={isSelected}
                          locked={rarityLock.locked}
                          className="!w-full"
                          onClick={() => {
                            if (rarityLock.locked) return;
                            setSelectedId(card.id);
                            setPopupCard(card);
                          }}
                        />

                        <div className="flex items-center justify-between gap-2 pt-0.5 px-0.5">
                          <span className="flex items-center gap-1.5 text-xs font-black text-white tabular-nums min-w-0 truncate">
                            <Coin />
                            <span className="truncate">
                              {displayPrice.toLocaleString()}
                            </span>
                          </span>

                          {shopMode === "buy" ? (
                            <button
                              type="button"
                              disabled={isOwned || cantAfford}
                              onClick={() =>
                                setConfirmAction({ type: "buy", card })
                              }
                              className={`h-8 px-3 text-[10px] font-black italic uppercase tracking-wider transition shrink-0 whitespace-nowrap ${CTA_CUT} ${FOCUS} ${
                                isOwned
                                  ? "bg-[#1b1e26] text-[#8e95a2] cursor-default"
                                  : cantAfford
                                  ? "bg-[#1b1e26] text-zinc-500 cursor-not-allowed"
                                  : "bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] cursor-pointer active:scale-95"
                              }`}
                            >
                              {isOwned
                                ? "Owned"
                                : cantAfford
                                ? "Low Gold"
                                : "Buy"}
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({ type: "sell", card })
                              }
                              className={`h-8 px-3 bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] text-[10px] font-black italic uppercase tracking-wider transition cursor-pointer shrink-0 active:scale-95 ${CTA_CUT} ${FOCUS}`}
                            >
                              Sell
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  </div>
                  {filteredCards.length > visibleCount && (
                    <div className="mt-4 flex justify-center">
                      <button
                        type="button"
                        onClick={() => setVisibleCount((n) => n + 24)}
                        className={`h-10 px-5 border border-[#252830] bg-[#14161d] hover:border-[var(--accent)] text-xs font-black uppercase tracking-wider text-zinc-200 transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
                      >
                        Load More Cards ({filteredCards.length - visibleCount} remaining)
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ── TAB 3: CARD PACKS ── */}
          {activeTab === "packs" && (
            <div className="p-3.5 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] pb-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-black italic uppercase tracking-tight">
                    Card Packs
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8e95a2]">
                    4 collectible cards per pack. Duplicates convert to Upgrade Shards.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="border border-fuchsia-500/35 bg-fuchsia-500/10 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-fuchsia-200 tabular-nums">
                    Epic Pity: {Math.max(1, 7 - packPityCounter)} pack{7 - packPityCounter === 1 ? "" : "s"} left
                  </span>
                  <span className="border border-[#252830] bg-[#101216] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.14em] text-zinc-300 tabular-nums">
                    Shards: <strong className="text-fuchsia-300 ml-1">{shards}</strong>
                  </span>
                  <span className="border border-[#252830] bg-[#101216] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#9ca3af] tabular-nums">
                    Unopened:{" "}
                    <strong className="text-[var(--accent)] ml-1">
                      {unopenedPackCount}
                    </strong>
                  </span>
                </div>
              </div>

              {packCatalog.length === 0 ? (
                <div className="py-16 text-center border border-dashed border-[#252830] bg-[#101216] text-[11px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                  No packs available in the market right now
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {packCatalog.map((pack) => {
                    const held =
                      packInventory.find((p) => p.id === pack.id)?.quantity ?? 0;
                    const tierStyle = PACK_TIER_META[pack.tier];
                    const busy = packBusy === pack.id;
                    const cantAfford = coins < pack.price;
                    const packRarityLock =
                      pack.tier === "Epic" || pack.tier === "Legendary"
                        ? getRarityLock(pack.tier)
                        : { locked: false, requiredLevel: 1 };

                    const packArtUrl =
                      pack.imageUrl ||
                      PACK_ART_BY_TIER[pack.tier] ||
                      PACK_ART_BY_TIER.Common;

                    return (
                      <article
                        key={pack.id}
                        className={`overflow-hidden border ${tierStyle.border} bg-[#101216] flex flex-col ${CUT}`}
                      >
                        <div className="relative aspect-[16/10] bg-[#171b22] overflow-hidden border-b border-[#252830]">
                          <img
                            src={packArtUrl}
                            alt={pack.name}
                            className="h-full w-full object-cover"
                          />
                          <span
                            className={`absolute left-2.5 top-2.5 px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${tierStyle.badge}`}
                          >
                            {pack.tier}
                          </span>
                          {held > 0 && (
                            <span className="absolute right-2.5 top-2.5 bg-[#0b0c0e]/90 border border-[var(--accent)] px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-[var(--accent)] tabular-nums">
                              Owned ×{held}
                            </span>
                          )}
                        </div>

                        <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                          <div>
                            <h3 className="font-display text-base font-black italic uppercase tracking-tight truncate">
                              {pack.name}
                            </h3>
                            <p className="mt-1 text-[11px] text-[#8e95a2] leading-snug">
                              {tierStyle.odds}
                            </p>
                          </div>

                          <div className="flex flex-col gap-2.5 pt-1">
                            <div className="flex items-center justify-between border-t border-[#252830] pt-2.5">
                              <span className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                                Pack Price
                              </span>
                              <span className="inline-flex items-center gap-1.5 text-sm font-black tabular-nums text-white">
                                <Coin />
                                {pack.price.toLocaleString()}
                              </span>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={busy || cantAfford || packRarityLock.locked}
                                onClick={() => void buyPack(pack)}
                                className={`h-9 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-white text-[11px] font-black italic uppercase tracking-wider transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${FOCUS}`}
                              >
                                {packRarityLock.locked
                                  ? `Lv.${packRarityLock.requiredLevel}`
                                  : busy
                                  ? "..."
                                  : "Buy"}
                              </button>
                              <button
                                type="button"
                                disabled={held < 1 || busy || packRarityLock.locked}
                                onClick={() => void openPack(pack)}
                                className={`h-9 bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] text-[11px] font-black italic uppercase tracking-wider transition cursor-pointer disabled:bg-[#1b1e26] disabled:text-zinc-500 disabled:cursor-not-allowed ${CTA_CUT} ${FOCUS}`}
                              >
                                {packRarityLock.locked
                                  ? "Locked"
                                  : `Open${held > 0 ? ` (${held})` : ""}`}
                              </button>
                            </div>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 4: PLAYER AVATARS ── */}
          {activeTab === "avatars" && (
            <div className="p-3.5 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] pb-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-black italic uppercase tracking-tight">
                    Player Avatars
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8e95a2]">
                    Cosmetic portraits for your player profile. Purchased avatars are permanently owned.
                  </p>
                </div>
                <span className="border border-[#252830] bg-[#101216] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#9ca3af] tabular-nums">
                  Unlocked:{" "}
                  <strong className="text-[var(--accent)] ml-1">
                    {ownedAvatarIds.length}/{avatarCatalog.length}
                  </strong>
                </span>
              </div>

              {avatarCatalog.length === 0 ? (
                <div className="py-16 text-center border border-dashed border-[#252830] bg-[#101216] text-[11px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                  No avatars available right now
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3.5">
                  {avatarCatalog.map((avatar) => {
                    const owned = ownedAvatarIds.includes(avatar.id);
                    const busy = packBusy === avatar.id;
                    const cantAfford = !owned && avatar.price > 0 && coins < avatar.price;

                    return (
                      <article
                        key={avatar.id}
                        className={`overflow-hidden border bg-[#101216] flex flex-col ${CUT_SM} ${
                          owned ? "border-[var(--accent)]/40" : "border-[#252830]"
                        }`}
                      >
                        <div className="relative aspect-[3/4] bg-[#171b22] overflow-hidden border-b border-[#252830]">
                          {avatar.imageUrl ? (
                            <img
                              src={avatar.imageUrl}
                              alt={avatar.name}
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="grid h-full place-items-center">
                              <User className="w-8 h-8 text-zinc-600" />
                            </div>
                          )}
                          {owned && (
                            <span className="absolute left-2 top-2 inline-flex items-center gap-1 bg-[#0b0c0e]/90 border border-[var(--accent)] px-1.5 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] text-[var(--accent)]">
                              <Check className="w-2.5 h-2.5" />
                              Owned
                            </span>
                          )}
                        </div>

                        <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                          <div>
                            <div className="font-display text-sm font-black italic uppercase tracking-tight truncate">
                              {avatar.name}
                            </div>
                            <div className="mt-1 flex items-center gap-1 text-xs font-bold tabular-nums text-[#9ca3af]">
                              {avatar.price === 0 ? (
                                <span className="text-[var(--accent)] uppercase text-[10px] font-black tracking-wider">
                                  Free
                                </span>
                              ) : (
                                <>
                                  <Coin />
                                  <span className="text-white">
                                    {avatar.price.toLocaleString()}
                                  </span>
                                </>
                              )}
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={owned || busy || cantAfford}
                            onClick={() => void buyAvatar(avatar)}
                            className={`h-8 w-full text-[10px] font-black italic uppercase tracking-wider transition ${CTA_CUT} ${FOCUS} ${
                              owned
                                ? "bg-[#1b1e26] text-[#8e95a2] cursor-default"
                                : cantAfford
                                ? "bg-[#1b1e26] text-zinc-500 cursor-not-allowed"
                                : "bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] cursor-pointer active:scale-95"
                            }`}
                          >
                            {owned
                              ? "Owned"
                              : busy
                              ? "..."
                              : cantAfford
                              ? "Low Gold"
                              : avatar.price === 0
                              ? "Claim"
                              : "Buy"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ── TAB 5: ACCOUNT ENERGY ── */}
          {activeTab === "energy" && (
            <div className="p-3.5 sm:p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] pb-3">
                <div>
                  <h2 className="font-display text-base sm:text-lg font-black italic uppercase tracking-tight">
                    Account Energy
                  </h2>
                  <p className="mt-0.5 text-xs text-[#8e95a2]">
                    Regenerates +1 Energy every 5 minutes (even offline). Purchase bundles with Gold without resetting your regen timer.
                  </p>
                </div>
                {energyInfo && (
                  <span className="border border-[#252830] bg-[#101216] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.18em] text-[#9ca3af] tabular-nums">
                    Energy:{" "}
                    <strong className="text-amber-400 ml-1">
                      {energyInfo.energy}/{energyInfo.maxEnergy}
                    </strong>
                    {energyInfo.energy < energyInfo.maxEnergy && (
                      <span className="ml-2 text-[#8e95a2]">
                        (+1 in {Math.floor(energyInfo.nextRegenInSeconds / 60)}m{" "}
                        {energyInfo.nextRegenInSeconds % 60}s)
                      </span>
                    )}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {energyBundles.map((b) => {
                  const currentEnergy = energyInfo?.energy ?? 100;
                  const maxEnergy = energyInfo?.maxEnergy ?? 100;
                  const exceedsCap = currentEnergy + b.energy > maxEnergy;
                  const cantAfford = coins < b.goldCost;
                  const busy = buyingEnergyId === b.id;

                  return (
                    <div
                      key={b.id}
                      className={`border border-[#252830] bg-[#101216] p-4 flex flex-col justify-between gap-4 ${CUT_SM}`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-lg font-black text-amber-400 tabular-nums">
                          <Zap className="w-5 h-5" /> +{b.energy} Energy
                        </span>
                        <span className="text-xs font-bold text-[#9ca3af] tabular-nums">
                          {b.goldCost.toLocaleString()}G
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={exceedsCap || cantAfford || busy}
                        onClick={async () => {
                          setBuyingEnergyId(b.id);
                          try {
                            const res = await api.progression.buyEnergy(
                              b.id,
                              `mkt-ebuy-${b.id}-${Date.now()}`
                            );
                            setEnergyInfo({
                              energy: res.user.energy ?? currentEnergy + b.energy,
                              maxEnergy: res.user.maxEnergy ?? maxEnergy,
                              nextRegenInSeconds: res.user.nextRegenInSeconds ?? 0,
                            });
                            onUserUpdated?.(res.user);
                            onToast?.(
                              `Purchased +${res.purchasedEnergy} Energy for ${res.goldSpent}G!`
                            );
                          } catch (err) {
                            onToast?.(
                              err instanceof Error ? err.message : "Purchase failed"
                            );
                          } finally {
                            setBuyingEnergyId(null);
                          }
                        }}
                        className={`h-9 w-full text-xs font-black italic uppercase tracking-wider transition ${CTA_CUT} ${FOCUS} ${
                          exceedsCap || cantAfford
                            ? "bg-[#1b1e26] text-zinc-500 cursor-not-allowed"
                            : "bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] cursor-pointer"
                        }`}
                      >
                        {busy
                          ? "Buying..."
                          : exceedsCap
                          ? "Exceeds Max Cap"
                          : cantAfford
                          ? "Low Gold"
                          : `Buy for ${b.goldCost.toLocaleString()}G`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(activeTab === "exchange" || activeTab === "auctions" || activeTab === "releases") && (
            <ExchangeMarketPanel
              mode={activeTab === "exchange" ? "listings" : activeTab}
              onUserUpdated={onUserUpdated}
              onRefreshData={onRefreshData}
              onToast={onToast}
              onOpenTerminal={(cid) => setTerminalCardId(cid)}
            />
          )}
        </section>
      </div>

      {terminalCardId && (
        <CardMarketTerminal
          cardId={terminalCardId}
          onClose={() => setTerminalCardId(null)}
          onUserUpdated={onUserUpdated}
          onToast={onToast}
        />
      )}

      {/* ── Pack Reveal Modal (Card-by-Card + Shards + Pity) ── */}
      {revealedCards && (
        <div
          className="fixed inset-0 z-[85] grid place-items-center bg-black/85 p-4 backdrop-blur-sm"
          onClick={() => {
            setRevealedCards(null);
            setRevealedPulls(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pack opened"
            onClick={(e) => e.stopPropagation()}
            className={`anim-enter-bottom w-full max-w-3xl border border-[#252830] bg-[#14161d] p-5 shadow-2xl ${CUT}`}
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] pb-3">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.2em] text-[var(--accent)]">
                  Pack Opened
                  {packRevealMeta.pityTriggered
                    ? " · PITY TRIGGERED (GUARANTEED EPIC!)"
                    : ""}
                </div>
                <h3 className="mt-0.5 font-display text-xl font-black italic uppercase">
                  Card Reveal ({revealedIndices.length} / {revealedCards.length})
                </h3>
              </div>
              <div className="flex items-center gap-2">
                {revealedIndices.length < revealedCards.length ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedIndices((prev) => {
                          const nextIdx = revealedCards.findIndex((_, i) => !prev.includes(i));
                          return nextIdx >= 0 ? [...prev, nextIdx] : prev;
                        })
                      }
                      className={`h-9 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider cursor-pointer hover:brightness-110 ${CTA_CUT} ${FOCUS}`}
                    >
                      Reveal Next
                    </button>
                    <button
                      type="button"
                      onClick={() => setRevealedIndices(revealedCards.map((_, i) => i))}
                      className={`h-9 px-4 border border-[#252830] bg-[#101216] text-zinc-200 text-xs font-black uppercase tracking-wider cursor-pointer hover:border-white/30 ${CTA_CUT} ${FOCUS}`}
                    >
                      Reveal All
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setRevealedCards(null);
                      setRevealedPulls(null);
                    }}
                    className={`h-9 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider cursor-pointer hover:brightness-110 ${CTA_CUT} ${FOCUS}`}
                  >
                    Collect All
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(revealedPulls ?? revealedCards.map((card) => ({ card, isNew: true, shardsGained: 0 }))).map(
                (pull, index) => {
                  const isRevealed = revealedIndices.includes(index);
                  const { card, isNew, shardsGained } = pull;
                  return (
                    <ScratchCardReveal
                      key={`${card.id}-${index}`}
                      revealed={isRevealed}
                      rarityLabel={card.rarity}
                      onRevealed={() =>
                        setRevealedIndices((prev) =>
                          prev.includes(index) ? prev : [...prev, index]
                        )
                      }
                    >
                      <div
                        className={`overflow-hidden border border-[#252830] bg-[#101216] relative ${CUT_SM}`}
                      >
                        <span
                          className={`absolute left-2 top-2 z-10 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                            isNew
                              ? "bg-emerald-500 text-black"
                              : "bg-fuchsia-500 text-white"
                          }`}
                        >
                          {isNew ? "NEW" : `DUPE +${shardsGained} SHARDS`}
                        </span>
                        <div className="aspect-[3/4] bg-[#15191f] overflow-hidden">
                          <img
                            src={card.portraitUrl}
                            alt={card.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover object-top"
                          />
                        </div>
                        <div className="p-2.5 border-t border-[#252830]">
                          <div className="truncate font-display text-sm font-black italic uppercase">
                            {card.name}
                          </div>
                          <div className="mt-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--accent)] tabular-nums">
                            {card.rarity} · OVR {card.overall}
                          </div>
                        </div>
                      </div>
                    </ScratchCardReveal>
                  );
                }
              )}
            </div>

            <p className="mt-4 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-[#8e95a2]">
              {packRevealMeta.totalShardsGained > 0
                ? `Duplicates converted into +${packRevealMeta.totalShardsGained} Upgrade Shards!`
                : "New cards added to your collection"}
            </p>
          </div>
        </div>
      )}

      {/* ── Card Inspector Modal ── */}
      {popupCard &&
        (() => {
          const isBuy = shopMode === "buy";
          const price = isBuy
            ? popupCard.price
            : Math.round(popupCard.price * 0.8);

          const isOwned = ownedIds.includes(popupCard.id);
          const insufficientCoins = isBuy && coins < popupCard.price;
          const actionDisabled = isBuy && (isOwned || insufficientCoins);

          const nationality =
            popupCard.bio?.nationality || popupCard.countryCode;

          const profileRows = [
            ["Height", popupCard.bio?.height],
            ["Measurements", popupCard.bio?.measurements],
            ["Eye Color", popupCard.bio?.eyeColor],
            ["Hair Color", popupCard.bio?.hairColor],
          ].filter((row): row is [string, string] => Boolean(row[1]));

          return (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
              onClick={() => setPopupCard(null)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="shop-card-title"
                onClick={(e) => e.stopPropagation()}
                className={`anim-enter-bottom flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden border border-[#252830] bg-[#14161d] text-white shadow-2xl ${CUT}`}
              >
                {/* Header */}
                <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#252830] px-5 py-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)]">
                      <span>{popupCard.rarity}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        OVR {popupCard.overall}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#8e95a2]">{popupCard.series}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#8e95a2] tabular-nums">
                        {popupCard.year}
                      </span>
                    </div>
                    <h3
                      id="shop-card-title"
                      className="mt-1 truncate font-display text-xl font-black italic uppercase tracking-tight"
                    >
                      {popupCard.name}
                    </h3>
                  </div>

                  <button
                    type="button"
                    onClick={() => setPopupCard(null)}
                    aria-label="Close card stats"
                    className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center border border-[#252830] bg-[#101216] text-[#9ca3af] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors ${FOCUS}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Body */}
                <div className="min-h-0 overflow-y-auto p-5">
                  <div className="grid items-start gap-6 sm:grid-cols-[200px_minmax(0,1fr)]">
                    <div className="mx-auto w-full max-w-[200px]">
                      <GameCard
                        card={popupCard}
                        className="!h-auto !w-full !min-w-0 !max-w-full !max-h-none aspect-[8/11]"
                      />
                    </div>

                    <div className="min-w-0">
                      {/* Origin */}
                      <div className="mb-4 flex items-center justify-between gap-2 text-xs">
                        <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8e95a2]">
                          Nationality
                        </span>

                        <span className="inline-flex items-center gap-2 font-bold text-zinc-100">
                          <CountryFlag
                            code={popupCard.countryCode}
                            className="h-3.5 w-5 object-cover"
                          />
                          {nationality}
                        </span>
                      </div>

                      {/* Attributes */}
                      <div className="border-t border-[#252830] pt-4">
                        <div className="mb-2.5 text-[10px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                          Attributes
                        </div>

                        <div className="divide-y divide-[#252830] border border-[#252830] bg-[#101216]">
                          {STAT_BARS.map(({ key, label }) => {
                            const val = popupCard.attributes[key] ?? 80;
                            const pct = Math.max(0, Math.min(100, val));

                            return (
                              <div
                                key={key}
                                className="grid grid-cols-[64px_1fr_32px] items-center gap-3 px-3 py-2 text-xs"
                              >
                                <span className="text-[10px] font-black uppercase tracking-[0.14em] text-[#8e95a2]">
                                  {label}
                                </span>

                                <div className="h-1.5 overflow-hidden bg-white/[0.08]">
                                  <div
                                    className="h-full bg-[var(--accent)]"
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>

                                <span className="text-right font-black tabular-nums text-white">
                                  {val}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Bio details */}
                      {profileRows.length > 0 && (
                        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-[#252830] pt-4 text-xs">
                          {profileRows.map(([label, value]) => (
                            <div key={label} className="min-w-0">
                              <dt className="text-[10px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                                {label}
                              </dt>
                              <dd className="mt-0.5 truncate font-bold text-zinc-200">
                                {value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer */}
                <div className="flex shrink-0 items-center justify-between gap-4 border-t border-[#252830] bg-[#101216] px-5 py-3.5">
                  <div>
                    <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                      {isBuy ? "Market Price" : "Sell Value"}
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 font-display text-lg font-black tabular-nums text-white leading-none">
                      <Coin />
                      <span>{price.toLocaleString()}</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={actionDisabled}
                    onClick={() => {
                      const card = popupCard;
                      setPopupCard(null);
                      setConfirmAction({ type: shopMode, card });
                    }}
                    className={`h-10 px-5 text-xs font-black italic uppercase tracking-wider transition ${CTA_CUT} ${FOCUS} ${
                      actionDisabled
                        ? "cursor-not-allowed bg-[#1b1e26] text-zinc-500"
                        : "cursor-pointer bg-[var(--accent)] text-[var(--accent-fg)] hover:brightness-110"
                    }`}
                  >
                    {isBuy
                      ? isOwned
                        ? "Owned"
                        : insufficientCoins
                        ? "Insufficient Gold"
                        : "Buy Card"
                      : "Sell Card"}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

      {/* ── Confirm Buy / Sell Modal ── */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfirmAction(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className={`w-full max-w-sm border border-[#252830] bg-[#14161d] p-5 shadow-2xl anim-enter-bottom flex flex-col gap-4 ${CUT}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-16 p-[2px] bg-gradient-to-br ${
                  RARITY_CARD_STYLES[confirmAction.card.rarity].borderGradient
                } shrink-0`}
              >
                <img
                  src={confirmAction.card.portraitUrl}
                  alt={confirmAction.card.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>

              <div className="min-w-0">
                <h3 className="font-display text-base font-black italic uppercase text-white">
                  {confirmAction.type === "buy"
                    ? "Confirm Purchase"
                    : "Confirm Sale"}
                </h3>
                <p className="mt-1 text-xs text-[#9ca3af] leading-relaxed">
                  {confirmAction.type === "buy" ? (
                    <>
                      Buy{" "}
                      <strong className="text-white">
                        {confirmAction.card.name}
                      </strong>{" "}
                      for{" "}
                      <strong className="text-[var(--accent)] tabular-nums">
                        {confirmAction.card.price.toLocaleString()}G
                      </strong>
                      ?
                    </>
                  ) : (
                    <>
                      Sell{" "}
                      <strong className="text-white">
                        {confirmAction.card.name}
                      </strong>{" "}
                      for{" "}
                      <strong className="text-[var(--accent)] tabular-nums">
                        +
                        {Math.round(
                          confirmAction.card.price * 0.8
                        ).toLocaleString()}
                        G
                      </strong>
                      ?
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className={`h-10 border border-[#252830] bg-[#101216] hover:border-white/30 text-xs font-bold text-white transition cursor-pointer ${FOCUS}`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (confirmAction.type === "buy") {
                    const c = confirmAction.card;
                    const vids =
                      c.winVideoUrls && c.winVideoUrls.length > 0
                        ? c.winVideoUrls
                        : c.winVideoUrl
                        ? [c.winVideoUrl]
                        : [];
                    const randomVid =
                      vids.length > 0
                        ? vids[Math.floor(Math.random() * vids.length)]
                        : "";
                    onBuyCard(c);
                    setAcquiredCard({ card: c, videoUrl: randomVid });
                  } else {
                    onSellCard(confirmAction.card);
                  }
                  setConfirmAction(null);
                }}
                className={`h-10 bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── ACQUIRED Walkout Celebration ── */}
      {acquiredCard && (
        <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center p-4">
          {acquiredCard.videoUrl && (
            <MediaPlayer
              url={acquiredCard.videoUrl}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <button
            type="button"
            onClick={() => setAcquiredCard(null)}
            className={`absolute top-5 right-5 z-20 px-4 py-2 bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] text-xs sm:text-sm font-black italic uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${CTA_CUT} ${FOCUS}`}
          >
            <FastForward className="w-4 h-4" />
            <span>Skip</span>
          </button>

          <div
            className={`relative z-10 max-w-md w-full transition-opacity duration-1000 ease-out ${
              fadeAcquiredOverlay
                ? "opacity-0 pointer-events-none"
                : "opacity-100"
            }`}
          >
            <div className="anim-enter-bottom flex flex-col items-center text-center gap-4">
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-black/75 border border-[var(--accent)]/40 text-[var(--accent)] text-xs font-black uppercase tracking-[0.25em]">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Acquired</span>
              </div>

              <div
                className={`w-48 aspect-[2/3] p-[2.5px] bg-gradient-to-br ${
                  RARITY_CARD_STYLES[acquiredCard.card.rarity].borderGradient
                } shadow-2xl`}
              >
                <img
                  src={acquiredCard.card.portraitUrl}
                  alt={acquiredCard.card.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top bg-[#121014]"
                />
              </div>

              <div>
                <h2 className="font-display text-3xl sm:text-4xl font-black italic uppercase text-white tracking-tight drop-shadow">
                  {acquiredCard.card.name}
                </h2>
                <p className="mt-1 text-xs sm:text-sm font-bold text-[var(--accent)] uppercase tracking-wider drop-shadow">
                  {acquiredCard.card.rarity} · OVR {acquiredCard.card.overall}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Transaction History Modal ── */}
      {showHistory && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowHistory(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Transaction History"
            className={`w-full max-w-md border border-[#252830] bg-[#14161d] p-5 shadow-2xl anim-enter-bottom flex flex-col gap-3 ${CUT}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#252830] pb-3">
              <h3 className="font-display text-base font-black italic uppercase tracking-wide text-white">
                Transaction History
              </h3>
              <button
                type="button"
                onClick={() => setShowHistory(false)}
                className={`w-8 h-8 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] flex items-center justify-center cursor-pointer transition-colors ${FOCUS}`}
                aria-label="Close history"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {transactions.length === 0 ? (
              <p className="text-[11px] font-black uppercase tracking-[0.18em] text-[#8e95a2] py-10 text-center">
                No transactions yet
              </p>
            ) : (
              <div className="flex flex-col gap-1.5 max-h-72 overflow-y-auto pr-0.5">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="px-3 py-2.5 border border-[#252830] bg-[#101216] flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 truncate">
                      <span
                        className={`font-black uppercase mr-2 text-[10px] tracking-wider ${
                          tx.amount < 0
                            ? "text-rose-400"
                            : "text-[var(--accent)]"
                        }`}
                      >
                        {tx.type}
                      </span>
                      <span className="text-white font-bold">
                        {tx.cardName || tx.description}
                      </span>
                    </div>
                    <span className="font-black text-white tabular-nums shrink-0">
                      {tx.amount < 0 ? "-" : "+"}
                      {Math.abs(tx.amount).toLocaleString()}G
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
