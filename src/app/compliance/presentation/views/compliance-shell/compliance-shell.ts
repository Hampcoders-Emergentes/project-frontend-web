import { Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { type PendingTaskKind, pendingTasks } from '@compliance/domain/model/compliance-pending';
import { Icon, type IconName } from '@shared/presentation/components/icon/icon';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

const TABS = ['checklist', 'certificates', 'score', 'signature', 'reports'] as const;

const TASK_ICONS: Readonly<Record<PendingTaskKind, IconName>> = {
  CHECKLIST_MISSING: 'clipboard-list',
  CHECKLIST_DRAFT: 'clipboard-list',
  CERTIFICATES_EXPIRED: 'alert-octagon',
  CERTIFICATES_EXPIRING: 'clock',
  CERTIFICATES_MISSING: 'file',
  SIGNATURE_MISSING: 'file-check',
};

/** OHS compliance section with sub-navigation and a "pending this week" summary; shows realtime compliance notices when they arrive. */
@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe, Icon, LocalizedDatePipe],
  selector: 'app-compliance-shell-view',
  styleUrl: './compliance-shell.css',
  templateUrl: './compliance-shell.html',
})
export class ComplianceShellView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  protected readonly tabs = TABS;

  private readonly weekChecklists = computed(() => {
    // Only the first page holds the current week; another page means the history is being browsed.
    const page = this.store.checklists.data();
    return page !== null && this.store.checklists.key() === `${this.storeId()}|1` ? page.items : null;
  });
  private readonly signatureState = computed(() => {
    if (this.store.signature.key() !== this.storeId() || this.store.signature.loading() || this.store.signature.error() !== null) {
      return null;
    }
    return this.store.signature.data() === null ? ('none' as const) : ('registered' as const);
  });
  private readonly expirations = computed(() => (this.store.expirations.key() === this.storeId() ? this.store.expirations.data() : null));

  protected readonly tasks = computed(() =>
    pendingTasks({ checklists: this.weekChecklists(), expirations: this.expirations(), signature: this.signatureState(), now: new Date() }),
  );
  /** Every source answered, so an empty list really means "up to date". */
  protected readonly checkedAll = computed(() => this.weekChecklists() !== null && this.expirations() !== null && this.signatureState() !== null);
  protected readonly checkFailed = computed(
    () => this.store.checklists.error() !== null || this.store.expirations.error() !== null || this.store.signature.error() !== null,
  );

  constructor() {
    whenChanged(this.storeId, (storeId) => this.store.loadPending(storeId));
  }

  protected taskIcon(kind: PendingTaskKind): IconName {
    return TASK_ICONS[kind];
  }
}
