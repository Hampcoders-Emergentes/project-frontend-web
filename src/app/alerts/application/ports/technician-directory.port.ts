import type { Observable } from 'rxjs';
import type { Technician, TechnicianDraft } from '@alerts/domain/model/technician';

/** Store-scoped contact records used to assign unresolved alerts. */
export abstract class TechnicianDirectoryPort {
  abstract list(storeId: string): Observable<readonly Technician[]>;
  abstract create(storeId: string, draft: TechnicianDraft): Observable<Technician>;
  abstract update(storeId: string, technicianId: string, draft: TechnicianDraft): Observable<Technician>;
  abstract setAvailability(storeId: string, technicianId: string, available: boolean): Observable<Technician>;
  abstract remove(storeId: string, technicianId: string): Observable<void>;
}
