import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, defer, map, of, throwError } from 'rxjs';
import type { Vertex } from '@sabaki/shudan';
import GoBoard from '@sabaki/go-board';
import { GameHistoryService } from '../data/game-history.service';
import type { GamePhase } from '../data/game-history.model';
import { SgfParserService } from '../sgf/sgf-parser.service';
import { TelegramService } from '../core/telegram.service';
import { ExerciseContextComponent, type ExercisePhaseOption } from './components/exercise-context/exercise-context.component';
import { GobanViewComponent } from './components/goban-view/goban-view.component';
import { ExerciseToolsComponent } from './components/exercise-tools/exercise-tools.component';
import { KaizenMessageComponent } from './components/kaizen-message/kaizen-message.component';
import { ExerciseActionsComponent } from './components/exercise-actions/exercise-actions.component';
import { LineCompleteActionsComponent } from './components/line-complete-actions/line-complete-actions.component';
import { SeigaihaFillComponent } from '../shared/seigaiha-fill/seigaiha-fill.component';
import { PaperBackgroundComponent } from '../shared/paper-background/paper-background.component';
import { actionsFor, actionsForScreen, messageFor, messageForScreen, turnLineText } from './exercise-copy';
import { UnreadableExerciseError, type ExerciseTree } from './exercise-tree';
import { PHASE_ORDER, loadExerciseCollection, loadExerciseFromSgf, type LoadedExercise } from './exercise-source';
import {
  canUndo,
  exerciseProgress,
  goDeeper,
  hasMoreToGoDeeper,
  initExerciseState,
  playOpponentReply,
  playVertex,
  resetExercise,
  resumeExerciseState,
  toggleHint,
  toggleZoom,
  undo,
  type ExerciseProgress,
  type ExerciseState,
} from './exercise-state';
import { UnreadableSgfError } from '../sgf/sgf-parser.service';

const OPPONENT_REPLY_DELAY_MS = 900;

export type ExercisePageMode = 'menu' | 'daily';

@Component({
  selector: 'kz-exercise-page',
  imports: [
    ExerciseContextComponent,
    GobanViewComponent,
    ExerciseToolsComponent,
    KaizenMessageComponent,
    ExerciseActionsComponent,
    LineCompleteActionsComponent,
    SeigaihaFillComponent,
    PaperBackgroundComponent,
  ],
  templateUrl: './exercise-page.component.html',
  styleUrl: './exercise-page.component.scss',
})
export class ExercisePageComponent {
  private readonly gameHistory = inject(GameHistoryService);
  private readonly sgfParser = inject(SgfParserService);
  private readonly telegram = inject(TelegramService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);

  /**
   * Which game to load. A future /practice session wrapper drives several
   * exercises through one ExercisePage by rebinding this per exercise,
   * instead of this component owning a fixed id itself.
   */
  readonly gameId = input('mock-game');

  /**
   * 'daily' reuses this whole screen for one Daily Practice exercise
   * (handoff section 6/11) instead of walking gameId's own 3-phase
   * collection: a session wrapper drives several different games' exercises
   * through this one component by rebinding gameId/phase per exercise.
   *
   * Read through `modeOn` everywhere below, never bare: `withComponentInputBinding`
   * (app.config.ts) overwrites every input that has no matching route param/data/query-param
   * to `undefined` for a *routed* instantiation — exactly what `/game/:gameId` is — discarding
   * this input's own declared default.
   */
  readonly mode = input<ExercisePageMode>('menu');
  private readonly modeOn = computed<ExercisePageMode>(() => this.mode() ?? 'menu');
  /** Daily mode only: which single phase to load — skips the menu-mode "try all 3 phases" heuristic entirely, since the session already knows. */
  readonly phase = input<GamePhase | null>(null);
  /** Daily mode only: this exercise's own SGF, already resolved by the session wrapper (PracticeExerciseRef.sgf) — personal or dataset alike, same shape either way. Menu mode fetches its own SGF instead, via gameId/GameHistoryService. */
  readonly sgf = input<string | null>(null);
  /** Daily mode only: Continuation Depth (M) preference, the starting point before any "Go deeper" taps — handoff section 5/7. Ignored in menu mode. */
  readonly depth = input(4);
  private readonly depthOn = computed(() => this.depth() ?? 4);
  /** Daily mode only: Accepted first moves (Top Variants, N) preference — handoff section 5/7. Clamps the loaded exercise to KataGo's first N first-move candidates (already ranked best-first). null (menu mode) leaves every stored variant accepted. */
  readonly topVariants = input<number | null>(null);
  /** Daily mode only: precomputed "Exercise k of n" position text, for the count badge's aria-label — the session wrapper owns session-position arithmetic, this component only displays it. */
  readonly sessionLabel = input<string | null>(null);
  /** Daily mode only: precomputed "k / n" position text, for the count badge's visible Mono text (handoff v6-1-kaizen-app-layout section 4). */
  readonly sessionPosition = input<string | null>(null);
  /** Daily mode only: the SessionSegments row above the board — one bar per exercise in the session, not per move in the current line. Menu mode has no segments (handoff section 4). */
  readonly segmentsTotal = input<number | null>(null);
  readonly segmentsCurrent = input<number | null>(null);
  readonly segmentsCurrentComplete = input(false);
  /** Daily mode only: whether this is the last exercise in the session — swaps LineCompleteActions' primary label to "Finish practice" (handoff section 6). The session wrapper owns session-position arithmetic, same as sessionLabel. */
  readonly isLastExercise = input(false);
  /** Daily mode only: resumes the exercise at this saved position instead of starting fresh — handoff v4-3-kaizen-daily-practice section 9. null starts fresh (new exercise, or no saved progress yet). */
  readonly progress = input<ExerciseProgress | null>(null);

