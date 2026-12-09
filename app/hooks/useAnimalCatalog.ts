import { useCallback, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { animalCatalog } from '@/services/catalog';

export function useAnimalCatalog() {
  const snapshot = useSyncExternalStore(animalCatalog.subscribe, animalCatalog.getSnapshot, animalCatalog.getSnapshot);
  useFocusEffect(useCallback(() => {
    const check = () => {
      if (AppState.currentState !== 'active' && AppState.currentState !== null) return;
      if (Platform.OS === 'web' && typeof document !== 'undefined' && document.hidden) return;
      void animalCatalog.refresh().catch(() => {});
    };
    check();
    const timer = setInterval(check, 120_000);
    const subscription = AppState.addEventListener('change', state => { if (state === 'active') check(); });
    return () => { clearInterval(timer); subscription.remove(); };
  }, []));
  const refresh = useCallback(() => { void animalCatalog.refresh(true).catch(() => {}); }, []);
  return { animals: snapshot.items, total: snapshot.total, updating: snapshot.updating, isLoading: !snapshot.loaded && !snapshot.items.length && !snapshot.error, error: snapshot.error, refresh };
}
