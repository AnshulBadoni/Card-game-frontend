import type { CardType, Performer, Rarity } from "../types/game";

export type EnemyClass = "street_fighter" | "runner" | "enforcer" | "gang_leader";

export type UnitAnimState =
  | "idle"
  | "walk"
  | "run"
  | "attack"
  | "hit"
  | "defeat"
  | "special";

export interface TerritoryConfig {
  level: number;
  id: string;
  name: string;
  subtitle: string;
  rewardCoins: number;
  rewardExp: number;
  enemyHpScale: number;
  enemyDamageScale: number;
}

export interface DefenderCombatStats {
  cardId: string;
  name: string;
  rarity: Rarity;
  cardType: CardType;
  maxHp: number;
  attackDamage: number;
  attackCooldown: number; // seconds between attacks
  critChance: number; // 0..0.5
  critMultiplier: number;
  defenseReduction: number; // 0..0.5
  specialPower: number; // bonus ability damage / heal / slow
  knockback: number; // world units pushed back on hit / special
  attackRange: number; // normalized lane distance (0..1)
  isRanged: boolean;
  energyCost: number;
  deployCooldown: number; // seconds
}

export interface EnemyBaseStats {
  enemyClass: EnemyClass;
  label: string;
  cardType: CardType;
  maxHp: number;
  speed: number; // normalized lane units per second (e.g. 0.055)
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  breachDamage: number;
  knockbackResist: number; // 0..1
  hasSpecial: boolean;
}

export interface WaveSpawnEntry {
  enemyClass: EnemyClass;
  lane: number; // 0..4
  delay: number; // seconds after wave start
}

export interface WaveDefinition {
  waveNumber: number;
  title: string;
  isBossWave: boolean;
  spawns: WaveSpawnEntry[];
}

export interface FriendlyUnit {
  instanceId: string;
  card: Performer;
  stats: DefenderCombatStats;
  lane: number; // 0..4
  x: number; // 0 (left boundary) .. 1 (right spawn)
  hp: number;
  maxHp: number;
  attackTimer: number;
  hitFlashTimer: number;
  animState: UnitAnimState;
  animTimer: number;
  attackCount: number;
  defeated: boolean;
  defeatTimer: number;
}

export interface EnemyUnit {
  instanceId: string;
  enemyClass: EnemyClass;
  label: string;
  cardType: CardType;
  lane: number;
  x: number; // starts ~0.98, moves left toward 0.04
  hp: number;
  maxHp: number;
  speed: number;
  attackDamage: number;
  attackRange: number;
  attackCooldown: number;
  breachDamage: number;
  knockbackResist: number;
  hasSpecial: boolean;
  attackTimer: number;
  specialTimer: number;
  hitFlashTimer: number;
  knockbackVelocity: number;
  animState: UnitAnimState;
  animTimer: number;
  defeated: boolean;
  defeatTimer: number;
}

export interface Projectile {
  id: string;
  lane: number;
  x: number;
  targetX: number;
  speed: number;
  damage: number;
  isCrit: boolean;
  knockback: number;
  cardType: CardType;
  color: string;
  isSpecial: boolean;
}

export interface FloatingText {
  id: string;
  lane: number;
  x: number;
  yOffset: number;
  text: string;
  color: string;
  ttl: number;
  maxTtl: number;
}

export interface StreetSiegeHudSnapshot {
  status: "ready" | "playing" | "paused" | "victory" | "defeat";
  level: number;
  territoryName: string;
  currentWave: number;
  totalWaves: number;
  enemiesRemaining: number;
  nextWaveCountdown: number;
  frontIntegrity: number;
  maxFrontIntegrity: number;
  energy: number;
  maxEnergy: number;
  activeFriendlyCount: number;
  maxFriendlyCount: number;
  activeCardIds: string[];
  cardCooldowns: Record<string, number>;
  enemiesDefeated: number;
  damageDealt: number;
  speedMultiplier: 1 | 2;
}

export interface StreetSiegeProgressData {
  highestLevelUnlocked: number;
  completedLevels: number[];
  highestWaveByLevel: Record<string, number>;
  territoriesOwned: string[];
  totalWins: number;
  totalMatches: number;
  totalEnemiesDefeated: number;
}
