# Adult Card Club — Collectible Trading Card Battle Game

A full-stack, MongoDB-backed collectible trading card battle game built with **React + TypeScript + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB (Mongoose) + JWT + Zod** on the backend.

---

## What Is This Game?

**Adult Card Club** is a turn-based stat-comparison card battler and collection game. Players build a roster of performer cards, buy and sell cards in the Market, challenge AI opponents across 5 battle modes, progress through Story Mode chapters with branching dialogue, and customize their experience with themes and Work Mode.

All player profiles, currency (`G`), experience (`EXP`), card ownership, marketplace transactions, battles, stories, personalities, fetishes, and dialogue templates are persisted in **MongoDB** through REST APIs.

---

## Core Features

### 1. Authentication & Player Onboarding
- **JWT-based Registration & Login** (`/api/auth/register`, `/api/auth/login`, `/api/auth/me`).
- New players start with:
  - **100 G** (Gold currency)
  - **100 EXP** (Experience)
  - **3 random starter Common cards**
- On first login, players choose their **Club Preference (Fetish)**, which dynamically tailors battle narration and special story dialogues.

### 2. Marketplace (`/market`)
- **Buy & Sell Cards**: Browse all active catalog cards in a responsive card grid (`Owned` badge for cards you already own; sell owned cards back for **80%** of market price).
- **Search & Filters**: Filter by rarity, series, or name/bio traits, and sort by `OVR` or `Price`.
- **Confirmation & History**: Buy/Sell confirmation modal and persistent transaction history log.
- **Acquire Celebration**: Buying a card triggers a FIFA-style `ACQUIRED` walkout overlay that fades out after 2.5s to showcase the card's video with **Skip** and **Mute/Unmute** controls.

### 3. My Cards Collection (`/my-cards`)
- View all owned cards with filters (search, sort, rarity, series, nationality).
- Click any card to open its **Stats Popup Modal** showing all 6 attribute bars, bio metadata, and quick actions (`Battle`, `Market`, and `Extras` for admins).

### 4. Battle Arena (`/battle`)
Five AI battle modes with distinct deck sizes and round limits:
- **Quick Duel** — Auto-assigned hand, up to 12 rounds
- **Best of Five** — Pick 5 owned cards, up to 12 rounds
- **Draft** — Pick 5 cards from the full catalog, up to 12 rounds
- **Team** — Pick 3 owned cards, up to 10 rounds
- **Survival** — Pick 5 owned cards, up to 15 rounds

**Battle Mechanics:**
- **Turn-Based Countering**: You pick a card and stat on your turn; on the next turn, the AI opponent selects a **Mystery Card** and stat, and you pick a card to counter.
- **60-Second Turn Timer**: Automatically plays a ready card/stat if the timer expires.
- **2-Turn Card Cooldown**: A played card enters a 2-turn cooldown before it can be used again (unless all surviving cards are on cooldown).
- **Per-Cycle Stat Lock**: Each stat can only be used once per 6-stat cycle until all 6 stats have been used.
- **VS Clash & Video Zoom**: On each round resolution, the winning card scales up subtly while the losing card shrinks and turns grayscale; the clash video starts contained below the result badge and zooms to fullscreen as the cards fade out, with **Skip** and **Mute/Unmute** controls.

### 5. Story Mode (`/stories`)
- Unlock and read multi-node interactive chapters with choices, rival battles, and first-clear rewards (`G`, `EXP`, and optional reward cards).
- Supports **Chapter Thumbnails**, **Chapter Backgrounds**, and **Per-Node Scene Images**.
- Displays **Special Scene Dialogues** matched to the player's selected fetish and the rival bot's personality.

### 6. Settings & Work Mode
- **5 Theme Presets**: Switch background gradients and accent colors (`Obsidian Lime`, `Midnight Indigo`, `Royal Amethyst`, `Crimson Velvet`, `Emerald Slate`).
- **Work Mode**: One-click toggle in Settings (`acc_work_mode`) that hides all card portraits, scene images, and videos across the entire site while keeping card frames, names, stats, flags, and controls visible.

