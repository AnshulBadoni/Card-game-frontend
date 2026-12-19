import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import type { Performer } from "../types/game";
import { GameCard } from "./GameCard";
import { playInspectPop } from "../utils/feedback";

interface CardInspect3DModalProps {
  card: Performer | null;
  onClose: () => void;
}

export const CardInspect3DModal: React.FC<CardInspect3DModalProps> = ({
  card,
  onClose,
}) => {
  const [visible, setVisible] = useState(false);
  const [closing, setClosing] = useState(false);
  const [tilt, setTilt] = useState({ rx: 6, ry: -8, gx: 45, gy: 40 });

  useEffect(() => {
    if (!card) {
      setVisible(false);
      setClosing(false);
      return;
    }
    setClosing(false);
    setTilt({ rx: 6, ry: -8, gx: 45, gy: 40 });
    playInspectPop();
    const raf = window.requestAnimationFrame(() => setVisible(true));
    return () => window.cancelAnimationFrame(raf);
  }, [card]);

  const handleClose = () => {
    if (closing) return;
    setClosing(true);
    setVisible(false);
    window.setTimeout(onClose, 210);
  };

  useEffect(() => {
    if (!card) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [card]);

  if (!card || typeof document === "undefined") return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Inspect ${card.name}`}
      onClick={(e) => {
        e.stopPropagation();
        handleClose();
      }}
      className={`keep-card-dark fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-black/80 p-4 backdrop-blur-xl transition-opacity duration-200 ${
        visible && !closing ? "opacity-100" : "opacity-0"
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onPointerMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
          const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
          setTilt({
            rx: (0.5 - py) * 28,
            ry: (px - 0.5) * 30,
            gx: Math.round(px * 100),
            gy: Math.round(py * 100),
          });
        }}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
        style={{ perspective: "1100px" }}
        className={`touch-none select-none cursor-grab active:cursor-grabbing transition-all duration-200 ease-out ${
          visible && !closing
            ? "scale-100 translate-y-0"
            : "scale-75 translate-y-6"
        }`}
      >
        <div
          style={{
            transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transformStyle: "preserve-3d",
          }}
          className="relative h-[470px] w-[308px] transition-transform duration-75 ease-out sm:h-[520px] sm:w-[340px]"
        >
          <GameCard
            card={card}
            alwaysShowStats
            disableHoldInspect
            className="!h-full !w-full !min-h-0 !max-h-none !min-w-0 !max-w-full shadow-[0_28px_70px_rgba(0,0,0,0.8)]"
          />
          <div
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.36), rgba(243,197,82,0.18) 32%, rgba(96,165,250,0.12) 55%, transparent 75%)`,
            }}
            className="pointer-events-none absolute inset-0 z-30 rounded-lg mix-blend-screen"
          />
        </div>
      </div>

      <div
        className={`mt-5 flex items-center gap-3 transition-all duration-200 ${
          visible && !closing ? "opacity-100 translate-y-0" : "opacity-0 translate-y-2"
        }`}
      >
        <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-zinc-300">
          Drag to tilt 3D
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            handleClose();
          }}
          className="rounded-full bg-white/15 px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white hover:bg-white/25 cursor-pointer"
        >
          Close
        </button>
      </div>
    </div>,
    document.body
  );
};
