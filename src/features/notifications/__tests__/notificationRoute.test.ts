import { getNotificationRoute } from '../utils/notificationRoute';

describe('getNotificationRoute', () => {
  it('returns an in-app route', () => {
    expect(getNotificationRoute({ route: '/outing/abc' })).toBe('/outing/abc');
    expect(getNotificationRoute({ route: '/(tabs)/profil' })).toBe('/(tabs)/profil');
  });

  it('ignores payloads without a usable route', () => {
    expect(getNotificationRoute(undefined)).toBeNull();
    expect(getNotificationRoute(null)).toBeNull();
    expect(getNotificationRoute('route')).toBeNull();
    expect(getNotificationRoute({})).toBeNull();
    expect(getNotificationRoute({ route: 42 })).toBeNull();
  });

  it('refuses anything that is not an absolute in-app path', () => {
    expect(getNotificationRoute({ route: 'outing/abc' })).toBeNull();
    expect(getNotificationRoute({ route: '//evil.example.com' })).toBeNull();
    expect(getNotificationRoute({ route: 'https://evil.example.com' })).toBeNull();
    expect(getNotificationRoute({ route: '/redirect?to=https://evil.example.com' })).toBeNull();
  });
});
