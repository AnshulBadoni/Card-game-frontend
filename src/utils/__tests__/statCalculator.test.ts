import { describe, expect, it } from "vitest";
import {
  calculatePerformerStats,
  computeAss,
  computeBreasts,
  computeCardPrice,
  computeFace,
  computeKink,
  computeNastyFromScenes,
  computeOverall,
  computePopFromRating,
  computeRarityAndPrice,
} from "../statCalculator";

describe("statCalculator (Revised Card Stat Generation & Rarity Balancing)", () => {
  it("computes FACE from rating with 65 fallback", () => {
    expect(computeFace(5)).toBe(95);
    expect(computeFace(4)).toBe(85);
    expect(computeFace(0)).toBe(65);
    expect(computeFace(null)).toBe(65);
  });

  it("computes ASS from measurements without FACE fallback", () => {
    expect(computeAss("32B-24-36")).toBe(79); // 65 + 12*1.2 = 79.4 -> 79
    expect(computeAss(null)).toBe(65);
    expect(computeAss("")).toBe(65);
  });

  it("computes BREASTS from cup size with 65 fallback", () => {
    expect(computeBreasts("AA", null)).toBe(50);
    expect(computeBreasts("B", null)).toBe(60);
    expect(computeBreasts("C", null)).toBe(70);
    expect(computeBreasts("D", null)).toBe(78);
    expect(computeBreasts("DD", null)).toBe(84);
    expect(computeBreasts("F", null)).toBe(90);
    expect(computeBreasts("G", null)).toBe(96);
    expect(computeBreasts(null, null)).toBe(65);
  });

  it("computes KINK independently from FACE with neutral 50 fallback", () => {
    expect(computeKink(null, null)).toBe(50);
    expect(computeKink("no", "no")).toBe(50);
    expect(computeKink("back tattoo", null)).toBe(65);
    expect(computeKink("back tattoo", "navel")).toBe(80);
  });

  it("computes NASTY with logarithmic baseline, word boundaries, 0-scene = 1, and pending on failure", () => {
    const res = computeNastyFromScenes(100, [
      "Golden Shower solo scene",
      "Big Bukkake finale",
      "Hardcore Gangbang",
    ]);
    const expectedBase = 40 * Math.min(1, Math.log(101) / Math.log(2001));
    expect(res.base).toBeCloseTo(expectedBase, 5);
    expect(res.bonus).toBeCloseTo(36, 5);
    expect(res.score).toBe(Math.round(expectedBase + 36));
    expect(res.matchedCategories).toEqual(["Watersports", "Bukkake", "Gangbang"]);

    const wordBoundary = computeNastyFromScenes(50, [
      "She was pissed off about the publicity",
      "Enslaved in a republic",
    ]);
    expect(wordBoundary.matchedCategories).toEqual([]);
    expect(wordBoundary.bonus).toBe(0);

    expect(computeNastyFromScenes(0, []).score).toBe(1);

    const failed = computeNastyFromScenes(0, [], {
      fetchFailed: true,
      previousNasty: 77,
    });
    expect(failed.score).toBe(77);
    expect(failed.pending).toBe(true);
  });

  it("computes POP as clamp(40, 95, round(rating * 19)) with 65 fallback", () => {
    expect(computePopFromRating(5.0)).toBe(95);
    expect(computePopFromRating(4.0)).toBe(76);
    expect(computePopFromRating(1.0)).toBe(40);
    expect(computePopFromRating(null)).toBe(65);
  });

  it("computes weighted OVR and new rarity/price thresholds", () => {
    // 0.20*85 + 0.15*80 + 0.15*70 + 0.10*65 + 0.25*86 + 0.15*90 = 17 + 12 + 10.5 + 6.5 + 21.5 + 13.5 = 81
    expect(
      computeOverall({
        face: 85,
        ass: 80,
        breasts: 70,
        kink: 65,
        nasty: 86,
        pop: 90,
      })
    ).toBe(81);

    expect(computeRarityAndPrice(100)).toEqual({ rarity: "Legendary", price: 5050 });
    expect(computeRarityAndPrice(92)).toEqual({ rarity: "Legendary", price: 5050 });
    expect(computeRarityAndPrice(91)).toEqual({ rarity: "Epic", price: 2050 });
    expect(computeRarityAndPrice(86)).toEqual({ rarity: "Epic", price: 2050 });
    expect(computeRarityAndPrice(85)).toEqual({ rarity: "Rare", price: 1050 });
    expect(computeRarityAndPrice(75)).toEqual({ rarity: "Rare", price: 1050 });
    expect(computeRarityAndPrice(74)).toEqual({ rarity: "Common", price: 550 });
    expect(computeRarityAndPrice(1)).toEqual({ rarity: "Common", price: 550 });
  });

  it("computes Rarity + OVR + Stat Distribution price accurately", () => {
    expect(
      computeCardPrice({
        rarity: "Common",
        overall: 80,
        attributes: { face: 80, ass: 80, breasts: 80, kink: 80, nasty: 80, pop: 80 },
      })
    ).toBe(610);

    expect(
      computeCardPrice({
        rarity: "Common",
        overall: 80,
        attributes: { face: 100, ass: 76, breasts: 76, kink: 76, nasty: 76, pop: 76 },
      })
    ).toBe(721);

    expect(
      computeCardPrice({
        rarity: "Common",
        overall: 80,
        attributes: { face: 100, ass: 100, breasts: 70, kink: 70, nasty: 70, pop: 70 },
      })
    ).toBe(756);
  });

  it("computes full performer stats bundle cleanly with missing fields", () => {
    const res = calculatePerformerStats({
      rating: null,
      measurements: null,
      cupSize: null,
      tattoos: null,
      piercings: null,
      totalScenes: 0,
      sceneCorpus: [],
    });
    expect(res.attributes).toEqual({
      face: 65,
      ass: 65,
      breasts: 65,
      kink: 50,
      nasty: 1,
      pop: 65,
    });
    // 0.20*65 + 0.15*65 + 0.15*65 + 0.10*50 + 0.25*1 + 0.15*65 = 47.5 -> 48
    expect(res.overall).toBe(48);
    expect(res.rarity).toBe("Common");
    expect(res.price).toBe(497);
  });
});