  /** Fires whenever the 'done' phase's primary action is clicked, whether it advanced to the next exercise or went back to games — a future session wrapper can observe this without owning the behavior itself. */
  readonly doneSecondaryAction = output<void>();
  /** Daily mode: fires the first time this exercise reaches 'done' (not again on a later Go deeper re-completion) — the session wrapper records this via PracticeService. */
  readonly exerciseSolved = output<void>();
  /** Daily mode: fires when LineCompleteActions' primary button ("Next exercise"/"Finish practice") is tapped. */
  readonly dailyNext = output<void>();
  /** Daily mode: fires after every confirmed move, Try another line and Go deeper — the session wrapper saves this in the browser. */
  readonly practiceExerciseId = input<string | null>(null);
  readonly progressChanged = output<ExerciseProgress>();

  /**
   * Every phase of this game that produced a usable exercise (chronological:
   * opening, middlegame, endgame — see loadExerciseCollection), and which one
   * is currently showing. "Next exercise" steps forward through this; there's
   * no backend field saying which phases exist, so this is derived per game,
   * not driven by an external input. Menu mode only — daily mode uses
   * dailyExercise below instead.
   */
  private readonly collection = signal<LoadedExercise[]>([]);
  private readonly collectionIndex = signal(0);
  private readonly dailyExercise = signal<LoadedExercise | null>(null);
  private readonly exercise = computed<LoadedExercise | null>(() =>
    this.modeOn() === 'daily' ? this.dailyExercise() : this.collection()[this.collectionIndex()] ?? null,
  );
  readonly hasNext = computed(() => this.collectionIndex() < this.collection().length - 1);
  /** Label for the 'done' phase's primary action — swaps automatically, no external override needed. Menu mode only. */
  readonly correctSecondaryLabel = computed(() => (this.hasNext() ? 'Next exercise' : 'Back to games'));

  /**
   * The phase picker (handoff v6-2-kaizen-phase-picker): every phase in
   * PHASE_ORDER, flagged available when loadExerciseCollection actually kept
   * it. null while the collection hasn't loaded yet (or failed to) — hides
   * the picker on the loading/error screens — and in daily mode, which has
   * no collection to pick a phase from.
   */
  readonly phaseOptions = computed<ExercisePhaseOption[] | null>(() => {
    if (this.modeOn() !== 'menu') return null;
    const collection = this.collection();
    if (!collection.length) return null;
    return PHASE_ORDER.map((phase) => {
      const found = collection.find((ex) => ex.phase === phase);
      return { phase, available: !!found, moveNumber: found?.line.moveNumber ?? null };
    });
  });
  readonly selectedPhase = computed<GamePhase | null>(() => this.exercise()?.phase ?? null);
  /**
   * In-memory only, per the active gameId — switching phases via the picker
   * saves the phase being left so coming back to it resumes rather than
   * restarts; a fresh loadGame() (new game, or a session wrapper rebinding
   * gameId) clears it, and nothing here survives navigating away from the
   * page. Keyed by collectionIndex, not GamePhase, since that's already the
   * collection's own stable per-exercise identity.
   */
  private readonly phaseMemory = new Map<number, { state: ExerciseState; currentDepth: number; deepening: boolean }>();

