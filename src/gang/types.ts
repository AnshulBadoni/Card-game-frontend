export type GangCategory = "Attacker" | "Tank" | "Support" | "Control" | "Specialist";

export type EnemyArchetype =
  | "runner"
  | "gang_member"
  | "bruiser"
  | "shield_carrier"
  | "ranged_attacker"
  | "saboteur"
  | "elite_gang_member"
  | "boss";

export interface GangEnemyDef {
  enemyId: string;
  name: string;
  archetype: EnemyArchetype;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  attackSpeed: number;
  attackRange: number;
  armor: number;
  baseDamage: number;
  rewardValue: number;
  targeting: "nearest_blocker" | "support_priority" | "ranged_front";
  abilities: string[];
  animations: {
    walk: string;
    attack: string;
    hit: string;
    special?: string;
  };
}

export interface GangWaveDef {
  waveNumber: number;
  title: string;
  difficultyMultiplier: number;
  isEliteWave: boolean;
  isBossWave: boolean;
  completionEnergyBonus: number;
  spawns: { enemyId: string; lane: number; delay: number }[];
}

export interface GangStageDef {
  stageId: string;
  areaId: string;
  areaName: string;
  areaOrder: number;
  stageNumber: number;
  name: string;
  description: string;
  backgroundUrl: string;
  difficulty: "Normal" | "Hard" | "Extreme" | "Boss";
  unlockRequirementStageId?: string | null;
  prepSeconds: number;
  startingEnergy: number;
  maxEnergy: number;
  energyRegenPerSec: number;
  baseMaxHp: number;
  blockedTiles: { lane: number; col: number }[];
  specialTiles: { lane: number; col: number; effect: "energy_pad" | "damage_boost" }[];
  waves: GangWaveDef[];
  firstClearReward: { coins: number; exp: number };
  repeatReward: { coins: number; exp: number };
  bonusObjective: string;
  published: boolean;
}

export interface GangDeckCard {
  cardId: string;
  name: string;
  rarity: string;
  cardType: string;
  portraitUrl: string;
  category: GangCategory;
  deploymentCost: number;
  deployCooldown: number;
  maxHp: number;
  damage: number;
  attackSpeed: number;
  attackRange: number;
  targetingBehavior: "nearest" | "lowest_hp" | "highest_hp" | "backline" | "lane_all";
  abilityId: string;
  abilityName: string;
  abilityDescription: string;
  abilityCooldown: number;
  abilityCost: number;
  animations: { idle: string; attack: string };
}

export interface GangUnitState {
  unitId: string;
  cardId: string;
  name: string;
  portraitUrl: string;
  rarity: string;
  category: GangCategory;
  lane: number;
  col: number;
  hp: number;
  maxHp: number;
  damage: number;
  attackSpeed: number;
  attackRange: number;
  abilityId: string;
  abilityCooldown: number;
  abilityCost: number;
  abilityTimer: number;
  rapidFireTimer: number;
  shieldTimer: number;
  disabledTimer: number;
  animState: "idle" | "attack";
  animations: { idle: string; attack: string };
}

export interface GangEnemyState {
  instanceId: string;
  enemyId: string;
  name: string;
  archetype: EnemyArchetype;
  lane: number;
  x: number;
  hp: number;
  maxHp: number;
  damage: number;
  armor: number;
  slowTimer: number;
  stunTimer: number;
  poisonTimer: number;
  hitTimer: number;
  animState: "walk" | "attack" | "hit";
  animations: { walk: string; attack: string; hit: string; special?: string };
}

export interface GangProjectileState {
  id: string;
  lane: number;
  x: number;
  color: string;
  piercing: boolean;
  explosiveRadius: number;
}

export interface GangEventItem {
  id: string;
  type: "damage" | "heal" | "crit" | "ability" | "wave" | "breach" | "kill";
  lane: number;
  x: number;
  text: string;
  ttl: number;
}

export interface GangMatchSnapshot {
  matchId: string;
  stageId: string;
  stageName: string;
  areaName: string;
  backgroundUrl: string;
  blockedTiles: { lane: number; col: number }[];
  specialTiles: { lane: number; col: number; effect: "energy_pad" | "damage_boost" }[];
  deckCardIds: string[];
  status: "preparing" | "active" | "paused" | "victory" | "defeat" | "abandoned";
  energy: number;
  maxEnergy: number;
  baseHealth: number;
  maxBaseHealth: number;
  currentWave: number;
  totalWaves: number;
  waveTitle: string;
  isBossWave: boolean;
  enemiesRemaining: number;
  upcomingEnemyIds: string[];
  prepTimer: number;
  waveBannerTimer: number;
  speedMultiplier: 1 | 2;
  simTime: number;
  cardCooldowns: Record<string, number>;
  friendlyUnits: GangUnitState[];
  enemies: GangEnemyState[];
  projectiles: GangProjectileState[];
  recentEvents: GangEventItem[];
  enemiesDefeated: number;
  damageDealt: number;
  result: {
    outcome: "victory" | "defeat" | "abandoned";
    rewardCoins: number;
    rewardExp: number;
    firstClear: boolean;
    firstDefeat?: boolean;
    bonusAchieved: boolean;
    completedAt: string;
  } | null;
}

export interface GangProgressData {
  unlockedStageIds: string[];
  completedStageIds: string[];
  firstClearClaimedIds: string[];
  bestByStage: Record<string, { bestBaseHp: number; bestWave: number; clears: number }>;
  achievements: string[];
  totalWins: number;
  totalMatches: number;
  totalEnemiesDefeated: number;
}

export interface GangOutcomeStoryNode {
  nodeId: string;
  characterName: string;
  portraitUrl: string;
  backgroundUrl: string;
  text: string;
  expression: string;
  animationUrl: string;
  soundUrl: string;
  nextNodeId: string;
  choices: { label: string; nextNodeId: string }[];
}

export interface GangOutcomeStory {
  storyId: string;
  stageId: string;
  outcome: "victory" | "defeat";
  trigger: "any" | "first_clear" | "repeat_clear" | "first_defeat" | "repeat_defeat";
  title: string;
  enabled: boolean;
  nodes: GangOutcomeStoryNode[];
}
