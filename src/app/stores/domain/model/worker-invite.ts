/** The store's active worker invite (EL-FEAT-045): a code plus the payload encoded in the QR image. */
export interface WorkerInvite {
  readonly storeId: string;
  readonly storeName: string;
  /** Human-readable code (`EL-XXXX-YYYY`) for workers who must type it. */
  readonly inviteCode: string;
  /** The text encoded in the QR image (`electrolink://join?code=...`). */
  readonly qrPayload: string;
  readonly expiresAt: Date;
  readonly isActive: boolean;
}

/** A QR image of an invite, as a data URL for display and a PNG blob for download. */
export interface QrImage {
  readonly dataUrl: string;
  readonly blob: Blob;
}

/** A worker who joined through the invite, announced on the store channel. Informational only. */
export interface WorkerJoinedNotice {
  readonly workerId: string;
  readonly fullName: string;
}