  /** Menu mode has no Continuation Depth preference — this is the base currentDepth loadGame()/onReset() fall back to there, chosen so `1 + 9 = 10` matches the old flat-10 reveal exactly before any Go deeper tap. */
  private static readonly MENU_INITIAL_DEPTH = 9;
  /** Continuation Depth as it currently stands for this exercise — starts at `depth()` (daily) or MENU_INITIAL_DEPTH (menu), rises by Go deeper taps, resets on Try another line/Reset. */
  private readonly currentDepth = signal(4);
  /** The maxPlies argument playVertex/goDeeper expect (handoff section 7: `plies = min(1 + M, available)`) — shared by both modes now that currentDepth is seeded per-mode. */
  private readonly effectiveMaxPlies = computed(() => 1 + this.currentDepth());
  /** Go deeper jumps straight to the end of the line in one tap rather than +2 increments — 10 so `1 + 10 = 11` matches exercise-tree.ts's MAX_PLIES, the hard ceiling on any stored variant, so this always reveals everything available regardless of where currentDepth started. */
  private static readonly GO_DEEPER_TARGET_DEPTH = 10;
  /** Drives the completion row's "Go deeper" disabled state — shown but disabled once KataGo's stored analysis is exhausted (handoff section 6), never hidden. */
  readonly canGoDeeper = computed(() => {
    const line = this.line();
    return !!line && hasMoreToGoDeeper(this.state(), line, 1 + ExercisePageComponent.GO_DEEPER_TARGET_DEPTH);
  });

  private solvedEmitted = false;
  private deepening = false;
  readonly state = signal<ExerciseState>({
    screen: 'loading',
    phase: 'play',
    board: GoBoard.fromDimensions(19),
    selectedVariant: null,
    step: 1,
    totalSteps: 0,
    illegal: null,
    lastMove: null,
    wrongMove: null,
    hintOn: false,
    zoomedIn: false,
    turnSign: 1,
  });

  readonly line = computed(() => this.exercise()?.line ?? null);
  /**
   * The players line's Black name (handoff v6-3-kaizen-player-stones section
   * 5) — '' only when there's no exercise at all yet (loading/error), which
   * ExerciseContext reads as "hide the whole players line." Once an exercise
   * exists, falls back to the colour's own name instead of staying blank, so
   * its stone always has something next to it (section 3).
   */
  readonly blackLabel = computed(() => this.exercise()?.blackLabel || (this.exercise() ? 'Black' : ''));
  /** Falls back to "White" the same way blackLabel falls back to "Black". */
  readonly whiteLabel = computed(() => this.exercise()?.whiteLabel || (this.exercise() ? 'White' : ''));
  /** " · server · move N", appended after whiteLabel inside its own truncating span — the move only in menu mode, when known (handoff v6-2-kaizen-phase-picker section 3). */
  readonly metaTail = computed(() => {
    const exercise = this.exercise();
    if (!exercise) return '';
    const server = exercise.server ? ` · ${exercise.server}` : '';
    const moveNumber = exercise.line.moveNumber;
    const move = this.modeOn() === 'menu' && moveNumber !== null ? ` · move ${moveNumber}` : '';
    return `${server}${move}`;
  });

  /** Where the in-page back link goes, by name (handoff v6-1-kaizen-app-layout section 4) — the actual navigation is still backToGames(). */
  readonly backLabel = computed(() => (this.modeOn() === 'daily' ? 'Daily practice' : 'Games'));

  readonly message = computed(() => {
    const line = this.line();
    // messageForScreen/actionsForScreen only return null for 'ready', and line is only ever
    // null before a 'ready' state exists (see loadGame), so the fallbacks below never run.
    const isFinalExercise = this.modeOn() === 'daily' ? false : !this.hasNext();
    return line ? messageFor(this.state(), line, isFinalExercise) : messageForScreen(this.state().screen)!;
  });

  readonly actions = computed(() => {
    const line = this.line();
    return line ? actionsFor(this.state()) : actionsForScreen(this.state().screen)!;
  });

  /**
   * The in-page back button in ExerciseContext (handoff v6-1-kaizen-app-layout
   * section 4) — a second, always-visible way back alongside Telegram's own
   * BackButton (still shown and wired to backToGames() — removing it would
   * leave the device/Telegram back gesture with nothing to intercept, closing
   * the whole Mini App instead of navigating back a screen). Hidden wherever
   * the bottom action area already offers its own "Back to games" button (the
   * sgfError screen, and menu mode's 'done' with no more exercises in this
   * game) — otherwise the player would see two in-page ways back at once.
   */
  readonly showContextBack = computed(() => {
    const kind = this.actions().kind;
    if (kind === 'backToGames') return false;
    if (this.modeOn() !== 'daily' && kind === 'correct' && !this.hasNext()) return false;
    return true;
  });

