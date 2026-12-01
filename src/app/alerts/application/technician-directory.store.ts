import { inject, Injectable } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import type { Technician, TechnicianDraft } from '@alerts/domain/model/technician';
import { TechnicianDirectoryPort } from '@alerts/application/ports/technician-directory.port';

@Injectable({ providedIn: 'root' })
export class TechnicianDirectoryStore {
  private readonly port = inject(TechnicianDirectoryPort);
  readonly technicians = new AsyncResource<readonly Technician[]>();
  readonly mutation = new MutationState();

  load(storeId: string): void { this.technicians.load(storeId, this.port.list(storeId)); }
  create(storeId: string, draft: TechnicianDraft, done?: () => void): void {
    this.mutation.run(this.port.create(storeId, draft), (created) => { this.technicians.patch((items) => [...items, created]); done?.(); });
  }
  update(storeId: string, id: string, draft: TechnicianDraft, done?: () => void): void {
    this.mutation.run(this.port.update(storeId, id, draft), (updated) => { this.replace(updated); done?.(); });
  }
  setAvailability(storeId: string, id: string, available: boolean): void {
    this.mutation.run(this.port.setAvailability(storeId, id, available), (updated) => this.replace(updated));
  }
  remove(storeId: string, id: string): void {
    this.mutation.run(this.port.remove(storeId, id), () => this.technicians.patch((items) => items.filter((item) => item.id !== id)));
  }
  private replace(updated: Technician): void {
    this.technicians.patch((items) => items.map((item) => item.id === updated.id ? updated : item));
  }
}
