import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { merge } from 'rxjs';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { StoreChannelPort } from '@stores/application/ports/stores-ports';
import { WorkerAccountsPort } from '@stores/application/ports/worker-accounts.port';
import type { WorkerAccount } from '@stores/domain/model/worker-account';
import { WorkerAccountsApi } from '@stores/infrastructure/api/worker-accounts.api';

@Injectable({ providedIn: 'root' })
export class WorkerAccountsStore {
  private readonly port = inject(WorkerAccountsPort);
  readonly workers = new AsyncResource<readonly WorkerAccount[]>();
  readonly mutation = new MutationState();
  private storeId: string | null = null;

  /** Reloads the roster when a worker joins through the QR invite, and after a reconnect (events are not replayed). */
  constructor() {
    const channel = inject(StoreChannelPort);
    merge(channel.workerJoined$, channel.reconnected$)
      .pipe(takeUntilDestroyed(inject(DestroyRef)))
      .subscribe(() => { if (this.storeId !== null) this.load(this.storeId); });
  }

  load(storeId: string): void { this.storeId = storeId; this.workers.load(storeId, this.port.list(storeId)); }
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
