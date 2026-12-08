/**
 * Opened from the password-reset email. Supabase appends session tokens to the
 * link; we sign in with them, then let the rider choose a new password.
 */
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Wordmark } from '@/components/Chrome';
import { Field } from '@/components/Field';
import { Button, T } from '@/components/ui';
import { auth } from '@/data/api';
import { friendlyAuthError } from '@/lib/authErrors';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

type Stage = 'checking' | 'form' | 'badLink' | 'done';

export default function ResetPassword() {
  const insets = useSafeAreaInsets();
  const linkUrl = Linking.useURL();
  // On the web the tokens live in the #fragment, which useURL() leaves out, so read the full address.
  const url = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.href : linkUrl;
  const signedIn = useApp((s) => s.auth === 'signedIn');
  const [stage, setStage] = useState<Stage>('checking');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!url) return;
    let live = true;
    auth.sessionFromLink(url)
      .then((ok) => { if (live) setStage(ok || signedIn ? 'form' : 'badLink'); })
      .catch((e) => { if (live) { setError(friendlyAuthError(e instanceof Error ? e.message : 'expired link', 'reset')); setStage('badLink'); } });
    return () => { live = false; };
  }, [url]); // eslint-disable-line react-hooks/exhaustive-deps

  const mismatch = confirm.length > 0 && confirm !== password;
  const valid = password.length >= 8 && confirm === password;

  const save = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null);
    try {
      await auth.updatePassword(password);
      setStage('done');
      setTimeout(() => router.replace('/'), 1200);
    } catch (e) {
      setError(friendlyAuthError(e instanceof Error ? e.message : '', 'reset'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 30 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 26 }}><Wordmark size={28} /></View>

        {stage === 'checking' && <ActivityIndicator color={colors.accent} size="large" style={{ marginTop: 30 }} />}

        {stage === 'badLink' && (
          <>
            <T w={800} size={24} style={{ textAlign: 'center' }}>This link doesn’t work</T>
            <T size={14} color={colors.muted} style={{ textAlign: 'center', marginTop: 8, marginBottom: 22 }}>
              {error ?? 'Open the reset link from your email on this device, or request a new one.'}
            </T>
            <Button label="Request a new link" onPress={() => router.replace({ pathname: '/sign-in', params: { mode: 'reset' } })} />
          </>
        )}

        {stage === 'form' && (
          <>
            <T w={800} size={26} style={{ textAlign: 'center' }}>Choose a new password</T>
            <T size={14} color={colors.muted} style={{ textAlign: 'center', marginTop: 6, marginBottom: 24 }}>You’ll stay signed in on this device.</T>
            <Field label="New password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete="new-password" secure />
            <Field label="Confirm password" value={confirm} onChange={setConfirm} placeholder="Type it again" autoComplete="new-password" secure onSubmit={save} />
            {mismatch && <T size={13} color={colors.red} style={{ marginBottom: 10 }}>The passwords don’t match yet.</T>}
            {error && <T size={13} color={colors.red} style={{ marginBottom: 10 }} accessibilityLiveRegion="polite">{error}</T>}
            <Button label={busy ? 'Saving…' : 'Save password'} onPress={save} disabled={!valid || busy} />
          </>
        )}

        {stage === 'done' && (
          <>
            <T w={800} size={24} style={{ textAlign: 'center' }}>Password updated</T>
            <T size={14} color={colors.green} style={{ textAlign: 'center', marginTop: 8 }}>Taking you to the mountain…</T>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 22 },
});
