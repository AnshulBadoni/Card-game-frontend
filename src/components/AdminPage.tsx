import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Edit3,
  Film,
  KeyRound,
  Plus,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import {
  BotOpponent,
  CardType,
  FetishItem,
  Performer,
  PerformerAttributes,
  Rarity,
} from "../types/game";
import { api } from "../api/client";
import { nationalityToCountryCode } from "../utils/countryFlag";
import { readStorageString, writeStorageString } from "../utils/storage";
import {
  calculatePerformerStats,
  computeCardPrice,
  computeOverall,
  DEFAULT_PRICING_FORMULA,
  DEFAULT_RARITY_PRICES,
  NastyResult,
  PricingFormulaConfig,
} from "../utils/statCalculator";
import { StoryDialogueBuilder } from "./admin/StoryDialogueBuilder";
import { TpdbApiTester } from "./admin/TpdbApiTester";
import { SeasonStudio } from "./admin/SeasonStudio";
import { GameCard, RARITY_CARD_STYLES } from "./GameCard";
import { AvatarPackStudio } from "./admin/AvatarPackStudio";
import { BotStudio } from "./admin/BotStudio";
import { GangAdminStudio } from "./admin/GangAdminStudio";
import { ProgressionAdminStudio } from "./admin/ProgressionAdminStudio";
import { CardEconomyAdminStudio } from "./admin/CardEconomyAdminStudio";
import { MediaUrlField } from "./admin/MediaUrlField";
import { AssetsStudio } from "./admin/AssetsStudio";
import { EcosystemAdminStudio } from "./admin/EcosystemAdminStudio";
import { VideoListEditor } from "./admin/VideoListEditor";

interface AdminPageProps {
  cards: Performer[];
  ownedIds: string[];
  bots: BotOpponent[];
  fetishes: FetishItem[];
  isAdmin: boolean;
  onAddCard: (card: Performer) => void;
  onUpdateCard: (card: Performer) => void;
  onDeleteCard: (cardId: string) => void;
  onToggleOwned: (cardId: string) => void;
  onResetDefaults: () => void;
  onRefreshData: () => Promise<void>;
  onToast: (msg: string) => void;
}

interface TpdbPerformerResult {
  id: string | number;
  name: string;
  image?: string | null;
  thumbnail?: string | null;
  posters?: { url?: string | null }[] | null;
  images?: (string | { url?: string | null })[] | null;
  rating?: number | null;
  extras?: {
    nationality?: string | null;
    birthplace?: string | null;
    career_start_year?: number | null;
    eye_colour?: string | null;
    hair_colour?: string | null;
    measurements?: string | null;
    cupsize?: string | null;
    height?: string | number | null;
    tattoos?: string | boolean | null;
    piercings?: string | boolean | null;
  };
}

type AdminTab = "cards" | "progression" | "economy" | "ecosystem" | "gang" | "stories" | "seasons" | "catalogue" | "bots" | "assets" | "tpdb";
type CardEditorTab = "core" | "media" | "bio";

const TOKEN_STORAGE_KEY = "acc_tpdb_token";
const RARITIES: Rarity[] = ["Legendary", "Epic", "Rare", "Common"];

/* ───────────── Shared style tokens (matches SeasonStudio, BotStudio & AvatarPackStudio) ───────────── */

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";
const INPUT = `h-9 w-full border border-[#252830] bg-[#101216] px-3 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] transition-colors ${FOCUS}`;
const LABEL =
  "block text-[10px] font-black uppercase tracking-[0.16em] text-[#8e95a2]";

const ADMIN_TABS: { id: AdminTab; label: string }[] = [
  { id: "cards", label: "Cards & TPDB" },
  { id: "progression", label: "Progression & Economy" },
  { id: "economy", label: "Card Economy" },
  { id: "ecosystem", label: "Analytics & Events" },
  { id: "gang", label: "Gang Mode" },
  { id: "stories", label: "Story Builder" },
  { id: "seasons", label: "Seasons" },
  { id: "catalogue", label: "Avatars & Packs" },
  { id: "bots", label: "Bots" },
  { id: "assets", label: "Assets" },
  { id: "tpdb", label: "TPDB APIs" },
];

function emptyDraft(): Performer {
  return {
    id: `card-${Date.now()}`,
    name: "",
    series: "Velvet Series",
    year: new Date().getFullYear(),
    countryCode: "US",
    rarity: "Common",
    overall: 80,
    hearts: 6,
    maxHearts: 6,
    price: 120,
    attributes: { face: 80, ass: 80, kink: 80, breasts: 80, nasty: 80, pop: 80 },
    portraitUrl: "/char.png",
    bio: {
      nationality: "",
      eyeColor: "",
      hairColor: "",
      height: "",
      measurements: "",
      cupSize: "",
      tattoos: "",
      piercings: "",
      traits: [],
    },
  };
}

function countryToCode(nationality?: string | null): string {
  return nationalityToCountryCode(nationality) ?? "US";
}

