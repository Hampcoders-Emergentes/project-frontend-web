import { Component, inject, input, type OnInit, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { SubscriptionsStore } from '@subscriptions/application/subscriptions.store';
import {
  BILLING_CYCLES,
  type BillingCycle,
  CANCELLATION_TEXT_MAX_LENGTH,
  canCancel,
  canManageBilling,
  canUpgrade,
} from '@subscriptions/domain/model/subscription';
import {
  PAYMENT_APPEARANCE,
  SUBSCRIPTION_APPEARANCE,
  SUBSCRIPTION_ERROR_CODE_MESSAGES,
} from '@subscriptions/presentation/subscription-appearance';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Pagination } from '@shared/presentation/components/pagination/pagination';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { StatusTag } from '@shared/presentation/components/status-tag/status-tag';
import { LocalizedCurrencyPipe } from '@shared/presentation/pipes/localized-currency.pipe';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';

/** Current plan, upgrade through hosted checkout, billing portal, cancellation and payment history. */
@Component({
  imports: [
    ReactiveFormsModule, RouterLink, TranslatePipe, Dialog, ErrorNotice, Pagination, StatePanel, StatusTag,
    LocalizedCurrencyPipe, LocalizedDatePipe,
  ],
  selector: 'app-subscription-overview-view',
  styleUrl: './subscription-overview.css',
  templateUrl: './subscription-overview.html',
})
export class SubscriptionOverviewView implements OnInit {
  /** The `checkout` query parameter set on the return URLs of the hosted checkout. */
  readonly checkout = input<string>();

  protected readonly store = inject(SubscriptionsStore);
  protected readonly cycles = BILLING_CYCLES;
  protected readonly canUpgrade = canUpgrade;
  protected readonly canCancel = canCancel;
  protected readonly canManageBilling = canManageBilling;
  protected readonly statusAppearance = SUBSCRIPTION_APPEARANCE;
  protected readonly paymentAppearance = PAYMENT_APPEARANCE;
  protected readonly errorMessages = SUBSCRIPTION_ERROR_CODE_MESSAGES;
  protected readonly textMax = CANCELLATION_TEXT_MAX_LENGTH;
  protected readonly cycle = signal<BillingCycle>('MONTHLY');
  protected readonly confirmingCancellation = signal(false);

  private readonly fb = inject(NonNullableFormBuilder);
  protected readonly cancelForm = this.fb.group({
    reason: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(CANCELLATION_TEXT_MAX_LENGTH)]],
    feedback: ['', Validators.maxLength(CANCELLATION_TEXT_MAX_LENGTH)],
  });

  ngOnInit(): void {
    this.store.load();
    if (this.checkout() === 'success') {
      this.store.confirmActivation();
    }
  }

  protected openCancellation(): void {
    this.store.cancellation.clear();
    this.cancelForm.reset();
    this.confirmingCancellation.set(true);
  }

  protected submitCancellation(): void {
    if (this.cancelForm.invalid) {
      this.cancelForm.markAllAsTouched();
      return;
    }
    const raw = this.cancelForm.getRawValue();
    this.confirmingCancellation.set(false);
    this.store.cancel(raw.reason.trim(), raw.feedback.trim() || null);
  }
}
