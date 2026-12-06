import {
  ClubEvent,
  DailyReward,
  LeaderboardEntry,
  Performer,
} from "../types/game";

function makePortrait(
  _initials: string,
  _accentHex: string,
  _bgTop: string,
  _bgBot: string
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 280 340"></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const SHOP_PERFORMERS: Performer[] = [
  {
    id: "card-1",
    name: "Aria Vance",
    series: "Velvet Series",
    year: 2020,
    countryCode: "US",
    rarity: "Rare",
    overall: 85,
    hearts: 6,
    maxHearts: 6,
    price: 100,
    attributes: { face: 86, ass: 88, kink: 83, breasts: 72, nasty: 82, pop: 84 },
    portraitUrl: makePortrait("AV", "#688eb3", "#1e2430", "#11131a"),
  },
  {
    id: "card-2",
    name: "Elena Rostova",
    series: "Midnight Series",
    year: 2019,
    countryCode: "US",
    rarity: "Common",
    overall: 83,
    hearts: 6,
    maxHearts: 6,
    price: 120,
    attributes: { face: 85, ass: 80, kink: 82, breasts: 68, nasty: 87, pop: 82 },
    portraitUrl: makePortrait("ER", "#9da3ae", "#202229", "#121318"),
  },
  {
    id: "card-3",
    name: "Sienna Lux",
    series: "Club Royale",
    year: 2022,
    countryCode: "US",
    rarity: "Epic",
    overall: 87,
    hearts: 6,
    maxHearts: 6,
    price: 350,
    attributes: { face: 91, ass: 84, kink: 83, breasts: 86, nasty: 90, pop: 88 },
    portraitUrl: makePortrait("SL", "#9b7cc9", "#261d33", "#13101a"),
  },
  {
    id: "card-4",
    name: "Camila Vega",
    series: "Sunset Lounge",
    year: 2018,
    countryCode: "BR",
    rarity: "Rare",
    overall: 84,
    hearts: 6,
    maxHearts: 6,
    price: 400,
    attributes: { face: 86, ass: 80, kink: 87, breasts: 74, nasty: 84, pop: 83 },
    portraitUrl: makePortrait("CV", "#688eb3", "#1a252e", "#10141a"),
  },
  {
    id: "card-5",
    name: "Valerie Noir",
    series: "Velvet Series",
    year: 2017,
    countryCode: "US",
    rarity: "Legendary",
    overall: 92,
    hearts: 6,
    maxHearts: 6,
    price: 1200,
    attributes: { face: 94, ass: 89, kink: 93, breasts: 90, nasty: 91, pop: 95 },
    portraitUrl: makePortrait("VN", "#c9a96e", "#2b2214", "#14110c"),
  },
  {
    id: "card-6",
    name: "Maya Sterling",
    series: "Midnight Series",
    year: 2019,
    countryCode: "UK",
    rarity: "Epic",
    overall: 86,
    hearts: 6,
    maxHearts: 6,
    price: 500,
    attributes: { face: 88, ass: 82, kink: 85, breasts: 81, nasty: 84, pop: 85 },
    portraitUrl: makePortrait("MS", "#9b7cc9", "#241c30", "#120f18"),
  },
];

export const INITIAL_OWNED_IDS = ["card-1", "card-2", "card-5"];

export const DAILY_REWARDS_7: DailyReward[] = [
  { day: 1, label: "Day 1", claimed: true },
  { day: 2, label: "Day 2", claimed: false, current: true },
  { day: 3, label: "Day 3", claimed: false },
  { day: 4, label: "Day 4", claimed: false },
  { day: 5, label: "Day 5", claimed: false },
  { day: 6, label: "Day 6", claimed: false },
  { day: 7, label: "Day 7", claimed: false },
];

export const CLUB_EVENTS: ClubEvent[] = [
  { id: "ev-1", title: "Sunset Lounge Cup", timeLeft: "2d 14h left", tag: "Ranked" },
  { id: "ev-2", title: "Double Coin Happy Hour", timeLeft: "18h left", tag: "Bonus" },
];

export const LEADERBOARD: LeaderboardEntry[] = [
  { rank: 1, player: "JulianK", rating: 2410 },
  { rank: 2, player: "NoirDealer", rating: 2345 },
  { rank: 3, player: "SableV", rating: 2290 },
  { rank: 4, player: "You", rating: 1840, isSelf: true },
];

export const INITIAL_PLAYER = {
  level: 13,
  xpPct: 68,
  cash: 15173,
  energy: 120,
  maxEnergy: 120,
  gems: 289,
  coins: 1454,
};
