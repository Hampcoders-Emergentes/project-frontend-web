import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

const TABS = ['consumption', 'comparison', 'off-hours', 'costs', 'maintenance', 'reports', 'opening-hours'] as const;

/** Energy analytics section: title and sub-navigation; each tab is a lazy child route. */
@Component({
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  selector: 'app-analytics-shell-view',
  styleUrl: './analytics-shell.css',
  templateUrl: './analytics-shell.html',
})
export class AnalyticsShellView {
  protected readonly tabs = TABS;
}
