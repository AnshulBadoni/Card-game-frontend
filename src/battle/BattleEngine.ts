import { Performer } from "../types/game";
import { chooseAICard, chooseAIDraftPick } from "./AIEngine";
import { createAIOpponent, shuffleCards } from "./AIOpponent";
import { calculateBattleReward } from "./RewardManager";
import {
  AIDifficulty,
  ATTRIBUTE_KEYS,
  AttributeKey,
  BattleMatchState,
  BattleModeId,
  BattleModeInfo,
  MatchOutcome,
  RoundRecord,
  TeamBonus,
} from "./types";

export const BATTLE_MODES: BattleModeInfo[] = [
  {
    id: "quick_duel",
    title: "Quick Duel",
    subtitle: "Classic Top Trumps",
    description:
      "You and the AI each draw a card. Pick an attribute — higher rating wins the round. Best of 5 rounds.",
    minOwnedCards: 1,
    baseWinCoins: 120,
    roundsLabel: "Best of 5",
  },
  {
    id: "best_of_five",
    title: "Best of Five",
    subtitle: "Multi-Round Deck Battle",
    description:
      "Choose a 5-card deck. Play one card per round without reuse and outscore the AI.",
    minOwnedCards: 5,
    baseWinCoins: 250,
    roundsLabel: "5 Rounds",
  },
  {
    id: "draft",
    title: "Draft Battle",
    subtitle: "Pick & Battle",
    description:
      "Draft 5 cards one pick at a time from live offers while the AI builds its own deck, then battle.",
    minOwnedCards: 0,
    baseWinCoins: 320,
    roundsLabel: "5 Picks + 5 Rounds",
  },
  {
    id: "team",
    title: "Team Battle",
    subtitle: "3-Card Synergy Competition",
    description:
      "Select 3 cards for a 3-round battle with randomized attributes. Matching series or rarity grants a team bonus.",
    minOwnedCards: 3,
    baseWinCoins: 280,
    roundsLabel: "3 Rounds",
  },
  {
    id: "survival",
    title: "Survival",
    subtitle: "Consecutive AI Challenges",
    description:
      "Start with one champion card and defeat escalating AI opponents. One loss ends the run.",
    minOwnedCards: 1,
    baseWinCoins: 90,
    roundsLabel: "Endless Streak",
  },
];

export function validateModeRequirements(
  mode: BattleModeId,
  ownedCards: Performer[],
  fullCatalog: Performer[]
): { ok: boolean; reason?: string } {
  const info = BATTLE_MODES.find((m) => m.id === mode);
  if (!info) return { ok: false, reason: "Unknown battle mode." };

  if (fullCatalog.length === 0) {
    return { ok: false, reason: "Card catalog is empty. Add cards in Admin first." };
  }
  if (ownedCards.length < info.minOwnedCards) {
    return {
      ok: false,
      reason: `Requires at least ${info.minOwnedCards} owned card${
        info.minOwnedCards === 1 ? "" : "s"
      } (you have ${ownedCards.length}). Visit the Shop or Admin to get more cards.`,
    };
  }
  return { ok: true };
}

export function compareAttribute(
  playerCard: Performer,
  aiCard: Performer,
  attribute: AttributeKey
): { playerScore: number; aiScore: number; winner: "player" | "ai" | "draw" } {
  const regularCounters: Record<string, string> = {
    MILF: "SLUT",
    SLUT: "BRAT",
    BRAT: "MILF",
  };
  const pType = playerCard.cardType;
  const aType = aiCard.cardType;
  const pAdv = Boolean(pType && aType && regularCounters[pType] === aType);
  const aAdv = Boolean(pType && aType && regularCounters[aType] === pType);

  const playerScore = playerCard.attributes[attribute] + (pAdv ? 1 : 0);
  const aiScore = aiCard.attributes[attribute] + (aAdv ? 1 : 0);
  if (playerScore > aiScore) return { playerScore, aiScore, winner: "player" };
  if (aiScore > playerScore) return { playerScore, aiScore, winner: "ai" };
  return { playerScore, aiScore, winner: "draw" };
}

