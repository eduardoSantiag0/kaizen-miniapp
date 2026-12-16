# Handoff — Game phase picker

**Only this change.** A game opened from the Games list gets a picker for the phase to practise: **Opening · Middlegame · Endgame**. Everything else stays as built.

- **Suggested path:** `docs/design-handoff/v7-kaizen-phase-picker/HANDOFF-phase-picker.md`
- **Canvas:** https://claude.ai/artifact/NqF2MnBQxh3WLSMzcJfxZR
  - **kitsune77 · 19×19:** Middlegame on, Endgame off.
  - **mokuhyo · 13×13:** Middlegame on, Endgame off.
  - **hayabusa_9 · 9×9:** all three phases.
  - **Phase picker · Endgame chosen:** the same 9×9 game with Endgame picked.
- **What it builds on:** the app already loads a game's three phase SGFs (`openingAnalysed`, `middlegameAnalysed`, `endgameAnalysed`) into `ExercisePageComponent`'s collection. Today the only way through that collection is "Next exercise". The picker lets the user jump straight to any phase.

---

## 1. Where it goes

It goes in `ExerciseContextComponent`'s back row, on the right. That is the spot where Daily practice shows the count ("1 / 3"). The row then reads:

```
‹ Games                    [ Opening | Middlegame | Endgame ]
● Black to move                                   Move 1 of 3
du 5k vs kitsune77 4k · OGS · move 75
```

- **Menu mode only** (`/game/:gameId`). Daily and Random practice keep the count and the segments, unchanged.
- **No segments row** in menu mode, as today.

## 2. Look

- **Track:**
  - 2 px padding, `border-radius: 5px`
  - background `bar-bg`, with a 1 px inset `bar-edge`
  - 2 px between options
- **Each option:** a `<button>` with a 44 px tap area. Inside it sits a 28 px pill: `padding: 0 9px`, `border-radius: 3px`, IBM Plex Sans 13 / 18, 600, no wrapping.
  - The buttons overlap the row by 8 px top and bottom, the same trick as the `‹ Games` link, so the row stays 32 px tall.
- **States:**

| State | Pill | Text |
|---|---|---|
| Selected | `primary` | `on-primary` |
| Available | transparent | `hint` |
| No exercise in this phase | transparent, the whole option at 40 % opacity | `hint` |

- **Width:** about 240 px for the three labels. With `‹ Games` it fits a 358 px row. Keep the labels in full and don't abbreviate them.
- **Theme:** this is the same selected look as "Where exercises come from" in Practice Settings: the active option is the gold or indigo fill.

## 3. Behaviour

- **Which phases are available:** a phase is available when its SGF exists and parses into an exercise, which is exactly what `loadExerciseCollection` keeps today. A phase it skips (no SGF, or unreadable) shows greyed out and can't be chosen.
  - Example: a game won by resignation in the middlegame usually has no endgame.
- **Which phase it opens on:**
  - Today there is no backend field saying which phase holds the biggest mistake, so it opens on the first available phase in game order, the same as `collectionIndex = 0`.
  - When the backend adds that field, open on that phase. The canvas already shows it that way: it opens on Middlegame.
- **Choosing a phase:**
  - It sets `collectionIndex` to that phase and starts that exercise from its position, the same as `initExerciseState(line)`.
  - Choosing the phase already selected does nothing.
  - Telegram: call `HapticFeedback.selectionChanged()`.
- **A line in progress:** menu mode saves no progress today, so switching away and back starts that phase over. There is no confirm before switching, because nothing of value is lost: the position is the same, and Hint, Undo and Reset are one tap away.
- **What follows the selected exercise:**
  - The turn row (stone colour and "Black / White to move"). It can differ between phases of the same game, which `LoadedExercise` already allows for.
  - "Move k of s".
  - The board zoom window.
  - The opening message, "Your biggest mistake: S16".
- **Players line:** in menu mode it adds the position's move number, e.g. "du 5k vs kitsune77 4k · OGS · move 75". That tells the user where in the game they are. Take it from the SGF when it's there, and leave it out otherwise.
- **"Next exercise" when a line is done:**
  - It keeps today's behaviour: it goes to the next available phase in game order, and the picker follows.
  - On the last available phase it reads "Back to games", as today.
- **While loading or on error:** hide the picker until the collection has loaded. On error, show the existing error state without the picker.

## 4. Accessibility

- **Group:** `role="radiogroup"`, with `aria-label="Game phase"`.
- **Each option:**
  - `role="radio"` with `aria-checked`.
  - Accessible name: "Opening, move 21", or for an unavailable phase "Endgame: no big mistake in this phase". The unavailable one also gets `aria-disabled="true"`, and skips the click.
- **Keyboard:** the standard radio-group pattern. Tab moves focus onto the selected option, and the left and right arrows move to the next available phase and select it.

## 5. Suggested Angular changes

- **`ExerciseContextComponent`:**
  - New inputs `phases: { phase: GamePhase; available: boolean; moveNumber: number | null }[] | null` and `selectedPhase: GamePhase | null`.
  - New output `phaseChange: GamePhase`.
  - Render the picker in place of `countLabel` when `phases` is set.
- **`ExercisePageComponent`:** in menu mode, derive `phases` from the three phase keys plus the loaded collection: a key missing from the collection means unavailable. On `phaseChange`, set `collectionIndex` to that entry and reset the state.
- **`metaText`:** append `· move N` in menu mode when the number is known.

## 6. Open questions

1. **A field for the biggest mistake's phase:** until the backend says which phase it is, should the picker still open on the first phase, or would a simple rule ("the phase with the largest score loss") be possible in the app?
2. **Remember each phase's position** while the page stays open, so that switching back doesn't restart? It's left out for now, for simplicity.

---

## Also found while syncing the canvas (small fix)

In `daily-practice-home.component.ts`, line 92, the label while More exercises loads reads **"Loading exercises?"**, with a literal question mark. It should be **"Loading exercises…"**.
