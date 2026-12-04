import { inject, Injectable } from '@angular/core';
import { map, throwError, type Observable } from 'rxjs';
import type { DownloadedFile } from '@shared/application/file-saver.port';
import { ReportJobsPort } from '@shared/application/ports/report-jobs.port';
import type { DateRange } from '@shared/domain/date-range';
import type { ReportJob, ReportJobKind } from '@shared/domain/report-job';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';
import { serializeRange } from '@shared/infrastructure/api/date-serialization';
import { clientValidationError } from '@shared/infrastructure/http/problem-details';

interface ReportJobResponse {
  jobId: string; kind: ReportJobKind; status: ReportJob['status']; attempts: number; format: 'pdf' | 'csv';
  nextAttemptAtUtc: string | null; reportId: string | null; downloadUrl: string | null; error: string | null;
}

function toJob(r: ReportJobResponse): ReportJob {
  return { jobId: r.jobId, kind: r.kind, status: r.status, attempts: r.attempts, format: r.format,
    nextAttemptAt: r.nextAttemptAtUtc ? new Date(r.nextAttemptAtUtc) : null,
    reportId: r.reportId, downloadUrl: r.downloadUrl, error: r.error };
}

/** The OHS dossier accepts longer periods than every other ranged query (documented up to 366 days). */
const OHS_REPORT_MAX_DAYS = 366;

@Injectable({ providedIn: 'root' })
export class ReportJobsApi implements ReportJobsPort {
  private readonly api = inject(ApiClient);

  queue(storeId: string, kind: ReportJobKind, range: DateRange, format: 'pdf' | 'csv'): Observable<ReportJob> {
    const path = apiPath('stores', storeId, kind === 'ENERGY' ? 'analytics' : 'compliance', 'report-jobs');
    const body = kind === 'ENERGY' ? { ...serializeRange(range), format } : serializeRange(range, OHS_REPORT_MAX_DAYS);
    return this.api.post<ReportJobResponse>(path, body).pipe(map(toJob));
  }

  get(storeId: string, jobId: string): Observable<ReportJob> {
    return this.api.get<ReportJobResponse>(apiPath('stores', storeId, 'report-jobs', jobId)).pipe(map(toJob));
  }

  download(job: ReportJob): Observable<DownloadedFile> {
    if (job.downloadUrl === null || !/^\/api\/v1\/stores\/[^/]+\//.test(job.downloadUrl)) {
      return throwError(() => clientValidationError('downloadUrl', 'invalid'));
    }
    return this.api.getFile(job.downloadUrl.slice('/api/v1'.length), `${job.kind.toLowerCase()}-${job.jobId}.${job.format}`);
  }
}
