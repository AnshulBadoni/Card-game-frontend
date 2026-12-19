import React, { useEffect, useRef, useState } from "react";
import type { UserProfile } from "../types/game";
import { api, type AvatarItem } from "../api/client";

interface ProfileScreenProps {
  player: UserProfile;
  avatarUrl?: string;
  ownedCount: number;
  catalogueCount: number;
  onOpenCollection: () => void;
  onAvatarUpdated?: (user: UserProfile) => void;
  onBack: () => void;
}

type RewardKind = "bots" | "market" | "rank" | "gift";

interface LevelReward {
  id: string;
  level: number;
  name: string;
  code: string;
  kind: RewardKind;
  description: string;
  image?: string;
}

type ProgressionSnapshot = {
  user: UserProfile;
  progression: { expPerLevel: number; expIntoLevel: number; expForNextLevel: number };
  botRanks: { rankId: string; name: string; requiredLevel: number; description: string; enabled: boolean; showcase?: { imageUrl?: string } }[];
  rarityUnlocks: { rarity: string; requiredLevel: number; marketAvailable: boolean; enabled: boolean; showcase?: { imageUrl?: string } }[];
  levelMilestoneRewards: { id: string; level: number; type: "gold" | "card" | "avatar"; quantity: number; enabled: boolean; cardName?: string; avatarName?: string; imageUrl?: string }[];
};

function buildLevelRewards(data: ProgressionSnapshot | null): LevelReward[] {
  if (!data) return [];
  const rewards: LevelReward[] = [];
  for (const rank of data.botRanks ?? []) {
    if (!rank.enabled) continue;
    rewards.push({ id: `bot-${rank.rankId}`, level: rank.requiredLevel, name: `${rank.name} Bots`, code: rank.name.replace(/[^a-z0-9]/gi, "").slice(0, 4).toUpperCase() || "BOT", kind: "bots", description: rank.description || `${rank.name} opponents become available in Battle.`, image: rank.showcase?.imageUrl });
  }
  for (const rarity of data.rarityUnlocks ?? []) {
    if (!rarity.enabled || !rarity.marketAvailable) continue;
    rewards.push({ id: `rarity-${rarity.rarity.toLowerCase()}`, level: rarity.requiredLevel, name: `${rarity.rarity} Market Cards`, code: rarity.rarity.slice(0, 4).toUpperCase(), kind: "market", description: `${rarity.rarity} cards become available in the Market.`, image: rarity.showcase?.imageUrl });
  }
  for (const gift of data.levelMilestoneRewards ?? []) {
    if (!gift.enabled) continue;
    const name = gift.type === "gold" ? `${gift.quantity.toLocaleString()} Gold` : gift.type === "card" ? (gift.cardName || "Character Card") : (gift.avatarName || "Avatar");
    rewards.push({ id: gift.id, level: gift.level, name, code: gift.type === "gold" ? "GOLD" : gift.type === "card" ? "CARD" : "AVTR", kind: "gift", description: gift.type === "gold" ? `Receive ${gift.quantity.toLocaleString()} Gold when you reach this level.` : gift.type === "card" ? `Receive ${gift.quantity} copy/copies of ${name} when you reach this level.` : `Unlock the ${name} avatar when you reach this level.`, image: gift.imageUrl });
  }
  return rewards.sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
}

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-app)]";

const clampPercent = (value: number) =>
  Math.max(0, Math.min(100, value));

