import { inject, Injectable } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { WorkerAccountsPort } from '@stores/application/ports/worker-accounts.port';
import type { WorkerAccount } from '@stores/domain/model/worker-account';
import { WorkerAccountsApi } from '@stores/infrastructure/api/worker-accounts.api';

@Injectable({ providedIn: 'root' })
export class WorkerAccountsStore {
  private readonly port = inject(WorkerAccountsPort);
  readonly workers = new AsyncResource<readonly WorkerAccount[]>();
  readonly mutation = new MutationState();
  load(storeId: string): void { this.workers.load(storeId, this.port.list(storeId)); }
  create(storeId: string, dni: string, name: string, pin: string, done: () => void): void {
    this.mutation.run(this.port.create(storeId, dni, name, pin), () => { this.load(storeId); done(); });
  }
  rename(storeId: string, id: string, name: string, done: () => void): void {
    this.mutation.run(this.port.rename(storeId, id, name), () => { this.load(storeId); done(); });
  }
  resetPin(storeId: string, id: string, pin: string, done: () => void): void {
    this.mutation.run(this.port.resetPin(storeId, id, pin), () => { this.load(storeId); done(); });
  }
  setActive(storeId: string, id: string, active: boolean): void {
    this.mutation.run(this.port.setActive(storeId, id, active), () => this.load(storeId));
  }
  remove(storeId: string, id: string, done: () => void): void {
    this.mutation.run(this.port.remove(storeId, id), () => { this.load(storeId); done(); });
  }
}

export const WORKER_ACCOUNTS_PROVIDER = { provide: WorkerAccountsPort, useExisting: WorkerAccountsApi };