### 7. Admin Studio (`/extras` — Admin Only)
Hidden from non-admin users across navigation, settings, dashboard, and route guards. Includes:
- **Cards & TPDB**: Create, edit, and delete cards; search and import performers from **TPDB** with multi-image selection; live 6-stat `OVR` recalculation; multi-line Win/Lose video URLs (randomly selected on win/loss/acquire).
- **Story Builder**:
  - **Story Chapters**: Create, edit, and delete chapters, dialogue nodes, thumbnails/backgrounds/scene images, and **Special Dialogues (by Fetish & Personality)**.
  - **Battle Dialogues**: Create, edit, filter, and delete dynamic narrator templates using `{bot}`, `{playerCard}`, `{aiCard}`, `{attr}`, `{playerVal}`, and `{aiVal}` placeholders.
  - **Personalities & Fetishes**: Add and remove AI personalities and player fetishes stored in MongoDB.

---

## Card System: Tiers, Stats & Powers

### Rarity Tiers
Each card has a rarity tier with a distinct gradient border:
| Rarity | Border Style |
| :--- | :--- |
| **Legendary** | Diamond (Cyan / Blue) |
| **Epic** | Gold |
| **Rare** | Silver |
| **Common** | Bronze |

### The 6 Card Stats (1–100) & Overall (`OVR`)
Every card has **6 battle attributes** rated from `1` to `100`:
1. **`FACE`** — Facial appeal
2. **`ASS`** — Ass rating
3. **`KINK`** — Kink factor
4. **`BUST`** — Bust rating
5. **`NASTY`** — Intensity / nasty rating
6. **`POP`** — Popularity rating

**Overall (`OVR`)** is automatically calculated as the rounded average of all 6 stats:
$$\text{OVR} = \text{round}\left(\frac{\text{FACE} + \text{ASS} + \text{KINK} + \text{BUST} + \text{NASTY} + \text{POP}}{6}\right)$$

### Card Health (HP)
A card's maximum HP in battle is determined by its **Overall (`OVR`)**:
| Overall (`OVR`) | Card HP |
| :--- | :--- |
| `90+` | **10 HP** |
| `86 – 89` | **8 HP** |
| `82 – 85` | **6 HP** |
| `74 – 81` | **4 HP** |
| `65 – 73` | **3 HP** |
| `< 65` | **2 HP** |

### Strike Damage & Tie-Breaker
When two cards clash on an attribute:
- **Higher stat wins** the round.
- **Tie-breaker**: If both cards have the exact same attribute value, the card with the higher **Overall (`OVR`)** wins; if `OVR` is also equal, the round is a **Draw** (`0 DMG`).
- **Strike Damage** scales with the score difference (`|playerVal - aiVal|`):
  | Stat Difference | Damage Dealt |
  | :--- | :--- |
  | `>= 15` | **4 HP** |
  | `8 – 14` | **3 HP** |
  | `3 – 7` | **2 HP** |
  | `0 – 2` (with winner) | **1 HP** |
- When a card reaches `0 HP`, it is **Destroyed** for the rest of the match. A match ends when all of one side's cards are destroyed or the round limit is reached.

---

## Tech Stack & Project Structure

```text
game/
├── backend/
│   ├── seed/                  # Database seed script (cards, bots, stories, fetishes, admin)
│   └── src/
│       ├── config/            # Environment & MongoDB connection
│       ├── middleware/        # Auth (JWT + Admin guard), Zod validation, error handler
│       ├── modules/
│       │   ├── admin/         # Admin CRUD (cards, bots, stories, dialogue, fetishes, personalities)
│       │   ├── auth/          # Register, login, profile bootstrap
│       │   ├── battles/       # Server-authoritative battle engine & AI
│       │   ├── bots/          # AI opponent profiles & personalities
│       │   ├── cards/         # Card schema, HP & OVR helpers
│       │   ├── dialogue/      # Dynamic dialogue templates & personalities
│       │   ├── economy/       # Transaction history
│       │   ├── inventory/     # Player card ownership
│       │   ├── marketplace/   # Atomic buy/sell endpoints
│       │   ├── stories/       # Story chapters & completion rewards
│       │   └── users/         # User profile, level/EXP, fetish preferences
│       ├── app.ts
│       └── server.ts
└── src/
    ├── api/                   # REST client (fetch + JWT)
    ├── battle/                # Client battle types & unit tests
    ├── components/
    │   ├── admin/             # StoryDialogueBuilder
    │   ├── auth/              # AuthScreen
    │   └── battle/            # BattlePage
    ├── types/                 # Shared TypeScript interfaces
    └── utils/                 # Theme presets, country flags, storage helpers
```

---

## Running Locally

### Prerequisites
- **Node.js** (v18+)
- **MongoDB** running locally on `mongodb://127.0.0.1:27017`

