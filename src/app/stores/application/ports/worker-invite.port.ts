import type { Observable } from 'rxjs';
import type { QrImage, WorkerInvite } from '@stores/domain/model/worker-invite';

/** The store's worker invite. Owner only: a `404` means the store does not exist or is not owned. */
export abstract class WorkerInvitePort {
  /** Returns the active invite; the API issues one when missing or expired. */
  abstract get(storeId: string): Observable<WorkerInvite>;
  /** Revokes the active invite and returns a fresh one; the old QR then answers `410`. */
  abstract rotate(storeId: string): Observable<WorkerInvite>;
}

/** Draws an invite payload as a QR image. */
export abstract class QrCodePort {
  abstract render(payload: string): Observable<QrImage>;
}