  /** Menu mode has no segments — there's no session to show progress through (handoff v6-1-kaizen-app-layout section 4). */
  readonly showSegments = computed(() => this.modeOn() === 'daily' && this.state().screen === 'ready');

  readonly canUndoState = computed(() => this.line() !== null && canUndo(this.state()));

  /** Progressive disclosure: once the line is done, the Tools row hands off entirely to ExerciseActions — kept visible for 'wrong' (Undo/Reset/Hint/Zoom still matter there). */
  readonly showTools = computed(() => this.state().screen === 'ready' && this.state().phase !== 'done');

  /**
   * Drives KaizenMessage's localized "Correct!" badge/glow (replacing the old
   * screen-wide SuccessVignette). A plain boolean is enough: it's only ever
   * true while phase === 'done', and every path back into 'done' passes
   * through 'play' first (Reset or Undo), so the badge's @if in the template
   * naturally remounts — and replays its entrance animation — on every fresh
   * completion without needing a bump-counter.
   */
  readonly celebrate = computed(() => this.state().phase === 'done');

  readonly turnText = computed(() => {
    const line = this.line();
    return line ? turnLineText(this.state(), line) : this.state().screen === 'loading' ? 'Loading game' : 'Game unavailable';
  });

  readonly turnSign = computed(() => (this.state().phase === 'done' ? null : this.state().turnSign));

  readonly zoomDisabled = computed(() => (this.line()?.boardSize ?? 19) <= 13);

  private replyTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.telegram.disableVerticalSwipes();

    // Telegram's own BackButton stays shown and wired to backToGames() — without it,
    // the device/Telegram-level back gesture has nothing to intercept and falls through
    // to closing the whole Mini App instead of navigating back a screen. The in-page
    // back row (showContextBack) is a second, visible way back for platforms without
    // Telegram's own chrome, not a replacement for this one.
    this.telegram.showBackButton(this.backToGames);

    this.destroyRef.onDestroy(() => {
      clearTimeout(this.replyTimer);
      this.telegram.hideBackButton(this.backToGames);
      this.telegram.enableVerticalSwipes();
    });