export function computeTeamBonus(cards: Performer[]): TeamBonus {
  if (cards.length < 2) return { bonusPoints: 0, reason: "No team bonus" };

  const seriesCounts = new Map<string, number>();
  const rarityCounts = new Map<string, number>();
  const nationCounts = new Map<string, number>();
  const eyeCounts = new Map<string, number>();

  for (const c of cards) {
    seriesCounts.set(c.series, (seriesCounts.get(c.series) ?? 0) + 1);
    rarityCounts.set(c.rarity, (rarityCounts.get(c.rarity) ?? 0) + 1);
    if (c.bio?.nationality) {
      nationCounts.set(c.bio.nationality, (nationCounts.get(c.bio.nationality) ?? 0) + 1);
    }
    if (c.bio?.eyeColor) {
      eyeCounts.set(c.bio.eyeColor, (eyeCounts.get(c.bio.eyeColor) ?? 0) + 1);
    }
  }

  let bonus = 0;
  const reasons: string[] = [];

  for (const [series, count] of seriesCounts.entries()) {
    if (count >= 2) {
      const pts = (count - 1) * 4;
      bonus += pts;
      reasons.push(`${series} ×${count} (+${pts})`);
    }
  }
  for (const [rarity, count] of rarityCounts.entries()) {
    if (count >= 2) {
      const pts = (count - 1) * 2;
      bonus += pts;
      reasons.push(`${rarity} ×${count} (+${pts})`);
    }
  }
  for (const [nat, count] of nationCounts.entries()) {
    if (count >= 2) {
      const pts = (count - 1) * 2;
      bonus += pts;
      reasons.push(`${nat} ×${count} (+${pts})`);
    }
  }
  for (const [eye, count] of eyeCounts.entries()) {
    if (count >= 2) {
      const pts = (count - 1) * 2;
      bonus += pts;
      reasons.push(`${eye} Eyes ×${count} (+${pts})`);
    }
  }

  return {
    bonusPoints: bonus,
    reason: reasons.length > 0 ? reasons.join(", ") : "No matching series/rarity bonus",
  };
}

function makeMatchId(mode: BattleModeId): string {
  return `${mode}-${Date.now()}-${Math.floor(Math.random() * 10000)}`;
}

function randomAttr(rng: () => number): AttributeKey {
  return ATTRIBUTE_KEYS[Math.floor(rng() * ATTRIBUTE_KEYS.length)];
}

export function createQuickDuelMatch(
  ownedCards: Performer[],
  catalog: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): BattleMatchState {
  const playerPool = ownedCards.length > 0 ? ownedCards : catalog;
  const playerDeck: Performer[] = [];
  for (let i = 0; i < 5; i++) {
    playerDeck.push(playerPool[Math.floor(rng() * playerPool.length)]);
  }
  const opponent = createAIOpponent(difficulty, catalog, 5, rng, 0);

  return {
    matchId: makeMatchId("quick_duel"),
    mode: "quick_duel",
    difficulty,
    status: "playing",
    opponent,
    playerDeck,
    aiDeck: opponent.deck,
    usedPlayerCardIds: [],
    usedAiCardIds: [],
    currentRound: 1,
    maxRounds: 5,
    activePlayerCard: playerDeck[0],
    activeAiCard: opponent.deck[0],
    forcedAttribute: null,
    playerScore: 0,
    aiScore: 0,
    playerTeamBonus: { bonusPoints: 0, reason: "" },
    aiTeamBonus: { bonusPoints: 0, reason: "" },
    survivalStreak: 0,
    history: [],
    draft: null,
    outcome: null,
    coinsAwarded: 0,
    rewardClaimed: false,
  };
}