/** Animates on opening, EXP updates, and level-ups. */
function useAnimatedExperience(level: number, target: number) {
  const [displayed, setDisplayed] = useState(0);
  const displayedRef = useRef(0);
  const previousLevel = useRef(level);

  useEffect(() => {
    const leveledUp = level > previousLevel.current;
    previousLevel.current = level;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reducedMotion) {
      displayedRef.current = target;
      setDisplayed(target);
      return;
    }

    const segments: Array<[number, number]> = leveledUp
      ? [
          [displayedRef.current, 100],
          [0, target],
        ]
      : [[displayedRef.current, target]];

    let animationFrame = 0;
    let segmentIndex = 0;
    let startedAt: number | null = null;

    const animate = (time: number) => {
      if (startedAt === null) startedAt = time;

      const [from, to] = segments[segmentIndex];
      const duration = Math.max(400, Math.abs(to - from) * 16);
      const progress = Math.min(1, (time - startedAt) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      const value = from + (to - from) * eased;

      displayedRef.current = value;
      setDisplayed(value);

      if (progress < 1) {
        animationFrame = requestAnimationFrame(animate);
      } else if (segmentIndex < segments.length - 1) {
        segmentIndex += 1;
        startedAt = null;
        animationFrame = requestAnimationFrame(animate);
      }
    };

    animationFrame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animationFrame);
  }, [level, target]);

  return displayed;
}

function RewardArtwork({
  reward,
  compact = false,
  muted = false,
}: {
  reward: LevelReward;
  compact?: boolean;
  muted?: boolean;
}) {
  const color = muted ? "var(--text-muted)" : "var(--accent)";

  if (reward.image) {
    return (
      <img
        src={reward.image}
        alt={compact ? "" : reward.name}
        referrerPolicy="no-referrer"
        className={
          compact
            ? `h-14 w-11 rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] object-cover shadow-sm ${muted ? "grayscale opacity-60" : ""}`
            : `h-[clamp(170px,38vh,340px)] max-w-[min(82%,420px)] rounded-sm border border-[var(--border-strong)] bg-[var(--bg-elevated)] object-contain shadow-lg ${muted ? "grayscale opacity-70" : ""}`
        }
      />
    );
  }

  if (reward.kind === "gift" && reward.code === "GOLD") {
    return (
      <div className={`flex flex-col items-center justify-center ${compact ? "gap-0" : "gap-4"}`}>
        <div className={`relative ${compact ? "h-9 w-10" : "h-44 w-52"}`} aria-hidden="true">
          <img className={` ${compact ? "h-9 w-10" : "h-44 w-52"}`} src="public/assets/icons/gold.png" alt="" />
      </div>
        {!compact && <span className="font-display text-3xl font-black uppercase tracking-wider text-yellow-600">{reward.name}</span>}
      </div>
    );
  }

  if (reward.kind === "market") {
    return (
      <div
        className={
          compact
            ? "relative h-9 w-7"
            : "relative h-[clamp(140px,31vh,280px)] aspect-[3/4]"
        }
      >
        {!compact && (
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-3 -translate-y-2 border bg-[var(--bg-elevated)]"
            style={{ borderColor: "var(--border-strong)" }}
          />
        )}

        <div
          className="relative flex h-full w-full flex-col items-center justify-between border-2 bg-[var(--bg-elevated)] p-1.5 text-center"
          style={{ borderColor: color }}
        >
          <span
            className={`font-bold uppercase tracking-[0.18em] ${
              compact ? "text-[5px]" : "text-[10px]"
            }`}
            style={{ color }}
          >
            Market
          </span>

          <span
            className={`font-display font-black uppercase leading-none ${
              compact ? "text-[7px]" : "text-[clamp(1.4rem,4vh,2.6rem)]"
            }`}
          >
            {reward.code}
          </span>

          <span
            className={`font-bold uppercase tracking-[0.16em] text-[var(--text-muted)] ${
              compact ? "text-[5px]" : "text-[9px]"
            }`}
          >
            Cards
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? "flex flex-col items-center"
          : "flex w-[min(88%,520px)] flex-col items-center"
      }
    >
      <span
        className={`font-bold uppercase tracking-[0.22em] text-[var(--text-muted)] ${
          compact ? "text-[6px]" : "mb-2 text-[11px]"
        }`}
      >
        {reward.kind === "rank" ? "Account Rank" : reward.kind === "gift" ? "Level Gift" : "Bot Rank"}
      </span>

      <div
        className={`flex w-full items-center justify-center border-y-2 ${
          compact ? "py-0.5" : "py-3"
        }`}
        style={{ borderColor: color }}
      >
        <span
          className="font-display font-black uppercase leading-none tracking-tight"
          style={{
            color,
            fontSize: compact
              ? "11px"
              : "clamp(3rem, 11vh, 7rem)",
          }}
        >
          {reward.code}
        </span>
      </div>

      {!compact && (
        <span className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-secondary)]">
          Level {reward.level} unlock
        </span>
      )}
    </div>
  );
}

