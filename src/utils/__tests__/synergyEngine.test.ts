import { describe, expect, it } from "vitest";
import { evaluateDeckSynergies } from "../synergyEngine";

const makeCard = (
  id: string,
  series: string,
  cardType: string,
  attrs: Partial<Record<"face" | "ass" | "kink" | "breasts" | "nasty" | "pop", number>> = {}
) => ({
  id,
  name: `Card ${id}`,
  series,
  rarity: "Rare",
  cardType,
  overall: 80,
  attributes: {
    face: 75,
    ass: 75,
    kink: 75,
    breasts: 75,
    nasty: 75,
    pop: 75,
    ...attrs,
  },
});

describe("evaluateDeckSynergies", () => {
  it("activates Series Link and Type Focus bonuses and caps at maxTotalStatBonus", () => {
    const cards = [
      makeCard("1", "Vixen", "MILF", { breasts: 90 }),
      makeCard("2", "Vixen", "MILF"),
      makeCard("3", "Vixen", "BRAT"),
    ];
    const res = evaluateDeckSynergies(cards);

    expect(res.activeSynergies.some((s) => s.category === "series")).toBe(true);
    expect(res.activeSynergies.some((s) => s.category === "type")).toBe(true);
    // Card 1 has +4 (3 Vixen) +3 (MILF Focus on breasts) +1 (Ace Specialist >=85) -> clamped to max 6 total
    const card1 = res.perCardBonuses["1"];
    expect(card1.allStats + (card1.byAttr.breasts ?? 0)).toBeLessThanOrEqual(6);
  });

  it("activates Balanced Squad when 3+ distinct classified types are present", () => {
    const cards = [
      makeCard("1", "SeriesA", "MILF"),
      makeCard("2", "SeriesB", "BRAT"),
      makeCard("3", "SeriesC", "SLUT"),
    ];
    const res = evaluateDeckSynergies(cards);
    const balanced = res.activeSynergies.find((s) => s.id === "composition-balanced");
    expect(balanced).toBeDefined();
    expect(res.summary.totalHpBonus).toBe(3);
  });
});
