import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PracticeService } from '../../../data/practice.service';
import type { DailyPracticeSession } from '../../../data/practice.model';
import { SessionTrackComponent } from '../../../shared/session-track/session-track.component';
import { StreakLinkComponent } from '../../../shared/streak-link/streak-link.component';

type Screen = 'loading' | 'ready' | 'error';

/**
 * Games' "Daily practice" card: streak, a done checkmark, status line,
 * segments and a Start/Continue/Practice again button. Starts today's
 * session eagerly so it always has a real exercise count to show —
 * PracticeService.startTodaySession() is idempotent, so this is a no-op if
 * DailyPracticeHomeComponent already triggered it. Fetches the streak
 * itself, the same self-contained pattern StreakChipComponent used to use,
 * since the streak now lives on the card rather than beside the Games title.
 *
 * By product decision (not the original handoff, which sent this button to
 * Daily Practice Home): the button jumps straight into today's exercises,
 * while the "Daily practice" title is the link to Daily Practice Home.
 */
@Component({
  selector: 'kz-daily-practice-card',
  imports: [RouterLink, SessionTrackComponent, StreakLinkComponent],
  templateUrl: './daily-practice-card.component.html',
  styleUrl: './daily-practice-card.component.scss',
})
export class DailyPracticeCardComponent {
  private readonly practice = inject(PracticeService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  readonly screen = signal<Screen>('loading');
  private readonly session = signal<DailyPracticeSession | null>(null);
  readonly currentStreak = signal(0);

  readonly totalCount = computed(() => this.session()?.exercises.length ?? 0);
  readonly completedCount = computed(() => this.session()?.exercises.filter((e) => e.completed).length ?? 0);
  readonly isComplete = computed(() => this.session()?.completed === true);
  readonly hasStarted = computed(() => this.completedCount() > 0);
  /** Hidden entirely when no game has a mistake to practise — section 2 "Card hidden". */
  readonly isEmpty = computed(() => this.totalCount() === 0);

  readonly statusLine = computed(() => {
    if (this.isComplete()) return "Today's practice is complete.";
    const total = this.totalCount();
    const completed = this.completedCount();
    if (completed > 0) return `${completed} of ${total} solved`;
    return `${total} exercise${total === 1 ? '' : 's'}`;
  });

  readonly primaryLabel = computed(() => {
    if (this.isComplete()) return 'Practice again';
    return this.hasStarted() ? 'Continue practice' : 'Start practice';
  });

  /** 1-indexed position fed to SessionTrack: the next unsolved exercise, or past the end once the session is complete (every node filled). */
  readonly trackCurrent = computed(() => (this.isComplete() ? this.totalCount() + 1 : this.completedCount() + 1));

  constructor() {
    this.load();

    // Telegram can suspend this page's JS mid-request and resume it later
    // without Angular recreating this component, so a stuck 'loading'
    // (dropped request) or a stale completed count needs a fresh load() on
    // resume, not just at construction.
    const onVisible = () => {
      if (document.visibilityState === 'visible') this.refresh();
    };
    document.addEventListener('visibilitychange', onVisible);
    this.destroyRef.onDestroy(() => document.removeEventListener('visibilitychange', onVisible));
  }

  /** The 'error' state's own retry — this card has no other way to recover (it sits on Games, not inside Daily Practice Home's own retry() flow), so a failed load must not just silently vanish. */
  retry(): void {
    this.load();
  }

  /** The primary button: straight into today's exercises, not Daily Practice Home — "Practice again" once complete replays today's session, the same review flow Daily Practice Home's own "↻ Review exercises" uses. */
  goToExercises(): void {
    const session = this.session();
    if (!session) return;
    if (this.isComplete()) {
      this.router.navigate(['/practice/session', session.id], { queryParams: { review: '1' } });
    } else {
      this.router.navigate(['/practice/session', session.id]);
    }
  }

  private load(): void {
    this.screen.set('loading');
    this.fetch();
  }

  /** Re-fetches without first blanking the card to 'loading' — a visibilitychange-triggered refetch while the card already shows today's progress must not flash a skeleton over it. */
  private refresh(): void {
    this.fetch();
  }

  private fetch(): void {
    this.practice.startTodaySession().subscribe({
      next: (session) => {
        this.session.set(session);
        this.screen.set('ready');
      },
      error: () => {
        if (this.screen() !== 'ready') this.screen.set('error');
      },
    });
    this.practice.getStreak().subscribe({
      next: (streak) => this.currentStreak.set(streak.currentStreak),
      error: (err) => console.error('Failed to load streak', err),
    });
  }
}
