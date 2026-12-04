import { Component, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { DateRange } from '@shared/domain/date-range';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { DateRangeForm } from '@shared/presentation/components/date-range-form/date-range-form';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';
import { REPORT_JOBS_PROVIDERS, ReportJobsStore } from '@shared/application/report-jobs.store';
import { ReportJobPanel } from '@shared/presentation/components/report-job-panel/report-job-panel';

/** Longest period of the OHS dossier and the one proposed by default, in days. */
const OHS_MAX_DAYS = 366;
const OHS_DEFAULT_DAYS = 90;

function lastDaysIncludingToday(days: number): DateRange {
  const today = new Date(new Date().setHours(0, 0, 0, 0));
  const from = new Date(today);
  from.setDate(from.getDate() - (days - 1));
  const to = new Date(today);
  to.setDate(to.getDate() + 1);
  return { from, to };
}

/**
 * OHS PDF report generation and download (US34, TS04). Generation is synchronous on the API and may
 * take several seconds; the control shows a generating state meanwhile (no progress API exists).
 * Delivery by email depends on server SMTP configuration and is never promised here.
 */
@Component({
  imports: [RouterLink, TranslatePipe, DateRangeForm, ErrorNotice, Pagination, StatePanel, LocalizedDatePipe, LocalizedNumberPipe, ReportJobPanel],
  providers: REPORT_JOBS_PROVIDERS,
  selector: 'app-ohs-reports-view',
  styleUrl: './ohs-reports.css',
  templateUrl: './ohs-reports.html',
})
export class OhsReportsView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  protected readonly page = signal(1);
  protected readonly jobs = inject(ReportJobsStore);
  protected readonly lastRange = signal<DateRange | null>(null);
  protected readonly maxDays = OHS_MAX_DAYS;
  protected readonly defaultDays = OHS_DEFAULT_DAYS;
  protected readonly defaultRange = lastDaysIncludingToday(OHS_DEFAULT_DAYS);
  private completedJobId: string | null = null;

  constructor() {
    whenChanged(this.storeId, (storeId) => {
      this.load();
      this.store.loadSignature(storeId);
    });
    effect(() => {
      const job = this.jobs.job();
      if (job?.status === 'COMPLETED' && job.jobId !== this.completedJobId) {
        this.completedJobId = job.jobId;
        this.load();
      }
    });
  }

  protected load(): void {
    this.store.loadReports(this.storeId(), this.page());
  }

  protected generate(range: DateRange): void {
    this.page.set(1);
    this.lastRange.set(range);
    this.jobs.queue(this.storeId(), 'OHS', range, 'pdf');
  }
}
