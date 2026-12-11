import React, { useState } from "react";
import { Check, EyeOff, Moon, Palette, Settings, Sun, X } from "lucide-react";
import { ColorMode, THEME_PRESETS, ThemePreset } from "../utils/theme";

interface SettingsModalProps {
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  currentThemeId: string;
  onSelectTheme: (preset: ThemePreset) => void;
  workMode: boolean;
  onToggleWorkMode: () => void;
  isAdmin?: boolean;
  onOpenAdmin: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  colorMode,
  onChangeColorMode,
  currentThemeId,
  onSelectTheme,
  workMode,
  onToggleWorkMode,
  isAdmin = false,
  onOpenAdmin,
  onClose,
}) => {
  const [musicTrack, setMusicTrack] = useState(() => localStorage.getItem("acc_game_music_track") ?? "/assets/audio/1.mp3");
  const [musicEnabled, setMusicEnabled] = useState(() => localStorage.getItem("acc_game_music_enabled") !== "false");
  const [musicVolume, setMusicVolume] = useState(() => Number(localStorage.getItem("acc_game_music_volume") ?? "0.25"));
  const [effectsVolume, setEffectsVolume] = useState(() => Number(localStorage.getItem("acc_game_effects_volume") ?? "0.65"));
  const saveAudio = (key: string, value: string) => { localStorage.setItem(key, value); window.dispatchEvent(new Event("acc_game_audio_settings")); };
  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-[#2c303a] bg-[#15171c] p-5 sm:p-6 shadow-2xl anim-enter-bottom flex flex-col gap-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-[#252830]">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[var(--accent)]" />
            <h2 className="font-display text-lg font-black text-white">
              Site Theme &amp; Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-[#9ca3af] hover:text-white cursor-pointer"
            aria-label="Close settings"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#9ca3af] mb-2">
            Appearance Mode
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onChangeColorMode("dark")}
              className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition cursor-pointer ${
                colorMode === "dark"
                  ? "border-[var(--accent)] bg-[#1b1e25] text-white"
                  : "border-[#252830] bg-[#0e1014] text-[#9ca3af]"
              }`}
            >
              <Moon className="w-4 h-4" /> Dark Mode
            </button>
            <button
              type="button"
              onClick={() => onChangeColorMode("light")}
              className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-bold transition cursor-pointer ${
                colorMode === "light"
                  ? "border-[var(--accent)] bg-[#1b1e25] text-white"
                  : "border-[#252830] bg-[#0e1014] text-[#9ca3af]"
              }`}
            >
              <Sun className="w-4 h-4 text-amber-400" /> Light Mode
            </button>
          </div>
        </div>

        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#9ca3af] mb-2.5">
            Background &amp; Accent Theme
          </div>
          <div className="grid grid-cols-1 gap-2">
            {THEME_PRESETS.map((preset) => {
              const active = preset.id === currentThemeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectTheme(preset)}
                  className={`p-3 rounded-xl border flex items-center justify-between transition cursor-pointer ${
                    active
                      ? "border-[var(--accent)] bg-[#1b1e25]"
                      : "border-[#252830] bg-[#0e1014] hover:border-[#3b404e]"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-9 h-9 rounded-lg border border-white/15 shrink-0"
                      style={{ background: preset.bg }}
                    />
                    <div className="text-left">
                      <div className="text-xs font-bold text-white">
                        {preset.name}
                      </div>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: preset.accent }}
                        />
                        <span className="text-[10px] text-[#9ca3af]">
                          Button &amp; Highlight Accent
                        </span>
                      </div>
                    </div>
                  </div>
                  {active && (
                    <Check className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <section className="rounded-xl border border-[#252830] bg-[#0e1014] p-3.5">
          <div className="mb-3 flex items-center gap-2"><Settings className="h-4 w-4 text-[var(--accent)]"/><div className="text-xs font-bold text-white">Game Audio</div></div>
          <label className="flex items-center justify-between gap-3 text-[11px] font-semibold text-[var(--text-primary)]">Background music
            <input type="checkbox" checked={musicEnabled} onChange={e=>{setMusicEnabled(e.target.checked);saveAudio("acc_game_music_enabled",String(e.target.checked));}} className="h-4 w-4 accent-[var(--accent)]"/>
          </label>
          <label className="mt-3 block text-[11px] text-[var(--text-secondary)]">Developer playlist
            <select value={musicTrack} onChange={e=>{setMusicTrack(e.target.value);saveAudio("acc_game_music_track",e.target.value);}} className="mt-1.5 h-10 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--accent)]">
              <option value="/assets/audio/1.mp3">Track 01</option>
              <option value="/assets/audio/2.mp3">Track 02</option>
            </select>
          </label>
          <p className="mt-1 text-[10px] text-[var(--text-muted)]">Choose a built-in soundtrack or turn background music off. Story scenes can temporarily override the selected track.</p>
          <label className="mt-3 flex items-center justify-between gap-3 text-[11px] text-[#9ca3af]">Music volume <span className="tabular-nums text-white">{Math.round(musicVolume*100)}%</span></label>
          <input aria-label="Music volume" type="range" min="0" max="1" step="0.05" value={musicVolume} onChange={e=>{setMusicVolume(Number(e.target.value));saveAudio("acc_game_music_volume",e.target.value);}} className="mt-1 w-full accent-[var(--accent)]"/>
          <label className="mt-2 flex items-center justify-between gap-3 text-[11px] text-[#9ca3af]">Sound effects <span className="tabular-nums text-white">{Math.round(effectsVolume*100)}%</span></label>
          <input aria-label="Sound effects volume" type="range" min="0" max="1" step="0.05" value={effectsVolume} onChange={e=>{setEffectsVolume(Number(e.target.value));saveAudio("acc_game_effects_volume",e.target.value);}} className="mt-1 w-full accent-[var(--accent)]"/>
        </section>

        {/* Work Mode Toggle */}
        <div className="p-3.5 rounded-xl border border-[#252830] bg-[#0e1014] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-[#1b1e25] flex items-center justify-center text-[var(--accent)] shrink-0">
              <EyeOff className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-bold text-white">Work Mode</div>
              <div className="text-[11px] text-[#9ca3af]">
                Hide all card images &amp; videos across the site
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={workMode}
            aria-label="Toggle Work Mode"
            onClick={onToggleWorkMode}
            className={`w-11 h-6 rounded-full transition relative cursor-pointer shrink-0 ${
              workMode ? "bg-[var(--accent)]" : "bg-[#2c303a]"
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                workMode ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>

        <div className="pt-3 border-t border-[#252830] flex items-center justify-between gap-3">
          {isAdmin ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenAdmin();
              }}
              className="px-4 py-2.5 rounded-lg border border-[#2c303a] bg-[#1b1e25] hover:border-[var(--accent)] text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Open Extras / Admin</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-fg)] text-xs font-extrabold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
