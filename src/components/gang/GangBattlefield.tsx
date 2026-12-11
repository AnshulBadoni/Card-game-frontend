import React, { useState } from "react";
import {
  Ban, ChevronLeft, Crosshair, Flame, Shield, Skull,
  Snowflake, Sparkles, Swords, Target, X, Zap,
} from "lucide-react";
import type { GangDeckCard, GangMatchSnapshot } from "../../gang/types";

interface GangBattlefieldProps {
  match: GangMatchSnapshot;
  selectedCard: GangDeckCard | null;
  inspectedUnitId: string | null;
  onDeployTile: (lane: number, col: number, cardIdOverride?: string) => void;
  onInspectUnit: (unitId: string | null) => void;
}

const LANES = [0, 1, 2, 3, 4];
const COLS = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const FRIENDLY_WALK = "/heros/animations/h1_walking.gif";
const FRIENDLY_ATTACK = "/heros/animations/h1_punch.gif";

const ARCHETYPE_BADGE: Record<string, { label: string; cls: string }> = {
  runner: { label: "RUNNER", cls: "bg-sky-500 text-black" },
  gang_member: { label: "GANG", cls: "bg-rose-700 text-white" },
  bruiser: { label: "BRUISER", cls: "bg-orange-600 text-white" },
  shield_carrier: { label: "SHIELD", cls: "bg-zinc-500 text-white" },
  ranged_attacker: { label: "GUNNER", cls: "bg-purple-600 text-white" },
  saboteur: { label: "SABOTEUR", cls: "bg-amber-500 text-black" },
  elite_gang_member: { label: "ELITE", cls: "bg-rose-500 text-white" },
  boss: { label: "BOSS", cls: "bg-amber-400 text-black" },
};

const pct = (v: number) => Math.max(0, Math.min(100, v));

