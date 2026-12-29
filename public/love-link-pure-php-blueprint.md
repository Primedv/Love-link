# Love Link — Pure PHP 8.2+ Replication Blueprint (No Laravel)

> A complete technical specification and copy-pasteable prompt for rebuilding **Love Link** using **pure PHP 8.2+** (no Laravel, no Symfony, no framework required), **PDO**, **vanilla HTML/CSS/ES Modules JS**, **browser WebRTC**, and a **standalone WebSocket server**.

---

## 1. Architecture & Tech Stack (Zero Frameworks)

| Layer | Implementation (Pure PHP Stack) |
| --- | --- |
| **HTTP API & Pages** | Pure **PHP 8.2+** with a lightweight front controller (`public/index.php`) and clean `api/*.php` JSON endpoints |
| **Database** | **PDO** with prepared statements — works identically with **MySQL 8**, **PostgreSQL 15+**, or **SQLite 3** (for zero-config local testing) |
| **Real-Time Sync** | Standalone PHP CLI WebSocket daemon (`bin/ws-server.php`) using either:<br>• **Pure PHP** `stream_socket_server()` + `stream_select()` with RFC 6455 handshake/frame encoding (zero dependencies), **OR**<br>• **OpenSwoole / Swoole** (`Swoole\WebSocket\Server`) for high concurrency, **OR**<br>• **Ratchet** (`composer require cboden/ratchet`) if Composer is acceptable |
| **Fallback Sync (Shared Hosting)** | If your host blocks long-lived WebSocket daemons, use **Server-Sent Events (`api/stream.php`)** + **HTTP POST (`api/command.php`)** backed by DB polling every 500ms |
| **Voice / Video Calls** | Browser-native **WebRTC** (`getUserMedia` + `RTCPeerConnection`) using your PHP WebSocket (or SSE) for SDP/ICE signaling — zero recording, peer-to-peer. Optional STUN/TURN server (`coturn`). |
| **Frontend UI** | Semantic **HTML5**, pure **CSS Custom Properties** (`assets/css/tokens.css`, `app.css`, `motion.css`), **Vanilla ES Modules JS** (`assets/js/*.js`) — no React, no bundler required |
| **QR Codes** | Zero-dependency client-side SVG generator (e.g., bundled `qrcode-generator.js`) or `chillerlan/php-qrcode` |
| **Fonts & Icons** | Google Fonts (`Fraunces`, `Inter`, `JetBrains Mono`) + inline **Lucide** SVG icons |
| **Sessions & Identity** | Per-tab `sessionStorage` player token + PHP `$_SESSION` (`SameSite=Lax; HttpOnly; Secure`) + CSRF tokens on state-changing POST endpoints |

---

## 2. Recommended Pure PHP Directory Structure

