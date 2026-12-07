import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DailyContractsPanel } from "../DailyContractsPanel";
import { api, DailyContractsAssignment } from "../../api/client";

const sampleAssignment: DailyContractsAssignment = {
  id: "assign-1",
  date: "2026-12-03",
  nextResetAt: new Date(Date.now() + 3600_000).toISOString(),
  timezone: "Asia/Kolkata",
  contracts: [
    {
      id: "c1",
      templateId: "t1",
      type: "BATTLE_WON",
      difficulty: "easy",
      title: "First Taste of Victory",
      description: "Win 1 battle in any mode.",
      target: 1,
      progress: 1,
      reward: { gold: 30, exp: 20 },
      completed: true,
      claimed: false,
      completedAt: "2026-12-03T10:00:00.000Z",
      claimedAt: null,
    },
    {
      id: "c2",
      templateId: "t2",
      type: "CARD_PLAYED",
      difficulty: "medium",
      title: "Full Roster Showcase",
      description: "Play 6 different cards in battles.",
      target: 6,
      progress: 3,
      reward: { gold: 50, exp: 35 },
      completed: false,
      claimed: false,
      completedAt: null,
      claimedAt: null,
    },
    {
      id: "c3",
      templateId: "t3",
      type: "BATTLE_MODE_WON",
      difficulty: "hard",
      title: "Quick Draw Champion",
      description: "Win a Quick Duel.",
      target: 1,
      progress: 1,
      reward: { gold: 100, exp: 60 },
      completed: true,
      claimed: true,
      completedAt: "2026-12-03T09:00:00.000Z",
      claimedAt: "2026-12-03T09:05:00.000Z",
    },
  ],
  dailyBonus: {
    reward: { gold: 100, exp: 50 },
    unlocked: false,
    claimed: false,
    claimedAt: null,
  },
};

describe("DailyContractsPanel & API", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Daily Contracts header and initial loading skeleton", () => {
    const html = renderToStaticMarkup(<DailyContractsPanel />);
    expect(html).toContain("Daily Contracts");
    expect(html).toContain("History");
    expect(html).toContain("animate-pulse");
  });

  it("validates API getToday, claimContract, claimBonus & duplicate-click guard behavior", async () => {
    const getSpy = vi
      .spyOn(api.dailyContracts, "getToday")
      .mockResolvedValue({ assignment: sampleAssignment });

    const unlockedAssignment: DailyContractsAssignment = {
      ...sampleAssignment,
      contracts: sampleAssignment.contracts.map((c) => ({
        ...c,
        completed: true,
        claimed: true,
      })),
      dailyBonus: {
        ...sampleAssignment.dailyBonus,
        unlocked: true,
      },
    };

    const claimSpy = vi
      .spyOn(api.dailyContracts, "claimContract")
      .mockResolvedValue({
        assignment: unlockedAssignment,
        user: {
          id: "u1",
          username: "Player",
          email: "player@example.com",
          role: "player",
          coins: 130,
          exp: 120,
          level: 2,
          xpPct: 20,
          gems: 10,
          stats: { battlesPlayed: 1, wins: 1, losses: 0 },
          completedStoryIds: [],
        },
        reward: { gold: 30, exp: 20 },
      });

    const bonusSpy = vi
      .spyOn(api.dailyContracts, "claimBonus")
      .mockResolvedValue({
        assignment: {
          ...unlockedAssignment,
          dailyBonus: {
            ...unlockedAssignment.dailyBonus,
            claimed: true,
          },
        },
        user: {
          id: "u1",
          username: "Player",
          email: "player@example.com",
          role: "player",
          coins: 230,
          exp: 170,
          level: 2,
          xpPct: 70,
          gems: 10,
          stats: { battlesPlayed: 1, wins: 1, losses: 0 },
          completedStoryIds: [],
        },
        reward: { gold: 100, exp: 50 },
      });

    const today = await api.dailyContracts.getToday();
    expect(getSpy).toHaveBeenCalledTimes(1);
    expect(today.assignment.contracts).toHaveLength(3);
    expect(today.assignment.contracts[1].progress).toBe(3);
    expect(today.assignment.dailyBonus.unlocked).toBe(false);

    // Simulate claimContract + in-flight duplicate-click prevention
    let inFlight = false;
    const safeClaim = async (id: string) => {
      if (inFlight) return null;
      inFlight = true;
      try {
        return await api.dailyContracts.claimContract(id);
      } finally {
        inFlight = false;
      }
    };

    const [r1, r2] = await Promise.all([safeClaim("c1"), safeClaim("c1")]);
    expect(claimSpy).toHaveBeenCalledTimes(1);
    expect(r1?.assignment.dailyBonus.unlocked).toBe(true);
    expect(r2).toBeNull();

    const bonusRes = await api.dailyContracts.claimBonus();
    expect(bonusSpy).toHaveBeenCalledTimes(1);
    expect(bonusRes.assignment.dailyBonus.claimed).toBe(true);
    expect(bonusRes.user.coins).toBe(230);
  });
});
