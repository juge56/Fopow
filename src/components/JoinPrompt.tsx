/** Shown when a guest tries something that needs an account (liking, posting, swiping, chatting…). */
import { router } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useApp } from '@/store/useApp';
import { colors, radius, shadow } from '@/theme';
import { Emblem } from './Chrome';
import { Button, T } from './ui';

export function JoinPrompt() {
  const why = useApp((s) => s.joinPrompt);
  const close = useApp((s) => s.closeJoinPrompt);
  const go = (mode: 'up' | 'in') => { close(); router.push({ pathname: '/sign-in', params: { mode } }); };
  return (
    <Modal visible={!!why} transparent animationType="fade" onRequestClose={close}>
      <Pressable style={styles.back} onPress={close} accessibilityLabel="Close">
        <Pressable style={styles.card} onPress={() => {}} accessibilityRole="none">
          <View style={styles.icon}><Emblem size={34} /></View>
          <T w={800} size={21} style={{ textAlign: 'center' }}>Join FoPOW to {why}</T>
          <T size={13.5} color={colors.text} style={{ textAlign: 'center', marginTop: 8 }}>
            You’re browsing as a guest. A free account lets you post, match with riders, chat and track your days.
          </T>
          <Button label="Create free account" onPress={() => go('up')} style={{ alignSelf: 'stretch', marginTop: 20 }} />
          <Button label="I have an account" variant="secondary" onPress={() => go('in')} style={{ alignSelf: 'stretch', marginTop: 10 }} />
          <Pressable onPress={close} style={{ marginTop: 14 }} hitSlop={8} accessibilityRole="button">
            <T w={600} size={13} color={colors.muted}>Keep browsing</T>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, padding: 24, alignItems: 'center', ...shadow.float },
  icon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.blueSoft, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
});