```text
love-link-php/
├── bin/
│   └── ws-server.php            # Standalone CLI WebSocket daemon (RFC 6455 / Swoole)
├── config/
│   ├── config.php               # Reads .env vars (DB DSN, APP_URL, WS_PORT, TURN creds)
│   └── database.php             # PDO singleton with ERRMODE_EXCEPTION & emulated prepares off
├── data/
│   └── decks.json               # 7 content packs, 4 intensities, moods, starter prompts
├── public/                      # Web server document root
│   ├── index.php                # App shell / SPA router (Onboarding -> Home -> Room -> Gameplay)
│   ├── api/
│   │   ├── health.php           # GET  /api/health.php
│   │   ├── room-lookup.php      # GET  /api/room-lookup.php?code=MOON-42
│   │   ├── command.php          # POST /api/command.php (optional SSE fallback)
│   │   └── stream.php           # GET  /api/stream.php (optional SSE fallback)
│   └── assets/
│       ├── css/
│       │   ├── tokens.css       # Light "Blush Daylight" & Dark "Candlelit Night" CSS vars
│       │   ├── app.css          # Layout, safe areas, bottom sheets, grain overlay, cards
│       │   └── motion.css       # HeartPulse, RevealFlip, FloatingHearts, ShimmerSweep, reduced motion
│       └── js/
│           ├── app.js           # Screen router & state store
│           ├── theme.js         # System/Light/Dark + High Contrast + 100%-200% font scale
│           ├── motion.js        # Reusable DOM motion helpers + prefers-reduced-motion
│           ├── socket.js        # WebSocket client with auto-reconnect (< 3s state restore)
│           ├── webrtc.js        # Peer-to-peer Voice/Video + signaling
│           ├── pip.js           # Draggable, resizable, safe-zone-clamped floating PiP overlay
│           ├── safe-zones.js    # SafeZone registry (clamps PiP away from CTAs & turn indicator)
│           ├── haptics.js       # navigator.vibrate wrapper (light / medium / heavy)
│           └── sounds.js        # Subtle Web Audio chimes (toggleable)
├── src/
│   ├── Auth.php                 # Guest identity & token validation helpers
│   ├── RoomService.php          # Room CRUD, 24h expiry, code gen, lock, host migration
│   ├── GameService.php          # 7 game engines, scoring, two-step Submit -> Reveal logic
│   ├── SafetyService.php        # Dual 18+ gate, safe-word pause, report/block
│   ├── DeckRepository.php       # Loads data/decks.json + room-scoped custom cards
│   └── WsFrame.php              # Minimal RFC 6455 handshake & frame encode/decode (if zero-dep WS)
├── sql/
│   └── schema.sql               # MySQL 8 / PostgreSQL / SQLite compatible DDL
└── .env.example
```

---

## 3. Core Features Checklist

### A. Private Rooms & Lifecycle
- **Create Room**:
  - Editable lovey-dovey room name with **"Surprise me"** generator cycling:
    `Our Little Universe`, `Cuddle Cloud`, `Secret Garden`, `Moonlight Club`, `Two Hearts Café`, `Velvet Hour`.
  - **Live room-code preview** (e.g., `MOON-42`).
  - Starting game, proposed intensity (with explicit 18+ checkbox if `intimate_18`), optional call preference (`off` by default).
- **Join Room**: short code (`WORD-NN`), deep link (`?room=CODE`), or scannable **QR code**.
- **24-Hour Expiry**: reject expired rooms with `410 EXPIRED_CODE`.
- **Host Controls**:
  - **Host-only inline room rename** → broadcasts `room_renamed` and triggers **ShimmerSweep** on both screens.
  - Lock/unlock room, regenerate code, end room.
- **Presence & Reconnect**:
  - Player avatars + live online/offline dot.
  - Host migration if host leaves/disconnects permanently.
  - Auto-reconnect banner + `< 3s` mid-round state restore (never lose submitted answers).
- **Recent Rooms**: saved in `localStorage` for one-tap rejoin.

### B. 7 Long-Distance-Friendly Games
1. **Couple Questions** (`couple-questions`, `open-answer`): private text answers, intentional two-step **Submit → Reveal Together**.
2. **Truth or Dare** (`truth-or-dare`, `truth-dare`): turn-based picker; long-distance-safe dares over voice/video/text; Done / Pass / Swap Turn.
3. **Never Have I Ever** (`never-have-i-ever`, `binary-reveal`): `I have` / `I haven't`, overlap banner, points.
4. **Would You Rather** (`would-you-rather`, `either-or`): Option A vs Option B, match celebration.
5. **Memory Lane** (`memory-lane`, `memory-prompt`): nostalgic prompts, saveable to Shared Journal.
6. **Date Night Roulette** (`date-night-roulette`, `roulette`): two-choice date prompts, match feedback.
7. **Love Language Quiz** (`love-language-quiz`, `quiz`): multi-option quiz tallying top love-language category per player.

