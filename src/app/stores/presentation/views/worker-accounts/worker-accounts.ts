import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { WorkerAccountsStore } from '@stores/application/worker-accounts.store';
import { validWorkerPin, type WorkerAccount } from '@stores/domain/model/worker-account';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag, type StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import { whenChanged } from '@shared/presentation/routing/when-changed';

@Component({
  selector: 'app-worker-accounts-view',
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, Dialog, ErrorNotice, StatePanel, StatusTag],
  template: `
    <div class="ui-stack">
      <header class="ui-page-header"><div><h1 class="ui-page-header__title">{{ 'stores.workers.title' | translate }}</h1>
        <p class="ui-page-header__subtitle">{{ 'stores.workers.subtitle' | translate }}</p></div>
        <a class="ui-button ui-button--secondary" [routerLink]="['/stores', storeId(), 'setup', 'areas']">{{ 'stores.hierarchy.title' | translate }}</a>
      </header>
      @if (workers.mutation.error(); as failure) { <app-error-notice [error]="failure" /> }
      @if (workers.workers.initialLoading()) { <app-state-panel kind="loading" [heading]="'shared.states.loading' | translate" /> }
      @else if (workers.workers.error(); as failure) { <app-error-notice [error]="failure" [retryable]="true" (retry)="workers.load(storeId())" /> }
      @else if (workers.workers.data(); as accounts) {
        @if (accounts.length === 0) {
          <app-state-panel kind="empty" [heading]="'stores.workers.empty' | translate" [message]="'stores.workers.emptyMessage' | translate" />
        } @else {
          <div class="ui-table-wrap" role="region" tabindex="0" [attr.aria-label]="'stores.workers.title' | translate">
            <table class="ui-table">
              <thead><tr>
                <th scope="col">{{ 'stores.workers.name' | translate }}</th>
                <th scope="col">DNI</th>
                <th scope="col">{{ 'stores.workers.state' | translate }}</th>
                <th scope="col"><span class="sr-only">{{ 'shared.labels.actions' | translate }}</span></th>
              </tr></thead>
              <tbody>
                @for (worker of accounts; track worker.workerId) {
                  <tr>
                    <th scope="row">{{ worker.fullName }}</th>
                    <td class="tnum">{{ worker.dni }}</td>
                    <td>
                      <div class="ui-actions">
                        <app-status-tag [label]="'stores.workers.status.' + worker.status | translate" [appearance]="statusAppearance[worker.status]" />
                        @if (worker.isLocked) {
                          <app-status-tag [label]="'stores.workers.locked' | translate" [appearance]="lockedAppearance" />
                        }
                      </div>
                    </td>
                    <td>
                      <div class="ui-actions">
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" (click)="openPin(worker)">{{ (worker.isLocked ? 'stores.workers.unlock' : 'stores.workers.resetPin') | translate }}<span class="sr-only"> {{ worker.fullName }}</span></button>
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" (click)="openRename(worker)">{{ 'stores.workers.rename' | translate }}<span class="sr-only"> {{ worker.fullName }}</span></button>
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" [disabled]="workers.mutation.submitting()" (click)="workers.setActive(storeId(), worker.workerId, worker.status !== 'ACTIVE')">{{ (worker.status === 'ACTIVE' ? 'stores.workers.deactivate' : 'stores.workers.activate') | translate }}<span class="sr-only"> {{ worker.fullName }}</span></button>
                        <button class="ui-button ui-button--ghost ui-button--small" type="button" (click)="removing.set(worker)">{{ 'shared.actions.remove' | translate }}<span class="sr-only"> {{ worker.fullName }}</span></button>
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      }
      <section class="ui-card ui-stack"><h2>{{ 'stores.workers.create' | translate }}</h2>
        <form class="ui-form" [formGroup]="createForm" (ngSubmit)="create()" novalidate>
          <div class="ui-form-grid">
            <div class="ui-field"><label class="ui-field__label" for="worker-dni">DNI</label><input class="ui-input" id="worker-dni" formControlName="dni" inputmode="numeric" maxlength="8" autocomplete="off" /></div>
            <div class="ui-field"><label class="ui-field__label" for="worker-name">{{ 'stores.workers.name' | translate }}</label><input class="ui-input" id="worker-name" formControlName="fullName" /></div>
            <div class="ui-field"><label class="ui-field__label" for="worker-pin">PIN</label><input class="ui-input" id="worker-pin" type="password" formControlName="pin" inputmode="numeric" maxlength="4" autocomplete="new-password" aria-describedby="worker-pin-hint" />
              <p class="ui-field__hint" id="worker-pin-hint">{{ 'stores.workers.pinHint' | translate }}</p></div>
          </div>
          @if (createForm.touched && (createForm.invalid || !validPin(createForm.controls.pin.value))) { <p class="ui-field__error" role="alert">{{ 'stores.workers.invalid' | translate }}</p> }
          <button class="ui-button" type="submit" [disabled]="workers.mutation.submitting()">{{ 'stores.workers.create' | translate }}</button>
        </form>
      </section>
      @if (editing(); as worker) {
        <app-dialog [heading]="'stores.workers.rename' | translate" (closed)="editing.set(null)">
          <form class="ui-form" [formGroup]="renameForm" (ngSubmit)="rename(worker)">
            <label class="ui-field__label" for="worker-new-name">{{ 'stores.workers.name' | translate }}</label>
            <input class="ui-input" id="worker-new-name" formControlName="fullName" />
            <button class="ui-button" type="submit" [disabled]="workers.mutation.submitting()">{{ 'shared.actions.save' | translate }}</button>
          </form>
        </app-dialog>
      }
      @if (pinWorker(); as worker) {
        <app-dialog [heading]="'stores.workers.resetPinNamed' | translate: { name: worker.fullName }" [description]="'stores.workers.resetPinHint' | translate" (closed)="pinWorker.set(null)">
          <form class="ui-form" [formGroup]="pinForm" (ngSubmit)="resetPin(worker)">
            <label class="ui-field__label" for="worker-new-pin">{{ 'stores.workers.newPin' | translate }}</label>
            <input class="ui-input" id="worker-new-pin" type="password" formControlName="pin" inputmode="numeric" maxlength="4" autocomplete="new-password" />
            @if (pinForm.touched && !validPin(pinForm.controls.pin.value)) { <p class="ui-field__error">{{ 'stores.workers.pinInvalid' | translate }}</p> }
            <button class="ui-button" type="submit" [disabled]="workers.mutation.submitting()">{{ 'shared.actions.save' | translate }}</button>
          </form>
        </app-dialog>
      }
      @if (removing(); as worker) {
        <app-dialog [heading]="'stores.workers.removeTitle' | translate" [description]="'stores.workers.removeMessage' | translate: { name: worker.fullName }" (closed)="removing.set(null)">
          <button dialogActions class="ui-button ui-button--secondary" type="button" (click)="removing.set(null)">{{ 'shared.actions.cancel' | translate }}</button>
          <button dialogActions class="ui-button" type="button" [disabled]="workers.mutation.submitting()" (click)="workers.remove(storeId(), worker.workerId, () => removing.set(null))">{{ 'shared.actions.remove' | translate }}</button>
        </app-dialog>
      }
    </div>
  `,
})
export class WorkerAccountsView {
  readonly storeId = input.required<string>();
  protected readonly workers = inject(WorkerAccountsStore);
  protected readonly editing = signal<WorkerAccount | null>(null);
  protected readonly pinWorker = signal<WorkerAccount | null>(null);
  protected readonly removing = signal<WorkerAccount | null>(null);
  protected readonly validPin = validWorkerPin;
  protected readonly statusAppearance: Readonly<Record<WorkerAccount['status'], StatusAppearance>> = {
    ACTIVE: { tone: 'success', icon: 'circle-check' },
    SUSPENDED: { tone: 'neutral', icon: 'player-pause' },
  };
  protected readonly lockedAppearance: StatusAppearance = { tone: 'warning', icon: 'lock' };
  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly createForm = this.fb.group({ dni: ['', [Validators.required, Validators.pattern(/^\d{8}$/)]],
    fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]], pin: ['', [Validators.required, Validators.pattern(/^\d{4}$/)]] });
  protected readonly renameForm = this.fb.group({ fullName: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(120)]] });
  protected readonly pinForm = this.fb.group({ pin: ['', [Validators.required, Validators.pattern(/^\d{4}$/)]] });

  constructor() { whenChanged(this.storeId, (id) => this.workers.load(id)); }
  protected create(): void {
    this.createForm.markAllAsTouched();
    if (this.createForm.invalid || !validWorkerPin(this.createForm.controls.pin.value)) return;
    const raw = this.createForm.getRawValue();
    this.workers.create(this.storeId(), raw.dni, raw.fullName.trim(), raw.pin, () => this.createForm.reset());
  }
  protected openRename(worker: WorkerAccount): void { this.editing.set(worker); this.renameForm.setValue({ fullName: worker.fullName }); }
  protected rename(worker: WorkerAccount): void {
    this.renameForm.markAllAsTouched(); if (this.renameForm.invalid) return;
    this.workers.rename(this.storeId(), worker.workerId, this.renameForm.controls.fullName.value.trim(), () => this.editing.set(null));
  }
  protected openPin(worker: WorkerAccount): void { this.pinWorker.set(worker); this.pinForm.reset(); }
  protected resetPin(worker: WorkerAccount): void {
    this.pinForm.markAllAsTouched(); if (this.pinForm.invalid || !validWorkerPin(this.pinForm.controls.pin.value)) return;
    this.workers.resetPin(this.storeId(), worker.workerId, this.pinForm.controls.pin.value, () => { this.pinForm.reset(); this.pinWorker.set(null); });
  }
}
