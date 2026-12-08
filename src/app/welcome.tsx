/** First-launch welcome screen in the chalet style. */
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlpineScene } from '@/components/AlpineScene';
import { Wordmark } from '@/components/Chrome';
import { Icon, type IconName } from '@/components/Icon';
import { Button, T } from '@/components/ui';
import { friendlyGuestError } from '@/lib/authErrors';
import { useApp } from '@/store/useApp';
import { colors, radius } from '@/theme';

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: 'crew', title: 'Find your ride crew', body: 'Match with skiers and riders at your mountain and your level.' },
  { icon: 'trophy', title: 'Earn your badges', body: 'Weekly challenges, a season leaderboard and badges to collect.' },
  { icon: 'map', title: 'Track every run', body: 'Record your day with GPS: runs, vertical, distance and top speed.' },
];

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { setOnboarded, continueAsGuest } = useApp.getState();
  const [guestBusy, setGuestBusy] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);

  const enter = (signIn?: boolean) => {
    setOnboarded(true);
    router.push({ pathname: '/sign-in', params: { mode: signIn ? 'in' : 'up' } });
  };
  const guest = async () => {
    setGuestBusy(true); setGuestError(null);
    try {
      await continueAsGuest();
      setOnboarded(true);
      router.replace('/');
    } catch (e) {
      setGuestError(friendlyGuestError(e));
    } finally {
      setGuestBusy(false);
    }
  };

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }} bounces={false}>
      <View style={{ zIndex: 2 }}>
        <View style={[styles.top, { paddingTop: insets.top + 14 }]}>
          <Wordmark size={30} />
          <T w={600} size={11} color={colors.gold} style={styles.est}>EST. 2026 · FOR THE MOUNTAINS</T>
        </View>
      </View>
      <AlpineScene height={Math.max(220, Math.min(340, height * 0.38))} />

      <View style={styles.body}>
        <T display w={700} size={34} style={styles.title}>Your mountain.{'\n'}Your crew.</T>
        <T size={15} color={colors.text} style={styles.lede}>
          FoPOW is the lodge for everyone who lives for snow: share your days, find people to ride with and see what the mountain is doing right now.
        </T>

        <View style={styles.features}>
          {FEATURES.map((f) => (
            <View key={f.title} style={styles.feature}>
              <View style={styles.badge}><Icon name={f.icon} size={20} color={colors.accent} strokeWidth={2} /></View>
              <View style={{ flex: 1 }}>
                <T display w={700} size={17}>{f.title}</T>
                <T size={13} color={colors.text} style={{ marginTop: 1 }}>{f.body}</T>
              </View>
            </View>
          ))}
        </View>

        <Button label="Create free account" onPress={() => enter()} />
        <Button label="Sign in" variant="secondary" onPress={() => enter(true)} style={{ marginTop: 10 }} />
        <Button label={guestBusy ? 'Opening the mountain…' : 'Continue as guest'} variant="ghost" onPress={guest} disabled={guestBusy} style={{ marginTop: 10 }} />
        {guestError && <T size={13} color={colors.red} style={{ textAlign: 'center', marginTop: 10 }} accessibilityLiveRegion="polite">{guestError}</T>}
        <T size={11.5} color={colors.muted} style={styles.fine}>By continuing you agree to the Terms and Privacy Policy.</T>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { backgroundColor: colors.bg, alignItems: 'center', paddingBottom: 16, gap: 6 },
  est: { letterSpacing: 2.2 },
  body: { width: '100%', maxWidth: 520, alignSelf: 'center', paddingHorizontal: 22, paddingTop: 22 },
  title: { textAlign: 'center', lineHeight: 38 },
  lede: { textAlign: 'center', lineHeight: 22, marginTop: 10 },
  features: { marginVertical: 22, gap: 14, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.line, padding: 16 },
  feature: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.blueSoft, borderWidth: 1.5, borderColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  fine: { textAlign: 'center', marginTop: 14 },
});