### C. Consent, Intensity & Safety
- **4 Intensities**: `sweet_funny`, `flirty`, `deep_vulnerable`, `intimate_18`.
- **Mutual Proposal**: one partner proposes → the other sees a soft-pulsing banner to **Agree & Confirm** or **Pick lighter**.
- **Dual 18+ Gate**: `intimate_18` requires **BOTH** players to separately check an explicit 18+ checkbox before unlocking.
- **Two-Step Reveal (CRITICAL)**: `round:submit` **NEVER auto-reveals**, even when both players have submitted. Always broadcast `answer_submitted` and wait for an explicit **Reveal Together** click (`round:reveal_now`) to score and broadcast `answers_revealed`.
- **No-Pressure Controls**: every round has always-visible **Skip**, **Pass**, **Pause / Safe Word** (freezes room immediately for both players), and **No-Rush** vs countdown timer toggle.

### D. Engagement, Journal, Recap & Settings
- **Emoji Reaction Tray**: `❤️` (`heart`), `😂` (`laugh`), `🥹` (`hug`), `🔥` (`flame`), `😳` (`blush`).
- **Whisper Chat**: private slide-over room chat drawer with unread counter.
- **Shared Journal**: save favorite prompt + revealed answers, remove entries, copy all.
- **Long-Distance Countdown**: reunion date/label (`Next hug in X days`), next-date reminder note, play-day **streak**.
- **Mood Check-In**: `cozy`, `playful`, `missing_you`, `curious`, `tired`, `romantic`.
- **Custom Card Creator**: bottom sheet to add room-scoped prompts.
- **Privacy-Safe Recap Card**: rounds played, highlight match %, dares completed, streak, **Save to Journal**, **Play Again** (opens Game Picker), **Copy Shareable Card** (excludes all private answers).
- **Safety Screen**: consent summary + report/block form (removes & blocks partner from rejoining room).
- **Settings** (bottom sheet + screen):
  - Theme segmented control: `System / Light / Dark`
  - Motion segmented control: `System / Full / Reduced`
  - Dynamic text size slider: `100% – 200%`
  - High contrast toggle, Notifications toggle, Sound cues toggle
  - Profile name, Reunion date/label, Next-date note
  - Safety link & **Delete room & local data** with inline confirmation.

---

## 4. Database Schema (`sql/schema.sql` — MySQL 8 Example)

