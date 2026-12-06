import { Performer } from "../types/game";
import { AIDifficulty, ATTRIBUTE_KEYS, AttributeKey } from "./types";

/**
 * Fair, non-cheating AI decision engine.
 * Never reads hidden player hand cards; evaluates only its own card/hand and public catalog averages.
 */
export function chooseAIAttribute(
  aiCard: Performer,
  difficulty: AIDifficulty,
  catalog: Performer[],
  rng: () => number = Math.random
): AttributeKey {
  if (difficulty === "easy") {
    return ATTRIBUTE_KEYS[Math.floor(rng() * ATTRIBUTE_KEYS.length)];
  }

  if (difficulty === "normal") {
    // Pick randomly among the card's top 2 strongest attributes
    const ranked = [...ATTRIBUTE_KEYS].sort(
      (a, b) => aiCard.attributes[b] - aiCard.attributes[a]
    );
    const topTwo = ranked.slice(0, 2);
    return topTwo[Math.floor(rng() * topTwo.length)];
  }

  // Hard: compare each attribute against public catalog mean to maximize expected win margin
  let bestAttr: AttributeKey = ATTRIBUTE_KEYS[0];
  let bestEdge = -Infinity;

  for (const attr of ATTRIBUTE_KEYS) {
    const avg =
      catalog.length > 0
        ? catalog.reduce((sum, c) => sum + c.attributes[attr], 0) / catalog.length
        : 75;
    const edge = aiCard.attributes[attr] - avg;
    if (edge > bestEdge) {
      bestEdge = edge;
      bestAttr = attr;
    }
  }
  return bestAttr;
}

export function chooseAICard(
  availableCards: Performer[],
  difficulty: AIDifficulty,
  forcedAttribute: AttributeKey | null = null,
  rng: () => number = Math.random,
  personality = "balanced"
): Performer {
  if (availableCards.length === 1) return availableCards[0];
  if (personality.toLowerCase().includes("aggressive")) {
    return [...availableCards].sort((a, b) => b.overall - a.overall)[0];
  }
  if (personality.toLowerCase().includes("defensive") && forcedAttribute) {
    return [...availableCards].sort((a, b) => b.attributes[forcedAttribute] - a.attributes[forcedAttribute])[0];
  }
  if (difficulty === "easy") return availableCards[Math.floor(rng() * availableCards.length)];

  if (forcedAttribute) {
    const sorted = [...availableCards].sort(
      (a, b) => b.attributes[forcedAttribute] - a.attributes[forcedAttribute]
    );
    if (difficulty === "hard") return sorted[0];
    // Normal: pick between top 2
    return sorted[Math.floor(rng() * Math.min(2, sorted.length))];
  }

  const sortedByOvr = [...availableCards].sort((a, b) => b.overall - a.overall);
  if (difficulty === "hard") {
    return sortedByOvr[0];
  }
  return sortedByOvr[Math.floor(rng() * Math.min(2, sortedByOvr.length))];
}

export function chooseAIDraftPick(
  offers: Performer[],
  currentDeck: Performer[],
  difficulty: AIDifficulty,
  rng: () => number = Math.random,
  personality = "balanced"
): Performer {
  if (offers.length === 1 || difficulty === "easy") {
    return offers[Math.floor(rng() * offers.length)];
  }

  if (personality.toLowerCase().includes("aggressive")) {
    return [...offers].sort((a, b) => b.overall - a.overall)[0];
  }
  if (personality.toLowerCase().includes("defensive")) {
    return [...offers].sort((a, b) => {
      const avg = (card: Performer) => ATTRIBUTE_KEYS.reduce((sum, key) => sum + card.attributes[key], 0) / ATTRIBUTE_KEYS.length;
      return avg(b) - avg(a);
    })[0];
  }
  if (difficulty === "normal") return [...offers].sort((a, b) => b.overall - a.overall)[0];

  // Hard: value high overall + series synergy with already-drafted cards
  const seriesCounts = new Map<string, number>();
  for (const c of currentDeck) {
    seriesCounts.set(c.series, (seriesCounts.get(c.series) ?? 0) + 1);
  }

  return [...offers].sort((a, b) => {
    const scoreA = a.overall + (seriesCounts.get(a.series) ?? 0) * 3;
    const scoreB = b.overall + (seriesCounts.get(b.series) ?? 0) * 3;
    return scoreB - scoreA;
  })[0];
}
