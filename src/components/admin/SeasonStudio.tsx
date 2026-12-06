import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Calendar,
  ChevronRight,
  Crown,
  Gift,
  Layers,
  MessageSquare,
  Plus,
  Power,
  RotateCcw,
  Save,
  Search,
  Shield,
  Skull,
  Sparkles,
  Swords,
  Trash2,
  Trophy,
  X,
} from "lucide-react";
import { api, SeasonData, SeasonEncounter } from "../../api/client";
import {
  BotOpponent,
  FetishItem,
  PersonalityItem,
  Performer,
} from "../../types/game";
import { MediaUrlField } from "./MediaUrlField";

type AdminBot = {
  id: string;
  name: string;
  title: string;
  difficulty: string;
  avatarUrl: string;
  kind?: string;
  bannerUrl?: string;
  bio?: string;
};

type MilestoneDraft = {
  id: string;
  metric: "points" | "gold_earned" | "wins" | "encounters_defeated";
  pointsRequired: number;
  gold: number;
  exp: number;
  cardId: string;
};

type EditorStep = "basics" | "encounters" | "milestones";
type EncounterSubTab = "setup" | "rewards" | "story";
type StoryEventKey = "firstEncounter" | "firstLoss" | "firstVictory";

/* ───────────── Shared style tokens ───────────── */

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CUT_SM =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_8px),calc(100%_-_8px)_100%,0_100%)]";
const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";
const INPUT = `h-9 w-full border border-[#252830] bg-[#101216] px-3 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] transition-colors ${FOCUS}`;
const AREA = `w-full border border-[#252830] bg-[#101216] px-3 py-2 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] transition-colors ${FOCUS}`;
const LABEL =
  "block text-[10px] font-black uppercase tracking-[0.16em] text-[#8e95a2]";

const STORY_EVENTS: { key: StoryEventKey; label: string; short: string }[] = [
  {
    key: "firstEncounter",
    label: "First encounter · before battle",
    short: "Pre-Battle",
  },
  {
    key: "firstLoss",
    label: "First player loss",
    short: "First Loss",
  },
  {
    key: "firstVictory",
    label: "First victory · defeated villain",
    short: "First Victory",
  },
];

const emptyMilestone = (): MilestoneDraft => ({
  id: `milestone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
  metric: "points",
  pointsRequired: 500,
  gold: 250,
  exp: 250,
  cardId: "",
});

const emptyEncounter = (): SeasonEncounter => ({
  id: `enc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  name: "",
  description: "",
  botId: "",
  type: "minion",
  group: "Minions",
  order: 0,
  points: 100,
  requiredWins: 1,
  unlocked: true,
  unlockOperator: "all",
  unlockConditions: [],
  firstWinRewards: [{ type: "gold", quantity: 100 }],
  repeatWinRewards: [{ type: "gold", quantity: 25 }],
  victoryDialogue: "",
  specialDialogues: [],
  storyScenes: {
    firstEncounter: {
      dialogue: "",
      backgroundUrl: "",
      portraitUrl: "",
      musicUrl: "",
      soundUrl: "",
      nodes: [],
    },
    firstLoss: {
      dialogue: "",
      backgroundUrl: "",
      portraitUrl: "",
      musicUrl: "",
      soundUrl: "",
      nodes: [],
    },
    firstVictory: {
      dialogue: "",
      backgroundUrl: "",
      portraitUrl: "",
      musicUrl: "",
      soundUrl: "",
      nodes: [],
    },
  },
});

