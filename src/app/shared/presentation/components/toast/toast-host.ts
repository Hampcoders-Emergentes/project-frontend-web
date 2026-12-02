import { Component, inject } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { Icon } from '@shared/presentation/components/icon/icon';
import { ToastCenter } from '@shared/presentation/components/toast/toast-center';

/** Renders the queued toasts in a polite live region at the bottom of the viewport. */
@Component({
  imports: [TranslatePipe, Icon],
  selector: 'app-toast-host',
  styleUrl: './toast-host.css',
  templateUrl: './toast-host.html',
})
export class ToastHost {
  protected readonly center = inject(ToastCenter);
}
