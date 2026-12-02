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
  styleUrl: './worker-accounts.css',
  templateUrl: './worker-accounts.html',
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
