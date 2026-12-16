import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ExerciseContextComponent } from './exercise-context.component';

describe('ExerciseContextComponent', () => {
  let fixture: ComponentFixture<ExerciseContextComponent>;

  function create(): ComponentFixture<ExerciseContextComponent> {
    fixture = TestBed.createComponent(ExerciseContextComponent);
    fixture.componentRef.setInput('turnText', 'Black to move');
    fixture.componentRef.setInput('blackLabel', 'du 5k');
    fixture.componentRef.setInput('whiteLabel', 'kitsune77 4k');
    fixture.componentRef.setInput('step', 1);
    fixture.componentRef.setInput('totalSteps', 3);
    return fixture;
  }

  function backButton(): HTMLButtonElement | null {
    return fixture.nativeElement.querySelector('.kz-back');
  }

  it('hides the back button by default', () => {
    create().detectChanges();
    expect(backButton()).toBeNull();
  });

  it('shows an in-page back button when showBack is true, and emits back on click', () => {
    create();
    fixture.componentRef.setInput('showBack', true);
    fixture.detectChanges();

    const button = backButton();
    expect(button).toBeTruthy();

    const events: void[] = [];
    fixture.componentInstance.back.subscribe(() => events.push(undefined));
    button!.click();

    expect(events.length).toBe(1);
  });

  describe('phase picker (handoff v6-2-kaizen-phase-picker)', () => {
    function phaseButtons(): HTMLButtonElement[] {
      return Array.from(fixture.nativeElement.querySelectorAll('.kz-phase-option'));
    }

    function setPhases(selected: 'opening' | 'middlegame' | 'endgame' = 'middlegame'): void {
      fixture.componentRef.setInput('phaseOptions', [
        { phase: 'opening', available: true, moveNumber: 21 },
        { phase: 'middlegame', available: true, moveNumber: 75 },
        { phase: 'endgame', available: false, moveNumber: null },
      ]);
      fixture.componentRef.setInput('selectedPhase', selected);
      fixture.detectChanges();
    }

    it('renders the three phases in order, with the unavailable one disabled', () => {
      create();
      setPhases();

      const buttons = phaseButtons();
      expect(buttons.map((b) => b.textContent?.trim())).toEqual(['Opening', 'Middlegame', 'Endgame']);
      expect(buttons[2].disabled).toBe(true);
      expect(buttons[0].disabled).toBe(false);
    });

    it('marks the selected phase checked, with an accessible name that includes its move number', () => {
      create();
      setPhases('middlegame');

      const buttons = phaseButtons();
      expect(buttons[1].getAttribute('aria-checked')).toBe('true');
      expect(buttons[1].getAttribute('aria-label')).toBe('Middlegame, move 75');
      expect(buttons[0].getAttribute('aria-checked')).toBe('false');
    });

    it('names an unavailable phase as having no big mistake, instead of a move number', () => {
      create();
      setPhases();

      expect(phaseButtons()[2].getAttribute('aria-label')).toBe('Endgame: no big mistake in this phase');
    });

    it('replaces countLabel with the picker when both are given', () => {
      create();
      fixture.componentRef.setInput('countLabel', '1 / 3');
      setPhases();

      expect(fixture.nativeElement.querySelector('.kz-context-count')).toBeNull();
      expect(phaseButtons().length).toBe(3);
    });

    it('emits phaseChange when an available, unselected phase is clicked', () => {
      create();
      setPhases('middlegame');

      const events: string[] = [];
      fixture.componentInstance.phaseChange.subscribe((phase) => events.push(phase));
      phaseButtons()[0].click();

      expect(events).toEqual(['opening']);
    });

    it('does nothing when the already-selected phase is clicked', () => {
      create();
      setPhases('middlegame');

      const events: string[] = [];
      fixture.componentInstance.phaseChange.subscribe((phase) => events.push(phase));
      phaseButtons()[1].click();

      expect(events).toEqual([]);
    });

    it('ArrowRight moves to the next available phase, skipping the disabled one', () => {
      create();
      setPhases('middlegame');

      const events: string[] = [];
      fixture.componentInstance.phaseChange.subscribe((phase) => events.push(phase));
      phaseButtons()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));

      // middlegame -> endgame (disabled) -> wraps to opening
      expect(events).toEqual(['opening']);
    });

    it('ArrowLeft moves to the previous available phase', () => {
      create();
      setPhases('middlegame');

      const events: string[] = [];
      fixture.componentInstance.phaseChange.subscribe((phase) => events.push(phase));
      phaseButtons()[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));

      expect(events).toEqual(['opening']);
    });
  });

  describe('player stones (handoff v6-3-kaizen-player-stones)', () => {
    function stoneDots(): HTMLElement[] {
      return Array.from(fixture.nativeElement.querySelectorAll('kz-stone-dot'));
    }

    it('renders a small, aria-hidden stone before each name, Black first', () => {
      create().detectChanges();

      const stones = stoneDots();
      expect(stones.length).toBe(2);
      expect(stones[0].getAttribute('aria-hidden')).toBe('true');
      expect(stones[1].getAttribute('aria-hidden')).toBe('true');
      expect(stones[0].querySelector('.kz-stone-dot--small')).not.toBeNull();
      expect(stones[0].querySelector('.kz-stone-dot--white')).toBeNull(); // Black
      expect(stones[1].querySelector('.kz-stone-dot--white')).not.toBeNull(); // White
    });

    it('shows both names, "vs" between them, and the tail after White\'s name', () => {
      create();
      fixture.componentRef.setInput('metaTail', ' · OGS · move 75');
      fixture.detectChanges();

      const line = fixture.nativeElement.querySelector('.kz-meta-line') as HTMLElement;
      expect(line.textContent?.replace(/\s+/g, ' ').trim()).toBe('Black: du 5k vs White: kitsune77 4k · OGS · move 75');
    });

    it('hides the visually-hidden "Black: "/"White: " prefixes from sight but keeps them in the DOM for screen readers', () => {
      create().detectChanges();

      const hidden = Array.from(fixture.nativeElement.querySelectorAll('.kz-visually-hidden')) as HTMLElement[];
      expect(hidden.map((el) => el.textContent)).toEqual(['Black: ', 'White: ']);
    });

    it('hides the whole players line while there is no exercise yet (blackLabel \'\')', () => {
      create();
      fixture.componentRef.setInput('blackLabel', '');
      fixture.componentRef.setInput('whiteLabel', '');
      fixture.detectChanges();

      expect(stoneDots().length).toBe(0);
      expect(fixture.nativeElement.querySelector('.kz-meta-line')).not.toBeNull(); // row stays, keeping its line-height
    });

    it('shows the colour name itself when a game has no name for it', () => {
      create();
      fixture.componentRef.setInput('blackLabel', 'Black');
      fixture.componentRef.setInput('whiteLabel', 'kitsune77 4k');
      fixture.detectChanges();

      const line = fixture.nativeElement.querySelector('.kz-meta-line') as HTMLElement;
      expect(line.textContent?.replace(/\s+/g, ' ').trim()).toBe('Black: Black vs White: kitsune77 4k');
    });
  });
});
