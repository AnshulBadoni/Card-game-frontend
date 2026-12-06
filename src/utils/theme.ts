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

const THEME_KEY = "acc_ui_theme_v1";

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
  root.style.setProperty("--bg-app", preset.bg);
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
