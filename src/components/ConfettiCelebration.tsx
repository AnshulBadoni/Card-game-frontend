import React, { useEffect, useMemo } from "react";

interface ConfettiCelebrationProps {
  active: boolean;
  onComplete?: () => void;
  durationMs?: number;
}

const COLORS = [
  "#F3C552",
  "#4ADE80",
  "#38BDF8",
  "#FB7185",
  "#C084FC",
  "#F97316",
];

export const ConfettiCelebration: React.FC<ConfettiCelebrationProps> = ({
  active,
  onComplete,
  durationMs = 2400,
}) => {
  const pieces = useMemo(
    () =>
      Array.from({ length: 42 }, (_, i) => ({
        id: i,
        left: `${(i * 23.7) % 100}%`,
        delay: `${(i % 9) * 55}ms`,
        duration: `${1500 + (i % 6) * 220}ms`,
        color: COLORS[i % COLORS.length],
        size: 6 + (i % 4) * 2,
        drift: ((i % 5) - 2) * 28,
        spin: (i % 2 === 0 ? 1 : -1) * (240 + (i % 4) * 90),
      })),
    []
  );

  useEffect(() => {
    if (!active || !onComplete) return;
    const t = window.setTimeout(onComplete, durationMs);
    return () => window.clearTimeout(t);
  }, [active, durationMs, onComplete]);

  if (!active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[120] overflow-hidden"
    >
      <style>{`
        @keyframes confettiFall {
          0% {
            opacity: 1;
            transform: translate3d(0, -10vh, 0) rotate(0deg);
          }
          85% {
            opacity: 1;
          }
          100% {
            opacity: 0;
            transform: translate3d(var(--drift, 0px), 105vh, 0) rotate(var(--spin, 360deg));
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .confetti-piece { animation: none !important; opacity: 0 !important; }
        }
      `}</style>
      {pieces.map((p) => (
        <span
          key={p.id}
          className="confetti-piece absolute top-0 rounded-[2px]"
          style={
            {
              left: p.left,
              width: `${p.size}px`,
              height: `${Math.round(p.size * 1.4)}px`,
              backgroundColor: p.color,
              animation: `confettiFall ${p.duration} cubic-bezier(0.2, 0.7, 0.4, 1) ${p.delay} forwards`,
              "--drift": `${p.drift}px`,
              "--spin": `${p.spin}deg`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
};
