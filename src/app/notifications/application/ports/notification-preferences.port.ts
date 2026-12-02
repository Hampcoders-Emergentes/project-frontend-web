import type { Observable } from 'rxjs';
import type {
  ChannelReadiness,
  NotificationPreferences,
  NotificationRoute,
  TestNotificationRequest,
  TestNotificationResult,
} from '@notifications/domain/model/notification-route';

/** Store notification preferences; `PUT` replaces the whole route list (last write wins). */
export abstract class NotificationPreferencesPort {
  abstract getChannels(): Observable<readonly ChannelReadiness[]>;
  abstract get(storeId: string): Observable<NotificationPreferences>;
  /** Sends a labelled test message through the same adapters real alerts use. */
  abstract testRoute(storeId: string, request: TestNotificationRequest): Observable<TestNotificationResult>;
  abstract update(storeId: string, routes: readonly NotificationRoute[]): Observable<NotificationPreferences>;
}
