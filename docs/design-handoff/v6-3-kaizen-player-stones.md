# Handoff — Black and White on the players line

**Only this change.** The players line above the board puts a small stone before each name, so it's clear at a glance who had Black and who had White. Everything else stays as built.

- **Suggested path:** `docs/design-handoff/v6-3-kaizen-player-stones/HANDOFF-player-stones.md`
- **Canvas:** https://claude.ai/artifact/NqF2MnBQxh3WLSMzcJfxZR. Every exercise artboard shows it: the menu ones, Daily practice and Random practice.

```
Before:  du 5k vs kitsune77 4k · OGS · move 75
After:   ● du 5k vs ○ kitsune77 4k · OGS · move 75
```

---

## 1. Where

`ExerciseContextComponent`'s meta line (`.kz-meta-line`), in **every mode**:

- menu (`/game/:gameId`), with the "· move N" the phase picker added;
- Daily practice;
- Random practice.

Black always comes first, as `metaText` already does.

## 2. Look

- **Stones:** 9 × 9 px, the same stone drawing as `kz-stone-dot`, which is used in the turn line:
  - Black: the black radial gradient. On the night theme it gets a 1.5 px `rgba(241,230,204,.45)` ring so it reads on indigo, as the turn-line stone does.
  - White: the white radial gradient, with a 1.2 px inset ring `rgba(30,26,20,.85)`.
- **Layout:** the line becomes a flex row, `align-items: center`, `gap: 5px`, still 13 / 18 in `hint`, one line.
  - Order: `[● ] Black name rank` · `vs` · `[○ ] White name rank · server · move N`.
  - The stones, the Black name and "vs" don't shrink. Only the last span (White's name onward) truncates with an ellipsis, so the stones never get cut.
- **Size:** keep the stones at 9 px, smaller than the 16 px turn-line stone, so they read as labels and don't compete with whose move it is.

## 3. Missing names

`metaText` today falls back to `vs {white}` when there is no Black name. With stones, show the colour's name in place of the missing name instead, so both stones always have something next to them:

- no Black name → `● Black vs ○ kitsune77 4k`
- no White name → `● du 5k vs ○ White`
- neither (some community exercises) → `● Black vs ○ White · OGS`

## 4. Accessibility

- The stones are decoration (`aria-hidden="true"`).
- Put a visually hidden "Black: " before the first name and "White: " before the second, so a screen reader hears "Black: du 5k vs White: kitsune77 4k · OGS".

## 5. Suggested Angular change

- **`kz-stone-dot`:** add a `size` input (default the current 16 px), or a `--small` modifier at 9 px. Reuse it here rather than adding new markup.
- **`ExercisePageComponent`:** expose the parts instead of one joined string:
  - `blackLabel`
  - `whiteLabel`, with the fallbacks from section 3
  - `metaTail`: " · server · move N", the move only in menu mode
- **`ExerciseContextComponent`:** render `kz-stone-dot` (small, sign 1), the black label, "vs", `kz-stone-dot` (small, sign −1), then white label + tail in the truncating span, with the hidden "Black: " / "White: " prefixes.
