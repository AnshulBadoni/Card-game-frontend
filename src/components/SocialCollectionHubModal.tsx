import React, { useEffect, useState } from "react";
import {
  Award,
  Check,
  Gift,
  Layers,
  Lock,
  Plus,
  Search,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { api } from "../api/client";
import type { Performer, UserProfile } from "../types/game";
import { GameCard } from "./GameCard";

type SocialTab = "goals" | "clubs" | "draft" | "showcase";

interface SocialCollectionHubModalProps {
  currentUserId?: string;
  ownedCards: Performer[];
  initialTab?: SocialTab;
  initialProfilePublic?: boolean;
  initialPinnedCardIds?: string[];
  onClose: () => void;
  onUserUpdated?: (user: UserProfile) => void;
}

const CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_16px),calc(100%_-_16px)_100%,0_100%)]";
const CTA_CUT =
  "[clip-path:polygon(0_0,100%_0,100%_calc(100%_-_10px),calc(100%_-_10px)_100%,0_100%)]";

export const SocialCollectionHubModal: React.FC<SocialCollectionHubModalProps> = ({
  ownedCards,
  initialTab = "goals",
  initialProfilePublic = true,
  initialPinnedCardIds = [],
  onClose,
  onUserUpdated,
}) => {
  const [tab, setTab] = useState<SocialTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Goals
  const [goalsData, setGoalsData] = useState<Awaited<ReturnType<typeof api.collectionGoals.list>> | null>(null);

  // Clubs
  const [myClub, setMyClub] = useState<any | null>(null);
  const [clubs, setClubs] = useState<any[]>([]);
  const [clubSearch, setClubSearch] = useState("");
  const [showCreateClub, setShowCreateClub] = useState(false);
  const [newClubName, setNewClubName] = useState("");
  const [newClubTag, setNewClubTag] = useState("");
  const [newClubDesc, setNewClubDesc] = useState("");
  const [newClubPublic, setNewClubPublic] = useState(true);

  // Draft Events
  const [draftEvents, setDraftEvents] = useState<any[]>([]);

  // Showcase
  const [profilePublic, setProfilePublic] = useState(initialProfilePublic);
  const [pinnedIds, setPinnedIds] = useState<string[]>(initialPinnedCardIds);

  useEffect(() => {
    setError(null);
    setLoading(true);
    if (tab === "goals") {
      api.collectionGoals
        .list()
        .then(setGoalsData)
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load goals"))
        .finally(() => setLoading(false));
    } else if (tab === "clubs") {
      Promise.all([api.clubs.me(), api.clubs.list(clubSearch.trim() || undefined)])
        .then(([me, list]) => {
          setMyClub(me.club);
          setClubs(list.clubs);
        })
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load clubs"))
        .finally(() => setLoading(false));
    } else if (tab === "draft") {
      api.draftEvents
        .list()
        .then((r) => setDraftEvents(r.events))
        .catch((e) => setError(e instanceof Error ? e.message : "Failed to load draft events"))
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, [tab, clubSearch]);

  const showMsg = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2600);
  };

  const handleClaimGoal = async (goalId: string) => {
    setError(null);
    try {
      const res = await api.collectionGoals.claim(goalId);
      setGoalsData((prev) =>
        prev
          ? {
              ...prev,
              goals: prev.goals.map((g) => (g.id === goalId ? { ...g, claimed: true } : g)),
            }
          : prev
      );
      if (res.user) onUserUpdated?.(res.user);
      showMsg(`Claimed ${res.goal.title}!`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Claim failed");
    }
  };

  const handleCreateClub = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.clubs.create({
        name: newClubName.trim(),
        tag: newClubTag.trim().toUpperCase(),
        description: newClubDesc.trim(),
        isPublic: newClubPublic,
      });
      setMyClub(res.club);
      setShowCreateClub(false);
      setNewClubName("");
      setNewClubTag("");
      setNewClubDesc("");
      showMsg("Club created!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create club");
    }
  };

  const handleJoinClub = async (club: any) => {
    setError(null);
    let inviteCode: string | undefined;
    if (!club.isPublic) {
      inviteCode = window.prompt(`Enter invite code for ${club.name}:`) ?? undefined;
      if (!inviteCode) return;
    }
    try {
      const res = await api.clubs.join(club.id, inviteCode);
      setMyClub(res.club);
      showMsg(`Joined [${res.club.tag}] ${res.club.name}!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to join club");
    }
  };

  const handleLeaveClub = async () => {
    setError(null);
    try {
      await api.clubs.leave();
      setMyClub(null);
      showMsg("Left club");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to leave club");
    }
  };

  const handleEnterDraft = async (eventId: string) => {
    setError(null);
    try {
      const res = await api.draftEvents.enter(eventId);
      setDraftEvents((prev) => prev.map((ev) => (ev.id === eventId ? res.event : ev)));
      if (res.user) onUserUpdated?.(res.user);
      showMsg("Draft deck generated!");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to enter draft event");
    }
  };

  const handleClaimDraft = async (eventId: string) => {
    setError(null);
    try {
      const res = await api.draftEvents.claim(eventId);
      setDraftEvents((prev) => prev.map((ev) => (ev.id === eventId ? res.event : ev)));
      if (res.user) onUserUpdated?.(res.user);
      showMsg(`Claimed ${res.rewardCoins}G + ${res.rewardShards} Shards!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to claim draft rewards");
    }
  };

  const togglePinCard = (cardId: string) => {
    setPinnedIds((prev) => {
      if (prev.includes(cardId)) return prev.filter((id) => id !== cardId);
      if (prev.length >= 3) {
        showMsg("Up to 3 trophy cards can be pinned");
        return prev;
      }
      return [...prev, cardId];
    });
  };

  const saveShowcase = async () => {
    setError(null);
    try {
      const res = await api.showcase.update({ profilePublic, pinnedCardIds: pinnedIds });
      onUserUpdated?.(res.user);
      showMsg("Showcase settings saved");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save showcase");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2.5">
          <div className={`grid h-9 w-9 place-items-center bg-[var(--accent)]/15 border border-[var(--accent)]/40 text-[var(--accent)] ${CTA_CUT}`}>
            <Award className="h-5 w-5" />
          </div>
          <div>
            <h2 className="font-display text-lg font-black italic uppercase tracking-tight leading-none">
              Vault &amp; Guilds
            </h2>
            <p className="mt-0.5 text-[11px] font-semibold text-[var(--text-muted)]">
              Collection Goals · Clubs · Draft Events · Showcase
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`grid h-9 w-9 place-items-center border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text-primary)] cursor-pointer ${CTA_CUT}`}
          aria-label="Close Vault & Guilds"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[var(--border-subtle)] bg-[var(--bg-app)] px-4">
        {[
          { id: "goals" as const, label: "Goals", icon: Gift },
          { id: "clubs" as const, label: "Clubs", icon: Users },
          { id: "draft" as const, label: "Draft", icon: Layers },
          { id: "showcase" as const, label: "Showcase", icon: Sparkles },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-1 items-center justify-center gap-1.5 border-b-2 py-2.5 text-[11px] font-black uppercase tracking-wider transition ${
                active
                  ? "border-[var(--accent)] text-[var(--accent)]"
                  : "border-transparent text-[var(--text-muted)] hover:text-[var(--text-primary)]"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 space-y-4 pb-24 mx-auto w-full max-w-5xl">
        {toast && (
          <div className="border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
            {toast}
          </div>
        )}
        {error && (
          <div className="border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-bold text-rose-300">
            {error}
          </div>
        )}
        {loading && <div className="py-8 text-center text-xs text-[var(--text-muted)]">Loading...</div>}

        {/* TAB 1: COLLECTION GOALS */}
        {!loading && tab === "goals" && goalsData && (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Owned</div>
                <div className="text-base font-black">
                  {goalsData.totalOwned}/{goalsData.totalCatalog}
                </div>
              </div>
              <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Wishlist</div>
                <div className="text-base font-black">{goalsData.wishlistCount}</div>
              </div>
              <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5">
                <div className="text-[10px] font-bold uppercase text-[var(--text-muted)]">Claimed</div>
                <div className="text-base font-black">
                  {goalsData.goals.filter((g) => g.claimed).length}/{goalsData.goals.length}
                </div>
              </div>
            </div>

            <div className="space-y-2">
              {goalsData.goals.map((g) => {
                const pct = Math.min(100, Math.round((g.progress / Math.max(1, g.target)) * 100));
                return (
                  <div
                    key={g.id}
                    className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 ${CUT}`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black">{g.title}</span>
                          {g.badge && (
                            <span className="border border-[var(--accent)]/40 bg-[var(--accent)]/10 px-1.5 py-0.5 text-[9px] font-black uppercase text-[var(--accent)]">
                              {g.badge}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--text-muted)]">{g.description}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[11px] font-bold text-amber-300">
                          {g.rewardCoins}G · {g.rewardShards} Shards
                        </div>
                        {g.claimed ? (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-black uppercase text-emerald-400">
                            <Check className="h-3 w-3" /> Claimed
                          </span>
                        ) : g.completed ? (
                          <button
                            type="button"
                            onClick={() => handleClaimGoal(g.id)}
                            className="mt-1 bg-[var(--accent)] px-3 py-1 text-[10px] font-black uppercase text-[var(--accent-fg)]"
                          >
                            Claim
                          </button>
                        ) : (
                          <span className="mt-1 inline-block text-[10px] font-bold text-[var(--text-muted)]">
                            {g.progress}/{g.target}
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="mt-2 h-1.5 w-full overflow-hidden bg-[var(--bg-app)]">
                      <div
                        className="h-full bg-[var(--accent)] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: CLUBS */}
        {!loading && tab === "clubs" && (
          <div className="space-y-4">
            {myClub ? (
              <div className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3 ${CUT}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="px-2 py-0.5 text-[10px] font-black uppercase text-white"
                        style={{ backgroundColor: myClub.emblemColor }}
                      >
                        [{myClub.tag}]
                      </span>
                      <h3 className="text-base font-black">{myClub.name}</h3>
                    </div>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      {myClub.description || "Collectors Guild"}
                    </p>
                    <p className="mt-1 text-[10px] text-[var(--text-muted)]">
                      Invite Code: <strong className="text-[var(--text-primary)]">{myClub.inviteCode}</strong> ·{" "}
                      {myClub.memberCount}/30 Members · {myClub.totalWins} Total Wins
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLeaveClub}
                    className="border border-rose-500/40 px-2.5 py-1 text-[10px] font-black uppercase text-rose-300"
                  >
                    Leave
                  </button>
                </div>

                <div>
                  <h4 className="mb-1.5 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                    Members
                  </h4>
                  <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border-subtle)] bg-[var(--bg-app)]">
                    {myClub.members.map((m: any) => (
                      <div key={m.userId} className="flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-bold">{m.username}</span>
                        <span className="text-[10px] font-black uppercase text-[var(--accent)]">
                          {m.role}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {myClub.activityFeed?.length > 0 && (
                  <div>
                    <h4 className="mb-1 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                      Activity Feed
                    </h4>
                    <div className="space-y-1 text-[11px] text-[var(--text-secondary)]">
                      {myClub.activityFeed.slice(0, 5).map((a: any, i: number) => (
                        <div key={i}>• {a.text}</div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
                    <input
                      type="text"
                      value={clubSearch}
                      onChange={(e) => setClubSearch(e.target.value)}
                      placeholder="Search clubs..."
                      className="h-8 w-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] pl-8 pr-3 text-xs outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCreateClub((v) => !v)}
                    className="inline-flex h-8 items-center gap-1 bg-[var(--accent)] px-3 text-[11px] font-black uppercase text-[var(--accent-fg)]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Create
                  </button>
                </div>

                {showCreateClub && (
                  <form
                    onSubmit={handleCreateClub}
                    className="border border-[var(--accent)]/40 bg-[var(--bg-surface)] p-3 space-y-2"
                  >
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="text"
                        required
                        value={newClubName}
                        onChange={(e) => setNewClubName(e.target.value)}
                        placeholder="Club Name"
                        className="col-span-2 h-8 border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs"
                      />
                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={newClubTag}
                        onChange={(e) => setNewClubTag(e.target.value)}
                        placeholder="TAG"
                        className="h-8 border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs uppercase"
                      />
                    </div>
                    <input
                      type="text"
                      value={newClubDesc}
                      onChange={(e) => setNewClubDesc(e.target.value)}
                      placeholder="Description..."
                      className="h-8 w-full border border-[var(--border-subtle)] bg-[var(--bg-app)] px-2.5 text-xs"
                    />
                    <div className="flex items-center justify-between">
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={newClubPublic}
                          onChange={(e) => setNewClubPublic(e.target.checked)}
                        />
                        Public Club
                      </label>
                      <button
                        type="submit"
                        className="bg-[var(--accent)] px-3 py-1 text-xs font-black uppercase text-[var(--accent-fg)]"
                      >
                        Create Club
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2">
                  {clubs.length === 0 ? (
                    <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                      No clubs yet. Be the first to create a Collectors' Guild!
                    </div>
                  ) : (
                    clubs.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span
                              className="px-1.5 py-0.5 text-[9px] font-black uppercase text-white"
                              style={{ backgroundColor: c.emblemColor }}
                            >
                              [{c.tag}]
                            </span>
                            <span className="text-xs font-black">{c.name}</span>
                            {!c.isPublic && <Lock className="h-3 w-3 text-[var(--text-muted)]" />}
                          </div>
                          <div className="text-[10px] text-[var(--text-muted)]">
                            {c.memberCount}/30 members · {c.totalWins} wins
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleJoinClub(c)}
                          className="bg-[var(--accent)] px-3 py-1 text-[10px] font-black uppercase text-[var(--accent-fg)]"
                        >
                          Join
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: DRAFT EVENTS */}
        {!loading && tab === "draft" && (
          <div className="space-y-3">
            {draftEvents.length === 0 ? (
              <div className="border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-6 text-center text-xs text-[var(--text-muted)]">
                No limited-time Draft Events active right now.
              </div>
            ) : (
              draftEvents.map((ev) => (
                <div
                  key={ev.id}
                  className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-2.5 ${CUT}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-wider text-[var(--accent)]">
                        {ev.status} · {ev.deckSize} Cards · Max {ev.maxWins} Wins
                      </span>
                      <h3 className="text-sm font-black">{ev.title}</h3>
                      {ev.description && (
                        <p className="text-xs text-[var(--text-muted)]">{ev.description}</p>
                      )}
                    </div>
                    <div className="text-right text-xs">
                      <div className="font-bold text-amber-300">
                        {ev.rewardCoinsPerWin}G/win · {ev.grandPrizeShards} Shards
                      </div>
                      <div className="text-[10px] text-[var(--text-muted)]">
                        Entry: {ev.entryFeeCoins}G
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-[var(--text-secondary)]">
                      {ev.myEntry
                        ? `Your Run: ${ev.myEntry.wins}W - ${ev.myEntry.losses}L`
                        : `${ev.participantCount} Participants`}
                    </span>
                    <div className="flex gap-2">
                      {!ev.myEntry && ev.status === "active" && (
                        <button
                          type="button"
                          onClick={() => handleEnterDraft(ev.id)}
                          className="bg-[var(--accent)] px-3 py-1 text-[10px] font-black uppercase text-[var(--accent-fg)]"
                        >
                          Enter ({ev.entryFeeCoins}G)
                        </button>
                      )}
                      {ev.myEntry && !ev.myEntry.rewardClaimed && (
                        <button
                          type="button"
                          onClick={() => handleClaimDraft(ev.id)}
                          className="bg-emerald-600 px-3 py-1 text-[10px] font-black uppercase text-white"
                        >
                          Claim Payout
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: PUBLIC SHOWCASE */}
        {!loading && tab === "showcase" && (
          <div className="space-y-4">
            <div className={`border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 space-y-3 ${CUT}`}>
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-black uppercase">Public Player Showcase</h3>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Allow other players to view your rank, win rate, and 3 pinned trophy cards.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setProfilePublic((v) => !v)}
                  className={`px-3 py-1 text-[10px] font-black uppercase border ${
                    profilePublic
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                      : "border-zinc-500/40 bg-zinc-500/15 text-zinc-300"
                  }`}
                >
                  {profilePublic ? "Public" : "Private"}
                </button>
              </div>
              <button
                type="button"
                onClick={saveShowcase}
                className="bg-[var(--accent)] px-4 py-1.5 text-xs font-black uppercase text-[var(--accent-fg)]"
              >
                Save Showcase ({pinnedIds.length}/3 Pinned)
              </button>
            </div>

            <div>
              <h4 className="mb-2 text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)]">
                Pin up to 3 Trophy Cards
              </h4>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-3 lg:grid-cols-4">
                {ownedCards.map((c) => {
                  const pinned = pinnedIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => togglePinCard(c.id)}
                      className={`relative text-left cursor-pointer ${pinned ? "ring-2 ring-amber-400" : "opacity-85 hover:opacity-100"}`}
                    >
                      <GameCard card={c} className="!w-full !h-auto aspect-[8/11] md:aspect-[3/4]" />
                      {pinned && (
                        <span className="absolute right-1.5 top-1.5 bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-black">
                          PINNED
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