```sql
CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  display_name VARCHAR(40) NOT NULL,
  theme_mode VARCHAR(10) NOT NULL DEFAULT 'system',      -- system | light | dark
  motion_mode VARCHAR(10) NOT NULL DEFAULT 'system',     -- system | full | reduced
  high_contrast TINYINT(1) NOT NULL DEFAULT 0,
  font_scale DECIMAL(3,2) NOT NULL DEFAULT 1.00,
  notifications_enabled TINYINT(1) NOT NULL DEFAULT 1,
  sound_enabled TINYINT(1) NOT NULL DEFAULT 1,
  reunion_date DATE NULL,
  reunion_label VARCHAR(50) NOT NULL DEFAULT 'Next hug',
  next_date_note VARCHAR(80) NOT NULL DEFAULT '',
  streak_count INT NOT NULL DEFAULT 0,
  last_played_date DATE NULL,
  created_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rooms (
  id VARCHAR(64) PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(60) NOT NULL,
  host_player_id VARCHAR(64) NULL,
  is_locked TINYINT(1) NOT NULL DEFAULT 0,
  is_closed TINYINT(1) NOT NULL DEFAULT 0,
  closed_reason VARCHAR(120) NULL,
  paused_by_id VARCHAR(64) NULL,
  paused_by_name VARCHAR(40) NULL,
  paused_reason VARCHAR(140) NULL,
  paused_at BIGINT NULL,
  no_rush_mode TINYINT(1) NOT NULL DEFAULT 1,
  turn_timer_sec INT NOT NULL DEFAULT 60,
  selected_game VARCHAR(40) NOT NULL DEFAULT 'couple-questions',
  confirmed_intensity VARCHAR(24) NULL,
  proposal_json JSON NULL,
  history_item_ids_json JSON NOT NULL,
  expires_at BIGINT NOT NULL,
  created_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE room_players (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  name VARCHAR(40) NOT NULL,
  is_host TINYINT(1) NOT NULL DEFAULT 0,
  connected TINYINT(1) NOT NULL DEFAULT 1,
  mood VARCHAR(24) NULL,
  call_consent VARCHAR(10) NOT NULL DEFAULT 'off',       -- off | audio | video
  age_confirmed_18 TINYINT(1) NOT NULL DEFAULT 0,
  is_typing TINYINT(1) NOT NULL DEFAULT 0,
  score INT NOT NULL DEFAULT 0,
  blocked TINYINT(1) NOT NULL DEFAULT 0,
  joined_at BIGINT NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_room_user (room_id, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE content_items (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NULL,                              -- NULL = global pack item
  game VARCHAR(40) NOT NULL,
  intensity VARCHAR(24) NOT NULL,
  age_rating VARCHAR(8) NOT NULL DEFAULT 'all',          -- all | 18+
  kind VARCHAR(10) NULL,                                 -- truth | dare
  text TEXT NOT NULL,
  option_a VARCHAR(180) NULL,
  option_b VARCHAR(180) NULL,
  options_json JSON NULL,
  tags_json JSON NULL,
  long_distance_safe TINYINT(1) NOT NULL DEFAULT 1,
  consent_note VARCHAR(200) NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE game_sessions (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  game VARCHAR(40) NOT NULL,
  intensity VARCHAR(24) NOT NULL,
  started_at BIGINT NOT NULL,
  ended_at BIGINT NULL,
  rounds_played INT NOT NULL DEFAULT 0,
  skipped_count INT NOT NULL DEFAULT 0,
  passed_count INT NOT NULL DEFAULT 0,
  completed_dares INT NOT NULL DEFAULT 0,
  matches INT NOT NULL DEFAULT 0,
  comparable_rounds INT NOT NULL DEFAULT 0,
  have_overlap INT NOT NULL DEFAULT 0,
  love_language_counts_json JSON NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE rounds (
  id VARCHAR(64) PRIMARY KEY,
  session_id VARCHAR(64) NOT NULL,
  room_id VARCHAR(64) NOT NULL,
  round_number INT NOT NULL,
  item_id VARCHAR(64) NOT NULL,
  turn_player_id VARCHAR(64) NULL,
  truth_or_dare_choice VARCHAR(10) NULL,
  status VARCHAR(16) NOT NULL DEFAULT 'active',          -- active | revealed | completed
  duration_sec INT NOT NULL DEFAULT 0,
  started_at BIGINT NOT NULL,
  FOREIGN KEY (session_id) REFERENCES game_sessions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE answers (
  id VARCHAR(64) PRIMARY KEY,
  round_id VARCHAR(64) NOT NULL,
  player_id VARCHAR(64) NOT NULL,
  player_name VARCHAR(40) NOT NULL,
  value TEXT NOT NULL,
  submitted_at BIGINT NOT NULL,
  FOREIGN KEY (round_id) REFERENCES rounds(id) ON DELETE CASCADE,
  UNIQUE KEY uniq_round_player (round_id, player_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE journal_entries (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  room_name VARCHAR(60) NOT NULL,
  game VARCHAR(40) NOT NULL,
  game_title VARCHAR(60) NOT NULL,
  intensity VARCHAR(24) NOT NULL,
  prompt_text TEXT NOT NULL,
  answers_json JSON NOT NULL,
  saved_by VARCHAR(40) NOT NULL,
  saved_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE whispers (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  player_id VARCHAR(64) NOT NULL,
  player_name VARCHAR(40) NOT NULL,
  text TEXT NOT NULL,
  sent_at BIGINT NOT NULL,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE safety_reports (
  id VARCHAR(64) PRIMARY KEY,
  room_id VARCHAR(64) NOT NULL,
  reporter_id VARCHAR(64) NOT NULL,
  reported_player_id VARCHAR(64) NULL,
  reason VARCHAR(120) NOT NULL,
  details TEXT NOT NULL,
  blocked TINYINT(1) NOT NULL DEFAULT 0,
  created_at BIGINT NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
```

