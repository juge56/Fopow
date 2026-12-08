/**
 * Shows the CAPTCHA check when a sign-in call asks for a token (see lib/captcha.ts).
 * Mounted once in the root layout. With Turnstile the check usually passes on its own
 * in a second or two; a puzzle appears only when the provider wants one.
 */
import { useEffect, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { finishCaptcha, onCaptchaRequest } from '@/lib/captcha';
import { colors, radius, shadow } from '@/theme';
import { CaptchaWidget } from './CaptchaWidget';
import { T } from './ui';

export function CaptchaHost() {
  // Each request gets a fresh widget (tokens are single-use).
  const [round, setRound] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => onCaptchaRequest((o) => { setOpen(o); if (o) setRound((r) => r + 1); }), []);

  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={() => finishCaptcha({ error: 'cancelled' })}>
      <View style={styles.back}>
        <View style={styles.card}>
          <T w={800} size={17} style={{ textAlign: 'center' }}>Quick check</T>
          <T size={13} color={colors.muted} style={{ textAlign: 'center', marginTop: 4, marginBottom: 14 }}>
            Making sure you’re a real rider. This usually takes a second.
          </T>
          {open && <CaptchaWidget key={round} onToken={(token) => finishCaptcha({ token })} onError={(error) => finishCaptcha({ error })} />}
          <Pressable onPress={() => finishCaptcha({ error: 'cancelled' })} style={{ marginTop: 14, alignSelf: 'center' }} hitSlop={8} accessibilityRole="button">
            <T w={600} size={13} color={colors.muted}>Cancel</T>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  back: { flex: 1, backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 360, backgroundColor: colors.surface, borderRadius: radius.xl, borderWidth: 1, borderColor: colors.line, padding: 22, alignItems: 'stretch', ...shadow.float },
});