export function createBestOfFiveMatch(
  selectedPlayerDeck: Performer[],
  catalog: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): BattleMatchState {
  const deck = selectedPlayerDeck.slice(0, 5);
  const opponent = createAIOpponent(difficulty, catalog, 5, rng, 1);

  return {
    matchId: makeMatchId("best_of_five"),
    mode: "best_of_five",
    difficulty,
    status: "playing",
    opponent,
    playerDeck: deck,
    aiDeck: opponent.deck,
    usedPlayerCardIds: [],
    usedAiCardIds: [],
    currentRound: 1,
    maxRounds: 5,
    activePlayerCard: deck[0] ?? null,
    activeAiCard: null,
    forcedAttribute: null,
    playerScore: 0,
    aiScore: 0,
    playerTeamBonus: { bonusPoints: 0, reason: "" },
    aiTeamBonus: { bonusPoints: 0, reason: "" },
    survivalStreak: 0,
    history: [],
    draft: null,
    outcome: null,
    coinsAwarded: 0,
    rewardClaimed: false,
  };
}

export function createDraftMatch(
  catalog: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): BattleMatchState {
  const opponent = createAIOpponent(difficulty, catalog, 0, rng, 2);
  const playerOffers = sampleOffers(catalog, 3, rng);
  const aiOffers = sampleOffers(catalog, 3, rng);

  return {
    matchId: makeMatchId("draft"),
    mode: "draft",
    difficulty,
    status: "drafting",
    opponent,
    playerDeck: [],
    aiDeck: [],
    usedPlayerCardIds: [],
    usedAiCardIds: [],
    currentRound: 1,
    maxRounds: 5,
    activePlayerCard: null,
    activeAiCard: null,
    forcedAttribute: null,
    playerScore: 0,
    aiScore: 0,
    playerTeamBonus: { bonusPoints: 0, reason: "" },
    aiTeamBonus: { bonusPoints: 0, reason: "" },
    survivalStreak: 0,
    history: [],
    draft: {
      pickIndex: 0,
      totalPicks: 5,
      playerOffers,
      aiOffers,
    },
    outcome: null,
    coinsAwarded: 0,
    rewardClaimed: false,
  };
}

export function pickDraftCard(
  state: BattleMatchState,
  chosenCard: Performer,
  catalog: Performer[],
  rng: () => number = Math.random
): BattleMatchState {
  if (!state.draft || state.status !== "drafting") return state;

  const nextPlayerDeck = [...state.playerDeck, chosenCard];
  const aiPick = chooseAIDraftPick(
    state.draft.aiOffers,
    state.aiDeck,
    state.difficulty,
    rng,
    state.opponent.personality
  );
  const nextAiDeck = [...state.aiDeck, aiPick];
  const nextPickIndex = state.draft.pickIndex + 1;

  if (nextPickIndex >= state.draft.totalPicks) {
    return {
      ...state,
      status: "playing",
      playerDeck: nextPlayerDeck,
      aiDeck: nextAiDeck,
      opponent: { ...state.opponent, deck: nextAiDeck },
      activePlayerCard: nextPlayerDeck[0] ?? null,
      draft: null,
    };
  }

  return {
    ...state,
    playerDeck: nextPlayerDeck,
    aiDeck: nextAiDeck,
    draft: {
      ...state.draft,
      pickIndex: nextPickIndex,
      playerOffers: sampleOffers(catalog, 3, rng),
      aiOffers: sampleOffers(catalog, 3, rng),
    },
  };
}

