import { Performer, PerformerAttributes } from "../types/game";

export type BattleModeId =
  | "quick_duel"
  | "best_of_five"
  | "draft"
  | "team"
  | "survival";

export type AIDifficulty = "easy" | "normal" | "hard";

export type AttributeKey = keyof PerformerAttributes;

export const ATTRIBUTE_KEYS: AttributeKey[] = [
  "face",
  "ass",
  "kink",
  "breasts",
  "nasty",
  "pop",
];

export interface BattleModeInfo {
  id: BattleModeId;
  title: string;
  subtitle: string;
  description: string;
  minOwnedCards: number;
  baseWinCoins: number;
  roundsLabel: string;
}

export interface AIOpponentProfile {
  id: string;
  name: string;
  title: string;
  difficulty: AIDifficulty;
  initials: string;
  personality?: string;
  deck: Performer[];
}

export interface RoundRecord {
  roundNumber: number;
  attribute: AttributeKey;
  playerCard: Performer;
  aiCard: Performer;
  playerScore: number;
  aiScore: number;
  winner: "player" | "ai" | "draw";
}

export type MatchStatus =
  | "setup"
  | "drafting"
  | "playing"
  | "round_reveal"
  | "completed";

export type MatchOutcome = "victory" | "defeat" | "draw";

export interface TeamBonus {
  bonusPoints: number;
  reason: string;
}

export interface DraftState {
  pickIndex: number;
  totalPicks: number;
  playerOffers: Performer[];
  aiOffers: Performer[];
}

export interface BattleMatchState {
  matchId: string;
  mode: BattleModeId;
  difficulty: AIDifficulty;
  status: MatchStatus;
  opponent: AIOpponentProfile;

  // Player & AI decks / hands
  playerDeck: Performer[];
  aiDeck: Performer[];
  usedPlayerCardIds: string[];
  usedAiCardIds: string[];

  // Active round state
  currentRound: number;
  maxRounds: number;
  activePlayerCard: Performer | null;
  activeAiCard: Performer | null;
  forcedAttribute: AttributeKey | null; // Used in Team Battle

  // Scoring
  playerScore: number;
  aiScore: number;
  playerTeamBonus: TeamBonus;
  aiTeamBonus: TeamBonus;
  survivalStreak: number;

  history: RoundRecord[];
  draft: DraftState | null;
  outcome: MatchOutcome | null;
  coinsAwarded: number;
  rewardClaimed: boolean;
}
