import { Injectable } from '@angular/core';
import { from, map, type Observable } from 'rxjs';
import QRCode from 'qrcode';
import { QrCodePort } from '@stores/application/ports/worker-invite.port';
import type { QrImage } from '@stores/domain/model/worker-invite';

const PNG_PREFIX = 'data:image/png;base64,';
const SIZE_PX = 512;

/** Renders QR images with the `qrcode` package; the library never leaves this adapter. */
@Injectable({ providedIn: 'root' })
export class QrCodeAdapter implements QrCodePort {
  render(payload: string): Observable<QrImage> {
    return from(
      QRCode.toDataURL(payload, { width: SIZE_PX, margin: 2, errorCorrectionLevel: 'M', color: { dark: '#000000', light: '#ffffff' } }),
    ).pipe(map((dataUrl) => ({ dataUrl, blob: toPngBlob(dataUrl) })));
  }
}

function toPngBlob(dataUrl: string): Blob {
  const binary = atob(dataUrl.startsWith(PNG_PREFIX) ? dataUrl.slice(PNG_PREFIX.length) : dataUrl);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: 'image/png' });
}
