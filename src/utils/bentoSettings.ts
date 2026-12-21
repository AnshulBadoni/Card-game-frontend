export type BentoBgMode = "blur" | "gradient" | "solid";
export type BentoHeroMode = "cards" | "full_image";
export type BentoGradientDir = "bottom" | "diagonal";

export interface BentoSettings {
  bgMode: BentoBgMode;
  blurPct: number;
  heroMode: BentoHeroMode;
  bgColor: string;
  gradientColor1: string;
  gradientColor2: string;
  gradientDir: BentoGradientDir;
}

export const BENTO_SETTINGS_EVENT = "bento-settings-changed";
export const DEFAULT_BENTO_BLUR_PCT = 15;
export const DEFAULT_BENTO_BG_COLOR = "#1E1B4B";
export const DEFAULT_GRADIENT_C1 = "#4F46E5";
export const DEFAULT_GRADIENT_C2 = "#0891B2";

export function loadBentoSettings(): BentoSettings {
  try {
    const rawMode = localStorage.getItem("bento_bg_mode");
    const bgMode: BentoBgMode =
      rawMode === "gradient" ? "gradient" : rawMode === "solid" ? "solid" : "blur";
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
    const rawColor = localStorage.getItem("bento_bg_color") ?? DEFAULT_BENTO_BG_COLOR;
    const bgColor = /^#[0-9a-fA-F]{6}$/.test(rawColor) ? rawColor : DEFAULT_BENTO_BG_COLOR;
    const rawC1 = localStorage.getItem("bento_grad_c1") ?? DEFAULT_GRADIENT_C1;
    const gradientColor1 = /^#[0-9a-fA-F]{6}$/.test(rawC1) ? rawC1 : DEFAULT_GRADIENT_C1;
    const rawC2 = localStorage.getItem("bento_grad_c2") ?? DEFAULT_GRADIENT_C2;
    const gradientColor2 = /^#[0-9a-fA-F]{6}$/.test(rawC2) ? rawC2 : DEFAULT_GRADIENT_C2;
    const gradientDir: BentoGradientDir =
      localStorage.getItem("bento_grad_dir") === "diagonal" ? "diagonal" : "bottom";
    return { bgMode, blurPct, heroMode, bgColor, gradientColor1, gradientColor2, gradientDir };
  } catch {
    return {
      bgMode: "blur",
      blurPct: DEFAULT_BENTO_BLUR_PCT,
      heroMode: "cards",
      bgColor: DEFAULT_BENTO_BG_COLOR,
      gradientColor1: DEFAULT_GRADIENT_C1,
      gradientColor2: DEFAULT_GRADIENT_C2,
      gradientDir: "bottom",
    };
  }
}

export function saveBentoSetting(
  key:
    | "bento_bg_mode"
    | "bento_blur_pct"
    | "bento_hero_mode"
    | "bento_bg_color"
    | "bento_grad_c1"
    | "bento_grad_c2"
    | "bento_grad_dir",
  value: string
): void {
  try {
    localStorage.setItem(key, value);
    window.dispatchEvent(new Event(BENTO_SETTINGS_EVENT));
  } catch {
    // ignore storage errors
  }
}
