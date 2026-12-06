import React from "react";

interface GameEnvironmentProps {
  children: React.ReactNode;
}

export const GameEnvironment: React.FC<GameEnvironmentProps> = ({ children }) => {
  return (
    <div
      className="relative flex-1 w-full h-full flex flex-col justify-between overflow-hidden pt-[78px]"
      style={{
        background:
          "linear-gradient(180deg, #7a2663 0%, #4b1854 34%, #1a091f 68%, #000000 100%)",
      }}
    >
      {children}
    </div>
  );
};
