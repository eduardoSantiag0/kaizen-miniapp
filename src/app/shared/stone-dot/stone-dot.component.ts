import { Component, input } from '@angular/core';

@Component({
  selector: 'kz-stone-dot',
  template: `<span class="kz-stone-dot" [class.kz-stone-dot--white]="sign() === -1" [class.kz-stone-dot--small]="small()"></span>`,
  styleUrl: './stone-dot.component.scss',
})
export class StoneDotComponent {
  readonly sign = input.required<1 | -1>();
  /** 9px, for a labeling role (the players line) rather than the default turn-line size — handoff v6-3-kaizen-player-stones. */
  readonly small = input(false);
}
