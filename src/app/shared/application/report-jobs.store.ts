import { DestroyRef, inject, Injectable, signal } from '@angular/core';
import { catchError, EMPTY, exhaustMap, filter, Subscription, takeWhile, timer } from 'rxjs';
import { type AppError, toAppError } from '@shared/application/app-error';
import { FileSaverPort } from '@shared/application/file-saver.port';
import { ReportJobsPort } from '@shared/application/ports/report-jobs.port';
import type { DateRange } from '@shared/domain/date-range';
import type { ReportJob, ReportJobKind } from '@shared/domain/report-job';
import { ReportJobsApi } from '@shared/infrastructure/api/report-jobs.api';

/** Per-view report request; polling pauses while the tab is hidden and stops on destroy. */
@Injectable()
export class ReportJobsStore {
  private readonly port = inject(ReportJobsPort);
  private readonly fileSaver = inject(FileSaverPort);
  private polling: Subscription | null = null;
  private pending: Subscription | null = null;
  private downloadRequest: Subscription | null = null;
  readonly job = signal<ReportJob | null>(null);
  readonly error = signal<AppError | null>(null);
  readonly submitting = signal(false);
  readonly downloading = signal(false);

  constructor() { inject(DestroyRef).onDestroy(() => {
    this.polling?.unsubscribe(); this.pending?.unsubscribe(); this.downloadRequest?.unsubscribe();
  }); }

  queue(storeId: string, kind: ReportJobKind, range: DateRange, format: 'pdf' | 'csv'): void {
    this.polling?.unsubscribe();
    this.pending?.unsubscribe();
    this.job.set(null); this.error.set(null); this.submitting.set(true);
    this.pending = this.port.queue(storeId, kind, range, format).subscribe({
      next: (job) => { this.submitting.set(false); this.job.set(job); this.watch(storeId, job); },
      error: (error: unknown) => { this.submitting.set(false); this.error.set(toAppError(error)); },
    });
  }

  download(): void {
    const job = this.job();
    if (job?.status !== 'COMPLETED') return;
    this.downloading.set(true); this.error.set(null);
    this.downloadRequest = this.port.download(job).subscribe({
      next: (file) => { this.downloading.set(false); this.fileSaver.save(file); },
      error: (error: unknown) => { this.downloading.set(false); this.error.set(toAppError(error)); },
    });
  }

  private watch(storeId: string, job: ReportJob): void {
    if (job.status === 'COMPLETED' || job.status === 'FAILED') return;
    this.polling = timer(1500, 1500).pipe(
      filter(() => document.visibilityState === 'visible'),
      exhaustMap(() => this.job()?.jobId === job.jobId ? this.port.get(storeId, job.jobId).pipe(
        catchError((error: unknown) => { this.error.set(toAppError(error)); return EMPTY; }),
      ) : EMPTY),
      takeWhile((updated) => updated.status === 'QUEUED' || updated.status === 'PROCESSING', true),
    ).subscribe({
      next: (updated) => { this.error.set(null); this.job.set(updated); },
    });
  }
}

export const REPORT_JOBS_PROVIDERS = [ReportJobsStore, { provide: ReportJobsPort, useExisting: ReportJobsApi }];
