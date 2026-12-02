import { Component, computed, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { StoreDirectoryStore } from '@stores/application/store-directory.store';
import { Icon } from '@shared/presentation/components/icon/icon';

/**
 * Header link back to the store list, store selector and live-update status. Switching navigates to the other store's dashboard
 * (the route guard verifies ownership and moves the realtime membership); the store list is loaded
 * lazily the first time the selector is rendered.
 */
@Component({
  imports: [RouterLink, TranslatePipe, Icon],
  selector: 'app-store-switcher',
  styleUrl: './store-switcher.css',
  templateUrl: './store-switcher.html',
})
export class StoreSwitcher {
  protected readonly directory = inject(StoreDirectoryStore);
  private readonly router = inject(Router);

  protected readonly live = computed(() => this.directory.realtimeStatus() === 'connected');
  /** `live` when connected, `reconnecting` while (re)connecting, otherwise `polling` (fallback). */
  protected readonly liveState = computed(() => {
    const status = this.directory.realtimeStatus();
    if (status === 'connected') {
      return 'live';
    }
    return status === 'connecting' || status === 'reconnecting' ? 'reconnecting' : 'polling';
  });
  protected readonly liveLabel = computed(() => `stores.switcher.${this.liveState()}`);
  /** The owned stores, always including the active one while the list is loading. */
  protected readonly options = computed(() => {
    const stores = this.directory.stores.data() ?? [];
    const active = this.directory.activeStore();
    return active !== null && !stores.some((store) => store.id === active.id) ? [active, ...stores] : stores;
  });

  constructor() {
    if (this.directory.stores.data() === null && !this.directory.stores.loading()) {
      this.directory.loadStores();
    }
  }

  protected switchTo(event: Event): void {
    const target = event.target;
    if (target instanceof HTMLSelectElement && target.value !== this.directory.activeStore()?.id) {
      void this.router.navigate(['/stores', target.value, 'dashboard']);
    }
  }
}
