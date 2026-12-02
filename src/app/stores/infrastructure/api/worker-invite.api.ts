import { inject, Injectable } from '@angular/core';
import { map, type Observable } from 'rxjs';
import { ApiClient } from '@shared/infrastructure/api/api-client';
import { apiPath } from '@shared/infrastructure/api/api-url';
import { WorkerInvitePort } from '@stores/application/ports/worker-invite.port';
import type { WorkerInvite } from '@stores/domain/model/worker-invite';

interface WorkerInviteResponse {
  storeId: string;
  storeName: string;
  inviteCode: string;
  qrPayload: string;
  expiresAtUtc: string;
  isActive: boolean;
}

const toInvite = (r: WorkerInviteResponse): WorkerInvite => ({
  storeId: r.storeId,
  storeName: r.storeName,
  inviteCode: r.inviteCode,
  qrPayload: r.qrPayload,
  expiresAt: new Date(r.expiresAtUtc),
  isActive: r.isActive,
});

@Injectable({ providedIn: 'root' })
export class WorkerInviteApi implements WorkerInvitePort {
  private readonly api = inject(ApiClient);

  get(storeId: string): Observable<WorkerInvite> {
    return this.api.get<WorkerInviteResponse>(apiPath('stores', storeId, 'worker-invite')).pipe(map(toInvite));
  }

  rotate(storeId: string): Observable<WorkerInvite> {
    return this.api
      .post<WorkerInviteResponse>(apiPath('stores', storeId, 'worker-invite', 'rotate'), {})
      .pipe(map(toInvite));
  }
}
