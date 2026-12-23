import React, { useEffect, useMemo, useState } from "react";
import {
  Award,
  Bell,
  Check,
  ChevronLeft,
  ChevronRight,
  Layers,
  Lock,
  LogOut,
  MoonStar,
  Plus,
  Search,
  Skull,
  SlidersHorizontal,
  Sparkles,
  Star,
  SunMedium,
  Swords,
  User,
  X,
} from "lucide-react";
import {
  ActiveScreen,
  BotOpponent,
  FetishItem,
  Performer,
  Rarity,
  UserProfile,
} from "../types/game";
import { GameCard, RARITY_CARD_STYLES } from "./GameCard";
import { CardInspect3DModal } from "./CardInspect3DModal";
import { ConfettiCelebration } from "./ConfettiCelebration";
import { MobileRaritySliders } from "./MobileRaritySliders";
import { api, AvatarItem } from "../api/client";
import {
  isFeedbackMuted,
  playLevelUpChime,
  setFeedbackMuted,
} from "../utils/feedback";
import { loadBentoSettings, saveBentoSetting } from "../utils/bentoSettings";
import { buildCardGalleryEntries } from "../utils/galleryEntries";
import { parseVideoUrlAndStart } from "../utils/videoTimestamp";
import type { ColorMode } from "../utils/theme";
import { DeckBuilderModal } from "./DeckBuilderModal";
import { CollectionExchangePanel } from "./exchange/CollectionExchangePanel";
import { CardMarketTerminal } from "./exchange/CardMarketTerminal";
import { SocialCollectionHubModal } from "./SocialCollectionHubModal";

/* ───────────── Types you can move to ../types/game later ───────────── */

export type LevelRewardKind = "gold" | "card" | "unlock" | "title";

export interface LevelReward {
  level: number;
  kind: LevelRewardKind;
  label: string;
  /** Gold amount, used when kind === "gold" */
  amount?: number;
  claimed?: boolean;
  /** Overrides the small tag above the label (e.g. "Milestone") */
  tag?: string;
}

export interface SeasonVillain {
  name: string;
  title: string;
  season: string;
  imageUrl: string;
  blurb?: string;
}

type ProfileTab = "rewards" | "cards";

interface CollectionScreenProps {
  ownedCards: Performer[];
  allCatalogCards?: Performer[];
  wishlistCardIds?: string[];
  isAdmin?: boolean;
  colorMode?: ColorMode;
  onToggleColorMode?: () => void;
  onOpenInbox?: () => void;
  inboxUnreadCount?: number;
  onLogout?: () => void;
  onNavigate: (screen: ActiveScreen) => void;

  /** Total cards in the catalog, for "9/89" and the completion stat */
  catalogCount?: number;

  playerName?: string;
  playerImageUrl?: string;
  /** expToNext = EXP needed to finish the current level */
  level?: number;
  exp?: number;
  expToNext?: number;

  /** Falls back to a placeholder track when omitted */
  rewards?: LevelReward[];
  onClaimLevelReward?: (level: number) => void;
  onClaimAllLevelRewards?: () => void;

  villain?: SeasonVillain;
  bots?: BotOpponent[];
  initialTab?: ProfileTab;
  avatars?: AvatarItem[];
  ownedAvatarIds?: string[];
  currentAvatarId?: string;
  onSelectAvatar?: (avatarId: string) => Promise<void> | void;
  fetishes?: FetishItem[];
  selectedFetish?: string;
  relationshipSlots?: UserProfile["relationshipSlots"];
  userCoins?: number;
  userStats?: UserProfile["stats"];
  userShards?: number;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onRefreshData?: () => Promise<void>;
  onUseInBattle?: (cardId: string) => void;
  onSavePreferences?: (payload: {
    fetish: string;
    relationshipSlots: NonNullable<UserProfile["relationshipSlots"]>;
  }) => Promise<void> | void;
}

/* ───────────── Shared style tokens (same as the dashboard) ───────────── */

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
const CARD_FIT =
  "!w-full !min-w-0 !max-w-full !h-auto !max-h-none !min-h-[14rem] aspect-[8/11] md:aspect-[3/4]";

const RARITY_ORDER: Rarity[] = ["Legendary", "Epic", "Rare", "Common"];
const STAT_BARS: { key: keyof Performer["attributes"]; label: string }[] = [
  { key: "face", label: "Face" },
  { key: "ass", label: "Ass" },
  { key: "kink", label: "Kink" },
  { key: "breasts", label: "Bust" },
  { key: "nasty", label: "Nasty" },
  { key: "pop", label: "Pop" },
];
const TABS: { id: ProfileTab; label: string }[] = [
  { id: "rewards", label: "Profile" },
  { id: "cards", label: "Cards" },
];
const REWARD_TAGS: Record<LevelRewardKind, string> = {
  gold: "Gold reward",
  card: "Free card",
  unlock: "Unlocks",
  title: "New title",
};

const PLACEHOLDER_MILESTONES: Record<
  number,
  { kind: LevelRewardKind; label: string }
> = {
  5: { kind: "card", label: "Rare Card + Best of Five" },
  10: { kind: "card", label: "Epic Card + New Title" },
  15: { kind: "card", label: "Legendary Card" },
  20: { kind: "card", label: "Legendary Card + Survival" },
};

function buildPlaceholderRewards(level: number): LevelReward[] {
  const start = Math.max(1, level - 2);
  return Array.from({ length: 9 }, (_, i): LevelReward => {
    const lv = start + i;
    const milestone = PLACEHOLDER_MILESTONES[lv];
    if (milestone) {
      return { level: lv, kind: milestone.kind, label: milestone.label, tag: "Milestone" };
    }
    const amount = 100 + lv * 50;
    return { level: lv, kind: "gold", label: "Gold", amount };
  });
}

/* ───────────── Flat SVG Gauges (no glow) ───────────── */

function ExpRingGauge({
  exp,
  expToNext,
  pct,
}: {
  exp: number;
  expToNext: number;
  pct: number;
}) {
  const size = 92;
  const stroke = 7;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  // 260-degree open arc at bottom
  const arcLength = circumference * (260 / 360);
  const clampedPct = Math.max(0, Math.min(100, pct));
  const filledLength = arcLength * (clampedPct / 100);

  return (
    <div className="relative w-[92px] h-[92px] shrink-0 flex items-center justify-center">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="rotate-[140deg]"
        aria-hidden="true"
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="rgba(255,255,255,0.09)"
          strokeWidth={stroke}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="butt"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeDasharray={`${filledLength} ${circumference}`}
          strokeLinecap="butt"
          className="transition-all duration-300"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className="font-display text-sm font-black tabular-nums text-white">
          {exp.toLocaleString()}
          <span className="text-[10px] text-[#8e95a2]">/{expToNext.toLocaleString()}</span>
        </span>
        <span className="mt-1 text-[8px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
          EXP
        </span>
      </div>
    </div>
  );
}

function ThreatArcGauge({ active }: { active: boolean }) {
  // 4 flat segmented blocks forming a 180-degree semicircle
  const pct = active ? 75 : 0;
  const radius = 34;
  const stroke = 6;
  const arcLen = Math.PI * radius;
  const fillLen = arcLen * (pct / 100);

  return (
    <div className="relative w-[88px] h-[52px] shrink-0 flex flex-col items-center justify-end">
      <svg
        width="88"
        height="48"
        viewBox="0 0 88 48"
        className="overflow-visible"
        aria-hidden="true"
      >
        <path
          d="M 10 44 A 34 34 0 0 1 78 44"
          fill="none"
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
          strokeDasharray="24 4"
        />
        {active && (
          <path
            d="M 10 44 A 34 34 0 0 1 78 44"
            fill="none"
            stroke="#f43f5e"
            strokeWidth={stroke}
            strokeDasharray={`${fillLen} ${arcLen}`}
          />
        )}
      </svg>
      <span className="absolute bottom-0 text-[8px] font-black uppercase tracking-[0.2em] text-rose-400">
        {active ? "Danger" : "Idle"}
      </span>
    </div>
  );
}

/* ───────────── Small pieces ───────────── */

