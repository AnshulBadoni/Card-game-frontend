# Card Club — Implemented Features

## 1. Home & Navigation
- **Mobile Bento Home Screen** (`BentoDashboardScreen.tsx`):
  - Circular infinite-loop Top Deals card carousel with smooth `requestAnimationFrame` auto-advance, touch/hover pause, snap-on-swipe, and focused card status pill (`Owned · Lv.X · Hold 3D` or `Price · Tap Buy · Hold 3D`).
  - Configurable stage backdrop in Profile > Settings (`Blurred Card` with adjustable `0–100%` blur, `Moving Gradient`, or `Full Image BG`).
  - Asymmetric Bento Grid with directional gradients and transparent PNG cutouts:
    - **Completed Task Rewards**: Combined `X Reward(s) Ready` banner with `Claim All` and expandable individual reward claims.
    - **Daily Login**: One-tap daily Gold & Shards claim (collapses to a compact single-row bar once claimed).
    - **Battle**: Energy display, win-streak badge, `Online PvP`, and `Bot Rivals` entry points.
    - **Season Events**: Active Season Boss & remaining time countdown.
    - **Player Progression**: Prominent Level, username, rank badge, and animated EXP bar.
    - **Vault**: Owned vs. catalog count, completion bar, and quick jump to Cards.
    - **Rank**: Vault Rating (`RTG`), rank title, and streak/arena entry.
    - **Packs**: Held pack counter, tier prices, and Epic pity progress bar.
    - **Contracts**: Claimable/in-progress/complete status, objective preview, and reset timer.
    - **Gang Turf & Story Campaign**: Direct mode entry cards.
- **Desktop Home Screen** (`DashboardScreen.tsx`):
  - AMOLED black dark mode and light mode (`TopHudBar.tsx`), avatar & season antagonist stage, event cycler, collection average rating, and keyboard-navigable mode launcher.
- **PWA & Performance** (`manifest.webmanifest`, `sw.js`, `App.tsx`):
  - `React.lazy` + `Suspense` code-splitting for heavy screens (`BattlePage`, `CollectionScreen`, `ShopScreen`, `AdminPage`, `GangModeScreen`, `SeasonScreen`, `StoryScreen`).
  - Web App Manifest with `192x192` and `512x512` icons + service worker registration.

## 2. Collectible Cards & 3D Inspection
- **Card System** (`GameCard.tsx`, `card.model.ts`):
  - 4 rarities (`Common`, `Rare`, `Epic`, `Legendary`) with 6 attributes (`face`, `ass`, `kink`, `breasts`, `nasty`, `pop`), `overall` rating, `hearts`/`hp`, and card types.
  - **Card Evolution Visual Tiers**: Lv.3+ / 2★ (`evoTier 2`) adds gold border glow and holographic foil sheen; Lv.5+ / 3★ (`evoTier 3`) adds cyan prism aura and sweep.
  - **Stat & HP Scaling on Upgrade**: Each Card Level and Star Rank above 1 grants `+2` to all attributes & OVR (capped at 99) and `+1` Heart/HP in inventory and battles.
- **Animated 3D Hold-Inspect** (`CardInspect3DModal.tsx`):
  - Press-and-hold (`260ms`) on any unlocked card opens a viewport-centered, backdrop-blurred 3D tilt modal with holographic foil sheen; clicking empty space closes it.

## 3. Collection, Profile, Gallery & Sets (`CollectionScreen.tsx`)
- **Merged Profile & My Cards**:
  - **Profile Tab**: Player card, Battles/Wins/Gold/Shards stats, Season Villain card, **Trophy Showcase** (3 pinnable favorite cards with 3D inspect & swap), **Collection Milestones** (`5`, `10`, `20`, `Full Vault` badges with confetti), and **Settings** (Avatar picker, Bento background/blur/top-showcase controls, Sound & Haptics mute toggle).
  - **Cards Tab**: Search, sort (`Highest OVR`, `Lowest OVR`, `Name A–Z`), rarity/series/country filters, mobile rarity sliders (`MobileRaritySliders.tsx`), and Card Detail modal with **Use in Battle** pre-selection, Star Rank upgrade (Shards), and Card Level upgrade (Gold) with clickable **Open Gallery →** scene-unlock banner.
  - **Card Sets View**: Grouped by series with completion percentage, silhouette previews for missing cards, Wishlist toggle, and `Complete · +10% Bonus` badge.
  - **Standalone Gallery Showcase**: Model grid (owned + grayscale locked previews) opening into a dedicated showcase page (2-column landscape on desktop) with portrait and unlocked video scenes (win scenes unlocked from Lv.1).

## 4. Marketplace & Booster Packs (`ShopScreen.tsx`, `ScratchCardReveal.tsx`)
- **Card Market**: Buy/sell individual cards, filter/search, wishlist support, and account-level rarity gating for Epic/Legendary cards.
- **Booster Packs**:
  - 4 tiers (`Common`, `Rare`, `Epic`, `Legendary`) with custom foil pack artwork (`public/assets/packs/`), Epic pity counter, and transaction history modal.
  - **Interactive Scratch-to-Reveal**: Rarity-tinted scratch foil and edge glow anticipation (`Legendary` cyan, `Epic` gold, `Rare` silver), `NEW` vs. `DUPE +X SHARDS` badges, and `Reveal Next` / `Reveal All`.

## 5. Battle Modes (`BattlePage.tsx`, `PvpBattleView.tsx`, `battles`, `pvp`)
- **Bot Rivals**:
  - Multiple modes (Quick Duel, Best of Five, Team, Draft) with level-gated ranked bots, squad deck selection (including pre-selected card from Collection), stamina/cooldowns, type abilities, Double Down stakes, Round Clash video modal, and offline practice fallback.
  - **Post-Match Retention Screen**: Live progress bars for Win Streak Ladder, Guaranteed Epic Pity, and Daily Contracts with `Play Next (Rematch)` and `Next Opponent`.
- **Online PvP (REST + Polling)**:
  - Quick Match matchmaking, private Room/Invite Codes, Versus splash screen, turn timer, card round cooldown indicators (`Recovering · X Rd`), and Double Down Bluff (`2×` damage & `+50%` Gold).
  - Automatic 2-minute queue fallback to realistic player-styled opponents using player avatars and believable usernames.
  - Round Clash modal with winning/losing card video playback (`MediaPlayer`) and animated HP drop bars.

## 6. Campaigns, Gang Mode, Seasons & Economy
- **Story Mode** (`StoryScreen.tsx`, `stories`): Chapter progression, story dialogue, preference onboarding (`OnboardingModal.tsx`), and story-linked battles.
- **Season Events** (`SeasonScreen.tsx`, `seasons`): Active season banner, milestone rewards, and multi-tier boss encounters.
- **Gang Turf & Street Siege** (`GangModeScreen.tsx`, `StreetSiegeScreen.tsx`, `gang`, `street-siege`): Gang management, turf battles, and street siege encounters.
- **Daily Contracts, Energy, Inbox & Audio/Haptics**:
  - Daily contracts (`DailyContractsPanel.tsx`), Energy refill modal (`EnergyModal.tsx`), Inbox notifications (`InboxModal.tsx`), confetti celebrations (`ConfettiCelebration.tsx`), and zero-dependency Web Audio synth + `navigator.vibrate` micro-feedback (`feedback.ts`).

## 7. Admin Studio (`AdminPage.tsx`)
- Card catalog management, TPDB API import/tester, Bot Studio, Assets Studio, Avatar Pack Studio, Progression/Economy config, Season Studio, Gang & Story dialogue builders.
