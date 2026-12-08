/**
 * Phone build: runs the provider's widget inside a small web view and passes the
 * token back. The page is served as if from the live site's address, so that
 * hostname must be on the provider's list of allowed domains.
 */
import { useMemo } from 'react';
import { WebView } from 'react-native-webview';
import { CAPTCHA_SCRIPT, captchaConfig } from '@/lib/captcha';

export interface CaptchaWidgetProps {
  onToken: (token: string) => void;
  /** 'failed' | 'expired' | 'unavailable' */
  onError: (code: string) => void;
}

const HOST = 'https://fopow.expo.app';

export function CaptchaWidget({ onToken, onError }: CaptchaWidgetProps) {
  const html = useMemo(() => {
    const { src, global } = CAPTCHA_SCRIPT[captchaConfig.provider];
    return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1">
<script src="${src}" async defer></script></head>
<body style="margin:0;display:flex;justify-content:center;background:transparent">
<div id="w"></div>
<script>
  var tries = 0;
  function post(m) { window.ReactNativeWebView.postMessage(JSON.stringify(m)); }
  function go() {
    var api = window[${JSON.stringify(global)}];
    if (!api || !api.render) { if (++tries > 150) return post({ error: 'unavailable' }); return setTimeout(go, 100); }
    api.render('#w', {
      sitekey: ${JSON.stringify(captchaConfig.siteKey)}, theme: 'dark',
      callback: function (t) { post({ token: t }); },
      'error-callback': function () { post({ error: 'failed' }); },
      'expired-callback': function () { post({ error: 'expired' }); }
    });
  }
  go();
</script></body></html>`;
  }, []);

  return (
    <WebView
      source={{ html, baseUrl: HOST }}
      originWhitelist={['*']}
      style={{ width: 310, height: 80, backgroundColor: 'transparent' }}
      onMessage={(e) => {
        try {
          const m = JSON.parse(e.nativeEvent.data) as { token?: string; error?: string };
          if (m.token) onToken(m.token);
          else onError(m.error ?? 'failed');
        } catch { onError('failed'); }
      }}
      onError={() => onError('unavailable')}
    />
  );
}