export function createTeamBattleMatch(
  selectedTeam: Performer[],
  catalog: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): BattleMatchState {
  const playerTeam = selectedTeam.slice(0, 3);
  const opponent = createAIOpponent(difficulty, catalog, 3, rng, 3);
  const playerTeamBonus = computeTeamBonus(playerTeam);
  const aiTeamBonus = computeTeamBonus(opponent.deck);

  return {
    matchId: makeMatchId("team"),
    mode: "team",
    difficulty,
    status: "playing",
    opponent,
    playerDeck: playerTeam,
    aiDeck: opponent.deck,
    usedPlayerCardIds: [],
    usedAiCardIds: [],
    currentRound: 1,
    maxRounds: 3,
    activePlayerCard: playerTeam[0] ?? null,
    activeAiCard: null,
    forcedAttribute: randomAttr(rng),
    playerScore: playerTeamBonus.bonusPoints,
    aiScore: aiTeamBonus.bonusPoints,
    playerTeamBonus,
    aiTeamBonus,
    survivalStreak: 0,
    history: [],
    draft: null,
    outcome: null,
    coinsAwarded: 0,
    rewardClaimed: false,
  };
}

export function createSurvivalMatch(
  championCard: Performer,
  catalog: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random
): BattleMatchState {
  const opponent = createAIOpponent(difficulty, catalog, 1, rng, 0);

  return {
    matchId: makeMatchId("survival"),
    mode: "survival",
    difficulty,
    status: "playing",
    opponent,
    playerDeck: [championCard],
    aiDeck: opponent.deck,
    usedPlayerCardIds: [],
    usedAiCardIds: [],
    currentRound: 1,
    maxRounds: 99,
    activePlayerCard: championCard,
    activeAiCard: opponent.deck[0],
    forcedAttribute: null,
    playerScore: 0,
    aiScore: 0,
    playerTeamBonus: { bonusPoints: 0, reason: "" },
    aiTeamBonus: { bonusPoints: 0, reason: "" },
    survivalStreak: 0,
    history: [],
    draft: null,
    outcome: null,
    coinsAwarded: 0,
    rewardClaimed: false,
  };
}

export function selectPlayerRoundCard(
  state: BattleMatchState,
  card: Performer
): BattleMatchState {
  if (state.status !== "playing") return state;
  if (state.usedPlayerCardIds.includes(card.id)) return state;
  return { ...state, activePlayerCard: card };
}

export function playRound(
  state: BattleMatchState,
  chosenAttribute: AttributeKey,
  _catalog: Performer[],
  rng: () => number = Math.random
): BattleMatchState {
  if (state.status !== "playing" || !state.activePlayerCard) return state;

  const attribute = state.forcedAttribute ?? chosenAttribute;
  const playerCard = state.activePlayerCard;

  // Pick AI card for this round
  let aiCard = state.activeAiCard;
  if (!aiCard) {
    const remainingAi = state.aiDeck.filter(
      (c, idx) => !state.usedAiCardIds.includes(`${c.id}-${idx}`)
    );
    const pool = remainingAi.length > 0 ? remainingAi : state.aiDeck;
    aiCard = chooseAICard(pool, state.difficulty, attribute, rng, state.opponent.personality);
  }

  const cmp = compareAttribute(playerCard, aiCard, attribute);
  const record: RoundRecord = {
    roundNumber: state.currentRound,
    attribute,
    playerCard,
    aiCard,
    playerScore: cmp.playerScore,
    aiScore: cmp.aiScore,
    winner: cmp.winner,
  };

  // In Team Battle, scores accumulate raw attribute ratings (+ team bonus already seeded)
  const nextPlayerScore =
    state.mode === "team"
      ? state.playerScore + cmp.playerScore
      : state.playerScore + (cmp.winner === "player" ? 1 : 0);
  const nextAiScore =
    state.mode === "team"
      ? state.aiScore + cmp.aiScore
      : state.aiScore + (cmp.winner === "ai" ? 1 : 0);

  const aiIdx = state.aiDeck.findIndex(
    (c, idx) => c.id === aiCard!.id && !state.usedAiCardIds.includes(`${c.id}-${idx}`)
  );
  const nextUsedPlayer =
    state.mode === "quick_duel" || state.mode === "survival"
      ? state.usedPlayerCardIds
      : [...state.usedPlayerCardIds, playerCard.id];
  const nextUsedAi =
    aiIdx >= 0
      ? [...state.usedAiCardIds, `${aiCard.id}-${aiIdx}`]
      : state.usedAiCardIds;

  const nextHistory = [...state.history, record];

  // Survival ends immediately on defeat
  if (state.mode === "survival") {
    if (cmp.winner === "ai") {
      const outcome: MatchOutcome = state.survivalStreak > 0 ? "victory" : "defeat";
      const coinsAwarded = calculateBattleReward({
        mode: "survival",
        difficulty: state.difficulty,
        outcome,
        survivalStreak: state.survivalStreak,
      });
      return {
        ...state,
        status: "completed",
        activeAiCard: aiCard,
        playerScore: nextPlayerScore,
        aiScore: nextAiScore,
        history: nextHistory,
        outcome,
        coinsAwarded,
      };
    }

    const nextStreak = state.survivalStreak + (cmp.winner === "player" ? 1 : 0);
    return {
      ...state,
      status: "round_reveal",
      activeAiCard: aiCard,
      playerScore: nextPlayerScore,
      aiScore: nextAiScore,
      survivalStreak: nextStreak,
      history: nextHistory,
    };
  }

  return {
    ...state,
    status: "round_reveal",
    activeAiCard: aiCard,
    usedPlayerCardIds: nextUsedPlayer,
    usedAiCardIds: nextUsedAi,
    playerScore: nextPlayerScore,
    aiScore: nextAiScore,
    history: nextHistory,
  };
}

