import { Component, computed, input } from '@angular/core';

export type SessionTrackNodeState = 'done' | 'current' | 'ahead';

/**
 * SessionSegments (handoff v6-1-kaizen-app-layout section 1/7): one 4px bar
 * per exercise/step, used on the Games Daily practice card, Daily Practice
 * Home's status card, inside the exercise (via ExerciseContextComponent) and
 * on Practice Complete.
 */
@Component({
  selector: 'kz-session-track',
  templateUrl: './session-track.component.html',
  styleUrl: './session-track.component.scss',
})
export class SessionTrackComponent {
  readonly total = input.required<number>();
  /** 1-indexed position of the next/current node. Pass a value greater than total (e.g. total + 1) once every node is done — Practice Complete's fully-filled track. */
  readonly current = input.required<number>();
  /** Optional trailing text (Home's "3 exercises" / "1 of 3 done" — section 4). Omitted where the surrounding screen shows its own text instead (the Games button, Practice Complete). */
  readonly label = input<string | null>(null);
  /** The exercise header (handoff v6-1-kaizen-app-layout section 4) gives its current node its own ink color, distinct from the done/ahead ones the Games and Home cards use — those two never set this. */
  readonly highlightCurrent = input(false);
  /** Exercise header only: the current node renders as done (not ink) once that exercise's own line is complete, even though `current` hasn't advanced past it yet. */
  readonly currentComplete = input(false);

  readonly nodes = computed<SessionTrackNodeState[]>(() => {
    const total = this.total();
    const current = this.current();
    const currentComplete = this.currentComplete();
    return Array.from({ length: total }, (_, i) => {
      const n = i + 1;
      if (n < current) return 'done';
      if (n === current) return currentComplete ? 'done' : 'current';
      return 'ahead';
    });
  });
}
