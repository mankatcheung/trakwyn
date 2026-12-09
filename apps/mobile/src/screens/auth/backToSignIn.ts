import type { useRouter } from 'expo-router';

type AuthRouter = Pick<ReturnType<typeof useRouter>, 'back' | 'canGoBack' | 'replace'>;

/**
 * Leaves Register or Forgot password for the sign-in screen (JEF-750).
 *
 * Both are pushed from Login, so going back returns to that same screen.
 * Pushing `/login` instead stacked a second Login on top, and Back from it
 * reopened the screen the user had just left. With nothing behind (opened from a
 * link), Login replaces the screen rather than piling up.
 */
export function backToSignIn(router: AuthRouter): void {
  if (router.canGoBack()) {
    router.back();
    return;
  }
  router.replace('/login');
}
