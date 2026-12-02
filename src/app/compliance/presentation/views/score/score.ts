import { Component, inject, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Compliance score and grade (US31) with the weighted components computed by the API. */
@Component({
  imports: [TranslatePipe, ErrorNotice, StatePanel, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-compliance-score-view',
  styleUrl: './score.css',
  templateUrl: './score.html',
})
export class ComplianceScoreView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);

  constructor() {
    whenChanged(this.storeId, (storeId) => this.store.loadScore(storeId));
  }
}
