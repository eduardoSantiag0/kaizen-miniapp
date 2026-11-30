import { Component, computed, input, output } from '@angular/core';
import { StoneDotComponent } from '../../../shared/stone-dot/stone-dot.component';
import { SessionTrackComponent } from '../../../shared/session-track/session-track.component';

@Component({
  selector: 'kz-exercise-context',
  imports: [StoneDotComponent, SessionTrackComponent],
  templateUrl: './exercise-context.component.html',
  styleUrl: './exercise-context.component.scss',
})
export class ExerciseContextComponent {
  readonly turnText = input.required<string>();
  readonly turnSign = input<1 | -1 | null>(null);
  readonly metaText = input.required<string>();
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
  readonly back = output<void>();

  readonly moveLabel = computed(() => `Move ${Math.min(this.step(), this.totalSteps())} of ${this.totalSteps()}`);
}
