import type { Observable } from 'rxjs';
import type { DownloadedFile } from '@shared/application/file-saver.port';
import type { DateRange } from '@shared/domain/date-range';
import type { ReportJob, ReportJobKind } from '@shared/domain/report-job';

export abstract class ReportJobsPort {
  abstract queue(storeId: string, kind: ReportJobKind, range: DateRange, format: 'pdf' | 'csv'): Observable<ReportJob>;
  abstract get(storeId: string, jobId: string): Observable<ReportJob>;
  abstract download(job: ReportJob): Observable<DownloadedFile>;
}
