# Handoff — App layout: Games, Daily Practice, exercise header

**Only the changes since the last Daily Practice handoff (v5).** Everything not covered here stays as it was: Practice Settings, the board, move feedback, Exercise Complete, line length and Go deeper, and the completion screen.

- **Suggested path:** `docs/design-handoff/v5-kaizen-app-layout/HANDOFF-app-layout.md`
- **Full spec:** v6.2 in `kaizen-daily-practice.zip`, if a full reference is needed.

**Canvas:** https://claude.ai/artifact/NqF2MnBQxh3WLSMzcJfxZR (private until shared). The artboards to look at:

| Artboard | Shows |
|---|---|
| Main | Games, today's practice not started. Its **daily** prop shows start / continue / done, and **streak** sets the number |
| GamesLight | Games, light, practice done |
| DailyHome · DailyContinue · DailyDone | Daily Practice Home, new day / in progress / done |
| DailyEmpty · DailyLoading · DailyError | Home states |
| DailyEx · DailyReply · DailyLine · DailyEx2 · DailyLast | The exercise with the new header |
| RandomEx | Random practice, exercise 3 of 10 |
| DailyStreak · DailyComplete | Where the streak link goes |

The layout follows the app. The canvas look stays:

- the palettes (night indigo + gold, washi paper + indigo)
- IBM Plex Sans and Mono
- washi texture and printed ink-rule separators
- the brush underline on the active tab
- the bottom waves

---

## 1. What changed

| Where | Before (v5) | Now |
|---|---|---|
| Games header | 80 px banner, "Games" + description, streak chip next to the title | **"Kaizen" + settings gear**. No banner, no description, no chip |
| Games entry to the practice | "Daily practice" button with ○ glyphs | **Daily practice card**: streak, ✓ when done, status line, segments, Start / Continue practice / Practice again |
| Games list | Filters right under the button | **"Your games"** heading above the tabs; group labels in small caps |
| Streak icon | Black stone | **Flame** (`icon-flame.svg`), on the Games card and on Home. The completion screen keeps its stones |
| Home top | Date + streak, title, description, ● ◉ ○ track | **Date + streak link**, **title + gear**, a centred **status card** |
| Home when done | "Practice complete" + Review exercises | Card: ✓, "Practice complete", **More exercises** + "↻ Review exercises" |
| Home list | Always open, 56 px thumbnails | **Collapsible** "Today's exercises", 40 px thumbnails |
| Home settings | Settings row at the bottom | **Gear** next to the title |
| Home, new | — | **Explore → Random practice** and **Previous sessions** (View all expands in place) |
| Exercise, above the board | Turn line, "Exercise k of n · vs … · move n", ● ◉ ○ "Step k/s" | **‹ Daily practice · k / n**, **segments**, **turn + "Move k of s"**, **players · server** |
| Exercise back | Telegram BackButton | **The in-app ‹ back only.** `BackButton.hide()` on the exercise, so Telegram's header shows Close |
| Random practice | — | A 10-exercise session from the public game collection, on the same exercise screen |

**Removed:**

- the v5 streak chip
- the Games banner and description
- the Daily practice button
- the Home settings row
- the ● ◉ ○ glyphs, replaced everywhere by segments
- Telegram's BackButton on the exercise

---

## 2. Games: header and the Daily practice card

The layout follows the app. The canvas textures stay: washi paper, ink-rule separators, the brush underline on the active tab, and the bottom waves. The banner and the description are removed.

**Top to bottom** (16 px gutters):

1. **Title row:**
   - **"Kaizen"** (`h1`, 26 / 32, 600) on the left.
   - A **settings gear** on the right, 22 px in `hint` inside a 44 px target. It opens Practice Settings.
2. **Daily practice card**, 14 px below. Details below.
3. **"Your games"** (`h2`, 20 / 26, 600), 24 px below the card.
4. **Tabs:** All · OGS · DGS with counts, unchanged.
5. **Group labels:** TODAY / YESTERDAY / EARLIER.
   - `h3`, 12 / 18, 600, uppercase, letter-spacing .06em, `hint`.
   - The grouping is unchanged. Grouping by month, as in the app, is also fine.
