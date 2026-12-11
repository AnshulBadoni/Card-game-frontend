import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Lock } from "lucide-react";
import { Performer } from "../../types/game";
import { BATTLE_MODES, validateModeRequirements } from "../../battle/BattleEngine";
import { AIDifficulty, BattleModeId } from "../../battle/types";

interface BattleModeSelectorProps {
  difficulty: AIDifficulty;
  ownedCards: Performer[];
  fullCatalog: Performer[];
  onChangeDifficulty: (d: AIDifficulty) => void;
  onSelectMode: (mode: BattleModeId) => void;
  onGoToShop: () => void;
}

const STORAGE_KEY = "battle:lastMode";
const DIFFICULTIES: AIDifficulty[] = ["easy", "normal", "hard"];

const focus =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-app)]";

export const BattleModeSelector: React.FC<BattleModeSelectorProps> = ({
  difficulty,
  ownedCards,
  fullCatalog,
  onChangeDifficulty,
  onSelectMode,
  onGoToShop,
}) => {
  const checks = useMemo(
    () =>
      Object.fromEntries(
        BATTLE_MODES.map((m) => [m.id, validateModeRequirements(m.id, ownedCards, fullCatalog)])
      ) as Record<BattleModeId, { ok: boolean; reason?: string }>,
    [ownedCards, fullCatalog]
  );

  const [selectedId, setSelectedId] = useState<BattleModeId>(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    const savedMode = BATTLE_MODES.find((m) => m.id === saved);
    if (savedMode && validateModeRequirements(savedMode.id, ownedCards, fullCatalog).ok) return savedMode.id;
    return (
      BATTLE_MODES.find((m) => validateModeRequirements(m.id, ownedCards, fullCatalog).ok)?.id ??
      BATTLE_MODES[0].id
    );
  });

  const selectedIndex = Math.max(0, BATTLE_MODES.findIndex((m) => m.id === selectedId));
  const mode = BATTLE_MODES[selectedIndex];
  const check = checks[mode.id];

  const topOwned = useMemo(
    () => [...ownedCards].sort((a, b) => b.overall - a.overall).slice(0, 6),
    [ownedCards]
  );
  const avgOvr = ownedCards.length
    ? Math.round(ownedCards.reduce((s, c) => s + c.overall, 0) / ownedCards.length)
    : 0;
  const missing = Math.max(0, mode.minOwnedCards - ownedCards.length);

  const play = () => {
    if (!check.ok) return;
    try {
      localStorage.setItem(STORAGE_KEY, mode.id);
    } catch {
      /* storage unavailable */
    }
    onSelectMode(mode.id);
  };

  /* ↑/↓ to change mode, Enter to play */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const dir = e.key === "ArrowDown" ? 1 : -1;
        const next = (selectedIndex + dir + BATTLE_MODES.length) % BATTLE_MODES.length;
        setSelectedId(BATTLE_MODES[next].id);
      } else if (e.key === "Enter" && tag !== "BUTTON") {
        e.preventDefault();
        play();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-3 overflow-hidden bg-[var(--bg-app)] p-3 text-[var(--text-primary)] sm:p-5">
      {/* Header */}
      <header className="flex shrink-0 items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-tight">Battle</h1>
          <p className="text-xs text-[var(--text-secondary)]">Choose a mode and difficulty, then play.</p>
        </div>
        <div className="text-right text-xs text-[var(--text-secondary)]">
          <span className="text-lg font-black tabular-nums text-[var(--text-primary)]">{ownedCards.length}</span>{" "}
          cards owned
          {ownedCards.length > 0 && <span className="ml-2 tabular-nums">· {avgOvr} avg OVR</span>}
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(240px,340px)_minmax(0,1fr)] gap-3 portrait:grid-cols-1">
        {/* Mode list */}
        <nav
          aria-label="Battle modes"
          className="flex min-h-0 flex-col overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5"
        >
          {BATTLE_MODES.map((m) => {
            const active = m.id === selectedId;
            const ok = checks[m.id].ok;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setSelectedId(m.id)}
                onDoubleClick={() => ok && onSelectMode(m.id)}
                aria-current={active ? "true" : undefined}
                className={`relative flex min-h-[60px] w-full items-center gap-3 rounded-md px-3 py-2 text-left transition ${focus} ${
                  active ? "bg-[var(--bg-hover)]" : "hover:bg-[var(--bg-hover)]"
                }`}
              >
                {active && <span className="absolute inset-y-2 left-0 w-1 rounded-full bg-[var(--accent)]" />}
                <span className="min-w-0 flex-1">
                  <span className={`block truncate text-sm font-bold ${ok ? "" : "text-[var(--text-secondary)]"}`}>
                    {m.title}
                  </span>
                  <span className="block truncate text-[11px] text-[var(--text-muted)]">{m.subtitle}</span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-0.5 text-[11px]">
                  <span className="font-semibold text-[var(--text-secondary)]">{m.roundsLabel}</span>
                  {ok ? (
                    <span className="font-bold tabular-nums">{m.baseWinCoins}+ G</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-semibold text-[var(--text-muted)]">
                      <Lock className="h-3 w-3" />
                      Locked
                    </span>
                  )}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Selected mode */}
        <section className="flex min-h-0 flex-col overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
          <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-muted)]">
              Mode {selectedIndex + 1} of {BATTLE_MODES.length}
            </div>
            <h2 className="mt-1 font-display text-[clamp(1.75rem,4vw,3rem)] font-black uppercase leading-none tracking-tight">
              {mode.title}
            </h2>
            <p className="mt-1 text-sm font-semibold text-[var(--text-secondary)]">{mode.subtitle}</p>
            <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">{mode.description}</p>

            <dl className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                { label: "Format", value: mode.roundsLabel },
                { label: "Win reward", value: `${mode.baseWinCoins}+ Gold` },
                { label: "Cards needed", value: String(mode.minOwnedCards) },
                {
                  label: "Your cards",
                  value: String(ownedCards.length),
                  tone: missing > 0 ? "text-red-500" : "text-emerald-500",
                },
              ].map((s) => (
                <div key={s.label} className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] px-3 py-2.5">
                  <dt className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">{s.label}</dt>
                  <dd className={`mt-0.5 text-lg font-black tabular-nums ${s.tone ?? ""}`}>{s.value}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-5">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Your top cards
              </div>
              {topOwned.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">You don't own any cards yet.</p>
              ) : (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {topOwned.map((card) => (
                    <div
                      key={card.id}
                      title={`${card.name} · OVR ${card.overall}`}
                      className="relative h-[104px] w-[78px] shrink-0 overflow-hidden rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                    >
                      {card.portraitUrl ? (
                        <img
                          src={card.portraitUrl}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 h-full w-full object-cover object-top"
                        />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center px-1 text-center text-[10px] font-semibold">
                          {card.name}
                        </span>
                      )}
                      <span className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-black/75 px-1.5 py-0.5 text-white">
                        <span className="truncate text-[9px] font-semibold">{card.name}</span>
                        <span className="text-[11px] font-black tabular-nums">{card.overall}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Action bar */}
          <footer className="flex shrink-0 flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-3 sm:px-6">
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">Difficulty</span>
              <div role="radiogroup" aria-label="AI difficulty" className="flex rounded-md border border-[var(--border-subtle)] bg-[var(--bg-app)] p-0.5">
                {DIFFICULTIES.map((d) => (
                  <button
                    key={d}
                    type="button"
                    role="radio"
                    aria-checked={difficulty === d}
                    onClick={() => onChangeDifficulty(d)}
                    className={`h-8 rounded px-3.5 text-xs font-semibold capitalize transition ${focus} ${
                      difficulty === d
                        ? "bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm"
                        : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>

            <div className="ml-auto flex min-w-0 items-center gap-3">
              {check.ok ? (
                <button
                  type="button"
                  onClick={play}
                  className={`inline-flex h-12 items-center gap-2 rounded-lg bg-[var(--accent)] px-8 text-sm font-black uppercase tracking-[0.14em] text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] active:scale-[0.98] ${focus}`}
                >
                  Play {mode.title}
                  <ArrowRight className="h-4 w-4" />
                </button>
              ) : (
                <>
                  <p className="min-w-0 max-w-xs text-xs text-red-500">{check.reason}</p>
                  <button
                    type="button"
                    onClick={onGoToShop}
                    className={`inline-flex h-12 shrink-0 items-center gap-2 rounded-lg bg-[var(--accent)] px-6 text-sm font-black uppercase tracking-wider text-[var(--accent-fg)] transition hover:bg-[var(--accent-hover)] ${focus}`}
                  >
                    Go to shop
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              )}
            </div>
          </footer>
        </section>
      </div>
    </div>
  );
};
