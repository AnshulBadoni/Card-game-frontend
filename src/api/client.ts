import {
  BotOpponent,
  DialogueTemplateItem,
  FetishItem,
  PersonalityItem,
  Performer,
  PerformerAttributes,
  CardClassification,
  CardType,
  Rarity,
  StoryChapter,
  TransactionItem,
  UserProfile,
} from "../types/game";
import type { NastyResult } from "../utils/statCalculator";
import { resolveMediaUrl } from "../utils/mediaUrl";

function normalizeMediaPayload<T>(value: T): T {
  if (typeof value === "string") {
    return resolveMediaUrl(value) as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeMediaPayload(item)) as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = normalizeMediaPayload(v);
    }
    return out as T;
  }
  return value;
}

const rawApiUrl = (import.meta.env.VITE_API_URL ?? "")
  .trim()
  .replace(/\/+$/, "");
export const API_BASE = rawApiUrl
  ? rawApiUrl.endsWith("/api")
    ? rawApiUrl
    : `${rawApiUrl}/api`
  : "/api";

const TOKEN_KEY = "acc_jwt_token";

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(init.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`) as Error & {
      status?: number;
    };
    err.status = res.status;
    throw err;
  }
  return normalizeMediaPayload(data) as T;
}

export type BackendBattleMode =
  | "quick_duel"
  | "best_of_five"
  | "draft"
  | "team"
  | "survival";

export type RoundModifier = "normal" | "reverse" | "double_damage";

export interface BackendBattleState {
  id: string;
  mode: BackendBattleMode;
  status: "active" | "completed";
  currentRound: number;
  currentRoundModifier?: RoundModifier;
  maxRounds: number;
  playerScore: number;
  aiScore: number;
  playerDeck?: Performer[];
  aiDeck?: Performer[];
  playerCardHp: Record<string, number>;
  aiCardHp: Record<string, number>;
  playerCooldowns: Record<string, number>;
  playerAbilityCooldowns?: Record<string, number>;
  playerPower?: number;
  aiPower?: number;
  playerSpecialCooldowns?: Record<string, number>;
  specialAbilitiesEnabled?: boolean;
  playerDebuffUntilRound?: number;
  aiDebuffUntilRound?: number;
  playerDoubleDownUsed?: boolean;
  usedAttributes: (keyof PerformerAttributes)[];
  turnOwner: "player" | "ai";
  pendingAiMove?: {
    aiCardId: string;
    aiCardName: string;
    attribute: keyof PerformerAttributes;
    aiValue: number;
  } | null;
  usedPlayerCardIds: string[];
  narrativeLog: string[];
  bot?: BotOpponent;
  botDialogue?: string;
  winner?: "player" | "ai" | "draw";
  rewardCoins?: number;
  rewardExp?: number;
  rewardShards?: number;
  stakeCoins?: number;
  stakePayoutCoins?: number;
  deckPower?: number;
  recommendedPower?: number;
  endStoryDialogue?: string;
  endVideoUrl?: string;
  seasonVictoryScene?: { event?: "firstEncounter" | "firstLoss" | "firstVictory"; speaker: string; lines: string[]; backgroundUrl: string; portraitUrl: string; musicUrl?: string; soundUrl?: string; nodes?: { id: string; speaker?: string; text: string; portraitUrl?: string; choices?: { label: string; nextNodeId: string; fetish?: string }[] }[]; selectedFetish?: string };
}

export type PvpBattleMode = "quick_duel" | "best_of_five" | "draft" | "team";

export interface PvpRoundResult {
  roundNumber: number;
  attribute: keyof PerformerAttributes;
  playerValue: number;
  opponentValue: number;
  damage: number;
  destroyedCardName?: string;
  winner: "player" | "opponent" | "draw";
  narrative: string;
  playerCard: Performer;
  opponentCard: Performer;
  playerType?: string;
  opponentType?: string;
  playerAbilityUsed?: string | null;
  opponentAbilityUsed?: string | null;
  specialDamage?: number;
  playerSpecialUsed?: string | null;
  opponentSpecialUsed?: string | null;
  playerSpecialCrit?: boolean;
  opponentSpecialCrit?: boolean;
  typeAdvantage?: "player" | "opponent" | "none";
  debuffAppliedTo?: "player" | "opponent" | null;
  modifier?: RoundModifier;
  winnerVideoUrl?: string | null;
  playerHpAfter?: number;
  opponentHpAfter?: number;
}

import type { ActiveSynergy, DeckSynergyResult, SynergyRulesInput } from "../utils/synergyEngine";

export type DeckMode = "general" | "quick_duel" | "best_of_five" | "team" | "survival";

export interface DeckRulesConfig {
  maxDecksPerPlayer: number;
  modes: Record<DeckMode, { minCards: number; maxCards: number }>;
}

export interface SavedDeckItem {
  id: string;
  name: string;
  mode: DeckMode;
  cardIds: string[];
  isDefault: boolean;
  valid: boolean;
  issues: string[];
  synergy: DeckSynergyResult;
  updatedAt: string;
}

export interface PvpMatchState {
  id: string;
  mode: PvpBattleMode;
  isPrivate: boolean;
  roomCode: string | null;
  status: "waiting" | "active" | "completed" | "cancelled";
  version: number;
  role: "player1" | "player2";
  isMyTurn: boolean;
  turnPhase: "pick_lead" | "pick_counter";
  turnDeadline: string | null;
  pendingAttribute: keyof PerformerAttributes | null;
  currentRound: number;
  currentRoundModifier?: RoundModifier;
  maxRounds: number;
  playerScore: number;
  opponentScore: number;
  playerName: string;
  playerAvatarUrl?: string;
  opponentName: string;
  opponentAvatarUrl?: string;
  playerDeck: Performer[];
  opponentDeck: Performer[];
  playerCardHp: Record<string, number>;
  opponentCardHp: Record<string, number>;
  playerCooldowns: Record<string, number>;
  playerAbilityCooldowns?: Record<string, number>;
  playerPower?: number;
  opponentPower?: number;
  playerSpecialCooldowns?: Record<string, number>;
  playerDebuffUntilRound?: number;
  opponentDebuffUntilRound?: number;
  playerDoubleDownUsed?: boolean;
  usedAttributes: (keyof PerformerAttributes)[];
  narrativeLog: string[];
  winner?: "player" | "opponent" | "draw";
  forfeitedBy?: "player" | "opponent";
  rewardCoins: number;
  rewardExp: number;
  playerSynergies?: ActiveSynergy[];
  latestRoundResult: PvpRoundResult | null;
  opponentJoined: boolean;
}

export interface DailyContractItem {
  id: string;
  templateId: string;
  type: string;
  difficulty: "easy" | "medium" | "hard";
  title: string;
  description: string;
  target: number;
  progress: number;
  reward: { gold: number; exp: number };
  completed: boolean;
  claimed: boolean;
  completedAt: string | null;
  claimedAt: string | null;
}

export interface SeasonReward { type: "gold" | "exp" | "card"; quantity: number; cardId?: string; }
export interface SeasonStoryScene { dialogue?: string; backgroundUrl?: string; portraitUrl?: string; musicUrl?: string; soundUrl?: string; nodes?: { id: string; speaker?: string; text: string; portraitUrl?: string; choices?: { label: string; nextNodeId: string; fetish?: string }[] }[]; }
export interface SeasonEncounter {
  storyScenes?: { firstEncounter?: SeasonStoryScene; firstLoss?: SeasonStoryScene; firstVictory?: SeasonStoryScene };
  victoryDialogue?: string;
  specialDialogues?: { fetish: string; personality: string; text: string }[];
  id: string; name: string; description: string; botId: string; type: "minion" | "elite" | "final_boss"; group: string; order: number; requiredWins: number; points: number; progressPercentage?: number; unlockProgress?: { type: string; label: string; current: number; target: number; completed: boolean }[];
  unlocked?: boolean; defeated?: boolean; wins?: number; unlockOperator: "all" | "any";
  unlockConditions: { type: "wins" | "defeat_encounter" | "defeat_all_group"; target?: string; value?: number }[];
  firstWinRewards?: SeasonReward[]; repeatWinRewards?: SeasonReward[];
}
export interface SeasonData {
  id: string; name: string; description: string; bannerUrl: string; iconUrl: string; startAt: string; endAt: string;
  status: "draft" | "scheduled" | "active" | "completed" | "archived"; claimGraceDays: number;
  encounters: SeasonEncounter[]; launchGift?: SeasonReward[]; milestones: { id: string; metric: "points" | "gold_earned" | "wins" | "encounters_defeated"; pointsRequired: number; current: number; rawCurrent: number; target: number; percentage: number; completed: boolean; rewards: SeasonReward[] }[];
  progress?: { points: number; goldEarned: number; wins: number; defeatedEncounterIds: string[]; claimedRewardIds: string[] };
}

export interface InboxItem {
  id: string; kind: "season_launch" | "system"; title: string; message: string; gifUrl?: string;
  rewards: SeasonReward[]; readAt: string | null; claimedAt: string | null; createdAt: string;
}
export interface AvatarItem { id: string; name: string; imageUrl: string; description: string; price: number; featured?: boolean; active?: boolean; }
export interface PackItem { id: string; name: string; tier: Rarity; description: string; imageUrl: string; price: number; owned?: number; quantity?: number; cardPoolIds?: string[]; active?: boolean; }

export interface DailyContractsAssignment {
  id: string;
  date: string;
  nextResetAt: string;
  timezone: string;
  contracts: DailyContractItem[];
  dailyBonus: {
    reward: { gold: number; exp: number };
    unlocked: boolean;
    claimed: boolean;
    claimedAt: string | null;
  };
}

export interface DailyContractHistoryEntry {
  date: string;
  contracts: {
    id: string;
    title: string;
    difficulty: "easy" | "medium" | "hard";
    target: number;
    progress: number;
    completed: boolean;
    claimed: boolean;
    reward: { gold: number; exp: number };
  }[];
  dailyBonus: {
    reward: { gold: number; exp: number };
    unlocked: boolean;
    claimed: boolean;
  };
}

export const api = {
  auth: {
    register: (body: { username: string; email: string; password: string }) =>
      request<{ token: string; user: UserProfile }>("/auth/register", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    login: (body: { email: string; password: string }) =>
      request<{ token: string; user: UserProfile }>("/auth/login", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    me: () => request<{ user: UserProfile }>("/auth/me"),
  },

  inbox: {
    adminBroadcast: (body: { title: string; message: string; gifUrl?: string }) => request<{ sent: number }>("/inbox/admin/broadcast", { method: "POST", body: JSON.stringify(body) }),
    adminGift: (body: {
      targetType: "all" | "user";
      targetQuery?: string;
      title: string;
      message: string;
      gifUrl?: string;
      gold?: number;
      shards?: number;
      exp?: number;
      cardId?: string;
      cardQuantity?: number;
    }) => request<{ sent: number }>("/inbox/admin/gift", { method: "POST", body: JSON.stringify(body) }),
    list: () => request<{ notifications: InboxItem[]; unreadCount: number }>("/inbox"),
    markRead: (id: string) => request<{ updated: boolean }>(`/inbox/${id}/read`, { method: "PATCH" }),
    claim: (id: string) => request<{ claimed: boolean; user: UserProfile; notification: InboxItem }>(`/inbox/${id}/claim`, { method: "POST" }),
  },

  users: {
    fetishes: () => request<{ fetishes: FetishItem[] }>("/users/fetishes"),
    avatars: () => request<{ avatars: AvatarItem[] }>("/users/avatars"),
    avatarOwnership: () => request<{ ownedAvatarIds: string[] }>("/users/avatar-ownership"),
    completeOnboarding: (body: { avatarId?: string | null; fetish?: string; relationshipSlots?: { slot: number; cardId?: string | null; role: string }[]; completed?: boolean }) => request<{ user: UserProfile }>("/users/onboarding", { method: "PATCH", body: JSON.stringify(body) }),
    selectAvatar: (avatarId: string) => request<{ user: UserProfile }>("/users/avatar", { method: "PATCH", body: JSON.stringify({ avatarId }) }),
    selectFetish: (fetish: string) =>
      request<{ user: UserProfile }>("/users/fetish", {
        method: "PATCH",
        body: JSON.stringify({ fetish }),
      }),
    claimDaily: () =>
      request<{
        user: UserProfile;
        rewardCoins: number;
        rewardShards: number;
        tomorrowCoins: number;
        graceDayUsed: boolean;
      }>("/users/daily-claim", { method: "POST" }),
    toggleWishlist: (cardId: string) =>
      request<{ user: UserProfile; wishlisted: boolean }>(
        "/users/wishlist/toggle",
        {
          method: "POST",
          body: JSON.stringify({ cardId }),
        }
      ),
    leaderboard: () =>
      request<{
        leaderboard: {
          rank: number;
          id: string;
          username: string;
          level: number;
          wins: number;
          losses: number;
          battlesPlayed: number;
          avatarUrl: string;
        }[];
      }>("/users/leaderboard"),
  },

  cards: {
    list: () => request<{ cards: Performer[] }>("/cards"),
  },

  inventory: {
    list: () =>
      request<{
        ownedIds: string[];
        items: { card: Performer; quantity: number; stars?: number }[];
      }>("/inventory"),
    upgrade: (cardId: string) =>
      request<{
        user: UserProfile;
        cardId: string;
        stars: number;
        bonusPerStat: number;
      }>("/inventory/upgrade", {
        method: "POST",
        body: JSON.stringify({ cardId }),
      }),
  },

  marketplace: {
    packs: () => request<{ packs: PackItem[] }>("/marketplace/packs"),
    packInventory: () => request<{ packs: PackItem[] }>("/marketplace/packs/inventory"),
    buyPack: (id: string) => request<{ user: UserProfile; quantity: number }>(`/marketplace/packs/${id}/buy`, { method: "POST" }),
    openPack: (id: string) =>
      request<{
        cards: Performer[];
        pulls?: { card: Performer; isNew: boolean; shardsGained: number }[];
        totalShardsGained?: number;
        pityTriggered?: boolean;
        user?: UserProfile;
        remainingPacks: number;
      }>(`/marketplace/packs/${id}/open`, { method: "POST" }),
    buyAvatar: (id: string) => request<{ user: UserProfile; avatar: AvatarItem }>(`/marketplace/avatars/${id}/buy`, { method: "POST" }),
    buy: (cardId: string) =>
      request<{ user: UserProfile; card: Performer; quantity: number }>(
        "/marketplace/buy",
        {
          method: "POST",
          body: JSON.stringify({ cardId }),
        }
      ),
    sell: (cardId: string) =>
      request<{
        user: UserProfile;
        card: Performer;
        sellPrice: number;
        remainingQuantity: number;
      }>("/marketplace/sell", {
        method: "POST",
        body: JSON.stringify({ cardId }),
      }),
  },

  economy: {
    transactions: () =>
      request<{ transactions: TransactionItem[] }>("/economy/transactions"),
  },

  bots: {
    list: () => request<{ bots: BotOpponent[] }>("/bots"),
  },

  battles: {
    start: (body: {
      mode: BackendBattleMode;
      botId: string;
      playerCardIds?: string[];
      storyId?: string;
      seasonId?: string;
      seasonEncounterId?: string;
      stakeCoins?: number;
    }) =>
      request<{ battle: BackendBattleState }>("/battles/start", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    forfeit: (battleId: string) =>
      request<{ ok: boolean; user?: UserProfile }>(`/battles/${battleId}/forfeit`, {
        method: "POST",
      }),
    play: (
      battleId: string,
      body: {
        playerCardId: string;
        attribute: keyof PerformerAttributes;
        useAbility?: boolean;
        activateSpecial?: boolean;
        doubleDown?: boolean;
      }
    ) =>
      request<{
        roundResult: {
          roundNumber: number;
          attribute: keyof PerformerAttributes;
          playerValue: number;
          aiValue: number;
          damage: number;
          destroyedCardName?: string;
          winner: "player" | "ai" | "draw";
          narrative: string;
          botDialogue: string;
          playerCard: Performer;
          aiCard: Performer;
          winnerVideoUrl?: string;
          playerType?: string;
          aiType?: string;
          playerAbilityUsed?: string | null;
          aiAbilityUsed?: string | null;
          specialDamage?: number;
          playerSpecialUsed?: string | null;
          aiSpecialUsed?: string | null;
          playerSpecialCrit?: boolean;
          aiSpecialCrit?: boolean;
          typeAdvantage?: "player" | "ai" | "none";
          debuffAppliedTo?: "player" | "ai" | null;
          modifier?: RoundModifier;
        };
        battle: BackendBattleState;
        user: UserProfile;
      }>(`/battles/${battleId}/play`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    history: () =>
      request<{
        battles: {
          id: string;
          mode: string;
          botName: string;
          winner: string;
          playerScore: number;
          aiScore: number;
          rewardCoins: number;
          rewardExp: number;
        }[];
      }>("/battles/history"),
  },

  pvp: {
    quickMatch: (body: { mode: PvpBattleMode; playerCardIds?: string[]; stakeCoins?: number }) =>
      request<{ match: PvpMatchState }>("/pvp/quick-match", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    createRoom: (body: { mode: PvpBattleMode; playerCardIds?: string[]; stakeCoins?: number }) =>
      request<{ match: PvpMatchState }>("/pvp/room/create", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    joinRoom: (body: { roomCode: string; playerCardIds?: string[]; stakeCoins?: number }) =>
      request<{ match: PvpMatchState }>("/pvp/room/join", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    get: (matchId: string) =>
      request<{ match: PvpMatchState; user?: UserProfile }>(`/pvp/${matchId}`),
    active: () =>
      request<{ match: PvpMatchState | null }>("/pvp/active"),
    play: (
      matchId: string,
      body: {
        cardId: string;
        attribute?: keyof PerformerAttributes;
        useAbility?: boolean;
        activateSpecial?: boolean;
        doubleDown?: boolean;
        idempotencyKey?: string;
      }
    ) =>
      request<{ match: PvpMatchState; user?: UserProfile }>(`/pvp/${matchId}/play`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    cancel: (matchId: string) =>
      request<{ match: PvpMatchState; user?: UserProfile }>(`/pvp/${matchId}/cancel`, {
        method: "POST",
      }),
  },

  decks: {
    list: () =>
      request<{
        decks: SavedDeckItem[];
        deckRules: DeckRulesConfig;
        synergyRules: SynergyRulesInput;
      }>("/decks"),
    create: (body: { name: string; mode: DeckMode; cardIds: string[]; isDefault?: boolean }) =>
      request<{ deck: SavedDeckItem }>("/decks", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (
      deckId: string,
      body: { name?: string; mode?: DeckMode; cardIds?: string[]; isDefault?: boolean }
    ) =>
      request<{ deck: SavedDeckItem }>(`/decks/${deckId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    setDefault: (deckId: string) =>
      request<{ deck: SavedDeckItem }>(`/decks/${deckId}/default`, {
        method: "POST",
      }),
    remove: (deckId: string) =>
      request<{ ok: boolean }>(`/decks/${deckId}`, {
        method: "DELETE",
      }),
  },

  ranked: {
    me: () =>
      request<{
        rating: number;
        peakRating: number;
        rankPosition: number;
        division: { id: string; name: string; minRating: number; color: string; seasonRewardCoins: number; seasonRewardShards: number };
        nextDivision: { id: string; name: string; minRating: number; color: string } | null;
        progressPct: number;
        divisions: { id: string; name: string; minRating: number; color: string; seasonRewardCoins: number; seasonRewardShards: number }[];
        stats: { wins: number; losses: number; battlesPlayed: number };
        winStreak: number;
        bestWinStreak: number;
        tournamentWins: number;
      }>("/ranked/me"),
    leaderboard: (params?: { scope?: string; page?: number; limit?: number; search?: string }) => {
      const qs = new URLSearchParams();
      if (params?.scope) qs.set("scope", params.scope);
      if (params?.page) qs.set("page", String(params.page));
      if (params?.limit) qs.set("limit", String(params.limit));
      if (params?.search) qs.set("search", params.search);
      return request<{
        scope: string;
        page: number;
        limit: number;
        total: number;
        totalPages: number;
        entries: {
          rank: number;
          userId: string;
          username: string;
          level: number;
          rating: number;
          peakRating: number;
          division: string;
          divisionColor: string;
          wins: number;
          losses: number;
          battlesPlayed: number;
          winRate: number;
          tournamentWins: number;
          avatarUrl: string;
          profilePublic: boolean;
        }[];
      }>(`/ranked/leaderboard?${qs.toString()}`);
    },
    history: (limit = 25) =>
      request<{
        history: {
          id: string;
          kind: "pve" | "pvp";
          mode: string;
          opponentName: string;
          opponentSub: string;
          result: "win" | "loss" | "draw";
          playerScore: number;
          opponentScore: number;
          roundsCount: number;
          ratingDelta: number;
          rewardCoins: number;
          rewardExp: number;
          date: string;
        }[];
      }>(`/ranked/history?limit=${limit}`),
  },

  tournaments: {
    list: () => request<{ tournaments: any[] }>("/tournaments"),
    get: (id: string) => request<{ tournament: any }>(`/tournaments/${id}`),
    register: (id: string) =>
      request<{ tournament: any; user?: UserProfile }>(`/tournaments/${id}/register`, {
        method: "POST",
      }),
    unregister: (id: string) =>
      request<{ tournament: any; user?: UserProfile }>(`/tournaments/${id}/unregister`, {
        method: "POST",
      }),
    launchMatch: (id: string, round: number, matchIndex: number) =>
      request<{ pvpMatchId: string }>(`/tournaments/${id}/matches/${round}/${matchIndex}/launch`, {
        method: "POST",
      }),
    create: (body: {
      title: string;
      description?: string;
      format?: "bo1" | "bo3" | "bo5";
      mode?: "quick_duel" | "best_of_five" | "team";
      maxParticipants?: 4 | 8 | 16;
      minLevel?: number;
      entryFeeCoins?: number;
      prizePoolCoins?: number;
      prizePoolShards?: number;
    }) =>
      request<{ tournament: any }>("/tournaments", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    start: (id: string) =>
      request<{ tournament: any }>(`/tournaments/${id}/start`, { method: "POST" }),
    cancel: (id: string) =>
      request<{ tournament: any }>(`/tournaments/${id}/cancel`, { method: "POST" }),
  },

  clubs: {
    list: (search?: string) =>
      request<{ clubs: any[] }>(`/clubs${search ? `?search=${encodeURIComponent(search)}` : ""}`),
    me: () => request<{ club: any | null }>("/clubs/me"),
    create: (body: { name: string; tag: string; description?: string; emblemColor?: string; isPublic?: boolean }) =>
      request<{ club: any }>("/clubs", { method: "POST", body: JSON.stringify(body) }),
    join: (clubId: string, inviteCode?: string) =>
      request<{ club: any }>(`/clubs/${clubId}/join`, {
        method: "POST",
        body: JSON.stringify({ inviteCode }),
      }),
    leave: () => request<{ ok: boolean }>("/clubs/leave", { method: "POST" }),
    setRole: (clubId: string, targetUserId: string, role: "moderator" | "member") =>
      request<{ club: any }>(`/clubs/${clubId}/role/${targetUserId}`, {
        method: "POST",
        body: JSON.stringify({ role }),
      }),
    kick: (clubId: string, targetUserId: string) =>
      request<{ club: any }>(`/clubs/${clubId}/kick/${targetUserId}`, { method: "POST" }),
  },

  draftEvents: {
    list: () => request<{ events: any[] }>("/draft-events"),
    enter: (id: string) =>
      request<{ event: any; draftedCards: any[]; user: UserProfile }>(`/draft-events/${id}/enter`, {
        method: "POST",
      }),
    claim: (id: string) =>
      request<{ event: any; user: UserProfile; rewardCoins: number; rewardShards: number }>(
        `/draft-events/${id}/claim`,
        { method: "POST" }
      ),
    create: (body: any) =>
      request<{ event: any }>("/draft-events", { method: "POST", body: JSON.stringify(body) }),
    end: (id: string) => request<{ event: any }>(`/draft-events/${id}/end`, { method: "POST" }),
  },

  collectionGoals: {
    list: () =>
      request<{
        goals: {
          id: string;
          title: string;
          description: string;
          category: "milestone" | "rarity" | "series";
          progress: number;
          target: number;
          completed: boolean;
          claimed: boolean;
          rewardCoins: number;
          rewardShards: number;
          badge?: string;
        }[];
        totalOwned: number;
        totalCatalog: number;
        wishlistCount: number;
      }>("/collection-goals"),
    claim: (goalId: string) =>
      request<{ goal: any; user: UserProfile }>(`/collection-goals/${goalId}/claim`, {
        method: "POST",
      }),
  },

  showcase: {
    get: (userId: string) => request<{ showcase: any }>(`/users/showcase/${userId}`),
    update: (body: { profilePublic?: boolean; pinnedCardIds?: string[] }) =>
      request<{ user: UserProfile }>("/users/showcase", {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
  },

  analytics: {
    overview: (days = 30) => request<any>(`/analytics/overview?days=${days}`),
    simulateEconomy: (body: {
      dailyRewardGold: number;
      contractRewardGold: number;
      packPrice: number;
      epicRatePct: number;
      pityThreshold: number;
      upgradeBaseCost: number;
      avgMatchesPerDay: number;
      avgWinGold: number;
    }) =>
      request<{ simulated: boolean; liveBaseline: any; projection: any }>(
        "/analytics/simulate-economy",
        { method: "POST", body: JSON.stringify(body) }
      ),
  },

  stories: {
    list: () => request<{ stories: StoryChapter[] }>("/stories"),
    complete: (storyId: string) =>
      request<{
        firstClear: boolean;
        rewardCoins: number;
        rewardExp: number;
        user: UserProfile;
      }>(`/stories/${storyId}/complete`, { method: "POST" }),
  },

  dialogue: {
    list: () =>
      request<{ templates: DialogueTemplateItem[] }>("/dialogue"),
    personalities: () =>
      request<{ personalities: PersonalityItem[] }>("/dialogue/personalities"),
  },

  dailyContracts: {
    getToday: () =>
      request<{ assignment: DailyContractsAssignment }>("/daily-contracts"),
    history: (limit = 14) =>
      request<{ history: DailyContractHistoryEntry[] }>(
        `/daily-contracts/history?limit=${limit}`
      ),
    claimContract: (contractId: string) =>
      request<{
        assignment: DailyContractsAssignment;
        user: UserProfile;
        reward: { gold: number; exp: number };
      }>(`/daily-contracts/${contractId}/claim`, { method: "POST" }),
    claimBonus: () =>
      request<{
        assignment: DailyContractsAssignment;
        user: UserProfile;
        reward: { gold: number; exp: number };
      }>("/daily-contracts/bonus/claim", { method: "POST" }),
  },

  seasons: {
    list: () => request<{ seasons: SeasonData[] }>("/seasons"),
    get: (id: string) => request<{ season: SeasonData }>(`/seasons/${id}`),
    claim: (seasonId: string, rewardId: string) => request<{ claimed: boolean; user: UserProfile }>(`/seasons/${seasonId}/rewards/${rewardId}/claim`, { method: "POST" }),
    adminList: () => request<{ seasons: SeasonData[] }>("/seasons/admin/manage/list"),
    adminBots: () => request<{ bots: { id: string; name: string; title: string; difficulty: string; avatarUrl: string; kind?: string; bannerUrl?: string; bio?: string }[] }>("/seasons/admin/manage/bots"),
    create: (body: Record<string, unknown>) => request<{ season: SeasonData }>("/seasons/admin/manage", { method: "POST", body: JSON.stringify(body) }),
    update: (id: string, body: Record<string, unknown>) => request<{ season: SeasonData }>(`/seasons/admin/manage/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    archive: (id: string) => request<{ archived: boolean }>(`/seasons/admin/manage/${id}`, { method: "DELETE" }),
    end: (id: string) => request<{ seasonEnded: boolean }>(`/seasons/admin/manage/${id}/end`, { method: "POST" }),
  },

  admin: {
    calculateStats: (payload: {
      rating?: number | null;
      measurements?: string | null;
      cupSize?: string | null;
      tattoos?: string | boolean | null;
      piercings?: string | boolean | null;
      totalScenes: number;
      sceneCorpus: string[];
      tags?: string[];
      classificationSource?: string;
      fetchFailed?: boolean;
      previousNasty?: number;
    }) =>
      request<{
        attributes: PerformerAttributes;
        overall: number;
        rarity: Rarity;
        price: number;
        nastyBreakdown: NastyResult;
        cardType?: CardType;
        classification?: CardClassification;
      }>("/admin/calculate-stats", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    createCard: (card: Omit<Performer, "id">) =>
      request<{ card: Performer }>("/admin/cards", {
        method: "POST",
        body: JSON.stringify(card),
      }),
    updateCard: (id: string, card: Partial<Performer>) =>
      request<{ card: Performer }>(`/admin/cards/${id}`, {
        method: "PATCH",
        body: JSON.stringify(card),
      }),
    bulkAdjustCardPrices: (payload: { operation: "increase" | "decrease"; mode: "fixed" | "percent"; amount: number; rarity?: Rarity; minOverall?: number; maxOverall?: number; rounding?: "nearest" | "up" | "down" }) =>
      request<{ matched: number; modified: number; preview: { id: string; oldPrice: number; newPrice: number }[] }>("/admin/cards/bulk-price", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    getRarityPrices: () =>
      request<{ prices: Record<Rarity, number> }>("/admin/cards/rarity-prices"),
    updateRarityPrices: (payload: Record<Rarity, number> & { applyToExisting?: boolean }) =>
      request<{ prices: Record<Rarity, number>; modified: number }>("/admin/cards/rarity-prices", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    getPricingConfig: () =>
      request<{
        prices: Record<Rarity, number>;
        formula: {
          ovrReference: number;
          ovrExponent: number;
          ovrMinMult: number;
          ovrMaxMult: number;
          maxStatWeight: number;
          top2Weight: number;
          specRatePerPoint: number;
          maxSpecPremium: number;
          minPrice: number;
        };
      }>("/admin/cards/pricing-config"),
    updatePricingConfig: (payload: {
      prices: Record<Rarity, number>;
      formula: {
        ovrReference: number;
        ovrExponent: number;
        ovrMinMult: number;
        ovrMaxMult: number;
        maxStatWeight: number;
        top2Weight: number;
        specRatePerPoint: number;
        maxSpecPremium: number;
        minPrice: number;
      };
      applyMode?: "none" | "rarity_base" | "formula";
    }) =>
      request<{
        prices: Record<Rarity, number>;
        formula: {
          ovrReference: number;
          ovrExponent: number;
          ovrMinMult: number;
          ovrMaxMult: number;
          maxStatWeight: number;
          top2Weight: number;
          specRatePerPoint: number;
          maxSpecPremium: number;
          minPrice: number;
        };
        modified: number;
      }>("/admin/cards/pricing-config", {
        method: "PUT",
        body: JSON.stringify(payload),
      }),
    deleteCard: (id: string) =>
      request<{ deleted: boolean }>(`/admin/cards/${id}`, {
        method: "DELETE",
      }),
    generateBotDeck: (payload: { targetOvr: number; cardCount: number; rarities?: Rarity[]; minOvr?: number; maxOvr?: number }) =>
      request<{ deckCardIds: string[]; cards: { id: string; name: string; overall: number; rarity: Rarity }[]; averageOvr: number; difference: number }>("/admin/bots/generate-deck", { method: "POST", body: JSON.stringify(payload) }),
    createBot: (bot: Omit<BotOpponent, "id">) =>
      request<{ bot: BotOpponent }>("/admin/bots", {
        method: "POST",
        body: JSON.stringify(bot),
      }),
    updateBot: (id: string, bot: Partial<Omit<BotOpponent, "id">>) =>
      request<{ bot: BotOpponent }>(`/admin/bots/${id}`, { method: "PATCH", body: JSON.stringify(bot) }),
    deleteBot: (id: string) =>
      request<{ deleted: boolean }>(`/admin/bots/${id}`, {
        method: "DELETE",
      }),
    listStories: () => request<{ stories: StoryChapter[] }>("/admin/stories"),
    createStory: (story: Record<string, unknown>) =>
      request<{ story: StoryChapter }>("/admin/stories", {
        method: "POST",
        body: JSON.stringify(story),
      }),
    updateStory: (id: string, story: Record<string, unknown>) =>
      request<{ story: StoryChapter }>(`/admin/stories/${id}`, {
        method: "PATCH",
        body: JSON.stringify(story),
      }),
    deleteStory: (id: string) =>
      request<{ deleted: boolean }>(`/admin/stories/${id}`, {
        method: "DELETE",
      }),
    createDialogue: (tpl: Omit<DialogueTemplateItem, "id">) =>
      request<{ template: DialogueTemplateItem }>("/admin/dialogue", {
        method: "POST",
        body: JSON.stringify(tpl),
      }),
    updateDialogue: (id: string, tpl: Partial<Omit<DialogueTemplateItem, "id">>) =>
      request<{ template: DialogueTemplateItem }>(`/admin/dialogue/${id}`, {
        method: "PATCH",
        body: JSON.stringify(tpl),
      }),
    deleteDialogue: (id: string) =>
      request<{ deleted: boolean }>(`/admin/dialogue/${id}`, {
        method: "DELETE",
      }),
    createFetish: (body: { name: string; description: string }) =>
      request<{ fetish: FetishItem }>("/admin/fetishes", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updateFetish: (id: string, body: { name?: string; description?: string }) =>
      request<{ fetish: FetishItem }>(`/admin/fetishes/${id}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    deleteFetish: (id: string) =>
      request<{ deleted: boolean }>(`/admin/fetishes/${id}`, {
        method: "DELETE",
      }),
    createPersonality: (body: { name: string; description: string }) =>
      request<{ personality: PersonalityItem }>("/admin/personalities", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    updatePersonality: (id: string, body: { name?: string; description?: string }) =>
      request<{ personality: PersonalityItem }>(`/admin/personalities/${id}`, {
        method: "PATCH", body: JSON.stringify(body),
      }),
    deletePersonality: (id: string) =>
      request<{ deleted: boolean }>(`/admin/personalities/${id}`, {
        method: "DELETE",
      }),
    listAvatars: () => request<{ avatars: AvatarItem[] }>("/admin/avatars"),
    createAvatar: (body: Omit<AvatarItem, "id">) => request<{ avatar: AvatarItem }>("/admin/avatars", { method: "POST", body: JSON.stringify(body) }),
    updateAvatar: (id: string, body: Partial<Omit<AvatarItem, "id">>) => request<{ avatar: AvatarItem }>(`/admin/avatars/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    deleteAvatar: (id: string) => request<{ deleted: boolean }>(`/admin/avatars/${id}`, { method: "DELETE" }),
    uploadMedia: async (file: File, kind: "image" | "audio" | "video") => {
      const token = getAuthToken();
      const res = await fetch(`${API_BASE}/admin/media/upload`, {
        method: "POST",
        headers: {
          "Content-Type": "application/octet-stream",
          "X-Media-Kind": kind,
          "X-File-Name": encodeURIComponent(file.name),
          "X-File-Content-Type": file.type || "application/octet-stream",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: file,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || `Media upload failed (${res.status})`);
      return normalizeMediaPayload(data.media) as { url: string; key?: string; fileId: string; fileName: string; contentType: string; size: number; kind: string };
    },
    tpdbStatus: () => request<{ configured: boolean }>("/admin/tpdb/status"),
    tpdbSearchPerformers: (q: string, overrideToken?: string) =>
      request<{ data?: unknown[] }>(`/admin/tpdb/performers?q=${encodeURIComponent(q)}&per_page=10`, {
        headers: overrideToken?.trim() ? { "X-TPDB-Token": overrideToken.trim() } : {},
      }),
    tpdbGetPerformer: (id: string | number, overrideToken?: string) =>
      request<{ data?: unknown }>(`/admin/tpdb/performers/${encodeURIComponent(String(id))}`, {
        headers: overrideToken?.trim() ? { "X-TPDB-Token": overrideToken.trim() } : {},
      }),
    tpdbSearchScenes: (q: string, page = 1, overrideToken?: string) =>
      request<{ data?: unknown[]; meta?: { total?: number; last_page?: number } }>(
        `/admin/tpdb/scenes?q=${encodeURIComponent(q)}&per_page=25&page=${page}`,
        { headers: overrideToken?.trim() ? { "X-TPDB-Token": overrideToken.trim() } : {} }
      ),
    tpdbRequest: (method: "GET" | "POST", path: string, body?: unknown, overrideToken?: string) =>
      request<{ status: number; ok: boolean; statusText: string; data: unknown }>("/admin/tpdb/request", {
        method: "POST",
        headers: overrideToken?.trim() ? { "X-TPDB-Token": overrideToken.trim() } : {},
        body: JSON.stringify({ method, path, body }),
      }),
    listPacks: () => request<{ packs: PackItem[] }>("/admin/packs"),
    createPack: (body: Omit<PackItem, "id" | "owned" | "quantity">) => request<{ pack: PackItem }>("/admin/packs", { method: "POST", body: JSON.stringify(body) }),
    updatePack: (id: string, body: Partial<Omit<PackItem, "id" | "owned" | "quantity">>) => request<{ pack: PackItem }>(`/admin/packs/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
    deletePack: (id: string) => request<{ deleted: boolean }>(`/admin/packs/${id}`, { method: "DELETE" }),
    listAssets: () =>
      request<{
        b2Files: Array<{
          fileId: string;
          fileName: string;
          contentType: string;
          contentLength: number;
          uploadTimestamp: number;
          mediaKind: "image" | "video" | "audio" | "other";
          url: string;
          inUse: boolean;
        }>;
        b2Error: string | null;
        usedAssets: Array<{
          url: string;
          source: string;
          entityName: string;
          entityId: string;
          field: string;
          mediaKind: "image" | "video" | "audio" | "other";
          isBackblaze: boolean;
          b2Key: string | null;
        }>;
      }>("/admin/assets"),
    deleteB2Asset: (fileName: string, fileId: string) =>
      request<{ deleted: boolean }>("/admin/assets/b2", {
        method: "DELETE",
        body: JSON.stringify({ fileName, fileId }),
      }),
  },

  streetSiege: {
    getProgress: () =>
      request<{
        progress: {
          highestLevelUnlocked: number;
          completedLevels: number[];
          highestWaveByLevel: Record<string, number>;
          territoriesOwned: string[];
          totalWins: number;
          totalMatches: number;
          totalEnemiesDefeated: number;
        };
        recentMatches: Array<{
          id: string;
          level: number;
          territoryId: string;
          status: "victory" | "defeat";
          highestWaveReached: number;
          frontIntegrity: number;
          enemiesDefeated: number;
          rewardCoins: number;
          rewardExp: number;
          completedAt: string;
        }>;
      }>("/street-siege/progress"),
    start: (level: number, cardIds: string[]) =>
      request<{ matchId: string; level: number; territoryId: string }>("/street-siege/start", {
        method: "POST",
        body: JSON.stringify({ level, cardIds }),
      }),
    complete: (body: {
      matchId: string;
      outcome: "victory" | "defeat";
      highestWaveReached: number;
      frontIntegrity: number;
      enemiesDefeated: number;
      deployedCardIds: string[];
    }) =>
      request<{
        user: UserProfile;
        progress: {
          highestLevelUnlocked: number;
          completedLevels: number[];
          highestWaveByLevel: Record<string, number>;
          territoriesOwned: string[];
          totalWins: number;
          totalMatches: number;
          totalEnemiesDefeated: number;
        };
        rewardCoins: number;
        rewardExp: number;
        outcome: "victory" | "defeat";
      }>("/street-siege/complete", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },

  gang: {
    getStages: () =>
      request<{
        stages: import("../gang/types").GangStageDef[];
        enemies: import("../gang/types").GangEnemyDef[];
      }>("/gang/stages"),
    getProgress: () =>
      request<{ progress: import("../gang/types").GangProgressData }>("/gang/progress"),
    getDeck: () =>
      request<{
        cards: import("../gang/types").GangDeckCard[];
        enemies: import("../gang/types").GangEnemyDef[];
        abilities: Record<string, { id: string; name: string; description: string; energyCost: number; cooldown: number }>;
      }>("/gang/deck"),
    startMatch: (stageId: string, deckCardIds: string[]) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>("/gang/matches/start", {
        method: "POST",
        body: JSON.stringify({ stageId, deckCardIds }),
      }),
    getMatch: (matchId: string) =>
      request<{ match: import("../gang/types").GangMatchSnapshot; user?: UserProfile }>(
        `/gang/matches/${matchId}`
      ),
    deploy: (matchId: string, body: { cardId: string; lane: number; col: number; actionKey?: string }) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/deploy`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    activateAbility: (matchId: string, body: { unitId: string; actionKey?: string }) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/ability`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    pause: (matchId: string) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/pause`, {
        method: "POST",
      }),
    resume: (matchId: string) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/resume`, {
        method: "POST",
      }),
    setSpeed: (matchId: string, speed: 1 | 2) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/speed`, {
        method: "POST",
        body: JSON.stringify({ speed }),
      }),
    abandon: (matchId: string) =>
      request<{ match: import("../gang/types").GangMatchSnapshot }>(`/gang/matches/${matchId}/abandon`, {
        method: "POST",
      }),
    getOutcomeStory: (matchId: string) =>
      request<{ story: import("../gang/types").GangOutcomeStory | null }>(`/gang/matches/${matchId}/story`),
    adminListStories: () =>
      request<{ stories: import("../gang/types").GangOutcomeStory[] }>("/gang/admin/stories"),
    adminSaveStory: (storyId: string, body: Omit<import("../gang/types").GangOutcomeStory, "storyId">) =>
      request<{ story: import("../gang/types").GangOutcomeStory }>(`/gang/admin/stories/${storyId}`, {
        method: "PUT", body: JSON.stringify(body),
      }),
    adminDeleteStory: (storyId: string) =>
      request<{ deleted: boolean }>(`/gang/admin/stories/${storyId}`, { method: "DELETE" }),
    adminOverview: () =>
      request<{
        stages: import("../gang/types").GangStageDef[];
        enemies: import("../gang/types").GangEnemyDef[];
        cardConfigs: (import("../gang/types").GangDeckCard & { movementBehavior?: string })[];
        abilities: Record<string, { id: string; name: string; description: string; energyCost: number; cooldown: number }>;
      }>("/gang/admin/overview"),
    adminSaveStage: (stageId: string, body: Partial<import("../gang/types").GangStageDef>) =>
      request<{ stage: import("../gang/types").GangStageDef }>(`/gang/admin/stages/${stageId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    adminSaveEnemy: (enemyId: string, body: Partial<import("../gang/types").GangEnemyDef>) =>
      request<{ enemy: import("../gang/types").GangEnemyDef }>(`/gang/admin/enemies/${enemyId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
    adminSaveCardConfig: (cardId: string, body: Record<string, unknown>) =>
      request<{ config: unknown }>(`/gang/admin/cards/${cardId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      }),
  },

  progression: {
    getSummary: () =>
      request<{
        user: UserProfile;
        progression: {
          expPerLevel: number;
          expIntoLevel: number;
          expForNextLevel: number;
          nextLevelTotalExp: number;
          nextLevelExpRemaining: number;
          maxCardLevel: number;
          unlockedBotRanks: string[];
          highestBotRank: string;
          unlockedRarities: string[];
          highestRarity: string;
        };
        energyBundles: { id: string; energy: number; goldCost: number; enabled: boolean }[];
        botRanks: { rankId: string; name: string; requiredLevel: number; description: string; difficulties: string[]; botIds: string[]; enabled: boolean }[];
        rarityUnlocks: { rarity: string; requiredLevel: number; marketAvailable: boolean; enabled: boolean }[];
        levelMilestoneRewards: { id: string; level: number; type: "gold" | "card" | "avatar"; quantity: number; enabled: boolean; cardName?: string; avatarName?: string; imageUrl?: string }[];
        activityCosts: Record<string, number>;
        offlinePracticeFree: boolean;
        upgradeThresholds: { accountLevel: number; maxCardLevel: number }[];
      }>("/progression/summary"),
    buyEnergy: (bundleId: string, idempotencyKey?: string) =>
      request<{ user: UserProfile; purchasedEnergy: number; goldSpent: number }>("/progression/energy/buy", {
        method: "POST",
        body: JSON.stringify({ bundleId, idempotencyKey }),
      }),
    upgradeCard: (cardId: string, idempotencyKey?: string) =>
      request<{
        user: UserProfile;
        cardId: string;
        cardLevel: number;
        maxCardLevel: number;
        goldSpent: number;
        shardSpent?: number;
        nextUpgradeCost: number | null;
        unlockedSceneIds: string[];
        newlyUnlockedScenes: { sceneId: string; name: string; category: string; assetUrl: string }[];
      }>("/progression/cards/upgrade", {
        method: "POST",
        body: JSON.stringify({ cardId, idempotencyKey }),
      }),
    getScenes: () =>
      request<{
        characters: {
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
        }[];
      }>("/progression/scenes"),
    adminGetConfig: () => request<{ config: Record<string, any> }>("/progression/admin/config"),
    adminSaveConfig: (config: Record<string, any>) =>
      request<{ config: Record<string, any> }>("/progression/admin/config", {
        method: "PUT",
        body: JSON.stringify(config),
      }),
  },

  exchange: {
    myInstances: () =>
      request<{
        instances: {
          id: string;
          instanceId: string;
          cardId: string;
          card: Performer;
          rarity: string;
          edition: string;
          serialNumber: number | null;
          maxSupply: number | null;
          cardLevel: number;
          stars: number;
          acquisitionSource: string;
          acquisitionCost: number;
          acquiredAt: string;
          tradable: boolean;
          tradableInMarketplace: boolean;
          tradableInAuction: boolean;
          giftable: boolean;
          status: "owned" | "listed" | "in_auction" | "frozen";
          listingId: string | null;
          auctionId: string | null;
          estimatedMarketValue: number | null;
          lastSalePrice: number | null;
        }[];
        portfolio: {
          totalInstances: number;
          totalEstimatedValue: number;
          totalAcquisitionCost: number;
          limitedEditionsCount: number;
          listedCount: number;
          inAuctionCount: number;
        };
      }>("/exchange/my-instances"),
    searchPlayers: (q: string) =>
      request<{ players: { id: string; username: string; level: number; rating: number }[] }>(
        `/exchange/players/search?q=${encodeURIComponent(q)}`
      ),
    listings: (params?: {
      q?: string;
      rarity?: string;
      edition?: string;
      cardType?: string;
      minPrice?: number;
      maxPrice?: number;
      minLevel?: number;
      sort?: string;
      page?: number;
    }) => {
      const qs = new URLSearchParams();
      if (params?.q) qs.set("q", params.q);
      if (params?.rarity) qs.set("rarity", params.rarity);
      if (params?.edition) qs.set("edition", params.edition);
      if (params?.cardType) qs.set("cardType", params.cardType);
      if (params?.minPrice) qs.set("minPrice", String(params.minPrice));
      if (params?.maxPrice) qs.set("maxPrice", String(params.maxPrice));
      if (params?.minLevel) qs.set("minLevel", String(params.minLevel));
      if (params?.sort) qs.set("sort", params.sort);
      if (params?.page) qs.set("page", String(params.page));
      return request<{
        page: number;
        total: number;
        totalPages: number;
        listings: {
          id: string;
          instanceId: string;
          cardId: string;
          card: Performer;
          sellerId: string;
          sellerUsername: string;
          price: number;
          rarity: string;
          edition: string;
          serialNumber: number | null;
          maxSupply: number | null;
          cardLevel: number;
          stars: number;
          expiresAt: string;
          createdAt: string;
        }[];
      }>(`/exchange/listings?${qs.toString()}`);
    },
    createListing: (body: { cardInstanceId: string; price: number; durationHours: number }) =>
      request<{ listingId: string }>("/exchange/listings", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    buyListing: (id: string, idempotencyKey?: string) =>
      request<{ user: UserProfile; txId: string; instanceId: string; pricePaid: number; fee: number }>(
        `/exchange/listings/${id}/buy`,
        { method: "POST", body: JSON.stringify({ idempotencyKey }) }
      ),
    cancelListing: (id: string) =>
      request<{ cancelled: boolean }>(`/exchange/listings/${id}/cancel`, { method: "POST" }),

    auctions: (params?: { rarity?: string; edition?: string; page?: number }) => {
      const qs = new URLSearchParams();
      if (params?.rarity) qs.set("rarity", params.rarity);
      if (params?.edition) qs.set("edition", params.edition);
      if (params?.page) qs.set("page", String(params.page));
      return request<{
        page: number;
        total: number;
        totalPages: number;
        auctions: {
          id: string;
          instanceId: string;
          cardId: string;
          card: Performer;
          sellerId: string;
          sellerUsername: string;
          startingBid: number;
          hasReserve: boolean;
          buyNowPrice: number | null;
          minBidIncrement: number;
          currentBid: number;
          highestBidderId: string | null;
          highestBidderUsername: string | null;
          bidCount: number;
          uniqueBiddersCount: number;
          rarity: string;
          edition: string;
          serialNumber: number | null;
          maxSupply: number | null;
          cardLevel: number;
          stars: number;
          endsAt: string;
        }[];
      }>(`/exchange/auctions?${qs.toString()}`);
    },
    getAuction: (id: string) =>
      request<{
        auction: any;
        bids: { id: string; bidderUsername: string; amount: number; isBuyNow: boolean; createdAt: string }[];
      }>(`/exchange/auctions/${id}`),
    createAuction: (body: {
      cardInstanceId: string;
      startingBid: number;
      reservePrice?: number | null;
      buyNowPrice?: number | null;
      durationHours: number;
      minBidIncrement?: number;
    }) =>
      request<{ auctionId: string; user: UserProfile }>("/exchange/auctions", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    bidAuction: (id: string, amount: number, idempotencyKey?: string) =>
      request<{ user: UserProfile; currentBid: number; endsAt: string }>(
        `/exchange/auctions/${id}/bid`,
        { method: "POST", body: JSON.stringify({ amount, idempotencyKey }) }
      ),
    buyNowAuction: (id: string, idempotencyKey?: string) =>
      request<{ user: UserProfile; txId: string }>(`/exchange/auctions/${id}/buy-now`, {
        method: "POST",
        body: JSON.stringify({ idempotencyKey }),
      }),
    cancelAuction: (id: string) =>
      request<{ cancelled: boolean }>(`/exchange/auctions/${id}/cancel`, { method: "POST" }),

    sendGift: (body: { cardInstanceId: string; recipientId: string; message?: string; idempotencyKey?: string }) =>
      request<{ user: UserProfile; txId: string; recipientUsername: string; instanceId: string }>(
        "/exchange/gifts",
        { method: "POST", body: JSON.stringify(body) }
      ),

    cardMarket: (cardId: string, range: "24h" | "7d" | "30d" | "90d" | "1y" | "all" = "30d") =>
      request<{
        card: Performer;
        profile: {
          cardId: string;
          estimatedMarketValue: number | null;
          valuationConfidence: "high" | "medium" | "low" | "insufficient";
          lastSalePrice: number | null;
          previousSalePrice: number | null;
          averageSalePrice: number | null;
          avg24h: number | null;
          avg7d: number | null;
          avg30d: number | null;
          change24hPct: number | null;
          change7dPct: number | null;
          change30dPct: number | null;
          allTimeHigh: number | null;
          allTimeLow: number | null;
          totalSales: number;
          totalVolume: number;
          activeListingsCount: number;
          lowestListing: number | null;
          highestListing: number | null;
          uniqueOwners: number;
          totalCopies: number;
          availableCopies: number;
        };
        chart: {
          date: string;
          avgPrice: number;
          minPrice: number;
          maxPrice: number;
          lastPrice: number;
          salesCount: number;
          volume: number;
        }[];
        recentTransactions: {
          txId: string;
          instanceId: string;
          edition: string;
          txType: string;
          sellerUsername: string;
          buyerUsername: string;
          goldAmount: number;
          marketplaceFee: number;
          countsTowardMarketPrice: boolean;
          createdAt: string;
        }[];
        activeListings: {
          id: string;
          instanceId: string;
          sellerUsername: string;
          price: number;
          edition: string;
          cardLevel: number;
          stars: number;
          expiresAt: string;
        }[];
        activeAuctions: {
          id: string;
          instanceId: string;
          sellerUsername: string;
          currentBid: number;
          startingBid: number;
          buyNowPrice: number | null;
          bidCount: number;
          endsAt: string;
        }[];
        editionSupply: {
          edition: string;
          totalCopies: number;
          listedCount: number;
          auctionCount: number;
        }[];
      }>(`/exchange/cards/${cardId}/market?range=${range}`),

    releases: () =>
      request<{
        releases: {
          id: string;
          title: string;
          cardId: string;
          card: Performer;
          editionName: string;
          rarity: string;
          editionArtworkUrl: string;
          totalSupply: number;
          claimedCount: number;
          remainingSupply: number;
          serialNumbering: boolean;
          releaseAt: string;
          endAt: string | null;
          earlyAccessEnabled: boolean;
          releasePrice: number;
          maxPerPlayer: number;
          acquisitionMethod: string;
          status: string;
        }[];
      }>("/exchange/releases"),
    claimRelease: (id: string) =>
      request<{ user: UserProfile; instanceId: string; serialNumber: number | null; totalSupply: number }>(
        `/exchange/releases/${id}/claim`,
        { method: "POST" }
      ),

    adminOverview: () => request<{ overview: any }>("/exchange/admin/overview"),
    adminGetConfig: () => request<{ config: Record<string, any> }>("/exchange/admin/config"),
    adminSaveConfig: (cfg: Record<string, any>) =>
      request<{ config: Record<string, any> }>("/exchange/admin/config", {
        method: "PUT",
        body: JSON.stringify(cfg),
      }),
    adminReleases: () => request<{ releases: any[] }>("/exchange/admin/releases"),
    adminCreateRelease: (body: Record<string, any>) =>
      request<{ release: any }>("/exchange/admin/releases", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    adminUpdateRelease: (id: string, status: "active" | "paused" | "cancelled") =>
      request<{ release: any }>(`/exchange/admin/releases/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ status }),
      }),
    adminGrantCard: (body: { userId: string; cardId: string; edition?: string; tradable?: boolean }) =>
      request<{ instanceId: string }>("/exchange/admin/grant", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    adminFreezeInstance: (instanceId: string, freeze: boolean, reason?: string) =>
      request<{ instanceId: string; status: string }>(`/exchange/admin/instances/${instanceId}/freeze`, {
        method: "POST",
        body: JSON.stringify({ freeze, reason }),
      }),
    adminTransactions: (params?: { txType?: string; q?: string }) => {
      const qs = new URLSearchParams();
      if (params?.txType) qs.set("txType", params.txType);
      if (params?.q) qs.set("q", params.q);
      return request<{ transactions: any[] }>(`/exchange/admin/transactions?${qs.toString()}`);
    },
  },
};
