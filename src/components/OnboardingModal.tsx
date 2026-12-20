import React, { useEffect, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Lock, UserRound } from "lucide-react";
import { api, AvatarItem } from "../api/client";
import { FetishItem, Performer, UserProfile } from "../types/game";

type RelationRole = string;
type RelationSlot = { slot: number; cardId: string | null; role: RelationRole };

const ROLE_PRESETS = ["Best friend", "Rival", "Mentor", "Roommate", "Partner"];
const STEPS = ["Identity", "Story", "Ready"] as const;

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]";

export const OnboardingModal: React.FC<{
  user: UserProfile;
  fetishes: FetishItem[];
  ownedCards: Performer[];
  onComplete: (user: UserProfile) => void;
  onToast: (message: string) => void;
}> = ({ user, fetishes, ownedCards, onComplete, onToast }) => {
  const onboardingStorageKey = `acc_onboarding_step_${user.id}`;
  const [step, setStep] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem(onboardingStorageKey) ?? "0");
      return Number.isFinite(saved) && saved >= 0 && saved < STEPS.length ? saved : 0;
    } catch {
      return 0;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(onboardingStorageKey, String(step));
    } catch {}
  }, [step, onboardingStorageKey]);
  const [avatars, setAvatars] = useState<AvatarItem[]>([]);
  const [ownedAvatarIds, setOwnedAvatarIds] = useState<string[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [avatarId, setAvatarId] = useState(user.avatarId ?? "");
  const [fetish, setFetish] = useState(user.selectedFetish ?? "");
  const [inventoryOwnedIds, setInventoryOwnedIds] = useState<string[]>(() =>
    ownedCards.map((card) => card.id)
  );
  const [slots, setSlots] = useState<RelationSlot[]>(
    [1, 2, 3].map((slot, index) => {
      const saved = user.relationshipSlots?.find((x) => x.slot === slot);
      return {
        slot,
        cardId: saved?.cardId ?? ownedCards[index]?.id ?? null,
        role: saved?.role ?? "",
      };
    })
  );
  const [activeRelationSlot, setActiveRelationSlot] = useState(1);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingAssets(true);
    Promise.all([
      api.users.avatars(),
      api.users.avatarOwnership(),
      api.inventory.list(),
    ])
      .then(([r, owned, inventory]) => {
        if (!alive) return;
        setAvatars(r.avatars);
        setOwnedAvatarIds(owned.ownedAvatarIds);
        // Inventory API is the authority for character ownership; never trust the catalogue.
        setInventoryOwnedIds(inventory.ownedIds);
        setAvatarId((prev) => {
          if (prev) return prev;
          return (
            r.avatars.find(
              (a) => a.price === 0 || owned.ownedAvatarIds.includes(a.id)
            )?.id ?? ""
          );
        });
      })
      .catch(() => {
        if (!alive) return;
        setInventoryOwnedIds(ownedCards.map((card) => card.id));
      })
      .finally(() => {
        if (alive) setLoadingAssets(false);
      });

    return () => {
      alive = false;
    };
  }, []);

  const selectableOwnedCards = useMemo(
    () => ownedCards.filter((card) => inventoryOwnedIds.includes(card.id)),
    [ownedCards, inventoryOwnedIds]
  );

  const sortedAvatars = useMemo(() => {
    const unlocked = (a: AvatarItem) =>
      a.price === 0 || ownedAvatarIds.includes(a.id);
    return [...avatars].sort(
      (a, b) => Number(unlocked(b)) - Number(unlocked(a))
    );
  }, [avatars, ownedAvatarIds]);

  const selectedAvatar = useMemo(
    () => avatars.find((a) => a.id === avatarId) ?? null,
    [avatars, avatarId]
  );

  const ownedCardKey = selectableOwnedCards.map((card) => card.id).join("|");

  useEffect(() => {
    if (selectableOwnedCards.length < 3) return;
    setSlots((current) => {
      const used = new Set<string>();
      return [1, 2, 3].map((slotNumber) => {
        const currentSlot = current.find((slot) => slot.slot === slotNumber);
        const existingId = currentSlot?.cardId;
        const keepExisting = Boolean(
          existingId &&
            selectableOwnedCards.some((card) => card.id === existingId) &&
            !used.has(existingId)
        );
        const fallback = keepExisting
          ? existingId!
          : selectableOwnedCards.find((card) => !used.has(card.id))!.id;
        used.add(fallback);
        return {
          slot: slotNumber,
          cardId: fallback,
          role: currentSlot?.role ?? "",
        };
      });
    });
  }, [ownedCardKey]);

  const validRelationshipSlots =
    slots.length === 3 &&
    slots.every(
      (slot) =>
        Boolean(slot.cardId) &&
        selectableOwnedCards.some((card) => card.id === slot.cardId)
    ) &&
    new Set(slots.map((slot) => slot.cardId)).size === 3;

  // Selecting a card already assigned to another slot swaps them automatically.
  const assignCardToSlot = (slotNumber: number, nextCardId: string) => {
    setSlots((prev) => {
      const targetSlot = prev.find((s) => s.slot === slotNumber);
      const previousCardId = targetSlot?.cardId ?? null;
      const conflictingSlot = prev.find(
        (s) => s.slot !== slotNumber && s.cardId === nextCardId
      );

      return prev.map((s) => {
        if (s.slot === slotNumber) {
          return { ...s, cardId: nextCardId || null };
        }
        if (conflictingSlot && s.slot === conflictingSlot.slot) {
          return { ...s, cardId: previousCardId };
        }
        return s;
      });
    });
  };

  const setSlotRole = (slotNumber: number, role: string) => {
    setSlots((prev) =>
      prev.map((s) => (s.slot === slotNumber ? { ...s, role } : s))
    );
  };

  const finish = async (skip = false) => {
    setSaving(true);
    try {
      const result = await api.users.completeOnboarding({
        avatarId: skip
          ? user.avatarId ?? avatars.find((a) => a.price === 0)?.id ?? null
          : avatarId || null,
        fetish: skip ? user.selectedFetish ?? "" : fetish,
        relationshipSlots: slots,
        completed: true,
      });
      onComplete(result.user);
      onToast(skip ? "Welcome to the club." : "Your player profile is ready.");
    } catch (err) {
      onToast(
        err instanceof Error ? err.message : "Could not save onboarding"
      );
    } finally {
      setSaving(false);
    }
  };

  const cardById = (id: string | null) =>
    id ? selectableOwnedCards.find((c) => c.id === id) ?? null : null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Player Onboarding"
      className="fixed inset-0 z-[90] flex flex-col bg-[#0b0d11] text-white"
    >
      {/* Quiet ambient top light */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[38vh] bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.045),transparent_70%)]"
      />

      {/* Minimal Top Bar */}
      <header className="relative z-10 shrink-0 mx-auto w-full max-w-5xl px-5 sm:px-8 pt-5 pb-3 flex items-center justify-between gap-4">
        <span className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-500">
          Adult Card Club
        </span>

        {/* Interactive Step Pills */}
        <nav
          aria-label="Onboarding progress"
          className="flex items-center gap-2 sm:gap-5"
        >
          {STEPS.map((label, idx) => {
            const active = step === idx;
            const done = step > idx;
            return (
              <button
                key={label}
                type="button"
                onClick={() => setStep(idx)}
                className={`flex items-center gap-2 py-1 text-xs font-medium transition-colors cursor-pointer ${FOCUS} ${
                  active
                    ? "text-white"
                    : done
                    ? "text-zinc-300 hover:text-white"
                    : "text-zinc-600 hover:text-zinc-400"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    active
                      ? "bg-[var(--accent)]"
                      : done
                      ? "bg-emerald-400"
                      : "bg-zinc-700"
                  }`}
                />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          onClick={() => void finish(true)}
          disabled={saving || !validRelationshipSlots}
          className={`text-xs font-medium text-zinc-500 hover:text-white transition-colors disabled:opacity-35 cursor-pointer ${FOCUS}`}
        >
          Skip
        </button>
      </header>

      {/* Main Flowing Canvas */}
      <main className="relative z-10 flex-1 min-h-0 overflow-y-auto">
        <div className="mx-auto flex min-h-full w-full max-w-5xl flex-col justify-center px-5 sm:px-8 py-8 sm:py-12">
          {/* ══════════ STEP 0: WELCOME + AVATAR ══════════ */}
          {step === 0 && (
            <div className="anim-enter-bottom flex flex-col gap-8">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
                <div className="max-w-xl">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                    Welcome, {user.username}
                  </p>
                  <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight leading-[0.98] text-white">
                    Pick your face in the club.
                  </h1>
                  <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                    Free avatars are ready now. Locked ones can be unlocked from
                    the Market anytime later.
                  </p>
                </div>

                {/* Quiet inline peek of starter cards */}
                {selectableOwnedCards.length > 0 && (
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="flex -space-x-2">
                      {selectableOwnedCards.slice(0, 3).map((card) => (
                        <img
                          key={card.id}
                          src={card.portraitUrl}
                          alt={card.name}
                          title={card.name}
                          referrerPolicy="no-referrer"
                          className="h-12 w-9 rounded object-cover object-top ring-2 ring-[#0b0d11]"
                        />
                      ))}
                    </div>
                    <div className="text-xs leading-snug">
                      <div className="font-semibold text-zinc-200">
                        Starter deck ready
                      </div>
                      <div className="text-zinc-500">
                        {selectableOwnedCards.length} cards granted
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {loadingAssets ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4 animate-pulse">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div
                      key={n}
                      className="aspect-[3/4] rounded-lg bg-white/[0.04]"
                    />
                  ))}
                </div>
              ) : sortedAvatars.length === 0 ? (
                <p className="py-12 text-sm text-zinc-500">
                  No avatars published yet — a default portrait will be used for
                  your profile.
                </p>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                  {sortedAvatars.map((a) => {
                    const locked =
                      a.price > 0 && !ownedAvatarIds.includes(a.id);
                    const selected = avatarId === a.id;

                    return (
                      <button
                        key={a.id}
                        type="button"
                        disabled={locked}
                        onClick={() => setAvatarId(a.id)}
                        title={
                          locked
                            ? "Available in the Market after onboarding"
                            : `Select ${a.name}`
                        }
                        className={`group text-left transition-all ${FOCUS} ${
                          locked
                            ? "opacity-45 cursor-not-allowed"
                            : "cursor-pointer"
                        }`}
                      >
                        <div
                          className={`relative aspect-[3/4] overflow-hidden rounded-lg bg-[#14171e] transition-all duration-200 ${
                            selected
                              ? "ring-2 ring-[var(--accent)] ring-offset-2 ring-offset-[#0b0d11]"
                              : locked
                              ? ""
                              : "ring-1 ring-white/[0.08] group-hover:ring-white/30"
                          }`}
                        >
                          <img
                            src={a.imageUrl}
                            alt={a.name}
                            referrerPolicy="no-referrer"
                            className={`h-full w-full object-cover object-top transition-transform duration-500 ${
                              locked
                                ? "grayscale-[50%]"
                                : "group-hover:scale-[1.03]"
                            }`}
                          />

                          {selected && (
                            <span className="absolute right-2.5 top-2.5 h-6 w-6 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] grid place-items-center shadow">
                              <Check size={13} className="stroke-[3]" />
                            </span>
                          )}

                          {locked && (
                            <span className="absolute right-2.5 top-2.5 h-6 w-6 rounded-full bg-black/70 text-zinc-300 grid place-items-center">
                              <Lock size={11} />
                            </span>
                          )}
                        </div>

                        <div className="mt-2.5 flex items-baseline justify-between gap-2 px-0.5">
                          <span
                            className={`text-sm font-semibold truncate ${
                              selected ? "text-white" : "text-zinc-300"
                            }`}
                          >
                            {a.name}
                          </span>
                          <span className="shrink-0 text-[11px] text-zinc-500 tabular-nums">
                            {a.price === 0
                              ? "Free"
                              : ownedAvatarIds.includes(a.id)
                              ? "Owned"
                              : `${a.price.toLocaleString()}G`}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ══════════ STEP 1: STORY VIBE & THREE CONNECTIONS ══════════ */}
          {step === 1 && (
            <div className="anim-enter-bottom flex flex-col gap-10">
              <div className="max-w-xl">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                  Personalize your story
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight leading-[0.98] text-white">
                  Set your vibe and cast.
                </h1>
                <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                  Stories weave in your preference and the three characters you
                  choose below. Everything here can be changed later.
                </p>
              </div>

              {/* Story Preference — open horizontal flow */}
              <section className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Story preference
                  </h2>
                  <span className="text-xs text-zinc-500">Optional</span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setFetish("")}
                    className={`h-9 rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${FOCUS} ${
                      fetish === ""
                        ? "bg-[var(--accent)] text-[var(--accent-fg)] font-bold"
                        : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] hover:text-white"
                    }`}
                  >
                    Open to anything
                  </button>
                  {fetishes.map((f) => {
                    const active = fetish === f.name;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFetish(f.name)}
                        className={`h-9 rounded-full px-4 text-xs font-medium transition-colors cursor-pointer ${FOCUS} ${
                          active
                            ? "bg-[var(--accent)] text-[var(--accent-fg)] font-bold"
                            : "bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1] hover:text-white"
                        }`}
                      >
                        {f.name}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Three Story Connections — portrait-first cards */}
              <section className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="text-sm font-semibold text-white">
                    Your three connections
                  </h2>
                  <span className="text-xs text-zinc-500">
                    Give each character a role (e.g. rival, mentor)
                  </span>
                </div>

                {selectableOwnedCards.length < 3 && (
                  <p className="text-xs text-rose-300">
                    You need three owned cards to finish these connections. Your
                    starter cards will appear here once granted.
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                  {slots.map((slot) => {
                    const card = cardById(slot.cardId);
                    const focused = activeRelationSlot === slot.slot;

                    return (
                      <div
                        key={slot.slot}
                        onClick={() => setActiveRelationSlot(slot.slot)}
                        className="flex flex-col gap-3"
                      >
                        {/* Large clean portrait */}
                        <div
                          className={`relative aspect-[4/5] overflow-hidden rounded-lg bg-[#14171e] transition-all ${
                            focused
                              ? "ring-2 ring-[var(--accent)]/80"
                              : "ring-1 ring-white/[0.08]"
                          }`}
                        >
                          {card?.portraitUrl ? (
                            <img
                              src={card.portraitUrl}
                              alt={card.name}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover object-top"
                            />
                          ) : (
                            <div className="grid h-full place-items-center text-sm font-semibold text-zinc-600">
                              Slot {slot.slot}
                            </div>
                          )}

                          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />

                          <span className="absolute left-3 top-3 text-[10px] font-bold uppercase tracking-[0.18em] text-white/75 drop-shadow">
                            0{slot.slot}
                          </span>

                          <div className="absolute inset-x-3 bottom-3">
                            <div className="font-display text-lg font-black italic uppercase leading-tight text-white truncate drop-shadow">
                              {card?.name ?? "Select character"}
                            </div>
                            <div className="mt-0.5 text-xs text-zinc-300 truncate">
                              {slot.role.trim() || "No role label yet"}
                            </div>
                          </div>
                        </div>

                        {/* Clean controls underneath */}
                        <div className="flex flex-col gap-2">
                          <select
                            aria-label={`Character for slot ${slot.slot}`}
                            value={slot.cardId ?? ""}
                            onFocus={() => setActiveRelationSlot(slot.slot)}
                            onChange={(e) =>
                              assignCardToSlot(slot.slot, e.target.value)
                            }
                            className={`h-9 w-full rounded-lg border border-white/[0.1] bg-[#13161d] px-3 text-xs text-white outline-none focus:border-[var(--accent)] cursor-pointer ${FOCUS}`}
                          >
                            <option value="">Choose owned character</option>
                            {selectableOwnedCards.map((c) => {
                              const other = slots.find(
                                (o) => o.slot !== slot.slot && o.cardId === c.id
                              );
                              return (
                                <option
                                  key={c.id}
                                  value={c.id}
                                  className="bg-[#13161d] text-white"
                                >
                                  {c.name}
                                  {other ? ` (swap Slot ${other.slot})` : ""}
                                </option>
                              );
                            })}
                          </select>

                          <input
                            aria-label={`Role for slot ${slot.slot}`}
                            value={slot.role}
                            maxLength={40}
                            onFocus={() => setActiveRelationSlot(slot.slot)}
                            onChange={(e) =>
                              setSlotRole(slot.slot, e.target.value)
                            }
                            placeholder="Custom role (e.g. Best friend)"
                            className={`h-9 w-full rounded-lg border border-white/[0.1] bg-[#13161d] px-3 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[var(--accent)] ${FOCUS}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick role suggestions for currently focused slot */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <span className="text-xs text-zinc-500">
                    Quick label for Slot {activeRelationSlot}:
                  </span>
                  {ROLE_PRESETS.map((label) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setSlotRole(activeRelationSlot, label)}
                      className={`h-7 rounded-full border border-white/[0.1] px-3 text-[11px] text-zinc-300 hover:border-[var(--accent)] hover:text-white transition-colors cursor-pointer ${FOCUS}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>
            </div>
          )}

          {/* ══════════ STEP 2: READY TO ENTER ══════════ */}
          {step === 2 && (
            <div className="anim-enter-bottom mx-auto flex w-full max-w-3xl flex-col items-center text-center gap-8">
              {/* Visual Avatar + 3 Cast Portrait Row */}
              <div className="flex items-end justify-center gap-3 sm:gap-4">
                <div className="relative h-28 w-22 sm:h-36 sm:w-28 overflow-hidden rounded-xl bg-[#14171e] ring-2 ring-[var(--accent)] shadow-2xl">
                  {selectedAvatar?.imageUrl ? (
                    <img
                      src={selectedAvatar.imageUrl}
                      alt={selectedAvatar.name}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-zinc-500">
                      <UserRound size={32} />
                    </div>
                  )}
                </div>

                <div className="flex items-end gap-2">
                  {slots.map((slot) => {
                    const card = cardById(slot.cardId);
                    if (!card) return null;
                    return (
                      <div
                        key={slot.slot}
                        title={`${card.name}${slot.role ? ` · ${slot.role}` : ""}`}
                        className="h-20 w-15 sm:h-24 sm:w-18 overflow-hidden rounded-lg bg-[#14171e] ring-1 ring-white/15 opacity-90"
                      >
                        <img
                          src={card.portraitUrl}
                          alt={card.name}
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover object-top"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="max-w-lg">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
                  Profile Ready
                </p>
                <h1 className="mt-2 font-display text-3xl sm:text-5xl font-black italic uppercase tracking-tight leading-[0.98] text-white">
                  Welcome in, {user.username}.
                </h1>
                <p className="mt-3 text-sm text-zinc-400 leading-relaxed">
                  {selectedAvatar?.name ?? "Default avatar"}
                  {fetish ? ` · ${fetish}` : ""} — you can adjust any of this
                  from your profile whenever you want.
                </p>
              </div>

              {/* Clean unboxed 3-column rhythm */}
              <div className="grid w-full grid-cols-1 sm:grid-cols-3 gap-6 border-t border-white/[0.08] pt-7 text-left">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                    01 · Collect
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    Open tiered packs and recruit stronger cards in the Market.
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                    02 · Battle
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    Outplay rivals across Quick Duel, Draft, Team, and Best of
                    Five.
                  </p>
                </div>
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                    03 · Seasons
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-zinc-400">
                    Clear enemy ranks, confront bosses, and unlock story scenes.
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Quiet Bottom Action Bar */}
      <footer className="relative z-10 shrink-0 mx-auto w-full max-w-5xl px-5 sm:px-8 py-5 flex items-center justify-between gap-4 border-t border-white/[0.06]">
        <button
          type="button"
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          disabled={step === 0 || saving}
          className={`inline-flex h-11 items-center gap-2 rounded-lg px-3 text-xs font-semibold text-zinc-400 hover:text-white transition-colors disabled:opacity-0 disabled:pointer-events-none cursor-pointer ${FOCUS}`}
        >
          <ArrowLeft size={15} />
          <span>Back</span>
        </button>

        {step < STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
            className={`inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-6 text-xs font-black uppercase tracking-wider text-[var(--accent-fg)] hover:brightness-110 active:scale-[0.98] transition cursor-pointer ${FOCUS}`}
          >
            <span>Continue</span>
            <ArrowRight size={15} className="stroke-[2.5]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => void finish(false)}
            disabled={saving || !validRelationshipSlots}
            className={`inline-flex h-11 items-center gap-2 rounded-lg bg-[var(--accent)] px-7 text-xs font-black uppercase tracking-wider text-[var(--accent-fg)] hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer ${FOCUS}`}
          >
            <span>{saving ? "Entering…" : "Enter the Club"}</span>
            <Check size={15} className="stroke-[3]" />
          </button>
        )}
      </footer>
    </div>
  );
};
