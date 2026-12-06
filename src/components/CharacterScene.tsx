import React from "react";

interface CharacterSceneProps {
  onClickPacks: () => void;
}

export const CharacterScene: React.FC<CharacterSceneProps> = ({ onClickPacks }) => {
  return (
    <div className="relative flex-1 h-full flex flex-col items-center justify-end pointer-events-none select-none">
      {/* Compact Dark-Maroon / Brown Illustrated Speech Bubble */}
      <div className="pointer-events-auto relative mb-2 md:-translate-x-28 px-4 py-2.5 rounded-2xl border-2 border-[#b59173] bg-[#2a1518]/95 text-xs font-semibold text-[#f5efe6] shadow-[0_6px_16px_rgba(0,0,0,0.45)] max-w-[240px] text-center z-20">
        <div>New pack is available!</div>
        <button
          type="button"
          onClick={onClickPacks}
          className="text-[#f28ca8] font-bold hover:underline cursor-pointer mt-0.5"
        >
          Wanna try your luck? ♥
        </button>
        <div className="w-3 h-3 bg-[#2a1518] border-r-2 border-b-2 border-[#b59173] rotate-45 absolute -bottom-[7px] right-7" />
      </div>

      {/* Central Host Character Asset */}
      <div className="relative flex items-end justify-center w-full max-w-[380px] md:max-w-[440px] h-[58vh] min-h-[300px] max-h-[480px]">
        <img
          src="/char.png"
          alt="Beach Bar Host"
          draggable={false}
          className="h-full w-auto object-contain drop-shadow-[0_12px_20px_rgba(0,0,0,0.45)]"
        />
      </div>
    </div>
  );
};
