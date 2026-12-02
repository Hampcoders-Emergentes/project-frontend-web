import { Component, input, output } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { Alert, AlertSeverity, AlertStatus } from '@alerts/domain/model/alert';
import type { AlertEquipmentRef } from '@alerts/application/ports/alert-equipment-directory.port';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';

export const SEVERITY_APPEARANCE: Readonly<Record<AlertSeverity, StatusAppearance>> = {
  CRITICAL: { tone: 'critical', icon: 'alert-octagon' },
  NON_CRITICAL: { tone: 'warning', icon: 'alert-triangle' },
};

export const STATUS_APPEARANCE: Readonly<Record<AlertStatus, StatusAppearance>> = {
  OPEN: { tone: 'critical', icon: 'bell-ringing' },
  ACKNOWLEDGED: { tone: 'warning', icon: 'check' },
  ASSIGNED: { tone: 'info', icon: 'tool' },
  RESOLVED: { tone: 'success', icon: 'circle-check' },
};

/**
 * Alert history table: severity label, equipment, timestamp, status, on-duty worker and assigned
 * technician. Each alert is its own row (alerts are not grouped into incidents).
 */
@Component({
  imports: [TranslatePipe, StatusTag, LocalizedDatePipe, AnomalyLabelPipe],
  selector: 'app-alert-table',
  styleUrl: './alert-table.css',
  templateUrl: './alert-table.html',
})
export class AlertTable {
  readonly alerts = input.required<readonly Alert[]>();
  readonly equipment = input.required<ReadonlyMap<string, AlertEquipmentRef>>();
  /** Translated accessible name of the table region. */
  readonly caption = input.required<string>();
  readonly selected = output<Alert>();

  protected readonly severityAppearance = SEVERITY_APPEARANCE;
  protected readonly statusAppearance = STATUS_APPEARANCE;
}
