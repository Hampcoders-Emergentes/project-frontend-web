import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { WorkerAccountsPort } from '@stores/application/ports/worker-accounts.port';
import type { WorkerAccount } from '@stores/domain/model/worker-account';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';

interface WorkerResponse {
  workerId: string; dni: string; fullName: string; status: 'ACTIVE' | 'SUSPENDED'; isLocked: boolean; lockedUntilUtc: string | null;
}
const toWorker = (r: WorkerResponse): WorkerAccount => ({ workerId: r.workerId, dni: r.dni, fullName: r.fullName,
  status: r.status, isLocked: r.isLocked, lockedUntil: r.lockedUntilUtc ? new Date(r.lockedUntilUtc) : null });

@Injectable({ providedIn: 'root' })
export class WorkerAccountsApi implements WorkerAccountsPort {
  private readonly api = inject(ApiClient);
  private base(storeId: string): string { return apiPath('stores', storeId, 'workers'); }
  private worker(storeId: string, workerId: string): string { return apiPath('stores', storeId, 'workers', workerId); }

  list(storeId: string): Observable<readonly WorkerAccount[]> { return this.api.get<WorkerResponse[]>(this.base(storeId)).pipe(map((r) => r.map(toWorker))); }
  create(storeId: string, dni: string, fullName: string, pin: string): Observable<WorkerAccount> {
    return this.api.post<WorkerResponse>(this.base(storeId), { dni, fullName, pin }).pipe(map(toWorker));
  }
  rename(storeId: string, workerId: string, fullName: string): Observable<WorkerAccount> {
    return this.api.patch<WorkerResponse>(this.worker(storeId, workerId), { fullName }).pipe(map(toWorker));
  }
  resetPin(storeId: string, workerId: string, pin: string): Observable<WorkerAccount> {
    return this.api.put<WorkerResponse>(`${this.worker(storeId, workerId)}/pin`, { pin }).pipe(map(toWorker));
  }
  setActive(storeId: string, workerId: string, active: boolean): Observable<WorkerAccount> {
    return this.api.post<WorkerResponse>(`${this.worker(storeId, workerId)}/${active ? 'activation' : 'deactivation'}`, {}).pipe(map(toWorker));
  }
  remove(storeId: string, workerId: string): Observable<void> { return this.api.delete(this.worker(storeId, workerId)); }
}