> **Security rule**: Always use PDO prepared statements (`$pdo->prepare(...)` with bound parameters), validate room/player membership on every command, escape all rendered text (`htmlspecialchars(..., ENT_QUOTES, 'UTF-8')` or `textContent` in JS — never `innerHTML` with user input), and set `CSP` headers.

---

## 5. Exact Real-Time Protocol (WebSocket JSON Messages)

### Client → Server Commands
`room:create`, `room:join`, `room:rename`, `room:toggle_lock`, `room:regenerate_code`, `room:leave`, `room:end`, `room:set_mood`, `room:set_timer`, `game:select`, `game:start`, `game:end`, `intensity:propose`, `intensity:confirm`, `intensity:decline`, `round:pick_tod`, `round:submit`, `round:reveal_now`, `round:skip`, `round:pass`, `round:complete_dare`, `round:next`, `round:change_turn`, `safety:pause`, `safety:resume`, `safety:report`, `journal:save_current`, `journal:remove`, `reaction:send`, `whisper:send`, `typing:set`, `content:add_custom`, `call:set_consent`, `call:set_media`, `rtc:signal`, `ping`.

### Server → Client Events
`room_created`, `player_joined`, `room_renamed`, `room_updated`, `room_locked`, `code_regenerated`, `game_started`, `intensity_proposed`, `intensity_set`, `round_started`, `answer_submitted`, `answers_revealed`, `reaction_sent`, `turn_changed`, `game_paused`, `game_resumed`, `game_ended`, `room_closed`, `whisper_received`, `report_submitted`, `error`, `rtc_signal`, `pong`.

### Minimal Pure-PHP WebSocket Frame Notes (`src/WsFrame.php`)
- Handshake: compute `base64_encode(sha1($secWebSocketKey . '258EAFA5-E914-47DA-95CA-C5AB0DC85B11', true))` and reply `HTTP/1.1 101 Switching Protocols`.
- Decode masked client frames (`0x81` text opcode, handle 125 / 126 / 127 payload lengths, `0x88` close, `0x89` ping → `0x8A` pong).
- Encode unmasked server text frames before `fwrite()`.
- Maintain `$rooms[$roomId]['clients']` map and broadcast JSON to all sockets in the same room (excluding sender for `rtc:signal`).

---

## 6. Dual Theme Tokens (`public/assets/css/tokens.css`)

**Zero hardcoded colors in any component.** Every foreground/background uses these exact variables:

