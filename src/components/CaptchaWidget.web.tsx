/** Browser build: renders the provider's widget straight into the page. */
import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';
import { CAPTCHA_SCRIPT, captchaConfig } from '@/lib/captcha';
import { useLatest } from '@/lib/hooks';
import type { CaptchaWidgetProps } from './CaptchaWidget';

type Api = { render: (el: HTMLElement, opts: Record<string, unknown>) => string; remove?: (id: string) => void };
const loading: Record<string, Promise<void>> = {};

function loadScript(src: string) {
  loading[src] ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src; s.async = true; s.defer = true;
    s.onload = () => resolve();
    s.onerror = () => { delete loading[src]; reject(new Error('script')); };
    document.head.appendChild(s);
  });
  return loading[src];
}

export function CaptchaWidget({ onToken, onError }: CaptchaWidgetProps) {
  const box = useRef<ComponentRef<typeof View>>(null);
  const tokenCb = useLatest(onToken);
  const errorCb = useLatest(onError);

  useEffect(() => {
    const { src, global } = CAPTCHA_SCRIPT[captchaConfig.provider];
    let api: Api | undefined, id: string | undefined, gone = false;
    loadScript(src).then(() => {
      api = (window as unknown as Record<string, Api | undefined>)[global];
      const el = box.current as unknown as HTMLElement | null;
      if (gone || !api || !el) return;
      id = api.render(el, {
        sitekey: captchaConfig.siteKey,
        theme: 'dark',
        callback: (t: string) => tokenCb.current(t),
        'error-callback': () => errorCb.current('failed'),
        'expired-callback': () => errorCb.current('expired'),
      });
    }, () => errorCb.current('unavailable'));
    return () => { gone = true; if (api?.remove && id) try { api.remove(id); } catch { /* already gone */ } };
  }, [tokenCb, errorCb]);

  return <View ref={box} style={{ minHeight: 70, alignItems: 'center', justifyContent: 'center' }} />;
}
