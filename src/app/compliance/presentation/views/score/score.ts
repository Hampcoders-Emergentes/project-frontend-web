import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { COMPLIANCE_SCORE_THRESHOLDS } from '@compliance/domain/model/compliance';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { LocalizedNumberPipe } from '@shared/presentation/pipes/localized-number.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const GRADE_APPEARANCE: Readonly<Record<string, StatusAppearance>> = {
  COMPLIANT: { tone: 'success', icon: 'circle-check' },
  AT_RISK: { tone: 'warning', icon: 'alert-triangle' },
  NON_COMPLIANT: { tone: 'critical', icon: 'alert-octagon' },
};
// An unknown grade is shown as needing attention, never as healthy.
const UNKNOWN_GRADE: StatusAppearance = { tone: 'warning', icon: 'alert-triangle' };

/** Where the manager can act on each component of the score (relative to this view). */
const COMPONENT_ACTIONS: Readonly<Record<string, { readonly link: readonly string[]; readonly labelKey: string }>> = {
  WEEKLY_CHECKLISTS: { link: ['../checklist'], labelKey: 'compliance.score.actions.WEEKLY_CHECKLISTS' },
  MAINTENANCE_CERTIFICATES: { link: ['../certificates'], labelKey: 'compliance.score.actions.MAINTENANCE_CERTIFICATES' },
  CRITICAL_ALARMS_RESOLVED: { link: ['../../alerts'], labelKey: 'compliance.score.actions.CRITICAL_ALARMS_RESOLVED' },
};

/** Compliance score and grade (US31) with the weighted components computed by the API. */
@Component({
  imports: [RouterLink, TranslatePipe, ErrorNotice, StatePanel, StatusTag, LocalizedDatePipe, LocalizedNumberPipe],
  selector: 'app-compliance-score-view',
  styleUrl: './score.css',
  templateUrl: './score.html',
})
export class ComplianceScoreView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  private readonly translate = inject(TranslateService);
  protected readonly thresholds = COMPLIANCE_SCORE_THRESHOLDS;

  constructor() {
    whenChanged(this.storeId, (storeId) => this.store.loadScore(storeId));
  }

  protected gradeAppearance(grade: string): StatusAppearance {
    return GRADE_APPEARANCE[grade] ?? UNKNOWN_GRADE;
  }

  /** The API sends weights as fractions (0.4); people read percentages. */
  protected weightPercent(weight: number): number {
    return Math.round(weight * 100);
  }

  /** What the component measures, in the active language; the API's English explanation is the fallback. */
  protected describe(name: string, fallback: string): string {
    const key = `compliance.score.descriptions.${name}`;
    const translated = this.translate.instant(key);
    return translated === key ? fallback : translated;
  }

  protected action(name: string): { readonly link: readonly string[]; readonly labelKey: string } | null {
    return COMPONENT_ACTIONS[name] ?? null;
  }

  /** `yyyy-MM-dd` as a local date, so it is not shifted by the time zone. */
  protected weekDate(weekStartDate: string): Date {
    return new Date(`${weekStartDate}T00:00:00`);
  }
}
