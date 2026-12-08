import { router } from 'expo-router';

/** Close a modal or detail screen; falls back to the feed when it was opened from a direct link. */
export function close() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
