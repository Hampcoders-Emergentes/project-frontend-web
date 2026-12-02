import { Component, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { IamStore } from '@iam/application/iam-store';
import { PASSWORD_MIN_LENGTH } from '@iam/domain/model/authenticated-user';
import {
  NEW_PASSWORD_VALIDATORS,
  newPasswordErrorKey,
  passwordsMatch,
} from '@iam/presentation/password-validators';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { Icon } from '@shared/presentation/components/icon/icon';

/** Change password of the signed-in user (`PUT /users/{id}/password`). */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, ErrorNotice, Icon],
  selector: 'app-change-password-view',
  styleUrl: './change-password.css',
  templateUrl: './change-password.html',
})
export class ChangePasswordView {
  private readonly store = inject(IamStore);
  protected readonly state = this.store.passwordChangeState;
  protected readonly minLength = PASSWORD_MIN_LENGTH;
  protected readonly newPasswordErrorKey = newPasswordErrorKey;
  protected readonly form = inject(NonNullableFormBuilder).group(
    {
      currentPassword: ['', Validators.required],
      newPassword: ['', NEW_PASSWORD_VALIDATORS],
      confirmation: [''],
    },
    { validators: passwordsMatch('newPassword', 'confirmation') },
  );

  constructor() {
    this.state.clear();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { currentPassword, newPassword } = this.form.getRawValue();
    this.store.changePassword({ currentPassword, newPassword }, () => this.form.reset());
  }
}
