import React from "react";
import { Performer } from "../../types/game";
import { ATTRIBUTE_KEYS, AttributeKey } from "../../battle/types";

interface AttributeSelectorProps {
  playerCard: Performer | null;
  forcedAttribute: AttributeKey | null;
  disabled?: boolean;
  onSelectAttribute: (attr: AttributeKey) => void;
}

export const AttributeSelector: React.FC<AttributeSelectorProps> = ({
  playerCard,
  forcedAttribute,
  disabled = false,
  onSelectAttribute,
}) => {
  return (
    <div className="flex flex-col gap-2 w-full">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-[#b5a395] text-center">
        {forcedAttribute
          ? `Round Attribute: ${forcedAttribute.toUpperCase()}`
          : "Choose Attribute to Battle"}
      </div>

      <div className="grid grid-cols-5 gap-2">
        {ATTRIBUTE_KEYS.map((attr) => {
          const isForced = forcedAttribute === attr;
          const isLockedOut = forcedAttribute !== null && !isForced;
          const score = playerCard ? playerCard.attributes[attr] : "—";

          return (
            <button
              key={attr}
              type="button"
              disabled={disabled || !playerCard || isLockedOut}
              onClick={() => onSelectAttribute(attr)}
              className={`py-2 px-1.5 rounded-xl border text-center flex flex-col items-center gap-0.5 transition cursor-pointer ${
                isForced
                  ? "border-[#c9a96e] bg-[#3b2914] text-[#f7dfb0]"
                  : isLockedOut || disabled || !playerCard
                  ? "border-[#2e2320] bg-[#181213] text-[#6e645e] cursor-not-allowed opacity-55"
                  : "border-[#5c4234] bg-[#261a16] hover:border-[#c9a96e] hover:bg-[#36241d] text-[#f5efe6]"
              }`}
            >
              <span className="text-[9px] font-semibold uppercase tracking-wider text-[#b5a395]">
                {attr}
              </span>
              <span className="text-sm font-bold tabular-nums">{score}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
