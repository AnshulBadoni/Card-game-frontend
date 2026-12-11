import type { CardType, Performer } from "../types/game";
import { calculateHitDamage, computeDefenderStats, getEnemyTemplate } from "./combat";
import type {
  EnemyClass,
  EnemyUnit,
  FloatingText,
  FriendlyUnit,
  Projectile,
  StreetSiegeHudSnapshot,
  WaveDefinition,
} from "./types";
import { buildLevelWaves, getTerritoryConfig } from "./waves";

const LANE_DEPLOY_SLOTS = [0.16, 0.24, 0.32, 0.4, 0.48];
const FRONT_BOUNDARY_X = 0.06;
const MAX_FRIENDLY_UNITS = 5;
const MAX_ENERGY = 150;
const INITIAL_ENERGY = 65;
const ENERGY_REGEN_PER_SEC = 9.0;

const TYPE_PROJECTILE_COLOR: Record<CardType, string> = {
  MILF: "#f59e0b",
  SLUT: "#f43f5e",
  BRAT: "#38bdf8",
  CUMSLUT: "#e879f9",
  UNCLASSIFIED: "#a1a1aa",
};

export interface StreetSiegeEngineOptions {
  level: number;
  ownedCards: Performer[];
  onHudUpdate?: (snapshot: StreetSiegeHudSnapshot) => void;
  onMatchEnd?: (snapshot: StreetSiegeHudSnapshot, deployedCardIds: string[]) => void;
}

export class StreetSiegeEngine {
  readonly level: number;
  readonly territoryName: string;
  readonly waves: WaveDefinition[];
  private ownedCardMap: Map<string, Performer>;

  status: StreetSiegeHudSnapshot["status"] = "playing";
  speedMultiplier: 1 | 2 = 1;
  frontIntegrity = 100;
  readonly maxFrontIntegrity = 100;
  energy = INITIAL_ENERGY;
  readonly maxEnergy = MAX_ENERGY;

  currentWaveIndex = 0; // 0..9
  waveElapsed = 0;
  spawnedInWave = 0;
  nextWaveCountdown = 0;

  friendlies: FriendlyUnit[] = [];
  enemies: EnemyUnit[] = [];
  projectiles: Projectile[] = [];
  floatingTexts: FloatingText[] = [];

  cardCooldowns: Map<string, number> = new Map();
  deployedCardHistory: Set<string> = new Set();

  enemiesDefeated = 0;
  damageDealt = 0;
  screenShakeTimer = 0;
  elapsedTime = 0;

  private idSeq = 1;
  private hudSyncTimer = 0;
  private endNotified = false;
  private onHudUpdate?: (snapshot: StreetSiegeHudSnapshot) => void;
  private onMatchEnd?: (snapshot: StreetSiegeHudSnapshot, deployedCardIds: string[]) => void;

  constructor(options: StreetSiegeEngineOptions) {
    this.level = options.level;
    this.territoryName = getTerritoryConfig(options.level).name;
    this.waves = buildLevelWaves(options.level);
    this.ownedCardMap = new Map(options.ownedCards.map((c) => [c.id, c]));
    this.onHudUpdate = options.onHudUpdate;
    this.onMatchEnd = options.onMatchEnd;
  }

  private nextId(prefix: string): string {
    return `${prefix}-${this.idSeq++}`;
  }

  setPaused(paused: boolean): void {
    if (this.status === "victory" || this.status === "defeat") return;
    this.status = paused ? "paused" : "playing";
    this.emitHud();
  }

  togglePause(): void {
    this.setPaused(this.status !== "paused");
  }

  setSpeedMultiplier(speed: 1 | 2): void {
    this.speedMultiplier = speed;
    this.emitHud();
  }

