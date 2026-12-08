/**
 * CAPTCHA tokens for Supabase Auth (sign-up, sign-in, guest browsing, password reset).
 *
 * Supabase's "CAPTCHA protection" needs a fresh, single-use token with each of those
 * calls. `captchaToken()` asks the on-screen <CaptchaHost> to run the check and
 * resolves with the token. With no site key configured it resolves `undefined`, so the
 * app keeps working on a Supabase project that has CAPTCHA switched off.
 *
 * Settings (.env, public values):
 *   EXPO_PUBLIC_CAPTCHA_PROVIDER  turnstile | hcaptcha   (must match Supabase's setting)
 *   EXPO_PUBLIC_CAPTCHA_SITE_KEY  the provider's site key (not the secret)
 */
export type CaptchaProvider = 'turnstile' | 'hcaptcha';

export const captchaConfig = {
  provider: (process.env.EXPO_PUBLIC_CAPTCHA_PROVIDER === 'hcaptcha' ? 'hcaptcha' : 'turnstile') as CaptchaProvider,
  siteKey: process.env.EXPO_PUBLIC_CAPTCHA_SITE_KEY ?? '',
};
export const captchaEnabled = () => !!captchaConfig.siteKey;

/** Script and render call for each provider (both use the same "explicit render" pattern). */
export const CAPTCHA_SCRIPT: Record<CaptchaProvider, { src: string; global: 'turnstile' | 'hcaptcha' }> = {
  turnstile: { src: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit', global: 'turnstile' },
  hcaptcha: { src: 'https://js.hcaptcha.com/1/api.js?render=explicit', global: 'hcaptcha' },
};

type Pending = { resolve: (t: string) => void; reject: (e: Error) => void };
let pending: Pending | null = null;
const listeners = new Set<(open: boolean) => void>();

/** The host subscribes to know when to show the check. */
export function onCaptchaRequest(fn: (open: boolean) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
const notify = (open: boolean) => listeners.forEach((fn) => fn(open));

/** A fresh token for one Supabase Auth call, or undefined when CAPTCHA isn't configured. */
export function captchaToken(): Promise<string | undefined> {
  if (!captchaEnabled()) return Promise.resolve(undefined);
  // Only one check at a time; a second request replaces the first.
  pending?.reject(new Error('captcha replaced'));
  return new Promise<string>((resolve, reject) => {
    pending = { resolve, reject };
    notify(true);
  });
}

/** Called by the host when the widget produces a token, fails, or is closed. */
export function finishCaptcha(result: { token: string } | { error: string }) {
  const p = pending;
  pending = null;
  notify(false);
  if (!p) return;
  if ('token' in result) p.resolve(result.token);
  else p.reject(new Error(`captcha ${result.error}`));
}
