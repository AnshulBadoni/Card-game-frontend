import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Coins,
  FastForward,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from "lucide-react";
import { api } from "../api/client";
import { computeDefenderStats } from "../street-siege/combat";
import { StreetSiegeEngine } from "../street-siege/engine";
import { getLaneFromCanvasY, renderStreetSiege } from "../street-siege/renderer";
import type {
  StreetSiegeHudSnapshot,
  StreetSiegeProgressData,
} from "../street-siege/types";
import { STREET_SIEGE_TERRITORIES } from "../street-siege/waves";
import type { Performer, UserProfile } from "../types/game";

interface StreetSiegeScreenProps {
  ownedCards: Performer[];
  onBack: () => void;
  onUserUpdated?: (user: UserProfile, toastMsg?: string) => void;
  onToast?: (msg: string) => void;
}

const RARITY_RING: Record<string, string> = {
  Common: "border-zinc-600",
  Rare: "border-sky-500/70",
  Epic: "border-purple-500/80",
  Legendary: "border-amber-400",
};

export const StreetSiegeScreen: React.FC<StreetSiegeScreenProps> = ({
  ownedCards,
  onBack,
  onUserUpdated,
  onToast,
}) => {
  const [phase, setPhase] = useState<"select" | "playing">("select");
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [starting, setStarting] = useState(false);
  const [progress, setProgress] = useState<StreetSiegeProgressData>({
    highestLevelUnlocked: 1,
    completedLevels: [],
    highestWaveByLevel: {},
    territoriesOwned: [],
    totalWins: 0,
    totalMatches: 0,
    totalEnemiesDefeated: 0,
  });

  const [selectedCardId, setSelectedCardId] = useState<string | null>(
    ownedCards[0]?.id ?? null
  );
  const [hud, setHud] = useState<StreetSiegeHudSnapshot | null>(null);
  const [matchResult, setMatchResult] = useState<{
    outcome: "victory" | "defeat";
    rewardCoins: number;
    rewardExp: number;
    submitting: boolean;
    error?: string;
  } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StreetSiegeEngine | null>(null);
  const matchIdRef = useRef<string | null>(null);
  const hoveredLaneRef = useRef<number | null>(null);
  const selectedCardIdRef = useRef<string | null>(selectedCardId);
  selectedCardIdRef.current = selectedCardId;

  const loadProgress = useCallback(async () => {
    try {
      const res = await api.streetSiege.getProgress();
      setProgress(res.progress);
    } catch {
      // keep default local progress if offline
    }
  }, []);

  useEffect(() => {
    void loadProgress();
  }, [loadProgress]);

  const cardStatsMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof computeDefenderStats>>();
    for (const c of ownedCards) {
      map.set(c.id, computeDefenderStats(c));
    }
    return map;
  }, [ownedCards]);

  const selectedCard = ownedCards.find((c) => c.id === selectedCardId) ?? null;
  const selectedCardStats = selectedCard ? cardStatsMap.get(selectedCard.id) ?? null : null;

  const startMatch = async (levelToPlay: number) => {
    if (ownedCards.length === 0) {
      onToast?.("You need at least 1 owned card to defend the street.");
      return;
    }
    setStarting(true);
    setMatchResult(null);
    try {
      const cardIds = ownedCards.map((c) => c.id);
      const started = await api.streetSiege.start(levelToPlay, cardIds);
      matchIdRef.current = started.matchId;

      const engine = new StreetSiegeEngine({
        level: levelToPlay,
        ownedCards,
        onHudUpdate: (snap) => setHud(snap),
        onMatchEnd: async (snap, deployedCardIds) => {
          const outcome = snap.status === "victory" ? "victory" : "defeat";
          setMatchResult({
            outcome,
            rewardCoins: 0,
            rewardExp: 0,
            submitting: true,
          });
          try {
            const res = await api.streetSiege.complete({
              matchId: started.matchId,
              outcome,
              highestWaveReached: snap.currentWave,
              frontIntegrity: snap.frontIntegrity,
              enemiesDefeated: snap.enemiesDefeated,
              deployedCardIds,
            });
            setProgress(res.progress);
            setMatchResult({
              outcome,
              rewardCoins: res.rewardCoins,
              rewardExp: res.rewardExp,
              submitting: false,
            });
            onUserUpdated?.(
              res.user,
              outcome === "victory"
                ? `Street Siege Victory! +${res.rewardCoins}G & +${res.rewardExp} EXP`
                : `Territory Breached — +${res.rewardCoins}G & +${res.rewardExp} EXP`
            );
          } catch (err) {
            setMatchResult({
              outcome,
              rewardCoins: 0,
              rewardExp: 0,
              submitting: false,
              error: err instanceof Error ? err.message : "Failed to save match reward",
            });
          }
        },
      });

      engineRef.current = engine;
      setHud(engine.getHudSnapshot());
      setSelectedLevel(levelToPlay);
      setPhase("playing");
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : "Could not start Street Siege");
    } finally {
      setStarting(false);
    }
  };

  // Dedicated 60fps Canvas loop decoupled from React state
  useEffect(() => {
    if (phase !== "playing") return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    const engine = engineRef.current;
    if (!canvas || !container || !engine) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(320, Math.floor(rect.width * dpr));
      canvas.height = Math.max(240, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastTime = performance.now();

    const frame = (now: number) => {
      const rawDt = (now - lastTime) / 1000;
      lastTime = now;

      engine.update(rawDt);

      const rect = container.getBoundingClientRect();
      renderStreetSiege(ctx, rect.width, rect.height, engine, {
        hoveredLane: hoveredLaneRef.current,
        hasSelectedCard: Boolean(selectedCardIdRef.current),
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [phase]);

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const lane = getLaneFromCanvasY(e.clientY - rect.top, rect.height);
    hoveredLaneRef.current = lane;
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    const canvas = canvasRef.current;
    if (!engine || !canvas || !selectedCardId) return;

    const rect = canvas.getBoundingClientRect();
    const lane = getLaneFromCanvasY(e.clientY - rect.top, rect.height);
    if (lane === null) return;

    const result = engine.deployCard(selectedCardId, lane);
    if (!result.ok && result.reason) {
      onToast?.(result.reason);
    }
  };

  if (phase === "select") {
    return (
      <div className="flex-1 h-full w-full bg-[#090b10] text-white flex flex-col overflow-y-auto">
        <div className="max-w-5xl w-full mx-auto px-5 py-6 flex flex-col gap-6">
          <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="w-9 h-9 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-2xl font-black tracking-tight uppercase text-white">
                  Street Siege
                </h1>
                <p className="text-xs text-zinc-400">
                  Real-time 5-lane territory defense · Deploy your owned cards against 10 rival waves
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-zinc-300">
              <span className="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 tabular-nums">
                Wins: <strong>{progress.totalWins}</strong>
              </span>
              <span className="rounded-lg bg-white/5 border border-white/10 px-3 py-1.5 tabular-nums">
                Territories: <strong>{progress.territoriesOwned.length}/3</strong>
              </span>
            </div>
          </div>

          {/* Territory Selection */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {STREET_SIEGE_TERRITORIES.map((t) => {
              const unlocked = t.level <= progress.highestLevelUnlocked;
              const cleared = progress.completedLevels.includes(t.level);
              const bestWave = progress.highestWaveByLevel[String(t.level)] ?? 0;
              const isSelected = selectedLevel === t.level;

              return (
                <button
                  key={t.id}
                  type="button"
                  disabled={!unlocked}
                  onClick={() => setSelectedLevel(t.level)}
                  className={`rounded-xl border p-5 text-left transition flex flex-col justify-between gap-4 ${
                    !unlocked
                      ? "bg-[#101218]/60 border-white/5 opacity-55 cursor-not-allowed"
                      : isSelected
                      ? "bg-[#171b26] border-amber-400 shadow-lg cursor-pointer"
                      : "bg-[#12151e] border-white/10 hover:border-white/25 cursor-pointer"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                        Level {t.level}
                      </span>
                      {!unlocked ? (
                        <Lock className="w-4 h-4 text-zinc-500" />
                      ) : cleared ? (
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                          <Trophy className="w-3 h-3" /> Owned
                        </span>
                      ) : null}
                    </div>
                    <h2 className="text-lg font-extrabold text-white">{t.name}</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">{t.subtitle}</p>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-zinc-300">
                    <span className="inline-flex items-center gap-1 text-amber-300 font-semibold">
                      <Coins className="w-3.5 h-3.5" /> {t.rewardCoins}G · {t.rewardExp} XP
                    </span>
                    <span className="text-[11px] text-zinc-400 tabular-nums">
                      Best: W{bestWave}/10
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl bg-[#12151e] border border-white/10 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="text-xs text-zinc-300 space-y-1">
              <div className="font-bold text-white text-sm">
                Deployment Deck Ready ({ownedCards.length} Owned Cards)
              </div>
              <p className="text-zinc-400">
                FACE = Damage · POP = Attack Speed · KINK = Crit · BUST = HP/Armor · NASTY = Special/Knockback · ASS = Range/Cost
              </p>
            </div>

            <button
              type="button"
              disabled={starting || ownedCards.length === 0}
              onClick={() => void startMatch(selectedLevel)}
              className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              {starting ? "Starting..." : `Defend ${STREET_SIEGE_TERRITORIES[selectedLevel - 1]?.name}`}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const frontPct = hud
    ? Math.max(0, Math.min(100, (hud.frontIntegrity / hud.maxFrontIntegrity) * 100))
    : 100;

  return (
    <div className="relative h-full w-full flex flex-col bg-[#080a0f] text-white overflow-hidden select-none">
      {/* ── TOP HUD (COMPACT) ── */}
      <header className="h-13 shrink-0 bg-[#0d1017] border-b border-white/10 px-4 flex items-center justify-between gap-3 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              engineRef.current?.setPaused(true);
              setPhase("select");
            }}
            className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 flex items-center justify-center shrink-0 cursor-pointer"
            title="Exit to Territory Select"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <div className="text-xs font-black uppercase tracking-wider text-amber-400 leading-none">
              Street Siege
            </div>
            <div className="text-xs text-zinc-300 truncate mt-0.5">
              Lv.{hud?.level ?? selectedLevel} · {hud?.territoryName}
            </div>
          </div>
        </div>

        {/* Center Wave & Front Integrity */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-lg px-3 py-1">
            <span className="text-xs font-bold text-white tabular-nums">
              Wave {hud?.currentWave ?? 1}/{hud?.totalWaves ?? 10}
            </span>
            <span className="text-[11px] text-zinc-400 tabular-nums">
              · {hud?.enemiesRemaining ?? 0} left
            </span>
            {hud && hud.nextWaveCountdown > 0 && (
              <span className="text-[11px] font-bold text-amber-300 tabular-nums">
                ({hud.nextWaveCountdown}s)
              </span>
            )}
          </div>

          <div className="hidden sm:flex items-center gap-2 w-44">
            <Shield className="w-4 h-4 text-rose-400 shrink-0" />
            <div className="flex-1">
              <div className="flex justify-between text-[10px] font-bold text-zinc-300 mb-0.5">
                <span>FRONT</span>
                <span className="tabular-nums">{hud?.frontIntegrity ?? 100}/100</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className={`h-full transition-all duration-200 ${
                    frontPct > 50 ? "bg-emerald-400" : frontPct > 25 ? "bg-amber-400" : "bg-rose-500"
                  }`}
                  style={{ width: `${frontPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Controls: Speed & Pause */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              engineRef.current?.setSpeedMultiplier(hud?.speedMultiplier === 2 ? 1 : 2)
            }
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-bold flex items-center gap-1 cursor-pointer ${
              hud?.speedMultiplier === 2
                ? "bg-amber-400 text-black border-amber-300"
                : "bg-white/5 text-zinc-200 border-white/10 hover:bg-white/10"
            }`}
          >
            <FastForward className="w-3.5 h-3.5" />
            {hud?.speedMultiplier ?? 1}x
          </button>

          <button
            type="button"
            onClick={() => engineRef.current?.togglePause()}
            className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            {hud?.status === "paused" ? (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" /> Resume
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            )}
          </button>
        </div>
      </header>

      {/* ── CENTER 2D BATTLEFIELD CANVAS ── */}
      <div ref={containerRef} className="relative flex-1 min-h-0 w-full">
        <canvas
          ref={canvasRef}
          onPointerMove={handleCanvasPointerMove}
          onPointerLeave={() => {
            hoveredLaneRef.current = null;
          }}
          onClick={handleCanvasClick}
          className="block w-full h-full cursor-crosshair"
        />

        {/* Paused Overlay */}
        {hud?.status === "paused" && !matchResult && (
          <div className="absolute inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center z-30">
            <div className="rounded-2xl bg-[#11141d] border border-white/10 p-6 text-center w-72 space-y-4">
              <div className="text-lg font-black uppercase tracking-wider">Paused</div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => engineRef.current?.setPaused(false)}
                  className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase cursor-pointer"
                >
                  Resume Defense
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("select")}
                  className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 font-semibold text-xs cursor-pointer"
                >
                  Retreat to Map
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Victory / Defeat Modal */}
        {matchResult && (
          <div className="absolute inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-40">
            <div className="rounded-2xl bg-[#11141d] border border-white/15 p-6 max-w-sm w-full text-center space-y-4 shadow-2xl">
              <div
                className={`text-xs font-black uppercase tracking-widest ${
                  matchResult.outcome === "victory" ? "text-emerald-400" : "text-rose-400"
                }`}
              >
                {matchResult.outcome === "victory" ? "Territory Secured" : "Front Breached"}
              </div>
              <h2 className="text-2xl font-black text-white">
                {matchResult.outcome === "victory" ? "Street Defended!" : "Territory Lost"}
              </h2>

              <div className="grid grid-cols-2 gap-2 text-xs bg-black/40 border border-white/10 rounded-xl p-3">
                <div>
                  <div className="text-zinc-400">Wave Reached</div>
                  <div className="text-sm font-bold text-white tabular-nums">
                    {hud?.currentWave ?? 1}/10
                  </div>
                </div>
                <div>
                  <div className="text-zinc-400">Defeated</div>
                  <div className="text-sm font-bold text-white tabular-nums">
                    {hud?.enemiesDefeated ?? 0} Enemies
                  </div>
                </div>
              </div>

              {matchResult.submitting ? (
                <div className="text-xs text-zinc-400">Validating match rewards...</div>
              ) : matchResult.error ? (
                <div className="text-xs text-rose-400">{matchResult.error}</div>
              ) : (
                <div className="flex items-center justify-center gap-4 text-sm font-bold text-amber-300">
                  <span className="inline-flex items-center gap-1">
                    <Coins className="w-4 h-4" /> +{matchResult.rewardCoins}G
                  </span>
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Sparkles className="w-4 h-4" /> +{matchResult.rewardExp} EXP
                  </span>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => void startMatch(selectedLevel)}
                  className="flex-1 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-bold text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Retry
                </button>
                <button
                  type="button"
                  onClick={() => setPhase("select")}
                  className="flex-1 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase cursor-pointer"
                >
                  Territories
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── BOTTOM DEPLOYMENT TRAY (COMPACT) ── */}
      <footer className="shrink-0 bg-[#0d1017] border-t border-white/10 px-4 py-2.5 flex flex-col gap-2 z-20">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 bg-amber-400/15 border border-amber-400/35 px-2.5 py-1 rounded-lg text-amber-300 font-bold tabular-nums">
              <Zap className="w-3.5 h-3.5" />
              <span>
                {hud?.energy ?? 0}/{hud?.maxEnergy ?? 150}
              </span>
            </div>
            <span className="text-zinc-400 tabular-nums">
              Active Units:{" "}
              <strong className="text-white">
                {hud?.activeFriendlyCount ?? 0}/{hud?.maxFriendlyCount ?? 5}
              </strong>
            </span>
          </div>

          {selectedCard && selectedCardStats && (
            <div className="text-[11px] text-zinc-300 flex items-center gap-2 truncate">
              <span className="font-bold text-white">{selectedCard.name}</span>
              <span className="text-zinc-400">
                DMG {selectedCardStats.attackDamage} · HP {selectedCardStats.maxHp} ·{" "}
                {selectedCardStats.isRanged ? "Ranged" : "Melee"} ·{" "}
                {selectedCardStats.cardType}
              </span>
              <span className="hidden sm:inline text-amber-300">
                — Click any lane to deploy
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-0.5">
          {ownedCards.map((card) => {
            const stats = cardStatsMap.get(card.id)!;
            const isSelected = selectedCardId === card.id;
            const isDeployed = hud?.activeCardIds.includes(card.id) ?? false;
            const cooldown = hud?.cardCooldowns[card.id] ?? 0;
            const notEnoughEnergy = (hud?.energy ?? 0) < stats.energyCost;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => setSelectedCardId(card.id)}
                className={`relative w-24 h-20 shrink-0 rounded-xl border overflow-hidden text-left transition cursor-pointer ${
                  isSelected
                    ? "ring-2 ring-amber-400 border-amber-400 -translate-y-0.5"
                    : RARITY_RING[card.rarity] ?? "border-white/15"
                } ${isDeployed ? "opacity-50" : ""}`}
              >
                <img
                  src={card.portraitUrl}
                  alt={card.name}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-top"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/25" />

                {/* Energy Cost */}
                <span
                  className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[10px] font-black tabular-nums ${
                    notEnoughEnergy ? "bg-rose-950/90 text-rose-300" : "bg-black/85 text-amber-300"
                  }`}
                >
                  {stats.energyCost}E
                </span>

                {/* Type Badge */}
                <span className="absolute top-1 right-1 px-1 py-0.5 rounded bg-black/75 text-[8px] font-bold text-zinc-200">
                  {card.cardType ?? "STD"}
                </span>

                <div className="absolute inset-x-1.5 bottom-1">
                  <div className="text-[10px] font-bold text-white truncate">
                    {card.name.split(" ")[0]}
                  </div>
                  <div className="text-[9px] text-zinc-400">{card.rarity}</div>
                </div>

                {/* Cooldown or Deployed overlay */}
                {(cooldown > 0 || isDeployed) && (
                  <div className="absolute inset-0 bg-black/70 flex items-center justify-center text-[10px] font-black uppercase tracking-wider text-amber-300">
                    {isDeployed ? "Active" : `${cooldown.toFixed(1)}s`}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </footer>
    </div>
  );
};
