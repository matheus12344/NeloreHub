import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type InstallWindow = Window & {
  nelorePwaInstall?: { prompt: InstallPrompt | null; installed: boolean };
  navigator: Navigator & { standalone?: boolean };
};

type Device = 'ios' | 'android' | 'desktop';

const iosSteps = [
  { icon: 'share-outline', text: 'Toque em Compartilhar no navegador.' },
  { icon: 'add-circle-outline', text: 'Escolha Adicionar à Tela de Início.' },
  { icon: 'checkmark-circle-outline', text: 'Mantenha Abrir como App ativado, se aparecer, e confirme em Adicionar.' },
] as const;

const androidSteps = [
  { icon: 'ellipsis-vertical', text: 'No Chrome, toque no menu de três pontos.' },
  { icon: 'download-outline', text: 'Escolha Instalar app ou Adicionar à tela inicial e confirme.' },
] as const;

export function PwaInstallOption({ renderButton }: {
  renderButton: (onPress: () => void, disabled: boolean) => ReactNode;
}) {
  const titleId = useId();
  const [device, setDevice] = useState<Device | null>(null);
  const [installed, setInstalled] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [requesting, setRequesting] = useState(false);
  const prompting = useRef(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const browser = window as InstallWindow;
    const { userAgent, platform, maxTouchPoints } = browser.navigator;
    // iPadOS can identify itself as a Mac when requesting desktop sites.
    const isIos = /iPhone|iPad|iPod/i.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
    setDevice(isIos ? 'ios' : /Android/i.test(userAgent) ? 'android' : 'desktop');

    const standalone = browser.matchMedia('(display-mode: standalone)');
    const syncInstalled = () => {
      const active = standalone.matches || browser.navigator.standalone === true || browser.nelorePwaInstall?.installed === true;
      setInstalled(active);
      if (active) setShowGuide(false);
    };
    syncInstalled();
    browser.addEventListener('appinstalled', syncInstalled);
    browser.addEventListener('pageshow', syncInstalled);
    if (standalone.addEventListener) standalone.addEventListener('change', syncInstalled);
    else standalone.addListener(syncInstalled);

    return () => {
      browser.removeEventListener('appinstalled', syncInstalled);
      browser.removeEventListener('pageshow', syncInstalled);
      if (standalone.removeEventListener) standalone.removeEventListener('change', syncInstalled);
      else standalone.removeListener(syncInstalled);
    };
  }, []);

  const openInstall = async () => {
    if (prompting.current) return;
    const state = (window as InstallWindow).nelorePwaInstall;
    const installPrompt = state?.prompt;
    if (device === 'ios' || !state || !installPrompt) {
      setShowGuide(true);
      return;
    }

    state.prompt = null;
    prompting.current = true;
    setRequesting(true);
    try {
      await installPrompt.prompt();
      const { outcome } = await installPrompt.userChoice;
      if (outcome === 'accepted') {
        state.installed = true;
        setInstalled(true);
      }
    } catch {
      if (!state.installed) setShowGuide(true);
    } finally {
      prompting.current = false;
      setRequesting(false);
    }
  };

  if (!device || installed) return null;
  const closeGuide = () => setShowGuide(false);
  const steps = device === 'ios' ? iosSteps : device === 'android' ? androidSteps : [];

  return (
    <>
      {renderButton(openInstall, requesting)}
      {showGuide && (
        <Modal visible transparent onRequestClose={closeGuide} aria-labelledby={titleId}>
          <View style={styles.backdrop}>
            <ScrollView style={styles.panel} contentContainerStyle={styles.content}>
              <Text nativeID={titleId} accessibilityRole="header" style={styles.title}>Instalar aplicativo</Text>
              {steps.map(({ icon, text }, index) => (
                <View key={icon} style={styles.step}>
                  <Ionicons name={icon} size={22} color="#D4BA80" aria-hidden />
                  <Text style={styles.instructions}>{index + 1}. {text}</Text>
                </View>
              ))}
              {device === 'ios' && <Text style={styles.note}>Se a opção não aparecer, abra o NeloreHub no Safari.</Text>}
              {device === 'desktop' && <Text style={styles.instructions}>Procure a opção de instalação no menu do navegador ou na barra de endereços, quando disponível.</Text>}
              <Pressable accessibilityRole="button" onPress={closeGuide} style={styles.close}>
                <Text style={styles.closeText}>Agora não</Text>
              </Pressable>
            </ScrollView>
          </View>
        </Modal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20, backgroundColor: 'rgba(10,18,29,0.8)' },
  panel: { flexGrow: 0, width: '100%', maxWidth: 420, maxHeight: '100%', backgroundColor: '#22364B', borderColor: '#495970', borderWidth: 1, borderRadius: 20 },
  content: { padding: 20, gap: 14 },
  title: { fontSize: 20, fontWeight: '800', color: '#FFFFFF' },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  instructions: { flexShrink: 1, color: '#F1F5F9', fontSize: 15, lineHeight: 22 },
  note: { color: '#CBD5E1', fontSize: 13, lineHeight: 19 },
  close: { alignSelf: 'flex-end', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 16, minHeight: 44 },
  closeText: { color: '#D4BA80', fontWeight: '700', fontSize: 15 },
});