export const SeasonStudio: React.FC<{
  cards: Performer[];
  bots: BotOpponent[];
  fetishes: FetishItem[];
  onToast: (message: string) => void;
  onRefreshData: () => Promise<void>;
}> = ({ cards, bots, fetishes, onToast, onRefreshData }) => {
  const [tab, setTab] = useState<"seasons" | "villains">("seasons");
  const [editorStep, setEditorStep] = useState<EditorStep>("basics");
  const [selectedEncId, setSelectedEncId] = useState<string | null>(null);
  const [encSubTab, setEncSubTab] = useState<EncounterSubTab>("setup");
  const [storyEvent, setStoryEvent] = useState<StoryEventKey>("firstEncounter");
  const [showLegacyDialogue, setShowLegacyDialogue] = useState(false);

  const [seasons, setSeasons] = useState<SeasonData[]>([]);
  const [adminBots, setAdminBots] = useState<AdminBot[]>([]);
  const [personalityOptions, setPersonalityOptions] = useState<
    PersonalityItem[]
  >([]);
  const [loading, setLoading] = useState(false);

  // Season form state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [startAt, setStartAt] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 16)
  );
  const [durationDays, setDurationDays] = useState(30);
  const [claimGraceDays, setClaimGraceDays] = useState(7);
  const [launchGiftGold, setLaunchGiftGold] = useState(250);
  const [launchGiftExp, setLaunchGiftExp] = useState(150);
  const [launchGiftCardId, setLaunchGiftCardId] = useState("");
  const [publishState, setPublishState] = useState<
    "draft" | "scheduled" | "active"
  >("scheduled");
  const [encounters, setEncounters] = useState<SeasonEncounter[]>([]);
  const [milestones, setMilestones] = useState<MilestoneDraft[]>([
    emptyMilestone(),
  ]);

  // Villain creator state
  const [villainName, setVillainName] = useState("");
  const [villainTitle, setVillainTitle] = useState("Season Villain");
  const [villainAvatar, setVillainAvatar] = useState("");
  const [villainBanner, setVillainBanner] = useState("");
  const [villainBio, setVillainBio] = useState("");
  const [villainDifficulty, setVillainDifficulty] = useState<
    "rookie" | "pro" | "boss"
  >("boss");
  const [villainPersonality, setVillainPersonality] = useState("tactical");
  const [villainDeck, setVillainDeck] = useState<string[]>([]);
  const [deckSearch, setDeckSearch] = useState("");
  const [saving, setSaving] = useState(false);

  const allOpponents = useMemo(
    () => [
      ...bots,
      ...adminBots.filter((b) => !bots.some((x) => x.id === b.id)),
    ],
    [bots, adminBots]
  );

  const filteredDeckCards = useMemo(() => {
    const q = deckSearch.trim().toLowerCase();
    if (!q) return cards;
    return cards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.rarity.toLowerCase().includes(q) ||
        c.series.toLowerCase().includes(q)
    );
  }, [cards, deckSearch]);

  const activeEncounter = useMemo(
    () => encounters.find((e) => e.id === selectedEncId) ?? encounters[0] ?? null,
    [encounters, selectedEncId]
  );

  const existingGroups = useMemo(
    () =>
      Array.from(
        new Set([
          "Minions",
          "Elite Guards",
          "Final Boss",
          ...encounters.map((e) => e.group).filter(Boolean),
        ])
      ),
    [encounters]
  );

  const load = async () => {
    setLoading(true);
    try {
      const [s, b, p] = await Promise.all([
        api.seasons.adminList(),
        api.seasons.adminBots(),
        api.dialogue.personalities(),
      ]);
      setSeasons(s.seasons);
      setAdminBots(b.bots);
      setPersonalityOptions(p.personalities);
      if (
        p.personalities.length &&
        !p.personalities.some((item) => item.name === villainPersonality)
      ) {
        setVillainPersonality(p.personalities[0].name);
      }
    } catch (e) {
      onToast(
        e instanceof Error ? e.message : "Unable to load season studio"
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const resetForm = () => {
    setEditingId(null);
    setName("");
    setDescription("");
    setBannerUrl("");
    setStartAt(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    setDurationDays(30);
    setClaimGraceDays(7);
    setLaunchGiftGold(250);
    setLaunchGiftExp(150);
    setLaunchGiftCardId("");
    setPublishState("scheduled");
    setEncounters([]);
    setSelectedEncId(null);
    setMilestones([emptyMilestone()]);
    setEditorStep("basics");
  };

  const editSeason = (s: SeasonData) => {
    setEditingId(s.id);
    setName(s.name);
    setDescription(s.description);
    setBannerUrl(s.bannerUrl);
    setStartAt(new Date(s.startAt).toISOString().slice(0, 16));
    setDurationDays(
      Math.max(
        1,
        Math.round(
          (new Date(s.endAt).getTime() - new Date(s.startAt).getTime()) /
            86400000
        )
      )
    );
    setClaimGraceDays(s.claimGraceDays);
    setLaunchGiftGold(
      s.launchGift?.find((r) => r.type === "gold")?.quantity ?? 0
    );
    setLaunchGiftExp(
      s.launchGift?.find((r) => r.type === "exp")?.quantity ?? 0
    );
    setLaunchGiftCardId(
      s.launchGift?.find((r) => r.type === "card")?.cardId ?? ""
    );
    setPublishState(
      s.status === "active"
        ? "active"
        : s.status === "draft"
        ? "draft"
        : "scheduled"
    );
    const mappedEncounters = s.encounters.map((e) => ({
      ...e,
      firstWinRewards: e.firstWinRewards ?? [],
      repeatWinRewards: e.repeatWinRewards ?? [],
      victoryDialogue: e.victoryDialogue ?? "",
      specialDialogues: e.specialDialogues ?? [],
    }));
    setEncounters(mappedEncounters);
    setSelectedEncId(mappedEncounters[0]?.id ?? null);
    setMilestones(
      s.milestones?.length
        ? s.milestones.map((m) => ({
            id: m.id,
            metric: m.metric ?? "points",
            pointsRequired: m.pointsRequired,
            gold: m.rewards?.find((r) => r.type === "gold")?.quantity ?? 0,
            exp: m.rewards?.find((r) => r.type === "exp")?.quantity ?? 0,
            cardId: m.rewards?.find((r) => r.type === "card")?.cardId ?? "",
          }))
        : [emptyMilestone()]
    );
    setTab("seasons");
  };

  const addEncounter = () => {
    const next = emptyEncounter();
    setEncounters((old) => [...old, next]);
    setSelectedEncId(next.id);
    setEncSubTab("setup");
  };

  const removeEncounter = (id: string) => {
    setEncounters((old) => {
      const next = old.filter((e) => e.id !== id);
      if (selectedEncId === id) {
        setSelectedEncId(next[0]?.id ?? null);
      }
      return next;
    });
  };

  const moveEncounter = (id: string, dir: -1 | 1) => {
    setEncounters((old) => {
      const idx = old.findIndex((e) => e.id === id);
      const swap = idx + dir;
      if (idx < 0 || swap < 0 || swap >= old.length) return old;
      const copy = [...old];
      [copy[idx], copy[swap]] = [copy[swap], copy[idx]];
      return copy;
    });
  };

  const updateEncounter = (id: string, patch: Partial<SeasonEncounter>) =>
    setEncounters((old) =>
      old.map((e) => (e.id === id ? { ...e, ...patch } : e))
    );

  const saveSeason = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !startAt || encounters.length === 0) {
      onToast(
        "Add a season name, start date, and at least one campaign encounter."
      );
      if (encounters.length === 0) setEditorStep("encounters");
      return;
    }
    const invalidEnc = encounters.find((e) => !e.name.trim() || !e.botId);
    if (invalidEnc) {
      onToast("Every encounter needs a name and an opponent.");
      setSelectedEncId(invalidEnc.id);
      setEditorStep("encounters");
      setEncSubTab("setup");
      return;
    }

    const start = new Date(startAt);
    const end = new Date(start.getTime() + durationDays * 86400000);
    const body = {
      name,
      description,
      bannerUrl,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      status:
        publishState === "active"
          ? "active"
          : publishState === "draft"
          ? "draft"
          : "scheduled",
      claimGraceDays,
      launchGift: [
        { type: "gold", quantity: launchGiftGold },
        { type: "exp", quantity: launchGiftExp },
        ...(launchGiftCardId
          ? [{ type: "card", quantity: 1, cardId: launchGiftCardId }]
          : []),
      ].filter((r) => r.quantity > 0),
      encounters: encounters.map((e, i) => ({
        ...e,
        order: i,
        unlockConditions: e.unlockConditions ?? [],
        firstWinRewards: (e.firstWinRewards ?? []).filter(
          (r) => r.quantity > 0
        ),
        repeatWinRewards: (e.repeatWinRewards ?? []).filter(
          (r) => r.quantity > 0
        ),
        specialDialogues: (e.specialDialogues ?? []).filter((d) =>
          d.text.trim()
        ),
      })),
      milestones: milestones.map((m) => ({
        id: m.id,
        metric: m.metric,
        pointsRequired: m.pointsRequired,
        rewards: [
          { type: "gold", quantity: m.gold },
          { type: "exp", quantity: m.exp },
          ...(m.cardId
            ? [{ type: "card", quantity: 1, cardId: m.cardId }]
            : []),
        ].filter((r) => r.quantity > 0),
      })),
    };

    setSaving(true);
    try {
      if (editingId) await api.seasons.update(editingId, body);
      else await api.seasons.create(body);
      await load();
      await onRefreshData();
      onToast(editingId ? "Season updated." : `Season saved (${publishState}).`);
      resetForm();
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Season save failed");
    } finally {
      setSaving(false);
    }
  };

  const createVillain = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!villainName.trim() || villainDeck.length === 0) {
      onToast("Enter a villain name and select at least one deck card.");
      return;
    }
    setSaving(true);
    try {
      await api.admin.createBot({
        kind: "villain",
        name: villainName,
        title: villainTitle,
        avatarUrl: villainAvatar,
        bannerUrl: villainBanner,
        bio: villainBio,
        difficulty: villainDifficulty,
        personality: villainPersonality,
        preferredAttribute: "face",
        deckCardIds: villainDeck,
        rewardCoins: 100,
        rewardExp: 100,
        dialogue: {
          intro: `I am ${villainName}. Prepare yourself.`,
          onWin: "Your campaign ends here.",
          onLose: "You have earned this victory.",
        },
      });
      await load();
      await onRefreshData();
      setVillainName("");
      setVillainAvatar("");
      setVillainBanner("");
      setVillainBio("");
      setVillainDeck([]);
      onToast("Villain created. You can now add them to a season encounter.");
    } catch (e) {
      onToast(e instanceof Error ? e.message : "Villain creation failed");
    } finally {
      setSaving(false);
    }
  };

  const endPreview = startAt
    ? new Date(
        new Date(startAt).getTime() + durationDays * 86400000
      ).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "—";

  const activeScene = activeEncounter?.storyScenes?.[storyEvent] ?? {
    dialogue: "",
    backgroundUrl: "",
    portraitUrl: "",
    musicUrl: "",
    soundUrl: "",
    nodes: [],
  };

  return (
    <section
      className={`border border-[#252830] bg-[#15171c] text-white flex flex-col ${CUT}`}
    >
      {/* ── STICKY TOP ACTION BAR (Tabs + Save Always Visible Without Scrolling) ── */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] bg-[#15171c]/95 backdrop-blur-sm px-4 sm:px-5">
        <div className="flex items-stretch gap-1">
          <button
            type="button"
            onClick={() => setTab("seasons")}
            className={`relative px-3.5 sm:px-4 py-3 font-display text-sm sm:text-base font-black italic uppercase tracking-tight transition-colors cursor-pointer ${FOCUS} ${
              tab === "seasons"
                ? "text-white"
                : "text-[#8e95a2] hover:text-white"
            }`}
          >
            Seasons
            <span className="ml-2 bg-[#0b0c0e] text-[var(--accent)] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic">
              {seasons.length}
            </span>
            {tab === "seasons" && (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab("villains")}
            className={`relative px-3.5 sm:px-4 py-3 font-display text-sm sm:text-base font-black italic uppercase tracking-tight transition-colors cursor-pointer ${FOCUS} ${
              tab === "villains"
                ? "text-white"
                : "text-[#8e95a2] hover:text-white"
            }`}
          >
            Villain Creator
            <span className="ml-2 bg-[#0b0c0e] text-rose-400 text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic">
              {
                allOpponents.filter((b) => (b as AdminBot).kind === "villain")
                  .length
              }
            </span>
            {tab === "villains" && (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
            )}
          </button>
        </div>

        {/* Always-accessible Save / Create CTA right in the top bar */}
        <div className="flex items-center gap-2 py-2">
          {tab === "seasons" ? (
            <>
              <span className="hidden md:inline-flex items-center gap-2 border border-[#252830] bg-[#101216] px-2.5 h-9 text-[10px] font-black uppercase tracking-wider text-[#8e95a2] tabular-nums">
                <span>
                  <strong className="text-white">{encounters.length}</strong>{" "}
                  enc
                </span>
                <span>·</span>
                <span>
                  <strong className="text-white">{milestones.length}</strong>{" "}
                  mil
                </span>
              </span>

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  title="Discard changes and start a new season"
                  className={`inline-flex h-9 items-center gap-1.5 border border-[#252830] bg-[#101216] hover:border-white/30 px-3 text-[11px] font-bold text-zinc-300 hover:text-white transition cursor-pointer ${FOCUS}`}
                >
                  <RotateCcw size={13} />
                  <span className="hidden sm:inline">Cancel Edit</span>
                </button>
              )}

              <button
                type="submit"
                form="season-studio-form"
                disabled={saving}
                className={`inline-flex h-9 items-center justify-center gap-1.5 bg-[var(--accent)] px-4 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer ${CTA_CUT} ${FOCUS}`}
              >
                <Save size={14} />
                {saving
                  ? "Saving…"
                  : editingId
                  ? "Update Season"
                  : `Save (${publishState})`}
              </button>
            </>
          ) : (
            <>
              <span className="hidden sm:inline-flex items-center border border-[#252830] bg-[#101216] px-2.5 h-9 text-[10px] font-black uppercase tracking-wider text-[#8e95a2] tabular-nums">
                Deck:{" "}
                <strong className="text-[var(--accent)] ml-1">
                  {villainDeck.length}
                </strong>
              </span>
              <button
                type="submit"
                form="villain-creator-form"
                disabled={saving}
                className={`inline-flex h-9 items-center justify-center gap-1.5 bg-[var(--accent)] px-4 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer ${CTA_CUT} ${FOCUS}`}
              >
                <Plus size={14} className="stroke-[3]" />
                {saving ? "Creating…" : "Create Villain"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ────────────────────── TAB 1: VILLAIN CREATOR ────────────────────── */}
      {tab === "villains" ? (
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.75fr)]">
          <form
            id="villain-creator-form"
            onSubmit={createVillain}
            className="flex flex-col gap-3.5"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                <span className={LABEL}>Villain Name</span>
                <input
                  className={`${INPUT} mt-1`}
                  value={villainName}
                  onChange={(e) => setVillainName(e.target.value)}
                  placeholder="The Crimson Queen"
                />
              </label>
              <label>
                <span className={LABEL}>Title</span>
                <input
                  className={`${INPUT} mt-1`}
                  value={villainTitle}
                  onChange={(e) => setVillainTitle(e.target.value)}
                />
              </label>
              <label>
                <span className={LABEL}>Difficulty</span>
                <select
                  className={`${INPUT} mt-1 cursor-pointer`}
                  value={villainDifficulty}
                  onChange={(e) =>
                    setVillainDifficulty(
                      e.target.value as typeof villainDifficulty
                    )
                  }
                >
                  <option value="rookie">Rookie</option>
                  <option value="pro">Pro</option>
                  <option value="boss">Boss</option>
                </select>
              </label>
              <label>
                <span className={LABEL}>Personality</span>
                <select
                  className={`${INPUT} mt-1 cursor-pointer`}
                  value={villainPersonality}
                  onChange={(e) => setVillainPersonality(e.target.value)}
                >
                  {personalityOptions.map((item) => (
                    <option key={item.id} value={item.name}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <MediaUrlField
                label="Villain portrait"
                kind="image"
                value={villainAvatar}
                onChange={setVillainAvatar}
              />
              <MediaUrlField
                label="Villain banner"
                kind="image"
                value={villainBanner}
                onChange={setVillainBanner}
              />
            </div>

            <label>
              <span className={LABEL}>Villain Biography</span>
              <textarea
                className={`${AREA} mt-1`}
                rows={2}
                value={villainBio}
                onChange={(e) => setVillainBio(e.target.value)}
                placeholder="A short introduction to this campaign villain"
              />
            </label>

            {/* Searchable Deck Builder */}
            <div className="border border-[#252830] bg-[#101216] p-3 flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className={LABEL}>Battle Deck</span>
                  <span className="bg-[var(--accent)] text-[var(--accent-fg)] px-1.5 py-0.5 text-[10px] font-black tabular-nums">
                    {villainDeck.length} Selected
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {villainDeck.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setVillainDeck([])}
                      className="text-[10px] font-black uppercase tracking-wider text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <div className="relative w-44">
                    <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={deckSearch}
                      onChange={(e) => setDeckSearch(e.target.value)}
                      placeholder="Filter cards..."
                      className="h-8 w-full border border-[#252830] bg-[#15171c] pl-8 pr-2 text-[11px] text-white outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {filteredDeckCards.map((c) => {
                  const checked = villainDeck.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-2 border px-2 py-1.5 text-xs cursor-pointer transition-colors ${
                        checked
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 text-white"
                          : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) =>
                          setVillainDeck((old) =>
                            e.target.checked
                              ? [...old, c.id]
                              : old.filter((id) => id !== c.id)
                          )
                        }
                        className="accent-[var(--accent)] shrink-0"
                      />
                      <span className="truncate font-bold">{c.name}</span>
                    </label>
                  );
                })}
              </div>
            </div>
          </form>

          {/* Right Sidebar: Live Preview + Existing Opponents */}
          <aside className="flex flex-col gap-3.5">
            <div
              className={`border border-rose-500/30 bg-gradient-to-br from-[#231015] via-[#171115] to-[#101216] overflow-hidden flex flex-row min-h-[140px] ${CUT_SM}`}
            >
              <div className="relative w-24 shrink-0 bg-[#120b0e] border-r border-rose-500/20 grid place-items-center overflow-hidden">
                {villainAvatar ? (
                  <img
                    src={villainAvatar}
                    alt={villainName || "Preview"}
                    className="absolute inset-0 h-full w-full object-cover object-top"
                  />
                ) : (
                  <Skull className="w-8 h-8 text-rose-500/40" />
                )}
              </div>
              <div className="p-3 flex-1 min-w-0 flex flex-col justify-between">
                <div>
                  <span className="bg-rose-500 text-white px-1.5 py-0.5 text-[8px] font-black uppercase tracking-[0.18em]">
                    Preview · {villainDifficulty}
                  </span>
                  <h4 className="mt-1.5 font-display text-lg font-black italic uppercase leading-none text-rose-400 truncate">
                    {villainName.trim() || "Unnamed Villain"}
                  </h4>
                  <p className="mt-1 text-[11px] font-bold text-zinc-300 truncate">
                    {villainTitle || "Season Villain"}
                  </p>
                </div>
                <div className="pt-2 text-[10px] font-black uppercase tracking-wider text-[#8e95a2]">
                  Deck: {villainDeck.length} cards · {villainPersonality}
                </div>
              </div>
            </div>

            <div className="border border-[#252830] bg-[#101216] p-3 flex flex-col gap-2 flex-1">
              <div className="flex items-center justify-between border-b border-[#252830] pb-2">
                <span className={LABEL}>Available Opponents</span>
                <span className="text-[10px] font-black text-white tabular-nums">
                  {allOpponents.length}
                </span>
              </div>
              <div className="flex flex-col gap-1.5 max-h-[300px] overflow-y-auto pr-1">
                {allOpponents.map((b) => {
                  const isVillain = (b as AdminBot).kind === "villain";
                  return (
                    <div
                      key={b.id}
                      className="flex items-center gap-2 border border-[#252830] bg-[#15171c] px-2.5 py-1.5"
                    >
                      <div className="h-7 w-7 shrink-0 overflow-hidden bg-[#0b0c0e] border border-[#252830] grid place-items-center">
                        {b.avatarUrl ? (
                          <img
                            src={b.avatarUrl}
                            alt={b.name}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <Skull className="w-3.5 h-3.5 text-zinc-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate">
                          {b.name}
                        </div>
                        <div className="text-[10px] text-[#8e95a2] truncate">
                          {b.title}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wider ${
                          isVillain
                            ? "bg-rose-500/15 text-rose-400 border border-rose-500/30"
                            : "bg-[#0b0c0e] text-[#8e95a2]"
                        }`}
                      >
                        {isVillain ? "Villain" : b.difficulty}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </aside>
        </div>
      ) : (
        /* ────────────────────── TAB 2: SEASONS BUILDER ────────────────────── */
        <div className="flex flex-col gap-3.5 p-4 sm:p-5">
          {/* ── TOP SEASONS SELECTOR STRIP (1-Click Edit / End / Delete at the Very Top) ── */}
          <div className="flex items-stretch gap-2 overflow-x-auto pb-1">
            {/* + New Season Card */}
            <button
              type="button"
              onClick={resetForm}
              className={`shrink-0 w-36 border border-dashed px-3 py-2.5 flex flex-col justify-center items-center gap-1 transition cursor-pointer ${FOCUS} ${
                !editingId
                  ? "border-[var(--accent)] bg-[var(--accent)]/10 text-white"
                  : "border-[#252830] bg-[#101216] text-[#8e95a2] hover:border-white/30 hover:text-white"
              }`}
            >
              <Plus size={16} className="text-[var(--accent)]" />
              <span className="text-[10px] font-black uppercase tracking-[0.16em]">
                New Season
              </span>
            </button>

            {loading ? (
              <div className="flex items-center px-4 text-xs text-[#8e95a2]">
                Loading seasons…
              </div>
            ) : (
              seasons.map((s) => {
                const isSelected = editingId === s.id;
                const isArchived = s.status === "archived";
                const statusTone =
                  s.status === "active"
                    ? "bg-[var(--accent)] text-[var(--accent-fg)]"
                    : s.status === "scheduled"
                    ? "bg-sky-500/20 text-sky-300 border border-sky-500/30"
                    : isArchived
                    ? "bg-[#1a1d24] text-[#6b7280]"
                    : "bg-[#252830] text-zinc-200";

                return (
                  <div
                    key={s.id}
                    role={isArchived ? undefined : "button"}
                    tabIndex={isArchived ? undefined : 0}
                    onClick={() => {
                      if (!isArchived) editSeason(s);
                    }}
                    onKeyDown={(e) => {
                      if (
                        !isArchived &&
                        (e.key === "Enter" || e.key === " ")
                      ) {
                        e.preventDefault();
                        editSeason(s);
                      }
                    }}
                    className={`shrink-0 w-64 border px-3 py-2.5 flex flex-col justify-between gap-2 transition-colors ${CUT_SM} ${
                      isSelected
                        ? "border-[var(--accent)] bg-[#141812]"
                        : isArchived
                        ? "border-[#252830]/60 bg-[#0d0f13] opacity-60"
                        : "border-[#252830] bg-[#101216] hover:border-white/30 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display text-sm font-black italic uppercase truncate text-white">
                            {s.name}
                          </span>
                        </div>
                        <div className="mt-0.5 text-[10px] font-bold text-[#8e95a2] tabular-nums">
                          {new Date(s.startAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}{" "}
                          –{" "}
                          {new Date(s.endAt).toLocaleDateString(undefined, {
                            month: "short",
                            day: "numeric",
                          })}
                          {" · "}
                          {s.encounters.length} enc
                        </div>
                      </div>
                      <span
                        className={`shrink-0 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider ${statusTone}`}
                      >
                        {isSelected ? "Editing" : s.status}
                      </span>
                    </div>

                    {/* Quick Inline Actions */}
                    <div
                      className="flex items-center justify-between gap-1.5 pt-1 border-t border-[#252830]/80"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[9px] font-black uppercase tracking-wider text-[#6b7280]">
                        {isArchived
                          ? "Archived"
                          : isSelected
                          ? "Loaded in editor"
                          : "Click to edit"}
                      </span>

                      <div className="flex items-center gap-1">
                        {s.status === "active" && (
                          <button
                            type="button"
                            title="End season now"
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  "End this season now? New battles will be disabled."
                                )
                              )
                                return;
                              try {
                                await api.seasons.end(s.id);
                                await load();
                                onToast("Season ended.");
                              } catch (e) {
                                onToast(
                                  e instanceof Error
                                    ? e.message
                                    : "Unable to end season"
                                );
                              }
                            }}
                            className="h-6 px-2 border border-amber-400/30 bg-amber-400/10 hover:bg-amber-400/20 text-[9px] font-black uppercase tracking-wider text-amber-300 inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Power size={10} />
                            End
                          </button>
                        )}
                        {!isArchived && (
                          <button
                            type="button"
                            title={`Delete ${s.name}`}
                            aria-label={`Delete ${s.name}`}
                            onClick={async () => {
                              if (
                                !window.confirm(
                                  `Delete/archive ${s.name}? Player progress and reward history will be preserved, but the season will no longer be playable.`
                                )
                              )
                                return;
                              try {
                                await api.seasons.archive(s.id);
                                await load();
                                if (editingId === s.id) resetForm();
                                onToast(
                                  "Season deleted from the active season list."
                                );
                              } catch (e) {
                                onToast(
                                  e instanceof Error
                                    ? e.message
                                    : "Delete failed"
                                );
                              }
                            }}
                            className="h-6 w-6 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 grid place-items-center cursor-pointer"
                          >
                            <Trash2 size={11} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* ── FULL-WIDTH STEPPED EDITOR ── */}
          <form
            id="season-studio-form"
            onSubmit={saveSeason}
            className="border border-[#252830] bg-[#101216] flex flex-col"
          >
            {/* Editor Step Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] bg-[#15171c] px-3.5 py-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                    editingId
                      ? "bg-amber-400 text-black"
                      : "bg-[var(--accent)] text-[var(--accent-fg)]"
                  }`}
                >
                  {editingId ? "Editing" : "New"}
                </span>
                <h3 className="font-display text-sm sm:text-base font-black italic uppercase tracking-tight truncate">
                  {name.trim() || (editingId ? "Season" : "Untitled Season")}
                </h3>
              </div>

              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: "basics", label: "1. Basics & Gift", icon: Calendar },
                    {
                      id: "encounters",
                      label: `2. Encounters (${encounters.length})`,
                      icon: Swords,
                    },
                    {
                      id: "milestones",
                      label: `3. Milestones (${milestones.length})`,
                      icon: Trophy,
                    },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = editorStep === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setEditorStep(id)}
                      className={`h-8 px-2.5 sm:px-3 border text-[10px] font-black uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition cursor-pointer ${FOCUS} ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                          : "border-[#252830] bg-[#101216] text-[#8e95a2] hover:text-white"
                      }`}
                    >
                      <Icon className="w-3 h-3 text-[var(--accent)]" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* STEP 1: BASICS & LAUNCH GIFT (Compact 2-Column Desktop Layout) */}
            {editorStep === "basics" && (
              <div className="p-4 grid gap-4 lg:grid-cols-12">
                <div className="lg:col-span-7 grid gap-3 sm:grid-cols-2 content-start">
                  <label className="sm:col-span-2">
                    <span className={LABEL}>Season Name</span>
                    <input
                      className={`${INPUT} mt-1`}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="The Dark Empire"
                    />
                  </label>

                  <label className="sm:col-span-2">
                    <span className={LABEL}>Description</span>
                    <textarea
                      className={`${AREA} mt-1`}
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Campaign synopsis shown on the Season Operations screen"
                    />
                  </label>

                  <div className="sm:col-span-2">
                    <MediaUrlField
                      label="Season banner artwork"
                      kind="image"
                      value={bannerUrl}
                      onChange={setBannerUrl}
                    />
                  </div>
                </div>

                <div className="lg:col-span-5 flex flex-col gap-3">
                  {/* Schedule & Publish */}
                  <div className="border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2.5">
                    <div className="flex items-center justify-between">
                      <span className={LABEL}>Schedule &amp; Status</span>
                      <span className="text-[10px] font-bold text-[#8e95a2]">
                        Ends: <strong className="text-white">{endPreview}</strong>
                      </span>
                    </div>

                    <label>
                      <span className="text-[10px] text-[#8e95a2]">
                        Start Date
                      </span>
                      <input
                        type="datetime-local"
                        className={`${INPUT} mt-1`}
                        value={startAt}
                        onChange={(e) => setStartAt(e.target.value)}
                      />
                    </label>

                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="text-[10px] text-[#8e95a2]">
                          Duration (Days)
                        </span>
                        <input
                          type="number"
                          min={1}
                          max={365}
                          className={`${INPUT} mt-1`}
                          value={durationDays}
                          onChange={(e) =>
                            setDurationDays(Math.max(1, Number(e.target.value)))
                          }
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-[#8e95a2]">
                          Claim Grace (Days)
                        </span>
                        <input
                          type="number"
                          min={0}
                          max={90}
                          className={`${INPUT} mt-1`}
                          value={claimGraceDays}
                          onChange={(e) =>
                            setClaimGraceDays(
                              Math.max(0, Number(e.target.value))
                            )
                          }
                        />
                      </label>
                    </div>

                    <label>
                      <span className="text-[10px] text-[#8e95a2]">
                        Publication
                      </span>
                      <select
                        className={`${INPUT} mt-1 cursor-pointer`}
                        value={publishState}
                        onChange={(e) =>
                          setPublishState(e.target.value as typeof publishState)
                        }
                      >
                        <option value="draft">Save as draft</option>
                        <option value="scheduled">
                          Schedule for start date
                        </option>
                        <option value="active">
                          Publish now (start date must be reached)
                        </option>
                      </select>
                    </label>
                  </div>

                  {/* Launch Gift */}
                  <div className="border border-[var(--accent)]/30 bg-[#15171c] p-3 flex flex-col gap-2.5">
                    <div className="flex items-center gap-1.5">
                      <Gift className="w-3.5 h-3.5 text-[var(--accent)]" />
                      <span className="text-[10px] font-black uppercase tracking-[0.16em] text-white">
                        Season Launch Gift (All Players)
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <label>
                        <span className="text-[10px] text-[#8e95a2]">Gold</span>
                        <input
                          className={`${INPUT} mt-1`}
                          type="number"
                          min={0}
                          value={launchGiftGold}
                          onChange={(e) =>
                            setLaunchGiftGold(Number(e.target.value))
                          }
                        />
                      </label>
                      <label>
                        <span className="text-[10px] text-[#8e95a2]">EXP</span>
                        <input
                          className={`${INPUT} mt-1`}
                          type="number"
                          min={0}
                          value={launchGiftExp}
                          onChange={(e) =>
                            setLaunchGiftExp(Number(e.target.value))
                          }
                        />
                      </label>
                      <label className="col-span-2">
                        <span className="text-[10px] text-[#8e95a2]">
                          Optional Card Gift
                        </span>
                        <select
                          className={`${INPUT} mt-1 cursor-pointer`}
                          value={launchGiftCardId}
                          onChange={(e) => setLaunchGiftCardId(e.target.value)}
                        >
                          <option value="">No card gift</option>
                          {cards.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name} · {c.rarity}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: ENCOUNTERS (Master-Detail Split) */}
            {editorStep === "encounters" && (
              <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] min-h-[420px]">
                {/* Left Rail: Encounter Roster */}
                <div className="border-b lg:border-b-0 lg:border-r border-[#252830] bg-[#15171c]/60 p-3 flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={addEncounter}
                    className={`h-9 w-full bg-[var(--accent)] text-[var(--accent-fg)] text-[11px] font-black italic uppercase tracking-wider inline-flex items-center justify-center gap-1.5 hover:brightness-110 transition cursor-pointer ${CTA_CUT} ${FOCUS}`}
                  >
                    <Plus size={14} className="stroke-[3]" />
                    Add Encounter
                  </button>

                  {encounters.length === 0 ? (
                    <div className="flex-1 grid place-items-center py-10 text-center">
                      <p className="text-[10px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                        No encounters yet.
                        <br />
                        Add minions, elites &amp; a boss.
                      </p>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-1.5 max-h-[420px] overflow-y-auto pr-0.5">
                      {encounters.map((enc, idx) => {
                        const isSelected = activeEncounter?.id === enc.id;
                        const isBoss = enc.type === "final_boss";
                        const isIncomplete = !enc.name.trim() || !enc.botId;
                        return (
                          <div
                            key={enc.id}
                            onClick={() => setSelectedEncId(enc.id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setSelectedEncId(enc.id);
                              }
                            }}
                            className={`border p-2 flex items-center gap-2 cursor-pointer transition-colors ${
                              isSelected
                                ? isBoss
                                  ? "border-rose-500 bg-rose-500/10"
                                  : "border-[var(--accent)] bg-[var(--accent)]/10"
                                : "border-[#252830] bg-[#101216] hover:border-white/25"
                            }`}
                          >
                            <div
                              className={`h-7 w-7 shrink-0 grid place-items-center border ${
                                isBoss
                                  ? "border-rose-500/40 bg-rose-500/15 text-rose-400"
                                  : enc.type === "elite"
                                  ? "border-amber-400/40 bg-amber-400/10 text-amber-300"
                                  : "border-[#252830] bg-[#15171c] text-[#8e95a2]"
                              }`}
                            >
                              {isBoss ? (
                                <Crown size={13} />
                              ) : enc.type === "elite" ? (
                                <Swords size={13} />
                              ) : (
                                <Shield size={13} />
                              )}
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-bold text-white truncate">
                                  {enc.name.trim() || `Encounter ${idx + 1}`}
                                </span>
                                {isIncomplete && (
                                  <span
                                    title="Missing name or opponent"
                                    className="h-1.5 w-1.5 rounded-full bg-amber-400 shrink-0"
                                  />
                                )}
                              </div>
                              <div className="text-[9px] font-black uppercase tracking-wider text-[#8e95a2] truncate">
                                {enc.group} · {enc.points} PTS
                              </div>
                            </div>

                            <div
                              className="flex flex-col gap-0.5 shrink-0"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                disabled={idx === 0}
                                onClick={() => moveEncounter(enc.id, -1)}
                                aria-label="Move up"
                                className="text-[#8e95a2] hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowUp size={11} />
                              </button>
                              <button
                                type="button"
                                disabled={idx === encounters.length - 1}
                                onClick={() => moveEncounter(enc.id, 1)}
                                aria-label="Move down"
                                className="text-[#8e95a2] hover:text-white disabled:opacity-25 cursor-pointer"
                              >
                                <ArrowDown size={11} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Right Pane: Selected Encounter Editor */}
                <div className="p-4 flex flex-col gap-3">
                  {!activeEncounter ? (
                    <div className="flex-1 grid place-items-center text-center py-10">
                      <div>
                        <Layers className="w-8 h-8 mx-auto text-[#3a404d] mb-2" />
                        <p className="text-xs font-bold text-[#8e95a2]">
                          Select or add an encounter to configure its opponent,
                          rewards, and story scenes.
                        </p>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#252830] pb-2.5">
                        <div className="flex items-center gap-1.5">
                          {(
                            [
                              { id: "setup", label: "Setup & Unlocks" },
                              { id: "rewards", label: "Win Rewards" },
                              { id: "story", label: "Story Scenes" },
                            ] as const
                          ).map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => setEncSubTab(st.id)}
                              className={`h-8 px-3 text-[10px] font-black uppercase tracking-[0.16em] border transition cursor-pointer ${FOCUS} ${
                                encSubTab === st.id
                                  ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                                  : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                              }`}
                            >
                              {st.label}
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          onClick={() => removeEncounter(activeEncounter.id)}
                          className="inline-flex items-center gap-1 h-8 px-2.5 border border-rose-500/30 bg-rose-500/10 text-[10px] font-black uppercase tracking-wider text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                        >
                          <Trash2 size={12} />
                          Delete
                        </button>
                      </div>

                      {/* SUB-TAB A: SETUP & UNLOCKS */}
                      {encSubTab === "setup" && (
                        <div className="flex flex-col gap-3">
                          <div className="grid gap-2.5 sm:grid-cols-3">
                            <label>
                              <span className={LABEL}>Encounter Name</span>
                              <input
                                className={`${INPUT} mt-1`}
                                placeholder="Gatekeeper"
                                value={activeEncounter.name}
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    name: e.target.value,
                                  })
                                }
                              />
                            </label>

                            <label>
                              <span className={LABEL}>Type</span>
                              <select
                                className={`${INPUT} mt-1 cursor-pointer`}
                                value={activeEncounter.type}
                                onChange={(e) => {
                                  const type = e.target
                                    .value as SeasonEncounter["type"];
                                  updateEncounter(activeEncounter.id, {
                                    type,
                                    group:
                                      type === "minion"
                                        ? "Minions"
                                        : type === "elite"
                                        ? "Elite Guards"
                                        : "Final Boss",
                                  });
                                }}
                              >
                                <option value="minion">Minion</option>
                                <option value="elite">Elite</option>
                                <option value="final_boss">Final Boss</option>
                              </select>
                            </label>

                            <label>
                              <span className={LABEL}>Opponent</span>
                              <select
                                className={`${INPUT} mt-1 cursor-pointer`}
                                value={activeEncounter.botId}
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    botId: e.target.value,
                                  })
                                }
                              >
                                <option value="">Select villain / bot</option>
                                {allOpponents.map((b) => (
                                  <option key={b.id} value={b.id}>
                                    {b.name} — {b.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="grid gap-2.5 sm:grid-cols-4">
                            <label className="sm:col-span-2">
                              <span className={LABEL}>Description</span>
                              <input
                                className={`${INPUT} mt-1`}
                                placeholder="Optional encounter flavor text"
                                value={activeEncounter.description ?? ""}
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    description: e.target.value,
                                  })
                                }
                              />
                            </label>
                            <label>
                              <span className={LABEL}>Group</span>
                              <input
                                className={`${INPUT} mt-1`}
                                placeholder="Minions"
                                value={activeEncounter.group}
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    group: e.target.value,
                                  })
                                }
                              />
                            </label>
                            <div className="grid grid-cols-2 gap-1.5">
                              <label>
                                <span className={LABEL}>PTS</span>
                                <input
                                  className={`${INPUT} mt-1 px-2`}
                                  type="number"
                                  min={0}
                                  value={activeEncounter.points}
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      points: Number(e.target.value),
                                    })
                                  }
                                />
                              </label>
                              <label>
                                <span className={LABEL}>Wins</span>
                                <input
                                  className={`${INPUT} mt-1 px-2`}
                                  type="number"
                                  min={1}
                                  max={100}
                                  value={activeEncounter.requiredWins ?? 1}
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      requiredWins: Math.max(
                                        1,
                                        Number(e.target.value)
                                      ),
                                    })
                                  }
                                />
                              </label>
                            </div>
                          </div>

                          {/* Editable Unlock Conditions */}
                          <div className="border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className={LABEL}>Unlock Conditions</span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEncounter(activeEncounter.id, {
                                      unlockConditions: [
                                        ...activeEncounter.unlockConditions,
                                        { type: "wins", value: 3 },
                                      ],
                                    })
                                  }
                                  className="h-7 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] px-2 text-[10px] font-bold text-zinc-200 cursor-pointer"
                                >
                                  + Win X
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEncounter(activeEncounter.id, {
                                      unlockConditions: [
                                        ...activeEncounter.unlockConditions,
                                        {
                                          type: "defeat_encounter",
                                          target:
                                            encounters.find(
                                              (e) => e.id !== activeEncounter.id
                                            )?.id ?? "",
                                        },
                                      ],
                                    })
                                  }
                                  className="h-7 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] px-2 text-[10px] font-bold text-zinc-200 cursor-pointer"
                                >
                                  + Defeat Enc
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEncounter(activeEncounter.id, {
                                      unlockConditions: [
                                        ...activeEncounter.unlockConditions,
                                        {
                                          type: "defeat_all_group",
                                          target: "Minions",
                                        },
                                      ],
                                    })
                                  }
                                  className="h-7 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] px-2 text-[10px] font-bold text-zinc-200 cursor-pointer"
                                >
                                  + Defeat Group
                                </button>
                                <select
                                  className="h-7 border border-[#252830] bg-[#101216] px-2 text-[10px] font-bold text-white outline-none focus:border-[var(--accent)] cursor-pointer"
                                  value={activeEncounter.unlockOperator}
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      unlockOperator: e.target.value as
                                        | "all"
                                        | "any",
                                    })
                                  }
                                >
                                  <option value="all">ALL</option>
                                  <option value="any">ANY</option>
                                </select>
                              </div>
                            </div>

                            {activeEncounter.unlockConditions.length === 0 ? (
                              <p className="text-[11px] text-[#6b7280]">
                                Unlocked immediately at season start.
                              </p>
                            ) : (
                              <div className="flex flex-col gap-1.5">
                                {activeEncounter.unlockConditions.map(
                                  (c, ci) => (
                                    <div
                                      key={ci}
                                      className="flex items-center gap-2 border border-[#252830] bg-[#101216] px-2.5 py-1.5 text-xs"
                                    >
                                      {c.type === "wins" && (
                                        <>
                                          <span className="text-[11px] text-[#9ca3af] shrink-0">
                                            Win
                                          </span>
                                          <input
                                            type="number"
                                            min={1}
                                            value={c.value ?? 1}
                                            onChange={(e) =>
                                              updateEncounter(
                                                activeEncounter.id,
                                                {
                                                  unlockConditions:
                                                    activeEncounter.unlockConditions.map(
                                                      (cond, j) =>
                                                        j === ci
                                                          ? {
                                                              ...cond,
                                                              value: Math.max(
                                                                1,
                                                                Number(
                                                                  e.target.value
                                                                )
                                                              ),
                                                            }
                                                          : cond
                                                    ),
                                                }
                                              )
                                            }
                                            className="h-7 w-16 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none focus:border-[var(--accent)]"
                                          />
                                          <span className="text-[11px] text-[#9ca3af] flex-1">
                                            season battles
                                          </span>
                                        </>
                                      )}

                                      {c.type === "defeat_encounter" && (
                                        <>
                                          <span className="text-[11px] text-[#9ca3af] shrink-0">
                                            Defeat
                                          </span>
                                          <select
                                            value={c.target ?? ""}
                                            onChange={(e) =>
                                              updateEncounter(
                                                activeEncounter.id,
                                                {
                                                  unlockConditions:
                                                    activeEncounter.unlockConditions.map(
                                                      (cond, j) =>
                                                        j === ci
                                                          ? {
                                                              ...cond,
                                                              target:
                                                                e.target.value,
                                                            }
                                                          : cond
                                                    ),
                                                }
                                              )
                                            }
                                            className="h-7 flex-1 min-w-0 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none focus:border-[var(--accent)]"
                                          >
                                            <option value="">
                                              Select encounter
                                            </option>
                                            {encounters
                                              .filter(
                                                (other) =>
                                                  other.id !==
                                                  activeEncounter.id
                                              )
                                              .map((other, oi) => (
                                                <option
                                                  key={other.id}
                                                  value={other.id}
                                                >
                                                  {other.name.trim() ||
                                                    `Encounter ${oi + 1}`}
                                                </option>
                                              ))}
                                          </select>
                                        </>
                                      )}

                                      {c.type === "defeat_all_group" && (
                                        <>
                                          <span className="text-[11px] text-[#9ca3af] shrink-0">
                                            Defeat all in group
                                          </span>
                                          <select
                                            value={c.target ?? "Minions"}
                                            onChange={(e) =>
                                              updateEncounter(
                                                activeEncounter.id,
                                                {
                                                  unlockConditions:
                                                    activeEncounter.unlockConditions.map(
                                                      (cond, j) =>
                                                        j === ci
                                                          ? {
                                                              ...cond,
                                                              target:
                                                                e.target.value,
                                                            }
                                                          : cond
                                                    ),
                                                }
                                              )
                                            }
                                            className="h-7 flex-1 min-w-0 border border-[#252830] bg-[#15171c] px-2 text-xs text-white outline-none focus:border-[var(--accent)]"
                                          >
                                            {existingGroups.map((g) => (
                                              <option key={g} value={g}>
                                                {g}
                                              </option>
                                            ))}
                                          </select>
                                        </>
                                      )}

                                      <button
                                        type="button"
                                        onClick={() =>
                                          updateEncounter(activeEncounter.id, {
                                            unlockConditions:
                                              activeEncounter.unlockConditions.filter(
                                                (_, j) => j !== ci
                                              ),
                                          })
                                        }
                                        aria-label="Remove condition"
                                        className="text-[#8e95a2] hover:text-rose-400 cursor-pointer p-1"
                                      >
                                        <X size={13} />
                                      </button>
                                    </div>
                                  )
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      {/* SUB-TAB B: WIN REWARDS */}
                      {encSubTab === "rewards" && (
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="border border-[#252830] bg-[#15171c] p-3.5 flex flex-col gap-2.5">
                            <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[var(--accent)]">
                              First Clear Rewards
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                              <label>
                                <span className={LABEL}>Gold</span>
                                <input
                                  className={`${INPUT} mt-1`}
                                  type="number"
                                  min={0}
                                  value={
                                    activeEncounter.firstWinRewards?.find(
                                      (r) => r.type === "gold"
                                    )?.quantity ?? 0
                                  }
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      firstWinRewards: [
                                        ...(
                                          activeEncounter.firstWinRewards ?? []
                                        ).filter((r) => r.type !== "gold"),
                                        {
                                          type: "gold",
                                          quantity: Number(e.target.value),
                                        },
                                      ],
                                    })
                                  }
                                />
                              </label>
                              <label>
                                <span className={LABEL}>EXP</span>
                                <input
                                  className={`${INPUT} mt-1`}
                                  type="number"
                                  min={0}
                                  value={
                                    activeEncounter.firstWinRewards?.find(
                                      (r) => r.type === "exp"
                                    )?.quantity ?? 0
                                  }
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      firstWinRewards: [
                                        ...(
                                          activeEncounter.firstWinRewards ?? []
                                        ).filter((r) => r.type !== "exp"),
                                        {
                                          type: "exp",
                                          quantity: Number(e.target.value),
                                        },
                                      ],
                                    })
                                  }
                                />
                              </label>
                            </div>
                            <label>
                              <span className={LABEL}>First-Win Card</span>
                              <select
                                className={`${INPUT} mt-1 cursor-pointer`}
                                value={
                                  activeEncounter.firstWinRewards?.find(
                                    (r) => r.type === "card"
                                  )?.cardId ?? ""
                                }
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    firstWinRewards: [
                                      ...(
                                        activeEncounter.firstWinRewards ?? []
                                      ).filter((r) => r.type !== "card"),
                                      ...(e.target.value
                                        ? [
                                            {
                                              type: "card" as const,
                                              quantity: 1,
                                              cardId: e.target.value,
                                            },
                                          ]
                                        : []),
                                    ],
                                  })
                                }
                              >
                                <option value="">No card reward</option>
                                {cards.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name} · {c.rarity}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="border border-[#252830] bg-[#15171c] p-3.5 flex flex-col gap-2.5">
                            <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#9ca3af]">
                              Repeat Win Rewards
                            </span>
                            <div className="grid grid-cols-2 gap-2">
                              <label>
                                <span className={LABEL}>Gold</span>
                                <input
                                  className={`${INPUT} mt-1`}
                                  type="number"
                                  min={0}
                                  value={
                                    activeEncounter.repeatWinRewards?.find(
                                      (r) => r.type === "gold"
                                    )?.quantity ?? 0
                                  }
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      repeatWinRewards: [
                                        ...(
                                          activeEncounter.repeatWinRewards ?? []
                                        ).filter((r) => r.type !== "gold"),
                                        {
                                          type: "gold",
                                          quantity: Number(e.target.value),
                                        },
                                      ],
                                    })
                                  }
                                />
                              </label>
                              <label>
                                <span className={LABEL}>EXP</span>
                                <input
                                  className={`${INPUT} mt-1`}
                                  type="number"
                                  min={0}
                                  value={
                                    activeEncounter.repeatWinRewards?.find(
                                      (r) => r.type === "exp"
                                    )?.quantity ?? 0
                                  }
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      repeatWinRewards: [
                                        ...(
                                          activeEncounter.repeatWinRewards ?? []
                                        ).filter((r) => r.type !== "exp"),
                                        {
                                          type: "exp",
                                          quantity: Number(e.target.value),
                                        },
                                      ],
                                    })
                                  }
                                />
                              </label>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* SUB-TAB C: STORY SCENES */}
                      {encSubTab === "story" && (
                        <div className="flex flex-col gap-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              {STORY_EVENTS.map((ev) => (
                                <button
                                  key={ev.key}
                                  type="button"
                                  onClick={() => setStoryEvent(ev.key)}
                                  className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-[0.14em] transition cursor-pointer ${FOCUS} ${
                                    storyEvent === ev.key
                                      ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                                      : "border-[#252830] bg-[#15171c] text-[#8e95a2] hover:text-white"
                                  }`}
                                >
                                  {ev.short}
                                </button>
                              ))}
                            </div>
                            <button
                              type="button"
                              onClick={() => setShowLegacyDialogue((v) => !v)}
                              className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#8e95a2] hover:text-[var(--accent)] cursor-pointer"
                            >
                              <MessageSquare size={12} />
                              {showLegacyDialogue
                                ? "Hide Legacy"
                                : "Legacy & Variants"}
                            </button>
                          </div>

                          <div className="border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2.5">
                            <div className="text-[11px] font-black uppercase tracking-wider text-[var(--accent)]">
                              {
                                STORY_EVENTS.find((e) => e.key === storyEvent)
                                  ?.label
                              }
                            </div>

                            <label>
                              <span className={LABEL}>Dialogue Beats</span>
                              <textarea
                                className={`${AREA} mt-1`}
                                rows={3}
                                placeholder="One beat per line. Supports relation_1–relation_3 and relation_1_role–relation_3_role."
                                value={activeScene.dialogue ?? ""}
                                onChange={(e) =>
                                  updateEncounter(activeEncounter.id, {
                                    storyScenes: {
                                      ...(activeEncounter.storyScenes ?? {}),
                                      [storyEvent]: {
                                        ...activeScene,
                                        dialogue: e.target.value,
                                      },
                                    },
                                  })
                                }
                              />
                            </label>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              <MediaUrlField
                                label="Background image"
                                kind="image"
                                value={activeScene.backgroundUrl ?? ""}
                                onChange={(value) =>
                                  updateEncounter(activeEncounter.id, {
                                    storyScenes: {
                                      ...(activeEncounter.storyScenes ?? {}),
                                      [storyEvent]: {
                                        ...activeScene,
                                        backgroundUrl: value,
                                      },
                                    },
                                  })
                                }
                              />
                              <MediaUrlField
                                label="Character portrait"
                                kind="image"
                                value={activeScene.portraitUrl ?? ""}
                                onChange={(value) =>
                                  updateEncounter(activeEncounter.id, {
                                    storyScenes: {
                                      ...(activeEncounter.storyScenes ?? {}),
                                      [storyEvent]: {
                                        ...activeScene,
                                        portraitUrl: value,
                                      },
                                    },
                                  })
                                }
                              />
                              <MediaUrlField
                                label="Scene music"
                                kind="audio"
                                value={activeScene.musicUrl ?? ""}
                                onChange={(value) =>
                                  updateEncounter(activeEncounter.id, {
                                    storyScenes: {
                                      ...(activeEncounter.storyScenes ?? {}),
                                      [storyEvent]: {
                                        ...activeScene,
                                        musicUrl: value,
                                      },
                                    },
                                  })
                                }
                              />
                              <MediaUrlField
                                label="Scene sound effect"
                                kind="audio"
                                value={activeScene.soundUrl ?? ""}
                                onChange={(value) =>
                                  updateEncounter(activeEncounter.id, {
                                    storyScenes: {
                                      ...(activeEncounter.storyScenes ?? {}),
                                      [storyEvent]: {
                                        ...activeScene,
                                        soundUrl: value,
                                      },
                                    },
                                  })
                                }
                              />
                            </div>

                            <label>
                              <span className={LABEL}>
                                Interactive Dialogue Graph (JSON, Optional)
                              </span>
                              <textarea
                                key={`${activeEncounter.id}-${storyEvent}-${JSON.stringify(
                                  activeScene.nodes ?? []
                                )}`}
                                className={`${AREA} mt-1 font-mono text-[11px]`}
                                rows={4}
                                spellCheck={false}
                                defaultValue={JSON.stringify(
                                  activeScene.nodes ?? [],
                                  null,
                                  2
                                )}
                                onBlur={(e) => {
                                  try {
                                    const nodes = JSON.parse(
                                      e.currentTarget.value
                                    );
                                    if (Array.isArray(nodes)) {
                                      updateEncounter(activeEncounter.id, {
                                        storyScenes: {
                                          ...(activeEncounter.storyScenes ??
                                            {}),
                                          [storyEvent]: {
                                            ...activeScene,
                                            nodes,
                                          },
                                        },
                                      });
                                    }
                                  } catch {
                                    onToast(
                                      "Story graph JSON is invalid. Fix it before saving."
                                    );
                                  }
                                }}
                                placeholder='[{"id":"intro","speaker":"Gina","text":"You finally came here.","choices":[{"label":"I came to win.","nextNodeId":"reply","fetish":"any"}]}]'
                              />
                            </label>
                          </div>

                          {showLegacyDialogue && (
                            <div className="border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2.5">
                              <label>
                                <span className={LABEL}>
                                  Legacy First-Clear Dialogue Fallback
                                </span>
                                <textarea
                                  className={`${AREA} mt-1`}
                                  rows={2}
                                  value={activeEncounter.victoryDialogue ?? ""}
                                  onChange={(e) =>
                                    updateEncounter(activeEncounter.id, {
                                      victoryDialogue: e.target.value,
                                    })
                                  }
                                />
                              </label>

                              <div className="flex items-center justify-between">
                                <span className={LABEL}>
                                  Fetish-Specific Variants
                                </span>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateEncounter(activeEncounter.id, {
                                      specialDialogues: [
                                        ...(activeEncounter.specialDialogues ??
                                          []),
                                        {
                                          fetish: fetishes[0]?.name ?? "any",
                                          personality: "any",
                                          text: "",
                                        },
                                      ],
                                    })
                                  }
                                  className="h-7 border border-[#252830] bg-[#101216] hover:border-[var(--accent)] px-2 text-[10px] font-bold text-white cursor-pointer"
                                >
                                  + Add Variant
                                </button>
                              </div>

                              {(activeEncounter.specialDialogues ?? []).map(
                                (dialogue, di) => (
                                  <div
                                    key={di}
                                    className="grid grid-cols-1 sm:grid-cols-[120px_120px_minmax(0,1fr)_auto] gap-2 border border-[#252830] bg-[#101216] p-2"
                                  >
                                    <select
                                      className={INPUT}
                                      value={dialogue.fetish}
                                      onChange={(e) =>
                                        updateEncounter(activeEncounter.id, {
                                          specialDialogues: (
                                            activeEncounter.specialDialogues ??
                                            []
                                          ).map((d, j) =>
                                            j === di
                                              ? { ...d, fetish: e.target.value }
                                              : d
                                          ),
                                        })
                                      }
                                    >
                                      <option value="any">Any fetish</option>
                                      {fetishes.map((f) => (
                                        <option key={f.id} value={f.name}>
                                          {f.name}
                                        </option>
                                      ))}
                                    </select>
                                    <select
                                      className={INPUT}
                                      value={dialogue.personality}
                                      onChange={(e) =>
                                        updateEncounter(activeEncounter.id, {
                                          specialDialogues: (
                                            activeEncounter.specialDialogues ??
                                            []
                                          ).map((d, j) =>
                                            j === di
                                              ? {
                                                  ...d,
                                                  personality: e.target.value,
                                                }
                                              : d
                                          ),
                                        })
                                      }
                                    >
                                      <option value="any">
                                        Any personality
                                      </option>
                                      {personalityOptions.map((item) => (
                                        <option key={item.id} value={item.name}>
                                          {item.name}
                                        </option>
                                      ))}
                                    </select>
                                    <textarea
                                      className={AREA}
                                      rows={2}
                                      placeholder="Variant dialogue..."
                                      value={dialogue.text}
                                      onChange={(e) =>
                                        updateEncounter(activeEncounter.id, {
                                          specialDialogues: (
                                            activeEncounter.specialDialogues ??
                                            []
                                          ).map((d, j) =>
                                            j === di
                                              ? { ...d, text: e.target.value }
                                              : d
                                          ),
                                        })
                                      }
                                    />
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateEncounter(activeEncounter.id, {
                                          specialDialogues: (
                                            activeEncounter.specialDialogues ??
                                            []
                                          ).filter((_, j) => j !== di),
                                        })
                                      }
                                      className="text-rose-400 hover:text-rose-300 px-1 cursor-pointer"
                                      aria-label="Remove variant"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </div>
                                )
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            {/* STEP 3: MILESTONES */}
            {editorStep === "milestones" && (
              <div className="p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-display text-sm font-black italic uppercase tracking-tight">
                    Season Milestone Rewards
                  </h4>
                  <button
                    type="button"
                    onClick={() =>
                      setMilestones((old) => [...old, emptyMilestone()])
                    }
                    className={`h-8 px-3 bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black italic uppercase tracking-wider inline-flex items-center gap-1 hover:brightness-110 cursor-pointer ${CTA_CUT} ${FOCUS}`}
                  >
                    <Plus size={13} className="stroke-[3]" />
                    Add Milestone
                  </button>
                </div>

                <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                  {milestones.map((m, i) => (
                    <div
                      key={m.id}
                      className={`border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2.5 ${CUT_SM}`}
                    >
                      <div className="flex items-center justify-between border-b border-[#252830] pb-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black italic uppercase">
                          <Sparkles className="w-3.5 h-3.5 text-[var(--accent)]" />
                          Milestone {i + 1}
                        </span>
                        {milestones.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setMilestones((old) =>
                                old.filter((x) => x.id !== m.id)
                              )
                            }
                            className="text-[10px] font-black uppercase tracking-wider text-rose-400 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <label>
                          <span className={LABEL}>Objective</span>
                          <select
                            className={`${INPUT} mt-1 cursor-pointer`}
                            value={m.metric}
                            onChange={(e) =>
                              setMilestones((old) =>
                                old.map((x) =>
                                  x.id === m.id
                                    ? {
                                        ...x,
                                        metric: e.target
                                          .value as MilestoneDraft["metric"],
                                      }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="points">Season points</option>
                            <option value="gold_earned">Season gold</option>
                            <option value="wins">Battle wins</option>
                            <option value="encounters_defeated">
                              Encounters cleared
                            </option>
                          </select>
                        </label>

                        <label>
                          <span className={LABEL}>Target</span>
                          <input
                            className={`${INPUT} mt-1`}
                            type="number"
                            min={1}
                            value={m.pointsRequired}
                            onChange={(e) =>
                              setMilestones((old) =>
                                old.map((x) =>
                                  x.id === m.id
                                    ? {
                                        ...x,
                                        pointsRequired: Number(e.target.value),
                                      }
                                    : x
                                )
                              )
                            }
                          />
                        </label>

                        <label>
                          <span className={LABEL}>Gold</span>
                          <input
                            className={`${INPUT} mt-1`}
                            type="number"
                            min={0}
                            value={m.gold}
                            onChange={(e) =>
                              setMilestones((old) =>
                                old.map((x) =>
                                  x.id === m.id
                                    ? { ...x, gold: Number(e.target.value) }
                                    : x
                                )
                              )
                            }
                          />
                        </label>

                        <label>
                          <span className={LABEL}>EXP</span>
                          <input
                            className={`${INPUT} mt-1`}
                            type="number"
                            min={0}
                            value={m.exp}
                            onChange={(e) =>
                              setMilestones((old) =>
                                old.map((x) =>
                                  x.id === m.id
                                    ? { ...x, exp: Number(e.target.value) }
                                    : x
                                )
                              )
                            }
                          />
                        </label>

                        <label className="col-span-2">
                          <span className={LABEL}>Optional Card</span>
                          <select
                            className={`${INPUT} mt-1 cursor-pointer`}
                            value={m.cardId}
                            onChange={(e) =>
                              setMilestones((old) =>
                                old.map((x) =>
                                  x.id === m.id
                                    ? { ...x, cardId: e.target.value }
                                    : x
                                )
                              )
                            }
                          >
                            <option value="">No card reward</option>
                            {cards.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} · {c.rarity}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </form>
        </div>
      )}
    </section>
  );
};
