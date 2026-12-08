/** Email + password sign-up, sign-in and "forgot password" (Supabase Auth). */
import * as Linking from 'expo-linking';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Wordmark } from '@/components/Chrome';
import { Field } from '@/components/Field';
import { Button, T } from '@/components/ui';
import { auth } from '@/data/api';
import { friendlyAuthError, friendlyGuestError, type AuthMode } from '@/lib/authErrors';
import { useApp } from '@/store/useApp';
import { colors } from '@/theme';

type Mode = AuthMode;

const COPY: Record<Mode, { title: string; lede: string; button: string }> = {
  up: { title: 'Join the crew', lede: 'Create an account to post, match with riders and chat.', button: 'Create account' },
  in: { title: 'Welcome back', lede: 'Sign in to pick up where you left off.', button: 'Sign in' },
  reset: { title: 'Reset your password', lede: 'Enter your account email and we’ll send you a link to set a new password.', button: 'Send reset link' },
};

export default function SignIn() {
  const params = useLocalSearchParams<{ mode?: string }>();
  const insets = useSafeAreaInsets();
  const { signIn, signUp, continueAsGuest } = useApp.getState();
  const browsingAsGuest = useApp((s) => s.auth === 'signedIn' && !!s.me && !!s.users?.[s.me]?.isGuest);
  const [mode, setMode] = useState<Mode>(params.mode === 'in' ? 'in' : params.mode === 'reset' ? 'reset' : 'up');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());
  const valid = emailOk && (mode === 'reset' || password.length >= 8) && (mode !== 'up' || name.trim().length > 0);
  const switchTo = (m: Mode) => { setMode(m); setError(null); setNotice(null); };

  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true); setError(null); setNotice(null);
    try {
      if (mode === 'reset') {
        await auth.requestReset(email.trim(), Linking.createURL('/reset-password'));
        setNotice(`If ${email.trim()} has an account, a reset link is on its way. Open it on this device.`);
      } else if (mode === 'in') {
        await signIn(email.trim(), password);
        router.replace('/');
      } else {
        const { needsConfirmation } = await signUp(email.trim(), password, name.trim());
        if (needsConfirmation) {
          setNotice('Check your inbox and tap the confirmation link, then sign in here.');
          setMode('in');
        } else router.replace('/');
      }
    } catch (e) {
      setError(friendlyAuthError(e instanceof Error ? e.message : '', mode));
    } finally {
      setBusy(false);
    }
  };

  const guest = async () => {
    if (browsingAsGuest) { router.replace('/'); return; }
    setBusy(true); setError(null);
    try {
      await continueAsGuest();
      useApp.getState().setOnboarded(true);
      router.replace('/');
    } catch (e) {
      setError(friendlyGuestError(e));
    } finally {
      setBusy(false);
    }
  };

  const copy = COPY[mode];
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={[styles.wrap, { paddingTop: insets.top + 40, paddingBottom: insets.bottom + 30 }]} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 26 }}><Wordmark size={28} /></View>
        <T w={800} size={26} style={{ textAlign: 'center' }}>{copy.title}</T>
        <T size={14} color={colors.muted} style={{ textAlign: 'center', marginTop: 6, marginBottom: 24 }}>{copy.lede}</T>

        {mode === 'up' && (
          <Field label="Your name" value={name} onChange={setName} placeholder="First and last name" autoComplete="name" />
        )}
        <Field label="Email" value={email} onChange={setEmail} placeholder="you@example.com" autoComplete="email" keyboard="email-address" onSubmit={mode === 'reset' ? submit : undefined} />
        {mode !== 'reset' && (
          <Field label="Password" value={password} onChange={setPassword} placeholder="At least 8 characters" autoComplete={mode === 'up' ? 'new-password' : 'current-password'} secure onSubmit={submit} />
        )}
        {mode === 'in' && (
          <Pressable onPress={() => switchTo('reset')} style={{ alignSelf: 'flex-end', marginTop: -6, marginBottom: 14 }} hitSlop={8} accessibilityRole="button">
            <T w={700} size={13} color={colors.accent}>Forgot password?</T>
          </Pressable>
        )}

        {error && <T size={13} color={colors.red} style={{ marginBottom: 10 }} accessibilityLiveRegion="polite">{error}</T>}
        {notice && <T size={13} color={colors.green} style={{ marginBottom: 10 }} accessibilityLiveRegion="polite">{notice}</T>}

        <Button label={busy ? '' : copy.button} onPress={submit} disabled={!valid || busy} />
        {busy && <ActivityIndicator color={colors.onCta} style={{ marginTop: -36, marginBottom: 18 }} />}

        <Pressable onPress={() => switchTo(mode === 'up' ? 'in' : mode === 'in' ? 'up' : 'in')} style={{ marginTop: 18, alignItems: 'center' }} accessibilityRole="button">
          <T size={14} color={colors.muted}>
            {mode === 'up' ? 'Already have an account? ' : mode === 'in' ? 'New to FoPOW? ' : 'Remembered it? '}
            <T w={700} size={14} color={colors.accent}>{mode === 'in' ? 'Create one' : 'Sign in'}</T>
          </T>
        </Pressable>
        <Pressable onPress={guest} disabled={busy} style={{ marginTop: 14, alignItems: 'center' }} accessibilityRole="button">
          <T w={600} size={14} color={colors.muted}>{browsingAsGuest ? 'Keep browsing as a guest' : 'Continue as guest'}</T>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', maxWidth: 440, alignSelf: 'center', paddingHorizontal: 22 },
});