function DetailStat({
  label,
  value,
  progress,
}: {
  label: string;
  value: React.ReactNode;
  progress?: number;
}) {
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
          {label}
        </span>
        <span className="text-sm font-black tabular-nums">{value}</span>
      </div>

      <div className="mt-1 h-[3px] bg-[var(--bg-hover)]">
        {progress !== undefined && (
          <div
            className="h-full bg-[var(--accent)]"
            style={{ width: `${clampPercent(progress)}%` }}
          />
        )}
      </div>
    </div>
  );
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  player,
  avatarUrl,
  ownedCount,
  catalogueCount,
  onOpenCollection,
  onAvatarUpdated,
  onBack,
}) => {
  const [progressionData, setProgressionData] = useState<ProgressionSnapshot | null>(null);
  const [progressionError, setProgressionError] = useState("");
  const [avatarPickerOpen, setAvatarPickerOpen] = useState(false);
  const [avatarsList, setAvatarsList] = useState<AvatarItem[]>([]);
  const [ownedAvatarIds, setOwnedAvatarIds] = useState<string[]>([]);
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarBusyId, setAvatarBusyId] = useState<string | null>(null);
  const [avatarMsg, setAvatarMsg] = useState("");
  const profilePlayer = progressionData?.user ?? player;

  const openAvatarPicker = async () => {
    setAvatarPickerOpen(true);
    setAvatarMsg("");
    if (avatarsList.length > 0) return;
    setAvatarLoading(true);
    try {
      const [avRes, ownRes] = await Promise.all([
        api.users.avatars(),
        api.users.avatarOwnership().catch(() => ({ ownedAvatarIds: [] })),
      ]);
      setAvatarsList(avRes.avatars ?? []);
      setOwnedAvatarIds(ownRes.ownedAvatarIds ?? []);
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : "Failed to load avatars.");
    } finally {
      setAvatarLoading(false);
    }
  };

  const handleEquipAvatar = async (av: AvatarItem) => {
    if (avatarBusyId) return;
    setAvatarBusyId(av.id);
    setAvatarMsg("");
    try {
      const isOwned = av.price <= 0 || ownedAvatarIds.includes(av.id);
      const res = isOwned
        ? await api.users.selectAvatar(av.id)
        : await api.marketplace.buyAvatar(av.id).then(async () => {
            setOwnedAvatarIds((prev) => [...prev, av.id]);
            return api.users.selectAvatar(av.id);
          });
      onAvatarUpdated?.(res.user);
      setAvatarPickerOpen(false);
    } catch (err) {
      setAvatarMsg(err instanceof Error ? err.message : "Unable to change avatar.");
    } finally {
      setAvatarBusyId(null);
    }
  };
  useEffect(() => {
    let active = true;
    api.progression.getSummary().then((result) => {
      if (active) setProgressionData(result as unknown as ProgressionSnapshot);
    }).catch((error: unknown) => {
      if (active) setProgressionError(error instanceof Error ? error.message : "Unable to load progression.");
    });
    return () => { active = false; };
  }, []);

  const rewards = buildLevelRewards(progressionData);
  const firstLockedIndex = rewards.findIndex((reward) => profilePlayer.level < reward.level);
  const [tab, setTab] = useState<"unlocks" | "basic">("unlocks");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const trackRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onBack();
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onBack]);

  useEffect(() => {
    const track = trackRef.current;
    const selectedTile = track?.children[selectedIndex] as
      | HTMLElement
      | undefined;

    if (!track || !selectedTile) return;

    track.scrollTo({
      left:
        selectedTile.offsetLeft -
        (track.clientWidth - selectedTile.clientWidth) / 2,
      behavior: "smooth",
    });
  }, [selectedIndex]);

  useEffect(() => {
    if (!rewards.length) return;
    setSelectedIndex(firstLockedIndex === -1 ? rewards.length - 1 : firstLockedIndex);
  }, [progressionData, profilePlayer.level]);

  const xpTarget = clampPercent(Math.round(profilePlayer.xpPct ?? 0));
  const animatedXp = useAnimatedExperience(profilePlayer.level, xpTarget);
  const expForNextLevel = progressionData?.progression.expForNextLevel ?? progressionData?.progression.expPerLevel ?? 0;
  const expIntoLevel = progressionData?.progression.expIntoLevel ?? (expForNextLevel ? profilePlayer.exp % expForNextLevel : 0);

  const matches = profilePlayer.stats.battlesPlayed;
  const wins = profilePlayer.stats.wins;
  const winRate =
    matches > 0 ? Math.round((wins / matches) * 100) : 0;
  const collectionPercent =
    catalogueCount > 0
      ? clampPercent(Math.round((ownedCount / catalogueCount) * 100))
      : 0;

  if (!progressionData) {
    return <main className="flex min-h-0 flex-1 items-center justify-center bg-[var(--bg-app)] p-6 text-[var(--text-secondary)]">{progressionError || "Loading account progression…"}</main>;
  }
  if (!rewards.length) {
    return <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 bg-[var(--bg-app)] p-6 text-center text-[var(--text-secondary)]"><p>No level unlocks are currently configured.</p><button type="button" onClick={onBack} className="border border-[var(--border-strong)] px-4 py-2 text-sm">Back</button></main>;
  }

  const selectedReward = rewards[Math.min(selectedIndex, rewards.length - 1)];
  const selectedUnlocked = profilePlayer.level >= selectedReward.level;
  const levelsRemaining = Math.max(
    0,
    selectedReward.level - profilePlayer.level
  );
  const rewardTargetExp = selectedReward.level * expForNextLevel;
  const rewardProgress = rewardTargetExp > 0
    ? clampPercent((profilePlayer.exp / rewardTargetExp) * 100)
    : 0;

  const nextReward = firstLockedIndex === -1 ? null : rewards[firstLockedIndex];

  const showUnlocks = tab === "unlocks";

  const selectRelativeReward = (direction: number) => {
    setSelectedIndex((current) =>
      Math.max(0, Math.min(rewards.length - 1, current + direction))
    );
  };

  const tabClass = (active: boolean) =>
    `relative flex min-h-10 w-full items-center justify-center border px-3 font-display text-xs font-black uppercase tracking-[0.14em] transition portrait:w-auto portrait:flex-1 ${focus} ${
      active
        ? "border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-app)]"
        : "border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
    }`;

  return (
    <main className="h-full min-h-0 flex-1 overflow-y-auto bg-[var(--bg-app)] text-[var(--text-primary)] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="flex min-h-full flex-col">
        {/* Main CODM-style stage */}
        <div className="grid min-h-[210px] flex-1 grid-cols-[clamp(140px,15vw,195px)_minmax(0,1fr)_clamp(230px,26vw,340px)] gap-4 px-4 py-3 portrait:grid-cols-1 sm:px-6">
          {/* Left navigation */}
          <nav
            aria-label="Profile sections"
            className="flex min-w-0 flex-col gap-1.5 portrait:flex-row portrait:flex-wrap"
          >
            <h1 className="mb-1 border-b border-[var(--border-strong)] pb-1 font-display text-[13px] font-black uppercase tracking-[0.14em] portrait:w-full">
              Player Level Rewards
            </h1>

            <button
              type="button"
              aria-pressed={showUnlocks}
              onClick={() => setTab("unlocks")}
              className={tabClass(showUnlocks)}
            >
              Level Unlock
              {showUnlocks && (
                <span className="absolute inset-y-0 right-0 w-1 bg-[var(--accent)]" />
              )}
            </button>

            <button
              type="button"
              aria-pressed={!showUnlocks}
              onClick={() => setTab("basic")}
              className={tabClass(!showUnlocks)}
            >
              Basic
              {!showUnlocks && (
                <span className="absolute inset-y-0 right-0 w-1 bg-[var(--accent)]" />
              )}
            </button>

            <button
              type="button"
              onClick={onOpenCollection}
              className={tabClass(false)}
            >
              Collection
            </button>

            <button
              type="button"
              onClick={() => void openAvatarPicker()}
              className={tabClass(false)}
            >
              Change Avatar
            </button>
          </nav>

          {/* Center presentation */}
          {showUnlocks ? (
            <section className="relative flex min-w-0 flex-col">
              <div className="relative flex min-h-[170px] flex-1 items-center justify-center overflow-hidden portrait:min-h-[280px]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute select-none font-display text-[clamp(8rem,35vh,21rem)] font-black leading-none tabular-nums text-[var(--text-primary)] opacity-[0.055]"
                >
                  {selectedReward.level}
                </span>

                <RewardArtwork reward={selectedReward} />

                <button
                  type="button"
                  disabled={selectedIndex === 0}
                  onClick={() => selectRelativeReward(-1)}
                  aria-label="Previous reward"
                  className={`absolute left-0 top-1/2 flex min-h-14 -translate-y-1/2 items-center gap-1 px-1 text-[var(--text-primary)] disabled:opacity-20 ${focus}`}
                >
                  <span aria-hidden="true" className="text-5xl font-light">
                    ‹
                  </span>
                  {selectedIndex > 0 && (
                    <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                      {rewards[selectedIndex - 1].level}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  disabled={selectedIndex === rewards.length - 1}
                  onClick={() => selectRelativeReward(1)}
                  aria-label="Next reward"
                  className={`absolute right-0 top-1/2 flex min-h-14 -translate-y-1/2 items-center gap-1 px-1 text-[var(--text-primary)] disabled:opacity-20 ${focus}`}
                >
                  {selectedIndex < rewards.length - 1 && (
                    <span className="text-xs font-bold tabular-nums text-[var(--text-secondary)]">
                      {rewards[selectedIndex + 1].level}
                    </span>
                  )}
                  <span aria-hidden="true" className="text-5xl font-light">
                    ›
                  </span>
                </button>
              </div>

              <div
                aria-live="polite"
                className="flex flex-col items-center gap-1 py-1.5 text-center"
              >
                <span className="border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-5 py-1 font-display text-lg font-black leading-none tabular-nums">
                  LV {selectedReward.level}
                </span>
                <span className="max-w-full truncate text-sm font-black uppercase">
                  {selectedReward.name}
                </span>
                <span
                  className={`text-[11px] font-bold uppercase tracking-wider ${
                    selectedUnlocked
                      ? "text-[var(--accent)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {selectedUnlocked
                    ? "Unlocked"
                    : `${levelsRemaining} level${
                        levelsRemaining === 1 ? "" : "s"
                      } remaining`}
                </span>
              </div>
            </section>
          ) : (
            <section className="relative min-h-[260px] min-w-0 overflow-hidden">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 grid select-none place-items-center font-display text-[clamp(8rem,35vh,21rem)] font-black leading-none tabular-nums text-[var(--text-primary)] opacity-[0.055]"
              >
                {profilePlayer.level}
              </span>

              {avatarUrl ? (
                <img
                  src={avatarUrl}
                  alt={`${profilePlayer.username}'s avatar`}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 h-full w-full object-contain object-bottom"
                />
              ) : (
                <div className="absolute inset-0 grid place-items-center">
                  <span className="grid h-24 w-24 place-items-center border border-[var(--border-strong)] bg-[var(--bg-elevated)] text-4xl font-black">
                    {profilePlayer.username.slice(0, 1).toUpperCase()}
                  </span>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-1 flex items-center justify-center gap-2">
                <span className="bg-[var(--bg-surface)] px-4 py-1 text-sm font-black uppercase">
                  {profilePlayer.username}
                </span>
                <button
                  type="button"
                  onClick={() => void openAvatarPicker()}
                  className="border border-[var(--border-strong)] bg-[var(--accent)] px-3 py-1 text-[11px] font-black uppercase text-[var(--accent-fg)] cursor-pointer"
                >
                  Change Avatar
                </button>
              </div>
            </section>
          )}

          {/* Right details */}
          <aside className="max-h-full min-w-0 self-center overflow-y-auto border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
            {showUnlocks ? (
              <>
                <div className="border-l-4 border-[var(--accent)] bg-[var(--bg-elevated)] px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                    {selectedReward.kind === "market" ? "Market rarity" : selectedReward.kind === "rank" ? "Account rank" : selectedReward.kind === "gift" ? "Level gift" : "Bot difficulty"}
                  </div>
                  <div className="truncate font-display text-lg font-black">
                    {selectedReward.name}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-3">
                  <DetailStat
                    label="Required"
                    value={`LV ${selectedReward.level}`}
                    progress={selectedReward.level > 0 ? clampPercent((profilePlayer.level / selectedReward.level) * 100) : 0}
                  />
                  <DetailStat
                    label="Your level"
                    value={profilePlayer.level}
                    progress={profilePlayer.level}
                  />
                  <DetailStat
                    label="Progress"
                    value={`${Math.floor(rewardProgress)}%`}
                    progress={rewardProgress}
                  />
                  <DetailStat
                    label="Levels left"
                    value={levelsRemaining}
                  />

                  <p className="col-span-2 border-t border-[var(--border-subtle)] pt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {selectedReward.description}
                  </p>
                </div>
              </>
            ) : (
              <>
                <div className="border-l-4 border-[var(--accent)] bg-[var(--bg-elevated)] px-3 py-2.5">
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                    Player record
                  </div>
                  <div className="truncate font-display text-lg font-black uppercase">
                    {profilePlayer.username}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-3">
                  <DetailStat
                    label="Matches"
                    value={matches.toLocaleString()}
                  />
                  <DetailStat
                    label="Wins"
                    value={wins.toLocaleString()}
                    progress={winRate}
                  />
                  <DetailStat
                    label="Win rate"
                    value={`${winRate}%`}
                    progress={winRate}
                  />
                  <DetailStat
                    label="Cards"
                    value={`${ownedCount}/${catalogueCount}`}
                    progress={collectionPercent}
                  />
                  <DetailStat
                    label="Gold"
                    value={profilePlayer.coins.toLocaleString()}
                  />
                  <DetailStat
                    label="Shards"
                    value={(profilePlayer.shards ?? 0).toLocaleString()}
                  />
                </div>
              </>
            )}
          </aside>
        </div>

        {/* Bottom EXP and reward track */}
        <div className="shrink-0 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 pb-3 pt-2 sm:px-6">
          <div className="flex items-end justify-between gap-3">
            <div className="flex items-baseline gap-2">
              <span className="grid h-7 min-w-7 place-items-center self-center bg-[var(--accent)] px-1.5 text-xs font-black text-[var(--accent-fg)] tabular-nums">
                {profilePlayer.level}
              </span>
              <span className="font-display text-2xl font-black leading-none tabular-nums">
                {Math.round(expIntoLevel).toLocaleString()}
              </span>
              <span className="text-xs font-bold tabular-nums text-[var(--text-muted)]">
                / {expForNextLevel.toLocaleString()} XP
              </span>
              <span className="hidden text-[11px] tabular-nums text-[var(--text-secondary)] sm:inline">
                {profilePlayer.exp.toLocaleString()} total EXP
              </span>
            </div>

            <span className="truncate text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
              {nextReward
                ? `Next · LV ${nextReward.level} ${nextReward.name}`
                : "All level rewards unlocked"}
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Level experience"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={xpTarget}
            className="mt-1.5 h-1.5 bg-[var(--bg-hover)]"
          >
            <div
              className="relative h-full bg-[var(--accent)]"
              style={{ width: `${animatedXp}%` }}
            >
              <span className="absolute inset-y-0 right-0 w-[3px] bg-[var(--accent-fg)]" />
            </div>
          </div>

          <ol
            ref={trackRef}
            aria-label="Level rewards"
            className="mt-2 flex gap-1.5 overflow-x-auto"
          >
            {rewards.map((reward, index) => {
              const unlocked = profilePlayer.level >= reward.level;
              const selected = showUnlocks && index === selectedIndex;

              return (
                <li key={reward.id} className="min-w-[106px] flex-1">
                  <button
                    type="button"
                    aria-pressed={selected}
                    aria-label={`Level ${reward.level}: ${reward.name}, ${
                      unlocked ? "unlocked" : "locked"
                    }`}
                    onClick={() => {
                      setTab("unlocks");
                      setSelectedIndex(index);
                    }}
                    className={`block w-full border text-left transition ${focus} ${
                      selected
                        ? "border-[var(--text-primary)]"
                        : "border-[var(--border-subtle)] hover:border-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`flex items-center justify-between px-2 py-0.5 text-[11px] font-black tabular-nums ${
                        selected
                          ? "bg-[var(--text-primary)] text-[var(--bg-app)]"
                          : "bg-[var(--bg-elevated)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <span>LV {reward.level}</span>
                      <span
                        className={`h-1.5 w-1.5 ${
                          unlocked
                            ? "bg-[var(--accent)]"
                            : "bg-[var(--text-muted)]"
                        }`}
                      />
                    </span>

                    <span className="grid h-14 place-items-center bg-[var(--bg-app)]">
                      <RewardArtwork
                        reward={reward}
                        compact
                        muted={!unlocked}
                      />
                    </span>

                    <span className="block truncate bg-[var(--bg-elevated)] px-1.5 py-1 text-center text-[9px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      {reward.name}
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      </div>

      {avatarPickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-4 sm:items-center"
          onClick={() => setAvatarPickerOpen(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 text-[var(--text-primary)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <h2 className="font-display text-lg font-black uppercase italic">
                  Change Avatar
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Select an unlocked avatar or unlock one with Gold.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAvatarPickerOpen(false)}
                className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs font-bold cursor-pointer"
              >
                Close
              </button>
            </div>

            {avatarMsg && (
              <p className="mb-2 text-xs font-semibold text-rose-500">{avatarMsg}</p>
            )}

            {avatarLoading ? (
              <div className="py-10 text-center text-xs text-[var(--text-secondary)]">
                Loading avatars…
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-4">
                {avatarsList.map((av) => {
                  const isCurrent = profilePlayer.avatarId === av.id;
                  const isOwned = av.price <= 0 || ownedAvatarIds.includes(av.id);
                  return (
                    <button
                      key={av.id}
                      type="button"
                      disabled={Boolean(avatarBusyId)}
                      onClick={() => void handleEquipAvatar(av)}
                      className={`flex flex-col items-center gap-1.5 rounded-xl border p-2 text-center transition cursor-pointer ${
                        isCurrent
                          ? "border-[var(--accent)] bg-[var(--bg-elevated)]"
                          : "border-[var(--border-subtle)] bg-[var(--bg-app)] hover:border-[var(--border-strong)]"
                      }`}
                    >
                      <img
                        src={av.imageUrl}
                        alt={av.name}
                        referrerPolicy="no-referrer"
                        className="h-16 w-16 rounded-lg object-cover object-top"
                      />
                      <span className="w-full truncate text-[11px] font-bold">
                        {av.name}
                      </span>
                      <span
                        className={`text-[10px] font-black uppercase ${
                          isCurrent
                            ? "text-[var(--accent)]"
                            : isOwned
                            ? "text-emerald-400"
                            : "text-amber-400"
                        }`}
                      >
                        {avatarBusyId === av.id
                          ? "Saving…"
                          : isCurrent
                          ? "Equipped"
                          : isOwned
                          ? "Equip"
                          : `${av.price} G`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </main>
  );
};
