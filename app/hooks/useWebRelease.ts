import { useEffect } from 'react';
import { Platform } from 'react-native';
import release from '../public/release.json';

export function useWebRelease() {
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let stopped = false;
    let checking = false;
    async function check() {
      if (checking || document.hidden) return;
      checking = true;
      try {
        const response = await fetch('/release.json', { cache: 'no-store' });
        if (!response.ok) return;
        const { version } = await response.json();
        if (stopped || typeof version !== 'string' || version === release.version) return;
        const key = `nelorehub-reloaded:${version}`;
        if (window.sessionStorage.getItem(key)) return;
        window.sessionStorage.setItem(key, '1');
        window.location.reload();
      } catch {
        // Keep the current build when the version check is unavailable.
      } finally { checking = false; }
    }
    void check();
    const onFocus = () => { void check(); };
    const timer = window.setInterval(onFocus, 60_000);
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('pageshow', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('pageshow', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, []);
}
