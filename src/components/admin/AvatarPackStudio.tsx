import React, { useEffect, useMemo, useState } from "react";
import {
  Eye,
  EyeOff,
  Package,
  Plus,
  RotateCcw,
  Save,
  Search,
  Star,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { api, AvatarItem, PackItem } from "../../api/client";
import { Performer, Rarity } from "../../types/game";
import { MediaUrlField } from "./MediaUrlField";

/* ───────────── Constants & Shared Style Tokens ───────────── */

const TIERS: Rarity[] = ["Common", "Rare", "Epic", "Legendary"];
const TIER_POOL: Record<Rarity, Rarity[]> = {
  Common: ["Common"],
  Rare: ["Common", "Rare"],
  Epic: ["Rare", "Epic"],
  Legendary: ["Epic", "Legendary"],
};

const TIER_META: Record<
  Rarity,
  { border: string; badge: string; odds: string }
> = {
  Common: {
    border: "border-[#343946]",
    badge: "bg-zinc-700 text-white",
    odds: "3 Common + 1 Common",
  },
  Rare: {
    border: "border-sky-500/45",
    badge: "bg-sky-500 text-black",
    odds: "3 Common + 1 Rare",
  },
  Epic: {
    border: "border-fuchsia-500/45",
    badge: "bg-fuchsia-500 text-white",
    odds: "3 Rare + 1 Epic",
  },
  Legendary: {
    border: "border-amber-400/55",
    badge: "bg-amber-400 text-black",
    odds: "3 Epic + 1 Legendary",
  },
};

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

const EMPTY_AVATAR = {
  name: "",
  imageUrl: "",
  description: "",
  price: 0,
  featured: false,
  active: true,
};

const EMPTY_PACK = {
  name: "",
  tier: "Common" as Rarity,
  description: "",
  imageUrl: "",
  price: 100,
  active: true,
  cardPoolIds: [] as string[],
};

const Coin: React.FC = () => (
  <span className="w-3.5 h-3.5 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] text-[8px] font-extrabold flex items-center justify-center ring-1 ring-black/30 shrink-0">
    G
  </span>
);

export const AvatarPackStudio: React.FC<{
  cards: Performer[];
  onToast: (message: string) => void;
}> = ({ cards, onToast }) => {
  const [tab, setTab] = useState<"avatars" | "packs">("avatars");
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);
  const [packs, setPacks] = useState<PackItem[]>([]);
  const [avatarDraft, setAvatarDraft] = useState(EMPTY_AVATAR);
  const [packDraft, setPackDraft] = useState(EMPTY_PACK);
  const [editingAvatar, setEditingAvatar] = useState<string | null>(null);
  const [editingPack, setEditingPack] = useState<string | null>(null);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [poolSearch, setPoolSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const refresh = async () => {
    const [a, p] = await Promise.all([
      api.admin.listAvatars(),
      api.admin.listPacks(),
    ]);
    setAvatars(a.avatars);
    setPacks(p.packs);
  };

  useEffect(() => {
    void refresh().catch((e) =>
      onToast(e instanceof Error ? e.message : "Failed to load catalogue")
    );
  }, []);

  const resetAvatar = () => {
    setEditingAvatar(null);
    setAvatarDraft(EMPTY_AVATAR);
  };

  const resetPack = () => {
    setEditingPack(null);
    setPackDraft(EMPTY_PACK);
    setPoolSearch("");
  };

  const saveAvatar = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingAvatar) await api.admin.updateAvatar(editingAvatar, avatarDraft);
      else await api.admin.createAvatar(avatarDraft);
      resetAvatar();
      await refresh();
      onToast(editingAvatar ? "Avatar updated." : "Avatar created.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Avatar save failed");
    } finally {
      setLoading(false);
    }
  };

  const deleteAvatar = async (a: AvatarItem) => {
    if (!window.confirm(`Delete avatar "${a.name}"?`)) return;
    try {
      await api.admin.deleteAvatar(a.id);
      if (editingAvatar === a.id) resetAvatar();
      await refresh();
      onToast(`Deleted avatar "${a.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Avatar delete failed");
    }
  };

  const savePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingPack) await api.admin.updatePack(editingPack, packDraft);
      else await api.admin.createPack(packDraft);
      resetPack();
      await refresh();
      onToast(editingPack ? "Pack updated." : "Pack created.");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Pack save failed");
    } finally {
      setLoading(false);
    }
  };

  const deletePack = async (p: PackItem) => {
    if (!window.confirm(`Delete pack "${p.name}"?`)) return;
    try {
      await api.admin.deletePack(p.id);
      if (editingPack === p.id) resetPack();
      await refresh();
      onToast(`Deleted pack "${p.name}".`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Pack delete failed");
    }
  };

  const eligibleCards = useMemo(
    () => cards.filter((card) => TIER_POOL[packDraft.tier].includes(card.rarity)),
    [cards, packDraft.tier]
  );

  const filteredEligibleCards = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    if (!q) return eligibleCards;
    return eligibleCards.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.rarity.toLowerCase().includes(q) ||
        c.series.toLowerCase().includes(q)
    );
  }, [eligibleCards, poolSearch]);

  const filteredAvatars = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return avatars;
    return avatars.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        (a.description ?? "").toLowerCase().includes(q)
    );
  }, [avatars, catalogSearch]);

  const filteredPacks = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    if (!q) return packs;
    return packs.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.tier.toLowerCase().includes(q) ||
        (p.description ?? "").toLowerCase().includes(q)
    );
  }, [packs, catalogSearch]);

  const toggleCard = (id: string) =>
    setPackDraft((p) => ({
      ...p,
      cardPoolIds: p.cardPoolIds.includes(id)
        ? p.cardPoolIds.filter((x) => x !== id)
        : [...p.cardPoolIds, id],
    }));

  const isEditing = tab === "avatars" ? Boolean(editingAvatar) : Boolean(editingPack);

  return (
    <section
      className={`border border-[#252830] bg-[#15171c] text-white flex flex-col ${CUT}`}
    >
      {/* ── STICKY TOP ACTION BAR (Tabs + Save Always Accessible) ── */}
      <div className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-[#252830] bg-[#15171c]/95 backdrop-blur-sm px-4 sm:px-5">
        <div className="flex items-stretch gap-1">
          <button
            type="button"
            onClick={() => {
              setTab("avatars");
              setCatalogSearch("");
            }}
            className={`relative px-3.5 sm:px-4 py-3 font-display text-sm sm:text-base font-black italic uppercase tracking-tight inline-flex items-center gap-2 transition-colors cursor-pointer ${FOCUS} ${
              tab === "avatars"
                ? "text-white"
                : "text-[#8e95a2] hover:text-white"
            }`}
          >
            <UserRound size={15} className="text-[var(--accent)]" />
            <span>Avatars</span>
            <span className="bg-[#0b0c0e] text-[var(--accent)] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums not-italic">
              {avatars.length}
            </span>
            {tab === "avatars" && (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setTab("packs");
              setCatalogSearch("");
            }}
            className={`relative px-3.5 sm:px-4 py-3 font-display text-sm sm:text-base font-black italic uppercase tracking-tight inline-flex items-center gap-2 transition-colors cursor-pointer ${FOCUS} ${
              tab === "packs"
                ? "text-white"
                : "text-[#8e95a2] hover:text-white"
            }`}
          >
            <Package size={15} className="text-[var(--accent)]" />
            <span>Packs</span>
            <span className="bg-[#0b0c0e] text-[var(--accent)] text-[10px] font-black px-1.5 py-0.5 rounded tabular-nums not-italic">
              {packs.length}
            </span>
            {tab === "packs" && (
              <span className="absolute inset-x-0 bottom-0 h-[3px] bg-[var(--accent)]" />
            )}
          </button>
        </div>

        <div className="flex items-center gap-2 py-2">
          {isEditing && (
            <button
              type="button"
              onClick={tab === "avatars" ? resetAvatar : resetPack}
              className={`inline-flex h-9 items-center gap-1.5 border border-[#252830] bg-[#101216] hover:border-white/30 px-3 text-[11px] font-bold text-zinc-300 hover:text-white transition cursor-pointer ${FOCUS}`}
            >
              <RotateCcw size={13} />
              <span className="hidden sm:inline">Cancel Edit</span>
            </button>
          )}

          <button
            type="submit"
            form={tab === "avatars" ? "avatar-studio-form" : "pack-studio-form"}
            disabled={loading}
            className={`inline-flex h-9 items-center justify-center gap-1.5 bg-[var(--accent)] px-4 text-xs font-black italic uppercase tracking-wider text-[var(--accent-fg)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer ${CTA_CUT} ${FOCUS}`}
          >
            <Save size={14} />
            {loading
              ? "Saving…"
              : tab === "avatars"
              ? editingAvatar
                ? "Update Avatar"
                : "Save Avatar"
              : editingPack
              ? "Update Pack"
              : "Save Pack"}
          </button>
        </div>
      </div>

      {/* ────────────────────── TAB 1: AVATAR STUDIO ────────────────────── */}
      {tab === "avatars" ? (
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(300px,370px)_minmax(0,1fr)] items-start">
          {/* Left Form Pane */}
          <form
            id="avatar-studio-form"
            onSubmit={saveAvatar}
            className={`border border-[#252830] bg-[#101216] p-4 flex flex-col gap-3.5 ${CUT_SM}`}
          >
            <div className="flex items-center justify-between border-b border-[#252830] pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                    editingAvatar
                      ? "bg-amber-400 text-black"
                      : "bg-[var(--accent)] text-[var(--accent-fg)]"
                  }`}
                >
                  {editingAvatar ? "Editing" : "New"}
                </span>
                <h3 className="font-display text-sm font-black italic uppercase tracking-tight">
                  {editingAvatar ? "Edit Avatar" : "Add Avatar"}
                </h3>
              </div>
              {editingAvatar && (
                <button
                  type="button"
                  onClick={resetAvatar}
                  className="text-[10px] font-black uppercase tracking-wider text-[#8e95a2] hover:text-white cursor-pointer"
                >
                  + New
                </button>
              )}
            </div>

            {/* Live Compact Preview */}
            <div className="flex items-stretch border border-[#252830] bg-[#15171c] overflow-hidden h-24">
              <div className="relative w-20 shrink-0 bg-[#0b0c0e] border-r border-[#252830] grid place-items-center overflow-hidden">
                {avatarDraft.imageUrl ? (
                  <img
                    src={avatarDraft.imageUrl}
                    alt={avatarDraft.name || "Avatar preview"}
                    className="h-full w-full object-cover object-top"
                  />
                ) : (
                  <UserRound className="w-6 h-6 text-[#3a404d]" />
                )}
              </div>
              <div className="p-2.5 min-w-0 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-display text-sm font-black italic uppercase truncate text-white">
                      {avatarDraft.name.trim() || "Avatar Preview"}
                    </span>
                    {avatarDraft.featured && (
                      <Star className="w-3 h-3 text-amber-400 fill-amber-400 shrink-0" />
                    )}
                  </div>
                  <p className="mt-0.5 text-[10px] text-[#8e95a2] line-clamp-1">
                    {avatarDraft.description.trim() || "Cosmetic player portrait"}
                  </p>
                </div>
                <div className="flex items-center justify-between text-[10px] font-black uppercase">
                  <span className="inline-flex items-center gap-1 text-white tabular-nums">
                    {avatarDraft.price === 0 ? (
                      <span className="text-[var(--accent)]">Free</span>
                    ) : (
                      <>
                        <Coin />
                        {avatarDraft.price.toLocaleString()}
                      </>
                    )}
                  </span>
                  <span
                    className={
                      avatarDraft.active ? "text-emerald-400" : "text-[#6b7280]"
                    }
                  >
                    {avatarDraft.active ? "Visible" : "Hidden"}
                  </span>
                </div>
              </div>
            </div>

            <label>
              <span className={LABEL}>Avatar Name</span>
              <input
                className={`${INPUT} mt-1`}
                placeholder="e.g. Velvet Sovereign"
                value={avatarDraft.name}
                onChange={(e) =>
                  setAvatarDraft((p) => ({ ...p, name: e.target.value }))
                }
                required
              />
            </label>

            <MediaUrlField
              label="Avatar artwork"
              kind="image"
              value={avatarDraft.imageUrl}
              onChange={(value) =>
                setAvatarDraft((p) => ({ ...p, imageUrl: value }))
              }
              required
            />

            <label>
              <span className={LABEL}>Short Description</span>
              <input
                className={`${INPUT} mt-1`}
                placeholder="Optional caption"
                value={avatarDraft.description}
                onChange={(e) =>
                  setAvatarDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </label>

            <label>
              <span className={LABEL}>Price in Gold (0 = Free)</span>
              <input
                className={`${INPUT} mt-1`}
                type="number"
                min={0}
                value={avatarDraft.price}
                onChange={(e) =>
                  setAvatarDraft((p) => ({
                    ...p,
                    price: Math.max(0, Number(e.target.value)),
                  }))
                }
              />
            </label>

            <div className="grid grid-cols-2 gap-2 pt-1">
              <label
                className={`flex items-center gap-2 border px-2.5 py-2 text-[11px] font-bold cursor-pointer transition-colors ${
                  avatarDraft.featured
                    ? "border-amber-400/50 bg-amber-400/10 text-white"
                    : "border-[#252830] bg-[#15171c] text-[#9ca3af]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={avatarDraft.featured}
                  onChange={(e) =>
                    setAvatarDraft((p) => ({ ...p, featured: e.target.checked }))
                  }
                  className="accent-[var(--accent)]"
                />
                <span>Featured</span>
              </label>

              <label
                className={`flex items-center gap-2 border px-2.5 py-2 text-[11px] font-bold cursor-pointer transition-colors ${
                  avatarDraft.active
                    ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-white"
                    : "border-[#252830] bg-[#15171c] text-[#9ca3af]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={avatarDraft.active}
                  onChange={(e) =>
                    setAvatarDraft((p) => ({ ...p, active: e.target.checked }))
                  }
                  className="accent-[var(--accent)]"
                />
                <span>Visible</span>
              </label>
            </div>
          </form>

          {/* Right Avatar Catalog */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search avatars..."
                  className={`w-full h-9 pl-8 pr-7 border border-[#252830] bg-[#101216] text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8e95a2] tabular-nums">
                {filteredAvatars.length} / {avatars.length}
              </span>
            </div>

            {filteredAvatars.length === 0 ? (
              <div className="border border-dashed border-[#252830] bg-[#101216] py-16 text-center text-[11px] font-black uppercase tracking-[0.18em] text-[#8e95a2]">
                {avatars.length === 0
                  ? "No avatars created yet"
                  : "No avatars match your search"}
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredAvatars.map((a) => {
                  const selected = editingAvatar === a.id;
                  return (
                    <article
                      key={a.id}
                      onClick={() => {
                        setEditingAvatar(a.id);
                        setAvatarDraft({
                          name: a.name,
                          imageUrl: a.imageUrl,
                          description: a.description ?? "",
                          price: a.price,
                          featured: Boolean(a.featured),
                          active: Boolean(a.active),
                        });
                      }}
                      className={`group overflow-hidden border bg-[#101216] flex flex-col cursor-pointer transition-colors ${CUT_SM} ${
                        selected
                          ? "border-[var(--accent)] bg-[#141812]"
                          : "border-[#252830] hover:border-white/30"
                      }`}
                    >
                      <div className="relative aspect-[3/4] bg-[#171b22] overflow-hidden border-b border-[#252830]">
                        {a.imageUrl ? (
                          <img
                            src={a.imageUrl}
                            alt={a.name}
                            className="h-full w-full object-cover object-top"
                          />
                        ) : (
                          <div className="grid h-full place-items-center">
                            <UserRound className="w-8 h-8 text-zinc-600" />
                          </div>
                        )}

                        <div className="absolute left-2 top-2 flex items-center gap-1">
                          {selected && (
                            <span className="bg-[var(--accent)] text-[var(--accent-fg)] px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider">
                              Editing
                            </span>
                          )}
                          {a.featured && (
                            <span className="bg-amber-400 text-black px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider inline-flex items-center gap-0.5">
                              <Star size={8} className="fill-black" />
                              Featured
                            </span>
                          )}
                        </div>

                        <span
                          title={a.active ? "Visible to players" : "Hidden"}
                          className={`absolute right-2 top-2 h-6 w-6 grid place-items-center bg-black/75 border ${
                            a.active
                              ? "border-emerald-400/40 text-emerald-400"
                              : "border-white/15 text-[#6b7280]"
                          }`}
                        >
                          {a.active ? <Eye size={12} /> : <EyeOff size={12} />}
                        </span>
                      </div>

                      <div className="p-2.5 flex-1 flex flex-col justify-between gap-2">
                        <div>
                          <div className="font-display text-sm font-black italic uppercase truncate text-white">
                            {a.name}
                          </div>
                          <div className="mt-1 flex items-center justify-between text-[11px] font-bold tabular-nums">
                            <span className="inline-flex items-center gap-1">
                              {a.price === 0 ? (
                                <span className="text-[var(--accent)] text-[10px] font-black uppercase">
                                  Free
                                </span>
                              ) : (
                                <>
                                  <Coin />
                                  <span className="text-white">
                                    {a.price.toLocaleString()}
                                  </span>
                                </>
                              )}
                            </span>
                            <span className="text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                              {a.active ? "Active" : "Hidden"}
                            </span>
                          </div>
                        </div>

                        <div
                          className="flex items-center gap-1.5 pt-1 border-t border-[#252830]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAvatar(a.id);
                              setAvatarDraft({
                                name: a.name,
                                imageUrl: a.imageUrl,
                                description: a.description ?? "",
                                price: a.price,
                                featured: Boolean(a.featured),
                                active: Boolean(a.active),
                              });
                            }}
                            className={`flex-1 h-7 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] text-[10px] font-black uppercase tracking-wider text-white transition cursor-pointer ${FOCUS}`}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${a.name}`}
                            onClick={() => void deleteAvatar(a)}
                            className="h-7 w-7 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 grid place-items-center transition cursor-pointer"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ────────────────────── TAB 2: PACK STUDIO ────────────────────── */
        <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(320px,400px)_minmax(0,1fr)] items-start">
          {/* Left Form Pane */}
          <form
            id="pack-studio-form"
            onSubmit={savePack}
            className={`border border-[#252830] bg-[#101216] p-4 flex flex-col gap-3.5 ${CUT_SM}`}
          >
            <div className="flex items-center justify-between border-b border-[#252830] pb-2.5">
              <div className="flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 text-[9px] font-black uppercase tracking-[0.18em] ${
                    editingPack
                      ? "bg-amber-400 text-black"
                      : "bg-[var(--accent)] text-[var(--accent-fg)]"
                  }`}
                >
                  {editingPack ? "Editing" : "New"}
                </span>
                <h3 className="font-display text-sm font-black italic uppercase tracking-tight">
                  {editingPack ? "Edit Pack" : "Create Pack"}
                </h3>
              </div>
              {editingPack && (
                <button
                  type="button"
                  onClick={resetPack}
                  className="text-[10px] font-black uppercase tracking-wider text-[#8e95a2] hover:text-white cursor-pointer"
                >
                  + New
                </button>
              )}
            </div>

            <label>
              <span className={LABEL}>Pack Name</span>
              <input
                className={`${INPUT} mt-1`}
                placeholder="e.g. Founders Rare Pack"
                value={packDraft.name}
                onChange={(e) =>
                  setPackDraft((p) => ({ ...p, name: e.target.value }))
                }
                required
              />
            </label>

            {/* Quick Tier Selector Buttons */}
            <div>
              <div className="flex items-center justify-between">
                <span className={LABEL}>Pack Tier</span>
                <span className="text-[10px] font-bold text-[#8e95a2]">
                  {TIER_META[packDraft.tier].odds}
                </span>
              </div>
              <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                {TIERS.map((t) => {
                  const active = packDraft.tier === t;
                  return (
                    <button
                      key={t}
                      type="button"
                      onClick={() =>
                        setPackDraft((p) => ({
                          ...p,
                          tier: t,
                          cardPoolIds: [],
                        }))
                      }
                      className={`h-8 border text-[10px] font-black uppercase tracking-wider transition cursor-pointer ${FOCUS} ${
                        active
                          ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                          : "border-[#252830] bg-[#15171c] text-[#9ca3af] hover:text-white"
                      }`}
                    >
                      {t}
                    </button>
                  );
                })}
              </div>
            </div>

            <MediaUrlField
              label="Pack artwork"
              kind="image"
              value={packDraft.imageUrl}
              onChange={(value) =>
                setPackDraft((p) => ({ ...p, imageUrl: value }))
              }
            />

            <div className="grid grid-cols-2 gap-2.5">
              <label>
                <span className={LABEL}>Price in Gold</span>
                <input
                  className={`${INPUT} mt-1`}
                  type="number"
                  min={0}
                  value={packDraft.price}
                  onChange={(e) =>
                    setPackDraft((p) => ({
                      ...p,
                      price: Math.max(0, Number(e.target.value)),
                    }))
                  }
                />
              </label>

              <div className="flex flex-col justify-end">
                <label
                  className={`h-9 flex items-center gap-2 border px-2.5 text-[11px] font-bold cursor-pointer transition-colors ${
                    packDraft.active
                      ? "border-[var(--accent)]/50 bg-[var(--accent)]/10 text-white"
                      : "border-[#252830] bg-[#15171c] text-[#9ca3af]"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={packDraft.active}
                    onChange={(e) =>
                      setPackDraft((p) => ({ ...p, active: e.target.checked }))
                    }
                    className="accent-[var(--accent)]"
                  />
                  <span>In Market</span>
                </label>
              </div>
            </div>

            <label>
              <span className={LABEL}>Description</span>
              <input
                className={`${INPUT} mt-1`}
                placeholder="Optional market description"
                value={packDraft.description}
                onChange={(e) =>
                  setPackDraft((p) => ({ ...p, description: e.target.value }))
                }
              />
            </label>

            {/* Searchable Card Pool */}
            <div className="border border-[#252830] bg-[#15171c] p-3 flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className={LABEL}>
                  Card Pool ({packDraft.cardPoolIds.length || "All"}/
                  {eligibleCards.length})
                </span>
                {packDraft.cardPoolIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() =>
                      setPackDraft((p) => ({ ...p, cardPoolIds: [] }))
                    }
                    className="text-[10px] font-black uppercase tracking-wider text-rose-400 hover:underline cursor-pointer"
                  >
                    Reset to All
                  </button>
                )}
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={poolSearch}
                  onChange={(e) => setPoolSearch(e.target.value)}
                  placeholder={`Filter ${TIER_POOL[packDraft.tier].join(" / ")} cards...`}
                  className="h-8 w-full border border-[#252830] bg-[#101216] pl-8 pr-2 text-[11px] text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)]"
                />
              </div>

              <div className="max-h-44 space-y-1 overflow-y-auto pr-0.5">
                {filteredEligibleCards.map((c) => {
                  const checked = packDraft.cardPoolIds.includes(c.id);
                  return (
                    <label
                      key={c.id}
                      className={`flex items-center gap-2 border px-2 py-1.5 text-[11px] cursor-pointer transition-colors ${
                        checked
                          ? "border-[var(--accent)] bg-[var(--accent)]/10 text-white"
                          : "border-[#252830] bg-[#101216] text-[#9ca3af] hover:text-white"
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleCard(c.id)}
                        className="accent-[var(--accent)] shrink-0"
                      />
                      <span className="truncate font-bold">{c.name}</span>
                      <span className="ml-auto shrink-0 text-[9px] font-black uppercase tracking-wider text-[#8e95a2]">
                        {c.rarity}
                      </span>
                    </label>
                  );
                })}
              </div>

              <p className="text-[10px] text-[#6b7280]">
                Leave unchecked to include all active cards of the tier&apos;s
                eligible rarities.
              </p>
            </div>
          </form>

          {/* Right Packs Catalog */}
          <div className="flex flex-col gap-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-3.5 h-3.5 text-[#8e95a2] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={catalogSearch}
                  onChange={(e) => setCatalogSearch(e.target.value)}
                  placeholder="Search packs..."
                  className={`w-full h-9 pl-8 pr-7 border border-[#252830] bg-[#101216] text-xs text-white placeholder:text-[#6b7280] outline-none focus:border-[var(--accent)] ${FOCUS}`}
                />
                {catalogSearch && (
                  <button
                    type="button"
                    onClick={() => setCatalogSearch("")}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e95a2] hover:text-white cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <span className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8e95a2] tabular-nums">
                {filteredPacks.length} / {packs.length}
              </span>
            </div>

            {filteredPacks.length === 0 ? (
              <div className="border border-dashed border-[#252830] bg-[#101216] py-16 text-center text-[11px] font-black uppercase tracking-[0.18em] text-[#8e95a2]">
                {packs.length === 0
                  ? "No packs created yet"
                  : "No packs match your search"}
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {filteredPacks.map((p) => {
                  const selected = editingPack === p.id;
                  const meta = TIER_META[p.tier];
                  const customPoolCount = p.cardPoolIds?.length ?? 0;

                  return (
                    <article
                      key={p.id}
                      onClick={() => {
                        setEditingPack(p.id);
                        setPackDraft({
                          name: p.name,
                          tier: p.tier,
                          description: p.description ?? "",
                          imageUrl: p.imageUrl ?? "",
                          price: p.price,
                          active: Boolean(p.active),
                          cardPoolIds: p.cardPoolIds ?? [],
                        });
                      }}
                      className={`overflow-hidden border bg-[#101216] flex cursor-pointer transition-colors ${CUT_SM} ${
                        selected
                          ? "border-[var(--accent)] bg-[#141812]"
                          : `${meta.border} hover:border-white/35`
                      }`}
                    >
                      <div className="relative w-24 sm:w-28 shrink-0 bg-[#171b22] border-r border-[#252830] overflow-hidden grid place-items-center">
                        {p.imageUrl ? (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Package className="w-7 h-7 text-zinc-600" />
                        )}
                        <span
                          className={`absolute left-1.5 top-1.5 px-1.5 py-0.5 text-[8px] font-black uppercase tracking-wider ${meta.badge}`}
                        >
                          {p.tier}
                        </span>
                      </div>

                      <div className="p-3 min-w-0 flex-1 flex flex-col justify-between gap-2.5">
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[9px] font-black uppercase tracking-[0.16em] text-[#8e95a2]">
                              {customPoolCount > 0
                                ? `Custom Pool (${customPoolCount})`
                                : "All Eligible"}
                            </span>
                            <span
                              className={`text-[9px] font-black uppercase tracking-wider ${
                                selected
                                  ? "text-[var(--accent)]"
                                  : p.active
                                  ? "text-emerald-400"
                                  : "text-[#6b7280]"
                              }`}
                            >
                              {selected
                                ? "Editing"
                                : p.active
                                ? "Active"
                                : "Hidden"}
                            </span>
                          </div>

                          <h4 className="mt-1 font-display text-base font-black italic uppercase tracking-tight truncate text-white">
                            {p.name}
                          </h4>
                          <p className="mt-0.5 text-[10px] text-[#8e95a2] truncate">
                            {meta.odds}
                          </p>
                        </div>

                        <div
                          className="flex items-center justify-between gap-2 border-t border-[#252830] pt-2"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="inline-flex items-center gap-1 text-xs font-black text-white tabular-nums">
                            <Coin />
                            {p.price.toLocaleString()}
                          </span>

                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingPack(p.id);
                                setPackDraft({
                                  name: p.name,
                                  tier: p.tier,
                                  description: p.description ?? "",
                                  imageUrl: p.imageUrl ?? "",
                                  price: p.price,
                                  active: Boolean(p.active),
                                  cardPoolIds: p.cardPoolIds ?? [],
                                });
                              }}
                              className={`h-7 border border-[#252830] bg-[#15171c] hover:border-[var(--accent)] px-2.5 text-[10px] font-black uppercase tracking-wider text-white transition cursor-pointer ${FOCUS}`}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${p.name}`}
                              onClick={() => void deletePack(p)}
                              className="h-7 w-7 border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 grid place-items-center transition cursor-pointer"
                            >
                              <Trash2 size={12} />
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
        </div>
      )}
    </section>
  );
};
