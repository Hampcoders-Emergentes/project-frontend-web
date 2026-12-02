import { inject, Injectable, signal } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { QrCodePort, WorkerInvitePort } from '@stores/application/ports/worker-invite.port';
import type { QrImage, WorkerInvite } from '@stores/domain/model/worker-invite';

/** The store's worker invite and its QR image (EL-FEAT-045). Rotation revokes the previous code. */
@Injectable({ providedIn: 'root' })
export class WorkerInviteStore {
  private readonly port = inject(WorkerInvitePort);
  private readonly qr = inject(QrCodePort);

  readonly invite = new AsyncResource<WorkerInvite>();
  readonly rotateState = new MutationState();
  private readonly qrSignal = signal<QrImage | null>(null);
  readonly qrImage = this.qrSignal.asReadonly();
  private renderedPayload: string | null = null;
  private readonly qrFailedSignal = signal(false);
  readonly qrFailed = this.qrFailedSignal.asReadonly();

  load(storeId: string): void {
    this.qrSignal.set(null);
    this.renderedPayload = null;
    this.invite.load(storeId, this.port.get(storeId));
  }

  /** Reads the invite again, keeping what is shown while it loads. */
  refresh(storeId: string): void {
    this.invite.load(storeId, this.port.get(storeId));
  }

  rotate(storeId: string, onDone: () => void): void {
    this.rotateState.run(this.port.rotate(storeId), (invite) => {
      this.invite.accept(storeId, invite);
      this.render(invite);
      onDone();
    });
  }

  /** Draws the QR of an invite; called whenever the invite payload changes. */
  render(invite: WorkerInvite): void {
    if (invite.qrPayload === this.renderedPayload) return;
    this.renderedPayload = invite.qrPayload;
    this.qrFailedSignal.set(false);
    this.qr.render(invite.qrPayload).subscribe({
      next: (image) => this.qrSignal.set(image),
      error: () => {
        this.renderedPayload = null;
        this.qrSignal.set(null);
        this.qrFailedSignal.set(true);
      },
    });
  }
}
