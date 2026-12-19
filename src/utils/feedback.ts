// Lightweight Web Audio API synth + haptic micro-feedback (zero external audio files)

const MUTE_KEY = "sfx_muted";
let sharedCtx: AudioContext | null = null;

export function isFeedbackMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === "true";
  } catch {
    return false;
  }
}

export function setFeedbackMuted(muted: boolean): void {
  try {
    localStorage.setItem(MUTE_KEY, muted ? "true" : "false");
    window.dispatchEvent(new Event("feedback-settings-changed"));
  } catch {
    // ignore storage errors
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = "sine",
  gainPeak = 0.06,
  delaySec = 0
): void {
  if (isFeedbackMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

function vibrate(pattern: number | number[]): void {
  if (isFeedbackMuted()) return;
  if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported environments
    }
  }
}

export function playInspectPop(): void {
  playTone(440, 0.08, "triangle", 0.05, 0);
  playTone(660, 0.11, "triangle", 0.05, 0.05);
  vibrate(15);
}

export function playRevealChime(rarity?: string): void {
  const lower = (rarity ?? "").toLowerCase();
  if (lower.includes("legend")) {
    playTone(523.25, 0.14, "triangle", 0.06, 0);
    playTone(659.25, 0.14, "triangle", 0.06, 0.07);
    playTone(783.99, 0.16, "triangle", 0.065, 0.14);
    playTone(1046.5, 0.24, "sine", 0.07, 0.21);
    vibrate([15, 35, 25]);
  } else if (lower.includes("epic")) {
    playTone(493.88, 0.12, "triangle", 0.055, 0);
    playTone(659.25, 0.14, "triangle", 0.06, 0.07);
    playTone(880, 0.2, "sine", 0.065, 0.14);
    vibrate(20);
  } else {
    playTone(440, 0.1, "sine", 0.05, 0);
    playTone(587.33, 0.14, "sine", 0.05, 0.06);
    vibrate(15);
  }
}

export function playLevelUpChime(): void {
  playTone(523.25, 0.11, "triangle", 0.06, 0);
  playTone(659.25, 0.11, "triangle", 0.06, 0.07);
  playTone(783.99, 0.12, "triangle", 0.065, 0.14);
  playTone(1046.5, 0.22, "triangle", 0.07, 0.21);
  vibrate([15, 40, 25]);
}

export function playRoundWinChime(): void {
  playTone(440, 0.1, "triangle", 0.055, 0);
  playTone(554.37, 0.1, "triangle", 0.055, 0.06);
  playTone(659.25, 0.18, "triangle", 0.065, 0.12);
  vibrate(18);
}