```css
/* Light — "Blush Daylight" */
:root {
  --bg: #FFF7F2;
  --bg-2: #FFEFE8;
  --surface: #FFFFFF;
  --surface-2: #FFF1EA;
  --border: #F2DED6;
  --primary: #E85D75;
  --primary-hover: #D64B64;
  --primary-soft: rgba(232, 93, 117, 0.12);
  --accent: #C98A3E;
  --accent-soft: rgba(201, 138, 62, 0.14);
  --plum: #8B5CF6;
  --glow-soft: rgba(139, 92, 246, 0.12);
  --text: #221A26;
  --text-2: #6E5F78;
  --success: #6FCF97;
  --danger: #D6455D;
  --warn: #B87A14;
  --on-primary: #221A26;
  --on-accent: #221A26;
  --on-success: #162A1E;
  --on-plum: #FFFFFF;
  --media-bg: #171019;
  --media-text: #F5EEF7;
  --media-text-muted: #D6CBE0;
  --media-scrim: rgba(14, 10, 18, 0.86);
  --media-control-bg: rgba(255, 255, 255, 0.18);
  --media-overlay-bg: rgba(14, 10, 18, 0.84);
  --media-border: rgba(255, 255, 255, 0.22);
  --qr-bg: #FFFFFF;
  --qr-fg: #221A26;
  --qr-caption: #6E5F78;
  --card-inner-highlight: rgba(255, 255, 255, 0.85);
  --card-shadow: 0 22px 52px -22px rgba(34, 26, 38, 0.16);
  --card-shadow-hover: 0 28px 60px -20px rgba(232, 93, 117, 0.22);
  --scrim: rgba(34, 26, 38, 0.45);
  --grain-opacity: 0;
  --font-scale: 1;
}

/* Dark — "Candlelit Night" */
html.dark {
  --bg: #0E0A12;
  --bg-2: #140E1A;
  --surface: #171019;
  --surface-2: #1F1626;
  --border: #33243D;
  --primary: #F26D8A;
  --primary-hover: #F6829B;
  --primary-soft: rgba(242, 109, 138, 0.14);
  --accent: #E8C07D;
  --accent-soft: rgba(232, 192, 125, 0.15);
  --plum: #8B5CF6;
  --glow-soft: rgba(139, 92, 246, 0.22);
  --text: #F5EEF7;
  --text-2: #B8A9C2;
  --success: #6FCF97;
  --danger: #F26D8A;
  --warn: #E8C07D;
  --on-primary: #0E0A12;
  --on-accent: #0E0A12;
  --on-success: #0E0A12;
  --on-plum: #0E0A12;
  --media-bg: #0E0A12;
  --media-text: #F5EEF7;
  --media-text-muted: #D6CBE0;
  --media-scrim: rgba(14, 10, 18, 0.88);
  --media-control-bg: rgba(255, 255, 255, 0.16);
  --media-overlay-bg: rgba(14, 10, 18, 0.84);
  --media-border: rgba(255, 255, 255, 0.20);
  --qr-bg: #FFFFFF;
  --qr-fg: #140E1A;
  --qr-caption: #6E5F78;
  --card-inner-highlight: rgba(255, 255, 255, 0.06);
  --card-shadow: 0 26px 64px -22px rgba(0, 0, 0, 0.72);
  --card-shadow-hover: 0 32px 72px -18px rgba(242, 109, 138, 0.24);
  --scrim: rgba(6, 4, 10, 0.68);
  --grain-opacity: 0.03;
}

/* High contrast overrides */
html.high-contrast { --border: #6E5F78; --text-2: #3A2E42; }
html.dark.high-contrast { --border: #7E6694; --text-2: #E5DAE9; }
```

Include a subtle radial rose glow behind the room title (`.ll-room-glow::before`), a `3%` SVG noise grain overlay (`.grain-overlay` controlled by `--grain-opacity`), and `inset 0 1px 0 var(--card-inner-highlight)` on cards.

---

## 7. Motion System & Reduced Motion

- **Durations**: `--dur-micro: 120ms`, `--dur-std: 240ms`, `--dur-emphasis: 380ms`, `--dur-reveal: 600ms`.
- **Easings**: `--ease-enter: cubic-bezier(0.22, 1, 0.36, 1)`, `--ease-micro: cubic-bezier(0.4, 0, 0.2, 1)`.
- **Signature Animations**:
  - `HeartPulse`: CTA press scales `1 → 0.9 → 1.05 → 1` with soft glow ring.
  - `RevealFlip`: `180°` Y-axis perspective flip with depth shadow on answer reveal.
  - `FloatingHearts`: `3–6` particles drifting upward — triggered **ONLY** on `answers_revealed`.
  - `ShimmerSweep`: one-shot gold gradient text sweep when room is renamed.
  - Active turn indicator: `2s` breathing glow loop.
  - Game picker cards: staggered entry `40ms` apart.
  - Card hover (desktop/tablet): lift `2px` + shadow bloom; press scale `0.98`.
  - Page transitions: fade + `8px` slide (`240ms`).
