import React, { useState } from "react";
import type { Performer, Rarity } from "../types/game";
import { GameCard } from "./GameCard";

interface MobileRaritySlidersProps {
  cards: Performer[];
  selectedId?: string | null;
  isLocked?: (card: Performer) => boolean;
  onCardClick: (card: Performer) => void;
  renderCardFooter?: (card: Performer) => React.ReactNode;
}

const RARITY_ROWS: { id: Rarity; label: string; badgeCls: string }[] = [
  { id: "Legendary", label: "Legendary", badgeCls: "bg-sky-500/15 text-sky-400" },
  { id: "Epic", label: "Epic", badgeCls: "bg-amber-500/15 text-amber-400" },
  { id: "Rare", label: "Rare", badgeCls: "bg-slate-400/15 text-slate-300" },
  { id: "Common", label: "Common", badgeCls: "bg-orange-500/15 text-orange-300" },
];

const SmoothRarityRow: React.FC<{
  title: string;
  badgeCls: string;
  items: Performer[];
  selectedId?: string | null;
  isLocked?: (card: Performer) => boolean;
  onCardClick: (card: Performer) => void;
  renderCardFooter?: (card: Performer) => React.ReactNode;
}> = ({
  title,
  badgeCls,
  items,
  selectedId,
  isLocked,
  onCardClick,
  renderCardFooter,
}) => {
  const [limit, setLimit] = useState(12);

  if (items.length === 0) return null;

  const visibleItems = items.slice(0, limit);

  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between px-3">
        <span
          className={`rounded-md px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider ${badgeCls}`}
        >
          {title}
        </span>
        <span className="text-[11px] font-semibold text-[var(--text-muted)]">
          {items.length} {items.length === 1 ? "card" : "cards"}
        </span>
      </div>

      <div
        onScroll={(e) => {
          const el = e.currentTarget;
          if (
            limit < items.length &&
            el.scrollLeft + el.clientWidth >= el.scrollWidth - 260
          ) {
            setLimit((n) => Math.min(items.length, n + 12));
          }
        }}
        className="keep-card-dark flex snap-x snap-mandatory gap-3 overflow-x-auto px-3 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {visibleItems.map((card) => {
          const cardLocked = isLocked ? isLocked(card) : false;
          return (
            <div
              key={card.id}
              className="flex w-[172px] shrink-0 snap-start flex-col gap-1.5"
            >
              <div className="h-[268px] w-full">
                <GameCard
                  card={card}
                  selected={selectedId === card.id}
                  locked={cardLocked}
                  onClick={() => {
                    if (!cardLocked) onCardClick(card);
                  }}
                  className="!h-full !w-full !min-h-0 !max-h-none !min-w-0 !max-w-full"
                />
              </div>
              {renderCardFooter ? renderCardFooter(card) : null}
            </div>
          );
        })}
      </div>
    </section>
  );
};

export const MobileRaritySliders: React.FC<MobileRaritySlidersProps> = ({
  cards,
  selectedId,
  isLocked,
  onCardClick,
  renderCardFooter,
}) => {
  return (
    <div className="md:hidden">
      {RARITY_ROWS.map((row) => (
        <SmoothRarityRow
          key={row.id}
          title={row.label}
          badgeCls={row.badgeCls}
          items={cards.filter((c) => c.rarity === row.id)}
          selectedId={selectedId}
          isLocked={isLocked}
          onCardClick={onCardClick}
          renderCardFooter={renderCardFooter}
        />
      ))}
    </div>
  );
};
