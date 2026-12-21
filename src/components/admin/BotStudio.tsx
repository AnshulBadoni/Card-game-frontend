import React, { useMemo, useState } from "react";
import {
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Search,
  Shield,
  Skull,
  Swords,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { BotOpponent, Performer, Rarity } from "../../types/game";
import { api } from "../../api/client";
import { MediaUrlField } from "./MediaUrlField";

interface Props {
  bots: BotOpponent[];
  cards: Performer[];
  onRefreshData: () => Promise<void>;
  onToast: (message: string) => void;
}

type KindFilter = "all" | "bot" | "villain";
type EditorTab = "profile" | "deck" | "dialogue";

/* ───────────── Shared style tokens (matches SeasonStudio & AvatarPackStudio) ───────────── */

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

const ATTRIBUTES: BotOpponent["preferredAttribute"][] = [
  "face",
  "ass",
  "kink",
  "breasts",
  "nasty",
  "pop",
];
const DIFFICULTIES: BotOpponent["difficulty"][] = ["rookie", "amateur", "semi-pro", "professional", "expert", "master", "elite", "champion", "legendary", "boss"];
const RARITIES: Rarity[] = ["Legendary", "Epic", "Rare", "Common"];

const blank = (): Omit<BotOpponent, "id"> => ({
  kind: "bot",
  name: "",
  title: "New challenger",
  avatarUrl: "",
  bannerUrl: "",
  bio: "",
  difficulty: "rookie",
  personality: "balanced",
  preferredAttribute: "face",
  deckCardIds: [],
  rewardCoins: 75,
  rewardExp: 50,
  dialogue: {
    intro: "Show me what your deck can do.",
    onWin: "Better luck next time.",
    onLose: "Impressive play.",
  },
});

function BotAvatar({
  src,
  alt,
  isVillain,
}: {
  src?: string;
  alt: string;
  isVillain: boolean;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  if (!src || failedSrc === src) {
    return (
      <div className="h-full w-full grid place-items-center text-zinc-500">
        {isVillain ? (
          <Skull size={18} className="text-rose-400/70" />
        ) : (
          <UserRound size={18} />
        )}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailedSrc(src)}
      className="h-full w-full object-cover object-top"
    />
  );
}

export const BotStudio: React.FC<Props> = ({
  bots,
  cards,
  onRefreshData,
  onToast,
}) => {
  const [draft, setDraft] = useState<Omit<BotOpponent, "id">>(blank());
  const [editing, setEditing] = useState<string | null>(null);
  const [editorTab, setEditorTab] = useState<EditorTab>("profile");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [query, setQuery] = useState("");
  const [deckQuery, setDeckQuery] = useState("");
  const [deckRarity, setDeckRarity] = useState<Rarity | "all">("all");
  const [saving, setSaving] = useState(false);
  const [targetOvr, setTargetOvr] = useState(74);
  const [generatorCount, setGeneratorCount] = useState(5);
  const [generatingDeck, setGeneratingDeck] = useState(false);

  const botCount = useMemo(
    () => bots.filter((b) => (b.kind ?? "bot") !== "villain").length,
    [bots]
  );
  const villainCount = useMemo(
    () => bots.filter((b) => b.kind === "villain").length,
    [bots]
  );

  const filteredBots = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bots.filter((b) => {
      const isVillain = b.kind === "villain";
      if (kindFilter === "bot" && isVillain) return false;
      if (kindFilter === "villain" && !isVillain) return false;
      if (!q) return true;
      return `${b.name} ${b.title} ${b.difficulty} ${b.personality}`
        .toLowerCase()
        .includes(q);
    });
  }, [bots, query, kindFilter]);

  const filteredCards = useMemo(() => {
    const q = deckQuery.trim().toLowerCase();
    return cards
      .filter((c) => {
        if (deckRarity !== "all" && c.rarity !== deckRarity) return false;
        if (!q) return true;
        return `${c.name} ${c.series} ${c.rarity}`.toLowerCase().includes(q);
      })
      .sort((a, b) => b.overall - a.overall);
  }, [cards, deckQuery, deckRarity]);

  const deckAvgOvr = useMemo(() => {
    if (!draft.deckCardIds.length) return 0;
    const selected = cards.filter((c) => draft.deckCardIds.includes(c.id));
    if (!selected.length) return 0;
    return Math.round(
      selected.reduce((sum, c) => sum + c.overall, 0) / selected.length
    );
  }, [cards, draft.deckCardIds]);

  const update = <K extends keyof Omit<BotOpponent, "id">>(
    key: K,
    value: Omit<BotOpponent, "id">[K]
  ) => setDraft((prev) => ({ ...prev, [key]: value }));

  const resetForm = () => {
    setEditing(null);
    setDraft(blank());
    setEditorTab("profile");
  };

  const startEdit = (bot: BotOpponent) => {
    const { id, ...rest } = bot;
    setEditing(id);
    setDraft({
      ...blank(),
      ...rest,
      kind: bot.kind ?? "bot",
      bannerUrl: bot.bannerUrl ?? "",
      bio: bot.bio ?? "",
      deckCardIds: [...bot.deckCardIds],
      dialogue: {
        intro: bot.dialogue?.intro ?? "",
        onWin: bot.dialogue?.onWin ?? "",
        onLose: bot.dialogue?.onLose ?? "",
      },
    });
  };

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.name.trim() || !draft.title.trim()) {
      onToast("Bot name and title are required.");
      setEditorTab("profile");
      return;
    }
    setSaving(true);
    try {
      if (editing) await api.admin.updateBot(editing, draft);
      else await api.admin.createBot(draft);
      await onRefreshData();
      resetForm();
      onToast(editing ? "Bot updated." : "Bot created.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not save bot");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (bot: BotOpponent) => {
    if (
      !window.confirm(
        `Disable ${bot.name}? Existing story references will remain intact.`
      )
    ) {
      return;
    }
    try {
      await api.admin.deleteBot(bot.id);
      if (editing === bot.id) resetForm();
      await onRefreshData();
      onToast("Bot disabled.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Could not disable bot");
    }
  };

  const toggleDeckCard = (cardId: string) => {
    update(
      "deckCardIds",
      draft.deckCardIds.includes(cardId)
        ? draft.deckCardIds.filter((id) => id !== cardId)
        : [...draft.deckCardIds, cardId]
    );
  };

  const isVillainDraft = draft.kind === "villain";
  const canSubmit =
    !saving && Boolean(draft.name.trim()) && Boolean(draft.title.trim());

  return (
    <section
      className={`border border-[#252830] bg-[#15171c] text-white flex flex-col ${CUT}`}
    >
      {/* ── STICKY TOP ACTION BAR (Save Always Accessible Without Scrolling) ── */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] bg-[#15171c]/95 backdrop-blur-sm px-4 sm:px-5">
        <div className="flex items-stretch gap-1">
          {(
            [
              { id: "all", label: "All Opponents", count: bots.length },
              { id: "bot", label: "Bots", count: botCount },
              { id: "villain", label: "Villains", count: villainCount },
            ] as const
          ).map((t) => {
            const active = kindFilter === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setKindFilter(t.id)}
                className={`relative px-3 sm:px-4 py-3 font-display text-sm sm:text-base font-black italic uppercase tracking-tight transition-colors cursor-pointer ${FOCUS} ${
                  active ? "text-white" : "text-[#8e95a2] hover:text-white"
                }`}
              >
                {t.label}
                <span
                  className={`ml-1.5 bg-[#0b0c0e] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums align-middle not-italic ${
                    t.id === "villain" ? "text-rose-400" : "text-[var(--accent)]"
                  }`}
                >
                  {t.count}
                </span>
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 py-2">
          {editing ? (
            <button
              type="button"
              onClick={resetForm}
              className={`inline-flex h-9 items-center gap-1.5 border border-[#252830] bg-[#101216] hover:border-white/30 px-3 text-[11px] font-bold text-zinc-300 hover:text-white transition cursor-pointer ${FOCUS}`}
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Cancel Edit</span>
            </button>
          ) : (
            <span className="hidden md:inline-flex items-center border border-[#252830] bg-[#101216] px-2.5 h-9 text-[10px] font-black uppercase tracking-wider text-[#8e95a2] tabular-nums">
              Deck:{" "}
              <strong className="text-white ml-1">
                {draft.deckCardIds.length}
              </strong>
              {deckAvgOvr > 0 && (
                <span className="ml-1.5 text-[var(--accent)]">
                  · {deckAvgOvr} OVR
                </span>
              )}
            </span>
          )}

          <button
            type="submit"
            form="bot-studio-form"
            disabled={!canSubmit}
            className={`inline-flex h-9 items-center justify-center gap-1.5 bg-[var(--accent)] px-4 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer ${CTA_CUT} ${FOCUS}`}
          >
            <Save size={14} />
            {saving ? "Saving…" : editing ? "Save Changes" : "Create Bot"}
          </button>
        </div>
      </div>

      {/* ── MASTER-DETAIL BODY: Catalogue (Left) + Tabbed Editor (Right) ── */}
      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)] items-start">
        {/* LEFT RAIL: Searchable Bot Catalogue */}
        <aside className="border border-[#252830] bg-[#101216] p-3 flex flex-col gap-2.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search bots..."
                className={`h-9 w-full border border-[#252830] bg-[#15171c] pl-8 pr-7 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={resetForm}
              title="Create new bot"
              className={`h-9 px-2.5 border text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1 transition cursor-pointer shrink-0 ${FOCUS} ${
                !editing
                  ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                  : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
              }`}
            >
              <Plus size={13} className="text-[var(--accent)]" />
              <span>New</span>
            </button>
          </div>

          <div className="flex flex-col gap-2 max-h-[560px] overflow-y-auto pr-0.5">
            {filteredBots.length === 0 ? (
              <p className="border border-dashed border-[#252830] py-10 text-center text-[11px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                No active bots found
              </p>
            ) : (
              filteredBots.map((bot) => {
                const isSelected = editing === bot.id;
                const isVillain = bot.kind === "villain";
                const missingArt = !bot.avatarUrl && !bot.bannerUrl;

                return (
                  <article
                    key={bot.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => startEdit(bot)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        startEdit(bot);
                      }
                    }}
                    className={`border p-2.5 flex items-center gap-3 transition-colors cursor-pointer ${CUT_SM} ${
                      isSelected
                        ? "border-[var(--accent)] bg-[#141812]"
                        : "border-[#252830] bg-[#15171c] hover:border-white/30"
                    }`}
                  >
                    <div
                      className={`h-12 w-12 shrink-0 overflow-hidden border bg-[#0b0c0e] ${
                        isVillain
                          ? "border-rose-500/35"
                          : "border-[#252830]"
                      }`}
                    >
                      <BotAvatar
                        src={bot.avatarUrl || bot.bannerUrl}
                        alt={bot.name}
                        isVillain={isVillain}
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="font-display text-sm font-black italic uppercase truncate text-white">
                          {bot.name}
                        </span>
                        <span
                          className={`shrink-0 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider ${
                            isVillain
                              ? "bg-rose-500/20 text-rose-300 border border-rose-500/30"
                              : "bg-[#0b0c0e] text-[#8e95a2]"
                          }`}
                        >
                          {isVillain ? "Villain" : bot.difficulty}
                        </span>
                      </div>

                      <div className="mt-0.5 truncate text-[11px] text-[#9ca3af]">
                        {bot.title} · {bot.personality}
                      </div>

                      <div className="mt-1 flex items-center gap-2 text-[10px] font-bold text-[#6b7280] tabular-nums">
                        <span>{bot.deckCardIds.length} cards</span>
                        <span>·</span>
                        <span>
                          {bot.rewardCoins}G / {bot.rewardExp} EXP
                        </span>
                        {missingArt && (
                          <span className="text-amber-400">· No art</span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      title={`Disable ${bot.name}`}
                      aria-label={`Disable ${bot.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void remove(bot);
                      }}
                      className="h-8 w-8 shrink-0 border border-rose-500/25 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 grid place-items-center transition cursor-pointer"
                    >
                      <Trash2 size={13} />
                    </button>
                  </article>
                );
              })
            )}
          </div>
        </aside>

        {/* RIGHT PANE: Live Preview + Tabbed Bot Editor */}
        <form
          id="bot-studio-form"
          onSubmit={save}
          className="border border-[#252830] bg-[#101216] flex flex-col min-w-0"
        >
          {/* Compact Live Preview Strip */}
          <div
            className={`relative overflow-hidden border-b border-[#252830] p-4 flex items-center gap-4 ${
              isVillainDraft
                ? "bg-gradient-to-r from-[#231015] via-[#171115] to-[#15171c]"
                : "bg-[#15171c]"
            }`}
          >
            {draft.bannerUrl && (
              <>
                <img
                  src={draft.bannerUrl}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="pointer-events-none absolute inset-y-0 right-0 h-full max-w-[45%] object-cover opacity-25 select-none"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#15171c] via-[#15171c]/80 to-transparent"
                />
              </>
            )}

            <div
              className={`relative z-10 h-16 w-14 shrink-0 overflow-hidden border bg-[#0b0c0e] ${
                isVillainDraft ? "border-rose-500/40" : "border-[#252830]"
              }`}
            >
              <BotAvatar
                src={draft.avatarUrl || draft.bannerUrl}
                alt={draft.name || "Bot preview"}
                isVillain={isVillainDraft}
              />
            </div>

            <div className="relative z-10 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                    editing
                      ? "bg-amber-400 text-black"
                      : "bg-[var(--accent)] text-[var(--accent-fg)]"
                  }`}
                >
                  {editing ? "Editing" : "New"}
                </span>
                <span
                  className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.16em] ${
                    isVillainDraft
                      ? "bg-rose-500 text-white"
                      : "bg-[#101216] border border-[#252830] text-zinc-300"
                  }`}
                >
                  {isVillainDraft ? "Villain" : "Regular Bot"} ·{" "}
                  {draft.difficulty}
                </span>
              </div>

              <h2 className="mt-1.5 font-display text-lg sm:text-xl font-black italic uppercase tracking-tight leading-none truncate">
                {draft.name.trim() || "Untitled Opponent"}
              </h2>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-bold text-[#9ca3af] tabular-nums">
                <span className="truncate">{draft.title || "No title"}</span>
                <span>·</span>
                <span>{draft.deckCardIds.length} cards</span>
                {deckAvgOvr > 0 && (
                  <>
                    <span>·</span>
                    <span className="text-[var(--accent)]">
                      {deckAvgOvr} Avg OVR
                    </span>
                  </>
                )}
                <span>·</span>
                <span>
                  {draft.rewardCoins}G / {draft.rewardExp} EXP
                </span>
              </div>
            </div>
          </div>

          {/* Editor Sub-Tabs */}
          <div className="flex items-center gap-1 border-b border-[#252830] bg-[#15171c]/60 px-3.5 py-2 overflow-x-auto">
            {(
              [
                { id: "profile", label: "1. Profile & Media", icon: Shield },
                {
                  id: "deck",
                  label: `2. Battle Deck (${draft.deckCardIds.length})`,
                  icon: Swords,
                },
                { id: "dialogue", label: "3. Dialogue", icon: MessageSquare },
              ] as const
            ).map(({ id, label, icon: Icon }) => {
              const active = editorTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setEditorTab(id)}
                  className={`h-8 px-3 border text-[10px] font-black uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${FOCUS} ${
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

          {/* ── TAB 1: PROFILE & MEDIA ── */}
          {editorTab === "profile" && (
            <div className="p-4 flex flex-col gap-3.5">
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className={LABEL}>Name</span>
                  <input
                    required
                    className={`${INPUT} mt-1`}
                    value={draft.name}
                    onChange={(e) => update("name", e.target.value)}
                    placeholder="e.g. Luna Sparks"
                  />
                </label>

                <label>
                  <span className={LABEL}>Title</span>
                  <input
                    required
                    className={`${INPUT} mt-1`}
                    value={draft.title}
                    onChange={(e) => update("title", e.target.value)}
                    placeholder="e.g. Lounge Rookie"
                  />
                </label>

                {/* Kind segmented buttons */}
                <div>
                  <span className={LABEL}>Kind</span>
                  <div className="mt-1 grid grid-cols-2 gap-1.5">
                    {(
                      [
                        { id: "bot", label: "Regular Bot" },
                        { id: "villain", label: "Villain" },
                      ] as const
                    ).map((k) => {
                      const active = (draft.kind ?? "bot") === k.id;
                      return (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => update("kind", k.id)}
                          className={`h-9 border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${FOCUS} ${
                            active
                              ? k.id === "villain"
                                ? "border-rose-500 bg-rose-500 text-white"
                                : "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                          }`}
                        >
                          {k.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Difficulty segmented buttons */}
                <div>
                  <span className={LABEL}>Difficulty</span>
                  <div className="mt-1 grid grid-cols-2 gap-1.5 sm:grid-cols-3 lg:grid-cols-5">
                    {DIFFICULTIES.map((d) => {
                      const active = draft.difficulty === d;
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() => update("difficulty", d)}
                          className={`h-9 border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${FOCUS} ${
                            active
                              ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                              : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                          }`}
                        >
                          {d}
                        </button>
                      );
                    })}
                  </div>
                  <label className="mt-2 block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">Custom difficulty name
                    <input value={DIFFICULTIES.includes(draft.difficulty) ? "" : draft.difficulty} onChange={(e) => update("difficulty", e.target.value.trim().toLowerCase().replace(/\s+/g, "-"))} placeholder="e.g. grandmaster" className={`${INPUT} mt-1`} />
                  </label>
                </div>
              </div>

              {/* Media fields side-by-side */}
              <div className="grid gap-3 sm:grid-cols-2">
                <MediaUrlField
                  label="Bot avatar"
                  kind="image"
                  value={draft.avatarUrl}
                  onChange={(value) => update("avatarUrl", value)}
                />
                <MediaUrlField
                  label="Bot banner"
                  kind="image"
                  value={draft.bannerUrl ?? ""}
                  onChange={(value) => update("bannerUrl", value)}
                />
              </div>

              <label>
                <span className={LABEL}>Bio</span>
                <textarea
                  rows={2}
                  className={`${AREA} mt-1`}
                  value={draft.bio ?? ""}
                  onChange={(e) => update("bio", e.target.value)}
                  placeholder="Short description shown on encounter cards"
                />
              </label>

              {/* Combat & Reward Tuning */}
              <div className="grid gap-3 sm:grid-cols-4 border-t border-[#252830] pt-3.5">
                <label>
                  <span className={LABEL}>Personality</span>
                  <input
                    required
                    className={`${INPUT} mt-1`}
                    value={draft.personality}
                    onChange={(e) => update("personality", e.target.value)}
                    placeholder="balanced / tactical"
                  />
                </label>

                <label>
                  <span className={LABEL}>Fav Attribute</span>
                  <select
                    className={`${INPUT} mt-1 cursor-pointer uppercase`}
                    value={draft.preferredAttribute}
                    onChange={(e) =>
                      update(
                        "preferredAttribute",
                        e.target.value as BotOpponent["preferredAttribute"]
                      )
                    }
                  >
                    {ATTRIBUTES.map((x) => (
                      <option
                        key={x}
                        value={x}
                        className="bg-[#14161d] text-white"
                      >
                        {x}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span className={LABEL}>Win Gold</span>
                  <input
                    type="number"
                    min={10}
                    className={`${INPUT} mt-1`}
                    value={draft.rewardCoins}
                    onChange={(e) =>
                      update("rewardCoins", Number(e.target.value))
                    }
                  />
                </label>

                <label>
                  <span className={LABEL}>Win EXP</span>
                  <input
                    type="number"
                    min={10}
                    className={`${INPUT} mt-1`}
                    value={draft.rewardExp}
                    onChange={(e) =>
                      update("rewardExp", Number(e.target.value))
                    }
                  />
                </label>

                <label>
                  <span className={LABEL}>Max Gold Stake (0 = Auto)</span>
                  <select
                    className={`${INPUT} mt-1`}
                    value={draft.maxStakeCoins ?? 0}
                    onChange={(e) =>
                      update("maxStakeCoins", Number(e.target.value))
                    }
                  >
                    <option value={0}>Auto (by difficulty)</option>
                    <option value={100}>100G Max</option>
                    <option value={200}>200G Max</option>
                    <option value={500}>500G Max</option>
                    <option value={1000}>1000G Max</option>
                    <option value={2500}>2500G Max</option>
                  </select>
                </label>
              </div>
            </div>
          )}

          {/* ── TAB 2: BATTLE DECK ── */}
          {editorTab === "deck" && (
            <div className="p-4 flex flex-col gap-3">
              <section className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">Target OVR
                    <input type="number" min={1} max={100} value={targetOvr} onChange={(e) => setTargetOvr(Math.max(1, Math.min(100, Number(e.target.value))))} className={`${INPUT} mt-1`} />
                  </label>
                  <label className="w-24 text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">Cards
                    <input type="number" min={1} max={6} value={generatorCount} onChange={(e) => setGeneratorCount(Math.max(1, Math.min(6, Number(e.target.value))))} className={`${INPUT} mt-1`} />
                  </label>
                  <button type="button" disabled={generatingDeck} onClick={async () => { setGeneratingDeck(true); try { const result = await api.admin.generateBotDeck({ targetOvr, cardCount: generatorCount, rarities: deckRarity === "all" ? undefined : [deckRarity] }); update("deckCardIds", result.deckCardIds); onToast(`Generated ${result.deckCardIds.length} cards · average OVR ${result.averageOvr}${result.difference ? ` (target difference ${result.difference > 0 ? "+" : ""}${result.difference})` : " · exact target"}.`); } catch (error) { onToast(error instanceof Error ? error.message : "Deck generation failed."); } finally { setGeneratingDeck(false); } }} className="h-9 rounded-md bg-[var(--accent)] px-3 text-[10px] font-black uppercase text-[var(--accent-fg)] disabled:opacity-50">{generatingDeck ? "Generating..." : "Generate deck"}</button>
                </div>
                <p className="mt-2 text-[10px] text-[var(--text-muted)]">Uses active cards in the database and the selected rarity filter. You can adjust the generated deck manually before saving.</p>
              </section>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="relative flex-1 min-w-[180px]">
                  <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={deckQuery}
                    onChange={(e) => setDeckQuery(e.target.value)}
                    placeholder="Search catalog cards..."
                    className={`h-9 w-full border border-[#252830] bg-[#15171c] pl-8 pr-7 text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                  />
                  {deckQuery && (
                    <button
                      type="button"
                      onClick={() => setDeckQuery("")}
                      aria-label="Clear card search"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDeckRarity("all")}
                    className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer transition ${
                      deckRarity === "all"
                        ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                        : "border-[#252830] bg-[#15171c] text-[#8e95a2] hover:text-white"
                    }`}
                  >
                    All
                  </button>
                  {RARITIES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setDeckRarity(r)}
                      className={`h-8 px-2.5 border text-[10px] font-black uppercase tracking-wider cursor-pointer transition ${
                        deckRarity === r
                          ? "border-[var(--accent)] bg-[var(--accent)]/15 text-white"
                          : "border-[#252830] bg-[#15171c] text-[#8e95a2] hover:text-white"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                  {draft.deckCardIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => update("deckCardIds", [])}
                      className="h-8 px-2 text-[10px] font-black uppercase tracking-wider text-rose-400 hover:underline cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 max-h-[380px] overflow-y-auto pr-0.5">
                {filteredCards.map((card) => {
                  const checked = draft.deckCardIds.includes(card.id);
                  return (
                    <label
                      key={card.id}
                      className={`flex items-center gap-2.5 border p-2 cursor-pointer transition-colors ${
                        checked
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 text-white"
                          : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:border-white/25 hover:text-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDeckCard(card.id)}
                        className="accent-[var(--accent)] shrink-0"
                      />
                      <img
                        src={card.portraitUrl}
                        alt={card.name}
                        referrerPolicy="no-referrer"
                        className="h-9 w-7 shrink-0 object-cover object-top bg-[#0b0c0e]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-bold text-white">
                          {card.name}
                        </div>
                        <div className="text-[10px] font-semibold text-[#8e95a2] tabular-nums">
                          {card.rarity} · OVR {card.overall}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── TAB 3: DIALOGUE ── */}
          {editorTab === "dialogue" && (
            <div className="p-4 flex flex-col gap-3.5">
              <label>
                <span className={LABEL}>Intro Dialogue</span>
                <textarea
                  rows={3}
                  className={`${AREA} mt-1`}
                  value={draft.dialogue.intro}
                  onChange={(e) =>
                    update("dialogue", {
                      ...draft.dialogue,
                      intro: e.target.value,
                    })
                  }
                  placeholder="Opening taunt when the battle begins"
                />
              </label>

              <label>
                <span className={LABEL}>When Bot Wins</span>
                <textarea
                  rows={3}
                  className={`${AREA} mt-1`}
                  value={draft.dialogue.onWin}
                  onChange={(e) =>
                    update("dialogue", {
                      ...draft.dialogue,
                      onWin: e.target.value,
                    })
                  }
                  placeholder="Line shown if the bot defeats the player"
                />
              </label>

              <label>
                <span className={LABEL}>When Player Wins</span>
                <textarea
                  rows={3}
                  className={`${AREA} mt-1`}
                  value={draft.dialogue.onLose}
                  onChange={(e) =>
                    update("dialogue", {
                      ...draft.dialogue,
                      onLose: e.target.value,
                    })
                  }
                  placeholder="Line shown when the player beats this bot"
                />
              </label>
            </div>
          )}
        </form>
      </div>
    </section>
  );
};
