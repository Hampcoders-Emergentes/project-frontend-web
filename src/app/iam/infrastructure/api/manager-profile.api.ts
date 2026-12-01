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
  getChannels(): Observable<ChannelPreference> { return this.api.get<ChannelPreference>('/profiles/me/notification-channels'); }
  setChannels(primaryChannel: ChannelPreference['primaryChannel'], fallbackChannels: readonly string[]): Observable<ChannelPreference> {
    return this.api.put<ChannelPreference>('/profiles/me/notification-channels', { primaryChannel, fallbackChannels });
  }
}
