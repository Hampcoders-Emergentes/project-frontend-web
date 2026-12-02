import { inject, Injectable, signal } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { DeliveryOrderPort } from '@notifications/application/ports/delivery-order.port';
import { NotificationPreferencesPort } from '@notifications/application/ports/notification-preferences.port';
import type {
  ChannelReadiness,
  ExternalChannel,
  NotificationPreferences,
  NotificationRoute,
  TestNotificationRequest,
  TestNotificationResult,
} from '@notifications/domain/model/notification-route';
import {
  GetNotificationPreferencesUseCase,
  UpdateNotificationPreferencesUseCase,
} from '@notifications/application/use-cases/notification-preferences-use-cases';

/** Notification-channel preferences state (US36). */
@Injectable({ providedIn: 'root' })
export class NotificationPreferencesStore {
  private readonly getUseCase = inject(GetNotificationPreferencesUseCase);
  private readonly updateUseCase = inject(UpdateNotificationPreferencesUseCase);
  private readonly port = inject(NotificationPreferencesPort);
  private readonly deliveryOrder = inject(DeliveryOrderPort);

  readonly preferences = new AsyncResource<NotificationPreferences>();
  readonly channels = new AsyncResource<readonly ChannelReadiness[]>();
  /** The owner's ranked external channels; a failure only hides the fallback chain. */
  readonly order = new AsyncResource<readonly ExternalChannel[]>();
  readonly saveState = new MutationState();
  readonly testState = new MutationState();
  private readonly testedKeySignal = signal<string | null>(null);
  /** The route being tested, so only its button shows progress and feedback. */
  readonly testedKey = this.testedKeySignal.asReadonly();

  load(storeId: string): void {
    this.saveState.clear();
    this.preferences.load(storeId, this.getUseCase.execute(storeId));
    this.channels.load('readiness', this.port.getChannels());
    this.order.load('order', this.deliveryOrder.getOrder());
  }

  /** Sends a test message for a route; `done` gets the result (the caller shows the toast). */
  test(storeId: string, key: string, request: TestNotificationRequest, done: (result: TestNotificationResult) => void): void {
    this.testedKeySignal.set(key);
    this.testState.run(this.port.testRoute(storeId, request), done);
  }

  save(storeId: string, routes: readonly NotificationRoute[]): void {
    this.saveState.run(this.updateUseCase.execute(storeId, routes), (saved) => this.preferences.accept(storeId, saved));
  }
}
