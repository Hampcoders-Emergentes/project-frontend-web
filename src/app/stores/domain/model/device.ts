export interface Device {
  readonly id: string;
  readonly serialNumber: string;
  readonly firmwareVersion: string | null;
  readonly status: 'ACTIVE' | 'DECOMMISSIONED';
  readonly connectionState: 'NEVER_SEEN' | 'ONLINE' | 'OFFLINE';
  readonly lastSeenAt: Date | null;
}

export interface DeviceCredential {
  readonly device: Device;
  readonly deviceKey: string;
}
