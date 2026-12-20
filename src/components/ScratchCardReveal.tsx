import React, { useEffect, useRef, useState } from "react";
import { playRevealChime } from "../utils/feedback";

interface ScratchCardRevealProps {
  revealed: boolean;
  onRevealed: () => void;
  rarityLabel?: string;
  children: React.ReactNode;
}

export const ScratchCardReveal: React.FC<ScratchCardRevealProps> = ({
  revealed,
  onRevealed,
  rarityLabel = "MYSTERY",
  children,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const strokesRef = useRef(0);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    if (revealed) return;
    strokesRef.current = 0;
    setFading(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = 240);
    const h = (canvas.height = 330);

    const lower = rarityLabel.toLowerCase();
    const isLeg = lower.includes("legend");
    const isEpic = lower.includes("epic");
    const isRare = lower.includes("rare");

    const drawOverlay = () => {
      ctx.strokeStyle = isLeg ? "#38bdf8" : isEpic ? "#facc15" : isRare ? "#94a3b8" : "#484e5e";
      ctx.lineWidth = isLeg || isEpic ? 4 : 3;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      // Subtle dark pill behind label so text is always crisp over metallic foil
      ctx.fillStyle = "rgba(10, 12, 16, 0.72)";
      ctx.fillRect(24, h / 2 - 32, w - 48, 62);

      ctx.fillStyle = isLeg ? "#7dd3fc" : isEpic ? "#fde047" : isRare ? "#e2e8f0" : "#d8e276";
      ctx.font = "bold 14px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(rarityLabel.toUpperCase(), w / 2, h / 2 - 8);

      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 11px sans-serif";
      ctx.fillText("SCRATCH TO REVEAL", w / 2, h / 2 + 16);
    };

    // Metallic scratch foil fallback while foil texture loads
    const grad = ctx.createLinearGradient(0, 0, w, h);
    if (isLeg) {
      grad.addColorStop(0, "#0f2a3d");
      grad.addColorStop(1, "#1e1b4b");
    } else if (isEpic) {
      grad.addColorStop(0, "#2f2208");
      grad.addColorStop(1, "#271704");
    } else {
      grad.addColorStop(0, "#2b2f3a");
      grad.addColorStop(1, "#1f232c");
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    drawOverlay();

    let cancelled = false;
    const foilSrc = isLeg
      ? "/assets/scratch/foil-prism.jpg"
      : isEpic
      ? "/assets/scratch/foil-gold.jpg"
      : "/assets/scratch/foil-silver.jpg";
    const img = new Image();
    img.onload = () => {
      if (cancelled || strokesRef.current > 0) return;
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(img, 0, 0, w, h);
      drawOverlay();
    };
    img.src = foilSrc;
    return () => {
      cancelled = true;
    };
  }, [revealed, rarityLabel]);

  const scratchAt = (clientX: number, clientY: number) => {
    if (revealed || fading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * canvas.width;
    const y = ((clientY - rect.top) / rect.height) * canvas.height;

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();

    strokesRef.current += 1;
    if (strokesRef.current >= 18 && strokesRef.current % 3 === 0) {
      const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
      let cleared = 0;
      let total = 0;
      for (let i = 3; i < pixels.length; i += 64) {
        total += 1;
        if (pixels[i] < 128) cleared += 1;
      }
      if (total > 0 && cleared / total >= 0.45) {
        setFading(true);
        playRevealChime(rarityLabel);
        window.setTimeout(onRevealed, 220);
      }
    }
  };

  const lowerRarity = rarityLabel.toLowerCase();
  const glowCls = !revealed
    ? lowerRarity.includes("legend")
      ? "ring-2 ring-cyan-400/75 shadow-[0_0_26px_rgba(34,211,238,0.45)]"
      : lowerRarity.includes("epic")
      ? "ring-2 ring-amber-400/75 shadow-[0_0_24px_rgba(250,204,21,0.4)]"
      : lowerRarity.includes("rare")
      ? "ring-1 ring-slate-300/45"
      : ""
    : "animate-[bentoFadeUp_280ms_ease-out]";

  return (
    <div className={`relative overflow-hidden rounded-lg transition-all duration-300 ${glowCls}`}>
      {children}
      {!revealed && (
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            drawingRef.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!drawingRef.current) return;
            scratchAt(e.clientX, e.clientY);
          }}
          onPointerUp={() => {
            drawingRef.current = false;
          }}
          onPointerCancel={() => {
            drawingRef.current = false;
          }}
          className={`absolute inset-0 z-30 h-full w-full touch-none cursor-crosshair transition-opacity duration-200 ${
            fading ? "opacity-0" : "opacity-100"
          }`}
        />
      )}
    </div>
  );
};
