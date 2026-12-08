/** Plain-English messages for Supabase Auth errors. */
export type AuthMode = 'in' | 'up' | 'reset';

/** Turns Supabase Auth errors into plain, helpful messages. */
export function friendlyAuthError(message: string, mode: AuthMode) {
  const m = message.toLowerCase();
  const captcha = captchaMessage(m);
  if (captcha) return captcha;
  if (m.includes('rate limit') || m.includes('too many') || m.includes('security purposes'))
    return mode === 'in'
      ? 'Too many tries in a row. Wait a minute, then try again.'
      : 'We’ve sent too many emails for now. Wait up to an hour, then try again.';
  if (m.includes('email address') && m.includes('invalid'))
    return 'That email can’t receive mail. Use an address you can open, like a Gmail or work email.';
  if (m.includes('already registered') || m.includes('already been registered') || m.includes('user already exists'))
    return 'There’s already an account with that email. Sign in instead, or reset your password.';
  if (m.includes('invalid login credentials'))
    return 'That email and password don’t match. Check them, or tap “Forgot password?”.';
  if (m.includes('email not confirmed'))
    return 'Confirm your email first: tap the link we sent, then sign in.';
  if (m.includes('same password') || m.includes('different from the old'))
    return 'Choose a password you haven’t used for this account before.';
  if (m.includes('password') && (m.includes('weak') || m.includes('at least') || m.includes('characters')))
    return 'Pick a stronger password: at least 8 characters, ideally with a number.';
  if (m.includes('expired') || m.includes('invalid') && m.includes('link'))
    return 'That reset link has expired or was already used. Request a new one.';
  if (m.includes('network') || m.includes('fetch'))
    return 'Can’t reach FoPOW right now. Check your connection and try again.';
  return mode === 'up' ? 'Couldn’t create your account. Please try again.'
    : mode === 'reset' ? 'Couldn’t send the reset email. Please try again.'
      : 'Couldn’t sign you in. Please try again.';
}

/** CAPTCHA problems: the rider closed the check, it failed or expired, or it couldn't load. */
function captchaMessage(m: string): string | null {
  if (!m.includes('captcha')) return null;
  if (m.includes('cancelled') || m.includes('replaced')) return 'Finish the quick check to continue.';
  if (m.includes('unavailable')) return 'The quick check couldn’t load. Check your connection and try again.';
  if (m.includes('expired')) return 'The quick check timed out. Try again.';
  return 'The quick check didn’t go through. Try again.';
}

/** Message for a failed "Continue as guest". */
export function friendlyGuestError(e: unknown) {
  const m = (e instanceof Error ? e.message : String(e ?? '')).toLowerCase();
  if (m.includes('anonymous') || m.includes('disabled'))
    return 'Guest browsing isn’t switched on yet. Create a free account or sign in instead.';
  const captcha = captchaMessage(m);
  if (captcha) return captcha;
  if (m.includes('rate limit') || m.includes('too many'))
    return 'Too many guest sessions from this network. Wait a minute and try again.';
  if (m.includes('network') || m.includes('fetch'))
    return 'Can’t reach FoPOW right now. Check your connection and try again.';
  return 'Couldn’t start a guest session. Please try again in a moment.';
}
