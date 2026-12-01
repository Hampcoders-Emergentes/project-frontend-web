import { inject, Pipe, type PipeTransform } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

/** Uses one vocabulary for alerts and readings, with a safe label for future codes. */
@Pipe({ name: 'anomalyLabel', pure: false })
export class AnomalyLabelPipe implements PipeTransform {
  private readonly translate = inject(TranslateService);

  transform(code: string): string {
    const key = `alerts.anomaly.${code}`;
    const label = this.translate.instant(key) as string;
    return label === key ? this.translate.instant('alerts.anomalyUnknown') as string : label;
  }
}
