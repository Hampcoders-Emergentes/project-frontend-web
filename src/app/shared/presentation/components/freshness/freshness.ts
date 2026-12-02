import { Component, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from '@shared/presentation/components/icon/icon';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

/**
 * Shows when polled data was last updated and labels it as outdated when the last refresh failed, so
 * old values are never mistaken for current ones. Not a live region: refreshes are not announced.
 */
@Component({
  imports: [TranslatePipe, Icon, LocalizedDatePipe],
  selector: 'app-freshness',
  styleUrl: './freshness.css',
  templateUrl: './freshness.html',
})
export class Freshness {
  readonly lastUpdatedAt = input<Date | null>(null);
  readonly stale = input(false);
  readonly refreshing = input(false);
  /** Optional translated note, such as the polling cadence. */
  readonly note = input<string | null>(null);
}
