export interface ManagerProfile {
  readonly status: string;
  readonly profilePictureUrl: string | null;
  readonly firstName: string | null;
  readonly lastName: string | null;
  readonly phoneNumber: string | null;
  readonly dni: string | null;
  readonly dateOfBirth: string | null;
  readonly street: string | null;
  readonly district: string | null;
  readonly city: string | null;
  readonly country: string | null;
  readonly postalCode: string | null;
}

export interface ChannelPreference {
  readonly primaryChannel: 'EMAIL' | 'SMS' | 'WEBHOOK';
  readonly fallbackChannels: readonly string[];
  readonly availableChannels: readonly string[];
  readonly isConfigured: boolean;
}
