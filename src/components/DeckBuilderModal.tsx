import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  Layers,
  Plus,
  Search,
  Sparkles,
  Star,
  Swords,
  Trash2,
  X,
} from "lucide-react";
import { api, DeckMode, DeckRulesConfig, SavedDeckItem } from "../api/client";
import type { Performer } from "../types/game";
import {
  evaluateDeckSynergies,
  SynergyRulesInput,
} from "../utils/synergyEngine";
import { GameCard } from "./GameCard";

interface DeckBuilderModalProps {
  ownedCards: Performer[];
  initialPreselectCardId?: string | null;
  initialMode?: DeckMode;
  onClose: () => void;
  onUseDeckInBattle?: (deck: SavedDeckItem) => void;
  onToast: (msg: string) => void;
}

const MODE_LABELS: { id: DeckMode; label: string }[] = [
  { id: "general", label: "General" },
  { id: "quick_duel", label: "Quick Duel" },
  { id: "best_of_five", label: "Best of 5" },
  { id: "team", label: "Team" },
  { id: "survival", label: "Survival" },
];

const DEFAULT_RULES: DeckRulesConfig = {
  maxDecksPerPlayer: 8,
  modes: {
    general: { minCards: 3, maxCards: 8 },
    quick_duel: { minCards: 3, maxCards: 5 },
    best_of_five: { minCards: 5, maxCards: 5 },
    team: { minCards: 3, maxCards: 3 },
    survival: { minCards: 5, maxCards: 8 },
  },
};

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";

