import type { Observable } from 'rxjs';
import type { WorkerAccount } from '@stores/domain/model/worker-account';

export abstract class WorkerAccountsPort {
  abstract list(storeId: string): Observable<readonly WorkerAccount[]>;
  abstract create(storeId: string, dni: string, fullName: string, pin: string): Observable<WorkerAccount>;
  abstract rename(storeId: string, workerId: string, fullName: string): Observable<WorkerAccount>;
  abstract resetPin(storeId: string, workerId: string, pin: string): Observable<WorkerAccount>;
  abstract setActive(storeId: string, workerId: string, active: boolean): Observable<WorkerAccount>;
  abstract remove(storeId: string, workerId: string): Observable<void>;
}