- **Reduced Motion**: combine `matchMedia('(prefers-reduced-motion: reduce)')` with the in-app `System / Full / Reduced` toggle (`html.reduce-motion`). Swap all motion to opacity-only crossfades — zero particles, zero shimmer, zero 3D flip.

---

## 8. Floating Draggable & Resizable PiP Call Overlay (`assets/js/pip.js`)

- Renders at `z-index: 40` (above game content, below bottom sheets at `z-index: 50`).
- **Off by default**; starts only after **both players** accept matching consent (`audio` or `video`) in the Lobby.
- **Draggable with inertia**, snaps to nearest corner (`tl`/`tr`/`bl`/`br`) on release, haptic tick on snap.
- **Resizable** via corner drag handle or two-finger pinch: min `96px`, max `40%` of viewport width (`32%` on screens `< 360px`).
- **Remembers position & width per orientation** (`portrait` / `landscape`) in `localStorage`.
- **Safe-Zone Clamping (`assets/js/safe-zones.js`)**: register bounding rects of the active turn indicator and sticky bottom CTA/Skip/Pass bar. Every drag, resize, and snap clamps coordinates so PiP **never** covers those elements.
- **Input Auto-Hide**: when any answer input/textarea focuses, shrink PiP to `96px`, tuck into top corner, dim to `60%` opacity; restore on blur.
- **Gestures**:
  - Single tap = expand / collapse (expanded shows `● Not recorded` pill + Mute / Camera / Speaker / Minimize / End controls).
  - Double tap = snap to opposite corner.
  - Long press (480ms) = quick menu (`Ghost 30%`, `Mute self`, `Flip camera`, `End call`).
  - Swipe down = minimize to `40px` floating heart-tab (`PiPHeartTab`) with edge connection dot (**never ends call**).
- **Resilience**: green/yellow/red connection dot on edge; if call drops, game continues uninterrupted and state restores on reconnect.

---

## 9. Mobile Optimization & Two-Device Verification Checklist

- Thumb-zone primary CTAs & always-visible bottom **Skip / Pass** + **Submit / Reveal** bar.
- **Bottom sheets** (not centered modals) for Game Picker, Intensity Picker, Settings, Pause menu, and Custom Card creator.
- Touch targets `>= 44px`, spacing `>= 8px`, safe-area CSS (`env(safe-area-inset-top|bottom|left|right)`).
- Keyboard avoidance (`scrollIntoView({ behavior: 'smooth', block: 'center' })` on input focus).
- Skeleton loaders for Create Room, Join Room, Game Start, and Reconnect.
- Haptics: `light` (select/snap), `medium` (reveal/submit/pause), `heavy` (mutual consent/dare done).
- Offline/reconnecting banner + auto-reconnect preserving mid-round answers.
- Two-device test pass:
  1. Verify zero hardcoded colors in both Light and Dark themes.
  2. Toggle `System / Light / Dark` and reload — verify persistence.
  3. Toggle `Reduced` motion — verify no particles, no shimmer, no 3D flip.
  4. Drag/resize PiP toward turn indicator and bottom CTA bar — verify clamping.
  5. Submit answers on both devices — verify **NO auto-reveal** until **Reveal Together** is tapped.
  6. Drop Device B socket mid-round and rejoin — verify answers restore in `< 3s`.

---

## 10. Copy-Pasteable Pure PHP Build Prompt