export function advanceToNextRound(
  state: BattleMatchState,
  catalog: Performer[],
  rng: () => number = Math.random
): BattleMatchState {
  if (state.status !== "round_reveal") return state;

  if (state.mode === "survival") {
    // Escalate AI difficulty on higher streaks
    const escalatedDiff: AIDifficulty =
      state.survivalStreak >= 4
        ? "hard"
        : state.survivalStreak >= 2
        ? state.difficulty === "easy"
          ? "normal"
          : state.difficulty
        : state.difficulty;
    const nextOpponent = createAIOpponent(
      escalatedDiff,
      catalog,
      1,
      rng,
      state.currentRound
    );
    return {
      ...state,
      status: "playing",
      currentRound: state.currentRound + 1,
      opponent: nextOpponent,
      aiDeck: nextOpponent.deck,
      activeAiCard: nextOpponent.deck[0],
    };
  }

  const nextRound = state.currentRound + 1;
  if (nextRound > state.maxRounds) {
    const outcome: MatchOutcome =
      state.playerScore > state.aiScore
        ? "victory"
        : state.aiScore > state.playerScore
        ? "defeat"
        : "draw";
    const coinsAwarded = calculateBattleReward({
      mode: state.mode,
      difficulty: state.difficulty,
      outcome,
    });
    return {
      ...state,
      status: "completed",
      outcome,
      coinsAwarded,
    };
  }

  const remainingPlayer = state.playerDeck.filter(
    (c) => !state.usedPlayerCardIds.includes(c.id)
  );
  const nextPlayerCard =
    state.mode === "quick_duel"
      ? state.playerDeck[nextRound - 1] ?? state.playerDeck[0]
      : remainingPlayer[0] ?? null;

  const nextAiCard =
    state.mode === "quick_duel"
      ? state.aiDeck[nextRound - 1] ?? state.aiDeck[0]
      : null;

  return {
    ...state,
    status: "playing",
    currentRound: nextRound,
    activePlayerCard: nextPlayerCard,
    activeAiCard: nextAiCard,
    forcedAttribute: state.mode === "team" ? randomAttr(rng) : null,
  };
}

function sampleOffers(
  catalog: Performer[],
  count: number,
  rng: () => number
): Performer[] {
  const shuffled = shuffleCards(catalog, rng);
  const out: Performer[] = [];
  for (let i = 0; i < count; i++) {
    out.push(shuffled[i % shuffled.length]);
  }
  return out;
}