6. **Rows:** unchanged.

### The Daily practice card

- **Container:** a `<section>`, `padding: 14px 16px 16px`, `border-radius: 6px`, background `bar-bg` with a 1 px inset `bar-edge`.
- **Top row**, 24 px:
  - **Streak**, on the left, in `accent` (gold on night, indigo on light), 14 / 20, 500:
    - a 16 px outline flame, stroke 1.8, `currentColor`
    - "4-day streak"
    - a 12 px chevron
  - It is a link with a 44 px target, and it opens the streak screen (section 5).
  - **✓ in a circle**, on the right, 20 px in `won` (sage), only when today's practice is done. It has `aria-label="Done for today"`.
- **"Daily practice"** (`h2`, 20 / 26, 600), 8 px below the top row.
- **Status line** (14 / 20, `hint`):
  - "3 exercises from your games"
  - "1 of 3 solved"
  - "Today's practice is complete."
- **Segments**, 14 px below: one per exercise, 4 px tall, 4 px apart, radius 2. Solved ones are `accent`, the rest `rgba(ink, .14)`.
- **Button**, 16 px below: 48 px, `primary`. It always opens Daily Practice Home.

| Today | Button | Streak shown |
|---|---|---|
| Not started | **Start practice** | Through yesterday, e.g. "4-day streak" → the streak screen with today still open |
| In progress | **Continue practice** | Same |
| Done | **Practice again** | Today included, "5-day streak" → the completion screen |

- **Streak at 0:** the streak is hidden.
- **Card hidden:** while the list loads, fails or is empty, and when no game has mistakes to practise.

---

## 3. Daily Practice Home (DailyHome)

The header is Telegram's: the BackButton returns to Games. The page scrolls.

**Top to bottom** (16 px gutters):

1. **Date row:**
   - The date on the left (13 / 18, `hint`), e.g. "Monday, 23 November".
   - The **streak** on the right, styled and linked as on the Games card.
   - It is hidden at 0 and while loading.
   - Today counts once today's practice is finished, so DailyDone shows 5.
2. **Title row**, 4 px below: "Daily practice" (`h1`, 26 / 32, 600), with the settings gear on the right. The gear opens Practice Settings and replaces the old settings row.
3. **Status card**, 14 px below. It is centred, and uses the same container as the Games card.
   - **When done only:** a ✓ in a circle, 28 px in `accent`, 8 px above the title.
   - **Title** (18 / 24, 600) and **sub** (14 / 20, `hint`):
     - New day: "Today's practice" / "3 exercises from your games"
     - In progress: "Today's practice" / "1 of 3 exercises solved"
     - Done: "Practice complete" / "3 of 3 exercises solved"
   - **Segments**, full width, 14 px below, as on Games.
   - **Main button**, 48 px, `primary`, 16 px below:
     - **Start practice**: exercise 1.
     - **Continue practice**: the first unsolved exercise, at its saved position.
     - **More exercises**: a new set of positions from the user's games, beyond today's. It doesn't change today's streak.
   - **Below the button:**
     - **When done:** a text link, "↻ Review exercises" (14 / 20, 500, `ink`, 44 px target). It goes over today's exercises again.
     - **Otherwise:** the note "Your progress is saved after every move" (13 / 18, `hint`).
4. **Today's exercises**, 22 px below:
   - **Heading row:** "Today's exercises" (`h2`, 17 / 22, 600) on the left.
   - **Toggle** on the right: "3 exercises" / "1 of 3 solved" / "3 solved", with a chevron.
     - It is a `button` with `aria-expanded` and `aria-controls`.
     - The chevron points down when open and right when closed.
     - Open by default.
   - **Rows**, 8 px vertical padding, no separators:
     - a 40 px thumbnail, with the user's colour as a 12 px stone at the corner
     - "vs **kitsune77** 4k" (15 / 20, 700)
     - "Black to play · 19×19" (13 / 18, `hint`)
   - **Row status**, on the right:
     - a 16 px ✓ in `hint` (`aria-label="Solved"`)
     - or "Up next" in `accent`
     - or nothing
   - Rows are not links: the card's button drives the session.
