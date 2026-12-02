import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import type { Subscription } from 'rxjs';
import { MONITORING_POLL_MS, MonitoringStore } from '@monitoring/application/monitoring.store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Freshness } from '@shared/presentation/components/freshness/freshness';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { RelativeTimePipe } from '@shared/presentation/pipes/relative-time.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { redirectOnStoreNotFound } from '@shared/presentation/routing/store-not-found';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Sensor connectivity of the store (US21), polled about every 30 s. */
@Component({
  imports: [RouterLink, TranslatePipe, ErrorNotice, Freshness, StatePanel, StatusTag, LocalizedDatePipe, RelativeTimePipe],
  selector: 'app-sensor-connectivity-view',
  styleUrl: './sensor-connectivity.css',
  templateUrl: './sensor-connectivity.html',
})
export class SensorConnectivityView {
  readonly storeId = input.required<string>();
  private readonly monitoring = inject(MonitoringStore);
  protected readonly connectivity = this.monitoring.connectivity;
  /** Disconnected sensors first, so the ones that need attention are at the top. */
  protected readonly sortedSensors = computed(() =>
    [...(this.connectivity.data()?.sensors ?? [])].sort(
      (a, b) => Number(a.status === 'CONNECTED') - Number(b.status === 'CONNECTED') || a.equipmentName.localeCompare(b.equipmentName),
    ),
  );
  protected readonly pollSeconds = MONITORING_POLL_MS.connectivity / 1000;
  protected readonly online: StatusAppearance = { tone: 'info', icon: 'wifi' };
  protected readonly offline: StatusAppearance = { tone: 'neutral', icon: 'wifi-off' };

  constructor() {
    let subscription: Subscription | null = null;
    whenChanged(this.storeId, (storeId) => {
      subscription?.unsubscribe();
      subscription = this.monitoring.watchConnectivity(storeId);
    });
    inject(DestroyRef).onDestroy(() => subscription?.unsubscribe());
    redirectOnStoreNotFound(this.connectivity.error);
  }
}
