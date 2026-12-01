import { Component, input, linkedSignal, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { ReportPhoto } from '@alerts/domain/model/alert';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

/**
 * Thumbnails of the photos of one report, each linking to the full image. The links expire, so a failed
 * thumbnail offers to read the alert again.
 */
@Component({
  imports: [TranslatePipe, LocalizedDatePipe],
  selector: 'app-report-photos',
  styleUrl: './report-photos.css',
  templateUrl: './report-photos.html',
})
export class ReportPhotos {
  readonly photos = input.required<readonly ReportPhoto[]>();
  readonly reload = output<void>();

  /** Ids of the thumbnails that failed to load; fresh links start over. */
  protected readonly failed = linkedSignal<readonly ReportPhoto[], ReadonlySet<string>>({
    source: this.photos,
    computation: () => new Set<string>(),
  });

  protected markFailed(photoId: string): void {
    this.failed.update((ids) => new Set(ids).add(photoId));
  }
}
