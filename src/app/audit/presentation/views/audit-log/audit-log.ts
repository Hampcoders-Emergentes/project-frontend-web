import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { dateRangeProblem } from '@shared/domain/date-range';
import { AuditLogStore } from '@audit/application/audit-log.store';
import { type AuditFilter, isFailedAuditEntry } from '@audit/domain/model/audit-entry';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { fromLocalInputValue } from '@shared/presentation/forms/date-input';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const EMPTY: AuditFilter = { from: null, to: null, action: null, status: null, operatorId: null, resource: null, category: null, eventType: null, includeReads: false };
const blankToNull = (value: string): string | null => (value.trim() === '' ? null : value.trim());

/** Store operational audit log with filters (US41). */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel, LocalizedDatePipe, Pagination],
  selector: 'app-audit-log-view',
  styleUrl: './audit-log.css',
  templateUrl: './audit-log.html',
})
export class AuditLogView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AuditLogStore);
  protected readonly textFields = ['eventType', 'action', 'resource', 'operatorId'] as const;
  protected readonly categories = ['SECURITY', 'ALERTS', 'CONFIGURATION', 'COMPLIANCE', 'OPERATIONS', 'HTTP_READ'] as const;
  protected readonly statuses = ['SUCCESS', 'UNAUTHORIZED', 'FORBIDDEN', 'FAILED'] as const;
  protected readonly page = signal(1);
  protected readonly filter = signal<AuditFilter>(EMPTY);
  protected readonly rangeProblem = signal<string | null>(null);
  protected readonly failed = isFailedAuditEntry;
  protected readonly form = inject(NonNullableFormBuilder).group({
    eventType: [''], category: [''], includeReads: [false], action: [''], status: [''], resource: [''], operatorId: [''], from: [''], to: [''],
  });

  constructor() {
    whenChanged(this.storeId, () => this.load());
    redirectOnStoreNotFound(this.store.entries.error);
  }

  protected apply(): void {
    const raw = this.form.getRawValue();
    const from = fromLocalInputValue(raw.from);
    const to = fromLocalInputValue(raw.to);
    let problem: string | null = null;
    if ((from === null) !== (to === null)) {
      problem = 'bothOrNeither';
    } else if (from !== null && to !== null) {
      problem = dateRangeProblem({ from, to });
    }
    this.rangeProblem.set(problem === null ? null : `shared.dateRange.${problem}`);
    if (problem !== null) {
      return;
    }
    this.filter.set({
      from, to,
      action: blankToNull(raw.action),
      status: blankToNull(raw.status),
      resource: blankToNull(raw.resource),
      operatorId: blankToNull(raw.operatorId),
      eventType: blankToNull(raw.eventType),
      category: blankToNull(raw.category),
      includeReads: raw.includeReads,
    });
    this.page.set(1);
    this.load();
  }

  protected clear(): void {
    this.form.reset();
    this.apply();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected load(): void {
    this.store.load(this.storeId(), this.filter(), this.page());
  }
}