> **Build "Love Link" using pure PHP 8.2+ (NO Laravel, NO Symfony, NO frameworks), PDO (MySQL 8 / SQLite), vanilla HTML5/CSS/ES Modules JS, a standalone PHP CLI WebSocket server (`stream_socket_server` RFC 6455 or Swoole, with optional SSE fallback), and peer-to-peer browser WebRTC.**
>
> Implement a real-time, consent-first private game app for long-distance couples with:
> 1. **Rooms**: Lovey-dovey room names with "Surprise me" generator (`Our Little Universe`, `Cuddle Cloud`, `Secret Garden`, `Moonlight Club`, `Two Hearts Café`, `Velvet Hour`), live code preview (e.g. `MOON-42`), 24h expiry, QR & deep-link invite (`?room=CODE`), host-only inline rename triggering gold shimmer on both screens, lock/unlock, regenerate code, end room, presence avatars, host migration, recent rooms, and `< 3s` mid-round reconnect restore.
> 2. **7 Games**: Couple Questions, Truth or Dare (long-distance safe, turn-based), Never Have I Ever, Would You Rather, Memory Lane, Date Night Roulette, Love Language Quiz, plus room-scoped custom cards.
> 3. **Consent & Safety**: 4 intensities (`sweet_funny`, `flirty`, `deep_vulnerable`, `intimate_18`); mutual proposal/confirmation; explicit 18+ checkbox from both players for `intimate_18`. Enforce a **two-step Submit → Reveal flow (never auto-reveal)**. Include Skip, Pass, Safe-Word Pause, No-Rush timer toggle, emoji reactions (`❤️ 😂 🥹 🔥 😳`), whisper chat, shared journal, report/block, and privacy-safe shareable recap card (no private answers).
> 4. **Dual Themes (Zero Hardcoded Colors)**: Tokenized CSS variables for Dark "Candlelit Night" (`#0E0A12`, `#140E1A`, `#171019`, `#1F1626`, `#33243D`, primary `#F26D8A`, accent `#E8C07D`, plum `#8B5CF6`, text `#F5EEF7`, text-2 `#B8A9C2`, success `#6FCF97`, radial rose glow, 3% grain overlay, 1px inner card highlight) and Light "Blush Daylight" (`#FFF7F2`, `#FFEFE8`, `#FFFFFF`, `#FFF1EA`, `#F2DED6`, primary `#E85D75`, accent `#C98A3E`, text `#221A26`, text-2 `#6E5F78`, success `#6FCF97`) with WCAG-verified foreground tokens, High Contrast, Dynamic Type (`100%–200%`), and persisted `System / Light / Dark` toggle.
> 5. **Motion System**: Micro `120ms`, std `240ms`, emphasis `380ms`, reveal `600ms`, easings `cubic-bezier(0.22,1,0.36,1)` and `cubic-bezier(0.4,0,0.2,1)`. Build `HeartPulse` (0.9 → 1.05 → 1 + glow), `RevealFlip` (180° flip), `FloatingHearts` (3–6 particles, reveal only), `ShimmerSweep` (one-shot gold rename), `2s` breathing turn glow, `40ms` staggered game cards, and `System / Full / Reduced` motion toggle (opacity-only crossfades).
> 6. **Floating PiP Voice/Video**: Optional, off by default, gated by mutual Lobby consent (`Off / Voice / Video`). Use peer-to-peer WebRTC signaled over the PHP WebSocket server with zero recording ("● Not recorded" pill when expanded). Make it draggable with inertia, corner-snapping, pinch/handle-resizable (`96px` min, `40%` max / `32%` on `<360px`), orientation-remembering, auto-shrinking/dimming (`60%`) on input focus, clamped outside Safe Zones (turn indicator & sticky bottom CTA/Skip/Pass bar), supporting single-tap expand, double-tap opposite corner, long-press menu (`Ghost 30%`, `Mute`, `Flip camera`, `End call`), and swipe-down minimize to a `40px` heart-tab without ending the call.
> 7. **Mobile UX & Security**: Thumb-zone CTAs, bottom sheets (no centered modals) for Game Picker, Intensity Picker, Settings, Pause, and Custom Cards, `>=44px` touch targets, `env(safe-area-inset-*)`, keyboard avoidance, skeleton loaders, haptics, offline reconnect banner, PDO prepared statements, CSRF protection, and strict HTML escaping everywhere.
