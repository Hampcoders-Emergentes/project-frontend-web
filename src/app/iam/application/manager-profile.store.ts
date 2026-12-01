import { inject, Injectable } from '@angular/core';
import { AsyncResource, MutationState } from '@shared/application/async-resource';
import { ManagerProfilePort } from '@iam/application/ports/manager-profile.port';
import type { ChannelPreference, ManagerProfile } from '@iam/domain/model/manager-profile';

@Injectable({ providedIn: 'root' })
export class ManagerProfileStore {
  private readonly port = inject(ManagerProfilePort);
  readonly profile = new AsyncResource<ManagerProfile>();
  readonly channels = new AsyncResource<ChannelPreference>();
  readonly mutation = new MutationState();
  readonly channelMutation = new MutationState();
  readonly pictureMutation = new MutationState();
  load(): void { this.profile.load('me', this.port.get()); this.channels.load('me', this.port.getChannels()); }
  save(data: Record<string, string>, complete: boolean): void {
    this.mutation.run(complete ? this.port.complete(data) : this.port.update(data), (profile) => this.profile.accept('me', profile));
  }
  uploadPicture(file: Blob, fileName: string): void {
    this.pictureMutation.run(this.port.uploadPicture(file, fileName), (profile) => this.profile.accept('me', profile));
  }
  removePicture(): void {
    this.pictureMutation.run(this.port.deletePicture(), () => this.profile.patch((profile) => ({ ...profile, profilePictureUrl: null })));
  }
  saveChannels(primary: ChannelPreference['primaryChannel'], fallback: readonly string[]): void {
    this.channelMutation.run(this.port.setChannels(primary, fallback), (channels) => this.channels.accept('me', channels));
  }
}