    // Reruns whenever gameId (or, in daily mode, phase/sgf) changes, so a
    // session wrapper can drive several exercises through this component by
    // rebinding the inputs.
    effect(() => {
      const gameId = this.gameId();
      const phase = this.phase();
      const sgf = this.sgf();
      this.practiceExerciseId();
      untracked(() => this.loadGame(gameId, phase, sgf));
    });

  }

  private emitProgress(state: ExerciseState): void {
    if (this.modeOn() !== 'daily') return;
    const progress = exerciseProgress(state, this.currentDepth(), this.deepening);
    if (progress) this.progressChanged.emit(progress);
  }

  /**
   * The only thing that differs between menu and daily mode is how the
   * exercise(s) get loaded — menu mode fetches a GameHistoryDto by gameId and
   * tries each of its 3 phases, daily mode already has its one exercise's own
   * SGF in hand. Both converge on the exact same Observable shape
   * (LoadedExercise | LoadedExercise[]) and the exact same single subscribe
   * below, which is the one place that turns a loaded exercise into
   * execution state — there is no second, parallel execution path for daily
   * mode once the data is in hand.
   */
  private loadGame(gameId: string, phase: GamePhase | null, sgf: string | null): void {
    this.state.update((s) => ({ ...s, screen: 'loading' }));
    clearTimeout(this.replyTimer);
    this.solvedEmitted = false;
    // A fresh load (new gameId, or a session wrapper rebinding phase/sgf) starts
    // a new phase-memory lifetime — stale saved positions from whatever this
    // component last showed must not leak into it. Also hides the phase picker
    // (phaseOptions) until the new collection is in, per the handoff.
    this.collection.set([]);
    this.collectionIndex.set(0);
    this.phaseMemory.clear();
    // Read the saved position only when opening the exercise.
    const progress = untracked(() => this.progress());
    const isDaily = this.modeOn() === 'daily';
    this.deepening = progress?.deepening ?? false;
    this.currentDepth.set(
      progress?.currentDepth ??
        untracked(() => (isDaily ? this.depthOn() : ExercisePageComponent.MENU_INITIAL_DEPTH)),
    );
    const loaded$: Observable<LoadedExercise | LoadedExercise[]> = isDaily
      ? this.loadDailyExercise(phase, sgf)
      : this.gameHistory.getGameHistory(gameId).pipe(map((dto) => loadExerciseCollection(dto, this.sgfParser)));

    loaded$.subscribe({
      next: (result) => {
        if (isDaily) {
          const exercise = result as LoadedExercise;
          const topVariants = this.topVariants();
          if (topVariants !== null) {
            exercise.line = { ...exercise.line, variants: exercise.line.variants.slice(0, Math.max(1, topVariants)) };
          }
          this.dailyExercise.set(exercise);
          const restored = progress
            ? resumeExerciseState(exercise.line, progress, 1 + this.currentDepth())
            : initExerciseState(exercise.line);
          this.state.set(restored);
          if (restored.phase === 'reply') this.scheduleOpponentReply(exercise.line);
          if (restored.phase === 'done') this.emitSolvedOnce();
        } else {
          const collection = result as LoadedExercise[];
          this.collection.set(collection);
          this.collectionIndex.set(0);
          this.state.set(initExerciseState(collection[0].line));
        }
      },
      error: (error) => {
        if (error instanceof UnreadableSgfError || error instanceof UnreadableExerciseError) {
          // Deterministic, not transient — this exact gameId/phase will never parse, so
          // "Try again" will fail identically every time. Logged so a stuck exercise is
          // diagnosable instead of a silent dead end (handoff v5-1: the Daily Practice flow).
          console.error(`Exercise unreadable for game ${gameId} (${phase ?? 'menu mode'}):`, error);
          this.state.update((s) => ({ ...s, screen: 'sgfError' }));
        } else {
          console.error(`Failed to load game ${gameId}`, error);
          this.state.update((s) => ({ ...s, screen: 'error' }));
        }
      },
    });
  }

  /** defer: loadExerciseFromSgf can throw synchronously (unparsable/unbranchable SGF) — defer's factory catches that and turns it into this Observable's own error notification, the same channel a failed HTTP fetch uses, so loadGame's single subscribe above never needs two different error-handling shapes. */
  private loadDailyExercise(phase: GamePhase | null, sgf: string | null): Observable<LoadedExercise> {
    if (!phase || !sgf) return throwError(() => new UnreadableExerciseError('Daily mode requires phase and sgf'));
    return defer(() => of(loadExerciseFromSgf(sgf, phase, this.sgfParser)));
  }

  /** Tapping a point plays it immediately — no preview/confirm step. */
  onVertexTap(vertex: Vertex): void {
    const line = this.line();
    const current = this.state();
    if (!line || current.screen !== 'ready') return;

    const next = playVertex(current, line, vertex, this.effectiveMaxPlies());
    if (next === current) return;
    this.state.set(next);
    if (next.phase === 'reply' || next.phase === 'done') this.emitProgress(next);
    this.afterMove(next, line);
  }

  /** General "undo my last move" recovery — replaces the old preview/Cancel step now that taps play instantly. Also what the 'wrong' phase's "Try again" action calls. */
  onUndo(): void {
    const line = this.line();
    if (!line) return;
    const previous = this.state();
    const next = undo(previous, line);
    this.state.set(next);
    if (previous.phase === 'play' && previous !== next) {
      if (next.selectedVariant === null) this.deepening = false;
      this.emitProgress(next);
    }
  }

  /** Menu mode's Reset tool, and daily mode's "Try another line" (handoff section 6: "goes back to the starting position with the depth reset to the setting") — both reset currentDepth to their own mode's base, undoing any Go deeper taps. */
  onReset(): void {
    const line = this.line();
    if (!line) return;
    this.currentDepth.set(this.modeOn() === 'daily' ? this.depthOn() : ExercisePageComponent.MENU_INITIAL_DEPTH);
    this.deepening = false;
    const next = resetExercise(line);
    this.state.set(next);
    this.emitProgress(next);
  }

  /** "Go deeper": jumps straight to the end of the already-chosen variant in one tap (handoff section 7's +2 increments, replaced per later feedback). No-op if canGoDeeper() was already false. Shared by both modes. */
  onGoDeeper(): void {
    const line = this.line();
    if (!line) return;

    const nextDepth = ExercisePageComponent.GO_DEEPER_TARGET_DEPTH;
    const next = goDeeper(this.state(), line, 1 + nextDepth);
    if (next === this.state()) return;

    this.deepening = true;
    this.currentDepth.set(nextDepth);
    this.state.set(next);
    this.emitProgress(next);
    if (next.phase === 'reply') this.scheduleOpponentReply(line);
  }

  /** Daily mode's LineCompleteActions primary button ("Next exercise"/"Finish practice") — the session wrapper owns what actually happens next. */
  onDailyNext(): void {
    this.dailyNext.emit();
  }

  /** The 'error' screen's primary action: re-fetches the same game instead of forcing a trip back to GamesPage first, matching GamesPage's own retry() for a transient load failure. */
  onRetryLoad(): void {
    this.loadGame(this.gameId(), this.phase(), this.sgf());
  }

  onHintToggle(): void {
    this.state.update((s) => toggleHint(s));
  }

  onZoomToggle(): void {
    this.state.update((s) => toggleZoom(s));
  }

  /** Back always goes one level up (handoff section 2): Games in menu mode, Daily Practice Home in daily mode. */
  readonly backToGames = (): void => {
    this.router.navigate([this.modeOn() === 'daily' ? '/practice' : '/']);
  };

  /**
   * The 'done' phase's secondary action: steps to the next exercise in this
   * game's collection while one remains (correctSecondaryLabel already reads
   * "Next exercise" in that case), otherwise falls back to "Back to games".
   * doneSecondaryAction fires either way, for a future session wrapper to observe.
   * Menu mode only — daily mode's equivalent is onDailyNext/dailyNext above.
   */
  onDoneSecondary(): void {
    this.doneSecondaryAction.emit();

    if (this.hasNext()) {
      this.rememberCurrentPhase();
      this.goToCollectionIndex(this.collectionIndex() + 1);
    } else {
      this.backToGames();
    }
  }

  /**
   * The phase picker's own output (handoff v6-2-kaizen-phase-picker section
   * 3): a no-op when the phase isn't in the collection (shouldn't happen —
   * ExerciseContext only offers available phases) or already selected.
   */
  onPhaseChange(phase: GamePhase): void {
    const targetIndex = this.collection().findIndex((ex) => ex.phase === phase);
    if (targetIndex === -1 || targetIndex === this.collectionIndex()) return;

    this.rememberCurrentPhase();
    this.goToCollectionIndex(targetIndex);
    this.telegram.selectionHaptic();
  }

  /** Saves the current phase's in-progress position into phaseMemory before leaving it, so goToCollectionIndex can resume it later instead of restarting it. */
  private rememberCurrentPhase(): void {
    this.phaseMemory.set(this.collectionIndex(), {
      state: this.state(),
      currentDepth: this.currentDepth(),
      deepening: this.deepening,
    });
  }

  /** Switches to another exercise already in the collection — resuming it from phaseMemory if this page visited it before, starting it fresh otherwise. Shared by "Next exercise" (onDoneSecondary) and the phase picker (onPhaseChange). */
  private goToCollectionIndex(index: number): void {
    const target = this.collection()[index];
    if (!target) return;

    clearTimeout(this.replyTimer);
    this.collectionIndex.set(index);
    const saved = this.phaseMemory.get(index);
    this.currentDepth.set(saved?.currentDepth ?? ExercisePageComponent.MENU_INITIAL_DEPTH);
    this.deepening = saved?.deepening ?? false;
    const nextState = saved?.state ?? initExerciseState(target.line);
    this.state.set(nextState);
    if (nextState.phase === 'reply') this.scheduleOpponentReply(target.line);
  }

  private afterMove(next: ExerciseState, line: ExerciseTree): void {
    if (next.illegal) {
      this.telegram.notificationHaptic('warning');
    } else if (next.phase === 'wrong') {
      this.telegram.notificationHaptic('error');
    } else if (next.phase === 'reply') {
      this.scheduleOpponentReply(line);
    } else if (next.phase === 'done') {
      this.telegram.notificationHaptic('success');
      this.emitSolvedOnce();
    }
  }

  private emitSolvedOnce(): void {
    if (this.solvedEmitted) return;
    this.solvedEmitted = true;
    this.exerciseSolved.emit();
  }

  private scheduleOpponentReply(line: ExerciseTree): void {
    clearTimeout(this.replyTimer);
    this.replyTimer = setTimeout(() => {
      const next = playOpponentReply(this.state(), line);
      this.state.set(next);
      this.emitProgress(next);
      if (next.phase === 'done') {
        this.telegram.notificationHaptic('success');
        this.emitSolvedOnce();
      }
    }, OPPONENT_REPLY_DELAY_MS);
  }
}