const Coin: React.FC = () => (
  <span className="w-4 h-4 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[9px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

function Art({
  src,
  alt,
  className,
  fallback,
}: {
  src: string;
  alt: string;
  className: string;
  fallback: React.ReactNode;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return <div className="absolute inset-0 grid place-items-center">{fallback}</div>;
  }
  return (
    <img
      src={src}
      alt={alt}
      draggable={false}
      decoding="async"
      onError={() => setFailedSrc(src)}
      className={className}
    />
  );
}

function RewardIcon({ kind, inverted }: { kind: LevelRewardKind; inverted: boolean }) {
  const tone = inverted ? "text-[var(--accent-fg)]" : "text-[var(--accent)]";
  if (kind === "gold") return <Coin />;
  if (kind === "card") return <Sparkles className={`w-4 h-4 shrink-0 ${tone}`} />;
  if (kind === "unlock") return <Swords className={`w-4 h-4 shrink-0 ${tone}`} />;
  return <Award className={`w-4 h-4 shrink-0 ${tone}`} />;
}

function formatRewardTitle(reward: LevelReward): string {
  return reward.kind === "gold" && reward.amount !== undefined
    ? `${reward.amount.toLocaleString()} Gold`
    : reward.label;
}

function RewardRow({
  reward,
  level,
  expRemaining,
  onClaim,
}: {
  reward: LevelReward;
  level: number;
  expRemaining: number;
  onClaim?: (level: number) => void;
}) {
  const state = reward.claimed
    ? "claimed"
    : reward.level <= level
    ? "claimable"
    : "locked";
  const isNext = state === "locked" && reward.level === level + 1;
  const isMilestone =
    reward.tag?.toLowerCase() === "milestone" || reward.kind === "card";
  const tag = reward.tag ?? REWARD_TAGS[reward.kind];
  const title = formatRewardTitle(reward);

  const shell =
    state === "claimable"
      ? "bg-[#101216] border-[var(--accent)]/70"
      : state === "claimed"
      ? "bg-[#101216] border-[#252830] opacity-50"
      : isMilestone
      ? "bg-[#181b22] border-white/65"
      : "bg-[#101216] border-[#252830]";

  return (
    <div
      className={`relative flex items-center gap-3 border px-3 py-2.5 transition-colors ${CUT_SM} ${shell}`}
    >
      <span
        className={`w-14 h-10 shrink-0 flex items-center justify-center font-display text-sm font-black italic tabular-nums border ${
          isMilestone && state !== "claimed"
            ? "bg-[#0b0c0e] text-white border-white/40"
            : "bg-[#0b0c0e] text-white border-[#252830]"
        }`}
      >
        LVL {reward.level}
      </span>

      <span className="min-w-0 flex-1">
        <span
          className={`block text-[9px] font-black uppercase tracking-[0.2em] ${
            isMilestone && state !== "claimed" ? "text-white/75" : "text-[#8e95a2]"
          }`}
        >
          {tag}
        </span>
        <span className="mt-0.5 flex items-center gap-1.5 text-xs sm:text-sm font-bold truncate text-white">
          <RewardIcon kind={reward.kind} inverted={false} />
          <span className="truncate">{title}</span>
        </span>
      </span>

      {state === "claimed" && (
        <span className="shrink-0 inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
          <Check className="w-3.5 h-3.5 text-[var(--accent)]" />
          Claimed
        </span>
      )}

      {state === "claimable" &&
        (onClaim ? (
          <button
            type="button"
            onClick={() => onClaim(reward.level)}
            className={`shrink-0 h-8 px-3 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black italic uppercase tracking-wider flex items-center gap-1 transition cursor-pointer hover:brightness-110 active:scale-[0.98] ${CTA_CUT} ${FOCUS}`}
          >
            Claim
            <ChevronRight className="w-3 h-3 stroke-[3]" />
          </button>
        ) : (
          <span className="shrink-0 text-[9px] font-black uppercase tracking-[0.2em] text-[var(--accent)]">
            Unclaimed
          </span>
        ))}

      {state === "locked" && (
        <span className="shrink-0 text-right">
          {isNext && (
            <span className="block text-[10px] font-black tabular-nums text-[var(--accent)]">
              {expRemaining.toLocaleString()} EXP to go
            </span>
          )}
          <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
            {isMilestone ? (
              <Star className="w-3.5 h-3.5 text-white fill-white" />
            ) : (
              <>
                <Lock className="w-3 h-3" />
                Locked
              </>
            )}
          </span>
        </span>
      )}
    </div>
  );
}

/* ───────────── Screen ───────────── */

export const CollectionScreen: React.FC<CollectionScreenProps> = ({
  ownedCards,
  allCatalogCards = [],
  wishlistCardIds = [],
  isAdmin = false,
  onNavigate,
  catalogCount,
  playerName = "Player",
  playerImageUrl = `${import.meta.env.BASE_URL}assets/player-character.png`,
  level = 1,
  exp = 0,
  expToNext = 100,
  rewards,
  onClaimLevelReward: _onClaimLevelReward,
  onClaimAllLevelRewards,
  villain: suppliedVillain,
  bots = [],
  initialTab = "cards",
  avatars = [],
  ownedAvatarIds = [],
  currentAvatarId = "",
  onSelectAvatar,
  fetishes = [],
  selectedFetish = "",
  relationshipSlots = [],
  userCoins = 0,
  userStats,
  userShards = 0,
  onUserUpdated,
  onRefreshData,
  onUseInBattle,
  onSavePreferences,
  colorMode = "dark",
  onToggleColorMode,
  onOpenInbox,
  inboxUnreadCount = 0,
  onLogout,
}) => {
  const [upgradingCard, setUpgradingCard] = useState(false);
  const [celebrateUpgrade, setCelebrateUpgrade] = useState(false);
  const [tab, setTab] = useState<ProfileTab>(initialTab);
  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);
  const [showAvatarPicker, setShowAvatarPicker] = useState(false);
  const [showPreferences, setShowPreferences] = useState(false);
  const [preferenceFetish, setPreferenceFetish] = useState(selectedFetish);
  const [preferenceSlots, setPreferenceSlots] = useState<
    NonNullable<UserProfile["relationshipSlots"]>
  >(
    [1, 2, 3].map((slot) => {
      const saved = relationshipSlots.find((x) => x.slot === slot);
      return { slot, cardId: saved?.cardId ?? null, role: saved?.role ?? "" };
    })
  );
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [activePreferenceSlot, setActivePreferenceSlot] = useState(1);
  const [liveVillain, setLiveVillain] = useState<SeasonVillain | null>(null);
  const [savingAvatarId, setSavingAvatarId] = useState<string | null>(null);
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => isFeedbackMuted());
  const [showcaseIds, setShowcaseIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem("profile_showcase_ids");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [editingShowcaseSlot, setEditingShowcaseSlot] = useState<number | null>(null);
  const [showcaseInspectCard, setShowcaseInspectCard] = useState<Performer | null>(null);
  const [claimedMilestones, setClaimedMilestones] = useState<number[]>(() => {
    try {
      const raw = localStorage.getItem("vault_claimed_milestones");
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  const [bentoBgMode, setBentoBgMode] = useState<"blur" | "gradient" | "solid">(
    () => loadBentoSettings().bgMode
  );
  const [bentoBgColor, setBentoBgColor] = useState<string>(
    () => loadBentoSettings().bgColor
  );
  const [bentoGradC1, setBentoGradC1] = useState<string>(
    () => loadBentoSettings().gradientColor1
  );
  const [bentoGradC2, setBentoGradC2] = useState<string>(
    () => loadBentoSettings().gradientColor2
  );
  const [bentoGradDir, setBentoGradDir] = useState<"bottom" | "diagonal">(
    () => loadBentoSettings().gradientDir
  );
  const [bentoBlurPct, setBentoBlurPct] = useState<number>(
    () => loadBentoSettings().blurPct
  );
  const [bentoHeroMode, setBentoHeroMode] = useState<"cards" | "full_image">(
    () => loadBentoSettings().heroMode
  );
  const [showDeckBuilder, setShowDeckBuilder] = useState(false);
  const [deckPreselectCardId, setDeckPreselectCardId] = useState<string | null>(null);
  const [showSocialHub, setShowSocialHub] = useState(false);

  const updateBentoSetting = (
    key:
      | "bento_bg_mode"
      | "bento_blur_pct"
      | "bento_hero_mode"
      | "bento_bg_color"
      | "bento_grad_c1"
      | "bento_grad_c2"
      | "bento_grad_dir",
    value: string
  ) => saveBentoSetting(key, value);

  useEffect(() => {
    let active = true;
    api.seasons
      .list()
      .then(({ seasons }) => {
        if (!active) return;
        const current = seasons.find((season) => season.status === "active");
        if (!current) {
          setLiveVillain(null);
          return;
        }
        const encounter =
          current.encounters.find((item) => item.type === "final_boss") ??
          current.encounters.find((item) => item.type === "elite");
        const bot = encounter
          ? bots.find((item) => item.id === encounter.botId)
          : undefined;
        if (!current || !encounter) {
          setLiveVillain(null);
          return;
        }
        setLiveVillain({
          name: bot?.name ?? encounter.name,
          title: bot?.title ?? "Season Final Encounter",
          season: current.name,
          imageUrl: bot?.bannerUrl || bot?.avatarUrl || current.bannerUrl || "",
          blurb: bot?.bio || encounter.description || current.description,
        });
      })
      .catch(() => {
        if (active) setLiveVillain(null);
      });
    return () => {
      active = false;
    };
  }, [bots]);

  const villain = suppliedVillain ?? liveVillain;
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"ovr-desc" | "ovr-asc" | "name-asc">("ovr-desc");
  const [selectedRarities, setSelectedRarities] = useState<Rarity[]>([]);
  const [selectedSeries, setSelectedSeries] = useState("all");
  const [selectedCountry, setSelectedCountry] = useState("all");
  const [selectedId, setSelectedId] = useState(ownedCards[0]?.id ?? "");
  const ownedCardIdSet = useMemo(
    () => new Set(ownedCards.map((c) => c.id)),
    [ownedCards]
  );
  const [visibleCount, setVisibleCount] = useState(24);
  const [showSetsView, setShowSetsView] = useState(false);
  const [showScenesView, setShowScenesView] = useState(false);
  const [showInstancesView, setShowInstancesView] = useState(false);
  const [terminalCardId, setTerminalCardId] = useState<string | null>(null);
  const [exchangeToast, setExchangeToast] = useState<string | null>(null);
  const [galleryChar, setGalleryChar] = useState<Performer | null>(null);
  const [activeClipIdx, setActiveClipIdx] = useState(0);
  const [sceneGallery, setSceneGallery] = useState<
    {
      cardId: string;
      cardName: string;
      portraitUrl: string;
      cardLevel: number;
      scenes: {
        sceneId: string;
        name: string;
        category: "victory" | "defeat" | "other";
        requiredCardLevel: number;
        unlocked: boolean;
        assetUrl: string | null;
      }[];
    }[]
  >([]);
  const [replayScene, setReplayScene] = useState<{
    name: string;
    cardName: string;
    category: string;
    assetUrl: string;
  } | null>(null);
  const [upgradingCardLevel, setUpgradingCardLevel] = useState(false);
  const [upgradeSuccessMsg, setUpgradeSuccessMsg] = useState<string | null>(null);
  const [upgradeCardError, setUpgradeCardError] = useState<string | null>(null);
  const [wishlistBusyId, setWishlistBusyId] = useState<string | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  useEffect(() => {
    setVisibleCount(24);
  }, [searchQuery, sortBy, selectedRarities, selectedSeries, selectedCountry]);
  const [popupCard, setPopupCard] = useState<Performer | null>(null);

  const allSeries = useMemo(
    () => Array.from(new Set(ownedCards.map((c) => c.series))).filter(Boolean),
    [ownedCards]
  );
  const allCountries = useMemo(
    () => Array.from(new Set(ownedCards.map((c) => c.countryCode))).filter(Boolean),
    [ownedCards]
  );
  const rarityCounts = useMemo(() => {
    const counts: Record<Rarity, number> = {
      Legendary: 0,
      Epic: 0,
      Rare: 0,
      Common: 0,
    };
    ownedCards.forEach((c) => {
      counts[c.rarity] += 1;
    });
    return counts;
  }, [ownedCards]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ownedCards
      .filter((card) => {
        if (selectedRarities.length > 0 && !selectedRarities.includes(card.rarity))
          return false;
        if (selectedSeries !== "all" && card.series !== selectedSeries) return false;
        if (selectedCountry !== "all" && card.countryCode !== selectedCountry) return false;
        if (q) {
          const match =
            card.name.toLowerCase().includes(q) ||
            card.series.toLowerCase().includes(q) ||
            card.countryCode.toLowerCase().includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === "ovr-desc") return b.overall - a.overall;
        if (sortBy === "ovr-asc") return a.overall - b.overall;
        return a.name.localeCompare(b.name);
      });
  }, [ownedCards, searchQuery, sortBy, selectedRarities, selectedSeries, selectedCountry]);

  useEffect(() => {
    if (filteredCards.length > 0 && !filteredCards.some((c) => c.id === selectedId)) {
      setSelectedId(filteredCards[0].id);
    }
  }, [filteredCards, selectedId]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPopupCard(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleRarity = (r: Rarity) => {
    setSelectedRarities((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  };
  const resetFilters = () => {
    setSearchQuery("");
    setSortBy("ovr-desc");
    setSelectedRarities([]);
    setSelectedSeries("all");
    setSelectedCountry("all");
  };
  const hasActiveFilters =
    searchQuery.trim() !== "" ||
    selectedRarities.length > 0 ||
    selectedSeries !== "all" ||
    selectedCountry !== "all";

  // Profile numbers, all derived from props
  const squadOvr = ownedCards.length
    ? Math.round(ownedCards.reduce((s, c) => s + c.overall, 0) / ownedCards.length)
    : 0;
  const completionPct =
    catalogCount && catalogCount > 0
      ? Math.round((ownedCards.length / catalogCount) * 100)
      : null;
  const expPct = expToNext > 0 ? Math.min(100, Math.round((exp / expToNext) * 100)) : 0;
  const expRemaining = Math.max(0, expToNext - exp);

  const rewardRows = useMemo(
    () => rewards ?? buildPlaceholderRewards(level),
    [rewards, level]
  );
  const claimable = rewardRows.filter((r) => !r.claimed && r.level <= level);
  // Promote the primary claimable reward to the top full-width accent banner
  const featuredClaim = claimable[0] ?? null;
  void featuredClaim;
  void RewardRow;

  // Standalone full-page gallery showcase when a model is opened
  if (tab === "cards" && showScenesView && galleryChar) {
    const liveGalleryChar = ownedCards.find((c) => c.id === galleryChar.id) ?? galleryChar;
    const progChar = sceneGallery.find((c) => c.cardId === liveGalleryChar.id);
    const cardLv = liveGalleryChar.cardLevel ?? 1;
    const { entries, unlockedEntries } = buildCardGalleryEntries(liveGalleryChar, progChar);
    const safeIdx = Math.min(activeClipIdx, Math.max(0, unlockedEntries.length - 1));
    const currentClip = unlockedEntries[safeIdx] ?? unlockedEntries[0];

    return (
    <main className="flex min-h-0 flex-1 flex-col overflow-y-auto touch-pan-y bg-[#08090c] text-zinc-100 lg:overflow-hidden">
      <div className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-5 px-4 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4 sm:px-6 lg:min-h-0 lg:gap-6 lg:px-8 lg:pb-8 lg:pt-6">

        {/* Top bar */}
        <header className="flex shrink-0 items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => setGalleryChar(null)}
            className={`group inline-flex h-10 cursor-pointer items-center gap-2 border border-[#262a33] bg-[#101217] px-4 text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300 transition hover:border-[var(--accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${CTA_CUT}`}
          >
            <ChevronLeft className="h-4 w-4 transition group-hover:-translate-x-0.5" />
            Back
          </button>

          <div className="flex items-center gap-3 text-[11px] text-zinc-500">
            <span className="hidden uppercase tracking-[0.18em] md:inline">Character Archive</span>
            <span className="hidden h-3 w-px bg-zinc-800 md:inline-block" />
            <span className="font-semibold tabular-nums text-zinc-200">
              {unlockedEntries.length} / {entries.length}
              <span className="ml-1.5 font-normal text-zinc-500">unlocked</span>
            </span>
          </div>
        </header>

        {/* Character heading */}
        <section className="flex shrink-0 flex-col gap-2 border-b border-[#20242d] pb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <span className="border border-[var(--accent)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                {galleryChar.rarity}
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                Level {cardLv}
              </span>
            </div>
            <h1 className="mt-3 break-words text-2xl font-black uppercase leading-tight tracking-tight text-white sm:text-3xl lg:text-4xl">
              {galleryChar.name}
            </h1>
          </div>
          <p className="text-xs text-zinc-500 sm:text-right">Select a memory to revisit</p>
        </section>

        {/* Viewer + details, gallery panel */}
        <div className="grid min-h-0 flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_380px]">

          {/* Stage */}
          <section className="flex min-w-0 flex-col gap-3 lg:min-h-0">
            <div
              className={`relative aspect-[4/3] w-full overflow-hidden border border-[#262a33] bg-black sm:aspect-[16/9] lg:aspect-auto lg:min-h-0 lg:flex-1 ${CUT_SM}`}
            >
              {currentClip?.isVideo && currentClip.url ? (() => {
                const { baseUrl, startSeconds } = parseVideoUrlAndStart(currentClip.url);
                return (
                  <video
                    key={currentClip.url}
                    src={baseUrl}
                    controls={false}
                    autoPlay
                    muted
                    loop
                    playsInline
                    onLoadedMetadata={(e) => {
                      if (startSeconds > 0) e.currentTarget.currentTime = startSeconds;
                    }}
                    className="absolute inset-0 h-full w-full object-contain"
                  />
                );
              })() : (
                <img
                  src={currentClip?.url ?? galleryChar.portraitUrl}
                  alt={galleryChar.name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-contain"
                />
              )}

              <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3 sm:p-4">
                <span className="border border-white/10 bg-black/70 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-zinc-200 backdrop-blur-sm">
                  {currentClip?.isVideo ? "Motion scene" : "Artwork"}
                </span>
                <span className="border border-white/10 bg-black/70 px-2.5 py-1.5 text-[10px] font-semibold tabular-nums text-zinc-200 backdrop-blur-sm">
                  {String(safeIdx + 1).padStart(2, "0")} / {String(unlockedEntries.length).padStart(2, "0")}
                </span>
              </div>
            </div>

            {/* Caption + navigation */}
            <div className="flex shrink-0 items-center justify-between gap-3 border border-[#262a33] bg-[#0d0f14] px-4 py-3 sm:px-5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-zinc-500">
                  Now viewing
                </p>
                <p className="mt-1 truncate text-sm font-semibold text-white sm:text-base">
                  {currentClip?.label ?? "Portrait"}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  aria-label="Previous scene"
                  disabled={unlockedEntries.length <= 1}
                  onClick={() =>
                    setActiveClipIdx(
                      (safeIdx - 1 + unlockedEntries.length) % unlockedEntries.length
                    )
                  }
                  className="grid h-11 w-11 cursor-pointer place-items-center border border-[#2a2f3a] bg-[#11141a] text-zinc-300 transition hover:border-[var(--accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#2a2f3a] disabled:hover:text-zinc-300 sm:h-10 sm:w-10"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next scene"
                  disabled={unlockedEntries.length <= 1}
                  onClick={() =>
                    setActiveClipIdx((safeIdx + 1) % unlockedEntries.length)
                  }
                  className="grid h-11 w-11 cursor-pointer place-items-center border border-[#2a2f3a] bg-[#11141a] text-zinc-300 transition hover:border-[var(--accent)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#2a2f3a] disabled:hover:text-zinc-300 sm:h-10 sm:w-10"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </section>

          {/* Side panel */}
          <aside className="flex min-w-0 flex-col gap-4 lg:min-h-0">

            {/* Scene details */}
            <div className="shrink-0 border border-[#262a33] bg-[#0d0f14]">
              <div className="border-b border-[#20242d] px-4 py-3.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                  Scene details
                </p>
                <h3 className="mt-1.5 line-clamp-2 break-words text-sm font-bold leading-snug text-white">
                  {currentClip?.label ?? "Portrait"}
                </h3>
              </div>

              <dl className="grid grid-cols-4 divide-x divide-[#20242d]">
                <div className="px-3 py-3">
                  <dt className="text-[9px] uppercase tracking-wider text-zinc-500">Scene</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-white">
                    {String(safeIdx + 1).padStart(2, "0")}
                  </dd>
                </div>
                <div className="px-3 py-3">
                  <dt className="text-[9px] uppercase tracking-wider text-zinc-500">Type</dt>
                  <dd className="mt-1 text-sm font-semibold text-white">
                    {currentClip?.isVideo ? "Motion" : "Still"}
                  </dd>
                </div>
                <div className="px-3 py-3">
                  <dt className="text-[9px] uppercase tracking-wider text-zinc-500">Unlocked</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-white">
                    {unlockedEntries.length}
                  </dd>
                </div>
                <div className="px-3 py-3">
                  <dt className="text-[9px] uppercase tracking-wider text-zinc-500">Locked</dt>
                  <dd className="mt-1 text-sm font-semibold tabular-nums text-zinc-400">
                    {entries.length - unlockedEntries.length}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Gallery */}
            <div className="flex flex-col border border-[#262a33] bg-[#0d0f14] lg:min-h-0 lg:flex-1">
              <div className="shrink-0 border-b border-[#20242d] px-4 py-3.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-zinc-500">
                      Collection
                    </p>
                    <h2 className="mt-1 text-sm font-black uppercase tracking-wide text-white">
                      Scene Gallery
                    </h2>
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-zinc-300">
                    {unlockedEntries.length}
                    <span className="text-zinc-600"> / {entries.length}</span>
                  </span>
                </div>

                <div className="mt-3 h-1 overflow-hidden bg-[#1c2028]">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-500"
                    style={{
                      width: `${entries.length > 0
                        ? (unlockedEntries.length / entries.length) * 100
                        : 0}%`
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 content-start gap-3 p-3 sm:grid-cols-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:grid-cols-2">
                {entries.map((entry, idx) => {
                  const unlockedIdx = entry.unlocked
                    ? unlockedEntries.findIndex(
                        (u) => u.label === entry.label && u.url === entry.url
                      )
                    : -1;
                  const isActive = entry.unlocked && unlockedIdx === safeIdx;

                  return (
                    <button
                      key={`${entry.label}-${idx}`}
                      type="button"
                      disabled={!entry.unlocked}
                      aria-current={isActive ? "true" : undefined}
                      aria-label={
                        entry.unlocked
                          ? `View ${entry.label}`
                          : `Locked scene, requires level ${entry.requiredLevel}`
                      }
                      onClick={() => {
                        if (entry.unlocked && unlockedIdx >= 0) {
                          setActiveClipIdx(unlockedIdx);
                        }
                      }}
                      className={`group flex min-w-0 flex-col overflow-hidden border text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] ${
                        !entry.unlocked
                          ? "cursor-not-allowed border-[#1a1d24] bg-[#0b0c10]"
                          : isActive
                            ? "cursor-pointer border-[var(--accent)] bg-[#0d0f14]"
                            : "cursor-pointer border-[#262a33] bg-[#0d0f14] hover:-translate-y-0.5 hover:border-zinc-600"
                      } ${CUT_SM}`}
                    >
                      <span className="relative block aspect-[4/3] overflow-hidden bg-[#0b0d11]">
                        {entry.unlocked && !entry.isVideo && entry.url ? (
                          <img
                            src={entry.url}
                            alt=""
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                          />
                        ) : entry.unlocked ? (
                          <span className="absolute inset-0 grid place-items-center bg-gradient-to-br from-[#1a1d24] to-[#0b0d11]">
                            <span className="grid h-9 w-9 place-items-center border border-[var(--accent)] text-xs text-[var(--accent)]">
                              ▶
                            </span>
                          </span>
                        ) : (
                          <span className="absolute inset-0 bg-[repeating-linear-gradient(135deg,#0b0c10_0px,#0b0c10_10px,#0f1117_10px,#0f1117_20px)]" />
                        )}

                        <span className="absolute left-2 top-2 bg-black/70 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-white">
                          {String(idx + 1).padStart(2, "0")}
                        </span>

                        {isActive && (
                          <span className="absolute right-2 top-2 bg-[var(--accent)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[var(--accent-fg)]">
                            Viewing
                          </span>
                        )}

                        {!entry.unlocked && (
                          <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-[#08090c]/85">
                            <Lock className="h-4 w-4 text-zinc-500" />
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                              Level {entry.requiredLevel}
                            </span>
                          </span>
                        )}
                      </span>

                      <span className="block px-3 py-2.5">
                        <span
                          className={`block truncate text-xs font-semibold ${
                            !entry.unlocked
                              ? "text-zinc-600"
                              : isActive
                                ? "text-[var(--accent)]"
                                : "text-zinc-200"
                          }`}
                        >
                          {entry.unlocked ? entry.label : "Locked memory"}
                        </span>
                        <span className="mt-0.5 block truncate text-[10px] text-zinc-500">
                          {entry.unlocked
                            ? entry.isVideo
                              ? "Motion scene"
                              : "Illustration"
                            : `Unlocks at level ${entry.requiredLevel}`}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="shrink-0 border-t border-[#20242d] px-4 py-3">
                <p className="text-[11px] leading-relaxed text-zinc-500">
                  New scenes are revealed as this card levels up.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
    );
  }

  return (
    <main className="flex-1 min-h-0 overflow-y-auto touch-pan-y lg:overflow-hidden bg-transparent text-white">
      <div className="max-w-[1400px] w-full h-full mx-auto px-0 md:px-6 pt-3 md:pt-4 pb-28 lg:pb-6 flex flex-col gap-3 md:gap-4">
        {/* ── Top bar: title, squad stats, Extras ── */}
        <header className="anim-enter-top px-3 pt-[env(safe-area-inset-top)] md:px-0 lg:pt-0 flex items-center justify-between gap-2 md:gap-3 shrink-0">
          <h1 className="min-w-0 truncate font-display text-base sm:text-2xl font-black italic uppercase tracking-tight">
            Player Profile
          </h1>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <div className="flex items-center border border-[#252830] bg-[#15171c]/90 divide-x divide-[#252830] overflow-hidden">
              <div className="px-2 sm:px-4 py-1.5 sm:py-2.5">
                <div className="text-[8px] sm:text-[9px] font-black tracking-[0.16em] sm:tracking-[0.2em] text-[#8e95a2] uppercase">
                  Squad
                </div>
                <div className="mt-0.5 font-display text-sm sm:text-lg font-black tabular-nums leading-none">
                  {squadOvr}
                  <span className="ml-0.5 sm:ml-1 text-[9px] sm:text-[10px] text-[var(--accent)]">OVR</span>
                </div>
              </div>
              <div className="px-2 sm:px-4 py-1.5 sm:py-2.5">
                <div className="text-[8px] sm:text-[9px] font-black tracking-[0.16em] sm:tracking-[0.2em] text-[#8e95a2] uppercase">
                  Cards
                </div>
                <div className="mt-0.5 font-display text-sm sm:text-lg font-black tabular-nums leading-none">
                  {ownedCards.length}
                  {catalogCount ? (
                    <span className="text-[10px] sm:text-xs text-[#8e95a2]">/{catalogCount}</span>
                  ) : null}
                </div>
              </div>
              {completionPct !== null && (
                <div className="hidden md:block px-4 py-2.5">
                  <div className="text-[9px] font-black tracking-[0.2em] text-[#8e95a2] uppercase">
                    Complete
                  </div>
                  <div className="mt-0.5 font-display text-lg font-black tabular-nums leading-none">
                    {completionPct}%
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowSocialHub(true)}
              className={`flex items-center gap-1.5 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#e5e7eb] hover:text-[var(--accent)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
              title="Goals, Clubs & Draft Events"
            >
              <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              <span className="hidden sm:inline text-xs sm:text-sm font-bold">Goals & Clubs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDeckPreselectCardId(null);
                setShowDeckBuilder(true);
              }}
              className={`flex items-center gap-1.5 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#e5e7eb] hover:text-[var(--accent)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
              title="Open Deck Builder"
            >
              <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-xs sm:text-sm font-bold">Decks</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate("admin")}
                aria-label="Open Extras"
                title="Extras — card catalog, TPDB imports, settings"
                className={`flex items-center gap-1.5 sm:gap-2 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
              >
                <SlidersHorizontal className="w-4 h-4 sm:w-5 sm:h-5" />
                <span className="hidden sm:inline text-sm font-bold">Extras</span>
              </button>
            )}
          </div>
        </header>

        {/* ── Body: stacked bento rail (left) + tabbed panel (right) ── */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left rail: desktop only (mobile shows this inside the Profile tab) */}
          <aside className="hidden lg:flex lg:col-span-5 flex-col gap-4 lg:h-full lg:min-h-0">
            {/* 1) Player Bento Card */}
            <div
              className={`anim-enter-left relative overflow-hidden border border-[#252830] bg-[#15171c] flex flex-row flex-1 min-h-[235px] ${CUT}`}
            >
              {/* Left 3/4 portrait crop */}
              <div className="relative w-[38%] sm:w-[40%] shrink-0 overflow-hidden bg-[#101216] border-r border-[#252830]">
                <Art
                  src={playerImageUrl}
                  alt={`${playerName} character`}
                  className="absolute inset-0 w-full h-full object-cover object-top select-none"
                  fallback={<User className="w-10 h-10 text-[#3a404d]" />}
                />
                <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#15171c] to-transparent" />
              </div>

              {/* Right player stats, gauge & actions */}
              <div className="flex-1 min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-3">
                {/* Badge + Name */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="shrink-0 bg-[var(--accent)] text-[var(--accent-fg)] px-2 py-1 text-[10px] font-black uppercase tracking-[0.16em] leading-none">
                    LVL {level}
                  </span>
                  <h2 className="font-display text-lg sm:text-2xl font-black italic uppercase tracking-tight leading-none truncate">
                    {playerName}
                  </h2>
                </div>

                {/* Circular EXP Gauge + next level readout */}
                <div className="flex items-center gap-4">
                  <ExpRingGauge exp={exp} expToNext={expToNext} pct={expPct} />
                  <div className="min-w-0">
                    <div className="text-[9px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                      Next Level
                    </div>
                    <div className="mt-0.5 font-display text-base sm:text-lg font-black italic uppercase text-white leading-tight">
                      LVL {level + 1}
                    </div>
                    <div className="mt-1 text-[11px] font-bold tabular-nums text-[var(--accent)]">
                      {expRemaining.toLocaleString()} EXP left
                    </div>
                  </div>
                </div>

                {/* Flat esports action buttons */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowAvatarPicker(true)}
                    className={`h-8 px-2.5 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[10px] font-black uppercase tracking-[0.12em] text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer truncate ${FOCUS}`}
                  >
                    <User className="w-3 h-3 shrink-0" />
                    <span className="truncate">Avatar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPreferenceFetish(selectedFetish);
                      setPreferenceSlots(
                        [1, 2, 3].map((slot) => {
                          const saved = relationshipSlots.find((x) => x.slot === slot);
                          return {
                            slot,
                            cardId: saved?.cardId ?? null,
                            role: saved?.role ?? "",
                          };
                        })
                      );
                      setShowPreferences(true);
                    }}
                    className={`h-8 px-2.5 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[10px] font-black uppercase tracking-[0.12em] text-zinc-300 hover:text-white flex items-center justify-center gap-1.5 transition-colors cursor-pointer truncate ${FOCUS}`}
                  >
                    <span className="truncate">Story Prefs</span>
                  </button>
                </div>
              </div>
            </div>

            {/* 2) Season Villain Bento Card */}
            <div
              style={{ animationDelay: "70ms" }}
              className={`anim-enter-left relative overflow-hidden border border-rose-500/25 bg-gradient-to-br from-[#231015] via-[#171115] to-[#121318] flex flex-row flex-1 min-h-[215px] ${CUT}`}
            >
              {/* Left 3/4 villain portrait crop */}
              <div className="relative w-[38%] sm:w-[40%] shrink-0 overflow-hidden bg-[#120b0e] border-r border-rose-500/20">
                {villain ? (
                  <Art
                    src={villain.imageUrl}
                    alt={villain.name}
                    className="absolute inset-0 w-full h-full object-cover object-top select-none"
                    fallback={<Skull className="w-10 h-10 text-rose-500/40" />}
                  />
                ) : (
                  <div className="absolute inset-0 grid place-items-center">
                    <Skull className="h-10 w-10 text-zinc-600" />
                  </div>
                )}
                <div className="pointer-events-none absolute inset-y-0 right-0 w-8 bg-gradient-to-l from-[#171115] to-transparent" />
              </div>

              {/* Right villain lore + flat threat arc gauge */}
              <div className="flex-1 min-w-0 p-4 sm:p-5 flex flex-col justify-between gap-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 bg-rose-500/90 text-white px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em]">
                      Season Villain
                    </span>
                    {villain?.season && (
                      <span className="text-[9px] font-black uppercase tracking-[0.18em] text-rose-300/75 truncate">
                        {villain.season}
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 font-display text-lg sm:text-2xl font-black italic uppercase tracking-tight leading-none text-rose-400 truncate">
                    {villain?.name ?? "No Active Villain"}
                  </h3>
                  <div className="mt-1 text-[11px] font-bold uppercase tracking-wider text-zinc-300 truncate">
                    {villain?.title ?? "Next campaign pending"}
                  </div>
                  {villain?.blurb && (
                    <p className="mt-1 text-[11px] text-[#9ca3af] leading-snug line-clamp-2">
                      {villain.blurb}
                    </p>
                  )}
                </div>

                {/* Flat semicircle threat gauge */}
                <div className="flex items-end justify-between gap-3 pt-1">
                  <ThreatArcGauge active={Boolean(villain)} />
                  <span className="text-[9px] font-black uppercase tracking-[0.18em] text-rose-300/60">
                    {villain ? "Active Threat" : "Standby"}
                  </span>
                </div>
              </div>
            </div>
          </aside>

          {/* Right panel (full-width on mobile) */}
          <section
            style={{ animationDelay: "90ms" }}
            className={`anim-enter-right lg:col-span-7 relative border-y md:border border-[#252830] bg-transparent md:bg-[#15171c] flex flex-col lg:h-full lg:min-h-0 md:${CUT}`}
          >
            {/* Tabs */}
            <div
              role="tablist"
              aria-label="Profile sections"
              className="shrink-0 flex items-stretch border-b border-[#252830]"
            >
              {TABS.map((t) => {
                const active = tab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    role="tab"
                    id={`tab-${t.id}`}
                    aria-selected={active}
                    aria-controls={`panel-${t.id}`}
                    onClick={() => setTab(t.id)}
                    className={`relative flex-1 sm:flex-none px-4 sm:px-6 py-3.5 font-display text-sm sm:text-base font-black italic uppercase tracking-tight transition-colors cursor-pointer ${FOCUS} ${
                      active ? "text-white" : "text-[#8e95a2] hover:text-white"
                    }`}
                  >
                    {t.label}
                    {t.id === "cards" && (
                      <span className="ml-2 bg-[#0b0c0e] text-[var(--accent)] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic">
                        {ownedCards.length}
                        {catalogCount ? `/${catalogCount}` : ""}
                      </span>
                    )}
                    {t.id === "rewards" && claimable.length > 0 && (
                      <span className="ml-2 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic">
                        {claimable.length}
                      </span>
                    )}
                    {active && (
                      <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
                    )}
                  </button>
                );
              })}

              <span className="hidden sm:block flex-1" />

              {tab === "rewards" && onClaimAllLevelRewards && claimable.length > 1 && (
                <button
                  type="button"
                  onClick={onClaimAllLevelRewards}
                  className={`hidden sm:inline-flex items-center gap-1.5 self-center mr-3 h-8 px-3 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black italic uppercase tracking-wider transition cursor-pointer hover:brightness-110 ${CTA_CUT} ${FOCUS}`}
                >
                  Claim all ({claimable.length})
                  <ChevronRight className="w-3 h-3 stroke-[3]" />
                </button>
              )}
            </div>

            {/* Panel body */}
            <div
              role="tabpanel"
              id={`panel-${tab}`}
              aria-labelledby={`tab-${tab}`}
              className="flex-1 min-h-0 flex flex-col"
            >
              {tab === "rewards" ? (
                <div className="flex-1 min-h-0 lg:overflow-y-auto p-3 sm:p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-4 flex flex-col gap-3">
                  {/* Player Profile Card */}
                  <div className={`border border-[#252830] bg-[#101216] p-4 flex items-center gap-4 ${CUT_SM}`}>
                    <div className="h-20 w-16 shrink-0 overflow-hidden border border-[#252830] bg-[#15171c]">
                      <Art
                        src={playerImageUrl}
                        alt={playerName}
                        className="h-full w-full object-cover object-top"
                        fallback={<User className="w-8 h-8 text-[#3a404d] m-auto mt-5" />}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="bg-[var(--accent)] text-[var(--accent-fg)] px-2 py-0.5 text-[10px] font-black uppercase">
                          Lv. {level}
                        </span>
                        <span className="text-xs font-bold text-[#8e95a2]">
                          {expPct}% EXP
                        </span>
                      </div>
                      <h2 className="mt-1 truncate font-display text-xl font-black italic uppercase text-white">
                        {playerName}
                      </h2>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#1b1e26]">
                        <div
                          className="h-full bg-[var(--accent)]"
                          style={{ width: `${expPct}%` }}
                        />
                      </div>
                      <div className="mt-2 flex items-center gap-4 text-[11px] font-bold text-zinc-300">
                        <span>Squad {squadOvr} OVR</span>
                        <span>
                          {ownedCards.length}
                          {catalogCount ? `/${catalogCount}` : ""} Cards
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Merged Profile Stats & Currency Row */}
                  <div className={`grid grid-cols-4 border border-[#252830] bg-[#101216] divide-x divide-[#252830] ${CUT_SM}`}>
                    <div className="p-2.5 text-center">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                        Battles
                      </div>
                      <div className="mt-0.5 font-display text-sm font-black tabular-nums text-white">
                        {userStats?.battlesPlayed ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 text-center">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                        Wins
                      </div>
                      <div className="mt-0.5 font-display text-sm font-black tabular-nums text-[var(--accent)]">
                        {userStats?.wins ?? 0}
                      </div>
                    </div>
                    <div className="p-2.5 text-center">
                      <div className="text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                        Gold
                      </div>
                      <div className="mt-0.5 font-display text-sm font-black tabular-nums text-amber-300">
                        {userCoins.toLocaleString()}
                      </div>
                    </div>
                    <div className="p-2.5 text-center">
                      <div className="flex items-center justify-center gap-1 text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                        <img src="/assets/icons/shard.png" alt="" className="h-3.5 w-3.5 object-contain" />
                        <span>Shards</span>
                      </div>
                      <div className="mt-0.5 font-display text-sm font-black tabular-nums text-sky-300">
                        {userShards.toLocaleString()}
                      </div>
                    </div>
                  </div>

                  {/* Season Villain Card */}
                  <div className={`border border-[#252830] bg-[#101216] p-4 flex items-center justify-between gap-3 ${CUT_SM}`}>
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-16 w-14 shrink-0 overflow-hidden border border-rose-500/40 bg-[#15171c]">
                        {villain?.imageUrl ? (
                          <Art
                            src={villain.imageUrl}
                            alt={villain.name}
                            className="h-full w-full object-cover object-top"
                            fallback={<Skull className="w-6 h-6 text-rose-400 m-auto mt-4" />}
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center">
                            <Skull className="w-6 h-6 text-rose-400" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <span className="text-[10px] font-black uppercase tracking-wider text-rose-400">
                          {villain?.season || "Season Villain"}
                        </span>
                        <h3 className="truncate font-display text-base font-black italic uppercase text-white">
                          {villain?.name ?? "No Active Villain"}
                        </h3>
                        <p className="text-[11px] text-[#8e95a2] truncate">
                          {villain?.title ?? "Next campaign pending"}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate("season")}
                      className={`h-9 px-3.5 bg-rose-600 text-white text-[11px] font-black italic uppercase tracking-wider shrink-0 cursor-pointer ${CTA_CUT}`}
                    >
                      Challenge
                    </button>
                  </div>

                  {/* Trophy Showcase (Top 3 Pinned Cards) */}
                  {ownedCards.length > 0 && (
                    <div className={`border border-[#252830] bg-[#101216] p-4 space-y-3 ${CUT_SM}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Award className="w-4 h-4 text-[var(--accent)]" />
                          <h3 className="font-display text-sm font-black italic uppercase tracking-wider text-white">
                            Trophy Showcase
                          </h3>
                        </div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#8e95a2]">
                          Tap to 3D Inspect
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        {[0, 1, 2].map((slotIdx) => {
                          const topFallback = [...ownedCards]
                            .sort((a, b) => b.overall - a.overall)[slotIdx];
                          const pinned =
                            ownedCards.find((c) => c.id === showcaseIds[slotIdx]) ??
                            topFallback;
                          if (!pinned) return null;
                          const isEditing = editingShowcaseSlot === slotIdx;
                          return (
                            <div key={slotIdx} className="space-y-1">
                              <button
                                type="button"
                                onClick={() => setShowcaseInspectCard(pinned)}
                                className={`group relative aspect-[3/4] w-full overflow-hidden border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] transition cursor-pointer ${CUT_SM}`}
                              >
                                <img
                                  src={pinned.portraitUrl}
                                  alt={pinned.name}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-105"
                                />
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                                <span className="absolute left-1.5 top-1.5 bg-black/80 px-1.5 py-0.5 text-[9px] font-black text-[var(--accent)] tabular-nums">
                                  {pinned.overall}
                                </span>
                                <div className="absolute inset-x-0 bottom-0 p-1.5 text-left">
                                  <div
                                    style={{ color: "#FFFFFF" }}
                                    className="truncate text-[10px] font-black uppercase"
                                  >
                                    {pinned.name}
                                  </div>
                                </div>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingShowcaseSlot(isEditing ? null : slotIdx)
                                }
                                className="w-full py-1 text-[9px] font-black uppercase tracking-wider text-zinc-400 hover:text-[var(--accent)] cursor-pointer"
                              >
                                {isEditing ? "Cancel" : "Swap"}
                              </button>
                            </div>
                          );
                        })}
                      </div>

                      {editingShowcaseSlot !== null && (
                        <div className="border-t border-[#252830] pt-2.5">
                          <div className="mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Pick card for Showcase Slot {editingShowcaseSlot + 1}
                          </div>
                          <div className="flex gap-2 overflow-x-auto pb-1">
                            {ownedCards.slice(0, 15).map((c) => (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => {
                                  const next = [...showcaseIds];
                                  next[editingShowcaseSlot] = c.id;
                                  setShowcaseIds(next);
                                  setEditingShowcaseSlot(null);
                                  try {
                                    localStorage.setItem(
                                      "profile_showcase_ids",
                                      JSON.stringify(next)
                                    );
                                  } catch {
                                    // ignore
                                  }
                                }}
                                className="shrink-0 w-14 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] p-1 text-left cursor-pointer"
                              >
                                <img
                                  src={c.portraitUrl}
                                  alt={c.name}
                                  referrerPolicy="no-referrer"
                                  className="aspect-[3/4] w-full object-cover object-top"
                                />
                                <div className="mt-0.5 truncate text-[8px] font-bold text-zinc-200">
                                  {c.name}
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Vault Collection Milestones */}
                  <div className={`border border-[#252830] bg-[#101216] p-4 space-y-3 ${CUT_SM}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-amber-400" />
                        <h3 className="font-display text-sm font-black italic uppercase tracking-wider text-white">
                          Collection Milestones
                        </h3>
                      </div>
                      <span className="text-[11px] font-black tabular-nums text-[var(--accent)]">
                        {ownedCards.length}
                        {catalogCount ? `/${catalogCount}` : ""} Owned
                      </span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {[
                        { target: 5, reward: "Starter Collector" },
                        { target: 10, reward: "Vault Hunter" },
                        { target: 20, reward: "Elite Curator" },
                        { target: Math.max(25, catalogCount || 30), reward: "Master Vault" },
                      ].map((m) => {
                        const reached = ownedCards.length >= m.target;
                        const claimed = claimedMilestones.includes(m.target);
                        return (
                          <div
                            key={m.target}
                            className={`border p-2.5 flex flex-col justify-between gap-2 ${CUT_SM} ${
                              claimed
                                ? "border-emerald-500/40 bg-emerald-500/10"
                                : reached
                                ? "border-[var(--accent)] bg-[var(--accent)]/10"
                                : "border-[#252830] bg-[#15171c]"
                            }`}
                          >
                            <div>
                              <div className="text-[10px] font-black uppercase tracking-wider text-zinc-300">
                                {m.target} Cards
                              </div>
                              <div className="text-[10px] text-[#8e95a2] truncate">
                                {m.reward}
                              </div>
                            </div>
                            {claimed ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-emerald-400">
                                <Check className="w-3 h-3" /> Unlocked
                              </span>
                            ) : reached ? (
                              <button
                                type="button"
                                onClick={() => {
                                  const next = [...claimedMilestones, m.target];
                                  setClaimedMilestones(next);
                                  playLevelUpChime();
                      setCelebrateUpgrade(true);
                                  try {
                                    localStorage.setItem(
                                      "vault_claimed_milestones",
                                      JSON.stringify(next)
                                    );
                                  } catch {
                                    // ignore
                                  }
                                }}
                                className="w-full py-1 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black uppercase tracking-wider cursor-pointer"
                              >
                                Claim Badge
                              </button>
                            ) : (
                              <span className="text-[10px] font-bold tabular-nums text-zinc-500">
                                {ownedCards.length}/{m.target}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* App & Profile Settings */}
                  <div className={`border border-[#252830] bg-[#101216] p-4 space-y-4 ${CUT_SM}`}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
                        <h3 className="font-display text-sm font-black italic uppercase tracking-wider text-white">
                          Settings
                        </h3>
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#8e95a2]">
                        Avatar &amp; Home
                      </span>
                    </div>

                    {/* Change Avatar */}
                    {avatars.length > 0 && onSelectAvatar && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                          Change Avatar
                        </div>
                        <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                          {avatars.map((av) => {
                            const isOwnedAv =
                              ownedAvatarIds.length === 0 || ownedAvatarIds.includes(av.id);
                            const isCurrent = av.id === currentAvatarId;
                            return (
                              <button
                                key={av.id}
                                type="button"
                                disabled={!isOwnedAv || savingAvatarId === av.id}
                                onClick={async () => {
                                  if (!isOwnedAv || isCurrent) return;
                                  setSavingAvatarId(av.id);
                                  try {
                                    await onSelectAvatar(av.id);
                                  } finally {
                                    setSavingAvatarId(null);
                                  }
                                }}
                                title={av.name}
                                className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 transition ${
                                  isCurrent
                                    ? "border-[var(--accent)] ring-2 ring-[var(--accent)]/40"
                                    : isOwnedAv
                                    ? "border-[#252830] hover:border-zinc-400 cursor-pointer"
                                    : "border-[#252830] opacity-40 grayscale cursor-not-allowed"
                                }`}
                              >
                                <img
                                  src={av.imageUrl}
                                  alt={av.name}
                                  referrerPolicy="no-referrer"
                                  className="h-full w-full object-cover object-top"
                                />
                                {isCurrent && (
                                  <span className="absolute bottom-0.5 right-0.5 grid h-4 w-4 place-items-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
                                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                                  </span>
                                )}
                                {!isOwnedAv && (
                                  <span className="absolute inset-0 grid place-items-center bg-black/50">
                                    <Lock className="h-3.5 w-3.5 text-white" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Bento Background Mode */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                        Bento Background
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBentoBgMode("blur");
                            updateBentoSetting("bento_bg_mode", "blur");
                          }}
                          className={`h-9 rounded-lg border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                            bentoBgMode === "blur"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Blurred Card
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBentoBgMode("gradient");
                            updateBentoSetting("bento_bg_mode", "gradient");
                          }}
                          className={`h-9 rounded-lg border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                            bentoBgMode === "gradient"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Gradient
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBentoBgMode("solid");
                            updateBentoSetting("bento_bg_mode", "solid");
                          }}
                          className={`h-9 rounded-lg border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                            bentoBgMode === "solid"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Static Color
                        </button>
                      </div>
                    </div>

                    {/* Moving Gradient Customization */}
                    {bentoBgMode === "gradient" && (
                      <div className="space-y-3 rounded-lg border border-[#252830] bg-[#101216] p-3">
                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Gradient Flow Direction
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setBentoGradDir("bottom");
                                updateBentoSetting("bento_grad_dir", "bottom");
                              }}
                              className={`h-8 rounded-md border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                                bentoGradDir === "bottom"
                                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                                  : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                              }`}
                            >
                              From Bottom
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setBentoGradDir("diagonal");
                                updateBentoSetting("bento_grad_dir", "diagonal");
                              }}
                              className={`h-8 rounded-md border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                                bentoGradDir === "diagonal"
                                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                                  : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                              }`}
                            >
                              Diagonal
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1.5">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                            Gradient Colors
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {[
                              { label: "Aurora", c1: "#4F46E5", c2: "#0891B2" },
                              { label: "Ember", c1: "#B91C1C", c2: "#D97706" },
                              { label: "Emerald", c1: "#047857", c2: "#0D9488" },
                              { label: "Violet", c1: "#6D28D9", c2: "#DB2777" },
                              { label: "Gold", c1: "#B45309", c2: "#F59E0B" },
                            ].map((preset) => {
                              const active =
                                bentoGradC1.toLowerCase() === preset.c1.toLowerCase() &&
                                bentoGradC2.toLowerCase() === preset.c2.toLowerCase();
                              return (
                                <button
                                  key={preset.label}
                                  type="button"
                                  onClick={() => {
                                    setBentoGradC1(preset.c1);
                                    setBentoGradC2(preset.c2);
                                    updateBentoSetting("bento_grad_c1", preset.c1);
                                    updateBentoSetting("bento_grad_c2", preset.c2);
                                  }}
                                  className={`inline-flex h-7 items-center gap-1.5 rounded-md border px-2 text-[10px] font-bold uppercase cursor-pointer transition ${
                                    active
                                      ? "border-white text-white bg-white/10"
                                      : "border-[#252830] text-zinc-300 bg-[#15171c] hover:border-zinc-500"
                                  }`}
                                >
                                  <span
                                    className="h-3 w-3 rounded-full"
                                    style={{
                                      background: `linear-gradient(to top, ${preset.c1}, ${preset.c2})`,
                                    }}
                                  />
                                  <span>{preset.label}</span>
                                </button>
                              );
                            })}
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <label className="flex items-center justify-between rounded-md border border-[#252830] bg-[#15171c] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-300 cursor-pointer">
                              <span>Bottom Color</span>
                              <input
                                type="color"
                                value={bentoGradC1}
                                onChange={(e) => {
                                  setBentoGradC1(e.target.value);
                                  updateBentoSetting("bento_grad_c1", e.target.value);
                                }}
                                className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                              />
                            </label>
                            <label className="flex items-center justify-between rounded-md border border-[#252830] bg-[#15171c] px-2.5 py-1.5 text-[10px] font-bold uppercase text-zinc-300 cursor-pointer">
                              <span>Top Color</span>
                              <input
                                type="color"
                                value={bentoGradC2}
                                onChange={(e) => {
                                  setBentoGradC2(e.target.value);
                                  updateBentoSetting("bento_grad_c2", e.target.value);
                                }}
                                className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                              />
                            </label>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Custom Static Color Picker */}
                    {bentoBgMode === "solid" && (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                          <span>Background Color</span>
                          <span className="font-mono text-[10px] text-[var(--accent)]">{bentoBgColor.toUpperCase()}</span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {[
                            "#18181B",
                            "#1E1B4B",
                            "#123E46",
                            "#302653",
                            "#4A1525",
                            "#142642",
                            "#38290A",
                            "#172E15",
                          ].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              aria-label={`Select color ${hex}`}
                              onClick={() => {
                                setBentoBgColor(hex);
                                updateBentoSetting("bento_bg_color", hex);
                              }}
                              style={{ backgroundColor: hex }}
                              className={`h-7 w-7 rounded-md border-2 transition cursor-pointer ${
                                bentoBgColor.toLowerCase() === hex.toLowerCase()
                                  ? "border-white scale-110"
                                  : "border-white/20 hover:border-white/50"
                              }`}
                            />
                          ))}
                          <label className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#252830] bg-[#15171c] px-2 text-[10px] font-bold uppercase text-zinc-300 cursor-pointer hover:border-zinc-500">
                            <input
                              type="color"
                              value={bentoBgColor}
                              onChange={(e) => {
                                const hex = e.target.value;
                                setBentoBgColor(hex);
                                updateBentoSetting("bento_bg_color", hex);
                              }}
                              className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                            />
                            <span>Custom</span>
                          </label>
                        </div>
                      </div>
                    )}

                    {/* Blur Percentage */}
                    {bentoBgMode === "blur" && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                          <span>Bento Blur Percentage</span>
                          <span className="tabular-nums text-[var(--accent)]">{bentoBlurPct}%</span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          step={5}
                          value={bentoBlurPct}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            setBentoBlurPct(val);
                            updateBentoSetting("bento_blur_pct", String(val));
                          }}
                          className="w-full accent-[var(--accent)] cursor-pointer"
                        />
                      </div>
                    )}

                    {/* Bento Top Display Mode */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                        Bento Top Showcase
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBentoHeroMode("cards");
                            updateBentoSetting("bento_hero_mode", "cards");
                          }}
                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                            bentoHeroMode === "cards"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Card Stack
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setBentoHeroMode("full_image");
                            updateBentoSetting("bento_hero_mode", "full_image");
                          }}
                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                            bentoHeroMode === "full_image"
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Full Image BG
                        </button>
                      </div>
                    </div>

                    {/* Sound & Haptics Micro-Feedback */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                        Sound &amp; Haptics
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSfxMuted(false);
                            setFeedbackMuted(false);
                            playLevelUpChime();
                          }}
                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                            !sfxMuted
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          On (SFX + Vibrate)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSfxMuted(true);
                            setFeedbackMuted(true);
                          }}
                          className={`h-9 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                            sfxMuted
                              ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                              : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                          }`}
                        >
                          Muted
                        </button>
                      </div>
                    </div>

                    {/* Theme Mode (Dark / Light) */}
                    {onToggleColorMode && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                          App Theme
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              if (colorMode !== "dark") onToggleColorMode();
                            }}
                            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                              colorMode === "dark"
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                                : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                            }`}
                          >
                            <MoonStar className="h-3.5 w-3.5" />
                            <span>Dark</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (colorMode !== "light") onToggleColorMode();
                            }}
                            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg border text-[11px] font-black uppercase tracking-wider transition cursor-pointer ${
                              colorMode === "light"
                                ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                                : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-zinc-500"
                            }`}
                          >
                            <SunMedium className="h-3.5 w-3.5" />
                            <span>Light</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Notifications & Logout (Mobile & Desktop quick access) */}
                    {(onOpenInbox || onLogout) && (
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {onOpenInbox && (
                          <button
                            type="button"
                            onClick={onOpenInbox}
                            className={`relative flex h-10 items-center justify-center gap-2 rounded-lg border border-[#252830] bg-[#15171c] text-[11px] font-black uppercase tracking-wider text-zinc-200 hover:border-[var(--accent)] cursor-pointer ${FOCUS}`}
                          >
                            <Bell className="h-4 w-4 text-[var(--accent)]" />
                            <span>Notifications</span>
                            {inboxUnreadCount > 0 && (
                              <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-black text-white">
                                {inboxUnreadCount > 9 ? "9+" : inboxUnreadCount}
                              </span>
                            )}
                          </button>
                        )}
                        {onLogout && (
                          <button
                            type="button"
                            onClick={onLogout}
                            className={`flex h-10 items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 text-[11px] font-black uppercase tracking-wider text-rose-300 hover:bg-rose-500/20 cursor-pointer ${FOCUS}`}
                          >
                            <LogOut className="h-4 w-4" />
                            <span>Log Out</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Quick Jump to Cards */}
                  <button
                    type="button"
                    onClick={() => setTab("cards")}
                    className={`w-full h-10 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-xs font-black uppercase tracking-wider text-zinc-200 cursor-pointer ${FOCUS}`}
                  >
                    Browse My Cards ({ownedCards.length})
                  </button>
                </div>
              ) : (
                <>
                  {/* Toolbar: search, sort, rarity chips, series/country */}
                  <div className="shrink-0 px-2.5 sm:px-4 pt-3 sm:pt-4 flex flex-col gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative flex-1 min-w-[160px]">
                        <Search className="w-4 h-4 text-[#8e95a2] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Search by name, series, country..."
                          aria-label="Search cards"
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
                        onChange={(e) =>
                          setSortBy(e.target.value as "ovr-desc" | "ovr-asc" | "name-asc")
                        }
                        aria-label="Sort cards"
                        className={`h-10 px-2.5 text-xs font-medium text-zinc-300 cursor-pointer ${INPUT}`}
                      >
                        <option value="ovr-desc" className="bg-[#14161d] text-white">
                          Highest OVR
                        </option>
                        <option value="ovr-asc" className="bg-[#14161d] text-white">
                          Lowest OVR
                        </option>
                        <option value="name-asc" className="bg-[#14161d] text-white">
                          Name A–Z
                        </option>
                      </select>

                      <button
                        type="button"
                        onClick={() => setShowMobileFilters((v) => !v)}
                        aria-expanded={showMobileFilters}
                        className={`h-10 px-3 border flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${FOCUS} ${
                          showMobileFilters || hasActiveFilters
                            ? "border-[var(--accent)] bg-[var(--accent)]/10 text-[var(--accent)]"
                            : "border-[#252830] bg-[#101216] text-[#9ca3af]"
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" />
                        <span className="hidden xs:inline">Filters</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowScenesView(false);
                          setShowInstancesView(false);
                          setShowSetsView((v) => !v);
                        }}
                        className={`h-10 px-3 border text-xs font-black uppercase tracking-wider cursor-pointer transition shrink-0 ${FOCUS} ${
                          showSetsView
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                            : "border-[#252830] bg-[#101216] text-zinc-300 hover:border-white/30"
                        }`}
                      >
                        {showSetsView ? "My Cards" : "Card Sets"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setShowScenesView(false);
                          setShowSetsView(false);
                          setShowInstancesView((v) => !v);
                        }}
                        className={`h-10 px-3 border text-xs font-black uppercase tracking-wider cursor-pointer transition shrink-0 ${FOCUS} ${
                          showInstancesView
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                            : "border-[#252830] bg-[#101216] text-zinc-300 hover:border-white/30"
                        }`}
                      >
                        {showInstancesView ? "My Cards" : "Trade & Copies"}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const next = !showScenesView;
                          setShowSetsView(false);
                          setShowInstancesView(false);
                          setShowScenesView(next);
                          if (next) {
                            void api.progression
                              .getScenes()
                              .then((res) => setSceneGallery(res.characters))
                              .catch(() => {});
                          }
                        }}
                        className={`h-10 px-3 border text-xs font-black uppercase tracking-wider cursor-pointer transition shrink-0 ${FOCUS} ${
                          showScenesView
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--accent)]"
                            : "border-[#252830] bg-[#101216] text-zinc-300 hover:border-white/30"
                        }`}
                      >
                        {showScenesView ? "My Cards" : "Gallery"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onNavigate("shop")}
                        aria-label="Get Cards"
                        className={`h-10 px-3 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider flex items-center gap-1.5 transition cursor-pointer hover:brightness-110 ${CTA_CUT} ${FOCUS}`}
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        <span className="hidden sm:inline">Get Cards</span>
                      </button>
                    </div>

                    {showMobileFilters && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {RARITY_ORDER.map((r) => {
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
                              {r}
                              <span className="tabular-nums text-[9px] opacity-60">
                                {rarityCounts[r]}
                              </span>
                            </button>
                          );
                        })}

                        {hasActiveFilters && (
                          <button
                            type="button"
                            onClick={resetFilters}
                            className="h-8 px-2 text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        )}

                        <div className="grid grid-cols-2 gap-2 w-full lg:w-auto lg:ml-auto lg:flex items-center">
                        {allSeries.length > 0 && (
                          <select
                            value={selectedSeries}
                            onChange={(e) => setSelectedSeries(e.target.value)}
                            aria-label="Filter by series"
                            className={`h-8 px-2 text-xs text-zinc-300 cursor-pointer lg:w-36 ${INPUT}`}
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
                        {allCountries.length > 0 && (
                          <select
                            value={selectedCountry}
                            onChange={(e) => setSelectedCountry(e.target.value)}
                            aria-label="Filter by country"
                            className={`h-8 px-2 text-xs text-zinc-300 cursor-pointer lg:w-36 ${INPUT}`}
                          >
                            <option value="all" className="bg-[#14161d] text-white">
                              All Countries
                            </option>
                            {allCountries.map((c) => (
                              <option key={c} value={c} className="bg-[#14161d] text-white">
                                {c}
                              </option>
                            ))}
                          </select>
                        )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Grid */}
                  <div className="flex-1 min-h-0 lg:overflow-y-auto px-0 md:px-4 pt-3 sm:pt-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-4">
                    {showInstancesView ? (
                      <div className="px-3 md:px-0">
                        <CollectionExchangePanel
                          onUserUpdated={onUserUpdated}
                          onRefreshData={onRefreshData}
                          onToast={(msg) => setExchangeToast(msg)}
                          onOpenTerminal={(cid) => setTerminalCardId(cid)}
                        />
                      </div>
                    ) : showScenesView ? (
                      <div className="space-y-4">
                        {allCatalogCards.length === 0 ? (
                          <div className={`mx-3 border border-[#252830] bg-[#101216] p-8 text-center text-xs text-zinc-400 ${CUT_SM}`}>
                            No models available in gallery.
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 px-3 md:px-0">
                            {[...allCatalogCards]
                              .sort((a, b) => {
                                const aOwned = ownedCardIdSet.has(a.id) ? 1 : 0;
                                const bOwned = ownedCardIdSet.has(b.id) ? 1 : 0;
                                return bOwned - aOwned;
                              })
                              .map((cardItem) => {
                                const isOwned = ownedCardIdSet.has(cardItem.id);
                                const progChar = sceneGallery.find(
                                  (c) => c.cardId === cardItem.id
                                );
                                const cardLv = cardItem.cardLevel ?? 1;
                                const { unlockedScenesCount, totalScenesCount } =
                                  buildCardGalleryEntries(cardItem, progChar);

                                return (
                                  <button
                                    key={cardItem.id}
                                    type="button"
                                    disabled={!isOwned}
                                    onClick={() => {
                                      if (!isOwned) return;
                                      setActiveClipIdx(0);
                                      setGalleryChar(cardItem);
                                    }}
                                    className={`group relative block w-full overflow-hidden border border-[#252830] bg-[#101216] text-left transition-all ${CUT_SM} ${
                                      isOwned
                                        ? "cursor-pointer hover:-translate-y-0.5 hover:border-[var(--accent)]"
                                        : "cursor-not-allowed"
                                    }`}
                                  >
                                    <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#15171c]">
                                      <img
                                        src={cardItem.portraitUrl}
                                        alt={cardItem.name}
                                        referrerPolicy="no-referrer"
                                        className={`h-full w-full object-cover object-top transition duration-300 ${
                                          isOwned
                                            ? "group-hover:scale-105"
                                            : "grayscale opacity-75"
                                        }`}
                                      />
                                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />

                                      {!isOwned ? (
                                        <span className="absolute inset-0 grid place-items-center bg-black/20">
                                          <span className={`flex items-center gap-1.5 border border-[#252830] bg-black/85 px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-200 ${CUT_SM}`}>
                                            <Lock className="h-3.5 w-3.5 text-amber-400" />
                                            Locked
                                          </span>
                                        </span>
                                      ) : (
                                        <span className={`absolute right-2 top-2 border border-[#252830] bg-black/75 px-2.5 py-1 text-[10px] font-black uppercase tracking-wider text-[var(--accent)] backdrop-blur-sm ${CUT_SM}`}>
                                          {totalScenesCount > 0
                                            ? `${unlockedScenesCount}/${totalScenesCount} Scenes`
                                            : "Portrait"}
                                        </span>
                                      )}

                                      <div className="absolute inset-x-0 bottom-0 p-3">
                                        <div
                                          style={{ color: "#FFFFFF" }}
                                          className="truncate font-display text-sm font-black italic uppercase"
                                        >
                                          {cardItem.name}
                                        </div>
                                        <div
                                          style={{ color: "#D4D4D8" }}
                                          className="mt-0.5 text-[10px] font-bold"
                                        >
                                          {isOwned
                                            ? `${cardItem.rarity} · Lv.${cardLv}`
                                            : `${cardItem.rarity} · Own card to unlock`}
                                        </div>
                                      </div>
                                    </div>
                                  </button>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    ) : showSetsView ? (
                      <div className="flex flex-col gap-5">
                        {(() => {
                          const ownedSet = new Set(ownedCards.map((c) => c.id));
                          const source = allCatalogCards.length > 0 ? allCatalogCards : ownedCards;
                          const bySeries = new Map<string, Performer[]>();
                          for (const c of source) {
                            const key = c.series || "Other";
                            const list = bySeries.get(key) ?? [];
                            list.push(c);
                            bySeries.set(key, list);
                          }
                          return Array.from(bySeries.entries()).map(([seriesName, setCards]) => {
                            const ownedInSet = setCards.filter((c) => ownedSet.has(c.id)).length;
                            const pct = Math.round((ownedInSet / Math.max(1, setCards.length)) * 100);
                            return (
                              <div key={seriesName} className="border border-[#252830] bg-[#101216] p-4 flex flex-col gap-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div>
                                    <div className="flex items-center gap-2">
                                      <h3 className="font-display text-sm font-black uppercase tracking-wider text-white">
                                        {seriesName}
                                      </h3>
                                      {ownedInSet === setCards.length && setCards.length > 0 && (
                                        <span className="bg-emerald-500/20 border border-emerald-400/50 px-2 py-0.5 text-[9px] font-black uppercase tracking-wider text-emerald-300">
                                          Complete · +10% Bonus
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-[#9ca3af] tabular-nums">
                                      {ownedInSet} / {setCards.length} collected ({pct}%)
                                    </p>
                                  </div>
                                  <div className="w-32 h-1.5 bg-white/[0.08] overflow-hidden">
                                    <div
                                      className="h-full bg-[var(--accent)] transition-all"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
                                  {setCards.map((c) => {
                                    const isOwned = ownedSet.has(c.id);
                                    const isWishlisted = wishlistCardIds.includes(c.id);
                                    return (
                                      <div
                                        key={c.id}
                                        className={`relative border p-2 flex flex-col gap-1.5 ${
                                          isOwned
                                            ? "border-emerald-500/35 bg-[#14161d]"
                                            : "border-[#252830] bg-[#0b0c0e]"
                                        }`}
                                      >
                                        <div className="relative aspect-[3/4] overflow-hidden bg-black">
                                          <img
                                            src={c.portraitUrl}
                                            alt={c.name}
                                            loading="lazy"
                                            decoding="async"
                                            referrerPolicy="no-referrer"
                                            className={`h-full w-full object-cover object-top ${
                                              isOwned ? "" : "brightness-0 opacity-45"
                                            }`}
                                          />
                                          {!isOwned && (
                                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-black/35">
                                              <Lock className="h-4 w-4 text-zinc-400" />
                                              <span className="text-[9px] font-black uppercase tracking-widest text-zinc-300">
                                                Missing
                                              </span>
                                            </span>
                                          )}
                                        </div>
                                        <div className="truncate text-[11px] font-bold text-white">
                                          {c.name}
                                        </div>
                                        <div className="flex items-center justify-between gap-1 text-[10px] text-zinc-400">
                                          <span>{c.rarity}</span>
                                          {!isOwned && (
                                            <button
                                              type="button"
                                              disabled={wishlistBusyId === c.id}
                                              onClick={async () => {
                                                setWishlistBusyId(c.id);
                                                try {
                                                  const res = await api.users.toggleWishlist(c.id);
                                                  onUserUpdated?.(
                                                    res.user,
                                                    res.wishlisted
                                                      ? `${c.name} added to Wishlist`
                                                      : `${c.name} removed from Wishlist`
                                                  );
                                                } finally {
                                                  setWishlistBusyId(null);
                                                }
                                              }}
                                              className={`px-1.5 py-0.5 text-[9px] font-black uppercase cursor-pointer ${
                                                isWishlisted
                                                  ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                                                  : "bg-white/[0.06] text-zinc-300 hover:text-white"
                                              }`}
                                            >
                                              {isWishlisted ? "♥ Saved" : "♡ Wish"}
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          });
                        })()}
                      </div>
                    ) : filteredCards.length === 0 ? (
                      <div className="m-auto py-16 text-center">
                        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#8e95a2]">
                          {ownedCards.length === 0
                            ? "Your collection is empty"
                            : "No cards match your filter"}
                        </p>
                        {ownedCards.length === 0 ? (
                          <button
                            type="button"
                            onClick={() => onNavigate("shop")}
                            className={`mt-3 h-10 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer ${CTA_CUT} ${FOCUS}`}
                          >
                            <Plus className="w-3.5 h-3.5 stroke-[3]" />
                            Get Cards
                          </button>
                        ) : (
                          hasActiveFilters && (
                            <button
                              type="button"
                              onClick={resetFilters}
                              className="mt-3 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                            >
                              Reset filters
                            </button>
                          )
                        )}
                      </div>
                    ) : (
                      <>
                        <MobileRaritySliders
                          cards={filteredCards}
                          selectedId={selectedId}
                          isLocked={(card) => !ownedCardIdSet.has(card.id)}
                          onCardClick={(card) => {
                            if (!ownedCardIdSet.has(card.id)) return;
                            setSelectedId(card.id);
                            setPopupCard(card);
                          }}
                        />
                        <div className="hidden md:grid grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                          {filteredCards.slice(0, visibleCount).map((card, index) => {
                            const isCardLocked = !ownedCardIdSet.has(card.id);
                            return (
                              <div
                                key={card.id}
                                style={{ animationDelay: `${Math.min(index, 11) * 35 + 60}ms` }}
                                className="anim-enter-bottom min-w-0"
                              >
                                <GameCard
                                  card={card}
                                  selected={selectedId === card.id}
                                  locked={isCardLocked}
                                  className={CARD_FIT}
                                  onClick={() => {
                                    if (isCardLocked) return;
                                    setSelectedId(card.id);
                                    setPopupCard(card);
                                  }}
                                />
                              </div>
                            );
                          })}
                        </div>
                        {filteredCards.length > visibleCount && (
                          <div className="mt-4 hidden md:flex justify-center">
                            <button
                              type="button"
                              onClick={() => setVisibleCount((n) => n + 24)}
                              className="h-10 px-5 border border-[#252830] bg-[#14161d] hover:border-[var(--accent)] text-xs font-black uppercase tracking-wider text-zinc-200 transition cursor-pointer"
                            >
                              Load More Cards ({filteredCards.length - visibleCount} remaining)
                            </button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ── Card inspector ── */}
      {popupCard && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPopupCard(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={popupCard.name}
            className={`anim-enter-bottom relative w-full max-w-sm border border-[#252830] bg-[#14161d] p-5 shadow-2xl flex flex-col gap-4 ${CUT}`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPopupCard(null)}
              aria-label="Close"
              className={`absolute right-3 top-3 w-8 h-8 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-[#9ca3af] hover:text-[var(--accent)] flex items-center justify-center transition-colors cursor-pointer ${FOCUS}`}
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3.5 pr-8">
              <div
                className={`w-14 h-20 p-[2px] bg-gradient-to-br ${
                  RARITY_CARD_STYLES[popupCard.rarity].borderGradient
                } shrink-0`}
              >
                <img
                  src={popupCard.portraitUrl}
                  alt={popupCard.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                  {popupCard.rarity} · OVR {popupCard.overall} · {"★".repeat(popupCard.stars ?? 1)}
                </span>
                <h3 className="font-display text-base font-black italic uppercase truncate leading-tight mt-0.5">
                  {popupCard.name}
                </h3>
                <p className="text-xs text-[#9ca3af] truncate mt-0.5">
                  {popupCard.series} · {popupCard.year}
                </p>
              </div>
            </div>

            {popupCard.specialAbility?.enabled && popupCard.specialAbility.name && (
              <div className="border border-amber-500/35 bg-amber-950/25 p-3 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                    Special Power · {popupCard.specialAbility.name}
                  </span>
                  <span className="bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-black uppercase text-amber-200">
                    {popupCard.specialAbility.powerRequired ?? 100}% Power · +{popupCard.specialAbility.bonusDamage ?? 0} DMG
                  </span>
                </div>
                {popupCard.specialAbility.description && (
                  <p className="text-[11px] text-zinc-300 leading-snug">
                    {popupCard.specialAbility.description}
                  </p>
                )}
              </div>
            )}

            <div className="flex flex-col gap-2 py-1">
              {STAT_BARS.map(({ key, label }) => {
                const val = popupCard.attributes[key] ?? 80;
                const pct = Math.max(0, Math.min(100, val));
                return (
                  <div key={key} className="grid grid-cols-12 items-center gap-2 text-xs">
                    <span className="col-span-3 text-[#8e95a2] text-[10px] font-black uppercase tracking-[0.14em]">
                      {label}
                    </span>
                    <div className="col-span-7 h-1.5 bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full bg-[var(--accent)] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="col-span-2 text-right font-bold tabular-nums text-[11px]">
                      {val}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Star Rank Upgrade with Duplicate Shards */}
            {(() => {
              const currentStars = popupCard.stars ?? 1;
              const shardCosts: Record<number, number> = { 1: 15, 2: 30, 3: 60, 4: 100 };
              const cost = shardCosts[currentStars] ?? 100;
              const canUpgrade = currentStars < 5 && userShards >= cost && !upgradingCard;
              return (
                <div className="border border-[#252830] bg-[#101216] p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-black uppercase tracking-wider text-fuchsia-300">
                      Rank {currentStars}★ {currentStars < 5 ? `→ ${currentStars + 1}★` : "(MAX)"}
                    </div>
                    <div className="text-[11px] text-zinc-400">
                      {currentStars < 5
                        ? `+2 all battle stats · Shards: ${userShards}/${cost}`
                        : `+${(currentStars - 1) * 2} all battle stats active`}
                    </div>
                  </div>
                  {currentStars < 5 && (
                    <button
                      type="button"
                      disabled={!canUpgrade}
                      onClick={async () => {
                        setUpgradingCard(true);
                        try {
                          const res = await api.inventory.upgrade(popupCard.id);
                          onUserUpdated?.(
                            res.user,
                            `${popupCard.name} upgraded to ${res.stars}★ (+${res.bonusPerStat} battle stats)!`
                          );
                          setPopupCard((prev) =>
                            prev ? { ...prev, stars: res.stars } : null
                          );
                          playLevelUpChime();
                          setCelebrateUpgrade(true);
                          await onRefreshData?.();
                      api.progression
                        .getScenes()
                        .then((scenesRes) => setSceneGallery(scenesRes.characters))
                        .catch(() => {});
                        } catch {
                          // handled by toast/state
                        } finally {
                          setUpgradingCard(false);
                        }
                      }}
                      className={`h-8 px-3 text-[10px] font-black uppercase tracking-wider transition shrink-0 ${CTA_CUT} ${FOCUS} ${
                        canUpgrade
                          ? "bg-fuchsia-500 text-white hover:brightness-110 cursor-pointer"
                          : "bg-[#1b1e26] text-zinc-500 cursor-not-allowed"
                      }`}
                    >
                      {upgradingCard ? "..." : `Upgrade (${cost})`}
                    </button>
                  )}
                </div>
              );
            })()}

            {/* Use in Battle & Add to Deck quick actions */}
            {ownedCardIdSet.has(popupCard.id) && (
              <div className="grid grid-cols-2 gap-2">
                {onUseInBattle && (
                  <button
                    type="button"
                    onClick={() => {
                      const id = popupCard.id;
                      setPopupCard(null);
                      onUseInBattle(id);
                    }}
                    className={`w-full h-10 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
                  >
                    <Swords className="w-4 h-4" />
                    <span>Battle</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    const id = popupCard.id;
                    setPopupCard(null);
                    setDeckPreselectCardId(id);
                    setShowDeckBuilder(true);
                  }}
                  className={`w-full h-10 border border-[var(--accent)]/60 bg-[var(--accent)]/10 text-[var(--accent)] text-xs font-black italic uppercase tracking-wider flex items-center justify-center gap-1.5 hover:bg-[var(--accent)]/20 transition cursor-pointer ${CTA_CUT} ${FOCUS} ${!onUseInBattle ? "col-span-2" : ""}`}
                >
                  <Layers className="w-4 h-4" />
                  <span>Add to Deck</span>
                </button>
              </div>
            )}

            {/* Shard Card Level Upgrade */}
            <div className="border border-[#252830] bg-[#101216] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-white">
                  Card Level {popupCard.cardLevel ?? 1} / {popupCard.maxCardLevel ?? 1}
                </span>
                <span className="text-[11px] text-fuchsia-300 font-semibold">
                  {(popupCard.unlockedSceneIds ?? []).length} scenes unlocked
                </span>
              </div>
              {upgradeSuccessMsg && (
                <button
                  type="button"
                  onClick={() => {
                    const target = popupCard;
                    setPopupCard(null);
                    setUpgradeSuccessMsg(null);
                    setTab("cards");
                    setShowSetsView(false);
                    setShowScenesView(true);
                    setActiveClipIdx(0);
                    setGalleryChar(target);
                  }}
                  className="w-full border border-emerald-500/60 bg-emerald-500/15 hover:bg-emerald-500/25 px-3 py-2 text-left text-[11px] font-bold text-emerald-300 flex items-center justify-between gap-2 transition cursor-pointer"
                >
                  <span className="truncate">{upgradeSuccessMsg}</span>
                  <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-emerald-200 underline">
                    Open Gallery →
                  </span>
                </button>
              )}
              {upgradeCardError && (
                <div className="text-[11px] text-rose-400">{upgradeCardError}</div>
              )}
              {!ownedCardIdSet.has(popupCard.id) ? (
                <div className="text-[11px] font-semibold text-zinc-400">
                  Card locked — unlock in Market to upgrade or battle.
                </div>
              ) : (popupCard.cardLevel ?? 1) < (popupCard.maxCardLevel ?? 1) &&
              popupCard.nextUpgradeCost != null ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] text-zinc-400">
                    <span>Required Shards</span>
                    <span className={userShards >= popupCard.nextUpgradeCost ? "text-fuchsia-300 font-bold" : "text-rose-400 font-bold"}>
                      {userShards} / {popupCard.nextUpgradeCost} Shards
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={upgradingCardLevel || userShards < popupCard.nextUpgradeCost}
                    onClick={async () => {
                      setUpgradingCardLevel(true);
                      setUpgradeCardError(null);
                      setUpgradeSuccessMsg(null);
                      try {
                        const res = await api.progression.upgradeCard(
                          popupCard.id,
                          `cupg-${popupCard.id}-${Date.now()}`
                        );
                        const spentShards = res.shardSpent ?? popupCard.nextUpgradeCost;
                        const msg =
                          res.newlyUnlockedScenes.length > 0
                            ? `Upgraded to Lv.${res.cardLevel}! Unlocked: ${res.newlyUnlockedScenes.map((s) => s.name).join(", ")}`
                            : `Upgraded to Card Lv.${res.cardLevel} (-${spentShards} Shards)`;
                        setUpgradeSuccessMsg(msg);
                        onUserUpdated?.(res.user, msg);
                        setPopupCard({
                          ...popupCard,
                          cardLevel: res.cardLevel,
                          maxCardLevel: res.maxCardLevel,
                          nextUpgradeCost: res.nextUpgradeCost,
                          unlockedSceneIds: res.unlockedSceneIds,
                        });
                        playLevelUpChime();
                        setCelebrateUpgrade(true);
                        await onRefreshData?.();
                        api.progression
                          .getScenes()
                          .then((scenesRes) => setSceneGallery(scenesRes.characters))
                          .catch(() => {});
                      } catch (err) {
                        setUpgradeCardError(
                          err instanceof Error ? err.message : "Upgrade failed"
                        );
                      } finally {
                        setUpgradingCardLevel(false);
                      }
                    }}
                    className="w-full py-2 bg-fuchsia-500 hover:bg-fuchsia-400 disabled:opacity-50 text-white text-xs font-black uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed transition"
                  >
                    {upgradingCardLevel
                      ? "Upgrading..."
                      : userShards < popupCard.nextUpgradeCost
                        ? `Need ${popupCard.nextUpgradeCost} Shards`
                        : `Upgrade Card Lv.${(popupCard.cardLevel ?? 1) + 1} (${popupCard.nextUpgradeCost} Shards)`}
                  </button>
                </div>
              ) : (
                <div className="text-[11px] text-amber-300/90">
                  Max Card Level reached for your Account Level. Level up your account to unlock higher card upgrades.
                </div>
              )}
            </div>

            <div className={`grid ${isAdmin ? "grid-cols-3" : "grid-cols-2"} gap-2 pt-1`}>
              <button
                type="button"
                disabled={!ownedCardIdSet.has(popupCard.id)}
                onClick={() => {
                  setPopupCard(null);
                  onNavigate("battle");
                }}
                className={`h-9 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer hover:brightness-110 ${CTA_CUT} ${FOCUS}`}
              >
                {ownedCardIdSet.has(popupCard.id) ? "Battle" : "Locked"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPopupCard(null);
                  onNavigate("shop");
                }}
                className={`h-9 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-white text-xs font-bold cursor-pointer transition-colors ${FOCUS}`}
              >
                Market
              </button>
              <button
              type="button"
              onClick={() => setShowSocialHub(true)}
              className={`flex items-center gap-1.5 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#e5e7eb] hover:text-[var(--accent)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
              title="Goals, Clubs & Draft Events"
            >
              <Award className="w-4 h-4 sm:w-5 sm:h-5 text-amber-400" />
              <span className="hidden sm:inline text-xs sm:text-sm font-bold">Goals & Clubs</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setDeckPreselectCardId(null);
                setShowDeckBuilder(true);
              }}
              className={`flex items-center gap-1.5 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[#e5e7eb] hover:text-[var(--accent)] px-2.5 sm:px-3.5 py-2 sm:py-2.5 transition-colors active:scale-95 cursor-pointer ${FOCUS}`}
              title="Open Deck Builder"
            >
              <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
              <span className="text-xs sm:text-sm font-bold">Decks</span>
            </button>

            {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setPopupCard(null);
                    onNavigate("admin");
                  }}
                  className={`h-9 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] text-white text-xs font-bold cursor-pointer transition-colors ${FOCUS}`}
                >
                  Extras
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Replay Scene Modal ── */}
      {replayScene && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReplayScene(null)}
        >
          <div
            className="w-full max-w-lg border border-[#252830] bg-[#14161d] p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase text-[var(--accent)]">
                  {replayScene.cardName} · {replayScene.category} Scene
                </div>
                <div className="text-sm font-black text-white">{replayScene.name}</div>
              </div>
              <button
                type="button"
                onClick={() => setReplayScene(null)}
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {/\.(mp4|webm|mov)(\?|$|#)/i.test(replayScene.assetUrl) ? (() => {
              const { baseUrl, startSeconds } = parseVideoUrlAndStart(replayScene.assetUrl);
              return (
                <video
                  src={baseUrl}
                  controls
                  autoPlay
                  loop
                  onLoadedMetadata={(e) => {
                    if (startSeconds > 0) e.currentTarget.currentTime = startSeconds;
                  }}
                  className="w-full max-h-[65vh] rounded bg-black"
                />
              );
            })() : (
              <img
                src={replayScene.assetUrl}
                alt={replayScene.name}
                className="w-full max-h-[65vh] object-contain rounded bg-black"
              />
            )}
          </div>
        </div>
      )}

      {/* ── Story Preferences Modal ── */}
      {showPreferences && (
        <div className="fixed inset-0 z-[81] grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0d1014] p-5 shadow-2xl">
            <div className="mb-4 flex items-start justify-between">
              <div>
                <h3 className="text-lg font-black">Story preferences</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  These settings personalize compatible dialogue. Relationship slots are private to your profile.
                </p>
              </div>
              <button
                onClick={() => setShowPreferences(false)}
                className="rounded-lg p-2 text-zinc-400 hover:bg-white/5"
              >
                <X size={16} />
              </button>
            </div>
            <label className="block text-xs font-bold text-zinc-300">
              Dialogue preference
              <select
                value={preferenceFetish}
                onChange={(e) => setPreferenceFetish(e.target.value)}
                className="mt-2 h-10 w-full rounded-lg border border-white/10 bg-[#101216] px-3 text-xs text-white"
              >
                <option value="">No preference</option>
                {fetishes.map((f) => (
                  <option key={f.id} value={f.name}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="mt-5">
              <div className="text-xs font-bold text-zinc-300">Three story connections</div>
              <p className="mt-1 text-[10px] text-zinc-500">
                Choose a character and type any label you want. Suggestions are optional.
              </p>
              <div className="mt-2 space-y-2">
                {preferenceSlots.map((slot) => (
                  <div
                    key={slot.slot}
                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,140px)] gap-2"
                  >
                    <select
                      value={slot.cardId ?? ""}
                      onFocus={() => setActivePreferenceSlot(slot.slot)}
                      onChange={(e) =>
                        setPreferenceSlots((prev) =>
                          prev.map((x) =>
                            x.slot === slot.slot
                              ? { ...x, cardId: e.target.value || null }
                              : x
                          )
                        )
                      }
                      className="h-9 min-w-0 rounded-lg border border-white/10 bg-[#101216] px-2 text-[11px] text-white"
                    >
                      <option value="">Slot {slot.slot} · Empty</option>
                      {ownedCards
                        .filter(
                          (card) =>
                            card.id === slot.cardId ||
                            !preferenceSlots.some(
                              (other) => other.slot !== slot.slot && other.cardId === card.id
                            )
                        )
                        .map((card) => (
                          <option key={card.id} value={card.id}>
                            {card.name}
                          </option>
                        ))}
                    </select>
                    <input
                      value={slot.role}
                      maxLength={40}
                      onFocus={() => setActivePreferenceSlot(slot.slot)}
                      onChange={(e) =>
                        setPreferenceSlots((prev) =>
                          prev.map((x) =>
                            x.slot === slot.slot ? { ...x, role: e.target.value } : x
                          )
                        )
                      }
                      placeholder="Your custom label"
                      className="h-9 min-w-0 rounded-lg border border-white/10 bg-[#101216] px-2 text-[11px] text-white"
                    />
                  </div>
                ))}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[9px] text-zinc-600">
                  Suggestions for slot {activePreferenceSlot}:
                </span>
                {["Best friend", "Rival", "Mentor", "Roommate"].map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() =>
                      setPreferenceSlots((prev) =>
                        prev.map((item) =>
                          item.slot === activePreferenceSlot
                            ? { ...item, role: label }
                            : item
                        )
                      )
                    }
                    className="rounded-full border border-white/10 px-2 py-1 text-[9px] text-zinc-400 hover:border-[var(--accent)] hover:text-white"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setShowPreferences(false)}
                className="rounded-lg px-3 py-2 text-xs font-bold text-zinc-400 hover:bg-white/5"
              >
                Cancel
              </button>
              <button
                disabled={savingPreferences}
                onClick={async () => {
                  setSavingPreferences(true);
                  try {
                    await onSavePreferences?.({
                      fetish: preferenceFetish,
                      relationshipSlots: preferenceSlots,
                    });
                    setShowPreferences(false);
                  } finally {
                    setSavingPreferences(false);
                  }
                }}
                className="rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-black text-black disabled:opacity-50"
              >
                {savingPreferences ? "Saving…" : "Save preferences"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Avatar Picker Modal ── */}
      {showAvatarPicker && (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0d1014] p-5 shadow-2xl">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black">Change player avatar</h3>
                <p className="mt-1 text-xs text-zinc-500">
                  Only free or already-owned avatars can be selected here. Premium avatars are available in the Market.
                </p>
              </div>
              <button
                onClick={() => setShowAvatarPicker(false)}
                className="rounded-lg p-2 text-zinc-400 hover:bg-white/5"
              >
                <X size={16} />
              </button>
            </div>
            <div className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto sm:grid-cols-4">
              {avatars
                .filter((a) => a.price === 0 || ownedAvatarIds.includes(a.id))
                .map((a) => (
                  <button
                    key={a.id}
                    onClick={async () => {
                      await onSelectAvatar?.(a.id);
                      setShowAvatarPicker(false);
                    }}
                    className={`overflow-hidden rounded-xl border text-left ${
                      currentAvatarId === a.id ? "border-[var(--accent)]" : "border-white/10"
                    }`}
                  >
                    <div className="aspect-[3/4] bg-[#15191f]">
                      <img
                        src={a.imageUrl}
                        alt={a.name}
                        className="h-full w-full object-cover object-top"
                      />
                    </div>
                    <div className="p-2 text-xs font-bold">
                      {a.name}
                      {currentAvatarId === a.id ? (
                        <span className="ml-1 text-[var(--accent)]">· Selected</span>
                      ) : null}
                    </div>
                  </button>
                ))}
            </div>
            {avatars.filter((a) => a.price === 0 || ownedAvatarIds.includes(a.id))
              .length === 0 && (
              <p className="py-8 text-center text-xs text-zinc-500">
                No selectable avatars are available yet.
              </p>
            )}
          </div>
        </div>
      )}

      <ConfettiCelebration
        active={celebrateUpgrade}
        onComplete={() => setCelebrateUpgrade(false)}
      />
      <CardInspect3DModal
        card={showcaseInspectCard}
        onClose={() => setShowcaseInspectCard(null)}
      />
      {showDeckBuilder && (
        <DeckBuilderModal
          ownedCards={ownedCards}
          initialPreselectCardId={deckPreselectCardId}
          onClose={() => {
            setShowDeckBuilder(false);
            setDeckPreselectCardId(null);
          }}
          onUseDeckInBattle={(deck) => {
            setShowDeckBuilder(false);
            if (onUseInBattle && deck.cardIds[0]) {
              onUseInBattle(deck.cardIds[0]);
            } else {
              onNavigate("battle");
            }
          }}
          onToast={() => {}}
        />
      )}
      {showSocialHub && (
        <SocialCollectionHubModal
          ownedCards={ownedCards}
          onClose={() => setShowSocialHub(false)}
          onUserUpdated={(u) => onUserUpdated?.(u)}
        />
      )}
      {terminalCardId && (
        <CardMarketTerminal
          cardId={terminalCardId}
          onClose={() => setTerminalCardId(null)}
          onUserUpdated={onUserUpdated}
          onToast={(msg) => setExchangeToast(msg)}
        />
      )}
      {exchangeToast && (
        <div
          onClick={() => setExchangeToast(null)}
          className="fixed bottom-24 right-4 z-[95] border border-amber-400/40 bg-[#12151e] px-3.5 py-2 text-xs font-bold text-amber-200 shadow-xl cursor-pointer"
        >
          {exchangeToast}
        </div>
      )}
    </main>
  );
};
