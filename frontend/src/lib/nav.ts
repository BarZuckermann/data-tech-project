import type { ImperativeRouter } from 'expo-router';

/**
 * Goes back, or to the home screen when there is nothing to go back to
 * (the page was refreshed or opened from a link, so it has no history).
 */
export function goBack(router: ImperativeRouter) {
  if (router.canGoBack()) router.back();
  else router.replace('/home');
}
