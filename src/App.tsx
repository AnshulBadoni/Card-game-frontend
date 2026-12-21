import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { api, getAuthToken, setAuthToken } from "./api/client";
import { AuthScreen } from "./components/AuthScreen";
import { SettingsModal } from "./components/SettingsModal";
import {
  applyColorMode,
  applyThemePreset,
  ColorMode,
  loadSavedColorMode,
  loadSavedThemeId,
} from "./utils/theme";
import { DashboardScreen } from "./components/DashboardScreen";
import { BentoDashboardScreen } from "./components/BentoDashboardScreen";
import { ConfettiCelebration } from "./components/ConfettiCelebration";
import { InboxModal } from "./components/InboxModal";
import { EnergyModal } from "./components/EnergyModal";
import { OnboardingModal } from "./components/OnboardingModal";

const ShopScreen = lazy(() =>
  import("./components/ShopScreen").then((m) => ({ default: m.ShopScreen }))
);
const CollectionScreen = lazy(() =>
  import("./components/CollectionScreen").then((m) => ({ default: m.CollectionScreen }))
);
const StoryScreen = lazy(() =>
  import("./components/StoryScreen").then((m) => ({ default: m.StoryScreen }))
);
const GangModeScreen = lazy(() =>
  import("./components/gang/GangModeScreen").then((m) => ({ default: m.GangModeScreen }))
);
const AdminPage = lazy(() =>
  import("./components/AdminPage").then((m) => ({ default: m.AdminPage }))
);
const SeasonScreen = lazy(() =>
  import("./components/SeasonScreen").then((m) => ({ default: m.SeasonScreen }))
);
const BattlePage = lazy(() =>
  import("./components/battle/BattlePage").then((m) => ({ default: m.BattlePage }))
);
import { BellRing, X } from "lucide-react";
import type { SeasonData, SeasonEncounter } from "./api/client";
import {
  ActiveScreen,
  BotOpponent,
  ClubEvent,
  FetishItem,
  LeaderboardEntry,
  Performer,
  StoryChapter,
  TransactionItem,
  UserProfile,
} from "./types/game";
import { TopHudBar } from "./components/TopHudBar";
import { resolveMediaUrl } from "./utils/mediaUrl";

const OFFLINE_CACHE_KEY = "acc_offline_game_snapshot_v1";

const CLUB_EVENTS: ClubEvent[] = [
  {
    id: "ev-1",
    title: "First Season",
    timeLeft: "2d 14h left",
    tag: "RANKED",
  },
  {
    id: "ev-2",
    title: "Midnight Series Drop",
    timeLeft: "5d 02h left",
    tag: "SEASON",
  },
];

const SCREEN_TO_PATH: Record<ActiveScreen, string> = {
  dashboard: "/",
  bento: "/bento",
  shop: "/market",
  collection: "/my-cards",
  profile: "/profile",
  battle: "/battle",
  gang: "/gang-mode",
  stories: "/stories",
  admin: "/extras",
  season: "/season",
};

function pathToScreen(pathname: string): ActiveScreen {
  const clean = pathname.toLowerCase().replace(/\/+$/, "") || "/";

  const found = (
    Object.entries(SCREEN_TO_PATH) as [ActiveScreen, string][]
  ).find(([, path]) => path === clean);

  return found ? found[0] : "dashboard";
}

