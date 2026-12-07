import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { DailyPracticeCardComponent } from './daily-practice-card.component';
import { PracticeService } from '../../../data/practice.service';
import type { DailyPracticeSession, PracticeExerciseRef } from '../../../data/practice.model';

function exerciseRef(overrides: Partial<PracticeExerciseRef> & Pick<PracticeExerciseRef, 'id' | 'gameId' | 'phase'>): PracticeExerciseRef {
  return {
    completed: false,
    origin: 'personal',
    sgf: '(;FF[4]SZ[19])',
    opponentName: 'kitsune77',
    opponentRank: '4k',
    boardSize: 19,
    userSign: 1,
    moveNumber: 75,
    topVariants: 3,
    requiredDepth: 4,
    ...overrides,
  };
}

class StubPracticeService extends PracticeService {
  session: DailyPracticeSession = { id: 's1', kind: 'daily', date: '2026-01-01', exercises: [], completed: false };
  currentStreak = 0;
  startTodaySessionCalls = 0;
  startTodaySessionError = false;

  override getTodaySession() {
    return of(this.session);
  }

  override startTodaySession() {
    this.startTodaySessionCalls++;
    return this.startTodaySessionError ? throwError(() => new Error('network error')) : of(this.session);
  }

  override startNewRound() {
    return of(this.session);
  }

  override startRandomPractice() {
    return of(this.session);
  }

  override listSessions() {
    return of({ sessions: [], nextPage: null });
  }

  override getSession() {
    return of(this.session);
  }

  override recordResult() {
    return of(undefined);
  }

  override getPreferences() {
    return of({ topVariants: 3, continuationDepth: 4, exerciseSource: 'own' as const, exerciseCount: 5 });
  }

  override setPreferences() {
    return of(undefined);
  }

  override getStreak() {
    return of({ currentStreak: this.currentStreak, last7Days: [false, false, false, false, false, false, false] });
  }

  override deleteSession() {
    return of(undefined);
  }
}

describe('DailyPracticeCardComponent', () => {
  let fixture: ComponentFixture<DailyPracticeCardComponent>;
  let stub: StubPracticeService;

  function create(): ComponentFixture<DailyPracticeCardComponent> {
    TestBed.configureTestingModule({
      imports: [DailyPracticeCardComponent],
      providers: [provideRouter([]), { provide: PracticeService, useClass: StubPracticeService }],
    });
    stub = TestBed.inject(PracticeService) as unknown as StubPracticeService;
    fixture = TestBed.createComponent(DailyPracticeCardComponent);
    return fixture;
  }

  it('renders nothing when no game has a mistake to practise', () => {
    create().detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
  });

  it('shows Start practice with the available count when nothing has been attempted yet', () => {
    stub = new StubPracticeService();
    stub.session = {
      id: 's1',
      kind: 'daily',
      date: '2026-01-01',
      completed: false,
      exercises: [
        exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' }),
        exerciseRef({ id: 'e2', gameId: 'g1', phase: 'middlegame' }),
      ],
    };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    expect(fixture.nativeElement.textContent).toContain('2 exercises');
    expect(fixture.nativeElement.textContent).toContain('Start practice');
  });

  it('shows Continue practice with progress once at least one exercise is done', () => {
    stub = new StubPracticeService();
    stub.session = {
      id: 's1',
      kind: 'daily',
      date: '2026-01-01',
      completed: false,
      exercises: [
        exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening', completed: true }),
        exerciseRef({ id: 'e2', gameId: 'g1', phase: 'middlegame' }),
      ],
    };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    expect(fixture.nativeElement.textContent).toContain('1 of 2 solved');
    expect(fixture.nativeElement.textContent).toContain('Continue practice');
  });

  it('shows Practice again and the done checkmark once every exercise is done', () => {
    stub = new StubPracticeService();
    stub.session = {
      id: 's1',
      kind: 'daily',
      date: '2026-01-01',
      completed: true,
      exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening', completed: true })],
    };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    expect(fixture.nativeElement.textContent).toContain("Today's practice is complete.");
    expect(fixture.nativeElement.textContent).toContain('Practice again');
    expect(fixture.nativeElement.querySelector('.kz-practice-card-check')).not.toBeNull();
  });

  it('shows the streak link when positive', () => {
    stub = new StubPracticeService();
    stub.currentStreak = 4;
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    expect(fixture.nativeElement.querySelector('kz-streak-link')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('4-day streak');
  });

  it('still shows the streak link at 0 — a 0-day streak is still a working entry point into PracticeComplete', () => {
    stub = new StubPracticeService();
    stub.currentStreak = 0;
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    expect(fixture.nativeElement.querySelector('kz-streak-link')).not.toBeNull();
    expect(fixture.nativeElement.textContent).toContain('0-day streak');
  });

  it('the "Daily practice" title is plain text, not its own link — the stretched card link already covers it (no duplicate tab stop)', () => {
    stub = new StubPracticeService();
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    const title = fixture.nativeElement.querySelector('.kz-practice-card-title');
    expect(title.tagName.toLowerCase()).not.toBe('a');
  });

  it('tapping anywhere on the card other than the streak link or the primary button opens Daily Practice Home', () => {
    stub = new StubPracticeService();
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    const stretched = fixture.nativeElement.querySelector('.kz-practice-card-link') as HTMLAnchorElement;
    expect(stretched.getAttribute('ng-reflect-router-link') ?? stretched.getAttribute('href')).toContain('/practice');
  });

  it('the primary button jumps straight into today\'s exercises', () => {
    stub = new StubPracticeService();
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    (fixture.nativeElement.querySelector('.kz-practice-card-action') as HTMLButtonElement).click();
    expect(router.navigate).toHaveBeenCalledWith(['/practice/session', 's1']);
  });

  it('"Practice again" once complete replays today\'s session instead of starting a new one', () => {
    stub = new StubPracticeService();
    stub.session = {
      id: 's1',
      kind: 'daily',
      date: '2026-01-01',
      completed: true,
      exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening', completed: true })],
    };
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    const router = TestBed.inject(Router);
    spyOn(router, 'navigate');
    (fixture.nativeElement.querySelector('.kz-practice-card-action') as HTMLButtonElement).click();
    expect(router.navigate).toHaveBeenCalledWith(['/practice/session', 's1'], { queryParams: { review: '1' } });
  });

  it('shows a retry affordance instead of silently vanishing when the session fails to load', () => {
    stub = new StubPracticeService();
    stub.startTodaySessionError = true;
    TestBed.overrideProvider(PracticeService, { useValue: stub });
    create().detectChanges();

    const retryButton = fixture.nativeElement.querySelector('.kz-practice-card-error') as HTMLButtonElement;
    expect(retryButton).not.toBeNull();

    stub.startTodaySessionError = false;
    stub.session = { id: 's1', kind: 'daily', date: '2026-01-01', completed: false, exercises: [exerciseRef({ id: 'e1', gameId: 'g1', phase: 'opening' })] };
    retryButton.click();
    fixture.detectChanges();

    expect(stub.startTodaySessionCalls).toBe(2);
    expect(fixture.nativeElement.querySelector('.kz-practice-card-error')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('1 exercise');
  });
});
