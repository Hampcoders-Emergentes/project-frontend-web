import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { MonitoringPort } from '@monitoring/application/ports/monitoring.port';
import { TelemetryStreamPort } from '@monitoring/application/ports/telemetry-stream.port';
import { MonitoringApi } from '@monitoring/infrastructure/monitoring-api';
import { TelemetryStreamAdapter } from '@monitoring/infrastructure/realtime/telemetry-stream.adapter';

/** Binds the monitoring ports to their adapters. */
export function provideMonitoring(): EnvironmentProviders {
  return makeEnvironmentProviders([
    { provide: MonitoringPort, useExisting: MonitoringApi },
    { provide: TelemetryStreamPort, useExisting: TelemetryStreamAdapter },
  ]);
}