export const GangBattlefield: React.FC<GangBattlefieldProps> = ({
  match, selectedCard, inspectedUnitId, onDeployTile, onInspectUnit,
}) => {
  const [hoveredTile, setHoveredTile] = useState<{ lane: number; col: number } | null>(null);

  const inspectedUnit = match.friendlyUnits.find((u) => u.unitId === inspectedUnitId) ?? null;
  const activeRangeLane = hoveredTile?.lane ?? inspectedUnit?.lane ?? null;
  const activeRangeStart = hoveredTile ? hoveredTile.col : inspectedUnit?.col ?? 0;
  const activeRangeLen = hoveredTile && selectedCard
    ? selectedCard.attackRange
    : inspectedUnit?.attackRange ?? 0;

  const cardMeta = selectedCard as unknown as {
    name?: string; imageUrl?: string; portrait?: string; image?: string;
  } | null;
  const cardName = cardMeta?.name ?? "Hero";
  const cardGhost = cardMeta?.imageUrl ?? cardMeta?.portrait ?? cardMeta?.image ?? FRIENDLY_WALK;

  const aliveEnemies = match.enemies.filter((e) => e.hp > 0);
  const activeBoss = aliveEnemies.find((e) => e.archetype === "boss") ?? null;
  const dangerClose = aliveEnemies.some((e) => e.x <= 1.3);

  return (
    <div className="relative flex-1 min-h-0 w-full overflow-hidden bg-[#07060b] select-none text-white">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700;800;900&family=Spectral:ital,wght@0,500;0,600;0,700;1,500;1,600&display=swap');
        .g-title { font-family: 'Cinzel', 'Times New Roman', serif; }
        .g-body  { font-family: 'Spectral', Georgia, serif; }

        /* pointed game button / plaque — matte, thin gold edge, NO glow */
        .g-btn {
          clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%);
          background: linear-gradient(180deg, #2b2432 0%, #171220 100%);
          border: 1px solid rgba(216,197,143,.75);
          box-shadow: inset 0 0 0 3px #0d0a14, inset 0 0 0 4px rgba(216,197,143,.28), 0 4px 10px rgba(0,0,0,.5);
          color: #ece2c8;
          transition: filter .08s ease, transform .08s ease;
        }
        .g-btn:hover { filter: brightness(1.25); }
        .g-btn:active { transform: translateY(1px); filter: brightness(.9); }

        .g-frame {  /* thin double gold frame like the screenshot cards */
          background: linear-gradient(180deg, rgba(16,12,22,.92), rgba(10,8,16,.94));
          border: 1px solid rgba(216,197,143,.8);
          box-shadow: inset 0 0 0 3px rgba(10,8,16,.9), inset 0 0 0 4px rgba(216,197,143,.35), 0 10px 28px rgba(0,0,0,.55);
        }
        .g-diamond {  /* rotated diamond icon socket */
          transform: rotate(45deg);
          background: linear-gradient(180deg, #241c2e, #120d1a);
          border: 1px solid rgba(216,197,143,.85);
          box-shadow: inset 0 0 0 2px #0d0a14, inset 0 0 0 3px rgba(216,197,143,.3);
          display: flex; align-items: center; justify-content: center; flex-shrink: 0;
        }
        .g-diamond > * { transform: rotate(-45deg); }
        .g-hp { clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%); }

        @keyframes gFloat {
          0% { opacity: 0; transform: translateY(12px) scale(.75); }
          14% { opacity: 1; transform: translateY(0) scale(1.12); }
          26% { transform: translateY(-4px) scale(1); }
          100% { opacity: 0; transform: translateY(-42px) scale(.98); }
        }
        @keyframes gBanner {
          0% { opacity: 0; transform: scale(.85); letter-spacing: .35em; }
          16% { opacity: 1; transform: scale(1); }
          84% { opacity: 1; }
          100% { opacity: 0; transform: scale(1.04); }
        }
        @keyframes gDanger { 0%,100% { opacity: .25; } 50% { opacity: .85; } }
        @keyframes gChev { 0% { opacity: 0; transform: translateX(6px); } 30% { opacity: .9; } 100% { opacity: 0; transform: translateX(-10px); } }
        @keyframes gBob { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-3px); } }
        @keyframes gPulseTile { 0%,100% { opacity: .35; } 50% { opacity: .9; } }
      `}</style>

      {/* ===== Full-screen painted stage ===== */}
      <img
        src={match.backgroundUrl || "/streets/place_1.png"}
        alt={match.stageName}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      {/* cinematic vignette only — centre stays clear like the reference */}
      <div className="pointer-events-none absolute" />
      <div className="pointer-events-none absolute inset-0 z-40" />
      <div className="pointer-events-none absolute " />
      {dangerClose && match.status === "active" && (
        <div className="pointer-events-none absolute inset-0 z-40 shadow-[inset_0_0_130px_rgba(185,28,28,.7)] animate-[gDanger_.8s_ease-in-out_infinite]" />
      )}


      {/* ===== Base shrine (left) / spawn mist (right) ===== */}
      <div className="pointer-events-none absolute inset-y-0 left-0 z-20 flex w-10 flex-col items-center justify-center gap-3 sm:w-12">
        <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-[#d8c58f]/60 to-transparent" />
        <div className={`g-diamond h-10 w-10 sm:h-11 sm:w-11 ${dangerClose ? "animate-[gDanger_.7s_ease-in-out_infinite]" : ""}`}>
          <Shield className={`h-5 w-5 ${dangerClose ? "text-rose-300" : "text-[#e8d5a3]"}`} />
        </div>
        <span className="g-title text-[9px] font-bold uppercase tracking-[0.35em] text-[#e8d5a3]/80 [writing-mode:vertical-rl] rotate-180 [text-shadow:0_2px_4px_rgba(0,0,0,.9)]">
          Your Base
        </span>
      </div>
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 flex w-9 items-center justify-center bg-gradient-to-l from-black/85 via-black/35 to-transparent sm:w-12">
        <span className="g-title text-[8px] font-bold uppercase tracking-[0.35em] text-rose-200/60 [writing-mode:vertical-rl]">
          Enemy Entry
        </span>
      </div>

      {/* ===== Board — invisible until you place, like a real game scene ===== */}
      <div className="relative z-10 flex h-full w-full flex-col pb-12 pl-11 pr-8 pt-20 sm:pl-14 sm:pr-11 sm:pt-[86px]">
        <div className="relative grid flex-1 grid-rows-5">
          {LANES.map((lane) => (
            <div key={lane} className="relative grid grid-cols-9">
              {/* ground line separating lanes (floorboards, not a web grid) */}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/14 to-transparent" />
              <div className="pointer-events-none absolute inset-x-2 top-1/2 border-t border-dashed border-white/[0.05]" />

              {/* attack-range lane beam */}
              {activeRangeLane === lane && activeRangeLen > 0 && (
                <div
                  className="pointer-events-none absolute top-1/2 z-0 h-[3px] -translate-y-1/2 bg-gradient-to-r from-amber-200/50 via-rose-400/35 to-transparent"
                  style={{
                    left: `${(activeRangeStart / 9) * 100}%`,
                    width: `${((activeRangeLen + 1) / 9) * 100}%`,
                  }}
                />
              )}
              {/* deploy-zone boundary when holding a card */}
              {selectedCard && (
                <div className="pointer-events-none absolute inset-y-1 left-[77.7%] z-0 w-px bg-gradient-to-b from-transparent via-[#d8c58f]/50 to-transparent" />
              )}

              {COLS.map((col) => {
                const isDeployZone = col <= 6;
                const isBlocked = match.blockedTiles.some((t) => t.lane === lane && t.col === col);
                const special = match.specialTiles.find((t) => t.lane === lane && t.col === col);
                const occupyingUnit = match.friendlyUnits.find(
                  (u) => u.hp > 0 && u.lane === lane && u.col === col
                );
                const isHovered = hoveredTile?.lane === lane && hoveredTile?.col === col;
                const inRangePreview =
                  activeRangeLane === lane && activeRangeLen > 0 &&
                  col >= activeRangeStart && col <= activeRangeStart + activeRangeLen;
                const canDropHere = Boolean(selectedCard && isDeployZone && !isBlocked && !occupyingUnit);
                const checker = (lane + col) % 2 === 0;

                return (
                  <div
                    key={`${lane}-${col}`}
                    role="button"
                    tabIndex={0}
                    onMouseEnter={() => setHoveredTile({ lane, col })}
                    onMouseLeave={() => setHoveredTile(null)}
                    onDragOver={(e) => {
                      if (isDeployZone && !isBlocked && !occupyingUnit) {
                        e.preventDefault();
                        setHoveredTile({ lane, col });
                      }
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const droppedCardId = e.dataTransfer.getData("text/gang-card-id");
                      if (isDeployZone && !isBlocked && !occupyingUnit) {
                        onDeployTile(lane, col, droppedCardId || undefined);
                      }
                      setHoveredTile(null);
                    }}
                    onClick={() => {
                      if (occupyingUnit) {
                        onInspectUnit(inspectedUnitId === occupyingUnit.unitId ? null : occupyingUnit.unitId);
                        return;
                      }
                      if (selectedCard && isDeployZone && !isBlocked) onDeployTile(lane, col);
                      else onInspectUnit(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        if (occupyingUnit) onInspectUnit(occupyingUnit.unitId);
                        else if (selectedCard && isDeployZone && !isBlocked) onDeployTile(lane, col);
                      }
                    }}
                    className={`relative flex items-center justify-center transition-all duration-150 ${
                      isBlocked
                        ? "cursor-not-allowed"
                        : isHovered && canDropHere
                          ? "cursor-pointer bg-[#e8d5a3]/[0.13]"
                          : occupyingUnit
                            ? "cursor-pointer"
                            : canDropHere
                              ? `cursor-crosshair ${checker ? "bg-white/[0.045]" : "bg-black/[0.14]"}`
                              : ""
                    }`}
                    style={canDropHere && !isHovered ? { animation: "gPulseTile 2.2s ease-in-out infinite" } : undefined}
                  >
                    {/* tactical corner ticks — only while placing */}
                    {canDropHere && (
                      <>
                        <span className={`absolute left-1 top-1 h-2.5 w-2.5 border-l border-t ${isHovered ? "border-[#e8d5a3]" : "border-[#d8c58f]/40"}`} />
                        <span className={`absolute right-1 top-1 h-2.5 w-2.5 border-r border-t ${isHovered ? "border-[#e8d5a3]" : "border-[#d8c58f]/40"}`} />
                        <span className={`absolute bottom-1 left-1 h-2.5 w-2.5 border-b border-l ${isHovered ? "border-[#e8d5a3]" : "border-[#d8c58f]/40"}`} />
                        <span className={`absolute bottom-1 right-1 h-2.5 w-2.5 border-b border-r ${isHovered ? "border-[#e8d5a3]" : "border-[#d8c58f]/40"}`} />
                      </>
                    )}
                    {inRangePreview && !occupyingUnit && !isBlocked && selectedCard && (
                      <span className="pointer-events-none absolute bottom-1.5 left-1/2 h-1 w-4 -translate-x-1/2 bg-amber-200/35 g-hp" />
                    )}

                    {/* ghost of the held hero + pointed DEPLOY button */}
                    {isHovered && canDropHere && (
                      <>
                        <img src={cardGhost} alt="" className="pointer-events-none absolute bottom-3 h-[74%] max-h-24 w-auto object-contain opacity-45 [filter:grayscale(.3)_drop-shadow(0_5px_6px_rgba(0,0,0,.9))]" />
                        <span className="g-btn g-title pointer-events-none absolute bottom-0.5 z-10 px-3 py-0.5 text-[9px] font-bold tracking-[0.18em]">
                          Deploy
                        </span>
                      </>
                    )}

                    {isBlocked && (
                      <div className="flex flex-col items-center gap-1 opacity-80">
                        <div className="g-diamond h-8 w-8 !bg-zinc-900/85">
                          <Ban className="h-4 w-4 text-zinc-400" />
                        </div>
                        <span className="g-title text-[8px] font-bold uppercase tracking-[0.2em] text-zinc-400">Rubble</span>
                      </div>
                    )}

                    {!isBlocked && special && !occupyingUnit && (
                      <div className="flex flex-col items-center gap-1">
                        <div className={`g-diamond h-8 w-8 ${special.effect === "energy_pad" ? "!bg-sky-950/85" : "!bg-amber-950/85"}`}>
                          {special.effect === "energy_pad"
                            ? <Zap className="h-4 w-4 text-sky-300" />
                            : <Flame className="h-4 w-4 text-amber-300" />}
                        </div>
                        <span className="g-title text-[8px] font-bold uppercase tracking-[0.18em] text-white/70">
                          {special.effect === "energy_pad" ? "+ Energy" : "+ Damage"}
                        </span>
                      </div>
                    )}

                    {/* ===== friendly hero, grounded in the world ===== */}
                    {occupyingUnit && (
                      <div className={`relative flex h-full w-full flex-col items-center justify-end pb-0.5 ${inspectedUnitId === occupyingUnit.unitId ? "scale-[1.04]" : ""}`}>
                        {inspectedUnitId === occupyingUnit.unitId && (
                          <div className="pointer-events-none absolute inset-1 border border-[#e8d5a3]/70" />
                        )}
                        <div className="g-hp absolute left-1 right-1 top-0.5 z-10 h-[9px] border border-black/80 bg-black/75">
                          <div
                            className={`h-full transition-all duration-200 ${
                              occupyingUnit.hp / occupyingUnit.maxHp > 0.5
                                ? "bg-gradient-to-b from-emerald-200 via-emerald-400 to-emerald-600"
                                : occupyingUnit.hp / occupyingUnit.maxHp > 0.25
                                  ? "bg-gradient-to-b from-amber-200 via-amber-400 to-amber-600"
                                  : "bg-gradient-to-b from-rose-300 via-rose-500 to-red-700"
                            }`}
                            style={{ width: `${pct((occupyingUnit.hp / occupyingUnit.maxHp) * 100)}%` }}
                          />
                        </div>

                        <div className="absolute right-0.5 top-3 z-10 flex flex-col gap-1">
                          {occupyingUnit.shieldTimer > 0 && (
                            <span className="g-diamond !h-5 !w-5"><Shield className="h-3 w-3 text-sky-300" /></span>
                          )}
                          {occupyingUnit.rapidFireTimer > 0 && (
                            <span className="g-diamond !h-5 !w-5"><Sparkles className="h-3 w-3 text-amber-300" /></span>
                          )}
                        </div>

                        <div className="pointer-events-none absolute bottom-4 left-1/2 h-2.5 w-[60%] -translate-x-1/2 rounded-[50%] bg-black/55 blur-[3px]" />
                        <div className="relative h-[76%] animate-[gBob_2.4s_ease-in-out_infinite]">
                          <img
                            src={occupyingUnit.animState === "attack"
                              ? occupyingUnit.animations?.attack || FRIENDLY_ATTACK
                              : occupyingUnit.animations?.idle || FRIENDLY_WALK}
                            alt={occupyingUnit.name}
                            className={`h-full max-h-24 w-auto object-contain drop-shadow-[0_7px_9px_rgba(0,0,0,.95)] ${
                              occupyingUnit.disabledTimer > 0 ? "opacity-45 grayscale" : ""
                            } ${occupyingUnit.animState === "attack" ? "scale-110" : ""}`}
                          />
                        </div>
                        <span className="g-title relative z-10 max-w-full truncate px-1 text-[9px] font-bold uppercase tracking-[0.14em] text-[#f0e6cc] [text-shadow:0_1px_0_#000,0_2px_5px_rgba(0,0,0,.95)] sm:text-[10px]">
                          {occupyingUnit.name.split(" ")[0]}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ))}

          {/* ===== enemies / projectiles / combat text ===== */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {LANES.map((lane) =>
              aliveEnemies.some((e) => e.lane === lane) && match.status === "active" ? (
                <ChevronLeft
                  key={lane}
                  className="absolute right-0 h-5 w-5 text-rose-400/80"
                  style={{ top: `${lane * 20 + 8}%`, animation: "gChev 1s linear infinite" }}
                />
              ) : null
            )}

            {match.enemies.map((enemy) => {
              const badge = ARCHETYPE_BADGE[enemy.archetype] ?? ARCHETYPE_BADGE.gang_member;
              const spriteSrc = enemy.animState === "hit"
                ? enemy.animations.hit
                : enemy.animState === "attack" ? enemy.animations.attack : enemy.animations.walk;
              const isBoss = enemy.archetype === "boss";
              return (
                <div
                  key={enemy.instanceId}
                  style={{ left: `${Math.max(0, Math.min(94, (enemy.x / 9) * 100))}%`, top: `${enemy.lane * 20}%`, width: "11.11%", height: "20%" }}
                  className="absolute flex flex-col items-center justify-end pb-0.5 transition-all duration-150 ease-linear"
                  title={`${enemy.name} · ${Math.ceil(enemy.hp)}/${enemy.maxHp} HP`}
                >
                  <div className={`g-hp z-10 mb-0.5 h-[9px] w-[76%] border border-black/80 bg-black/80 ${isBoss ? "!border-amber-200/50" : ""}`}>
                    <div
                      className={`h-full transition-all duration-150 ${isBoss
                        ? "bg-gradient-to-b from-yellow-200 via-amber-400 to-amber-600"
                        : "bg-gradient-to-b from-rose-300 via-rose-500 to-red-700"}`}
                      style={{ width: `${pct((enemy.hp / enemy.maxHp) * 100)}%` }}
                    />
                  </div>
                  <div className="relative flex h-[72%] items-end justify-center">
                    {isBoss && <div className="absolute bottom-0 left-1/2 h-[85%] w-[130%] -translate-x-1/2 rounded-[50%] bg-rose-600/25 blur-xl" />}
                    <div className="absolute bottom-0.5 left-1/2 h-2.5 w-[62%] -translate-x-1/2 rounded-[50%] bg-black/60 blur-[3px]" />
                    <img
                      src={spriteSrc}
                      alt={enemy.name}
                      className={`relative h-full max-h-24 w-auto object-contain drop-shadow-[0_7px_9px_rgba(0,0,0,.95)] ${
                        isBoss ? "origin-bottom scale-[1.45]" : enemy.archetype === "elite_gang_member" ? "origin-bottom scale-110" : ""
                      } ${enemy.stunTimer > 0 ? "brightness-125 saturate-50 hue-rotate-180" : ""} ${enemy.animState === "hit" ? "brightness-150" : ""}`}
                    />
                    {isBoss && <Skull className="absolute -top-2 left-1/2 h-5 w-5 -translate-x-1/2 text-amber-300 drop-shadow-[0_2px_4px_rgba(0,0,0,.9)]" />}
                    {enemy.stunTimer > 0 && <Snowflake className="absolute -right-1 -top-1 h-4 w-4 text-sky-200" />}
                  </div>
                  <span className={`g-title mt-0.5 border border-black px-1.5 text-[8px] font-bold uppercase tracking-[0.14em] leading-tight sm:text-[9px] ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
              );
            })}

            {match.projectiles.map((proj) => (
              <div
                key={proj.id}
                style={{ left: `${(proj.x / 9) * 100}%`, top: `${proj.lane * 20 + 9}%`, backgroundColor: proj.color, boxShadow: `0 0 12px ${proj.color}` }}
                className={`absolute h-[3px] -translate-y-1/2 rounded-full transition-all duration-100 ease-linear ${proj.piercing ? "w-8 sm:w-10" : "w-4"}`}
              >
                <div className="absolute inset-y-[1px] left-0 right-2 rounded-full bg-white/75" />
              </div>
            ))}

            {/* big serif combat numbers, like "384" / "9Shield" */}
            {match.recentEvents.map((ev) => (
              <div
                key={ev.id}
                style={{ left: `${Math.max(2, Math.min(90, (ev.x / 9) * 100))}%`, top: `${ev.lane * 20 + 1}%` }}
                className="absolute whitespace-nowrap"
              >
                <span
                  className={`g-title inline-block animate-[gFloat_.95s_ease-out_forwards] font-black [paint-order:stroke_fill] [-webkit-text-stroke:4px_rgba(5,3,8,.92)] ${
                    ev.type === "heal" ? "text-lg text-emerald-300 sm:text-xl"
                    : ev.type === "breach" ? "text-xl text-rose-400 sm:text-2xl"
                    : ev.type === "ability" ? "text-base text-amber-300 sm:text-lg"
                    : ev.type === "kill" ? "text-base text-sky-300 sm:text-lg"
                    : "text-base text-white sm:text-lg"
                  }`}
                >
                  {ev.text}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ===== Boss bar — the screenshot's signature element ===== */}
      {activeBoss && match.status === "active" && (
        <div className="pointer-events-none absolute bottom-11 left-1/2 z-30 w-[min(580px,58%)] -translate-x-1/2">
          <p className="g-body mb-1 text-center text-[13px] italic text-[#f0e6cc] [text-shadow:0_2px_6px_rgba(0,0,0,.95)] sm:text-sm">
            “{activeBoss.name}”
          </p>
          <div className="flex items-center gap-2">
            <div className="g-diamond h-9 w-9 !border-rose-300/70">
              <Skull className="h-4.5 w-4.5 text-rose-300" />
            </div>
            <div className="g-hp h-4 flex-1 border border-[#d8c58f]/50 bg-black/75">
              <div
                className="h-full bg-gradient-to-b from-rose-300 via-rose-500 to-red-800 transition-all duration-200"
                style={{ width: `${pct((activeBoss.hp / activeBoss.maxHp) * 100)}%` }}
              />
            </div>
            <span className="g-title text-sm font-bold text-[#f0e6cc] [text-shadow:0_2px_4px_rgba(0,0,0,.95)]">
              {Math.ceil(activeBoss.hp)}
            </span>
          </div>
        </div>
      )}

      {/* ===== Bottom-left pointed order button ===== */}
      <div className="pointer-events-none absolute bottom-2.5 left-12 z-30 sm:left-16">
        <span className="g-btn g-title inline-flex items-center gap-2 px-5 py-1.5 text-[10px] font-bold tracking-[0.18em] sm:text-[11px]">
          <Crosshair className="h-3.5 w-3.5 text-[#e8d5a3]" />
          {selectedCard
            ? <>Place {cardName} · Range {selectedCard.attackRange}{hoveredTile ? ` · Lane ${hoveredTile.lane + 1}` : ""}</>
            : "Select a card from your hand"}
        </span>
      </div>

      {/* ===== Inspected hero — a screenshot-style character card ===== */}
      {inspectedUnit && (
        <div className="g-frame absolute bottom-12 right-3 z-40 w-[218px] -rotate-1 p-2 sm:right-5">
          <button
            type="button"
            onClick={() => onInspectUnit(null)}
            aria-label="Close unit details"
            className="g-btn absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center !rounded-none"
          >
            <X className="h-3.5 w-3.5" />
          </button>
          <div className="flex items-center gap-2 border-b border-[#d8c58f]/25 pb-2">
            <span className="g-title text-lg font-black leading-none text-[#e8d5a3]">{inspectedUnit.name.charAt(0)}</span>
            <div className="min-w-0">
              <p className="g-title truncate text-[13px] font-bold tracking-wide text-[#f0e6cc]">{inspectedUnit.name}</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-white/45">
                Lane {inspectedUnit.lane + 1} · Slot {inspectedUnit.col + 1}
              </p>
            </div>
          </div>
          <div className="relative mt-2 flex h-24 items-end justify-center overflow-hidden bg-gradient-to-b from-white/[0.05] to-black/50">
            <div className="absolute bottom-1 left-1/2 h-2.5 w-[55%] -translate-x-1/2 rounded-[50%] bg-black/60 blur-[3px]" />
            <img
              src={inspectedUnit.animations?.idle || FRIENDLY_WALK}
              alt={inspectedUnit.name}
              className="relative h-full w-auto object-contain drop-shadow-[0_6px_8px_rgba(0,0,0,.95)]"
            />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <div className="g-hp h-3 flex-1 border border-black/80 bg-black/75">
              <div
                className="h-full bg-gradient-to-b from-emerald-200 via-emerald-400 to-emerald-600 transition-all duration-200"
                style={{ width: `${pct((inspectedUnit.hp / inspectedUnit.maxHp) * 100)}%` }}
              />
            </div>
            <span className="g-title text-[11px] font-bold text-emerald-200">
              {Math.ceil(inspectedUnit.hp)}/{inspectedUnit.maxHp}
            </span>
          </div>
          <div className="g-body mt-2 space-y-1 text-[11px] leading-snug text-white/75">
            <p className="flex items-center justify-between border-b border-white/[0.07] pb-1">
              <span className="flex items-center gap-1.5"><Target className="h-3 w-3 text-[#e8d5a3]" /> Attack Range</span>
              <b className="g-title text-[#f0e6cc]">{inspectedUnit.attackRange} tiles</b>
            </p>
            <p className="flex items-center justify-between">
              <span className="flex items-center gap-1.5"><Swords className="h-3 w-3 text-[#e8d5a3]" /> Status</span>
              <b className="g-title text-[#f0e6cc]">
                {inspectedUnit.disabledTimer > 0 ? "Disabled"
                  : inspectedUnit.shieldTimer > 0 ? "Shielded"
                  : inspectedUnit.rapidFireTimer > 0 ? "Rapid Fire" : "Ready"}
              </b>
            </p>
          </div>
        </div>
      )}

      {/* ===== Wave banner — enemy-skill-name style ===== */}
      {match.waveBannerTimer > 0 && match.status === "active" && (
        <div className="pointer-events-none absolute left-1/2 top-[30%] z-40 -translate-x-1/2 text-center">
          <div className="animate-[gBanner_2.2s_ease-out_forwards]">
            <div className="mx-auto mb-2 flex w-56 items-center gap-2">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#d8c58f]/80" />
              <span className="g-diamond !h-3.5 !w-3.5" />
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#d8c58f]/80" />
            </div>
            <p className={`g-title text-4xl font-black uppercase [paint-order:stroke_fill] [-webkit-text-stroke:5px_rgba(5,3,8,.9)] sm:text-6xl ${
              match.isBossWave ? "text-rose-400" : "text-[#f0e6cc]"
            }`}>
              Wave {match.currentWave}
            </p>
            <p className="g-body mt-2 text-base italic text-white [text-shadow:0_2px_8px_rgba(0,0,0,.95)] sm:text-xl">
              {match.waveTitle}{match.isBossWave ? " — Boss Encounter" : ""}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
