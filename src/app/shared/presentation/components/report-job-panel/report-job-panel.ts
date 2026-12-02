import { Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReportJobsStore } from '@shared/application/report-jobs.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

@Component({
  selector: 'app-report-job-panel',
  imports: [TranslatePipe, ErrorNotice, LocalizedDatePipe],
  styleUrl: './report-job-panel.css',
  templateUrl: './report-job-panel.html',
})
export class ReportJobPanel { protected readonly jobs = inject(ReportJobsStore); }
