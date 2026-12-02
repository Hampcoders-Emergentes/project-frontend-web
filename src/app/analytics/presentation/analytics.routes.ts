import type { Routes } from '@angular/router';

/** `/stores/:storeId/analytics/...` (US24-US29). */
export const AnalyticsRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./views/analytics-shell/analytics-shell').then((m) => m.AnalyticsShellView),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'consumption' },
      { path: 'consumption', loadComponent: () => import('./views/consumption/consumption').then((m) => m.ConsumptionView) },
      { path: 'comparison', loadComponent: () => import('./views/comparison/comparison').then((m) => m.ComparisonView) },
      { path: 'off-hours', loadComponent: () => import('./views/off-hours/off-hours').then((m) => m.OffHoursView) },
      { path: 'costs', loadComponent: () => import('./views/costs/costs').then((m) => m.CostsView) },
      { path: 'maintenance', loadComponent: () => import('./views/maintenance/maintenance').then((m) => m.MaintenanceView) },
      { path: 'reports', loadComponent: () => import('./views/energy-reports/energy-reports').then((m) => m.EnergyReportsView) },
      { path: 'opening-hours', loadComponent: () => import('./views/opening-hours/opening-hours').then((m) => m.OpeningHoursView) },
    ],
  },
];
