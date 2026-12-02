import { inject, Injectable } from '@angular/core';
import type { Subscription } from 'rxjs';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { PageVisibilityPort, pollWhileVisible } from '@shared/application/polling';
import { layoutChanges, type StoreLayout } from '@stores/domain/model/store-layout';
import {
  GetStoreLayoutUseCase,
  UpdateStoreLayoutUseCase,
} from '@stores/application/use-cases/equipment-safety-use-cases';

/** How often the live view refreshes risk levels. */
const LAYOUT_POLL_MS = 30_000;

/** Floor-plan layout of the active store (US39); saves are last-write-wins and followed by a reload. */
@Injectable({ providedIn: 'root' })
export class StoreLayoutStore {
  private readonly getLayoutUseCase = inject(GetStoreLayoutUseCase);
  private readonly updateLayoutUseCase = inject(UpdateStoreLayoutUseCase);

  private readonly visibility = inject(PageVisibilityPort);

  readonly layout = new AsyncResource<StoreLayout>();
  readonly saveState = new MutationState();

  /** Keeps the layout (and its risk levels) fresh; the caller ends the returned subscription. */
  watch(storeId: string): Subscription {
    return this.layout.follow(
      storeId,
      pollWhileVisible(this.visibility, LAYOUT_POLL_MS, () => this.getLayoutUseCase.execute(storeId)),
    );
  }

  load(storeId: string): void {
    this.layout.load(storeId, this.getLayoutUseCase.execute(storeId));
  }

  save(storeId: string, edited: StoreLayout, onSaved: (saved: StoreLayout) => void): void {
    const original = this.layout.data();
    if (original === null) {
      return;
    }
    this.saveState.run(
      this.updateLayoutUseCase.execute(storeId, layoutChanges(original, edited)),
      (saved) => {
        // The user may have switched stores while the request was in flight.
        if (this.layout.key() === storeId) {
          this.layout.accept(storeId, saved);
          onSaved(saved);
        }
      },
      (error) => {
        if (error.status === 409) {
          // Dropping the stale copy also discards the editor draft built on it.
          this.layout.reset();
          this.load(storeId);
        }
      },
    );
  }
}
