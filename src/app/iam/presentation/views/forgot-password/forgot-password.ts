import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '@iam/application/iam-store';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';
import { PublicLayout } from '@shared/presentation/components/public-layout/public-layout';

/**
 * Requests a password-reset link. The API always answers success (no account enumeration), and the
 * email may only be logged when SMTP is not configured, so the confirmation never promises delivery.
 */
@Component({
  imports: [ReactiveFormsModule, RouterLink, TranslatePipe, PublicLayout, ErrorNotice, Icon],
  selector: 'app-forgot-password-view',
  styleUrl: '../../styles/iam-card.css',
  templateUrl: './forgot-password.html',
})
export class ForgotPasswordView {
  private readonly store = inject(IamStore);
  protected readonly state = this.store.passwordResetRequestState;
  protected readonly form = inject(NonNullableFormBuilder).group({
    email: ['', [Validators.required, Validators.email]],
  });

  constructor() {
    this.state.clear();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.requestPasswordReset(this.form.getRawValue().email);
  }
}