export const AdminPage: React.FC<AdminPageProps> = ({
  cards,
  ownedIds,
  bots,
  fetishes,
  isAdmin,
  onAddCard,
  onUpdateCard,
  onDeleteCard,
  onToggleOwned,
  onResetDefaults,
  onRefreshData,
  onToast,
}) => {
  const editorRef = useRef<HTMLDivElement>(null);

  const [adminTab, setAdminTab] = useState<AdminTab>("cards");
  const [cardEditorTab, setCardEditorTab] = useState<CardEditorTab>("core");
  const [draft, setDraft] = useState<Performer>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState("");
  const [catalogRarity, setCatalogRarity] = useState<Rarity | "all">("all");
  const [bulkPriceOperation, setBulkPriceOperation] = useState<"increase" | "decrease">("increase");
  const [bulkPriceMode, setBulkPriceMode] = useState<"fixed" | "percent">("percent");
  const [bulkPriceAmount, setBulkPriceAmount] = useState(10);
  const [bulkPriceRarity, setBulkPriceRarity] = useState<Rarity | "all">("all");
  const [bulkPriceBusy, setBulkPriceBusy] = useState(false);
  const [rarityPrices, setRarityPrices] = useState<Record<Rarity, number>>({ ...DEFAULT_RARITY_PRICES });
  const [pricingFormula, setPricingFormula] = useState<PricingFormulaConfig>({ ...DEFAULT_PRICING_FORMULA });
  const [rarityPricesBusy, setRarityPricesBusy] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    api.admin
      .getPricingConfig()
      .then((res) => {
        if (!active) return;
        if (res?.prices) setRarityPrices(res.prices);
        if (res?.formula) setPricingFormula(res.formula);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAdmin]);

  // TPDB Quick Import state (proxied through backend /api/admin/tpdb)
  const [tpdbOpen, setTpdbOpen] = useState(false);
  const [tpdbQuery, setTpdbQuery] = useState("");
  const [tpdbToken, setTpdbToken] = useState<string>(
    () => readStorageString(TOKEN_STORAGE_KEY) ?? ""
  );
  const [tpdbServerConfigured, setTpdbServerConfigured] = useState<boolean | null>(null);
  const [tpdbLoading, setTpdbLoading] = useState(false);
  const [tpdbError, setTpdbError] = useState<string | null>(null);
  const [tpdbResults, setTpdbResults] = useState<TpdbPerformerResult[]>([]);
  const [tpdbImageChoices, setTpdbImageChoices] = useState<string[]>([]);
  const [nastyBreakdown, setNastyBreakdown] = useState<NastyResult | null>(
    null
  );
  const [pendingSaveCard, setPendingSaveCard] = useState(false);
  const [catalogVisibleCount, setCatalogVisibleCount] = useState(24);

  useEffect(() => {
    api.admin.tpdbStatus().then((r) => setTpdbServerConfigured(r.configured)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!pendingSaveCard) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPendingSaveCard(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingSaveCard]);

  const handleSaveToken = (val: string) => {
    setTpdbToken(val);
    writeStorageString(TOKEN_STORAGE_KEY, val);
  };

  const handleSearchTpdb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tpdbQuery.trim()) return;
    setTpdbLoading(true);
    setTpdbError(null);
    setTpdbOpen(true);
    try {
      const json = (await api.admin.tpdbSearchPerformers(
        tpdbQuery.trim(),
        tpdbToken.trim() || undefined
      )) as { data?: TpdbPerformerResult[] };
      setTpdbResults(Array.isArray(json.data) ? json.data : []);
    } catch (err) {
      setTpdbError(
        err instanceof Error ? err.message : "Failed to query TPDB API."
      );
    } finally {
      setTpdbLoading(false);
    }
  };

  const handleImportResult = async (item: TpdbPerformerResult) => {
    const collectImages = (src: TpdbPerformerResult) =>
      Array.from(
        new Set(
          [
            src.image,
            src.thumbnail,
            ...(src.posters ?? []).map((p) => p?.url),
            ...(src.images ?? []).map((im) =>
              typeof im === "string" ? im : im?.url
            ),
          ].filter((u): u is string => Boolean(u && u.trim()))
        )
      );

    let fullItem = item;
    try {
      const detailJson = (await api.admin.tpdbGetPerformer(
        item.id,
        tpdbToken.trim() || undefined
      )) as { data?: TpdbPerformerResult };
      if (detailJson.data) fullItem = detailJson.data;
    } catch {
      // fallback to search item if detail fetch fails
    }

    const candidateImgs = collectImages(fullItem);
    setTpdbImageChoices(candidateImgs);
    const ex = fullItem.extras ?? item.extras ?? {};
    const ratingVal = fullItem.rating ?? item.rating ?? null;

    let totalScenes = 0;
    let sceneFetchFailed = false;
    const sceneCorpus: string[] = [];
    const collectedTags: string[] = [];
    try {
      const maxPages = 4;
      for (let page = 1; page <= maxPages; page++) {
        const sJson = (await api.admin.tpdbSearchScenes(
          item.name,
          page,
          tpdbToken.trim() || undefined
        )) as {
          data?: Array<{
            title?: string | null;
            description?: string | null;
            tags?: Array<{ name?: string } | string> | null;
            performers?: Array<{
              id?: string | number;
              name?: string;
              parent?: { id?: string | number; name?: string } | null;
            }> | null;
          }>;
          meta?: { total?: number; last_page?: number };
        };
          if (page === 1) {
            totalScenes = sJson.meta?.total ?? sJson.data?.length ?? 0;
          }
          const targetName = item.name.trim().toLowerCase();
          const targetId = String(item.id);
          for (const sc of sJson.data ?? []) {
            if (Array.isArray(sc.performers) && sc.performers.length > 0) {
              const hasPerformer = sc.performers.some((p) => {
                const pId = p?.id != null ? String(p.id) : "";
                const parentId =
                  p?.parent?.id != null ? String(p.parent.id) : "";
                const pName = (p?.name ?? "").trim().toLowerCase();
                const parentName = (p?.parent?.name ?? "")
                  .trim()
                  .toLowerCase();
                return (
                  pId === targetId ||
                  parentId === targetId ||
                  pName === targetName ||
                  parentName === targetName
                );
              });
              if (!hasPerformer) continue;
            }
            const tagNames = (sc.tags ?? []).map((t) =>
              typeof t === "string" ? t : t?.name ?? ""
            );
            for (const tn of tagNames) {
              if (tn.trim()) collectedTags.push(tn.trim());
            }
            if (sc.title?.trim()) collectedTags.push(sc.title.trim());
            sceneCorpus.push([...tagNames, sc.title ?? ""].join(" "));
          }
          const lastPage = sJson.meta?.last_page ?? 1;
          if (page >= lastPage) break;
        }
      } catch {
        sceneFetchFailed = sceneCorpus.length === 0;
      }

    const statsPayload = {
      rating: ratingVal,
      measurements: ex.measurements ?? null,
      cupSize: ex.cupsize ?? null,
      tattoos: ex.tattoos ?? null,
      piercings: ex.piercings ?? null,
      totalScenes,
      sceneCorpus,
      tags: collectedTags,
      classificationSource: "tpdb",
      fetchFailed: sceneFetchFailed,
      previousNasty: draft.attributes.nasty,
    };

    let calculated: Awaited<ReturnType<typeof api.admin.calculateStats>>;
    try {
      calculated = await api.admin.calculateStats(statsPayload);
    } catch {
      calculated = calculatePerformerStats(statsPayload, rarityPrices, pricingFormula);
    }

    const {
      attributes: baseAttrs,
      overall: ovr,
      rarity,
      price,
      nastyBreakdown: nastyRes,
    } = calculated;
    const nastyScore = nastyRes.score;
    const popScore = baseAttrs.pop;
    setNastyBreakdown(nastyRes);

    if (sceneFetchFailed) {
      onToast(
        `Imported ${item.name}: scene fetch failed — NASTY preserved (${nastyScore}), POP ${popScore}`
      );
    } else {
      onToast(
        `Imported ${item.name}: ${totalScenes} scenes, NASTY ${nastyScore} (${
          nastyRes.matchedCategories.length > 0
            ? nastyRes.matchedCategories.join(", ")
            : totalScenes === 0
            ? "0 scenes"
            : "Base only"
        }), POP ${popScore}`
      );
    }

    setEditingId(null);
    setCardEditorTab("core");
    setDraft({
      id: `card-${Date.now()}`,
      name: item.name,
      series: "TPDB Import",
      year: ex.career_start_year ?? 2022,
      countryCode: countryToCode(ex.nationality),
      rarity,
      cardType: calculated.cardType ?? "UNCLASSIFIED",
      classification: calculated.classification,
      overall: ovr,
      hearts: 6,
      maxHearts: 6,
      price,
      attributes: baseAttrs,
      portraitUrl: candidateImgs[0] || "/char.png",
      bio: {
        tpdbId: String(item.id),
        nationality: ex.nationality ?? "",
        eyeColor: ex.eye_colour ?? "",
        hairColor: ex.hair_colour ?? "",
        height: ex.height ? String(ex.height) : "",
        measurements: ex.measurements ?? "",
        cupSize: ex.cupsize ?? "",
        tattoos: ex.tattoos ? String(ex.tattoos) : "",
        piercings: ex.piercings ? String(ex.piercings) : "",
        traits: [],
      },
    });
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleAttrChange = (key: keyof PerformerAttributes, val: number) => {
    const clamped = Math.max(1, Math.min(100, Number.isNaN(val) ? 1 : val));
    const nextAttrs = { ...draft.attributes, [key]: clamped };
    const nextOverall = computeOverall(nextAttrs);
    setDraft((prev) => ({
      ...prev,
      attributes: nextAttrs,
      overall: nextOverall,
    }));
  };

  const handleSubmitCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim()) {
      onToast("Performer name is required.");
      setCardEditorTab("core");
      return;
    }
    setPendingSaveCard(true);
  };

  const confirmSaveCard = () => {
    const cleanWinUrls = (draft.winVideoUrls ?? []).map((u) => u.trim()).filter(Boolean);
    const cleanLoseUrls = (draft.loseVideoUrls ?? []).map((u) => u.trim()).filter(Boolean);
    const cleanLevelPortraits = (draft.levelPortraits ?? [])
      .filter((lp) => lp.imageUrl?.trim() && Number(lp.level) >= 2)
      .map((lp) => ({ level: Math.floor(Number(lp.level)), imageUrl: lp.imageUrl.trim() }));
    const cleanDraft: Performer = {
      ...draft,
      levelPortraits: cleanLevelPortraits,
      winVideoUrls: cleanWinUrls,
      winVideoUrl: cleanWinUrls[0] ?? "",
      loseVideoUrls: cleanLoseUrls,
      loseVideoUrl: cleanLoseUrls[0] ?? "",
    };
    if (editingId) {
      onUpdateCard(cleanDraft);
    } else {
      onAddCard({ ...cleanDraft, id: `card-${Date.now()}` });
    }
    setPendingSaveCard(false);
    setEditingId(null);
    setDraft(emptyDraft());
    setTpdbImageChoices([]);
    setNastyBreakdown(null);
  };

  const handleStartEdit = (card: Performer) => {
    setEditingId(card.id);
    setDraft({ ...card, attributes: { ...card.attributes } });
    setTpdbImageChoices([]);
    setNastyBreakdown(null);
    editorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setDraft(emptyDraft());
    setTpdbImageChoices([]);
    setNastyBreakdown(null);
  };

  const filteredCatalog = useMemo(() => {
    const q = catalogFilter.trim().toLowerCase();
    return cards.filter((c) => {
      if (catalogRarity !== "all" && c.rarity !== catalogRarity) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.series.toLowerCase().includes(q) ||
        c.rarity.toLowerCase().includes(q)
      );
    });
  }, [cards, catalogFilter, catalogRarity]);

  return (
    <main className="flex-1 min-h-0 overflow-y-auto bg-transparent text-white">
      <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4 pb-28 flex flex-col gap-5">
        {/* ── Top Studio Header + Horizontal Scrollable Tab Bar ── */}
        <header className="anim-enter-top flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-baseline gap-3">
              <h1 className="font-display text-2xl sm:text-3xl font-black italic uppercase tracking-tight">
                Extras &amp; Studio
              </h1>
              <span className="border border-[#252830] bg-[#15171c] px-2 py-0.5 text-[10px] font-black uppercase tracking-wider text-[var(--accent)] tabular-nums">
                {cards.length} Cards
              </span>
            </div>

            <button
              type="button"
              onClick={onResetDefaults}
              className={`h-9 px-3 border border-[#252830] bg-[#15171c] hover:border-white/30 text-[11px] font-bold uppercase tracking-wider text-zinc-200 hover:text-white inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${FOCUS}`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Refresh</span>
            </button>
          </div>

          <div
            role="tablist"
            aria-label="Admin studios"
            className="flex items-stretch gap-1 overflow-x-auto border-b border-[#252830]"
          >
            {ADMIN_TABS.map((t) => {
              const active = adminTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setAdminTab(t.id)}
                  className={`relative shrink-0 px-4 py-3 font-display text-xs sm:text-sm font-black italic uppercase tracking-wider transition-colors cursor-pointer whitespace-nowrap ${FOCUS} ${
                    active ? "text-white" : "text-[#8e95a2] hover:text-white"
                  }`}
                >
                  {t.label}
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
                  )}
                </button>
              );
            })}
          </div>
        </header>

        {/* Non-Admin Notice */}
        {!isAdmin && (
          <div className="border border-amber-400/35 bg-amber-400/10 px-4 py-3 text-xs text-amber-200 leading-relaxed">
            You are signed in as a player. Admin write operations require an
            Admin account (
            <code className="px-1.5 py-0.5 bg-black/40 text-amber-100">
              admin@cardclub.local
            </code>{" "}
            /{" "}
            <code className="px-1.5 py-0.5 bg-black/40 text-amber-100">
              Admin123!
            </code>
            ).
          </div>
        )}

        {/* ── Studio Views ── */}
        {adminTab === "bots" ? (
          <div className="anim-enter-bottom">
            <BotStudio
              bots={bots}
              cards={cards}
              onRefreshData={onRefreshData}
              onToast={onToast}
            />
          </div>
        ) : adminTab === "progression" ? (
          <div className="anim-enter-bottom">
            <ProgressionAdminStudio cards={cards} bots={bots} onToast={onToast} />
          </div>
        ) : adminTab === "economy" ? (
          <div className="anim-enter-bottom">
            <CardEconomyAdminStudio cards={cards} onToast={onToast} />
          </div>
        ) : adminTab === "gang" ? (
          <div className="anim-enter-bottom">
            <GangAdminStudio onToast={onToast} />
          </div>
        ) : adminTab === "assets" ? (
          <div className="anim-enter-bottom">
            <AssetsStudio />
          </div>
        ) : adminTab === "seasons" ? (
          <div className="anim-enter-bottom">
            <SeasonStudio
              cards={cards}
              bots={bots}
              fetishes={fetishes}
              onToast={onToast}
              onRefreshData={onRefreshData}
            />
          </div>
        ) : adminTab === "stories" ? (
          <div className="anim-enter-bottom">
            <StoryDialogueBuilder
              bots={bots}
              fetishes={fetishes}
              onRefreshData={onRefreshData}
              onToast={onToast}
            />
          </div>
        ) : adminTab === "catalogue" ? (
          <div className="anim-enter-bottom">
            <AvatarPackStudio cards={cards} onToast={onToast} />
          </div>
        ) : adminTab === "ecosystem" ? (
          <div className="anim-enter-bottom">
            <EcosystemAdminStudio onToast={onToast} />
          </div>
        ) : adminTab === "tpdb" ? (
          <div className="anim-enter-bottom">
            <TpdbApiTester
              token={tpdbToken}
              onSaveToken={handleSaveToken}
              onToast={onToast}
            />
          </div>
        ) : (
          /* ══════════════════ CARDS & TPDB STUDIO ══════════════════ */
          <div className="flex flex-col gap-5">
            {/* Collapsible TPDB Quick Import Bar */}
            <section
              className={`border border-[#252830] bg-[#15171c] flex flex-col ${CUT_SM}`}
            >
              <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setTpdbOpen((v) => !v)}
                  className={`flex items-center gap-2 text-left cursor-pointer ${FOCUS}`}
                >
                  <Sparkles className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="font-display text-sm font-black italic uppercase tracking-wider text-white">
                    TPDB Quick Import
                  </span>
                  {tpdbResults.length > 0 && (
                    <span className="bg-[#0b0c0e] text-[var(--accent)] px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                      {tpdbResults.length} results
                    </span>
                  )}
                  {tpdbOpen ? (
                    <ChevronUp size={15} className="text-[#8e95a2]" />
                  ) : (
                    <ChevronDown size={15} className="text-[#8e95a2]" />
                  )}
                </button>

                <form
                  onSubmit={handleSearchTpdb}
                  className="flex flex-1 sm:flex-initial items-center gap-2 min-w-[240px]"
                >
                  <div className="relative flex-1 sm:w-64">
                    <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={tpdbQuery}
                      onChange={(e) => setTpdbQuery(e.target.value)}
                      placeholder="Search performer on TPDB..."
                      className={`h-9 w-full border border-[#252830] bg-[#101216] pl-8 pr-7 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                    />
                    {tpdbQuery && (
                      <button
                        type="button"
                        onClick={() => setTpdbQuery("")}
                        aria-label="Clear TPDB search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={tpdbLoading}
                    className={`h-9 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider hover:brightness-110 transition cursor-pointer disabled:opacity-50 shrink-0 ${CTA_CUT} ${FOCUS}`}
                  >
                    {tpdbLoading ? "Searching…" : "Search"}
                  </button>
                </form>
              </div>

              {tpdbOpen && (
                <div className="border-t border-[#252830] bg-[#101216] p-4 flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={LABEL}>TPDB Bearer Token</span>
                      {tpdbServerConfigured && (
                        <span className="border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                          Server key active
                        </span>
                      )}
                    </div>
                    <div className="relative w-full sm:w-72">
                      <KeyRound className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="password"
                        value={tpdbToken}
                        onChange={(e) => handleSaveToken(e.target.value)}
                        placeholder={tpdbServerConfigured ? "Optional override token..." : "Optional fallback token (set TPDB_API_KEY in backend)..."}
                        aria-label="TPDB Bearer token"
                        className={`h-8 w-full border border-[#252830] bg-[#15171c] pl-8 pr-3 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                      />
                    </div>
                  </div>

                  {tpdbError && (
                    <div className="border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
                      {tpdbError}
                    </div>
                  )}

                  {tpdbResults.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3 pt-1">
                      {tpdbResults.map((item) => (
                        <div
                          key={item.id}
                          className={`border border-[#252830] bg-[#15171c] p-2 flex flex-col gap-2 ${CUT_SM}`}
                        >
                          <img
                            src={item.image || item.thumbnail || "/char.png"}
                            alt={item.name}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            decoding="async"
                            className="w-full h-28 object-cover object-top bg-[#0b0c0e]"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate">
                              {item.name}
                            </div>
                            <div className="text-[10px] text-[#8e95a2] truncate">
                              {item.extras?.nationality ?? "Unknown"} ·{" "}
                              {item.extras?.career_start_year ?? "—"}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleImportResult(item)}
                            className={`w-full h-7 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] hover:bg-[var(--accent)] text-zinc-100 hover:text-[var(--accent-fg)] text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${FOCUS}`}
                          >
                            + Load
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* ── Card Editor + Live Preview Split ── */}
            <div
              ref={editorRef}
              className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start scroll-mt-4"
            >
              {/* LEFT (8 cols): Tabbed Card Editor with Sticky Save Header */}
              <form
                id="card-editor-form"
                onSubmit={handleSubmitCard}
                className={`lg:col-span-8 border border-[#252830] bg-[#15171c] flex flex-col ${CUT}`}
              >
                {/* Sticky Editor Action Header */}
                <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] bg-[#15171c]/95 backdrop-blur-sm px-4 py-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] shrink-0 ${
                        editingId
                          ? "bg-amber-400 text-black"
                          : "bg-[var(--accent)] text-[var(--accent-fg)]"
                      }`}
                    >
                      {editingId ? "Editing" : "New"}
                    </span>
                    <h2 className="font-display text-sm sm:text-base font-black italic uppercase tracking-tight text-white truncate">
                      {editingId
                        ? draft.name || "Untitled Card"
                        : "Create New Card"}
                    </h2>
                  </div>

                  <div className="flex items-center gap-2">
                    {editingId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className={`h-9 px-3 border border-[#252830] bg-[#101216] hover:border-white/30 text-[11px] font-bold text-zinc-300 hover:text-white transition cursor-pointer ${FOCUS}`}
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      className={`h-9 px-4 bg-[var(--accent)] text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider inline-flex items-center gap-1.5 hover:brightness-110 transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
                    >
                      {editingId ? <Save size={14} /> : <Plus size={14} className="stroke-[3]" />}
                      <span>{editingId ? "Save Changes" : "Add Card"}</span>
                    </button>
                  </div>
                </div>

                {/* Editor Sub-Tabs */}
                <div className="flex items-center gap-1 border-b border-[#252830] bg-[#101216]/70 px-4 py-2 overflow-x-auto">
                  {(
                    [
                      { id: "core", label: "1. Identity & Stats", icon: Sparkles },
                      { id: "media", label: "2. Artwork & Videos", icon: Film },
                      { id: "bio", label: "3. Performer Bio", icon: UserRound },
                    ] as const
                  ).map(({ id, label, icon: Icon }) => {
                    const active = cardEditorTab === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCardEditorTab(id)}
                        className={`h-8 px-3 border text-[10px] font-black uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${FOCUS} ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                            : "border-[#252830] bg-[#15171c] text-[#8e95a2] hover:text-white"
                        }`}
                      >
                        <Icon className="w-3 h-3 text-[var(--accent)]" />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* SUB-TAB 1: IDENTITY, ECONOMY & ATTRIBUTES */}
                {cardEditorTab === "core" && (
                  <div className="p-4 sm:p-5 flex flex-col gap-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Field label="Performer Name *">
                        <input
                          type="text"
                          required
                          value={draft.name}
                          onChange={(e) =>
                            setDraft({ ...draft, name: e.target.value })
                          }
                          placeholder="Performer name"
                          className={INPUT}
                        />
                      </Field>
                      <Field label="Series">
                        <input
                          type="text"
                          value={draft.series}
                          onChange={(e) =>
                            setDraft({ ...draft, series: e.target.value })
                          }
                          className={INPUT}
                        />
                      </Field>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5">
                      <Field label="Rarity">
                        <select
                          value={draft.rarity}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              rarity: e.target.value as Rarity,
                            })
                          }
                          className={`${INPUT} cursor-pointer`}
                        >
                          <option value="Common" className="bg-[#14161d] text-white">
                            Common
                          </option>
                          <option value="Rare" className="bg-[#14161d] text-white">
                            Rare
                          </option>
                          <option value="Epic" className="bg-[#14161d] text-white">
                            Epic
                          </option>
                          <option
                            value="Legendary"
                            className="bg-[#14161d] text-white"
                          >
                            Legendary
                          </option>
                        </select>
                      </Field>
                      <Field label="Card Type">
                        <select
                          value={draft.cardType ?? "UNCLASSIFIED"}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              cardType: e.target.value as CardType,
                            })
                          }
                          className={`${INPUT} cursor-pointer`}
                        >
                          <option value="MILF" className="bg-[#14161d] text-white">
                            MILF
                          </option>
                          <option value="BRAT" className="bg-[#14161d] text-white">
                            BRAT
                          </option>
                          <option value="SLUT" className="bg-[#14161d] text-white">
                            SLUT
                          </option>
                          <option value="CUMSLUT" className="bg-[#14161d] text-white">
                            CUMSLUT
                          </option>
                          <option
                            value="UNCLASSIFIED"
                            className="bg-[#14161d] text-white"
                          >
                            Unclassified
                          </option>
                        </select>
                      </Field>
                      <Field label="Limited Exclusive">
                        <label className="flex h-9 items-center gap-2 border border-[#252830] bg-[#101216] px-2.5 text-xs text-zinc-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={Boolean(draft.limitedOnly)}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                limitedOnly: e.target.checked,
                              })
                            }
                            className="accent-[var(--accent)]"
                          />
                          <span className="truncate">Hide from Market &amp; Packs</span>
                        </label>
                      </Field>
                      <Field label="OVR">
                        <input
                          type="number"
                          min={1}
                          max={99}
                          value={draft.overall}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              overall: Number(e.target.value),
                            })
                          }
                          className={`${INPUT} tabular-nums`}
                        />
                      </Field>
                      <Field label="Price (G)">
                        <input
                          type="number"
                          min={50}
                          step={10}
                          value={draft.price}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              price: Number(e.target.value),
                            })
                          }
                          className={`${INPUT} tabular-nums`}
                        />
                      </Field>
                      <Field label="Year">
                        <input
                          type="number"
                          min={1990}
                          max={2030}
                          value={draft.year}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              year: Number(e.target.value),
                            })
                          }
                          className={`${INPUT} tabular-nums`}
                        />
                      </Field>
                      <Field label="Country">
                        <input
                          type="text"
                          maxLength={3}
                          value={draft.countryCode}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              countryCode: e.target.value.toUpperCase(),
                            })
                          }
                          className={INPUT}
                        />
                      </Field>
                    </div>

                    {/* 6 Editable Attributes */}
                    <div className="border-t border-[#252830] pt-4 flex flex-col gap-2.5">
                      <span className={LABEL}>Attributes (1–100)</span>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                        {(
                          [
                            "face",
                            "ass",
                            "kink",
                            "breasts",
                            "nasty",
                            "pop",
                          ] as const
                        ).map((attr) => (
                          <Field key={attr} label={attr.toUpperCase()}>
                            <input
                              type="number"
                              min={1}
                              max={100}
                              value={draft.attributes[attr] ?? 80}
                              onChange={(e) =>
                                handleAttrChange(attr, Number(e.target.value))
                              }
                              className={`${INPUT} tabular-nums text-center font-bold`}
                            />
                          </Field>
                        ))}
                      </div>

                      {nastyBreakdown && (
                        <div
                          data-testid="nasty-breakdown"
                          className="mt-1 border border-[#252830] bg-[#101216] p-3 flex flex-col gap-2.5"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase tracking-widest text-fuchsia-300">
                              NASTY Rating Breakdown ({nastyBreakdown.score}/100)
                            </span>
                            <span className="text-[11px] text-zinc-300 tabular-nums">
                              {nastyBreakdown.pending ? (
                                <span className="text-amber-300">
                                  Scene fetch failed — NASTY preserved (pending)
                                </span>
                              ) : (
                                <>
                                  Base{" "}
                                  <strong className="text-white">
                                    {nastyBreakdown.base.toFixed(1)}
                                  </strong>{" "}
                                  ({nastyBreakdown.totalScenes} scenes,{" "}
                                  {nastyBreakdown.sampledScenes} sampled) + Bonus{" "}
                                  <strong className="text-emerald-300">
                                    +{nastyBreakdown.bonus.toFixed(1)}
                                  </strong>
                                </>
                              )}
                            </span>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {nastyBreakdown.categoryChecks.map((cat) => (
                              <div
                                key={cat.key}
                                className={`border px-2.5 py-2 flex flex-col gap-1 ${
                                  cat.matched
                                    ? "border-emerald-500/35 bg-emerald-500/10"
                                    : "border-[#252830] bg-[#15171c] opacity-70"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1.5">
                                  <span
                                    className={`text-xs font-bold ${
                                      cat.matched
                                        ? "text-emerald-200"
                                        : "text-zinc-400"
                                    }`}
                                  >
                                    {cat.matched ? "✓" : "✕"} {cat.label}
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold tabular-nums px-1.5 py-0.5 ${
                                      cat.matched
                                        ? "bg-emerald-500/20 text-emerald-300"
                                        : "bg-[#101216] text-zinc-500"
                                    }`}
                                  >
                                    {cat.matched
                                      ? `+${cat.bonusPoints.toFixed(0)} pts`
                                      : `0/${cat.bonusPoints.toFixed(0)} pts`}
                                  </span>
                                </div>
                                <span className="text-[10px] text-zinc-400 truncate">
                                  {cat.matched
                                    ? `Matched: ${cat.matchedKeywords.join(", ")}`
                                    : "Not found in sampled scenes"}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Character Special Ability Editor */}
                      <div className="border-t border-[#252830] pt-4 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <span className={LABEL}>Character Special Ability</span>
                            <p className="text-[11px] text-[#8e95a2] mt-0.5">
                              Charges from 0% to 100% during Trump Card battles and activates manually.
                            </p>
                          </div>
                          <label className="inline-flex items-center gap-2 text-xs font-bold text-white cursor-pointer">
                            <input
                              type="checkbox"
                              checked={Boolean(draft.specialAbility?.enabled)}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    enabled: e.target.checked,
                                    name: draft.specialAbility?.name ?? "",
                                    description: draft.specialAbility?.description ?? "",
                                    category: draft.specialAbility?.category ?? "power_strike",
                                    powerRequired: draft.specialAbility?.powerRequired ?? 100,
                                    bonusDamage: draft.specialAbility?.bonusDamage ?? 2,
                                    critChancePct: draft.specialAbility?.critChancePct ?? 35,
                                    critMultiplier: draft.specialAbility?.critMultiplier ?? 1.75,
                                    statDebuffAmount: draft.specialAbility?.statDebuffAmount ?? 6,
                                    comebackHpThreshold: draft.specialAbility?.comebackHpThreshold ?? 3,
                                    shieldBypassPct: draft.specialAbility?.shieldBypassPct ?? 50,
                                    cooldownRounds: draft.specialAbility?.cooldownRounds ?? 0,
                                  },
                                })
                              }
                              className="accent-[var(--accent)]"
                            />
                            <span>Enabled</span>
                          </label>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Ability Name</span>
                            <input
                              type="text"
                              maxLength={60}
                              value={draft.specialAbility?.name ?? ""}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    enabled: draft.specialAbility?.enabled ?? false,
                                    name: e.target.value,
                                    description: draft.specialAbility?.description ?? "",
                                    category: draft.specialAbility?.category ?? "power_strike",
                                    powerRequired: draft.specialAbility?.powerRequired ?? 100,
                                    bonusDamage: draft.specialAbility?.bonusDamage ?? 2,
                                    critChancePct: draft.specialAbility?.critChancePct ?? 35,
                                    critMultiplier: draft.specialAbility?.critMultiplier ?? 1.75,
                                    statDebuffAmount: draft.specialAbility?.statDebuffAmount ?? 6,
                                    comebackHpThreshold: draft.specialAbility?.comebackHpThreshold ?? 3,
                                    shieldBypassPct: draft.specialAbility?.shieldBypassPct ?? 50,
                                    cooldownRounds: draft.specialAbility?.cooldownRounds ?? 0,
                                  },
                                })
                              }
                              placeholder="e.g. Velvet Finisher"
                              className="h-9 w-full border border-[#252830] bg-[#101216] px-3 text-xs text-white outline-none focus:border-[var(--accent)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Category</span>
                            <select
                              value={draft.specialAbility?.category ?? "power_strike"}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    enabled: draft.specialAbility?.enabled ?? false,
                                    name: draft.specialAbility?.name ?? "",
                                    description: draft.specialAbility?.description ?? "",
                                    category: e.target.value as any,
                                    powerRequired: draft.specialAbility?.powerRequired ?? 100,
                                    bonusDamage: draft.specialAbility?.bonusDamage ?? 2,
                                    critChancePct: draft.specialAbility?.critChancePct ?? 35,
                                    critMultiplier: draft.specialAbility?.critMultiplier ?? 1.75,
                                    statDebuffAmount: draft.specialAbility?.statDebuffAmount ?? 6,
                                    comebackHpThreshold: draft.specialAbility?.comebackHpThreshold ?? 3,
                                    shieldBypassPct: draft.specialAbility?.shieldBypassPct ?? 50,
                                    cooldownRounds: draft.specialAbility?.cooldownRounds ?? 0,
                                  },
                                })
                              }
                              className="h-9 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                            >
                              <option value="power_strike">Power Strike (Bonus DMG)</option>
                              <option value="critical_strike">Critical Strike (Crit Chance &amp; Mult)</option>
                              <option value="stat_disruption">Stat Disruption (Lower Opponent Stat)</option>
                              <option value="comeback">Comeback (Low HP Bonus DMG)</option>
                              <option value="shield_breaker">Shield Breaker (Bypass Defense)</option>
                            </select>
                          </label>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Description</span>
                          <input
                            type="text"
                            maxLength={240}
                            value={draft.specialAbility?.description ?? ""}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                specialAbility: {
                                  enabled: draft.specialAbility?.enabled ?? false,
                                  name: draft.specialAbility?.name ?? "",
                                  description: e.target.value,
                                  category: draft.specialAbility?.category ?? "power_strike",
                                  powerRequired: draft.specialAbility?.powerRequired ?? 100,
                                  bonusDamage: draft.specialAbility?.bonusDamage ?? 2,
                                  critChancePct: draft.specialAbility?.critChancePct ?? 35,
                                  critMultiplier: draft.specialAbility?.critMultiplier ?? 1.75,
                                  statDebuffAmount: draft.specialAbility?.statDebuffAmount ?? 6,
                                  comebackHpThreshold: draft.specialAbility?.comebackHpThreshold ?? 3,
                                  shieldBypassPct: draft.specialAbility?.shieldBypassPct ?? 50,
                                  cooldownRounds: draft.specialAbility?.cooldownRounds ?? 0,
                                },
                              })
                            }
                            placeholder="Deals +2 bonus damage when Power reaches 100%."
                            className="h-9 w-full border border-[#252830] bg-[#101216] px-3 text-xs text-white outline-none focus:border-[var(--accent)]"
                          />
                        </label>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Power Req %</span>
                            <input
                              type="number"
                              min={50}
                              max={100}
                              value={draft.specialAbility?.powerRequired ?? 100}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "power_strike", powerRequired: 100, bonusDamage: 2 }),
                                    powerRequired: Number(e.target.value),
                                  },
                                })
                              }
                              className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Bonus DMG</span>
                            <input
                              type="number"
                              min={0}
                              max={10}
                              value={draft.specialAbility?.bonusDamage ?? 2}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "power_strike", powerRequired: 100, bonusDamage: 2 }),
                                    bonusDamage: Number(e.target.value),
                                  },
                                })
                              }
                              className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                            />
                          </label>
                          <label className="space-y-1">
                            <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Cooldown (Rds)</span>
                            <input
                              type="number"
                              min={0}
                              max={5}
                              value={draft.specialAbility?.cooldownRounds ?? 0}
                              onChange={(e) =>
                                setDraft({
                                  ...draft,
                                  specialAbility: {
                                    ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "power_strike", powerRequired: 100, bonusDamage: 2 }),
                                    cooldownRounds: Number(e.target.value),
                                  },
                                })
                              }
                              className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                            />
                          </label>
                          {(draft.specialAbility?.category ?? "power_strike") === "critical_strike" && (
                            <label className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Crit %</span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={draft.specialAbility?.critChancePct ?? 35}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    specialAbility: {
                                      ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "critical_strike", powerRequired: 100, bonusDamage: 2 }),
                                      critChancePct: Number(e.target.value),
                                    },
                                  })
                                }
                                className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          )}
                          {draft.specialAbility?.category === "stat_disruption" && (
                            <label className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Stat Debuff</span>
                              <input
                                type="number"
                                min={1}
                                max={25}
                                value={draft.specialAbility?.statDebuffAmount ?? 6}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    specialAbility: {
                                      ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "stat_disruption", powerRequired: 100, bonusDamage: 1 }),
                                      statDebuffAmount: Number(e.target.value),
                                    },
                                  })
                                }
                                className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          )}
                          {draft.specialAbility?.category === "comeback" && (
                            <label className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Low HP Threshold</span>
                              <input
                                type="number"
                                min={1}
                                max={10}
                                value={draft.specialAbility?.comebackHpThreshold ?? 3}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    specialAbility: {
                                      ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "comeback", powerRequired: 100, bonusDamage: 2 }),
                                      comebackHpThreshold: Number(e.target.value),
                                    },
                                  })
                                }
                                className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          )}
                          {draft.specialAbility?.category === "shield_breaker" && (
                            <label className="space-y-1">
                              <span className="text-[10px] font-bold uppercase text-[#8e95a2]">Bypass %</span>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={draft.specialAbility?.shieldBypassPct ?? 50}
                                onChange={(e) =>
                                  setDraft({
                                    ...draft,
                                    specialAbility: {
                                      ...(draft.specialAbility ?? { enabled: false, name: "", description: "", category: "shield_breaker", powerRequired: 100, bonusDamage: 2 }),
                                      shieldBypassPct: Number(e.target.value),
                                    },
                                  })
                                }
                                className="h-8 w-full border border-[#252830] bg-[#101216] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                              />
                            </label>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: PORTRAIT ARTWORK & WIN/LOSE VIDEOS */}
                {cardEditorTab === "media" && (
                  <div className="p-4 sm:p-5 flex flex-col gap-4">
                    <MediaUrlField
                      label="Portrait artwork"
                      kind="image"
                      value={draft.portraitUrl}
                      onChange={(value) =>
                        setDraft({ ...draft, portraitUrl: value })
                      }
                    />

                    {tpdbImageChoices.length > 1 && (
                      <div>
                        <span className={`${LABEL} mb-2`}>
                          TPDB Image Options ({tpdbImageChoices.length})
                        </span>
                        <div className="flex flex-wrap gap-2">
                          {tpdbImageChoices.map((imgUrl) => {
                            const active = draft.portraitUrl === imgUrl;
                            return (
                              <button
                                key={imgUrl}
                                type="button"
                                onClick={() =>
                                  setDraft({ ...draft, portraitUrl: imgUrl })
                                }
                                className={`w-14 h-20 overflow-hidden border transition cursor-pointer ${
                                  active
                                    ? "border-[var(--accent)] ring-1 ring-[var(--accent)]"
                                    : "border-[#252830] opacity-65 hover:opacity-100"
                                }`}
                              >
                                <img
                                  src={imgUrl}
                                  alt="TPDB option"
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Level-Up Alternate Portraits */}
                    <div className="border-t border-[#252830] pt-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-300">
                          Level-Up Alternate Images ({(draft.levelPortraits ?? []).length})
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              levelPortraits: [
                                ...(draft.levelPortraits ?? []),
                                { level: 2, imageUrl: "" },
                              ],
                            })
                          }
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-2.5 text-[10px] font-black uppercase text-[var(--accent)] hover:bg-[var(--accent)]/20 cursor-pointer"
                        >
                          <Plus size={12} /> Add Level Image
                        </button>
                      </div>
                      {(draft.levelPortraits ?? []).map((lp, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-2 rounded-lg border border-white/10 bg-[#101216] p-2"
                        >
                          <label className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-zinc-400">
                            <span>Lv.</span>
                            <input
                              type="number"
                              min={2}
                              max={20}
                              value={lp.level}
                              onChange={(e) => {
                                const next = [...(draft.levelPortraits ?? [])];
                                next[idx] = { ...lp, level: Number(e.target.value) };
                                setDraft({ ...draft, levelPortraits: next });
                              }}
                              className="h-8 w-14 rounded-md border border-white/10 bg-[#15171c] px-2 text-xs text-white outline-none focus:border-[var(--accent)]"
                            />
                          </label>
                          <input
                            type="url"
                            value={lp.imageUrl}
                            onChange={(e) => {
                              const next = [...(draft.levelPortraits ?? [])];
                              next[idx] = { ...lp, imageUrl: e.target.value };
                              setDraft({ ...draft, levelPortraits: next });
                            }}
                            placeholder="Paste image URL for this card level..."
                            className="h-8 min-w-[180px] flex-1 rounded-md border border-white/10 bg-[#15171c] px-2.5 text-xs text-white outline-none focus:border-[var(--accent)]"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const next = (draft.levelPortraits ?? []).filter((_, i) => i !== idx);
                              setDraft({ ...draft, levelPortraits: next });
                            }}
                            className="grid h-8 w-8 place-items-center rounded-md border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                            title="Remove level image"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#252830] pt-4">
                      <VideoListEditor
                        label="Special Win Videos"
                        urls={draft.winVideoUrls ?? (draft.winVideoUrl ? [draft.winVideoUrl] : [])}
                        onChange={(list) => {
                          const clean = list.map((s) => s.trim()).filter(Boolean);
                          setDraft({
                            ...draft,
                            winVideoUrls: list,
                            winVideoUrl: clean[0] ?? "",
                          });
                        }}
                      />
                      <VideoListEditor
                        label="Special Lose Videos"
                        urls={draft.loseVideoUrls ?? (draft.loseVideoUrl ? [draft.loseVideoUrl] : [])}
                        onChange={(list) => {
                          const clean = list.map((s) => s.trim()).filter(Boolean);
                          setDraft({
                            ...draft,
                            loseVideoUrls: list,
                            loseVideoUrl: clean[0] ?? "",
                          });
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* SUB-TAB 3: PERFORMER BIO */}
                {cardEditorTab === "bio" && (
                  <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Field label="Nationality">
                      <input
                        type="text"
                        value={draft.bio?.nationality ?? ""}
                        onChange={(e) => {
                          const nextNat = e.target.value;
                          const resolvedCode = nationalityToCountryCode(nextNat);
                          setDraft({
                            ...draft,
                            ...(resolvedCode ? { countryCode: resolvedCode } : {}),
                            bio: { ...draft.bio, nationality: nextNat },
                          });
                        }}
                        placeholder="e.g. Australian"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Eye Color">
                      <input
                        type="text"
                        value={draft.bio?.eyeColor ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, eyeColor: e.target.value },
                          })
                        }
                        placeholder="e.g. Hazel"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Hair Color">
                      <input
                        type="text"
                        value={draft.bio?.hairColor ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, hairColor: e.target.value },
                          })
                        }
                        placeholder="e.g. Brunette"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Height">
                      <input
                        type="text"
                        value={draft.bio?.height ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, height: e.target.value },
                          })
                        }
                        placeholder="e.g. 160 cm"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Measurements">
                      <input
                        type="text"
                        value={draft.bio?.measurements ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, measurements: e.target.value },
                          })
                        }
                        placeholder="e.g. 34G-26-38"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Cup Size">
                      <input
                        type="text"
                        value={draft.bio?.cupSize ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, cupSize: e.target.value },
                          })
                        }
                        placeholder="e.g. 32DDD"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Tattoos">
                      <input
                        type="text"
                        value={draft.bio?.tattoos ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, tattoos: e.target.value },
                          })
                        }
                        placeholder="e.g. Yes / None"
                        className={INPUT}
                      />
                    </Field>
                    <Field label="Piercings">
                      <input
                        type="text"
                        value={draft.bio?.piercings ?? ""}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            bio: { ...draft.bio, piercings: e.target.value },
                          })
                        }
                        placeholder="e.g. Yes / None"
                        className={INPUT}
                      />
                    </Field>
                  </div>
                )}
              </form>

              {/* RIGHT (4 cols): Sticky Live Card Preview */}
              <aside
                className={`lg:col-span-4 lg:sticky lg:top-4 border border-[#252830] bg-[#15171c] p-5 flex flex-col items-center gap-4 ${CUT}`}
              >
                <div className="w-full flex items-center justify-between border-b border-[#252830] pb-2.5">
                  <span className={LABEL}>Live Preview</span>
                  <span className="font-display text-sm font-black italic text-[var(--accent)] tabular-nums">
                    {draft.price.toLocaleString()}G
                  </span>
                </div>

                <div className="w-full flex justify-center">
                  <GameCard
                    card={{
                      ...draft,
                      name: draft.name || "New Card",
                    }}
                    hp={draft.hearts}
                    maxHp={draft.maxHearts || draft.hearts}
                  />
                </div>
              </aside>
            </div>

            {/* ── Catalog Cards Management ── */}
            <section
              className={`border border-[#252830] bg-[#15171c] p-4 sm:p-5 flex flex-col gap-4 ${CUT}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] pb-3">
                <div className="flex items-center gap-2.5">
                  <h2 className="font-display text-sm sm:text-base font-black italic uppercase tracking-wide text-white">
                    Catalog Cards
                  </h2>
                  <span className="bg-[#0b0c0e] text-[var(--accent)] px-2 py-0.5 text-[10px] font-black tabular-nums">
                    {filteredCatalog.length} / {cards.length}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1 overflow-x-auto">
                    <button
                      type="button"
                      onClick={() => setCatalogRarity("all")}
                      className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer transition ${
                        catalogRarity === "all"
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                          : "border-[#252830] bg-[#101216] text-[#8e95a2] hover:text-white"
                      }`}
                    >
                      All
                    </button>
                    {RARITIES.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setCatalogRarity(r)}
                        className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer transition ${
                          catalogRarity === r
                            ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                            : "border-[#252830] bg-[#101216] text-[#8e95a2] hover:text-white"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>

                  <div className="relative w-full sm:w-56">
                    <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={catalogFilter}
                      onChange={(e) => setCatalogFilter(e.target.value)}
                      placeholder="Filter catalog..."
                      className={`h-8 w-full border border-[#252830] bg-[#101216] pl-8 pr-7 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                    />
                    {catalogFilter && (
                      <button
                        type="button"
                        onClick={() => setCatalogFilter("")}
                        aria-label="Clear catalog filter"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="border border-[#30343d] bg-[#101216] p-3 sm:p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">Rarity Base Prices & Stat-Distribution Pricing</h3>
                    <p className="mt-1 text-[11px] text-[#8e95a2]">
                      Configure rarity base prices and the Rarity × OVR × Specialization formula. Reset all cards to flat rarity prices or recalculate all cards using their OVR & stat distribution.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                  {RARITIES.map((r) => (
                    <label key={r} className="space-y-1">
                      <span className={LABEL}>{r} Base (G)</span>
                      <input
                        type="number"
                        min={10}
                        step={10}
                        value={rarityPrices[r]}
                        onChange={(e) =>
                          setRarityPrices((prev) => ({
                            ...prev,
                            [r]: Math.max(10, Math.round(Number(e.target.value) || 10)),
                          }))
                        }
                        className={INPUT}
                      />
                    </label>
                  ))}
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={rarityPricesBusy}
                      onClick={async () => {
                        setRarityPricesBusy(true);
                        try {
                          const res = await api.admin.updatePricingConfig({
                            prices: rarityPrices,
                            formula: pricingFormula,
                            applyMode: "none",
                          });
                          setRarityPrices(res.prices);
                          setPricingFormula(res.formula);
                          onToast("Saved pricing defaults.");
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : "Failed to save pricing defaults.");
                        } finally {
                          setRarityPricesBusy(false);
                        }
                      }}
                      className="h-9 w-full border border-[#3a404d] bg-[#1b1f27] px-3 text-[10px] font-black uppercase tracking-wider text-white hover:border-[var(--accent)] disabled:opacity-50"
                    >
                      {rarityPricesBusy ? "Saving…" : "Save Defaults"}
                    </button>
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      disabled={rarityPricesBusy}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            `Reset ALL active cards to flat rarity base prices (Common ${rarityPrices.Common}G, Rare ${rarityPrices.Rare}G, Epic ${rarityPrices.Epic}G, Legendary ${rarityPrices.Legendary}G)?`
                          )
                        )
                          return;
                        setRarityPricesBusy(true);
                        try {
                          const res = await api.admin.updatePricingConfig({
                            prices: rarityPrices,
                            formula: pricingFormula,
                            applyMode: "rarity_base",
                          });
                          setRarityPrices(res.prices);
                          setPricingFormula(res.formula);
                          onToast(`Reset ${res.modified} card prices to rarity base.`);
                          await onRefreshData();
                        } catch (err) {
                          onToast(err instanceof Error ? err.message : "Failed to reset card prices.");
                        } finally {
                          setRarityPricesBusy(false);
                        }
                      }}
                      className="h-9 w-full border border-amber-500/60 bg-amber-500/15 px-3 text-[10px] font-black uppercase tracking-wider text-amber-300 hover:bg-amber-500/25 disabled:opacity-50"
                    >
                      {rarityPricesBusy ? "Resetting…" : "Reset to Rarity Base"}
                    </button>
                  </div>
                </div>

                <div className="border-t border-[#252830] pt-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#cfd5e2]">
                      OVR & Specialization Formula: Price = RarityBase × clamp(min, max, (OVR/ref)^exp) × (1 + min(cap, S × rate))
                    </span>
                    <button
                      type="button"
                      onClick={() => setPricingFormula({ ...DEFAULT_PRICING_FORMULA })}
                      className="text-[10px] font-bold uppercase tracking-wider text-[#8e95a2] hover:text-white"
                    >
                      Reset formula defaults
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <label className="space-y-1">
                      <span className={LABEL}>OVR reference</span>
                      <input type="number" min={1} max={100} value={pricingFormula.ovrReference} onChange={e => setPricingFormula(f => ({ ...f, ovrReference: Number(e.target.value) || 75 }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>OVR exponent</span>
                      <input type="number" min={0} max={5} step={0.1} value={pricingFormula.ovrExponent} onChange={e => setPricingFormula(f => ({ ...f, ovrExponent: Number(e.target.value) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>OVR min mult</span>
                      <input type="number" min={0.1} max={5} step={0.05} value={pricingFormula.ovrMinMult} onChange={e => setPricingFormula(f => ({ ...f, ovrMinMult: Number(e.target.value) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>OVR max mult</span>
                      <input type="number" min={0.1} max={10} step={0.05} value={pricingFormula.ovrMaxMult} onChange={e => setPricingFormula(f => ({ ...f, ovrMaxMult: Number(e.target.value) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>Min price (G)</span>
                      <input type="number" min={1} step={1} value={pricingFormula.minPrice} onChange={e => setPricingFormula(f => ({ ...f, minPrice: Math.max(1, Math.round(Number(e.target.value) || 10)) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>Max stat weight (%)</span>
                      <input type="number" min={0} max={100} step={5} value={Math.round(pricingFormula.maxStatWeight * 100)} onChange={e => setPricingFormula(f => ({ ...f, maxStatWeight: Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100)) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>Top-2 avg weight (%)</span>
                      <input type="number" min={0} max={100} step={5} value={Math.round(pricingFormula.top2Weight * 100)} onChange={e => setPricingFormula(f => ({ ...f, top2Weight: Math.max(0, Math.min(1, (Number(e.target.value) || 0) / 100)) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>Spec / point (%)</span>
                      <input type="number" min={0} max={20} step={0.1} value={Number((pricingFormula.specRatePerPoint * 100).toFixed(2))} onChange={e => setPricingFormula(f => ({ ...f, specRatePerPoint: Math.max(0, (Number(e.target.value) || 0) / 100) }))} className={INPUT} />
                    </label>
                    <label className="space-y-1">
                      <span className={LABEL}>Max spec cap (%)</span>
                      <input type="number" min={0} max={200} step={1} value={Math.round(pricingFormula.maxSpecPremium * 100)} onChange={e => setPricingFormula(f => ({ ...f, maxSpecPremium: Math.max(0, (Number(e.target.value) || 0) / 100) }))} className={INPUT} />
                    </label>
                    <div className="flex items-end">
                      <button
                        type="button"
                        disabled={rarityPricesBusy}
                        onClick={async () => {
                          if (
                            !window.confirm(
                              "Recalculate ALL active card prices using Rarity Base × OVR × Stat Distribution? This will overwrite current prices."
                            )
                          )
                            return;
                          setRarityPricesBusy(true);
                          try {
                            const res = await api.admin.updatePricingConfig({
                              prices: rarityPrices,
                              formula: pricingFormula,
                              applyMode: "formula",
                            });
                            setRarityPrices(res.prices);
                            setPricingFormula(res.formula);
                            onToast(`Recalculated ${res.modified} card prices using OVR & stat distribution.`);
                            await onRefreshData();
                          } catch (err) {
                            onToast(err instanceof Error ? err.message : "Failed to recalculate prices.");
                          } finally {
                            setRarityPricesBusy(false);
                          }
                        }}
                        className="h-9 w-full border border-[var(--accent)] bg-[var(--accent)] px-3 text-[10px] font-black uppercase tracking-wider text-black disabled:opacity-50"
                      >
                        {rarityPricesBusy ? "Applying…" : "Recalculate All"}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-3 text-[11px] text-[#9aa3b2] bg-[#161920] border border-[#252830] px-3 py-2">
                    <span>
                      Preview (Common, 80 OVR): Balanced (80×6) ={" "}
                      <strong className="text-white">
                        {computeCardPrice({ rarity: "Common", overall: 80, attributes: { face: 80, ass: 80, breasts: 80, kink: 80, nasty: 80, pop: 80 }, rarityPrices, formula: pricingFormula })}G
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      1-Stat Specialist (100, 76×5) ={" "}
                      <strong className="text-white">
                        {computeCardPrice({ rarity: "Common", overall: 80, attributes: { face: 100, ass: 76, breasts: 76, kink: 76, nasty: 76, pop: 76 }, rarityPrices, formula: pricingFormula })}G
                      </strong>
                    </span>
                    <span>•</span>
                    <span>
                      2-Stat Specialist (100×2, 70×4) ={" "}
                      <strong className="text-white">
                        {computeCardPrice({ rarity: "Common", overall: 80, attributes: { face: 100, ass: 100, breasts: 70, kink: 70, nasty: 70, pop: 70 }, rarityPrices, formula: pricingFormula })}G
                      </strong>
                    </span>
                  </div>
                </div>
              </div>

              <div className="border border-[#30343d] bg-[#101216] p-3 sm:p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-wider text-white">Bulk Market Price Adjustment</h3>
                    <p className="mt-1 text-[11px] text-[#8e95a2]">Adjust active catalogue card prices in one operation. Minimum price remains 10G.</p>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--accent)]">
                    {bulkPriceRarity === "all" ? cards.filter(c => c && c.price >= 0).length : cards.filter(c => c.rarity === bulkPriceRarity).length} cards in scope
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <label className="space-y-1">
                    <span className={LABEL}>Action</span>
                    <select value={bulkPriceOperation} onChange={e => setBulkPriceOperation(e.target.value as "increase" | "decrease")} className={INPUT}>
                      <option value="increase">Increase prices</option><option value="decrease">Decrease prices</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={LABEL}>Adjustment</span>
                    <select value={bulkPriceMode} onChange={e => setBulkPriceMode(e.target.value as "fixed" | "percent")} className={INPUT}>
                      <option value="percent">Percentage (%)</option><option value="fixed">Fixed Gold (G)</option>
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className={LABEL}>{bulkPriceMode === "percent" ? "Percent" : "Gold amount"}</span>
                    <input type="number" min="0.01" step={bulkPriceMode === "percent" ? "0.5" : "1"} value={bulkPriceAmount} onChange={e => setBulkPriceAmount(Number(e.target.value))} className={INPUT}/>
                  </label>
                  <label className="space-y-1">
                    <span className={LABEL}>Card rarity</span>
                    <select value={bulkPriceRarity} onChange={e => setBulkPriceRarity(e.target.value as Rarity | "all")} className={INPUT}>
                      <option value="all">All rarities</option>{RARITIES.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </label>
                  <div className="flex items-end">
                    <button type="button" disabled={bulkPriceBusy || !Number.isFinite(bulkPriceAmount) || bulkPriceAmount <= 0} onClick={async () => {
                      const scopeCount = cards.filter(c => bulkPriceRarity === "all" || c.rarity === bulkPriceRarity).length;
                      const changeLabel = bulkPriceMode === "percent" ? `${bulkPriceAmount}%` : `${bulkPriceAmount.toLocaleString()}G`;
                      if (!window.confirm(`${bulkPriceOperation === "increase" ? "Increase" : "Decrease"} ${scopeCount} ${bulkPriceRarity === "all" ? "cards" : bulkPriceRarity + " cards"} by ${changeLabel}? This changes catalogue prices permanently.`)) return;
                      setBulkPriceBusy(true);
                      try {
                        const result = await api.admin.bulkAdjustCardPrices({
                          operation: bulkPriceOperation, mode: bulkPriceMode, amount: bulkPriceAmount,
                          ...(bulkPriceRarity !== "all" ? { rarity: bulkPriceRarity } : {}),
                          rounding: "nearest",
                        });
                        onToast(`Updated ${result.modified} of ${result.matched} card prices.`);
                        await onRefreshData();
                      } catch (err) {
                        onToast(err instanceof Error ? err.message : "Bulk price adjustment failed.");
                      } finally { setBulkPriceBusy(false); }
                    }} className="h-9 w-full border border-[var(--accent)] bg-[var(--accent)] px-3 text-[10px] font-black uppercase tracking-wider text-black disabled:opacity-50">
                      {bulkPriceBusy ? "Updating…" : "Apply to cards"}
                    </button>
                  </div>
                </div>
                <p className="text-[10px] text-[#727987]">This adjusts the selected rarity or the entire catalogue. Individual card prices remain editable below. Changes are permanent; use the opposite action to reverse them.</p>
              </div>

              {filteredCatalog.length === 0 ? (
                <div className="py-12 text-center text-xs text-[#8e95a2] border border-dashed border-[#252830]">
                  No catalog cards match your filter.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {filteredCatalog.slice(0, catalogVisibleCount).map((card) => {
                    const isOwned = ownedIds.includes(card.id);
                    const isEditingThis = editingId === card.id;
                    return (
                      <div
                        key={card.id}
                        className={`border p-2.5 flex items-center justify-between gap-3 transition-colors ${CUT_SM} ${
                          isEditingThis
                            ? "border-[var(--accent)] bg-[#141812]"
                            : "border-[#252830] bg-[#101216] hover:border-white/25"
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-11 h-14 p-[1.5px] bg-gradient-to-br ${
                              RARITY_CARD_STYLES[card.rarity].borderGradient
                            } shrink-0`}
                          >
                            <img
                              src={card.portraitUrl}
                              alt={card.name}
                              referrerPolicy="no-referrer"
                              loading="lazy"
                              decoding="async"
                              className="w-full h-full object-cover object-top bg-black/40"
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="font-display text-sm font-black italic uppercase tracking-tight text-white truncate">
                              {card.name}
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#9ca3af] truncate tabular-nums">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  RARITY_CARD_STYLES[card.rarity].swatch
                                }`}
                              />
                              <span className="truncate">
                                {card.rarity} · OVR {card.overall} ·{" "}
                                {card.price.toLocaleString()}G
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => onToggleOwned(card.id)}
                            className={`h-7 px-2.5 border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${
                              isOwned
                                ? "border-emerald-400/35 bg-emerald-400/10 text-emerald-300 hover:bg-emerald-400/20"
                                : "border-[#252830] bg-[#15171c] text-zinc-300 hover:border-white/30"
                            }`}
                            title="Toggle player ownership"
                          >
                            {isOwned ? "Owned" : "Grant"}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartEdit(card)}
                            className="w-7 h-7 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] hover:bg-[var(--accent)] text-zinc-300 hover:text-[var(--accent-fg)] flex items-center justify-center transition cursor-pointer"
                            title="Edit card"
                            aria-label={`Edit ${card.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteCard(card.id)}
                            className="w-7 h-7 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/25 text-rose-400 flex items-center justify-center transition cursor-pointer"
                            title="Delete card"
                            aria-label={`Delete ${card.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              {filteredCatalog.length > catalogVisibleCount && (
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setCatalogVisibleCount((n) => n + 24)}
                    className={`h-9 px-4 border border-[#252830] bg-[#14161d] hover:border-[var(--accent)] text-xs font-black uppercase tracking-wider text-zinc-200 transition cursor-pointer ${FOCUS}`}
                  >
                    Load More ({filteredCatalog.length - catalogVisibleCount} remaining)
                  </button>
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {/* Confirm Save Card Modal */}
      {pendingSaveCard && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPendingSaveCard(false)}
        >
          <div
            className={`w-full max-w-sm border border-[#252830] bg-[#14161d] p-5 shadow-2xl anim-enter-bottom flex flex-col gap-4 ${CUT_SM}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3.5">
              <div
                className={`w-12 h-16 p-[2px] bg-gradient-to-br ${
                  RARITY_CARD_STYLES[draft.rarity].borderGradient
                } shrink-0`}
              >
                <img
                  src={draft.portraitUrl}
                  alt={draft.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-base font-black italic uppercase text-white">
                  {editingId ? "Confirm Update" : "Confirm Add Card"}
                </h3>
                <p className="mt-1 text-xs text-[#9ca3af] leading-relaxed">
                  Save <strong className="text-white">{draft.name}</strong> (
                  {draft.rarity} · OVR {draft.overall}) to MongoDB?
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setPendingSaveCard(false)}
                className="h-10 border border-[#252830] bg-[#101216] hover:border-white/30 text-xs font-bold uppercase tracking-wider text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmSaveCard}
                className={`h-10 bg-[var(--accent)] hover:brightness-110 text-[var(--accent-fg)] text-xs font-black italic uppercase tracking-wider transition cursor-pointer ${CTA_CUT}`}
              >
                Confirm Save
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="flex flex-col gap-1">
    <span className={LABEL}>{label}</span>
    {children}
  </label>
);