  canDeployCard(cardId: string, lane: number): { ok: boolean; reason?: string } {
    if (this.status !== "playing") return { ok: false, reason: "Match is not active" };
    if (lane < 0 || lane > 4) return { ok: false, reason: "Invalid lane" };
    const card = this.ownedCardMap.get(cardId);
    if (!card) return { ok: false, reason: "Card not owned" };
    if (this.friendlies.filter((f) => !f.defeated).length >= MAX_FRIENDLY_UNITS) {
      return { ok: false, reason: "Max 5 active defenders" };
    }
    if (this.friendlies.some((f) => !f.defeated && f.card.id === cardId)) {
      return { ok: false, reason: "Already deployed on the field" };
    }
    const cd = this.cardCooldowns.get(cardId) ?? 0;
    if (cd > 0.05) {
      return { ok: false, reason: `Cooldown ${cd.toFixed(1)}s` };
    }
    const stats = computeDefenderStats(card);
    if (this.energy < stats.energyCost) {
      return { ok: false, reason: `Need ${stats.energyCost} Energy` };
    }
    return { ok: true };
  }

  deployCard(cardId: string, lane: number): { ok: boolean; reason?: string } {
    const check = this.canDeployCard(cardId, lane);
    if (!check.ok) return check;

    const card = this.ownedCardMap.get(cardId)!;
    const stats = computeDefenderStats(card);

    // Find open slot X in this lane so multiple units in one lane don't stack
    const occupiedXs = this.friendlies
      .filter((f) => !f.defeated && f.lane === lane)
      .map((f) => f.x);
    const slotX =
      LANE_DEPLOY_SLOTS.find((sx) => occupiedXs.every((ox) => Math.abs(ox - sx) > 0.05)) ??
      0.16;

    this.energy = Math.max(0, this.energy - stats.energyCost);
    this.cardCooldowns.set(cardId, stats.deployCooldown);
    this.deployedCardHistory.add(cardId);

    this.friendlies.push({
      instanceId: this.nextId("ally"),
      card,
      stats,
      lane,
      x: slotX,
      hp: stats.maxHp,
      maxHp: stats.maxHp,
      attackTimer: 0.25,
      hitFlashTimer: 0,
      animState: "idle",
      animTimer: 0,
      attackCount: 0,
      defeated: false,
      defeatTimer: 0,
    });

    this.addFloatingText(lane, slotX, "DEPLOYED!", "#38bdf8");
    this.emitHud();
    return { ok: true };
  }

  spawnEnemy(enemyClass: EnemyClass, lane: number): EnemyUnit {
    const waveNumber = this.currentWaveIndex + 1;
    const tpl = getEnemyTemplate(enemyClass, waveNumber, this.level);
    const enemy: EnemyUnit = {
      instanceId: this.nextId("enemy"),
      enemyClass,
      label: tpl.label,
      cardType: tpl.cardType,
      lane,
      x: 0.98,
      hp: tpl.maxHp,
      maxHp: tpl.maxHp,
      speed: tpl.speed,
      attackDamage: tpl.attackDamage,
      attackRange: tpl.attackRange,
      attackCooldown: tpl.attackCooldown,
      breachDamage: tpl.breachDamage,
      knockbackResist: tpl.knockbackResist,
      hasSpecial: tpl.hasSpecial,
      attackTimer: 0.4,
      specialTimer: 5.0,
      hitFlashTimer: 0,
      knockbackVelocity: 0,
      animState: enemyClass === "runner" ? "run" : "walk",
      animTimer: 0,
      defeated: false,
      defeatTimer: 0,
    };
    this.enemies.push(enemy);
    return enemy;
  }

  private addFloatingText(lane: number, x: number, text: string, color: string): void {
    this.floatingTexts.push({
      id: this.nextId("ft"),
      lane,
      x,
      yOffset: 0,
      text,
      color,
      ttl: 0.85,
      maxTtl: 0.85,
    });
  }

