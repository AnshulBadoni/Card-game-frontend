import { describe, expect, it } from "vitest";
import type { Performer } from "../../types/game";
import {
  calculateHitDamage,
  computeDefenderStats,
  computeTypeMultiplier,
  getEnemyTemplate,
} from "../combat";
import { StreetSiegeEngine } from "../engine";
import { buildLevelWaves } from "../waves";

function makeCard(overrides: Partial<Performer> = {}): Performer {
  return {
    id: overrides.id ?? "card-1",
    name: overrides.name ?? "Nova",
    series: "Club",
    year: 2025,
    countryCode: "US",
    rarity: overrides.rarity ?? "Rare",
    cardType: overrides.cardType ?? "SLUT",
    overall: 80,
    stars: overrides.stars ?? 1,
    hearts: 3,
    maxHearts: 3,
    price: 100,
    attributes: {
      face: 80,
      ass: 78,
      kink: 72,
      breasts: 75,
      nasty: 70,
      pop: 82,
      ...(overrides.attributes ?? {}),
    },
    portraitUrl: "/assets/test.png",
  };
}

describe("Street Siege combat math", () => {
  it("maps all 6 card attributes deterministically", () => {
    const low = computeDefenderStats(
      makeCard({
        id: "low",
        attributes: { face: 40, ass: 40, kink: 40, breasts: 40, nasty: 40, pop: 40 },
      })
    );
    const high = computeDefenderStats(
      makeCard({
        id: "high",
        attributes: { face: 95, ass: 95, kink: 95, breasts: 95, nasty: 95, pop: 95 },
      })
    );

    expect(high.attackDamage).toBeGreaterThan(low.attackDamage);
    expect(high.attackCooldown).toBeLessThan(low.attackCooldown);
    expect(high.critChance).toBeGreaterThan(low.critChance);
    expect(high.maxHp).toBeGreaterThan(low.maxHp);
    expect(high.defenseReduction).toBeGreaterThan(low.defenseReduction);
    expect(high.specialPower).toBeGreaterThan(low.specialPower);
    expect(high.attackRange).toBeGreaterThan(low.attackRange);
  });

  it("applies type advantages without making other types useless", () => {
    expect(computeTypeMultiplier("MILF", "SLUT")).toBe(1.25);
    expect(computeTypeMultiplier("SLUT", "BRAT")).toBe(1.25);
    expect(computeTypeMultiplier("BRAT", "MILF")).toBe(1.25);
    expect(computeTypeMultiplier("SLUT", "MILF")).toBe(0.88);
    expect(computeTypeMultiplier("CUMSLUT", "MILF")).toBe(1.08);
  });

  it("calculates deterministic damage, crit, mitigation, and knockback", () => {
    const critHit = calculateHitDamage({
      baseDamage: 40,
      attackerType: "MILF",
      defenderType: "SLUT",
      defenderDefenseReduction: 0.2,
      critChance: 0.5,
      critMultiplier: 1.5,
      knockback: 0.04,
      knockbackResist: 0.25,
      roll: 0.1,
    });
    expect(critHit.isCrit).toBe(true);
    expect(critHit.typeMultiplier).toBe(1.25);
    expect(critHit.damage).toBe(60); // 40 * 1.25 * 1.5 * 0.8
    expect(critHit.knockback).toBe(0.03);
  });

  it("provides 4 distinct enemy classes with scaling", () => {
    const sf = getEnemyTemplate("street_fighter", 1, 1);
    const runner = getEnemyTemplate("runner", 3, 1);
    const enforcer = getEnemyTemplate("enforcer", 6, 1);
    const boss = getEnemyTemplate("gang_leader", 10, 1);

    expect(runner.speed).toBeGreaterThan(sf.speed);
    expect(enforcer.maxHp).toBeGreaterThan(sf.maxHp);
    expect(boss.hasSpecial).toBe(true);
    expect(boss.breachDamage).toBeGreaterThan(sf.breachDamage);
  });
});

describe("Street Siege wave progression", () => {
  it("builds 10 waves with boss encounters on waves 5 and 10", () => {
    const waves = buildLevelWaves(1);
    expect(waves).toHaveLength(10);
    expect(waves[4].isBossWave).toBe(true);
    expect(waves[4].spawns.some((s) => s.enemyClass === "gang_leader")).toBe(true);
    expect(waves[9].isBossWave).toBe(true);
    expect(waves[9].spawns.some((s) => s.enemyClass === "gang_leader")).toBe(true);
    expect(waves[2].spawns.some((s) => s.enemyClass === "runner")).toBe(true);
    expect(waves[5].spawns.some((s) => s.enemyClass === "enforcer")).toBe(true);
  });
});

describe("Street Siege real-time engine", () => {
  it("validates ownership, lane bounds, energy, duplicate deploy, and max 5 units", () => {
    const cards = [1, 2, 3, 4, 5, 6].map((n) =>
      makeCard({ id: `c-${n}`, name: `Unit ${n}`, rarity: "Common" })
    );
    const engine = new StreetSiegeEngine({ level: 1, ownedCards: cards });
    engine.energy = 150;

    expect(engine.deployCard("unowned", 0).ok).toBe(false);
    expect(engine.deployCard("c-1", 5).ok).toBe(false);
    expect(engine.deployCard("c-1", 2).ok).toBe(true);
    expect(engine.deployCard("c-1", 1).ok).toBe(false); // already active

    expect(engine.deployCard("c-2", 0).ok).toBe(true);
    expect(engine.deployCard("c-3", 1).ok).toBe(true);
    expect(engine.deployCard("c-4", 3).ok).toBe(true);
    expect(engine.deployCard("c-5", 4).ok).toBe(true);
    expect(engine.deployCard("c-6", 0).ok).toBe(false); // max 5 active
  });

  it("moves enemies left, blocks/combats in lane, and triggers defeat on front breach", () => {
    const card = makeCard({
      id: "c-1",
      rarity: "Epic",
      attributes: { face: 95, ass: 85, kink: 80, breasts: 90, nasty: 80, pop: 90 },
    });
    const engine = new StreetSiegeEngine({ level: 1, ownedCards: [card] });
    engine.deployCard("c-1", 2);

    const enemy = engine.spawnEnemy("street_fighter", 2);
    const startX = enemy.x;

    // Advance simulation so enemy walks left and gets attacked
    for (let i = 0; i < 140; i++) {
      engine.update(0.05);
    }
    expect(enemy.x).toBeLessThan(startX);
    expect(engine.damageDealt).toBeGreaterThan(0);

    // Pause freezes simulation
    const energyBeforePause = engine.energy;
    engine.setPaused(true);
    engine.update(0.05);
    expect(engine.energy).toBe(energyBeforePause);
    engine.setPaused(false);

    // Breach front integrity to 0 triggers defeat
    engine.frontIntegrity = 10;
    const breacher = engine.spawnEnemy("gang_leader", 0);
    breacher.x = 0.05;
    engine.update(0.05);
    expect(engine.frontIntegrity).toBe(0);
    expect(engine.status).toBe("defeat");
  });

  it("triggers victory when final wave enemies are defeated", () => {
    const card = makeCard({ id: "c-1" });
    const engine = new StreetSiegeEngine({ level: 1, ownedCards: [card] });
    engine.currentWaveIndex = 9;
    engine.spawnedInWave = engine.waves[9].spawns.length;
    engine.enemies = [];

    engine.update(0.05);
    expect(engine.status).toBe("victory");
  });
});
