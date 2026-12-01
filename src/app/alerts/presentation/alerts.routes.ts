import type { Routes } from '@angular/router';

/** `/stores/:storeId/alerts`. */
export const AlertsRoutes: Routes = [
  { path: '', loadComponent: () => import('./views/alert-center/alert-center').then((m) => m.AlertCenterView) },
  { path: 'technicians', loadComponent: () => import('./views/technician-directory/technician-directory').then((m) => m.TechnicianDirectoryView) },
];
