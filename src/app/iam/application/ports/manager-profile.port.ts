import type { Observable } from 'rxjs';
import type { ChannelPreference, ManagerProfile } from '@iam/domain/model/manager-profile';

export abstract class ManagerProfilePort {
  abstract get(): Observable<ManagerProfile>;
  abstract complete(data: Record<string, string>): Observable<ManagerProfile>;
  abstract update(data: Record<string, string>): Observable<ManagerProfile>;
  abstract uploadPicture(file: Blob, fileName: string): Observable<ManagerProfile>;
  abstract deletePicture(): Observable<void>;
  abstract getChannels(): Observable<ChannelPreference>;
  abstract setChannels(primaryChannel: ChannelPreference['primaryChannel'], fallbackChannels: readonly string[]): Observable<ChannelPreference>;
}
