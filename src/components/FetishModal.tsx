import React, { useState } from "react";
import { Sparkles } from "lucide-react";
import { FetishItem } from "../types/game";

interface FetishModalProps {
  fetishes: FetishItem[];
  onSelect: (fetishName: string) => Promise<void>;
}

export const FetishModal: React.FC<FetishModalProps> = ({
  fetishes,
  onSelect,
}) => {
  const [selected, setSelected] = useState<string>(fetishes[0]?.name ?? "");
  const [saving, setSaving] = useState(false);

  const handleConfirm = async () => {
    if (!selected || saving) return;
    setSaving(true);
    try {
      await onSelect(selected);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl border border-[#2c303a] bg-[#15171c] p-6 shadow-2xl anim-enter-bottom">
        <div className="flex items-center gap-2.5 mb-2">
          <Sparkles className="w-5 h-5 text-[#c8f92a]" />
          <h2 className="font-display text-xl font-black text-white">
            Choose Your Club Preference
          </h2>
        </div>
        <p className="text-xs text-[#9ca3af] mb-4">
          Your preference tailors narrator commentary and character dialogue during battles.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-5">
          {fetishes.map((f) => {
            const active = selected === f.name;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setSelected(f.name)}
                className={`p-3.5 rounded-xl border text-left transition cursor-pointer ${
                  active
                    ? "border-[#c8f92a] bg-[#1a1f14]"
                    : "border-[#252830] bg-[#0e1014] hover:border-[#3b404e]"
                }`}
              >
                <div className="font-display text-sm font-bold text-white">
                  {f.name}
                </div>
                <div className="mt-1 text-[11px] text-[#9ca3af] leading-snug">
                  {f.description}
                </div>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={!selected || saving}
          onClick={() => void handleConfirm()}
          className="w-full h-11 rounded-lg bg-[#c8f92a] hover:bg-[#d4ff47] text-[#0b0c0e] text-sm font-extrabold cursor-pointer disabled:opacity-50"
        >
          {saving ? "Saving..." : "Confirm & Enter Club"}
        </button>
      </div>
    </div>
  );
};