5. **Explore**, after a printed ink rule:
   - **Heading:** "Explore" (17 / 22, 600).
   - **Random practice card:** the same container as the status card. It is a link with:
     - a 22 px shuffle icon in `accent`
     - "Random practice" (15 / 20, 600)
     - "Train with positions from the public game collection." (13 / 18, `hint`)
     - a chevron
   - It starts a 10-exercise session (section 4).
6. **Previous sessions**, after a printed ink rule:
   - **Heading row:** "Previous sessions" on the left.
   - **"View all"** on the right, in `accent`. It expands the list in place and then reads "Show less". There is no separate history screen yet.
   - **The list:** the newest 3 sessions, 8 px apart.
   - **Each session is a link card:**
     - outlined: 1 px inset `bar-edge`, radius 6, no fill
     - title (15 / 20, 600), e.g. "Random practice"
     - sub (13 / 18, `hint`), e.g. "Today · 10 exercises"
   - **Session status**, on the right, with a chevron:
     - In progress: "2/10" in Mono `ink`.
     - Completed: "Completed" in `won`.
   - **Progress bar** under the text: 3 px, filled to k/n in `accent`, or full in `won` when completed.
   - **Tapping a session:**
     - In progress: it opens at its first unsolved exercise.
     - Completed: it opens from the start, to review it.

**States**

| State | Artboard | What changes |
|---|---|---|
| New day | DailyHome | Segments empty · "Up next" on row 1 · **Start practice** |
| In progress | DailyContinue | 1 segment filled · row 1 ✓ · **Continue practice** |
| Done | DailyDone | All segments filled · ✓ icon · "Practice complete" · **More exercises** + Review exercises · streak +1 |
| Fewer than 5 | all | Show the real count everywhere. Never pad to 5 |
| No exercises | DailyEmpty | No card and no list. Instead: "No exercises yet" / "Kaizen builds your practice from games KataGo has analyzed. Export a game, and once it's analyzed your exercises appear here." and **Go to games**. **Explore stays**, since Random practice doesn't need the user's games |
| Loading | DailyLoading | A placeholder for the card and three rows. `role="status"` |
| Connection error | DailyError | "Couldn't load today's practice" / "Check your connection and try again. Your progress is saved." and **Try again** |

---

## 4. Exercise: above the board

The board, the tools, the messages and the actions under the board are unchanged.

### Above the board (all modes)

Padding is `6px 16px 12px`. Top to bottom:

