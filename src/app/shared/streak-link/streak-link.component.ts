import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * StreakLink (handoff v6-1-kaizen-app-layout section 5/7): the flame,
 * "N-day streak" and a chevron, linking to PracticeComplete. Same style on
 * the Games Daily practice card and on Daily Practice Home — replaces
 * StreakChip's/StreakBadge's own markup; the caller still hides it at 0.
 */
@Component({
  selector: 'kz-streak-link',
  imports: [RouterLink],
  templateUrl: './streak-link.component.html',
  styleUrl: './streak-link.component.scss',
})
export class StreakLinkComponent {
  readonly days = input.required<number>();
}
