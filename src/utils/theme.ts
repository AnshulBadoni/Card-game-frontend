export interface ThemePreset {
  id: string;
  name: string;
  bg: string;
  accent: string;
  accentHover: string;
  accentFg: string;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "obsidian-lime",
    name: "Obsidian Lime",
    bg: "#0b0c0e",
    accent: "#c8f92a",
    accentHover: "#d4ff47",
    accentFg: "#0b0c0e",
  },
  {
    id: "midnight-indigo",
    name: "Midnight Indigo",
    bg: "linear-gradient(135deg, #06081a 0%, #1a1142 55%, #090b1a 100%)",
    accent: "#38bdf8",
    accentHover: "#7dd3fc",
    accentFg: "#06101a",
  },
  {
    id: "royal-amethyst",
    name: "Royal Amethyst",
    bg: "linear-gradient(135deg, #10071c 0%, #370d52 55%, #12081c 100%)",
    accent: "#e879f9",
    accentHover: "#f0abfc",
    accentFg: "#14061a",
  },
  {
    id: "crimson-velvet",
    name: "Crimson Velvet",
    bg: "linear-gradient(135deg, #14070b 0%, #450a1e 55%, #12070b 100%)",
    accent: "#fb7185",
    accentHover: "#fda4af",
    accentFg: "#1a060b",
  },
  {
    id: "emerald-slate",
    name: "Emerald Slate",
    bg: "linear-gradient(135deg, #061412 0%, #0d3b32 55%, #071210 100%)",
    accent: "#34d399",
    accentHover: "#6ee7b7",
    accentFg: "#04140f",
  },
];

export type ColorMode = "dark" | "light";

const THEME_KEY = "acc_ui_theme_v1";
const COLOR_MODE_KEY = "acc_color_mode_v1";

export function loadSavedColorMode(): ColorMode {
  try {
    return localStorage.getItem(COLOR_MODE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

export function applyColorMode(mode: ColorMode): ColorMode {
  const root = document.documentElement;
  const isLight = mode === "light";
  root.classList.toggle("light-mode", isLight);
  root.setAttribute("data-theme", mode);

  if (isLight) {
    root.style.setProperty("--bg-app", "#f3f5fa");
    root.style.setProperty("--bg-canvas", "#f3f5fa");
    root.style.setProperty("--bg-surface", "#ffffff");
    root.style.setProperty("--bg-elevated", "#f8fafc");
    root.style.setProperty("--bg-hover", "#e2e8f0");
    root.style.setProperty("--border-subtle", "#cbd5e1");
    root.style.setProperty("--border-strong", "#94a3b8");
    root.style.setProperty("--text-primary", "#0f172a");
    root.style.setProperty("--text-secondary", "#475569");
    root.style.setProperty("--text-muted", "#64748b");
  } else {
    const savedPreset =
      THEME_PRESETS.find((t) => t.id === loadSavedThemeId()) ?? THEME_PRESETS[0];
    root.style.setProperty("--bg-app", savedPreset.bg);
    root.style.setProperty("--bg-canvas", "#0b0c0e");
    root.style.setProperty("--bg-surface", "#15171c");
    root.style.setProperty("--bg-elevated", "#1c1f26");
    root.style.setProperty("--bg-hover", "#242832");
    root.style.setProperty("--border-subtle", "#252830");
    root.style.setProperty("--border-strong", "#353945");
    root.style.setProperty("--text-primary", "#ffffff");
    root.style.setProperty("--text-secondary", "#9ca3af");
    root.style.setProperty("--text-muted", "#6b7280");
  }

  try {
    localStorage.setItem(COLOR_MODE_KEY, mode);
  } catch {
    // ignore storage errors
  }
  return mode;
}

export function loadSavedThemeId(): string {
  try {
    return localStorage.getItem(THEME_KEY) || "obsidian-lime";
  } catch {
    return "obsidian-lime";
  }
}

export function applyThemePreset(id: string): ThemePreset {
  const preset =
    THEME_PRESETS.find((t) => t.id === id) ?? THEME_PRESETS[0];
  const root = document.documentElement;
  if (loadSavedColorMode() === "dark") {
    root.style.setProperty("--bg-app", preset.bg);
  }
  root.style.setProperty("--accent", preset.accent);
  root.style.setProperty("--accent-hover", preset.accentHover);
  root.style.setProperty("--accent-fg", preset.accentFg);
  try {
    localStorage.setItem(THEME_KEY, preset.id);
  } catch {
    // ignore storage errors
  }
  return preset;
}
