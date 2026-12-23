export type Rarity = "Common" | "Rare" | "Epic" | "Legendary";

export type CardType = "MILF" | "BRAT" | "SLUT" | "CUMSLUT" | "UNCLASSIFIED";

export interface CardClassification {
  source?: string;
  matchedTags?: string[];
  classifiedAt?: string;
  scores?: Record<"MILF" | "BRAT" | "SLUT", number>;
}

export interface PerformerAttributes {
  face: number;
  ass: number;
  kink: number;
  breasts: number;
  nasty: number;
  pop: number;
}

export interface PerformerBio {
  tpdbId?: string;
  nationality?: string;
  eyeColor?: string;
  hairColor?: string;
  height?: string;
  measurements?: string;
  cupSize?: string;
  tattoos?: string;
  piercings?: string;
  traits?: string[];
}

export type SpecialAbilityCategory =
  | "power_strike"
  | "critical_strike"
  | "stat_disruption"
  | "comeback"
  | "shield_breaker";

export interface CardSpecialAbility {
  enabled: boolean;
  name: string;
  description: string;
  category: SpecialAbilityCategory;
  powerRequired: number;
  bonusDamage: number;
  critChancePct?: number;
  critMultiplier?: number;
  statDebuffAmount?: number;
  comebackHpThreshold?: number;
  shieldBypassPct?: number;
  cooldownRounds?: number;
}

export interface Performer {
  id: string;
  name: string;
  series: string;
  year: number;
  countryCode: string;
  rarity: Rarity;
  cardType?: CardType;
  classification?: CardClassification;
  overall: number;
  stars?: number;
  cardLevel?: number;
  maxCardLevel?: number;
  nextUpgradeCost?: number | null;
  unlockedSceneIds?: string[];
  hp?: number;
  hearts: number;
  maxHearts: number;
  price: number;
  attributes: PerformerAttributes;
  portraitUrl: string;
  levelPortraits?: { level: number; imageUrl: string }[];
  winVideoUrl?: string;
  loseVideoUrl?: string;
  winVideoUrls?: string[];
  loseVideoUrls?: string[];
  bio?: PerformerBio;
  limitedOnly?: boolean;
  specialAbility?: CardSpecialAbility;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: "player" | "admin";
  coins: number;
  reservedCoins?: number;
  exp: number;
  level: number;
  xpPct: number;
  energy?: number;
  maxEnergy?: number;
  nextRegenInSeconds?: number;
  gems: number;
  shards?: number;
  packPityCounter?: number;
  dailyStreak?: number;
  winStreak?: number;
  bestWinStreak?: number;
  lastDailyClaimDate?: string;
  streakFreezeUsedDate?: string;
  wishlistCardIds?: string[];
  stats: {
    wins: number;
    losses: number;
    battlesPlayed: number;
  };
  selectedFetish?: string;
  avatarId?: string | null;
  onboardingCompleted?: boolean;
  relationshipSlots?: { slot: number; cardId?: string | null; role: string }[];
  completedStoryIds: string[];
}

export interface FetishItem {
  id: string;
  name: string;
  description: string;
}

export interface PersonalityItem {
  id: string;
  name: string;
  description: string;
}

export interface BotOpponent {
  id: string;
  kind?: "bot" | "villain";
  bannerUrl?: string;
  bio?: string;
  name: string;
  title: string;
  avatarUrl: string;
  difficulty: string;
  personality: string;
  preferredAttribute: keyof PerformerAttributes;
  deckCardIds: string[];
  rewardCoins: number;
  rewardExp: number;
  maxStakeCoins?: number;
  dialogue: {
    intro: string;
    onWin: string;
    onLose: string;
  };
  winVideoUrl?: string;
  loseVideoUrl?: string;
}

export interface StoryChoice {
  label: string;
  nextNodeId: string;
  fetish?: string; // "any" is common; otherwise visible only to matching player preference
}

export interface StoryNode {
  id: string;
  type?: "dialogue" | "battle" | "end";
  speaker: string;
  mood: string;
  text: string;
  sceneImageUrl?: string;
  speakerImageUrl?: string;
  speakerPosition?: "left" | "center" | "right";
  entranceAnimation?: "fade" | "slide-left" | "slide-right" | "none";
  autoNextNodeId?: string;
  battleBotId?: string;
  battleBot?: BotOpponent | null;
  choices: StoryChoice[];
}

export interface StorySpecialDialogue {
  fetish: string;
  personality: string;
  text: string;
}

export interface StoryChapter {
  id: string;
  chapterNumber: number;
  title: string;
  subtitle: string;
  thumbnailUrl?: string;
  backgroundUrl?: string;
  bot: BotOpponent | null;
  botId?: string;
  unlockLevel: number;
  rewardCoins: number;
  rewardExp: number;
  maxStakeCoins?: number;
  rewardCardId?: string | null;
  nodes: StoryNode[];
  specialDialogues?: StorySpecialDialogue[];
  activeSpecialDialogue?: string;
  completed?: boolean;
  published?: boolean;
}

export interface DialogueTemplateItem {
  id: string;
  trigger:
    | "match_start"
    | "round_win"
    | "round_loss"
    | "round_draw"
    | "card_destroyed"
    | "match_win"
    | "match_loss"
    | "end_story_win"
    | "end_story_loss";
  personality: string;
  attribute: "any" | keyof PerformerAttributes;
  fetish?: string;
  templateText: string;
}

export interface DailyReward {
  day: number;
  label: string;
  claimed: boolean;
  current?: boolean;
}

export interface ClubEvent {
  id: string;
  title: string;
  timeLeft: string;
  tag: string;
}

export interface LeaderboardEntry {
  rank: number;
  id?: string;
  player: string;
  level?: number;
  wins?: number;
  losses?: number;
  battlesPlayed?: number;
  avatarUrl?: string;
  rating: number;
  isSelf?: boolean;
}

export interface TransactionItem {
  id: string;
  type: "buy" | "sell" | "battle_reward" | "story_reward" | "initial_grant" | "season_reward" | "street_siege_reward" | "gang_reward" | "level_reward" | "energy_buy" | "energy_spend" | "card_upgrade" | "daily_contract_reward" | "daily_bonus_reward" | "pack_buy" | "avatar_buy";
  cardName: string;
  description?: string;
  amount: number;
  signedAmount?: number;
  timestamp: string;
}

export type ActiveScreen =
  | "dashboard"
  | "bento"
  | "shop"
  | "collection"
  | "profile"
  | "battle"
  | "gang"
  | "stories"
  | "season"
  | "admin";
