import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { type EquipmentRisk, KNOWN_RISK_REASON_CODES } from '@monitoring/domain/model/monitoring';
import { RISK_APPEARANCE } from '@monitoring/presentation/risk-appearance';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { Icon } from '@shared/presentation/components/icon/icon';
import { AnomalyLabelPipe } from '@shared/presentation/pipes/anomaly-label.pipe';

/**
 * Risk level of one equipment: a large icon + label + one translated sentence about what the level
 * means, the open alerts as links to the alert center, and the reasons translated from their stable codes
 * (a code the interface does not know falls back to the server's English text). Color is always paired
 * with the icon and the text label.
 */
@Component({
  imports: [RouterLink, TranslatePipe, Icon, Freshness, AnomalyLabelPipe],
  selector: 'app-risk-summary',
  styleUrl: './risk-summary.css',
  templateUrl: './risk-summary.html',
})
export class RiskSummary {
  readonly risk = input.required<EquipmentRisk>();
  readonly storeId = input.required<string>();
  readonly lastUpdatedAt = input<Date | null>(null);
  readonly stale = input(false);
  readonly refreshing = input(false);

  protected readonly appearance = computed(() => RISK_APPEARANCE[this.risk().riskLevel]);
  /** Each reason translated by code when known, otherwise the server's own text. */
  protected readonly reasons = computed(() => {
    const { reasons, reasonDetails } = this.risk();
    return reasons.map((fallback, index) => {
      const detail = reasonDetails[index];
      return detail !== undefined && KNOWN_RISK_REASON_CODES.has(detail.code)
        ? { known: true, code: detail.code, values: detail.values, fallback }
        : { known: false, code: '', values: {} as Readonly<Record<string, string>>, fallback };
    });
  });
  protected readonly openAlerts = computed(() => this.risk().openCriticalAlerts + this.risk().openNonCriticalAlerts);
}
