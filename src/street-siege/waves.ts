import type { EnemyClass, TerritoryConfig, WaveDefinition, WaveSpawnEntry } from "./types";

export const STREET_SIEGE_TERRITORIES: TerritoryConfig[] = [
  {
    level: 1,
    id: "neon-alley",
    name: "Neon Alley",
    subtitle: "Outer Club Perimeter",
    rewardCoins: 180,
    rewardExp: 140,
    enemyHpScale: 1.0,
    enemyDamageScale: 1.0,
  },
  {
    level: 2,
    id: "velvet-row",
    name: "Velvet Row",
    subtitle: "Downtown Strip",
    rewardCoins: 260,
    rewardExp: 210,
    enemyHpScale: 1.25,
    enemyDamageScale: 1.2,
  },
  {
    level: 3,
    id: "redlight-plaza",
    name: "Redlight Plaza",
    subtitle: "Syndicate Stronghold",
    rewardCoins: 360,
    rewardExp: 300,
    enemyHpScale: 1.5,
    enemyDamageScale: 1.4,
  },
];

export function getTerritoryConfig(level: number): TerritoryConfig {
  return (
    STREET_SIEGE_TERRITORIES.find((t) => t.level === level) ??
    STREET_SIEGE_TERRITORIES[0]
  );
}

function buildSpawns(
  items: { enemyClass: EnemyClass; count: number; interval: number; startDelay?: number }[],
  seedOffset: number
): WaveSpawnEntry[] {
  const spawns: WaveSpawnEntry[] = [];
  for (const item of items) {
    const start = item.startDelay ?? 0.5;
    for (let i = 0; i < item.count; i++) {
      const lane = (i * 2 + seedOffset + Math.floor(i / 2)) % 5;
      spawns.push({
        enemyClass: item.enemyClass,
        lane,
        delay: Number((start + i * item.interval).toFixed(2)),
      });
    }
  }
  return spawns.sort((a, b) => a.delay - b.delay);
}

export function buildLevelWaves(level: number): WaveDefinition[] {
  const extra = Math.max(0, level - 1);

  return [
    {
      waveNumber: 1,
      title: "First Contact",
      isBossWave: false,
      spawns: buildSpawns([{ enemyClass: "street_fighter", count: 4 + extra, interval: 2.3 }], 1),
    },
    {
      waveNumber: 2,
      title: "Street Push",
      isBossWave: false,
      spawns: buildSpawns([{ enemyClass: "street_fighter", count: 6 + extra, interval: 1.9 }], 2),
    },
    {
      waveNumber: 3,
      title: "Rush Hour",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "street_fighter", count: 4 + extra, interval: 2.0 },
          { enemyClass: "runner", count: 3 + extra, interval: 2.2, startDelay: 1.6 },
        ],
        0
      ),
    },
    {
      waveNumber: 4,
      title: "Split Assault",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "street_fighter", count: 5 + extra, interval: 1.8 },
          { enemyClass: "runner", count: 5 + extra, interval: 1.7, startDelay: 1.1 },
        ],
        3
      ),
    },
    {
      waveNumber: 5,
      title: "Lieutenant's Raid",
      isBossWave: true,
      spawns: buildSpawns(
        [
          { enemyClass: "street_fighter", count: 4 + extra, interval: 2.0 },
          { enemyClass: "runner", count: 3, interval: 2.4, startDelay: 2.0 },
          { enemyClass: "gang_leader", count: 1, interval: 1.0, startDelay: 4.0 },
        ],
        2
      ),
    },
    {
      waveNumber: 6,
      title: "Heavy Breakers",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "enforcer", count: 3 + extra, interval: 3.1 },
          { enemyClass: "street_fighter", count: 5 + extra, interval: 1.9, startDelay: 1.2 },
        ],
        4
      ),
    },
    {
      waveNumber: 7,
      title: "Crossfire",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "enforcer", count: 3 + extra, interval: 2.9 },
          { enemyClass: "runner", count: 5 + extra, interval: 1.8, startDelay: 1.0 },
          { enemyClass: "street_fighter", count: 5, interval: 1.9, startDelay: 0.6 },
        ],
        1
      ),
    },
    {
      waveNumber: 8,
      title: "Alley Swarm",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "street_fighter", count: 7 + extra, interval: 1.4 },
          { enemyClass: "runner", count: 6 + extra, interval: 1.5, startDelay: 0.9 },
          { enemyClass: "enforcer", count: 3, interval: 3.2, startDelay: 2.0 },
        ],
        3
      ),
    },
    {
      waveNumber: 9,
      title: "Iron Vanguard",
      isBossWave: false,
      spawns: buildSpawns(
        [
          { enemyClass: "enforcer", count: 5 + extra, interval: 2.4 },
          { enemyClass: "runner", count: 6 + extra, interval: 1.5, startDelay: 1.2 },
          { enemyClass: "street_fighter", count: 6, interval: 1.6, startDelay: 0.5 },
        ],
        0
      ),
    },
    {
      waveNumber: 10,
      title: "Final Syndicate Boss",
      isBossWave: true,
      spawns: buildSpawns(
        [
          { enemyClass: "enforcer", count: 3 + extra, interval: 3.0, startDelay: 0.8 },
          { enemyClass: "runner", count: 5 + extra, interval: 2.0, startDelay: 1.5 },
          { enemyClass: "street_fighter", count: 5, interval: 2.0, startDelay: 1.0 },
          { enemyClass: "gang_leader", count: 1, interval: 1.0, startDelay: 5.0 },
        ],
        2
      ),
    },
  ];
}
