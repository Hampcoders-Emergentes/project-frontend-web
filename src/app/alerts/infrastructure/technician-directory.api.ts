import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';
import type { Technician, TechnicianDraft } from '@alerts/domain/model/technician';
import { TechnicianDirectoryPort } from '@alerts/application/ports/technician-directory.port';

@Injectable({ providedIn: 'root' })
export class TechnicianDirectoryApi implements TechnicianDirectoryPort {
  private readonly api = inject(ApiClient);
  private path(storeId: string, technicianId?: string): string {
    return technicianId === undefined
      ? apiPath('stores', storeId, 'technicians')
      : apiPath('stores', storeId, 'technicians', technicianId);
  }

  list(storeId: string): Observable<readonly Technician[]> { return this.api.get<Technician[]>(this.path(storeId)); }
  create(storeId: string, draft: TechnicianDraft): Observable<Technician> { return this.api.post<Technician>(this.path(storeId), draft); }
  update(storeId: string, technicianId: string, draft: TechnicianDraft): Observable<Technician> { return this.api.put<Technician>(this.path(storeId, technicianId), draft); }
  setAvailability(storeId: string, technicianId: string, available: boolean): Observable<Technician> {
    return this.api.put<Technician>(`${this.path(storeId, technicianId)}/availability`, { isAvailable: available });
  }
  remove(storeId: string, technicianId: string): Observable<void> { return this.api.delete(this.path(storeId, technicianId)); }
}
