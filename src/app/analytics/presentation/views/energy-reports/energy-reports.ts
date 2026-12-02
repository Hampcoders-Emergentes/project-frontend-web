import { Component, inject, input, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { DateRange } from '@shared/domain/date-range';
import { AnalyticsStore } from '@analytics/application/analytics.store';
import type { EnergyReport, EnergyReportFormat } from '@analytics/domain/model/energy';
import { DateRangeForm } from '@shared/presentation/components/date-range-form/date-range-form';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { REPORT_JOBS_PROVIDERS, ReportJobsStore } from '@shared/application/report-jobs.store';
import { ReportJobPanel } from '@shared/presentation/components/report-job-panel/report-job-panel';

/**
 * Energy report generation (US24/TS04). Reports are generated synchronously by the API (several
 * seconds, no progress information), so the submit control shows a generating state until it answers.
 */
@Component({
  imports: [TranslatePipe, DateRangeForm, ErrorNotice, LocalizedDatePipe, LocalizedNumberPipe, ReportJobPanel],
  providers: REPORT_JOBS_PROVIDERS,
  selector: 'app-energy-reports-view',
  styleUrl: './energy-reports.css',
  templateUrl: './energy-reports.html',
})
export class EnergyReportsView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(AnalyticsStore);
  protected readonly format = signal<EnergyReportFormat>('pdf');
  protected readonly jobs = inject(ReportJobsStore);
  protected readonly lastRange = signal<DateRange | null>(null);

  protected reports(): readonly EnergyReport[] {
    return this.store.generatedReports.key() === this.storeId() ? (this.store.generatedReports.data() ?? []) : [];
  }

  protected setFormat(event: Event): void {
    this.format.set((event.target as HTMLSelectElement).value === 'csv' ? 'csv' : 'pdf');
  }

  protected generate(range: DateRange): void {
    this.lastRange.set(range);
    this.jobs.queue(this.storeId(), 'ENERGY', range, this.format());
  }

  protected download(report: EnergyReport): void {
    this.store.downloadReport(this.storeId(), report);
  }
}
