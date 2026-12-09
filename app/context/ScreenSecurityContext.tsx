import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { Platform, StyleSheet, View, Text, Modal, TouchableOpacity } from 'react-native';
import * as ScreenCapture from 'expo-screen-capture';
import { Ionicons } from '@expo/vector-icons';

interface ScreenSecurityContextType {
  isProtectionActive: boolean;
  toggleProtection: (enabled?: boolean) => Promise<void>;
  triggerTestWarning: () => void;
  showWarning: boolean;
  dismissWarning: () => void;
}

const ScreenSecurityContext = createContext<ScreenSecurityContextType | undefined>(undefined);

export function ScreenSecurityProvider({ children }: { children: React.ReactNode }) {
  const [isProtectionActive, setIsProtectionActive] = useState(true);
  const [showWarning, setShowWarning] = useState(false);
  const [warningMessage, setWarningMessage] = useState({
    title: 'Captura de Tela Bloqueada',
    desc: 'As imagens e laudos zootécnicos do NeloreHub são protegidos por direitos autorais e política de privacidade dos criatórios parceiros.',
  });

  const dismissWarning = () => setShowWarning(false);

  const triggerTestWarning = () => {
    setWarningMessage({
      title: 'Teste de Bloqueio Ativo',
      desc: 'A proteção de tela está funcionando! No Android e iOS, o sistema operacional impede fisicamente a captura de tela e gravação (FLAG_SECURE). Na Web, cópias e impressões são desabilitadas.',
    });
    setShowWarning(true);
  };

  // Aplica a proteção nativa do Expo ScreenCapture
  const applyNativeProtection = useCallback(async (enable: boolean) => {
    try {
      if (Platform.OS === 'android' || Platform.OS === 'ios') {
        if (enable) {
          await ScreenCapture.preventScreenCaptureAsync();
          if (Platform.OS === 'ios') {
            await ScreenCapture.enableAppSwitcherProtectionAsync(0.6);
          }
        } else {
          await ScreenCapture.allowScreenCaptureAsync();
          if (Platform.OS === 'ios') {
            await ScreenCapture.disableAppSwitcherProtectionAsync();
          }
        }
      }
    } catch (err) {
      console.warn('ScreenCapture API warning:', err);
    }
  }, []);

  // Monitora e reage a tentativas de captura
  useEffect(() => {
    let subscription: ScreenCapture.Subscription | null = null;

    if (isProtectionActive) {
      applyNativeProtection(true);

      // Ouvinte de screenshots (dispara quando o usuário tenta printar no iOS ou Android)
      try {
        subscription = ScreenCapture.addScreenshotListener(() => {
          setWarningMessage({
            title: 'Tentativa de Print Detectada',
            desc: 'Detectamos uma tentativa de captura de tela. O conteúdo deste animal e as fotos oficiais são de visualização exclusiva pelo NeloreHub.',
          });
          setShowWarning(true);
        });
      } catch {
        // Ignora em plataformas não suportadas
      }
    } else {
      applyNativeProtection(false);
    }

    return () => {
      subscription?.remove();
    };
  }, [isProtectionActive, applyNativeProtection]);

  // Proteções no ambiente Web
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;

    // Limpa qualquer resíduo de escudo ou blur herdado
    if (typeof document !== 'undefined') {
      document.body.classList.remove('nelorehub-blur-active');
      const oldShield = document.getElementById('nelorehub-screen-shield');
      if (oldShield) oldShield.remove();
    }

    if (!isProtectionActive) {
      if (typeof document !== 'undefined') {
        const tag = document.getElementById('nelorehub-screen-security');
        if (tag) tag.remove();
      }
      return;
    }

    // 1. Injeta CSS contra impressão e seleção não autorizada de imagens
    const styleId = 'nelorehub-screen-security';
    let styleTag = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!styleTag) {
      styleTag = document.createElement('style');
      styleTag.id = styleId;
      styleTag.innerHTML = `
        @media print {
          html, body {
            display: none !important;
            visibility: hidden !important;
          }
        }
        * {
          -webkit-user-select: none !important;
          -moz-user-select: none !important;
          -ms-user-select: none !important;
          user-select: none !important;
          -webkit-touch-callout: none !important;
        }
        input, textarea {
          -webkit-user-select: text !important;
          user-select: text !important;
        }
        img, canvas, div[style*="background-image"] {
          -webkit-user-drag: none !important;
          user-drag: none !important;
          -webkit-touch-callout: none !important;
        }
      `;
      document.head.appendChild(styleTag);
    }

    // 2. Envenena a área de transferência caso PrintScreen ou atalhos de cópia sejam acionados
    const poisonClipboard = async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(
            '🔒 NELOREHUB • ACERVO EXCLUSIVO PROTEGIDO: As fotos e dados zootécnicos deste catálogo são protegidos por direitos de imagem e propriedade intelectual. Capturas de tela e reproduções não autorizadas são proibidas.'
          );
        }
      } catch {
        // Ignora silenciosamente restrições de permissão do navegador
      }
    };

    // 3. Bloqueia o clique com botão direito (Context Menu) globalmente
    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      setWarningMessage({
        title: 'Ação Bloqueada 🔒',
        desc: 'O salvamento direto de imagens do catálogo é desabilitado para proteger o direito de imagem dos criatórios parceiros.',
      });
      setShowWarning(true);
    };

    // 4. Bloqueia o arrastar de imagens para fora do navegador
    const handleDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    // 4.1 Bloqueia cópia de dados fora de campos de texto
    const handleCopyIntercept = (e: ClipboardEvent) => {
      const activeEl = document.activeElement;
      const isInput = activeEl && (activeEl.tagName === 'INPUT' || activeEl.tagName === 'TEXTAREA');
      if (!isInput) {
        e.preventDefault();
        poisonClipboard();
        setWarningMessage({
          title: 'Cópia Bloqueada 🔒',
          desc: 'A cópia de imagens e conteúdos deste catálogo é restrita para resguardar a privacidade e o valor genético dos criatórios.',
        });
        setShowWarning(true);
      }
    };

    // 5. Intercepta atalhos de PrintScreen, Windows + Shift + S, Mac Cmd+Shift+3/4/5, Ctrl+P, Ctrl+S, DevTools
    const handleKeyIntercept = (e: KeyboardEvent) => {
      // 5.1 Tecla PrintScreen direta (PrtScn / Snapshot)
      const isPrintScreen =
        e.key === 'PrintScreen' ||
        e.code === 'PrintScreen' ||
        e.keyCode === 44 ||
        e.which === 44 ||
        e.key === 'Snapshot';

      // 5.2 Ferramenta de Captura do Windows (Windows + Shift + S) ou Mac (Cmd + Shift + 3/4/5/6)
      const isWinShiftS =
        ((e.metaKey || e.key === 'Meta' || e.code === 'MetaLeft' || e.code === 'MetaRight') &&
          e.shiftKey &&
          (e.key === 's' || e.key === 'S' || e.code === 'KeyS' || e.keyCode === 83)) ||
        ((e.ctrlKey || e.metaKey) &&
          e.shiftKey &&
          (e.key === 's' || e.key === 'S' || e.code === 'KeyS' || e.keyCode === 83)) ||
        (e.metaKey && e.shiftKey && ['3', '4', '5', '6'].includes(e.key));

      const isPrint = (e.ctrlKey || e.metaKey) && (e.key === 'p' || e.key === 'P' || e.code === 'KeyP');
      const isSave = (e.ctrlKey || e.metaKey) && !e.shiftKey && (e.key === 's' || e.key === 'S' || e.code === 'KeyS');
      const isDevTools =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'i' || e.key === 'I' || e.key === 'c' || e.key === 'C' || e.key === 'j' || e.key === 'J')) ||
        ((e.ctrlKey || e.metaKey) && (e.key === 'u' || e.key === 'U'));

      if (isPrintScreen || isWinShiftS) {
        e.preventDefault();
        e.stopPropagation();
        poisonClipboard();

        const shortcutName = isWinShiftS ? 'Windows + Shift + S (Captura)' : 'PrtScn (PrintScreen)';
        setWarningMessage({
          title: 'Captura de Tela Bloqueada 🔒',
          desc: `O acionamento do atalho ou tecla "${shortcutName}" foi detectado. As fotos e os laudos deste exemplar são protegidos por direitos autorais e de imagem dos criatórios oficiais.`,
        });
        setShowWarning(true);
      } else if (isPrint || isSave || isDevTools) {
        e.preventDefault();
        e.stopPropagation();
        setWarningMessage({
          title: 'Comando Bloqueado 🔒',
          desc: 'Atalhos de impressão, salvamento e inspeção estão bloqueados para este acervo genético.',
        });
        setShowWarning(true);
      }
    };

    window.addEventListener('contextmenu', handleContextMenu, true);
    window.addEventListener('dragstart', handleDragStart, true);
    window.addEventListener('copy', handleCopyIntercept, true);
    window.addEventListener('keydown', handleKeyIntercept, true);
    window.addEventListener('keyup', handleKeyIntercept, true);

    return () => {
      window.removeEventListener('contextmenu', handleContextMenu, true);
      window.removeEventListener('dragstart', handleDragStart, true);
      window.removeEventListener('copy', handleCopyIntercept, true);
      window.removeEventListener('keydown', handleKeyIntercept, true);
      window.removeEventListener('keyup', handleKeyIntercept, true);
      const tag = document.getElementById(styleId);
      if (tag) tag.remove();
    };
  }, [isProtectionActive]);

  const toggleProtection = async (enabled?: boolean) => {
    const nextState = enabled !== undefined ? enabled : !isProtectionActive;
    setIsProtectionActive(nextState);
    await applyNativeProtection(nextState);
  };

  return (
    <ScreenSecurityContext.Provider
      value={{
        isProtectionActive,
        toggleProtection,
        triggerTestWarning,
        showWarning,
        dismissWarning,
      }}
    >
      {children}

      {/* Modal de Alerta de Segurança e Proteção de Imagem */}
      <Modal
        visible={showWarning}
        transparent={true}
        animationType="fade"
        onRequestClose={dismissWarning}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.shieldIconWrap}>
              <Ionicons name="shield-checkmark" size={36} color="#D4BA80" />
            </View>

            <Text style={styles.modalTitle}>{warningMessage.title}</Text>
            <Text style={styles.modalDesc}>{warningMessage.desc}</Text>

            <View style={styles.badgeRow}>
              <View style={styles.badgeItem}>
                <Ionicons name="lock-closed" size={13} color="#D4BA80" style={{ marginRight: 4 }} />
                <Text style={styles.badgeItemText}>FLAG_SECURE ATIVO</Text>
              </View>
              <View style={styles.badgeItem}>
                <Ionicons name="image" size={13} color="#D4BA80" style={{ marginRight: 4 }} />
                <Text style={styles.badgeItemText}>DIREITOS RESERVADOS</Text>
              </View>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={dismissWarning}
              style={styles.confirmBtn}
            >
              <Text style={styles.confirmBtnText}>Entendido</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScreenSecurityContext.Provider>
  );
}

export function useScreenSecurity() {
  const context = useContext(ScreenSecurityContext);
  if (!context) {
    throw new Error('useScreenSecurity deve ser usado dentro de um ScreenSecurityProvider');
  }
  return context;
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.82)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: '#1D2E42',
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#D4BA80',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  shieldIconWrap: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1.5,
    borderColor: '#D4BA80',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    textAlign: 'center',
    marginBottom: 10,
  },
  modalDesc: {
    fontSize: 13,
    color: '#CBD5E1',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 18,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
    marginBottom: 20,
  },
  badgeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  badgeItemText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D4BA80',
    letterSpacing: 0.5,
  },
  confirmBtn: {
    width: '100%',
    backgroundColor: '#D4BA80',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1D2E42',
  },
});
