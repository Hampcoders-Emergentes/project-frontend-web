import { Component, DestroyRef, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { TranslatePipe } from '@ngx-translate/core';
import { ComplianceStore } from '@compliance/application/compliance.store';
import { SIGNATURE_MAX_BASE64_LENGTH } from '@compliance/domain/model/compliance';
import { SignaturePad } from '@compliance/presentation/components/signature-pad/signature-pad';
import { ErrorNotice } from '@shared/presentation/components/error-notice/error-notice';
import { StatePanel } from '@shared/presentation/components/state-panel/state-panel';
import { LocalizedDatePipe } from '@shared/presentation/pipes/localized-date.pipe';
import { whenChanged } from '@shared/presentation/routing/when-changed';

/** Manager digital signature (US40), embedded by the API in OHS reports. */
@Component({
  imports: [ReactiveFormsModule, TranslatePipe, SignaturePad, ErrorNotice, StatePanel, LocalizedDatePipe],
  selector: 'app-signature-view',
  styleUrl: './signature.css',
  templateUrl: './signature.html',
})
export class SignatureView {
  readonly storeId = input.required<string>();
  protected readonly store = inject(ComplianceStore);
  protected readonly image = signal<string | null>(null);
  protected readonly imageProblem = signal<string | null>(null);
  protected readonly previewUrl = signal<string | null>(null);
  protected readonly previewLoading = signal(false);
  private readonly pad = viewChild(SignaturePad);
  protected readonly form = inject(NonNullableFormBuilder).group({
    signerName: ['', [Validators.required, Validators.pattern(/\S/)]],
    signerTitle: ['', [Validators.required, Validators.pattern(/\S/)]],
  });

  constructor() {
    whenChanged(this.storeId, () => this.load());
    inject(DestroyRef).onDestroy(() => this.releasePreview());
    // The registered signature is shown right away, and its signer fills the form so replacing it only needs a new drawing.
    effect(() => {
      const current = this.store.signature.data();
      if (current === null) {
        return;
      }
      untracked(() => {
        if (this.previewUrl() === null && !this.previewLoading()) {
          this.preview();
        }
        if (!this.form.dirty) {
          this.form.patchValue({ signerName: current.signerName, signerTitle: current.signerTitle });
        }
      });
    });
  }

  protected load(): void {
    this.releasePreview();
    this.store.signatureState.clear();
    this.store.loadSignature(this.storeId());
  }

  protected preview(): void {
    this.previewLoading.set(true);
    this.store.previewSignature(
      this.storeId(),
      (url) => {
        this.previewLoading.set(false);
        this.previewUrl.set(url);
      },
      () => this.previewLoading.set(false),
    );
  }

  protected submit(): void {
    this.form.markAllAsTouched();
    const image = this.image();
    const problem = image === null ? 'compliance.signature.required' : image.length > SIGNATURE_MAX_BASE64_LENGTH ? 'compliance.signature.tooLarge' : null;
    this.imageProblem.set(problem);
    if (this.form.invalid || problem !== null || image === null) {
      return;
    }
    const { signerName, signerTitle } = this.form.getRawValue();
    this.store.registerSignature(this.storeId(), signerName, signerTitle, image, () => {
      this.releasePreview();
      this.image.set(null);
      this.pad()?.clear();
    });
  }

  private releasePreview(): void {
    const url = this.previewUrl();
    if (url !== null) {
      this.store.releasePreview(url);
      this.previewUrl.set(null);
    }
  }
}
