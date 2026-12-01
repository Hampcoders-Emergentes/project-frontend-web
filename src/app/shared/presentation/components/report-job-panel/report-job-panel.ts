import { Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ReportJobsStore } from '@shared/application/report-jobs.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

@Component({
  selector: 'app-report-job-panel',
  imports: [TranslatePipe, ErrorNotice, LocalizedDatePipe],
  template: `
    @if (jobs.error(); as failure) { <app-error-notice [error]="failure" /> }
    @if (jobs.submitting()) { <p class="ui-notice" role="status">{{ 'shared.reportJobs.requesting' | translate }}</p> }
    @if (jobs.job(); as job) {
      <div class="ui-card ui-stack" role="status" aria-live="polite">
        <h3>{{ 'shared.reportJobs.title' | translate }}</h3>
        <p>{{ 'shared.reportJobs.statuses.' + job.status | translate }}</p>
        @if (job.status === 'QUEUED' && job.attempts > 0) {
          <p class="ui-notice ui-notice--warning">{{ 'shared.reportJobs.retrying' | translate: { attempts: job.attempts } }}
            @if (job.nextAttemptAt) { {{ job.nextAttemptAt | localizedDate: 'dateTime' }} }
          </p>
        }
        @if (job.status === 'FAILED') { <p class="ui-notice ui-notice--error">{{ 'shared.reportJobs.failedHint' | translate }}</p> }
        @if (job.status === 'COMPLETED') {
          <button class="ui-button" type="button" [disabled]="jobs.downloading()" (click)="jobs.download()">{{ 'shared.actions.download' | translate }}</button>
        }
      </div>
    }
  `,
})
export class ReportJobPanel { protected readonly jobs = inject(ReportJobsStore); }
