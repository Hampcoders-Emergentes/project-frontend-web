import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { Icon } from '@shared/presentation/components/icon/icon';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

const TABS = ['checklist', 'certificates', 'score', 'signature', 'reports'] as const;

/** OHS compliance section with sub-navigation; shows realtime compliance notices when they arrive. */
@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe, Icon, LocalizedDatePipe],
  selector: 'app-compliance-shell-view',
  styleUrl: './compliance-shell.css',
  templateUrl: './compliance-shell.html',
})
export class ComplianceShellView {
  protected readonly store = inject(ComplianceStore);
  protected readonly tabs = TABS;
}
