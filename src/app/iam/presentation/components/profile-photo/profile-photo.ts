import { Component, computed, input, output, signal } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import type { AppError } from '@shared/application/app-error';
import { PROFILE_PHOTO_TYPES, type ProfilePhotoProblem, profilePhotoProblem } from '@iam/domain/model/profile-photo';
import { Dialog } from '@shared/presentation/components/dialog/dialog';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';

/** The manager's profile photo: preview, upload of a new file, and removal after confirmation. */
@Component({
  imports: [TranslatePipe, Dialog, ErrorNotice],
  selector: 'app-profile-photo',
  styleUrl: './profile-photo.css',
  templateUrl: './profile-photo.html',
})
export class ProfilePhoto {
  readonly pictureUrl = input<string | null>(null);
  readonly submitting = input(false);
  readonly error = input<AppError | null>(null);
  readonly upload = output<File>();
  readonly remove = output<void>();

  protected readonly accept = PROFILE_PHOTO_TYPES.join(',');
  protected readonly problem = signal<ProfilePhotoProblem | null>(null);
  protected readonly confirming = signal(false);
  protected readonly unsupported = computed(
    () => this.error()?.fields?.['file']?.includes('UNSUPPORTED_FORMAT') ?? false,
  );

  protected choose(field: HTMLInputElement): void {
    const file = field.files?.[0];
    if (!file) return;
    const problem = profilePhotoProblem(file);
    this.problem.set(problem);
    if (problem === null) this.upload.emit(file);
    // Lets the same file be chosen again after a failure.
    field.value = '';
  }

  protected confirmRemoval(): void {
    this.confirming.set(false);
    this.problem.set(null);
    this.remove.emit();
  }
}
