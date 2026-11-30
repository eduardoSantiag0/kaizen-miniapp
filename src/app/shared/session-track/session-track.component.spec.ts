import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionTrackComponent } from './session-track.component';

describe('SessionTrackComponent', () => {
  let fixture: ComponentFixture<SessionTrackComponent>;

  beforeEach(() => {
    fixture = TestBed.createComponent(SessionTrackComponent);
  });

  function nodeClasses(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.kz-track-node')).map(
      (el) => (el as HTMLElement).className,
    );
  }

  it('renders one bar per total, marking everything before current as done and the rest not done', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 2);
    fixture.detectChanges();

    const classes = nodeClasses();
    expect(classes.length).toBe(3);
    expect(classes[0]).toContain('kz-track-node--done');
    expect(classes[1]).not.toContain('kz-track-node--done');
    expect(classes[2]).not.toContain('kz-track-node--done');
  });

  it('marks every bar done when current is past the total (Practice Complete)', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 4);
    fixture.detectChanges();

    const classes = nodeClasses();
    expect(classes.every((c) => c.includes('kz-track-node--done'))).toBe(true);
  });

  it('marks every bar not done for a brand-new session (current 1, nothing done yet)', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 1);
    fixture.detectChanges();

    const classes = nodeClasses();
    expect(classes.every((c) => !c.includes('kz-track-node--done'))).toBe(true);
  });

  it('shows the optional trailing label only when provided', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 1);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.kz-track-label')).toBeNull();

    fixture.componentRef.setInput('label', '3 exercises');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.kz-track-label')?.textContent?.trim()).toBe('3 exercises');
  });

  it('respects a fewer-than-default count instead of padding to a fixed size', () => {
    fixture.componentRef.setInput('total', 2);
    fixture.componentRef.setInput('current', 1);
    fixture.detectChanges();

    expect(nodeClasses().length).toBe(2);
  });

  it('leaves the current node looking the same as an ahead one when highlightCurrent is off (Games/Home cards)', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 2);
    fixture.detectChanges();

    expect(nodeClasses()[1]).not.toContain('kz-track-node--current');
  });

  it('gives the current node its own color when highlightCurrent is on (the exercise header)', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 2);
    fixture.componentRef.setInput('highlightCurrent', true);
    fixture.detectChanges();

    const classes = nodeClasses();
    expect(classes[0]).toContain('kz-track-node--done');
    expect(classes[1]).toContain('kz-track-node--current');
    expect(classes[1]).not.toContain('kz-track-node--done');
    expect(classes[2]).not.toContain('kz-track-node--current');
    expect(classes[2]).not.toContain('kz-track-node--done');
  });

  it('renders the current node as done, not current, once currentComplete is set — its line finished before the session wrapper advances past it', () => {
    fixture.componentRef.setInput('total', 3);
    fixture.componentRef.setInput('current', 2);
    fixture.componentRef.setInput('highlightCurrent', true);
    fixture.componentRef.setInput('currentComplete', true);
    fixture.detectChanges();

    const classes = nodeClasses();
    expect(classes[1]).toContain('kz-track-node--done');
    expect(classes[1]).not.toContain('kz-track-node--current');
  });
});
