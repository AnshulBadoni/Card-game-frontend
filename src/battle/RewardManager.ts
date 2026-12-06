import { readStorageJson, writeStorageJson } from "../utils/storage";
import { AIDifficulty, BattleModeId, MatchOutcome } from "./types";

const CLAIMED_MATCHES_KEY = "acc_claimed_battle_matches_v1";

const DIFFICULTY_MULTIPLIER: Record<AIDifficulty, number> = {
  easy: 1.0,
  normal: 1.25,
  hard: 1.6,
};

const MODE_BASE_REWARDS: Record<
  BattleModeId,
  { win: number; draw: number; loss: number }
> = {
  quick_duel: { win: 120, draw: 50, loss: 20 },
  best_of_five: { win: 250, draw: 90, loss: 35 },
  draft: { win: 320, draw: 110, loss: 40 },
  team: { win: 280, draw: 100, loss: 35 },
  survival: { win: 90, draw: 0, loss: 0 }, // Multiplied by streak!
};

export function calculateBattleReward(params: {
  mode: BattleModeId;
  difficulty: AIDifficulty;
  outcome: MatchOutcome;
  survivalStreak?: number;
}): number {
  const { mode, difficulty, outcome, survivalStreak = 0 } = params;
  const mult = DIFFICULTY_MULTIPLIER[difficulty];

  if (mode === "survival") {
    if (survivalStreak <= 0) return 15; // Participation coins
    return Math.round(survivalStreak * MODE_BASE_REWARDS.survival.win * mult);
  }

  const base = MODE_BASE_REWARDS[mode];
  const raw =
    outcome === "victory"
      ? base.win
      : outcome === "draw"
      ? base.draw
      : base.loss;
  return Math.round(raw * mult);
}

export function hasClaimedMatchReward(matchId: string): boolean {
  const list = readStorageJson<string[]>(CLAIMED_MATCHES_KEY, []);
  return Array.isArray(list) && list.includes(matchId);
}

export function markMatchRewardClaimed(matchId: string): void {
  const list = readStorageJson<string[]>(CLAIMED_MATCHES_KEY, []);
  if (!list.includes(matchId)) {
    writeStorageJson(CLAIMED_MATCHES_KEY, [matchId, ...list].slice(0, 100));
  }
}
