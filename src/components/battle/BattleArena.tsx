import React from "react";
import { ArrowRight, Shield, Swords } from "lucide-react";
import { Performer } from "../../types/game";
import { AttributeKey, BattleMatchState } from "../../battle/types";
import { BattleCard } from "./BattleCard";
import { AttributeSelector } from "./AttributeSelector";

interface BattleArenaProps {
  match: BattleMatchState;
  onSelectCard: (card: Performer) => void;
  onSelectAttribute: (attr: AttributeKey) => void;
    onNextRound: () => void;
    onForfeit: () => void;
  }

  export const BattleArena: React.FC<BattleArenaProps> = ({
    match,
    onSelectCard,
    onSelectAttribute,
    onNextRound,
    onForfeit,
  }) => {
  const isReveal = match.status === "round_reveal";
  const lastRecord = match.history[match.history.length - 1] ?? null;

  const remainingHand =
    match.mode === "best_of_five" ||
    match.mode === "draft" ||
    match.mode === "team"
      ? match.playerDeck.filter(
          (c) => !match.usedPlayerCardIds.includes(c.id)
        )
      : [];

  const playerHighlight =
    isReveal && lastRecord
      ? lastRecord.winner === "player"
        ? "win"
        : lastRecord.winner === "ai"
        ? "lose"
        : "draw"
      : null;

  const aiHighlight =
    isReveal && lastRecord
      ? lastRecord.winner === "ai"
        ? "win"
        : lastRecord.winner === "player"
        ? "lose"
        : "draw"
      : null;

  return (
    <div className="flex-1 overflow-y-auto p-4 lg:p-6">
      <div className="max-w-[1280px] mx-auto flex flex-col gap-5">
        {/* Match Header: Player vs AI + Round + Score */}
        <div className="rounded-xl border border-[#3d2e29] bg-[#1a1213] px-4 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full border border-[#c9a96e] bg-[#2a1d17] flex items-center justify-center text-xs font-bold text-[#c9a96e]">
              YOU
            </div>
            <div>
              <div className="text-xs font-bold text-[#f5efe6]">You</div>
              <div className="text-[11px] text-[#9e9188] capitalize">
                {match.mode.replace("_", " ")} · {match.difficulty} AI
              </div>
            </div>
          </div>

          {/* Center Scoreboard */}
          <div className="flex items-center gap-4">
            <span className="text-2xl font-bold tabular-nums text-[#63c276]">
              {match.playerScore}
            </span>
            <div className="flex flex-col items-center">
              <span className="text-[10px] font-semibold uppercase tracking-widest text-[#c9a96e]">
                {match.mode === "survival"
                  ? `Streak ${match.survivalStreak}`
                  : `Round ${match.currentRound} / ${match.maxRounds}`}
              </span>
              <span className="text-[11px] text-[#8f7f75]">VS</span>
            </div>
            <span className="text-2xl font-bold tabular-nums text-[#e07a7a]">
              {match.aiScore}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-xs font-bold text-[#f5efe6]">
                {match.opponent.name}
              </div>
              <div className="text-[11px] text-[#9e9188]">
                {match.opponent.title} ({match.opponent.difficulty})
              </div>
            </div>
            <div className="w-9 h-9 rounded-full border border-[#6e4f3e] bg-[#281b18] flex items-center justify-center text-xs font-bold text-[#e6c387]">
              {match.opponent.initials}
            </div>
            <button
              type="button"
              onClick={onForfeit}
              className="ml-2 px-2.5 py-1 rounded border border-[#4a2626] bg-[#261414] text-[11px] text-[#e07a7a] hover:border-[#e07a7a] cursor-pointer"
            >
              Exit
            </button>
          </div>
        </div>

        {/* Team Bonus Banner */}
        {match.mode === "team" &&
          (match.playerTeamBonus.bonusPoints > 0 ||
            match.aiTeamBonus.bonusPoints > 0) && (
            <div className="rounded-lg border border-[#4a352a] bg-[#211714] px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
              <span className="text-[#8be098]">
                Your Team Bonus: +{match.playerTeamBonus.bonusPoints} (
                {match.playerTeamBonus.reason})
              </span>
              <span className="text-[#e09d9d]">
                AI Team Bonus: +{match.aiTeamBonus.bonusPoints} (
                {match.aiTeamBonus.reason})
              </span>
            </div>
          )}

        {/* Main Arena Grid: Cards + Controls + History */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Center Card Duel Stage */}
          <div className="lg:col-span-8 rounded-2xl border border-[#3d2e29] bg-[#161011] p-5 flex flex-col items-center gap-5">
            <div className="flex flex-wrap items-center justify-center gap-6 sm:gap-10 w-full">
              <BattleCard
                performer={match.activePlayerCard}
                label="Your Active Card"
                highlightWinner={playerHighlight}
              />

              <div className="flex flex-col items-center gap-2">
                <div className="w-11 h-11 rounded-full border border-[#5c4234] bg-[#241814] flex items-center justify-center text-[#c9a96e]">
                  <Swords className="w-5 h-5" />
                </div>
                {isReveal && lastRecord && (
                  <div className="text-center">
                    <div className="text-xs font-bold uppercase text-[#c9a96e]">
                      {lastRecord.attribute}
                    </div>
                    <div className="text-sm font-bold tabular-nums text-[#f5efe6]">
                      {lastRecord.playerScore} vs {lastRecord.aiScore}
                    </div>
                  </div>
                )}
              </div>

              <BattleCard
                performer={match.activeAiCard}
                hidden={!isReveal}
                label={match.opponent.name}
                highlightWinner={aiHighlight}
              />
            </div>

            {/* Attribute Selector OR Round Reveal Banner */}
            {isReveal && lastRecord ? (
              <div className="w-full rounded-xl border border-[#4a352a] bg-[#211614] p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[#f5efe6]">
                    {lastRecord.winner === "player"
                      ? "You won this round!"
                      : lastRecord.winner === "ai"
                      ? `${match.opponent.name} won this round.`
                      : "Round Draw — Equal ratings!"}
                  </div>
                  <div className="text-xs text-[#a89b91]">
                    {lastRecord.playerCard.name} ({lastRecord.playerScore}) vs{" "}
                    {lastRecord.aiCard.name} ({lastRecord.aiScore}) on{" "}
                    <span className="uppercase font-semibold">
                      {lastRecord.attribute}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={onNextRound}
                  className="px-5 py-2 rounded-lg bg-[#c9a96e] text-[#140e0c] text-xs font-bold uppercase tracking-wider hover:bg-[#d8b87d] flex items-center gap-1.5 cursor-pointer"
                >
                  <span>
                    {match.mode !== "survival" &&
                    match.currentRound >= match.maxRounds
                      ? "View Final Result"
                      : "Next Round"}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <AttributeSelector
                playerCard={match.activePlayerCard}
                forcedAttribute={match.forcedAttribute}
                onSelectAttribute={onSelectAttribute}
              />
            )}

            {/* Hand Switcher for Deck Modes */}
            {!isReveal && remainingHand.length > 1 && (
              <div className="w-full pt-3 border-t border-[#2c211f]">
                <div className="text-[11px] font-semibold text-[#9e9188] mb-2">
                  Available Cards in Your Hand ({remainingHand.length}) — Click to switch:
                </div>
                <div className="flex flex-wrap gap-2">
                  {remainingHand.map((card) => {
                    const isActive = match.activePlayerCard?.id === card.id;
                    return (
                      <button
                        key={card.id}
                        type="button"
                        onClick={() => onSelectCard(card)}
                        className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-2 cursor-pointer transition ${
                          isActive
                            ? "border-[#c9a96e] bg-[#362615] text-[#f5efe6]"
                            : "border-[#3a2c28] bg-[#1e1516] text-[#bfb3a8] hover:border-[#6e4f3e]"
                        }`}
                      >
                        <Shield className="w-3 h-3 text-[#c9a96e]" />
                        <span>{card.name}</span>
                        <span className="text-[10px] text-[#9e9188]">
                          OVR {card.overall}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Round History Log */}
          <aside className="lg:col-span-4 rounded-2xl border border-[#3d2e29] bg-[#1a1213] p-4 flex flex-col gap-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#c9a96e] pb-2 border-b border-[#2e2320]">
              Battle History ({match.history.length})
            </h3>
            {match.history.length === 0 ? (
              <p className="text-xs text-[#8f7f75] py-6 text-center">
                Pick an attribute to start Round 1.
              </p>
            ) : (
              <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto">
                {[...match.history].reverse().map((r) => (
                  <div
                    key={r.roundNumber}
                    className="p-2.5 rounded-lg border border-[#2f2421] bg-[#130e0f] text-xs flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-[#f5efe6]">
                        R{r.roundNumber} ·{" "}
                        <span className="uppercase text-[#c9a96e]">
                          {r.attribute}
                        </span>
                      </div>
                      <div className="text-[11px] text-[#9e9188] truncate">
                        {r.playerCard.name} ({r.playerScore}) vs {r.aiCard.name} (
                        {r.aiScore})
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                        r.winner === "player"
                          ? "bg-[#1c3320] text-[#8be098]"
                          : r.winner === "ai"
                          ? "bg-[#331a1a] text-[#e08b8b]"
                          : "bg-[#2e2618] text-[#e6c387]"
                      }`}
                    >
                      {r.winner === "player"
                        ? "Win"
                        : r.winner === "ai"
                        ? "Loss"
                        : "Draw"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
};
