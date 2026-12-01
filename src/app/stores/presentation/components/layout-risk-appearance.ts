import type { StatusAppearance } from '@shared/presentation/components/status-tag/status-tag';
import type { LayoutRiskLevel } from '@stores/domain/model/store-layout';

/** Tone and icon of each risk level on the floor plan. */
export const LAYOUT_RISK_APPEARANCE: Readonly<Record<LayoutRiskLevel, StatusAppearance>> = {
  SAFE: { tone: 'success', icon: 'circle-check' },
  WARNING: { tone: 'warning', icon: 'alert-triangle' },
  CRITICAL_RISK: { tone: 'critical', icon: 'alert-octagon' },
  DISCONNECTED: { tone: 'neutral', icon: 'wifi-off' },
  UNKNOWN: { tone: 'neutral', icon: 'info-circle' },
};