export const DeckBuilderModal: React.FC<DeckBuilderModalProps> = ({
  ownedCards,
  initialPreselectCardId,
  initialMode = "general",
  onClose,
  onUseDeckInBattle,
  onToast,
}) => {
  const [decks, setDecks] = useState<SavedDeckItem[]>([]);
  const [deckRules, setDeckRules] = useState<DeckRulesConfig>(DEFAULT_RULES);
  const [synergyRules, setSynergyRules] = useState<SynergyRulesInput>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [deckName, setDeckName] = useState("Main Squad");
  const [deckMode, setDeckMode] = useState<DeckMode>(initialMode);
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    initialPreselectCardId ? [initialPreselectCardId] : []
  );
  const [search, setSearch] = useState("");
  const [rarityFilter, setRarityFilter] = useState<string>("All");

  const cardMap = useMemo(() => {
    const map = new Map<string, Performer>();
    for (const c of ownedCards) map.set(c.id, c);
    return map;
  }, [ownedCards]);

  const loadDecks = async () => {
    setLoading(true);
    try {
      const res = await api.decks.list();
      setDecks(res.decks);
      setDeckRules(res.deckRules);
      setSynergyRules(res.synergyRules ?? {});
      if (!editingDeckId && res.decks.length > 0 && !initialPreselectCardId) {
        const first = res.decks.find((d) => d.isDefault) ?? res.decks[0];
        setEditingDeckId(first.id);
        setDeckName(first.name);
        setDeckMode(first.mode);
        setSelectedIds(first.cardIds);
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to load decks");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDecks();
  }, []);

  const selectedCards = useMemo(
    () => selectedIds.map((id) => cardMap.get(id)).filter((c): c is Performer => Boolean(c)),
    [selectedIds, cardMap]
  );

  const liveSynergy = useMemo(
    () =>
      evaluateDeckSynergies(
        selectedCards.map((c) => ({
          id: c.id,
          name: c.name,
          series: c.series,
          rarity: c.rarity,
          cardType: c.cardType,
          overall: c.overall,
          attributes: c.attributes,
        })),
        synergyRules
      ),
    [selectedCards, synergyRules]
  );

  const currentRule = deckRules.modes[deckMode] ?? { minCards: 3, maxCards: 8 };
  const isSizeValid =
    selectedIds.length >= currentRule.minCards && selectedIds.length <= currentRule.maxCards;

  const filteredOwnedCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ownedCards.filter((c) => {
      if (rarityFilter !== "All" && c.rarity !== rarityFilter) return false;
      if (q && !c.name.toLowerCase().includes(q) && !c.series.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [ownedCards, search, rarityFilter]);

  const startNewDeck = () => {
    setEditingDeckId(null);
    setDeckName(`Squad ${decks.length + 1}`);
    setDeckMode(initialMode);
    setSelectedIds(initialPreselectCardId ? [initialPreselectCardId] : []);
  };

  const selectExistingDeck = (deck: SavedDeckItem) => {
    setEditingDeckId(deck.id);
    setDeckName(deck.name);
    setDeckMode(deck.mode);
    setSelectedIds(deck.cardIds);
  };

  const toggleCard = (cardId: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= currentRule.maxCards) {
        onToast(`Max ${currentRule.maxCards} cards for ${deckMode.replace(/_/g, " ")}`);
        return prev;
      }
      return [...prev, cardId];
    });
  };

  const handleSave = async () => {
    const trimmed = deckName.trim();
    if (!trimmed) {
      onToast("Enter a deck name");
      return;
    }
    if (selectedIds.length === 0) {
      onToast("Select at least 1 card");
      return;
    }
    setSaving(true);
    try {
      if (editingDeckId) {
        const res = await api.decks.update(editingDeckId, {
          name: trimmed,
          mode: deckMode,
          cardIds: selectedIds,
        });
        setDecks((prev) => prev.map((d) => (d.id === res.deck.id ? res.deck : d)));
        onToast("Deck updated");
      } else {
        const res = await api.decks.create({
          name: trimmed,
          mode: deckMode,
          cardIds: selectedIds,
          isDefault: decks.length === 0,
        });
        setDecks((prev) => [res.deck, ...prev]);
        setEditingDeckId(res.deck.id);
        onToast("Deck created");
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to save deck");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (deckId: string) => {
    try {
      const res = await api.decks.setDefault(deckId);
      setDecks((prev) =>
        prev.map((d) => ({ ...d, isDefault: d.id === res.deck.id }))
      );
      onToast(`${res.deck.name} set as default`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to set default");
    }
  };

  const handleDelete = async (deckId: string) => {
    try {
      await api.decks.remove(deckId);
      const remaining = decks.filter((d) => d.id !== deckId);
      setDecks(remaining);
      if (editingDeckId === deckId) {
        if (remaining.length > 0) selectExistingDeck(remaining[0]);
        else startNewDeck();
      }
      onToast("Deck deleted");
    } catch (err) {
      onToast(err instanceof Error ? err.message : "Failed to delete deck");
    }
  };

  const activeSavedDeck = decks.find((d) => d.id === editingDeckId);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 place-items-center bg-[var(--accent)]/15 border border-[var(--accent)]/40 text-[var(--accent)] ${CTA_CUT}`}>
            <Layers className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-black italic uppercase tracking-tight leading-none">
              Deck Builder
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
              {decks.length}/{deckRules.maxDecksPerPlayer} Saved Decks · Squad Synergies
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`grid h-9 w-9 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer ${CTA_CUT}`}
          aria-label="Close Deck Builder"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Saved Decks Strip */}
      <div className="flex items-center gap-2 overflow-x-auto border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-4 py-2.5">
        <button
          type="button"
          onClick={startNewDeck}
          disabled={decks.length >= deckRules.maxDecksPerPlayer}
          className="inline-flex shrink-0 items-center gap-1.5 border border-dashed border-[var(--accent)] px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] disabled:opacity-40"
        >
          <Plus className="h-3.5 w-3.5" />
          New Deck
        </button>
        {loading ? (
          <span className="text-xs text-[var(--text-muted)]">Loading decks...</span>
        ) : (
          decks.map((d) => {
            const active = editingDeckId === d.id;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => selectExistingDeck(d)}
                className={`inline-flex shrink-0 items-center gap-1.5 border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)]/15 text-[var(--text-primary)]"
                    : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                }`}
              >
                {d.isDefault && <Star className="h-3 w-3 fill-amber-400 text-amber-400" />}
                <span>{d.name}</span>
                <span className="text-[10px] text-[var(--text-muted)]">({d.cardIds.length})</span>
                {!d.valid && <AlertTriangle className="h-3 w-3 text-amber-400" />}
              </button>
            );
          })
        )}
      </div>

      {/* Body */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4 pb-24 mx-auto w-full max-w-6xl">
        {/* Deck Name + Mode + Actions */}
        <div className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-3 ${CUT}`}>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              type="text"
              value={deckName}
              onChange={(e) => setDeckName(e.target.value)}
              maxLength={40}
              placeholder="Deck name..."
              className="h-9 flex-1 border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 text-sm font-bold text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
            />
            <div className="flex flex-wrap gap-1.5">
              {MODE_LABELS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setDeckMode(m.id)}
                  className={`px-2.5 py-1 text-[10px] font-black uppercase tracking-wider border ${
                    deckMode === m.id
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-app)] text-[var(--text-secondary)]"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-black uppercase ${
                  isSizeValid
                    ? "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30"
                    : "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                }`}
              >
                {isSizeValid ? <Check className="h-3 w-3" /> : <AlertTriangle className="h-3 w-3" />}
                {selectedIds.length} / {currentRule.minCards === currentRule.maxCards
                  ? currentRule.maxCards
                  : `${currentRule.minCards}-${currentRule.maxCards}`}{" "}
                Cards
              </span>
              <span className="text-[11px] font-bold text-[var(--text-secondary)]">
                Avg OVR <strong className="text-[var(--text-primary)]">{liveSynergy.summary.avgOvr}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2">
              {editingDeckId && !activeSavedDeck?.isDefault && (
                <button
                  type="button"
                  onClick={() => handleSetDefault(editingDeckId)}
                  className="inline-flex items-center gap-1 border border-[var(--border-subtle)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <Star className="h-3 w-3" /> Default
                </button>
              )}
              {editingDeckId && (
                <button
                  type="button"
                  onClick={() => handleDelete(editingDeckId)}
                  className="inline-flex items-center gap-1 border border-rose-500/40 px-2.5 py-1 text-[10px] font-bold uppercase text-rose-300 hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                disabled={saving || selectedIds.length === 0}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 bg-[var(--accent)] px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-[var(--accent-fg)] disabled:opacity-40"
              >
                {saving ? "Saving..." : editingDeckId ? "Save Deck" : "Create Deck"}
              </button>
              {activeSavedDeck && onUseDeckInBattle && (
                <button
                  type="button"
                  disabled={!activeSavedDeck.valid}
                  onClick={() => onUseDeckInBattle(activeSavedDeck)}
                  className="inline-flex items-center gap-1.5 bg-emerald-600 px-3.5 py-1.5 text-[11px] font-black uppercase tracking-wider text-white disabled:opacity-40"
                >
                  <Swords className="h-3.5 w-3.5" /> Battle
                </button>
              )}
            </div>
          </div>

          {/* Active Synergies & Attribute Bars */}
          <div className="grid gap-2 sm:grid-cols-2 border-t border-[var(--border-subtle)] pt-2.5">
            <div>
              <p className="mb-1.5 flex items-center gap-1 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                <Sparkles className="h-3 w-3 text-[var(--accent)]" /> Active Synergies
              </p>
              {liveSynergy.activeSynergies.length === 0 ? (
                <p className="text-[11px] text-[var(--text-muted)]">
                  Pair 2+ cards from the same Series, Type, or 3+ distinct Types to unlock bonuses.
                </p>
              ) : (
                <div className="space-y-1">
                  {liveSynergy.activeSynergies.map((syn) => (
                    <div
                      key={syn.id}
                      className="border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px]"
                    >
                      <span className="font-black text-emerald-300">{syn.label}</span>{" "}
                      <span className="text-[var(--text-secondary)]">— {syn.description}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                Squad Profile ({Object.entries(liveSynergy.summary.rarityCounts)
                  .filter(([, n]) => n > 0)
                  .map(([r, n]) => `${n} ${r}`)
                  .join(" · ") || "Empty"})
              </p>
              <div className="grid grid-cols-3 gap-1.5 text-[10px]">
                {(["face", "ass", "kink", "breasts", "nasty", "pop"] as const).map((attr) => (
                  <div
                    key={attr}
                    className="flex items-center justify-between border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2 py-1"
                  >
                    <span className="uppercase font-bold text-[var(--text-muted)]">{attr}</span>
                    <span className="font-black text-[var(--text-primary)]">
                      {liveSynergy.summary.attributeAverages[attr]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Cards Horizontal Carousel */}
        {selectedCards.length > 0 && (
          <div>
            <p className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
              Selected Squad (tap to remove)
            </p>
            <div className="flex gap-2.5 overflow-x-auto pb-2">
              {selectedCards.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleCard(c.id)}
                  className="relative shrink-0 w-28 text-left group"
                >
                  <GameCard card={c} className="!w-28 !h-auto aspect-[9/16]" />
                  <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center bg-black/80 text-white text-[10px] font-black">
                    ✕
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Collection Picker */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[160px]">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-[var(--text-muted)]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search your cards or series..."
                className="h-9 w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs text-[var(--text-primary)] outline-none focus:border-[var(--accent)]"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {["All", "Legendary", "Epic", "Rare", "Common"].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setRarityFilter(r)}
                  className={`px-2.5 py-1.5 text-[10px] font-black uppercase border ${
                    rarityFilter === r
                      ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]"
                      : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4">
            {filteredOwnedCards.map((card) => {
              const selected = selectedIds.includes(card.id);
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => toggleCard(card.id)}
                  className={`relative text-left transition cursor-pointer ${
                    selected ? "ring-2 ring-[var(--accent)]" : "opacity-90 hover:opacity-100"
                  }`}
                >
                  <GameCard card={card} className="!w-full !h-auto aspect-[8/11] md:aspect-[3/4]" />
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center bg-[var(--accent)] text-[var(--accent-fg)] text-[10px] font-black">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
