import { Performer, BotOpponent } from "../types/game";
import { AIDifficulty, AIOpponentProfile } from "./types";

const CACHED_BOTS_KEY = "acc_cached_bots_v1";

export function shuffleCards<T>(items: T[], rng: () => number = Math.random): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function cachedBotProfiles(): BotOpponent[] {
  try {
    if (typeof localStorage === "undefined") return [];
    const parsed = JSON.parse(localStorage.getItem(CACHED_BOTS_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item): item is BotOpponent => Boolean(item?.id && item?.name && item?.title)) : [];
  } catch { return []; }
}

function mapDifficulty(value: BotOpponent["difficulty"]): AIDifficulty {
  const normalized = value.trim().toLowerCase();
  if (["rookie", "beginner", "novice"].includes(normalized)) return "easy";
  if (["boss", "expert", "master", "elite", "champion", "legendary", "professional", "pro", "super expert"].includes(normalized)) return "hard";
  return "normal";
}

/** Sample a deck from the eligible catalog. Difficulty changes the rating band, never card stats. */
export function buildDeckFromPool(
  catalog: Performer[], count: number, difficulty: AIDifficulty,
  rng: () => number = Math.random
): Performer[] {
  if (catalog.length === 0 || count <= 0) return [];
  const sorted = [...catalog].sort((a, b) => a.overall - b.overall);
  let pool: Performer[];
  if (difficulty === "easy") pool = sorted.slice(0, Math.max(1, Math.ceil(sorted.length * 0.75)));
  else if (difficulty === "hard") pool = sorted.slice(Math.floor(sorted.length * 0.25));
  else pool = sorted;
  const picked: Performer[] = [];
  let bag = shuffleCards(pool, rng);
  while (picked.length < count) {
    if (!bag.length) bag = shuffleCards(pool, rng);
    picked.push(bag.pop()!);
  }
  return picked;
}

export function createAIOpponent(
  difficulty: AIDifficulty, catalog: Performer[], deckSize: number,
  rng: () => number = Math.random, tierIndex = 0
): AIOpponentProfile {
  const allBots = cachedBotProfiles().filter(bot => bot.kind !== "villain");
  const matching = allBots.filter(bot => mapDifficulty(bot.difficulty) === difficulty);
  const candidates = matching.length ? matching : allBots;
  const bot = candidates.length ? candidates[tierIndex % candidates.length] : null;

  let deck: Performer[] = [];
  if (bot?.deckCardIds?.length) {
    const selected = bot.deckCardIds.map(id => catalog.find(card => card.id === id)).filter((card): card is Performer => Boolean(card));
    if (selected.length) {
      const shuffled = shuffleCards(selected, rng);
      while (deck.length < deckSize) deck.push(shuffled[deck.length % shuffled.length]);
    }
  }
  if (deck.length < deckSize) deck = buildDeckFromPool(catalog, deckSize, difficulty, rng);

  const name = bot?.name ?? "Practice Opponent";
  return {
    id: bot?.id ?? `local-practice-${difficulty}-${tierIndex}`,
    name,
    title: bot?.title ?? "Local Training Bot",
    difficulty,
    initials: name.split(/\s+/).slice(0, 2).map(part => part[0] ?? "").join("").toUpperCase(),
    personality: bot?.personality ?? "balanced",
    deck,
  };
}
