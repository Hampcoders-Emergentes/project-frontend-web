import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import {
  type ElectricalReading,
  hasFreshTelemetry,
  type OperationalState,
  type TelemetryState,
} from '@monitoring/domain/model/monitoring';
import { Icon } from '@shared/presentation/components/icon/icon';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';

/**
 * Label/value rows of an electrical reading with units. When the telemetry is stale, unknown or
 * absent, it says "no fresh data" (with the last capture time if any) instead of showing values that
 * could be mistaken for current ones.
 */
@Component({
  imports: [TranslatePipe, Icon, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-reading-values',
  styleUrl: './reading-values.css',
  templateUrl: './reading-values.html',
})
export class ReadingValues {
  readonly reading = input<ElectricalReading | null>(null);
  readonly state = input.required<OperationalState | TelemetryState>();
  protected readonly fresh = computed(() => hasFreshTelemetry(this.state()));
}
