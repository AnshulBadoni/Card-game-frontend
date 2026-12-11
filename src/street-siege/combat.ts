import type { CardType, Performer, Rarity } from "../types/game";
import type { DefenderCombatStats, EnemyBaseStats, EnemyClass } from "./types";

const RARITY_POWER_MULT: Record<Rarity, number> = {
  Common: 1.0,
  Rare: 1.12,
  Epic: 1.26,
  Legendary: 1.42,
};

const RARITY_ENERGY_BASE: Record<Rarity, number> = {
  Common: 25,
  Rare: 35,
  Epic: 45,
  Legendary: 55,
};

const REGULAR_COUNTERS: Record<"MILF" | "SLUT" | "BRAT", "MILF" | "SLUT" | "BRAT"> = {
  MILF: "SLUT",
  SLUT: "BRAT",
  BRAT: "MILF",
};

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function isRegular(t?: CardType | string | null): t is "MILF" | "SLUT" | "BRAT" {
  return t === "MILF" || t === "SLUT" || t === "BRAT";
}

/**
 * Deterministic elemental/card-type multiplier for Street Siege.
 * Advantage grants +25% damage; disadvantage deals 88% (never useless).
 * CUMSLUT deals 108% vs regular types.
 */
export function computeTypeMultiplier(
  attackerType?: CardType | string | null,
  defenderType?: CardType | string | null
): number {
  if (!attackerType || !defenderType) return 1.0;
  if (attackerType === "CUMSLUT" && isRegular(defenderType)) return 1.08;
  if (isRegular(attackerType) && isRegular(defenderType)) {
    if (REGULAR_COUNTERS[attackerType] === defenderType) return 1.25;
    if (REGULAR_COUNTERS[defenderType] === attackerType) return 0.88;
  }
  return 1.0;
}

/**
 * Maps the 6 existing card attributes into Street Siege real-time stats:
 * - FACE    -> Attack damage
 * - POP     -> Attack speed (lower cooldown)
 * - KINK    -> Critical strike chance
 * - BREASTS (BUST) -> Max HP & defensive resistance
 * - NASTY   -> Special ability strength & knockback
 * - ASS     -> Attack range & energy/deploy utility
 */
export function computeDefenderStats(card: Performer): DefenderCombatStats {
  const a = card.attributes;
  const rarityMult = RARITY_POWER_MULT[card.rarity] ?? 1.0;
  const starMult = 1 + Math.max(0, (card.stars ?? 1) - 1) * 0.1;
  const scale = rarityMult * starMult;

  const face = clamp(a.face ?? 60, 1, 120);
  const ass = clamp(a.ass ?? 60, 1, 120);
  const kink = clamp(a.kink ?? 60, 1, 120);
  const bust = clamp(a.breasts ?? 60, 1, 120);
  const nasty = clamp(a.nasty ?? 60, 1, 120);
  const pop = clamp(a.pop ?? 60, 1, 120);

  const attackDamage = Math.round((14 + face * 0.34) * scale);
  const attackCooldown = Number(clamp(1.65 - pop * 0.0082, 0.58, 1.55).toFixed(2));
  const critChance = Number(clamp(0.05 + kink * 0.0028, 0.05, 0.42).toFixed(3));
  const critMultiplier = 1.65;
  const maxHp = Math.round((130 + bust * 2.15) * scale);
  const defenseReduction = Number(clamp(0.04 + bust * 0.0026, 0.04, 0.36).toFixed(3));
  const specialPower = Math.round((10 + nasty * 0.38) * scale);
  const knockback = Number(clamp(0.014 + nasty * 0.00035, 0.015, 0.06).toFixed(4));

  // ASS >= 68 grants ranged projectile attacks; lower ASS fights at closer range with faster deploy
  const isRanged = ass >= 68 || card.cardType === "SLUT" || card.cardType === "CUMSLUT";
  const attackRange = isRanged
    ? Number(clamp(0.28 + ass * 0.0028, 0.32, 0.62).toFixed(3))
    : Number(clamp(0.11 + ass * 0.001, 0.12, 0.22).toFixed(3));

  const assDiscount = Math.floor(ass / 22);
  const energyCost = Math.max(20, (RARITY_ENERGY_BASE[card.rarity] ?? 30) - assDiscount);
  const deployCooldown = Number(clamp(7.5 - ass * 0.025, 4.0, 7.5).toFixed(1));

  return {
    cardId: card.id,
    name: card.name,
    rarity: card.rarity,
    cardType: card.cardType ?? "UNCLASSIFIED",
    maxHp,
    attackDamage,
    attackCooldown,
    critChance,
    critMultiplier,
    defenseReduction,
    specialPower,
    knockback,
    attackRange,
    isRanged,
    energyCost,
    deployCooldown,
  };
}

