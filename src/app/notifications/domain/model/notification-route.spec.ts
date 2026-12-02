import { describe, expect, it } from 'vitest';
import { fallbackChain, type NotificationChannel, type NotificationRoute } from './notification-route';

const route = (channel: NotificationChannel, enabled = true): NotificationRoute => ({
  channel,
  destination: null,
  recipientRole: 'STORE_MANAGER',
  recipientName: null,
  urgencyLevels: ['CRITICAL'],
  enabled,
});

describe('fallbackChain', () => {
  it('follows the owner order restricted to channels with an enabled route', () => {
    const chain = fallbackChain(['EMAIL', 'SMS', 'WEBHOOK'], [route('SMS'), route('EMAIL')]);
    expect(chain).toEqual([
      { tier: 0, channel: 'EMAIL' },
      { tier: 1, channel: 'SMS' },
    ]);
  });

  it('ignores disabled routes and the always-on in-app channel', () => {
    const chain = fallbackChain(['SMS', 'EMAIL'], [route('EMAIL', false), route('DASHBOARD_PUSH'), route('SMS')]);
    expect(chain).toEqual([{ tier: 0, channel: 'SMS' }]);
  });

  it('is empty without external routes', () => {
    expect(fallbackChain(['EMAIL'], [])).toEqual([]);
  });
});
