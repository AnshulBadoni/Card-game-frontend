import { describe, expect, it, beforeEach } from "vitest";
import { SHOP_PERFORMERS } from "../../data/mockData";
import {
  advanceToNextRound,
  compareAttribute,
  computeTeamBonus,
  createBestOfFiveMatch,
  createDraftMatch,
  createQuickDuelMatch,
  createSurvivalMatch,
  createTeamBattleMatch,
  pickDraftCard,
  playRound,
  validateModeRequirements,
} from "../BattleEngine";
import { chooseAIAttribute, chooseAICard } from "../AIEngine";
import {
  calculateBattleReward,
  hasClaimedMatchReward,
  markMatchRewardClaimed,
} from "../RewardManager";

// Minimal localStorage polyfill for Node test environment
const store = new Map<string, string>();
(globalThis as unknown as { localStorage: Storage }).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => {
    store.set(k, v);
  },
  removeItem: (k: string) => {
    store.delete(k);
  },
  clear: () => store.clear(),
  key: (i: number) => Array.from(store.keys())[i] ?? null,
  get length() {
    return store.size;
  },
};

describe("BattleEngine & AI System", () => {
  beforeEach(() => {
    store.clear();
  });

  it("compares attributes for win, loss, and equal ratings (draw)", () => {
    const high = SHOP_PERFORMERS[4]; // Valerie Noir: face 94
    const low = SHOP_PERFORMERS[1]; // Elena Rostova: face 85
    expect(compareAttribute(high, low, "face").winner).toBe("player");
    expect(compareAttribute(low, high, "face").winner).toBe("ai");

    const clone = { ...low, id: "clone" };
    expect(compareAttribute(low, clone, "face").winner).toBe("draw");
  });

  it("validates empty collections and insufficient cards for modes", () => {
    const emptyCheck = validateModeRequirements("quick_duel", [], SHOP_PERFORMERS);
    expect(emptyCheck.ok).toBe(false);

    const bo5Check = validateModeRequirements(
      "best_of_five",
      SHOP_PERFORMERS.slice(0, 2),
      SHOP_PERFORMERS
    );
    expect(bo5Check.ok).toBe(false);
    expect(bo5Check.reason).toContain("5");

    const draftCheck = validateModeRequirements("draft", [], SHOP_PERFORMERS);
    expect(draftCheck.ok).toBe(true);
  });

  it("plays a full Quick Duel match to completion and computes reward", () => {
    let state = createQuickDuelMatch(SHOP_PERFORMERS, SHOP_PERFORMERS, "normal", () => 0.25);
    expect(state.status).toBe("playing");
    expect(state.maxRounds).toBe(5);

    for (let r = 1; r <= 5; r++) {
      state = playRound(state, "face", SHOP_PERFORMERS, () => 0.25);
      expect(state.status).toBe("round_reveal");
      state = advanceToNextRound(state, SHOP_PERFORMERS, () => 0.25);
    }

    expect(state.status).toBe("completed");
    expect(["victory", "defeat", "draw"]).toContain(state.outcome);
    expect(state.coinsAwarded).toBeGreaterThan(0);
  });

  it("prevents card reuse in Best of Five", () => {
    const deck = SHOP_PERFORMERS.slice(0, 5);
    let state = createBestOfFiveMatch(deck, SHOP_PERFORMERS, "hard", () => 0.5);
    const firstCard = state.activePlayerCard!;
    state = playRound(state, "face", SHOP_PERFORMERS, () => 0.5);
    expect(state.usedPlayerCardIds).toContain(firstCard.id);
    state = advanceToNextRound(state, SHOP_PERFORMERS, () => 0.5);
    expect(state.activePlayerCard?.id).not.toBe(firstCard.id);
  });

  it("completes 5-pick Draft Battle and transitions to playing", () => {
    let state = createDraftMatch(SHOP_PERFORMERS, "normal", () => 0.4);
    expect(state.status).toBe("drafting");
    for (let i = 0; i < 5; i++) {
      const offer = state.draft!.playerOffers[0];
      state = pickDraftCard(state, offer, SHOP_PERFORMERS, () => 0.4);
    }
    expect(state.status).toBe("playing");
    expect(state.playerDeck).toHaveLength(5);
    expect(state.aiDeck).toHaveLength(5);
  });

  it("calculates Team Battle synergy bonus and combined scores", () => {
    // card-1 and card-5 are both "Velvet Series"
    const team = [SHOP_PERFORMERS[0], SHOP_PERFORMERS[4], SHOP_PERFORMERS[2]];
    const bonus = computeTeamBonus(team);
    expect(bonus.bonusPoints).toBeGreaterThanOrEqual(4);

    const match = createTeamBattleMatch(team, SHOP_PERFORMERS, "easy", () => 0.1);
    expect(match.playerScore).toBe(bonus.bonusPoints);
    expect(match.forcedAttribute).not.toBeNull();
  });

  it("handles Survival streak and ends on defeat", () => {
    const champion = SHOP_PERFORMERS[4]; // OVR 92
    let state = createSurvivalMatch(champion, SHOP_PERFORMERS, "easy", () => 0.1);
    expect(state.survivalStreak).toBe(0);

    // Force a loss by pitting a weak card against a strong one
    const weak = {
      ...champion,
      attributes: { face: 1, ass: 1, kink: 1, breasts: 1, nasty: 1, pop: 1 },
    };
    state = { ...state, activePlayerCard: weak };
    state = playRound(state, "face", SHOP_PERFORMERS, () => 0.1);
    expect(state.status).toBe("completed");
    expect(state.outcome).toBe("defeat");
    expect(state.coinsAwarded).toBe(15);
  });

  it("makes valid AI decisions across Easy, Normal, and Hard difficulties", () => {
    const card = SHOP_PERFORMERS[4];
    expect(["face", "ass", "kink", "breasts", "nasty", "pop"]).toContain(
      chooseAIAttribute(card, "easy", SHOP_PERFORMERS, () => 0.2)
    );
    expect(["face", "ass", "kink", "breasts", "nasty", "pop"]).toContain(
      chooseAIAttribute(card, "normal", SHOP_PERFORMERS, () => 0.2)
    );
    expect(["face", "ass", "kink", "breasts", "nasty", "pop"]).toContain(
      chooseAIAttribute(card, "hard", SHOP_PERFORMERS, () => 0.2)
    );
    expect(chooseAICard(SHOP_PERFORMERS, "hard", "face")).toBeDefined();
  });

  it("guards against duplicate reward claims on refresh/replay", () => {
    const matchId = "quick_duel-test-123";
    expect(hasClaimedMatchReward(matchId)).toBe(false);
    markMatchRewardClaimed(matchId);
    expect(hasClaimedMatchReward(matchId)).toBe(true);

    expect(
      calculateBattleReward({
        mode: "survival",
        difficulty: "hard",
        outcome: "victory",
        survivalStreak: 3,
      })
    ).toBe(Math.round(3 * 90 * 1.6));
  });
});