export function calculateHitDamage(params: {
  baseDamage: number;
  attackerType?: CardType;
  defenderType?: CardType;
  defenderDefenseReduction?: number;
  critChance?: number;
  critMultiplier?: number;
  knockback?: number;
  knockbackResist?: number;
  roll?: number; // deterministic 0..1 roll for testing
  isSpecial?: boolean;
  specialPower?: number;
}): {
  damage: number;
  isCrit: boolean;
  knockback: number;
  typeMultiplier: number;
} {
  const typeMultiplier = computeTypeMultiplier(params.attackerType, params.defenderType);
  const roll = params.roll ?? 0.5;
  const isCrit = roll < (params.critChance ?? 0);
  const critMult = isCrit ? (params.critMultiplier ?? 1.6) : 1.0;
  const specialBonus = params.isSpecial ? (params.specialPower ?? 0) : 0;

  const raw = (params.baseDamage + specialBonus) * typeMultiplier * critMult;
  const mitigated = raw * (1 - clamp(params.defenderDefenseReduction ?? 0, 0, 0.6));
  const damage = Math.max(1, Math.round(mitigated));

  const kbRaw = (params.knockback ?? 0) * (params.isSpecial ? 1.5 : 1.0);
  const knockback = Number((kbRaw * (1 - clamp(params.knockbackResist ?? 0, 0, 0.95))).toFixed(4));

  return { damage, isCrit, knockback, typeMultiplier };
}

export function getEnemyTemplate(
  enemyClass: EnemyClass,
  waveNumber: number,
  levelNumber: number
): EnemyBaseStats {
  const levelScale = 1 + (Math.max(1, levelNumber) - 1) * 0.25;
  const waveScale = 1 + (Math.max(1, waveNumber) - 1) * 0.085;
  const totalScale = levelScale * waveScale;

  switch (enemyClass) {
    case "runner":
      return {
        enemyClass,
        label: "Street Runner",
        cardType: "BRAT",
        maxHp: Math.round(68 * totalScale),
        speed: 0.095,
        attackDamage: Math.round(9 * totalScale),
        attackRange: 0.075,
        attackCooldown: 0.85,
        breachDamage: 12,
        knockbackResist: 0.1,
        hasSpecial: false,
      };
    case "enforcer":
      return {
        enemyClass,
        label: "Heavy Enforcer",
        cardType: "MILF",
        maxHp: Math.round(235 * totalScale),
        speed: 0.036,
        attackDamage: Math.round(22 * totalScale),
        attackRange: 0.09,
        attackCooldown: 1.5,
        breachDamage: 25,
        knockbackResist: 0.65,
        hasSpecial: false,
      };
    case "gang_leader":
      return {
        enemyClass,
        label: waveNumber >= 10 ? "Syndicate Boss" : "Gang Lieutenant",
        cardType: "CUMSLUT",
        maxHp: Math.round((waveNumber >= 10 ? 540 : 380) * totalScale),
        speed: 0.032,
        attackDamage: Math.round((waveNumber >= 10 ? 30 : 24) * totalScale),
        attackRange: 0.14,
        attackCooldown: 1.35,
        breachDamage: 40,
        knockbackResist: 0.85,
        hasSpecial: true,
      };
    case "street_fighter":
    default:
      return {
        enemyClass: "street_fighter",
        label: "Street Fighter",
        cardType: "SLUT",
        maxHp: Math.round(112 * totalScale),
        speed: 0.056,
        attackDamage: Math.round(13 * totalScale),
        attackRange: 0.085,
        attackCooldown: 1.15,
        breachDamage: 15,
        knockbackResist: 0.2,
        hasSpecial: false,
      };
  }
}