export const App: React.FC = () => {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [offlineSession, setOfflineSession] = useState(false);

  const [bootstrapping, setBootstrapping] = useState<boolean>(() =>
    Boolean(getAuthToken()),
  );

  const [screen, setScreen] = useState<ActiveScreen>(() =>
    pathToScreen(window.location.pathname),
  );
  const [openPvpOnBattle, setOpenPvpOnBattle] = useState(false);
  const [preselectedBattleCardId, setPreselectedBattleCardId] = useState<string | null>(null);

  const [cards, setCards] = useState<Performer[]>([]);
  const [catalogCards, setCatalogCards] = useState<Performer[]>([]);
  const [ownedIds, setOwnedIds] = useState<string[]>([]);
  const [transactions, setTransactions] = useState<TransactionItem[]>([]);
  const [bots, setBots] = useState<BotOpponent[]>([]);
  const [stories, setStories] = useState<StoryChapter[]>([]);
  const [fetishes, setFetishes] = useState<FetishItem[]>([]);
  const [seasons, setSeasons] = useState<SeasonData[]>([]);

  const [avatars, setAvatars] = useState<import("./api/client").AvatarItem[]>(
    [],
  );

  const [ownedAvatarIds, setOwnedAvatarIds] = useState<string[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  const [storyBattleCtx, setStoryBattleCtx] = useState<{
    botId: string;
    storyId: string;
  } | null>(null);

  const [seasonBattleCtx, setSeasonBattleCtx] = useState<{
    seasonId: string;
    encounterId: string;
    botId: string;
  } | null>(null);

  const [themeId, setThemeId] = useState<string>(() => {
    const saved = loadSavedThemeId();
    applyThemePreset(saved);
    return saved;
  });

  const [colorMode, setColorMode] = useState<ColorMode>(() => {
    const saved = loadSavedColorMode();
    applyColorMode(saved);
    return saved;
  });

  const toggleColorMode = () => {
    setColorMode((prev) => {
      const next: ColorMode = prev === "dark" ? "light" : "dark";
      applyColorMode(next);
      return next;
    });
  };

  const [workMode, setWorkMode] = useState<boolean>(() => {
    const on = localStorage.getItem("acc_work_mode") === "true";
    document.documentElement.classList.toggle("work-mode", on);
    return on;
  });

  const toggleWorkMode = () => {
    setWorkMode((prev) => {
      const next = !prev;
      localStorage.setItem("acc_work_mode", String(next));
      document.documentElement.classList.toggle("work-mode", next);
      return next;
    });
  };

  const [showSettings, setShowSettings] = useState(false);
  const [showInbox, setShowInbox] = useState(false);
  const [showEnergyModal, setShowEnergyModal] = useState(false);
  const [inboxUnreadCount, setInboxUnreadCount] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [levelUp, setLevelUp] = useState<{ from: number; to: number } | null>(null);

  const gameMusicRef = useRef<HTMLAudioElement>(null);

  const [gameMusicUrl, setGameMusicUrl] = useState(
    () => localStorage.getItem("acc_game_music_track") ?? "/assets/audio/1.mp3",
  );
  const [gameMusicEnabled, setGameMusicEnabled] = useState(
    () => localStorage.getItem("acc_game_music_enabled") !== "false",
  );

  const [gameMusicVolume, setGameMusicVolume] = useState(() =>
    Number(localStorage.getItem("acc_game_music_volume") ?? "0.25"),
  );

  const storyAudioActiveRef = useRef(false);
  const gameMusicFadeRef = useRef<number | null>(null);

  useEffect(() => {
    const syncSettings = () => {
      setGameMusicUrl(localStorage.getItem("acc_game_music_track") ?? "/assets/audio/1.mp3");
      setGameMusicEnabled(localStorage.getItem("acc_game_music_enabled") !== "false");
      setGameMusicVolume(
        Number(localStorage.getItem("acc_game_music_volume") ?? "0.25"),
      );
    };

    const sceneAudio = (event: Event) => {
      storyAudioActiveRef.current = Boolean((event as CustomEvent).detail);

      const audio = gameMusicRef.current;
      if (!audio) return;

      if (gameMusicFadeRef.current !== null) {
        window.clearInterval(gameMusicFadeRef.current);
      }

      const target = storyAudioActiveRef.current
        ? 0
        : Math.max(0, Math.min(1, gameMusicVolume));

      if (target > 0 && user && gameMusicUrl && gameMusicEnabled) {
        void audio.play().catch(() => undefined);
      }

      gameMusicFadeRef.current = window.setInterval(() => {
        const next = audio.volume + (target > audio.volume ? 0.05 : -0.05);

        if (Math.abs(target - audio.volume) <= 0.05) {
          audio.volume = target;

          if (target === 0) audio.pause();

          if (gameMusicFadeRef.current !== null) {
            window.clearInterval(gameMusicFadeRef.current);
          }

          gameMusicFadeRef.current = null;
        } else {
          audio.volume = Math.max(0, Math.min(1, next));
        }
      }, 40);
    };

    window.addEventListener("acc_game_audio_settings", syncSettings);
    window.addEventListener("acc_story_scene_audio", sceneAudio);

    return () => {
      window.removeEventListener("acc_game_audio_settings", syncSettings);
      window.removeEventListener("acc_story_scene_audio", sceneAudio);

      if (gameMusicFadeRef.current !== null) {
        window.clearInterval(gameMusicFadeRef.current);
      }
    };
  }, [user, gameMusicUrl, gameMusicVolume, gameMusicEnabled]);

  useEffect(() => {
    const audio = gameMusicRef.current;
    if (!audio) return;

    if (!user || !gameMusicUrl || !gameMusicEnabled) {
      audio.pause();
      return;
    }

    if (storyAudioActiveRef.current) return;

    audio.volume = Math.max(0, Math.min(1, gameMusicVolume));

    const startOnInteraction = () => {
      void audio.play().catch(() => undefined);
    };

    document.addEventListener("pointerdown", startOnInteraction, {
      once: true,
    });

    return () => {
      document.removeEventListener("pointerdown", startOnInteraction);
    };
  }, [user, gameMusicUrl, gameMusicVolume, gameMusicEnabled]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const navigateTo = useCallback((next: ActiveScreen) => {
    setScreen(next);

    const targetPath = SCREEN_TO_PATH[next] ?? "/";

    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, "", targetPath);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setScreen(pathToScreen(window.location.pathname));
    };

    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
    };
  }, []);

  const refreshGameData = useCallback(async () => {
    const [
      cardsRes,
      invRes,
      txRes,
      botsRes,
      storiesRes,
      fetishesRes,
      avatarsRes,
      avatarOwnershipRes,
      leaderboardRes,
      seasonsRes,
    ] = await Promise.all([
      api.cards.list(),
      api.inventory.list(),
      api.economy.transactions(),
      api.bots.list(),
      api.stories.list(),
      api.users.fetishes(),
      api.users.avatars(),
      api.users.avatarOwnership(),
      api.users.leaderboard().catch(() => ({ leaderboard: [] })),
      api.seasons.list().catch(() => ({ seasons: [] })),
    ]);

    const invCardMap = new Map(
      (invRes.items ?? []).map((item) => [item.card.id, item.card])
    );
    const mergedCards = cardsRes.cards.map((catalogCard) => {
      const owned = invCardMap.get(catalogCard.id);
      return owned ? { ...catalogCard, ...owned } : catalogCard;
    });

    setCatalogCards(cardsRes.cards);
    setCards(mergedCards);
    setOwnedIds(invRes.ownedIds);
    setTransactions(txRes.transactions);
    setBots(botsRes.bots);
    setSeasons(seasonsRes.seasons ?? []);

    try {
      localStorage.setItem("acc_cached_bots_v1", JSON.stringify(botsRes.bots));
    } catch {
      // Storage can be unavailable.
    }

    setStories(storiesRes.stories);
    setFetishes(fetishesRes.fetishes);
    setAvatars(avatarsRes.avatars);
    setOwnedAvatarIds(avatarOwnershipRes.ownedAvatarIds);
    setLeaderboard(
      (leaderboardRes.leaderboard ?? []).map((row) => ({
        rank: row.rank,
        id: row.id,
        player: row.username,
        level: row.level,
        wins: row.wins,
        losses: row.losses,
        battlesPlayed: row.battlesPlayed,
        avatarUrl: row.avatarUrl,
        rating: row.wins * 100 + row.level * 10,
      })),
    );
    setOfflineSession(false);
  }, []);

  useEffect(() => {
    const token = getAuthToken();

    if (!token) {
      setBootstrapping(false);
      return;
    }

    api.auth
      .me()
      .then(async (res) => {
        setUser(res.user);
        await refreshGameData();
      })
      .catch((err: unknown) => {
        const status = (err as { status?: number } | null)?.status;
        if (status === 401) {
          setAuthToken(null);
          setUser(null);
          return;
        }
        try {
          const raw = localStorage.getItem(OFFLINE_CACHE_KEY);
          const snapshot = raw ? JSON.parse(raw) : null;

          if (
            snapshot?.user &&
            Array.isArray(snapshot.cards) &&
            Array.isArray(snapshot.ownedIds) &&
            Array.isArray(snapshot.bots)
          ) {
            setUser(snapshot.user as UserProfile);
            setOfflineSession(true);
            navigateTo("battle");
            setCards(snapshot.cards as Performer[]);
            setOwnedIds(snapshot.ownedIds as string[]);
            setBots(snapshot.bots as BotOpponent[]);

            try {
              localStorage.setItem(
                "acc_cached_bots_v1",
                JSON.stringify(snapshot.bots),
              );
            } catch {
              // Storage can be unavailable.
            }

            showToast(
              "Backend unavailable. Loaded your last saved battle data; practice battles only.",
            );
          } else {
            setAuthToken(null);
            setUser(null);
          }
        } catch {
          setAuthToken(null);
          setUser(null);
        }
      })
      .finally(() => setBootstrapping(false));
  }, [refreshGameData, navigateTo, showToast]);

  useEffect(() => {
    if (!user || !cards.length || !bots.length) return;

    try {
      localStorage.setItem(
        OFFLINE_CACHE_KEY,
        JSON.stringify({
          user,
          cards,
          ownedIds,
          bots,
          savedAt: Date.now(),
        }),
      );
    } catch {
      // Offline cache is best-effort; never block gameplay.
    }
  }, [user, cards, ownedIds, bots]);

  useEffect(() => {
    if (!user) return;

    let active = true;

    const checkBackend = async () => {
      try {
        const result = await api.auth.me();

        if (active && offlineSession) {
          setUser(result.user);

          try {
            await refreshGameData();

            if (active) {
              showToast(
                "Connection restored. Full game features are available again.",
              );
            }
          } catch {
            // Keep the battle-only cached session until data can refresh.
          }
        }
      } catch (err: unknown) {
        const status = (err as { status?: number } | null)?.status;
        if (status === 401) {
          if (active) {
            setAuthToken(null);
            setOfflineSession(false);
            setUser(null);
          }
          return;
        }
        if (active && !offlineSession) {
          setOfflineSession(true);
          navigateTo("battle");
          showToast(
            "Backend unavailable. Switched to battle-only practice mode.",
          );
        }
      }
    };

    const timer = window.setInterval(() => {
      void checkBackend();
    }, 20000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id, offlineSession, refreshGameData, navigateTo, showToast]);

  useEffect(() => {
    if (!user) {
      setInboxUnreadCount(0);
      return;
    }

    let active = true;

    const refreshInboxCount = () => {
      api.inbox
        .list()
        .then((result) => {
          if (active) setInboxUnreadCount(result.unreadCount);
        })
        .catch(() => undefined);
    };

    refreshInboxCount();

    const timer = window.setInterval(refreshInboxCount, 30_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [user?.id]);

  const handleAuthenticated = async (authedUser: UserProfile) => {
    setUser(authedUser);

    try {
      await refreshGameData();
      showToast(`Welcome, ${authedUser.username}!`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to load game data",
      );
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    localStorage.removeItem(OFFLINE_CACHE_KEY);
    setOfflineSession(false);
    setUser(null);
    setCards([]);
    setOwnedIds([]);
    setTransactions([]);
    setBots([]);
    setStories([]);
    setFetishes([]);
    setAvatars([]);
    setOwnedAvatarIds([]);
    setInboxUnreadCount(0);
    setShowInbox(false);
    navigateTo("dashboard");
  };

  const handleBuyCard = async (card: Performer) => {
    try {
      const res = await api.marketplace.buy(card.id);
      setUser(res.user);
      await refreshGameData();
      showToast(`Purchased ${card.name} for ${card.price}G.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Purchase failed");
    }
  };

  const handleSellCard = async (card: Performer) => {
    try {
      const res = await api.marketplace.sell(card.id);
      setUser(res.user);
      await refreshGameData();
      showToast(`Sold ${card.name} for +${res.sellPrice}G.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Sale failed");
    }
  };

  const handleUserUpdatedFromBattle = useCallback(
    async (updatedUser: UserProfile, msg?: string) => {
      if (user && updatedUser.level > user.level) {
        setLevelUp({ from: user.level, to: updatedUser.level });
      }
      setUser(updatedUser);
      await refreshGameData();
      if (msg) showToast(msg);
    },
    [refreshGameData, showToast, user],
  );

  const handleCompleteStory = async (storyId: string) => {
    try {
      const res = await api.stories.complete(storyId);
      setUser(res.user);
      await refreshGameData();

      if (res.firstClear) {
        showToast(
          `Chapter cleared! +${res.rewardCoins}G, +${res.rewardExp} EXP`,
        );
      } else {
        showToast("Chapter already cleared.");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to complete story",
      );
    }
  };

  const handleAddCard = async (card: Performer) => {
    try {
      const { id: _ignored, ...payload } = card;
      await api.admin.createCard(payload);
      await refreshGameData();
      showToast(`Added "${card.name}" to MongoDB catalog.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Admin add failed");
    }
  };

  const handleUpdateCard = async (updated: Performer) => {
    try {
      await api.admin.updateCard(updated.id, updated);
      await refreshGameData();
      showToast(`Updated "${updated.name}".`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Admin update failed");
    }
  };

  const handleDeleteCard = async (cardId: string) => {
    try {
      await api.admin.deleteCard(cardId);
      await refreshGameData();
      showToast("Removed card from catalog.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Admin delete failed");
    }
  };

  useEffect(() => {
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute("content", colorMode === "light" ? "#F4F5F7" : "#000000");
    }
  }, [colorMode]);

  if (bootstrapping) {
    return (
      <div className="h-screen w-screen bg-[#0b0c0e] text-white flex items-center justify-center text-sm font-semibold">
        Connecting to Card Club Server...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onAuthenticated={handleAuthenticated} />;
  }

  const ownedCards = cards.filter((card) => ownedIds.includes(card.id));
  const isAdmin = user.role === "admin";

  // Resolve the selected avatar from the same data used by CollectionScreen.
  const currentAvatar = avatars.find((avatar) => avatar.id === user.avatarId);

  // Resolve the active season villain portrait and name for the Dashboard lobby.
  const activeSeason = seasons.find((s) => s.status === "active") ?? seasons[0];
  const villainEncounter =
    activeSeason?.encounters?.find((e) => e.type === "final_boss") ??
    activeSeason?.encounters?.find((e) => e.type === "elite") ??
    activeSeason?.encounters?.[activeSeason.encounters.length - 1];
  const villainBot =
    (villainEncounter ? bots.find((b) => b.id === villainEncounter.botId) : undefined) ??
    bots.find((b) => b.difficulty === "Boss");
  const seasonVillainUrl = resolveMediaUrl(
    villainBot?.avatarUrl ||
      villainEncounter?.storyScenes?.firstEncounter?.portraitUrl ||
      activeSeason?.iconUrl ||
      activeSeason?.bannerUrl ||
      ""
  ) || undefined;
  const seasonVillainName =
    villainEncounter?.name || villainBot?.name || activeSeason?.name || "SEASON VILLAIN";

  return (
    <div
      style={{ background: "var(--bg-app)" }}
      className="relative h-[100dvh] w-full flex flex-col overflow-hidden text-[var(--text-primary)]"
    >
      <audio
        ref={gameMusicRef}
        src={gameMusicEnabled ? gameMusicUrl : undefined}
        loop
        preload="auto"
      />

      {screen !== "gang" ? (
        <TopHudBar
          activeScreen={screen}
          onNavigate={(next) => {
            setStoryBattleCtx(null);
            if (next !== "battle") setSeasonBattleCtx(null);
            navigateTo(next);
          }}
          player={user}
          avatarUrl={currentAvatar?.imageUrl}
          isAdmin={isAdmin}
          onNotify={() => setShowInbox(true)}
          unreadCount={inboxUnreadCount}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
          onEnergyClick={() => navigateTo("shop")}
          onSettings={() => setShowSettings(true)}
          onLogout={handleLogout}
        />
      ) : null}

      {levelUp && (
        <>
          <ConfettiCelebration active />
          <div className="fixed inset-0 z-[90] grid place-items-center bg-black/85 p-5 backdrop-blur-md" role="dialog" aria-modal="true" aria-labelledby="level-up-title">
          <div className="w-full max-w-md rounded-2xl border border-[var(--accent)]/50 bg-[var(--bg-surface)] p-8 text-center text-[var(--text-primary)] shadow-2xl">
            <div className="text-xs font-black uppercase tracking-[0.3em] text-[var(--accent)]">Account progression</div>
            <h2 id="level-up-title" className="mt-4 text-4xl font-black">LEVEL UP</h2>
            <div className="my-7 flex items-center justify-center gap-5"><span className="text-3xl font-bold text-[var(--text-muted)]">{levelUp.from}</span><span className="text-2xl text-[var(--accent)]">→</span><span className="text-6xl font-black text-[var(--accent)]">{levelUp.to}</span></div>
            <p className="text-sm text-[var(--text-secondary)]">Your account has reached a new level. New progression content may now be available.</p>
            <button onClick={() => setLevelUp(null)} className="mt-7 w-full rounded-lg bg-[var(--accent)] px-5 py-3 text-sm font-black text-[var(--accent-fg)]">Continue</button>
          </div>
        </div>
        </>
      )}

      {showInbox && (
        <InboxModal
          onClose={() => setShowInbox(false)}
          onUserUpdated={(nextUser, message) => {
            setUser(nextUser);
            void refreshGameData();
            if (message) showToast(message);
          }}
          onCountChange={setInboxUnreadCount}
          onToast={showToast}
        />
      )}

      {!user.onboardingCompleted && (
        <OnboardingModal
          user={user}
          fetishes={fetishes}
          ownedCards={ownedCards}
          onComplete={(nextUser) => {
            setUser(nextUser);
            void refreshGameData();
          }}
          onToast={showToast}
        />
      )}

      {showEnergyModal && (
        <EnergyModal
          user={user}
          onUserUpdated={(nextUser, message) => {
            setUser(nextUser);
            if (message) showToast(message);
          }}
          onClose={() => setShowEnergyModal(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          colorMode={colorMode}
          onChangeColorMode={(mode) => {
            applyColorMode(mode);
            setColorMode(mode);
          }}
          currentThemeId={themeId}
          onSelectTheme={(preset) => {
            applyThemePreset(preset.id);
            setThemeId(preset.id);
          }}
          workMode={workMode}
          onToggleWorkMode={toggleWorkMode}
          isAdmin={isAdmin}
          onOpenAdmin={() => navigateTo("admin")}
          onClose={() => setShowSettings(false)}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="pointer-events-none fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 sm:left-auto sm:right-6 sm:w-105"
        >
          <div className="club-toast-enter pointer-events-auto relative isolate overflow-hidden rounded-xl border border-white/10 bg-[#101419]/95 text-white shadow-[0_20px_60px_rgba(0,0,0,0.55)] backdrop-blur-xl">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-linear-to-r from-[#c8f92a]/80 via-white/15 to-transparent"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute -left-12 -top-12 h-36 w-36 rounded-full bg-[#c8f92a]/10 blur-3xl"
            />

            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-14 top-0 h-full w-10 skew-x-[-20deg] border-x border-white/3 bg-white/1.5"
            />

            <div className="relative flex items-start gap-3 p-3 sm:gap-4 sm:p-4">
              <div
                aria-hidden="true"
                className="relative flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden bg-[#c8f92a] text-[#101419] [clip-path:polygon(0_0,100%_0,100%_72%,72%_100%,0_100%)] sm:h-12 sm:w-12"
              >
                <div className="absolute inset-0 bg-linear-to-b from-white/25 to-transparent" />
                <BellRing className="relative h-5 w-5" strokeWidth={2.2} />
              </div>

              <div className="min-w-0 flex-1 py-0.5">
                <p className="text-[10px] font-extrabold uppercase leading-4 tracking-[0.18em] text-[#c8f92a]">
                  Club notification
                </p>

                <p className="mt-1 whitespace-pre-line text-sm font-medium leading-relaxed text-zinc-100 wrap-anywhere">
                  {toast}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-zinc-400 transition-colors duration-150 hover:bg-white/[0.07] hover:text-white active:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#c8f92a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#101419] motion-reduce:transition-none"
              >
                <X aria-hidden="true" className="h-4 w-4" strokeWidth={2} />
              </button>
            </div>
          </div>
        </div>
      )}

      <Suspense
        fallback={
          <div className="flex-1 min-h-0 grid place-items-center text-xs font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            Loading…
          </div>
        }
      >
      {screen === "dashboard" ? (
        <DashboardScreen
          key="dashboard"
          cards={cards}
          ownedIds={ownedIds}
          rewards={[]}
          events={CLUB_EVENTS}
          leaderboard={leaderboard}
          isAdmin={isAdmin}
          onClaimReward={() => {}}
          onUserUpdated={handleUserUpdatedFromBattle}
          onNavigate={navigateTo}
          playerName={user.username}
          level={user.level}
          userCoins={user.coins}
          userXpPct={user.xpPct}
          userShards={user.shards ?? 0}
          packPityCounter={user.packPityCounter ?? 0}
          userEnergy={user.energy ?? 100}
          userMaxEnergy={user.maxEnergy ?? 100}
          onEnergyClick={() => setShowEnergyModal(true)}
          lobbyAvatarUrl={resolveMediaUrl(currentAvatar?.imageUrl) || undefined}
          seasonVillainUrl={seasonVillainUrl}
          seasonVillainName={seasonVillainName}
        />
      ) : screen === "bento" ? (
        <BentoDashboardScreen
          key="bento-dashboard"
          cards={cards}
          ownedIds={ownedIds}
          rewards={[]}
          events={CLUB_EVENTS}
          leaderboard={leaderboard}
          isAdmin={isAdmin}
          onClaimReward={() => {}}
          onUserUpdated={handleUserUpdatedFromBattle}
          onNavigate={navigateTo}
          playerName={user.username}
          level={user.level}
          userCoins={user.coins}
          userXpPct={user.xpPct}
          userShards={user.shards ?? 0}
          packPityCounter={user.packPityCounter ?? 0}
          userEnergy={user.energy ?? 100}
          userMaxEnergy={user.maxEnergy ?? 100}
          winStreak={user.winStreak ?? 0}
          dailyStreak={user.dailyStreak ?? 0}
          lastDailyClaimDate={user.lastDailyClaimDate}
          onEnergyClick={() => setShowEnergyModal(true)}
          onOpenPvp={() => {
            setOpenPvpOnBattle(true);
            navigateTo("battle");
          }}
          onNotify={() => setShowInbox(true)}
          unreadCount={inboxUnreadCount}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
          lobbyAvatarUrl={resolveMediaUrl(currentAvatar?.imageUrl) || undefined}
          seasonVillainUrl={seasonVillainUrl}
          seasonVillainName={seasonVillainName}
        />
      ) : screen === "shop" ? (
        <ShopScreen
          key="shop"
          performers={catalogCards.length > 0 ? catalogCards : cards}
          ownedIds={ownedIds}
          coins={user.coins}
          shards={user.shards ?? 0}
          packPityCounter={user.packPityCounter ?? 0}
          wishlistCardIds={user.wishlistCardIds ?? []}
          transactions={transactions}
          onBuyCard={handleBuyCard}
          onSellCard={handleSellCard}
          onUserUpdated={(nextUser) => setUser(nextUser)}
          onRefreshData={refreshGameData}
          onToast={showToast}
        />
      ) : screen === "battle" ? (
        <BattlePage
          key="battle"
          ownedCards={ownedCards}
          fullCatalog={cards}
          bots={bots}
          playerName={user.username}
          playerAvatarUrl={resolveMediaUrl(currentAvatar?.imageUrl) || undefined}
          playerCoins={user.coins}
          playerLevel={user.level}
          playerXpPct={user.xpPct}
          playerShards={user.shards ?? 0}
          winStreak={user.winStreak ?? 0}
          packPityCounter={user.packPityCounter ?? 0}
          preselectedCardId={preselectedBattleCardId}
          onClearPreselectedCard={() => setPreselectedBattleCardId(null)}
          initialBotId={seasonBattleCtx?.botId ?? storyBattleCtx?.botId ?? null}
          initialStoryId={storyBattleCtx?.storyId ?? null}
          initialSeasonId={seasonBattleCtx?.seasonId ?? null}
          initialSeasonEncounterId={seasonBattleCtx?.encounterId ?? null}
          initialPvpOpen={openPvpOnBattle}
          onPvpOpened={() => setOpenPvpOnBattle(false)}
          onSeasonBattleStarted={() => setSeasonBattleCtx(null)}
          onUserUpdated={handleUserUpdatedFromBattle}
          onStoryCleared={handleCompleteStory}
          onGoToShop={() => navigateTo("shop")}
        />
      ) : screen === "gang" ? (
        <GangModeScreen
          key="gang"
          onBack={() => navigateTo("dashboard")}
          onUserUpdated={handleUserUpdatedFromBattle}
          onToast={showToast}
        />
      ) : screen === "season" ? (
        <SeasonScreen
          bots={bots}
          onUserUpdated={handleUserUpdatedFromBattle}
          onToast={showToast}
          onStartEncounter={(
            season: SeasonData,
            encounter: SeasonEncounter,
          ) => {
            setStoryBattleCtx(null);
            setSeasonBattleCtx({
              seasonId: season.id,
              encounterId: encounter.id,
              botId: encounter.botId,
            });
            navigateTo("battle");
          }}
        />
      ) : screen === "stories" ? (
        <StoryScreen
          key="stories"
          stories={stories}
          playerLevel={user.level}
          selectedFetish={user.selectedFetish ?? "any"}
          onCompleteStory={handleCompleteStory}
          onStartStoryBattle={(story, bot) => {
            setStoryBattleCtx({ botId: bot.id, storyId: story.id });
            navigateTo("battle");
          }}
        />
      ) : screen === "admin" && isAdmin ? (
        <AdminPage
          key="admin"
          cards={cards}
          ownedIds={ownedIds}
          bots={bots}
          fetishes={fetishes}
          isAdmin={isAdmin}
          onAddCard={handleAddCard}
          onUpdateCard={handleUpdateCard}
          onDeleteCard={handleDeleteCard}
          onToggleOwned={() =>
            showToast("Card ownership is managed via Market purchases.")
          }
          onResetDefaults={() => void refreshGameData()}
          onRefreshData={refreshGameData}
          onToast={showToast}
        />
      ) : screen === "admin" ? (
        <DashboardScreen
          key="dashboard-fallback"
          cards={cards}
          ownedIds={ownedIds}
          rewards={[]}
          events={CLUB_EVENTS}
          leaderboard={leaderboard}
          isAdmin={false}
          onClaimReward={() => {}}
          onUserUpdated={handleUserUpdatedFromBattle}
          onNavigate={navigateTo}
          playerName={user.username}
          level={user.level}
          userCoins={user.coins}
          userXpPct={user.xpPct}
          userShards={user.shards ?? 0}
          packPityCounter={user.packPityCounter ?? 0}
          userEnergy={user.energy ?? 100}
          userMaxEnergy={user.maxEnergy ?? 100}
          onEnergyClick={() => setShowEnergyModal(true)}
          lobbyAvatarUrl={resolveMediaUrl(currentAvatar?.imageUrl) || undefined}
          seasonVillainUrl={seasonVillainUrl}
          seasonVillainName={seasonVillainName}
        />
      ) : (
        <CollectionScreen
          key="collection"
          initialTab={screen === "profile" ? "rewards" : "cards"}
          ownedCards={ownedCards}
          allCatalogCards={cards}
          catalogCount={cards.length}
          wishlistCardIds={user.wishlistCardIds ?? []}
          level={user.level}
          exp={user.xpPct ?? 0}
          expToNext={100}
          userCoins={user.coins}
          userStats={user.stats}
          userShards={user.shards ?? 0}
          onUserUpdated={handleUserUpdatedFromBattle}
          onRefreshData={refreshGameData}
          onUseInBattle={(cardId) => {
            setPreselectedBattleCardId(cardId);
            navigateTo("battle");
          }}
          bots={bots}
          isAdmin={isAdmin}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
          onOpenInbox={() => setShowInbox(true)}
          inboxUnreadCount={inboxUnreadCount}
          onLogout={handleLogout}
          onNavigate={navigateTo}
          playerName={user.username}
          playerImageUrl={
            currentAvatar?.imageUrl ??
            `${import.meta.env.BASE_URL}assets/player-character.png`
          }
          avatars={avatars}
          ownedAvatarIds={ownedAvatarIds}
          currentAvatarId={user.avatarId ?? ""}
          onSelectAvatar={async (avatarId) => {
            const result = await api.users.selectAvatar(avatarId);
            setUser(result.user);
            showToast("Avatar updated.");
          }}
          fetishes={fetishes}
          selectedFetish={user.selectedFetish ?? ""}
          relationshipSlots={user.relationshipSlots ?? []}
          onSavePreferences={async (payload) => {
            const result = await api.users.completeOnboarding({
              ...payload,
              completed: true,
            });
            setUser(result.user);
            showToast("Story preferences updated.");
          }}
        />
      )}
      </Suspense>
{/**
      {!offlineSession && screen !== "gang" && screen !== "dashboard" && (
        <BottomNav
          activeScreen={screen}
          isAdmin={isAdmin}
          onNavigate={(next) => {
            setStoryBattleCtx(null);
            if (next !== "battle") setSeasonBattleCtx(null);
            navigateTo(next);
          }}
        />
      )}
      */}
    </div>
  );
};

export default App;
