// Notification `url`s are written server-side as web paths, e.g.
// `/applications/{id}?section=interviews` (see
// apps/api/src/use-cases/push/SendPushNotificationsUseCase.ts). Mobile has no
// browser to follow that link, so this maps the one shape we actually emit
// (an application deep link) onto the equivalent Expo Router path, dropping
// the web-only `?section=` query since the mobile detail screen has no
// matching section param. It opens in the Applications tab (JEF-291). The
// `(tabs)` group is not what selects that tab: groups are optional when
// expo-router matches a path, and until the Home tab's copy moved under
// `dashboard/` (JEF-750) this path opened the Home tab instead.
export function resolveNotificationRoute(url: string | null): string | null {
  if (!url) return null;
  const match = /^\/applications\/([^/?]+)/.exec(url);
  if (!match) return null;
  return `/(tabs)/applications/${match[1]}`;
}
