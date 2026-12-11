import type { CardType } from "../types/game";
import type { StreetSiegeEngine } from "./engine";
import type { EnemyUnit, FriendlyUnit, Projectile } from "./types";

const LANE_COUNT = 5;
const SKY_RATIO = 0.2;

const TYPE_COLORS: Record<CardType, { primary: string; accent: string }> = {
  MILF: { primary: "#d97706", accent: "#fde68a" },
  SLUT: { primary: "#e11d48", accent: "#fda4af" },
  BRAT: { primary: "#0284c7", accent: "#7dd3fc" },
  CUMSLUT: { primary: "#a21caf", accent: "#f0abfc" },
  UNCLASSIFIED: { primary: "#52525b", accent: "#d4d4d8" },
};

export interface RenderOptions {
  hoveredLane: number | null;
  hasSelectedCard: boolean;
}

export function getLaneFromCanvasY(y: number, height: number): number | null {
  const streetTop = height * SKY_RATIO;
  const streetHeight = height - streetTop;
  if (y < streetTop || y > height || streetHeight <= 0) return null;
  const lane = Math.floor(((y - streetTop) / streetHeight) * LANE_COUNT);
  return Math.max(0, Math.min(LANE_COUNT - 1, lane));
}

export function renderStreetSiege(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  engine: StreetSiegeEngine,
  opts: RenderOptions
): void {
  ctx.save();

  // Subtle camera shake on territory breach
  if (engine.screenShakeTimer > 0) {
    const mag = engine.screenShakeTimer * 16;
    ctx.translate(
      Math.sin(engine.elapsedTime * 75) * mag,
      Math.cos(engine.elapsedTime * 60) * mag * 0.5
    );
  }

  const streetTop = height * SKY_RATIO;
  const streetHeight = height - streetTop;
  const laneHeight = streetHeight / LANE_COUNT;

  drawUrbanBackdrop(ctx, width, streetTop, engine.elapsedTime);
  drawStreetLanes(ctx, width, streetTop, streetHeight, laneHeight, engine, opts);

  // Sort units lane-by-lane for clean depth
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    const laneCenterY = streetTop + lane * laneHeight + laneHeight * 0.56;

    const alliesInLane = engine.friendlies.filter((f) => f.lane === lane);
    for (const ally of alliesInLane) {
      drawFriendlyUnit(ctx, ally, width, laneCenterY, laneHeight, engine.elapsedTime);
    }

    const enemiesInLane = engine.enemies.filter((e) => e.lane === lane);
    for (const enemy of enemiesInLane) {
      drawEnemyUnit(ctx, enemy, width, laneCenterY, laneHeight, engine.elapsedTime);
    }

    const projsInLane = engine.projectiles.filter((p) => p.lane === lane);
    for (const proj of projsInLane) {
      drawProjectile(ctx, proj, width, laneCenterY);
    }
  }

  // Floating combat numbers
  for (const ft of engine.floatingTexts) {
    const px = ft.x * width;
    const py = streetTop + ft.lane * laneHeight + laneHeight * 0.3 + ft.yOffset;
    const alpha = Math.max(0, Math.min(1, ft.ttl / ft.maxTtl));
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = "bold 12px Inter, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(0,0,0,0.85)";
    ctx.strokeText(ft.text, px, py);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, px, py);
    ctx.restore();
  }

  ctx.restore();
}

function drawUrbanBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  streetTop: number,
  time: number
): void {
  // Twilight sky
  const skyGrad = ctx.createLinearGradient(0, 0, 0, streetTop);
  skyGrad.addColorStop(0, "#080a10");
  skyGrad.addColorStop(1, "#141824");
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, width, streetTop);

  // Building silhouettes & shopfronts
  const buildingCount = 10;
  const bw = width / buildingCount;
  for (let i = 0; i < buildingCount; i++) {
    const bx = i * bw;
    const bh = streetTop * (0.58 + ((i * 19) % 35) / 100);
    const by = streetTop - bh;

    ctx.fillStyle = i % 2 === 0 ? "#11141e" : "#151926";
    ctx.fillRect(bx + 1, by, bw - 2, bh);

    // Lit windows
    ctx.fillStyle = "rgba(251, 191, 36, 0.22)";
    for (let wy = by + 8; wy < streetTop - 18; wy += 12) {
      for (let wx = bx + 8; wx < bx + bw - 12; wx += 14) {
        if ((wx + wy + i) % 3 !== 0) {
          ctx.fillRect(wx, wy, 6, 7);
        }
      }
    }

    // Shopfront neon sign on select buildings
    if (i === 1 || i === 5 || i === 8) {
      const signText = i === 1 ? "CLUB" : i === 5 ? "24H" : "BAR";
      const signColor = i === 1 ? "#f43f5e" : i === 5 ? "#38bdf8" : "#f59e0b";
      ctx.fillStyle = "#0b0d14";
      ctx.fillRect(bx + 10, streetTop - 20, bw - 20, 14);
      ctx.strokeStyle = signColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 10, streetTop - 20, bw - 20, 14);
      ctx.fillStyle = signColor;
      ctx.font = "bold 9px Inter, system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(signText, bx + bw / 2, streetTop - 10);
    }
  }

  // Sidewalk curb & streetlights
  ctx.fillStyle = "#222633";
  ctx.fillRect(0, streetTop - 6, width, 6);

  const lampStep = width / 4;
  for (let lx = lampStep * 0.5; lx < width; lx += lampStep) {
    ctx.fillStyle = "#3f4656";
    ctx.fillRect(lx - 2, streetTop - 38, 3, 32);
    ctx.fillRect(lx - 2, streetTop - 38, 12, 3);

    const pulse = 0.12 + Math.sin(time * 2 + lx) * 0.02;
    const cone = ctx.createRadialGradient(lx + 8, streetTop - 34, 2, lx + 8, streetTop + 18, 65);
    cone.addColorStop(0, `rgba(251, 191, 36, ${pulse + 0.15})`);
    cone.addColorStop(1, "rgba(251, 191, 36, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(lx + 8, streetTop - 10, 65, 0, Math.PI * 2);
    ctx.fill();
  }

  // Abandoned car prop on the upper shoulder
  const carX = width * 0.62;
  const carY = streetTop - 16;
  ctx.fillStyle = "#272c3a";
  ctx.fillRect(carX, carY, 54, 13);
  ctx.fillRect(carX + 10, carY - 8, 30, 9);
  ctx.fillStyle = "#0b0d12";
  ctx.beginPath();
  ctx.arc(carX + 12, carY + 13, 5, 0, Math.PI * 2);
  ctx.arc(carX + 42, carY + 13, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawStreetLanes(
  ctx: CanvasRenderingContext2D,
  width: number,
  streetTop: number,
  streetHeight: number,
  laneHeight: number,
  engine: StreetSiegeEngine,
  opts: RenderOptions
): void {
  // Road asphalt
  ctx.fillStyle = "#161922";
  ctx.fillRect(0, streetTop, width, streetHeight);

  // Alternating subtle lane shading + hover highlight
  for (let i = 0; i < LANE_COUNT; i++) {
    const ly = streetTop + i * laneHeight;
    if (i % 2 === 1) {
      ctx.fillStyle = "rgba(255,255,255,0.02)";
      ctx.fillRect(0, ly, width, laneHeight);
    }
    if (opts.hasSelectedCard && opts.hoveredLane === i) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.12)";
      ctx.fillRect(0, ly, width, laneHeight);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.45)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(2, ly + 1, width - 4, laneHeight - 2);
    }

    // Dashed lane divider
    if (i > 0) {
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1.5;
      ctx.setLineDash([14, 14]);
      ctx.beginPath();
      ctx.moveTo(width * 0.08, ly);
      ctx.lineTo(width, ly);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Left defended territory boundary + barricade
  const boundaryX = width * 0.06;
  const integrityRatio = engine.frontIntegrity / engine.maxFrontIntegrity;
  const barColor =
    integrityRatio > 0.5 ? "#f59e0b" : integrityRatio > 0.25 ? "#f97316" : "#ef4444";

  ctx.fillStyle = "rgba(244, 63, 94, 0.08)";
  ctx.fillRect(0, streetTop, boundaryX, streetHeight);

  // Hazard-striped street barricade posts
  for (let i = 0; i < LANE_COUNT; i++) {
    const by = streetTop + i * laneHeight + 8;
    const bh = laneHeight - 16;
    ctx.fillStyle = "#27272a";
    ctx.fillRect(boundaryX - 8, by, 8, bh);
    ctx.fillStyle = barColor;
    ctx.fillRect(boundaryX - 3, by, 3, bh);
  }

  // Right enemy spawn zone indicator
  ctx.fillStyle = "rgba(225, 29, 72, 0.06)";
  ctx.fillRect(width * 0.94, streetTop, width * 0.06, streetHeight);
}

function drawFriendlyUnit(
  ctx: CanvasRenderingContext2D,
  ally: FriendlyUnit,
  width: number,
  centerY: number,
  laneHeight: number,
  time: number
): void {
  const x = ally.x * width;
  const scale = Math.min(1.15, Math.max(0.75, laneHeight / 78));
  const colors = TYPE_COLORS[ally.stats.cardType];

  ctx.save();
  ctx.translate(x, centerY);
  if (ally.defeated) {
    ctx.globalAlpha = Math.max(0, ally.defeatTimer / 0.45);
    ctx.rotate(-0.5);
  }

  const bob = ally.animState === "idle" ? Math.sin(time * 4 + ally.lane) * 2 : 0;
  const lunge = ally.animState === "attack" || ally.animState === "special" ? 7 : 0;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.beginPath();
  ctx.ellipse(0, 18 * scale, 15 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Special burst ring
  if (ally.animState === "special") {
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lunge, -4 * scale, 22 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Body rig (consistent 2D defender proportions)
  ctx.save();
  ctx.translate(lunge, bob);
  ctx.scale(scale, scale);

  // Legs
  ctx.fillStyle = "#18181b";
  ctx.fillRect(-7, 4, 5, 13);
  ctx.fillRect(2, 4, 5, 13);

  // Torso / Jacket
  ctx.fillStyle = ally.hitFlashTimer > 0 ? "#ffffff" : colors.primary;
  ctx.beginPath();
  ctx.roundRect(-10, -14, 20, 20, 5);
  ctx.fill();

  // Head
  ctx.fillStyle = ally.hitFlashTimer > 0 ? "#ffffff" : "#f5d0b5";
  ctx.beginPath();
  ctx.arc(0, -21, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Hair / Visor accent
  ctx.fillStyle = colors.accent;
  ctx.fillRect(-7, -28, 14, 5);

  // Weapon / Ranged emitter
  ctx.fillStyle = "#e4e4e7";
  if (ally.stats.isRanged) {
    ctx.fillRect(8, -9, 13, 4);
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(21, -7, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.save();
    ctx.translate(9, -6);
    ctx.rotate(ally.animState === "attack" ? 0.8 : -0.3);
    ctx.fillRect(0, -14, 4, 16);
    ctx.restore();
  }

  ctx.restore();

  // Compact HP bar & short name
  const barW = 34 * scale;
  const hpRatio = Math.max(0, ally.hp / ally.maxHp);
  ctx.fillStyle = "rgba(0,0,0,0.75)";
  ctx.fillRect(-barW / 2, -37 * scale, barW, 4);
  ctx.fillStyle = hpRatio > 0.4 ? "#22c55e" : "#ef4444";
  ctx.fillRect(-barW / 2, -37 * scale, barW * hpRatio, 4);

  ctx.font = "bold 9px Inter, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillStyle = "#e4e4e7";
  ctx.fillText(ally.card.name.split(" ")[0], 0, 29 * scale);

  ctx.restore();
}

function drawEnemyUnit(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyUnit,
  width: number,
  centerY: number,
  laneHeight: number,
  time: number
): void {
  const x = enemy.x * width;
  const baseScale = Math.min(1.15, Math.max(0.75, laneHeight / 78));
  const classScale =
    enemy.enemyClass === "gang_leader"
      ? 1.32
      : enemy.enemyClass === "enforcer"
      ? 1.16
      : enemy.enemyClass === "runner"
      ? 0.92
      : 1.0;
  const scale = baseScale * classScale;

  ctx.save();
  ctx.translate(x, centerY);
  if (enemy.defeated) {
    ctx.globalAlpha = Math.max(0, enemy.defeatTimer / 0.45);
    ctx.rotate(0.6);
  }

  const walkFreq = enemy.enemyClass === "runner" ? 14 : 7;
  const stride = enemy.animState === "walk" || enemy.animState === "run" ? Math.sin(time * walkFreq + enemy.lane) * 4 : 0;
  const lunge = enemy.animState === "attack" ? -7 : 0;

  // Ground shadow
  ctx.fillStyle = "rgba(0,0,0,0.5)";
  ctx.beginPath();
  ctx.ellipse(0, 18 * scale, 15 * scale, 5 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Gang leader shockwave visual
  if (enemy.enemyClass === "gang_leader" && enemy.animState === "special") {
    ctx.strokeStyle = "#f43f5e";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 32 * scale, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(lunge, 0);
  ctx.scale(scale, scale);

  const jacketColor =
    enemy.hitFlashTimer > 0
      ? "#ffffff"
      : enemy.enemyClass === "runner"
      ? "#06b6d4"
      : enemy.enemyClass === "enforcer"
      ? "#52525b"
      : enemy.enemyClass === "gang_leader"
      ? "#9f1239"
      : "#b91c1c";

  // Animated legs
  ctx.fillStyle = "#09090b";
  ctx.fillRect(-6 - stride * 0.5, 4, 5, 13);
  ctx.fillRect(2 + stride * 0.5, 4, 5, 13);

  // Torso
  ctx.fillStyle = jacketColor;
  ctx.beginPath();
  ctx.roundRect(-10, -14, 20, 20, 4);
  ctx.fill();

  // Enforcer riot shield
  if (enemy.enemyClass === "enforcer") {
    ctx.fillStyle = "#27272a";
    ctx.strokeStyle = "#a1a1aa";
    ctx.lineWidth = 1.5;
    ctx.fillRect(-15, -13, 6, 22);
    ctx.strokeRect(-15, -13, 6, 22);
  }

  // Head
  ctx.fillStyle = enemy.hitFlashTimer > 0 ? "#ffffff" : "#d6b49c";
  ctx.beginPath();
  ctx.arc(0, -21, 7.5, 0, Math.PI * 2);
  ctx.fill();

  // Boss crown / bandanna
  if (enemy.enemyClass === "gang_leader") {
    ctx.fillStyle = "#fbbf24";
    ctx.fillRect(-8, -30, 16, 4);
  } else {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(-7, -26, 14, 4);
  }

  // Weapon facing left
  ctx.fillStyle = "#d4d4d8";
  ctx.save();
  ctx.translate(-10, -6);
  ctx.rotate(enemy.animState === "attack" ? -0.9 : 0.2);
  ctx.fillRect(-3, -13, 3, 14);
  ctx.restore();

  ctx.restore();

  // HP Bar
  const barW = (enemy.enemyClass === "gang_leader" ? 46 : 34) * baseScale;
  const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
  ctx.fillStyle = "rgba(0,0,0,0.8)";
  ctx.fillRect(-barW / 2, -38 * scale, barW, 4.5);
  ctx.fillStyle = enemy.enemyClass === "gang_leader" ? "#fbbf24" : "#f43f5e";
  ctx.fillRect(-barW / 2, -38 * scale, barW * hpRatio, 4.5);

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  proj: Projectile,
  width: number,
  centerY: number
): void {
  const px = proj.x * width;
  const py = centerY - 7;
  ctx.save();
  ctx.fillStyle = proj.color;
  ctx.beginPath();
  ctx.ellipse(px, py, proj.isSpecial ? 8 : 5, proj.isSpecial ? 4 : 2.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Motion trail
  ctx.globalAlpha = 0.45;
  ctx.fillRect(px - 14, py - 1.5, 12, 3);
  ctx.restore();
}
