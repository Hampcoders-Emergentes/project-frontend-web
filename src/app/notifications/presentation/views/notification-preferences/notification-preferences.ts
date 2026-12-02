import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { type FormControl, type FormGroup, NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { NotificationPreferencesStore } from '@notifications/application/notification-preferences.store';
import {
  deliveryDependsOnConfiguration,
  fallbackChain,
  MANAGER_CHANNELS,
  NOTIFICATION_LIMITS,
  type NotificationChannel,
  type ChannelProvider,
  type NotificationRoute,
  RECIPIENT_ROLES,
  type TestableChannel,
  type RecipientRole,
  requiresDestination,
  routeProblem,
  URGENCY_LEVELS,
} from '@notifications/domain/model/notification-route';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { ToastCenter } from '@shared/presentation/components/toast/toast-center';
import { Icon } from '@shared/presentation/components/icon/icon';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

type RouteGroup = FormGroup<{
  channel: FormControl<NotificationChannel>;
  destination: FormControl<string>;
  recipientRole: FormControl<RecipientRole>;
  recipientName: FormControl<string>;
  critical: FormControl<boolean>;
  nonCritical: FormControl<boolean>;
  enabled: FormControl<boolean>;
}>;

/**
 * Notification routes of a store (US36): up to 20. The in-app feed is always on, so it is a fixed banner and
 * not a route. Managers edit Email and SMS routes, which are only delivered when the deployment can send
 * them (otherwise the API logs them), so delivery is never promised. Existing `WEBHOOK` routes are kept
 * read-only in an advanced section; new ones cannot be created here.
 */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, StatePanel, LocalizedDatePipe, Icon, StatusTag],
  selector: 'app-notification-preferences-view',
  styleUrl: './notification-preferences.css',
  templateUrl: './notification-preferences.html',
})
export class NotificationPreferencesView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(NotificationPreferencesStore);
  private readonly toasts = inject(ToastCenter);
  /** Translation keys of the test errors that carry their own `errorCode`. */
  protected readonly testErrorMessages = {
    NOTIFICATION_CHANNEL_UNAVAILABLE: 'notifications.test.unavailable',
    NOTIFICATION_PROVIDER_FAILED: 'notifications.test.providerFailed',
  } as const;
  /** Channels offered for a new route: the manager channels the deployment does not flag as legacy. */
  protected readonly channels = computed(() => MANAGER_CHANNELS.filter((channel) => !this.isLegacy(channel)));
  protected readonly roles = RECIPIENT_ROLES;
  protected readonly maxRoutes = NOTIFICATION_LIMITS.maxRoutes;
  protected readonly dependsOnConfiguration = deliveryDependsOnConfiguration;
  protected readonly needsDestination = requiresDestination;
  protected readonly submitted = signal(false);
  /** Channels that this deployment only logs: routes to them never reach anyone. */
  protected readonly logOnly = computed(() =>
    (this.store.channels.data() ?? []).filter((channel) => channel.deliveryMode === 'LOG_ONLY').map((channel) => channel.channel),
  );
  /** The fallback chain of the saved routes, following the owner's channel order. */
  protected readonly chain = computed(() => {
    const order = this.store.order.data();
    const routes = this.store.preferences.data()?.routes;
    return order === null || routes === undefined ? [] : fallbackChain(order, routes);
  });
  private readonly fb = inject(NonNullableFormBuilder);
  /** Editable routes (Email and SMS). */
  protected readonly routes = this.fb.array<RouteGroup>([]);
  /** Existing webhook routes: read-only, removable. */
  protected readonly webhooks = signal<readonly NotificationRoute[]>([]);
  /** The first manager channel this deployment can really deliver, if any. */
  protected readonly deliverableChannel = computed(() => this.channels().find((channel) => !this.logOnly().includes(channel)) ?? null);
  protected readonly routeCount = computed(() => this.routeTotal());
  private readonly routeTotal = signal(0);

  constructor() {
    whenChanged(this.storeId, (storeId) => this.store.load(storeId));
    effect(() => {
      const preferences = this.store.preferences.data();
      if (preferences !== null) {
        this.routes.clear();
        // The in-app route is always on and not editable: it is neither shown nor sent back.
        preferences.routes
          .filter((route) => !untracked(() => this.isLegacy(route.channel)) && (route.channel === 'EMAIL' || route.channel === 'SMS'))
          .forEach((route) => this.routes.push(this.group(route)));
        this.webhooks.set(preferences.routes.filter((route) => untracked(() => this.isLegacy(route.channel))));
        this.syncCount();
        this.routes.markAsPristine();
        this.submitted.set(false);
      }
    });
    redirectOnStoreNotFound(this.store.preferences.error);
  }

  /** Whether the deployment flags the channel as developer/legacy (the webhook); falls back to the known one. */
  protected isLegacy(channel: NotificationChannel): boolean {
    const readiness = this.store.channels.data()?.find((item) => item.channel === channel);
    return readiness?.legacy ?? channel === 'WEBHOOK';
  }

  protected canTest(group: RouteGroup): boolean {
    const channel = group.controls.channel.value;
    return (channel === 'EMAIL' || channel === 'SMS') && !this.isLogOnly(channel) && this.problemKey(group) === null;
  }

  protected testRoute(group: RouteGroup, index: number): void {
    const channel = group.controls.channel.value;
    if (!this.canTest(group) || (channel !== 'EMAIL' && channel !== 'SMS')) {
      return;
    }
    const target: TestableChannel = channel;
    const destination = group.controls.destination.value.trim();
    this.store.test(this.storeId(), `${index}`, { channel: target, recipient: destination === '' ? null : destination }, (result) =>
      this.toasts.show(result.status === 'QUEUED' ? 'notifications.test.queued' : 'notifications.test.sent', { recipient: result.recipient }),
    );
  }

  protected testing(index: number): boolean {
    return this.store.testState.submitting() && this.store.testedKey() === `${index}`;
  }

  protected testError(index: number) {
    return this.store.testedKey() === `${index}` ? this.store.testState.error() : null;
  }

  protected get canAdd(): boolean {
    const readinessUnknown = this.store.channels.data() === null;
    return this.routeCount() < this.maxRoutes && (readinessUnknown || this.deliverableChannel() !== null);
  }

  /** Whether this deployment really delivers the channel; unknown readiness is not reported as a problem. */
  protected isLogOnly(channel: NotificationChannel): boolean {
    return this.logOnly().includes(channel);
  }

  protected readiness(channel: NotificationChannel): {
    readonly labelKey: string;
    readonly provider: ChannelProvider | null;
    readonly appearance: StatusAppearance;
  } {
    const item = this.store.channels.data()?.find((candidate) => candidate.channel === channel);
    if (item === undefined) {
      return { labelKey: 'notifications.readiness.unknown', provider: null, appearance: { tone: 'neutral', icon: 'info-circle' } };
    }
    if (item.deliveryMode === 'LOG_ONLY') {
      return { labelKey: 'notifications.readiness.logOnly', provider: null, appearance: { tone: 'warning', icon: 'alert-triangle' } };
    }
    return item.provider === 'NONE'
      ? { labelKey: 'notifications.readiness.delivering', provider: null, appearance: { tone: 'success', icon: 'circle-check' } }
      : { labelKey: 'notifications.readiness.deliveringVia', provider: item.provider, appearance: { tone: 'success', icon: 'circle-check' } };
  }

  protected removeWebhook(index: number): void {
    this.webhooks.update((current) => current.filter((_, position) => position !== index));
    this.routes.markAsDirty();
    this.syncCount();
  }

  protected add(): void {
    if (this.canAdd) {
      this.routes.push(
        this.group({ channel: this.deliverableChannel() ?? 'EMAIL', destination: null, recipientRole: 'STORE_MANAGER', recipientName: null, urgencyLevels: ['CRITICAL'], enabled: true }),
      );
      this.syncCount();
    }
  }

  protected remove(index: number): void {
    this.routes.removeAt(index);
    this.store.testState.clear();
    this.routes.markAsDirty();
    this.syncCount();
  }

  protected problemKey(group: RouteGroup): string | null {
    const problem = routeProblem(this.toRoute(group));
    return problem === null ? null : `notifications.problems.${problem}`;
  }

  protected save(): void {
    this.submitted.set(true);
    if (this.routes.controls.some((group) => this.problemKey(group) !== null)) {
      return;
    }
    this.store.save(this.storeId(), [...this.routes.controls.map((group) => this.toRoute(group)), ...this.webhooks()]);
  }

  private syncCount(): void {
    this.routeTotal.set(this.routes.length + this.webhooks().length);
  }

  private toRoute(group: RouteGroup): NotificationRoute {
    const raw = group.getRawValue();
    return {
      channel: raw.channel,
      destination: requiresDestination(raw.channel) && raw.destination.trim() !== '' ? raw.destination.trim() : null,
      recipientRole: raw.recipientRole,
      recipientName: raw.recipientName.trim() === '' ? null : raw.recipientName.trim(),
      urgencyLevels: URGENCY_LEVELS.filter((level) => (level === 'CRITICAL' ? raw.critical : raw.nonCritical)),
      enabled: raw.enabled,
    };
  }

  private group(route: NotificationRoute): RouteGroup {
    return this.fb.group({
      channel: this.fb.control<NotificationChannel>(route.channel),
      destination: this.fb.control(route.destination ?? ''),
      recipientRole: this.fb.control<RecipientRole>(route.recipientRole),
      recipientName: this.fb.control(route.recipientName ?? ''),
      critical: this.fb.control(route.urgencyLevels.includes('CRITICAL')),
      nonCritical: this.fb.control(route.urgencyLevels.includes('NON_CRITICAL')),
      enabled: this.fb.control(route.enabled),
    });
  }
}