  update(rawDt: number): void {
    if (this.status !== "playing") return;

    // Clamp rawDt so tab-switching doesn't cause huge simulation jumps
    const dt = Math.min(0.05, Math.max(0, rawDt)) * this.speedMultiplier;
    if (dt <= 0) return;

    this.elapsedTime += dt;
    this.screenShakeTimer = Math.max(0, this.screenShakeTimer - dt);

    // 1. Regenerate energy & tick card cooldowns
    this.energy = Math.min(this.maxEnergy, this.energy + ENERGY_REGEN_PER_SEC * dt);
    for (const [cid, cd] of this.cardCooldowns.entries()) {
      const next = cd - dt;
      if (next <= 0) this.cardCooldowns.delete(cid);
      else this.cardCooldowns.set(cid, next);
    }

    // 2. Wave spawning & progression
    this.updateWaves(dt);

    // 3. Friendly units attack
    this.updateFriendlies(dt);

    // 4. Projectiles move & collide
    this.updateProjectiles(dt);

    // 5. Enemies move, collide, attack, or breach front
    this.updateEnemies(dt);

    // 6. Floating texts & cleanup
    for (const ft of this.floatingTexts) {
      ft.ttl -= dt;
      ft.yOffset -= 24 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.ttl > 0);
    this.friendlies = this.friendlies.filter((f) => !f.defeated || f.defeatTimer > 0);
    this.enemies = this.enemies.filter((e) => !e.defeated || e.defeatTimer > 0);

    // 7. Check defeat / victory
    if (this.frontIntegrity <= 0) {
      this.frontIntegrity = 0;
      this.status = "defeat";
      this.finishMatch();
      return;
    }

    const currentWave = this.waves[this.currentWaveIndex];
    const allSpawnedInFinalWave =
      this.currentWaveIndex === this.waves.length - 1 &&
      this.spawnedInWave >= currentWave.spawns.length;
    const livingEnemies = this.enemies.filter((e) => !e.defeated).length;

    if (allSpawnedInFinalWave && livingEnemies === 0) {
      this.status = "victory";
      this.finishMatch();
      return;
    }

    // 8. Throttled HUD sync (~10Hz)
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.1) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateWaves(dt: number): void {
    const wave = this.waves[this.currentWaveIndex];
    if (!wave) return;

    if (this.nextWaveCountdown > 0) {
      this.nextWaveCountdown -= dt;
      if (this.nextWaveCountdown <= 0) {
        this.nextWaveCountdown = 0;
        if (this.currentWaveIndex < this.waves.length - 1) {
          this.currentWaveIndex += 1;
          this.waveElapsed = 0;
          this.spawnedInWave = 0;
          this.emitHud();
        }
      }
      return;
    }

    this.waveElapsed += dt;
    while (
      this.spawnedInWave < wave.spawns.length &&
      this.waveElapsed >= wave.spawns[this.spawnedInWave].delay
    ) {
      const entry = wave.spawns[this.spawnedInWave];
      this.spawnEnemy(entry.enemyClass, entry.lane);
      this.spawnedInWave += 1;
    }

    const livingEnemies = this.enemies.filter((e) => !e.defeated).length;
    if (
      this.spawnedInWave >= wave.spawns.length &&
      livingEnemies === 0 &&
      this.currentWaveIndex < this.waves.length - 1
    ) {
      this.nextWaveCountdown = 3.2;
      this.emitHud();
    }
  }

