/**
 * The bottom tab bar (Feed, Crew, Explore, Challenges, Map, Profile).
 * Everything inside (tabs) needs a session: signed-out visitors are sent to /welcome,
 * which offers sign-up, sign-in or guest browsing. The tab bar itself is drawn by
 * <TabBar> in components/Chrome.tsx; the header (logo, new post, messages) by <BrandHeader>.
 */
import { Redirect, Tabs } from 'expo-router';
import { BrandHeader, TabBar } from '@/components/Chrome';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

export default function TabsLayout() {
  const signedIn = useApp((s) => s.auth === 'signedIn');
  // Signed out (and not browsing as a guest): back to the welcome screen, which offers sign-up, sign-in or guest.
  if (!signedIn) return <Redirect href="/welcome" />;
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ header: () => <BrandHeader />, sceneStyle: { backgroundColor: colors.bg } }}>
      <Tabs.Screen name="index" options={{ title: 'Feed' }} />
      <Tabs.Screen name="crew" options={{ title: 'Crew' }} />
      <Tabs.Screen name="hubs" options={{ title: 'Explore' }} />
      <Tabs.Screen name="challenges" options={{ title: 'Challenges' }} />
      <Tabs.Screen name="map" options={{ title: 'Map' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
