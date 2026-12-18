import React, { useEffect, useRef, useState } from "react";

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
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const w = (canvas.width = 240);
    const h = (canvas.height = 330);

    // Metallic scratch foil
    ctx.fillStyle = "#2b2f3a";
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = "#484e5e";
    ctx.lineWidth = 3;
    ctx.strokeRect(8, 8, w - 16, h - 16);

    ctx.fillStyle = "#d8e276";
    ctx.font = "bold 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(rarityLabel.toUpperCase(), w / 2, h / 2 - 10);

    ctx.fillStyle = "#cbd5e1";
    ctx.font = "600 12px sans-serif";
    ctx.fillText("SCRATCH TO REVEAL", w / 2, h / 2 + 16);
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
    ctx.arc(x, y, 26, 0, Math.PI * 2);
    ctx.fill();

    strokesRef.current += 1;
    if (strokesRef.current >= 14) {
      setFading(true);
      window.setTimeout(onRevealed, 220);
    }
  };

  return (
    <div className="relative overflow-hidden rounded-lg">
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