  private updateFriendlies(dt: number): void {
    for (const ally of this.friendlies) {
      if (ally.defeated) {
        ally.defeatTimer -= dt;
        continue;
      }

      ally.hitFlashTimer = Math.max(0, ally.hitFlashTimer - dt);
      ally.animTimer = Math.max(0, ally.animTimer - dt);
      if (ally.animTimer <= 0) {
        ally.animState = "idle";
      }

      ally.attackTimer -= dt;
      if (ally.attackTimer > 0) continue;

      // Find closest enemy in same lane within attack range
      const target = this.enemies
        .filter(
          (e) =>
            !e.defeated &&
            e.lane === ally.lane &&
            e.x >= ally.x - 0.03 &&
            e.x - ally.x <= ally.stats.attackRange
        )
        .sort((a, b) => a.x - b.x)[0];

      if (!target) continue;

      ally.attackTimer = ally.stats.attackCooldown;
      ally.attackCount += 1;
      const isSpecial = ally.attackCount % 3 === 0;
      ally.animState = isSpecial ? "special" : "attack";
      ally.animTimer = 0.28;

      const roll = ((ally.attackCount * 37 + Math.floor(this.elapsedTime * 10)) % 100) / 100;
      const hit = calculateHitDamage({
        baseDamage: ally.stats.attackDamage,
        attackerType: ally.stats.cardType,
        defenderType: target.cardType,
        critChance: ally.stats.critChance,
        critMultiplier: ally.stats.critMultiplier,
        knockback: ally.stats.knockback,
        knockbackResist: target.knockbackResist,
        roll,
        isSpecial,
        specialPower: ally.stats.specialPower,
      });

      if (ally.stats.isRanged) {
        this.projectiles.push({
          id: this.nextId("proj"),
          lane: ally.lane,
          x: ally.x + 0.03,
          targetX: target.x,
          speed: 0.72,
          damage: hit.damage,
          isCrit: hit.isCrit,
          knockback: hit.knockback,
          cardType: ally.stats.cardType,
          color: TYPE_PROJECTILE_COLOR[ally.stats.cardType],
          isSpecial,
        });
      } else {
        this.applyDamageToEnemy(target, hit.damage, hit.isCrit, hit.knockback, isSpecial);
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const remaining: Projectile[] = [];
    for (const proj of this.projectiles) {
      proj.x += proj.speed * dt;

      const hitEnemy = this.enemies
        .filter((e) => !e.defeated && e.lane === proj.lane && Math.abs(e.x - proj.x) <= 0.035)
        .sort((a, b) => a.x - b.x)[0];

      if (hitEnemy) {
        this.applyDamageToEnemy(
          hitEnemy,
          proj.damage,
          proj.isCrit,
          proj.knockback,
          proj.isSpecial
        );
        continue;
      }

      if (proj.x <= 1.02) {
        remaining.push(proj);
      }
    }
    this.projectiles = remaining;
  }

  private applyDamageToEnemy(
    enemy: EnemyUnit,
    damage: number,
    isCrit: boolean,
    knockback: number,
    isSpecial: boolean
  ): void {
    if (enemy.defeated) return;
    enemy.hp = Math.max(0, enemy.hp - damage);
    enemy.hitFlashTimer = 0.16;
    enemy.animState = "hit";
    enemy.animTimer = 0.16;
    enemy.x = Math.min(0.98, enemy.x + knockback);
    this.damageDealt += damage;

    this.addFloatingText(
      enemy.lane,
      enemy.x,
      isCrit ? `CRIT -${damage}` : isSpecial ? `SKILL -${damage}` : `-${damage}`,
      isCrit ? "#fbbf24" : isSpecial ? "#f43f5e" : "#ffffff"
    );

    if (enemy.hp <= 0) {
      enemy.defeated = true;
      enemy.animState = "defeat";
      enemy.defeatTimer = 0.45;
      this.enemiesDefeated += 1;
      // Small energy bonus on enemy takedown to reward active defense
      this.energy = Math.min(this.maxEnergy, this.energy + 4);
    }
  }

  private updateEnemies(dt: number): void {
    for (const enemy of this.enemies) {
      if (enemy.defeated) {
        enemy.defeatTimer -= dt;
        continue;
      }

      enemy.hitFlashTimer = Math.max(0, enemy.hitFlashTimer - dt);
      enemy.animTimer = Math.max(0, enemy.animTimer - dt);
      enemy.attackTimer = Math.max(0, enemy.attackTimer - dt);

      // Boss special shockwave
      if (enemy.hasSpecial) {
        enemy.specialTimer -= dt;
        if (enemy.specialTimer <= 0) {
          enemy.specialTimer = 5.5;
          enemy.animState = "special";
          enemy.animTimer = 0.4;
          const nearbyAllies = this.friendlies.filter(
            (f) => !f.defeated && Math.abs(f.lane - enemy.lane) <= 1 && Math.abs(f.x - enemy.x) <= 0.25
          );
          for (const ally of nearbyAllies) {
            const hit = calculateHitDamage({
              baseDamage: Math.round(enemy.attackDamage * 0.75),
              attackerType: enemy.cardType,
              defenderType: ally.stats.cardType,
              defenderDefenseReduction: ally.stats.defenseReduction,
            });
            this.applyDamageToFriendly(ally, hit.damage);
          }
          if (nearbyAllies.length > 0) {
            this.addFloatingText(enemy.lane, enemy.x, "SHOCKWAVE!", "#f43f5e");
          }
        }
      }

      // Check if blocked by a friendly defender ahead in the same lane
      const blocker = this.friendlies
        .filter(
          (f) =>
            !f.defeated &&
            f.lane === enemy.lane &&
            f.x <= enemy.x + 0.02 &&
            enemy.x - f.x <= enemy.attackRange
        )
        .sort((a, b) => b.x - a.x)[0];

      if (blocker) {
        if (enemy.attackTimer <= 0) {
          enemy.attackTimer = enemy.attackCooldown;
          enemy.animState = "attack";
          enemy.animTimer = 0.26;

          const hit = calculateHitDamage({
            baseDamage: enemy.attackDamage,
            attackerType: enemy.cardType,
            defenderType: blocker.stats.cardType,
            defenderDefenseReduction: blocker.stats.defenseReduction,
          });
          this.applyDamageToFriendly(blocker, hit.damage);
        }
      } else {
        if (enemy.animTimer <= 0) {
          enemy.animState = enemy.enemyClass === "runner" ? "run" : "walk";
        }
        enemy.x -= enemy.speed * dt;
      }

      // Check breach of left defended territory
      if (enemy.x <= FRONT_BOUNDARY_X) {
        this.frontIntegrity = Math.max(0, this.frontIntegrity - enemy.breachDamage);
        this.screenShakeTimer = 0.3;
        this.addFloatingText(enemy.lane, FRONT_BOUNDARY_X + 0.03, `BREACH -${enemy.breachDamage}`, "#ef4444");
        enemy.defeated = true;
        enemy.defeatTimer = 0;
        this.emitHud();
      }
    }
  }

  private applyDamageToFriendly(ally: FriendlyUnit, damage: number): void {
    if (ally.defeated) return;
    ally.hp = Math.max(0, ally.hp - damage);
    ally.hitFlashTimer = 0.16;
    ally.animState = "hit";
    ally.animTimer = 0.16;
    this.addFloatingText(ally.lane, ally.x, `-${damage}`, "#fda4af");

    if (ally.hp <= 0) {
      ally.defeated = true;
      ally.animState = "defeat";
      ally.defeatTimer = 0.45;
      this.emitHud();
    }
  }

  getHudSnapshot(): StreetSiegeHudSnapshot {
    const wave = this.waves[this.currentWaveIndex];
    const unspawned = wave ? Math.max(0, wave.spawns.length - this.spawnedInWave) : 0;
    const living = this.enemies.filter((e) => !e.defeated).length;

    const cooldowns: Record<string, number> = {};
    for (const [id, cd] of this.cardCooldowns.entries()) {
      cooldowns[id] = Number(cd.toFixed(1));
    }

    return {
      status: this.status,
      level: this.level,
      territoryName: this.territoryName,
      currentWave: this.currentWaveIndex + 1,
      totalWaves: this.waves.length,
      enemiesRemaining: unspawned + living,
      nextWaveCountdown: Number(this.nextWaveCountdown.toFixed(1)),
      frontIntegrity: this.frontIntegrity,
      maxFrontIntegrity: this.maxFrontIntegrity,
      energy: Math.floor(this.energy),
      maxEnergy: this.maxEnergy,
      activeFriendlyCount: this.friendlies.filter((f) => !f.defeated).length,
      maxFriendlyCount: MAX_FRIENDLY_UNITS,
      activeCardIds: this.friendlies.filter((f) => !f.defeated).map((f) => f.card.id),
      cardCooldowns: cooldowns,
      enemiesDefeated: this.enemiesDefeated,
      damageDealt: this.damageDealt,
      speedMultiplier: this.speedMultiplier,
    };
  }

  private emitHud(): void {
    this.onHudUpdate?.(this.getHudSnapshot());
  }

  private finishMatch(): void {
    const snap = this.getHudSnapshot();
    this.onHudUpdate?.(snap);
    if (!this.endNotified) {
      this.endNotified = true;
      this.onMatchEnd?.(snap, Array.from(this.deployedCardHistory));
    }
  }
}
