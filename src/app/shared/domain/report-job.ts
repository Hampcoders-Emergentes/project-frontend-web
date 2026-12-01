export type ReportJobKind = 'ENERGY' | 'OHS';
export type ReportJobStatus = 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface ReportJob {
  readonly jobId: string;
  readonly kind: ReportJobKind;
  readonly status: ReportJobStatus;
  readonly attempts: number;
  readonly format: 'pdf' | 'csv';
  readonly nextAttemptAt: Date | null;
  readonly reportId: string | null;
  readonly downloadUrl: string | null;
  readonly error: string | null;
}
