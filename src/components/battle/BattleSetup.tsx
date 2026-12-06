import React, { useState } from "react";
import { ArrowLeft, Check, Swords } from "lucide-react";
import { Performer } from "../../types/game";
import { BattleMatchState, BattleModeId } from "../../battle/types";
import { PerformerCard } from "../PerformerCard";
import { computeTeamBonus } from "../../battle/BattleEngine";

interface BattleSetupProps {
  mode: BattleModeId;
  ownedCards: Performer[];
  draftMatch: BattleMatchState | null;
  onPickDraftCard: (card: Performer) => void;
  onStartWithDeck: (selectedCards: Performer[]) => void;
  onBack: () => void;
}

export const BattleSetup: React.FC<BattleSetupProps> = ({
  mode,
  ownedCards,
  draftMatch,
  onPickDraftCard,
  onStartWithDeck,
  onBack,
}) => {
  const requiredCount = mode === "best_of_five" ? 5 : mode === "team" ? 3 : 1;
  const [selectedIds, setSelectedIds] = useState<string[]>(() =>
    ownedCards.slice(0, requiredCount).map((c) => c.id)
  );

  // Draft Mode UI
  if (mode === "draft" && draftMatch?.draft) {
    const { pickIndex, totalPicks, playerOffers } = draftMatch.draft;
    return (
      <div className="flex-1 overflow-y-auto p-5 lg:p-7">
        <div className="max-w-[1100px] mx-auto flex flex-col gap-6">
          <div className="flex items-center justify-between pb-3 border-b border-[#332724]">
            <div>
              <h1 className="font-display text-xl font-bold text-[#f5efe6]">
                Draft Arena — Pick {pickIndex + 1} of {totalPicks}
              </h1>
              <p className="text-xs text-[#a89b91]">
                Choose 1 card to add to your 5-card battle deck.
              </p>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="px-3 py-1.5 rounded-lg border border-[#4a352a] bg-[#1e1516] text-xs text-[#d4c7bc] flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-[780px] mx-auto w-full">
            {playerOffers.map((card, idx) => (
              <div key={`${card.id}-${idx}`} className="flex flex-col items-center gap-2.5">
                <PerformerCard performer={card} onSelect={() => onPickDraftCard(card)} />
                <button
                  type="button"
                  onClick={() => onPickDraftCard(card)}
                  className="w-full py-2 rounded-lg bg-[#8f2436] hover:bg-[#a82b40] text-white text-xs font-bold cursor-pointer"
                >
                  Draft {card.name}
                </button>
              </div>
            ))}
          </div>

          {draftMatch.playerDeck.length > 0 && (
            <div className="rounded-xl border border-[#332724] bg-[#181213] p-4">
              <div className="text-xs font-semibold text-[#c9a96e] mb-2">
                Your Drafted Deck ({draftMatch.playerDeck.length}/{totalPicks})
              </div>
              <div className="flex flex-wrap gap-2">
                {draftMatch.playerDeck.map((c, i) => (
                  <span
                    key={`${c.id}-${i}`}
                    className="px-3 py-1 rounded-full border border-[#4a352a] bg-[#241916] text-xs text-[#f5efe6]"
                  >
                    {c.name} (OVR {c.overall})
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Deck / Champion Selection for Best of Five, Team Battle, Survival
  const toggleCard = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (requiredCount === 1) return [id];
      if (prev.length >= requiredCount) return prev;
      return [...prev, id];
    });
  };

  const selectedCards = ownedCards.filter((c) => selectedIds.includes(c.id));
  const teamBonus = mode === "team" ? computeTeamBonus(selectedCards) : null;

  return (
    <div className="flex-1 overflow-y-auto p-5 lg:p-7">
      <div className="max-w-[1240px] mx-auto flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#332724]">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="p-2 rounded-lg border border-[#4a352a] bg-[#1e1516] text-[#d4c7bc] cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <div>
              <h1 className="font-display text-xl font-bold text-[#f5efe6]">
                Select {requiredCount === 1 ? "Your Champion" : `${requiredCount} Cards`}
              </h1>
              <p className="text-xs text-[#a89b91]">
                Selected {selectedCards.length} / {requiredCount}
                {teamBonus && teamBonus.bonusPoints > 0
                  ? ` · Team Bonus: +${teamBonus.bonusPoints} (${teamBonus.reason})`
                  : ""}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={selectedCards.length !== requiredCount}
            onClick={() => onStartWithDeck(selectedCards)}
            className="px-5 py-2.5 rounded-lg bg-[#8f2436] hover:bg-[#a82b40] disabled:opacity-40 text-white text-xs font-bold uppercase tracking-wider flex items-center gap-2 cursor-pointer"
          >
            <Swords className="w-4 h-4" />
            Start Battle
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {ownedCards.map((card) => {
            const isSelected = selectedIds.includes(card.id);
            return (
              <div key={card.id} className="relative flex flex-col gap-2">
                <PerformerCard
                  performer={card}
                  selected={isSelected}
                  onSelect={() => toggleCard(card.id)}
                />
                {isSelected && (
                  <span className="absolute top-2 left-2 w-6 h-6 rounded-full bg-[#58a85c] text-white flex items-center justify-center shadow">
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
