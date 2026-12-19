export type BentoBgMode = "blur" | "gradient";
export type BentoHeroMode = "cards" | "full_image";

export interface BentoSettings {
  bgMode: BentoBgMode;
  blurPct: number;
  heroMode: BentoHeroMode;
}

export const BENTO_SETTINGS_EVENT = "bento-settings-changed";
export const DEFAULT_BENTO_BLUR_PCT = 15;

export function loadBentoSettings(): BentoSettings {
  try {
    const bgMode: BentoBgMode =
      localStorage.getItem("bento_bg_mode") === "gradient" ? "gradient" : "blur";
    const rawBlur = Number(
      localStorage.getItem("bento_blur_pct") ?? DEFAULT_BENTO_BLUR_PCT
    );
    const blurPct = Number.isFinite(rawBlur)
      ? Math.max(0, Math.min(100, rawBlur))
      : DEFAULT_BENTO_BLUR_PCT;
    const heroMode: BentoHeroMode =
      localStorage.getItem("bento_hero_mode") === "full_image"
        ? "full_image"
        : "cards";
    return { bgMode, blurPct, heroMode };
  } catch {
    return {
      bgMode: "blur",
      blurPct: DEFAULT_BENTO_BLUR_PCT,
      heroMode: "cards",
    };
  }
}

export function saveBentoSetting(
  key: "bento_bg_mode" | "bento_blur_pct" | "bento_hero_mode",
  value: string
): void {
  try {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(BENTO_SETTINGS_EVENT));
  } catch {
    // ignore storage errors
  }
}