1. **Back and count row**, 32 px:
   - **Left, the in-app back**, named after where it goes. It is 14 / 20, 500, `hint`, with a 16 px chevron and a 44 px target:
     - "‹ Daily practice" for daily and random practice. It goes to Home and saves first.
     - "‹ Games" when the exercise was opened from the games list.
     - A /practice session shows "Practice session" as plain text (Close is in Telegram's header).
   - **Right, the count** "3 / 10" in Mono 14, 500, `ink`, with `aria-label="Exercise 3 of 10"`. A /practice session puts Skip after it.
   - **Menu mode** has no count.
2. **Segments**, 4 px below: one per exercise in the session, 4 px tall, 4 px apart, radius 2.
   - Solved: `accent`.
   - Current: `ink`. It turns `accent` once its line is complete.
   - Ahead: `rgba(ink, .14)`.
   - Menu mode has no segments.
3. **Turn row**, 12 px below:
   - A 16 px stone in the colour to move, then "Black to move" (20 / 26, 600). While loading: "Loading exercise"; once the line is done: "Line complete".
   - **On the right:** "Move 1 of 3" (13 / 18, `hint`), the user's move in KataGo's line. It replaces the old ● ◉ ○ "Step k/s".
4. **Players**, 2 px below (13 / 18, `hint`, one line with ellipsis):
   - "du 5k vs kitsune77 4k · OGS", meaning Black vs White, with ranks and server.
   - Random practice shows the two public players.

**One back only:** call `BackButton.hide()` on the exercise, so Telegram's header shows Close. The in-app ‹ back is the only way back, on every platform.

### Random practice (RandomEx)

- **What it is:** the same screen and the same rules as daily mode. The 10 positions come from the public game collection, so the players are two other people. The user plays the side to move.
- **Header:** the count reads "k / 10".
- **Last exercise:** Finish practice returns to Daily Practice Home, and the session shows as Completed under Previous sessions.
- **Streak:** random practice doesn't count toward it.
- **Prototype limit:** it cycles the three sample positions.

---

## 5. Streak, where it shows and where it leads

- **Rule unchanged:** a day counts when that day's practice is finished. Until then the streak counts through yesterday.
- **The streak link** has the same style on the Games card and on Home:
  - a 16 px outline flame (stroke 1.8, `currentColor`)
  - "4-day streak"
  - a 12 px chevron
  - 14 / 20, 500, in `accent`, with a 44 px target
- **Where it leads:**
  - **Today not finished:** the streak screen with today as an open spot (DailyStreak).
  - **Today finished:** the completion screen, with today included (DailyComplete).
- **Hidden** at 0, and on Home while loading.
- **Random practice** doesn't count toward the streak.

---

## 6. Data

**Previous sessions**, newest first. Each needs:

- kind: daily, more or random
- date
- n exercises
- k solved
- whether it is completed

**Random practice:** a source of positions from the public game collection. Each position needs the same fields as a daily exercise, with both players' names and ranks instead of "opponent".

**More exercises:** another set from the user's own games, beyond today's. It is saved as its own session.

**Exercise header:** Black and White names with ranks, and the server. The session size and the index for "k / n".

**Saving:** every session (daily, more, random) is saved the same way as daily practice. It is resumed at its first unsolved exercise, and saved on the in-app ‹ back too.

---

## 7. Suggested Angular components

- **`DailyPracticeCard`** (Games): StreakLink, title, status line, SessionSegments, the button.
- **`DailyPracticeHome`:**
  - StreakLink
  - StatusCard: SessionSegments, primary action, Review link
  - a collapsible ExerciseList: ExerciseRow at 40 px, reusing the thumbnail from GameRow
  - ExploreCard
  - SessionCard list with View all
- **`StreakLink`:** the flame, "N-day streak" and a chevron. It links to `PracticeComplete` with `today: 'open'` or `'done'`.
- **`ExerciseHeader`:**
  - back link and count
  - SessionSegments
  - turn row with "Move k of s"
  - players line
- **`SessionSegments`** (shared): one bar per exercise, on the Games card, the Home card and the exercise header. It replaces `SessionTrack` (● ◉ ○).
- **`ExercisePage`** gets `source: 'daily' | 'more' | 'random'` for daily mode. Only the count, the players and where Finish practice goes depend on it.

---

## 8. Open questions

1. **More exercises:** how many per set, and from which games? The design assumes another set like today's, from the next-biggest mistakes.
2. **View all:** it expands in place for now. Is a full history screen needed once there are many sessions?
3. **Streak at 0:** it is hidden, so there is no way into the streak screen before the first finished day. Should it instead show "Start a streak" and lead to Daily Practice Home?
4. **Groups on Games:** the canvas keeps TODAY / YESTERDAY / EARLIER. The app groups by month (OCTOBER). Either is fine; pick one.

**Prototype limits:**

- More exercises and Review exercises both open exercise 1.
- Random practice cycles the three sample positions.
- Practice Settings' back always returns to Home.

---

## Files in `assets/`

- **Icons**, all `currentColor`:
  - `icon-flame.svg`: streak
  - `icon-gear.svg`: settings
  - `icon-shuffle.svg`: Random practice
  - `icon-review.svg`: Review exercises
  - `icon-check-circle.svg`: done, on the Games card and the Home card
  - `icon-check.svg`: solved row
  - `icon-back.svg`: in-app back
  - `icon-chevron.svg`: links
  - `icon-chevron-down.svg`: the list toggle
- **Textures:**
  - `ink-rule-night.png` / `ink-rule-light.png`: separators
  - `board-grain.jpg`: thumbnails
  - `washi-night.jpg` / `washi-light.jpg`: page background