### 1. Start the Backend
```bash
cd backend
npm install
npm run seed   # Optional: seeds initial cards, bots, stories, and demo admin
npm run dev    # Runs on http://0.0.0.0:4000
```

### 2. Start the Frontend
```bash
npm install
npm run dev -- --host 0.0.0.0 --port 5174
```
- Local: `http://localhost:5174/`
- Network (mobile on same Wi-Fi): `http://<your-lan-ip>:5174/` (Vite proxies `/api` to `http://127.0.0.1:4000`)

### 3. Run Tests
```bash
npx vitest run
```

## Seasonal Campaigns

Admin users can open **Extras & Studio → Seasons** to create campaign seasons and villains. A season supports a scheduled start date, a configurable duration (30 days by default), campaign banner artwork, encounter groups, unlock requirements, first/repeat victory rewards, and a milestone reward. Final-boss encounters must have at least one unlock condition; the backend enforces this so a final boss cannot be challenged directly when a season is created correctly.

The player-facing campaign is available from the **Season** navigation item. Players can challenge unlocked encounters, earn season points, defeat minions and elite guards, unlock the final villain, and claim reached milestone rewards. Seasonal battles use the existing server-authoritative battle engine and do not also pay generic bot rewards.

New backend routes are mounted under `/api/seasons`. Admin endpoints are `/api/seasons/admin/manage/*` and require an authenticated admin. Season progress and reward claims are stored in MongoDB.


### Season villain access fix

Season campaign entry now passes the selected encounter's configured bot ID into the battle page. The standard Battle opponent picker excludes villain bots; a villain is only available when both season and encounter context are present. The backend independently checks that the encounter belongs to the season and that its unlock requirements are satisfied.

### Season progress and profile updates

- Season milestones now support progress objectives for season points, gold earned during the season, season victories, and encounters defeated.
- Milestone cards show current progress, target, percentage and claim state.
- Minion, elite and final-boss encounters support configurable required wins, with visible win progress and unlock-condition progress.
- The My Cards profile villain panel now loads the active season's configured final-boss bot instead of using a hardcoded character.


### Season operations, inbox and first-clear scenes

- The top-bar mail icon opens the player Inbox and displays the unread count.
- Scheduled seasons activate automatically; the backend sends each player one season-launch inbox notice with a claimable configured gift.
- Season Studio supports editing active/non-archived seasons and deleting them from the active list (soft-archive preserves historical progress).
- Season encounters can include first-clear dialogue beats and fetish/personality-specific variants. The battle result opens these as a visual-novel-style scene when the player completes the encounter for the first time.
- In Extras → Story Builder → Personalities & Fetishes, admins can add, edit and remove personalities and fetishes.

## Player onboarding, avatars, and card packs

- First-time accounts receive three random active Common cards during registration (the grant is backend-controlled and only happens once).
- New players see a one-time onboarding flow with an optional skip action, avatar selection, dialogue preference, three story-connection slots, and a short game guide.
- Players can change their avatar and story preferences later from My Cards / Player Profile.
- The Market includes admin-configured card packs and premium player avatars. Pack openings reveal four cards and refresh the collection.
- Story dialogue supports `relation_1`, `relation_2`, and `relation_3` placeholders, resolved from the player's selected collection characters.


## Story scenes and game audio

- Each season encounter supports one-time scenes for first encounter, first player loss, and first victory. Configure dialogue (one beat per line), background artwork, character portrait, scene music, and a one-shot sound effect in Admin → Season Studio.
- Scene playback is tracked per player and encounter on the backend, so rematches do not replay completed story beats.
- Use `{relation_1}`, `{relation_2}`, `{relation_3}` for selected characters and `{relation_1_role}`, `{relation_2_role}`, `{relation_3_role}` for the player's custom labels in dialogue.
- Set the default gameplay music URL in Settings → Game Audio. Use a publicly accessible MP3, OGG, or WAV URL. Music and effects have separate volume controls. Story music fades over the gameplay track while a scene is active.
- Audio URLs are intentionally configurable rather than bundling copyrighted music files.

## Admin media uploads

In Admin, media fields now accept either a direct public URL or an upload. Uploaded images, audio and videos are sent to the backend and stored in Backblaze B2; the returned public URL is inserted into the field. Save the edited card/avatar/pack/bot/season/story item to persist that URL in MongoDB. Uploads are available for card portraits and win/lose clips, avatars, pack artwork, bot portraits/banners, season banners, villain portraits/banners, villain story backgrounds/portraits/music/sound effects, and story chapter/node artwork.
