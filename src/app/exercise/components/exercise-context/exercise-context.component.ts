import { Component, computed, input, output } from '@angular/core';
import { StoneDotComponent } from '../../../shared/stone-dot/stone-dot.component';
import { SessionTrackComponent } from '../../../shared/session-track/session-track.component';
import type { GamePhase } from '../../../data/game-history.model';

/** One phase button's raw state, as the owning page derives it from its loaded exercise collection (handoff v6-2-kaizen-phase-picker). */
export interface ExercisePhaseOption {
  phase: GamePhase;
  /** False when this phase's SGF is missing or didn't parse into a usable exercise — greyed out and not pickable. */
  available: boolean;
  /** The real game's move number this phase's exercise starts from, for the accessible name ("Opening, move 21") — null when not known (handoff section 3/4). */
  moveNumber: number | null;
}

/** One phase button's already-resolved display state, ready for the template — keeps every state/aria rule (handoff section 2/4) out of the HTML. */
interface PhaseButtonView {
  phase: GamePhase;
  label: string;
  selected: boolean;
  disabled: boolean;
  ariaLabel: string;
  tabIndex: number;
}

const PHASE_LABELS: Record<GamePhase, string> = {
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
};

@Component({
  selector: 'kz-exercise-context',
  imports: [StoneDotComponent, SessionTrackComponent],
  templateUrl: './exercise-context.component.html',
  styleUrl: './exercise-context.component.scss',
})
export class ExerciseContextComponent {
  readonly turnText = input.required<string>();
  readonly turnSign = input<1 | -1 | null>(null);
  /** The players line's Black name (already falls back to "Black" when the game has none) — '' hides the whole line, e.g. while loading (handoff v6-3-kaizen-player-stones). */
  readonly blackLabel = input.required<string>();
  /** Falls back to "White" when the game has no White name. */
  readonly whiteLabel = input.required<string>();
  /** " · server · move N" appended after whiteLabel, inside its own truncating span — '' when neither applies. */
  readonly metaTail = input('');
  readonly step = input.required<number>();
  readonly totalSteps = input.required<number>();
  /** Shows the turn row's "Move k of s" text — in both modes (handoff v6-1-kaizen-app-layout section 4), unlike the segments row below. */
  readonly showProgress = input(true);
  /** SessionSegments: one bar per exercise in the session, not per move in the line — null/false in menu mode, which has no session (handoff section 4). */
  readonly showSegments = input(false);
  readonly segmentsTotal = input<number | null>(null);
  readonly segmentsCurrent = input<number | null>(null);
  readonly segmentsCurrentComplete = input(false);
  /** An explicit, in-page way back — Telegram's own BackButton isn't visible outside a real Telegram client. */
  readonly showBack = input(false);
  /** Where the back link goes, e.g. "Games" or "Daily practice" (handoff v6-1-kaizen-app-layout section 4). */
  readonly backLabel = input('Games');
  /** The session position's visible Mono text, e.g. "3 / 10" — null in menu mode, which has no session. */
  readonly countLabel = input<string | null>(null);
  /** The session position's full accessible text, e.g. "Exercise 3 of 10" — falls back to countLabel when not given. */
  readonly countAriaLabel = input<string | null>(null);
  /** Menu mode only (handoff v6-2-kaizen-phase-picker): the game-phase picker, rendered in the back row in place of countLabel. null in Daily/Random practice, which keep the count instead. */
  readonly phaseOptions = input<ExercisePhaseOption[] | null>(null);
  readonly selectedPhase = input<GamePhase | null>(null);
  readonly phaseChange = output<GamePhase>();
  readonly back = output<void>();

  readonly moveLabel = computed(() => `Move ${Math.min(this.step(), this.totalSteps())} of ${this.totalSteps()}`);

  readonly phaseButtons = computed<PhaseButtonView[]>(() => {
    const options = this.phaseOptions();
    if (!options) return [];
    const selected = this.selectedPhase();
    return options.map((option) => {
      const label = PHASE_LABELS[option.phase];
      return {
        phase: option.phase,
        label,
        selected: option.available && option.phase === selected,
        disabled: !option.available,
        ariaLabel: option.available
          ? option.moveNumber !== null
            ? `${label}, move ${option.moveNumber}`
            : label
          : `${label}: no big mistake in this phase`,
        tabIndex: option.phase === selected ? 0 : -1,
      };
    });
  });

  selectPhase(phase: GamePhase): void {
    if (phase === this.selectedPhase()) return;
    this.phaseChange.emit(phase);
  }

  /** Standard radiogroup arrow-key behaviour: left/right moves to the next available phase (wrapping, skipping unavailable ones) and selects it — the handoff's "standard radio-group pattern" (section 4). Reads sibling buttons straight from the DOM, in their fixed PHASE_ORDER order, rather than re-deriving the same order from phaseButtons(). */
  onPhaseKeydown(event: KeyboardEvent): void {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const current = event.currentTarget as HTMLButtonElement;
    const buttons = Array.from(current.parentElement?.querySelectorAll<HTMLButtonElement>('button[role="radio"]') ?? []);
    if (buttons.length < 2) return;

    const currentIndex = buttons.indexOf(current);
    if (currentIndex === -1) return;
    event.preventDefault();

    const delta = event.key === 'ArrowRight' ? 1 : -1;
    for (let step = 1; step <= buttons.length; step++) {
      const candidate = buttons[(currentIndex + delta * step + buttons.length) % buttons.length];
      if (candidate.disabled) continue;
      candidate.focus();
      this.selectPhase(candidate.dataset['phase'] as GamePhase);
      return;
    }
  }
}
