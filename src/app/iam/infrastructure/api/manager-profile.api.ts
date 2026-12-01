import { inject, Injectable } from '@angular/core';
import type { Observable } from 'rxjs';
import { ManagerProfilePort } from '@iam/application/ports/manager-profile.port';
import type { ChannelPreference, ManagerProfile } from '@iam/domain/model/manager-profile';
import { ApiClient } from '@shared/infrastructure/api/api-client';

@Injectable({ providedIn: 'root' })
export class ManagerProfileApi implements ManagerProfilePort {
  private readonly api = inject(ApiClient);
  get(): Observable<ManagerProfile> { return this.api.get<ManagerProfile>('/profiles/me'); }
  complete(data: Record<string, string>): Observable<ManagerProfile> { return this.api.post<ManagerProfile>('/profiles/me/complete', data); }
  update(data: Record<string, string>): Observable<ManagerProfile> { return this.api.patch<ManagerProfile>('/profiles/me/personal-data', data); }
  uploadPicture(file: Blob, fileName: string): Observable<ManagerProfile> {
    // The browser sets the multipart content type, with its boundary.
    const form = new FormData();
    form.append('file', file, fileName);
    return this.api.post<ManagerProfile>('/profiles/me/picture', form);
  }
  deletePicture(): Observable<void> { return this.api.delete('/profiles/me/photo'); }
  getChannels(): Observable<ChannelPreference> { return this.api.get<ChannelPreference>('/profiles/me/notification-channels'); }
  setChannels(primaryChannel: ChannelPreference['primaryChannel'], fallbackChannels: readonly string[]): Observable<ChannelPreference> {
    return this.api.put<ChannelPreference>('/profiles/me/notification-channels', { primaryChannel, fallbackChannels });
  }
}
