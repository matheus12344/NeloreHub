import { resolveApiUrl as resolveSecureApiUrl } from '@/services/apiUrl';
import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  ActivityIndicator,
  Platform,
  Dimensions,
  ScrollView,
  KeyboardAvoidingView,
  AppState,
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { Toast } from '@/components/ui/Toast';
import { FounderFeedbackInbox } from '@/components/FounderFeedbackInbox';
import { requestFeedbackInbox, type FeedbackType } from '@/services/founderFeedback';
import type { User } from '@/types/database';

const API_URL = resolveSecureApiUrl();

export function FounderFeedbackFab() {
  const { user, accessToken } = useAuth();
  const { isFounder } = useSubscription();
  if (!isFounder || !user || !accessToken) return null;
  return <FounderFeedbackChannel key={user.id} user={user} accessToken={accessToken} />;
}

function FounderFeedbackChannel({ user, accessToken }: { user: User; accessToken: string }) {
  const modalTitleId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<'new' | 'mine'>('new');
  const [unreadReportId, setUnreadReportId] = useState<string | null>(null);
  const [startingReportId, setStartingReportId] = useState<string | null>(null);
  const badgeRequest = useRef<AbortController | null>(null);
  const [type, setType] = useState<FeedbackType>('BUG');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'error'>('success');

  const refreshBadge = useCallback(() => {
    if (AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
    if (Platform.OS === 'web' && document.hidden) return;
    badgeRequest.current?.abort();
    const controller = new AbortController();
    badgeRequest.current = controller;
    void requestFeedbackInbox<{ unreadReportId: string | null }>(accessToken, '?badge=true', { signal: controller.signal })
      .then(data => {
        if (!controller.signal.aborted) setUnreadReportId(data.unreadReportId);
      }).catch(() => {
        // Keep the last known badge while the app is temporarily offline.
      });
  }, [accessToken]);

  useEffect(() => {
    refreshBadge();
    const interval = setInterval(refreshBadge, 30_000);
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') refreshBadge();
    });
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', refreshBadge);
    return () => {
      clearInterval(interval);
      appState.remove();
      badgeRequest.current?.abort();
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', refreshBadge);
    };
  }, [refreshBadge]);

  const handleOpen = () => {
    setTitle('');
    setDescription('');
    setType('BUG');
    setStartingReportId(unreadReportId);
    setView(unreadReportId ? 'mine' : 'new');
    setIsOpen(true);
    refreshBadge();
  };

  const handleClose = () => {
    if (isSubmitting) return;
    setIsOpen(false);
    refreshBadge();
  };

  const handleSubmit = async () => {
    if (!title.trim()) {
      setToastType('error');
      setToastMessage('Informe um título ou resumo do reporte.');
      setToastVisible(true);
      return;
    }

    if (!description.trim()) {
      setToastType('error');
      setToastMessage('Por favor, descreva os detalhes do bug ou feedback.');
      setToastVisible(true);
      return;
    }

    setIsSubmitting(true);

    try {
      const screenInfo = Dimensions.get('window');
      const deviceInfo = `${Platform.OS.toUpperCase()} (${screenInfo.width.toFixed(0)}x${screenInfo.height.toFixed(0)}) ${
        Platform.OS === 'web' && typeof navigator !== 'undefined' ? navigator.userAgent.slice(0, 100) : ''
      }`.trim();

      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      };

      const res = await fetch(`${API_URL}/api/feedback`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          type,
          title: title.trim(),
          description: description.trim(),
          deviceInfo,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setIsOpen(false);
        setToastType('success');
        setToastMessage('Reporte enviado com sucesso! Nossa equipe técnica analisará.');
        setToastVisible(true);
      } else {
        setToastType('error');
        setToastMessage(data.error || 'Não foi possível enviar o feedback.');
        setToastVisible(true);
      }
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setToastType('error');
      setToastMessage('Erro de conexão ao enviar o feedback.');
      setToastVisible(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onHide={() => setToastVisible(false)}
      />

      {/* Floating Action Button */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={handleOpen}
        style={styles.fabContainer}
        accessibilityRole="button"
        accessibilityLabel={unreadReportId ? 'Reportar, nova atualização disponível' : 'Reportar bug ou feedback'}
      >
        <View style={styles.fabInner}>
          <Ionicons name="bug-outline" size={20} color="#1D2E42" />
          <Text style={styles.fabText}>Reportar</Text>
          <View style={styles.fabBadge}>
            <Text style={styles.fabBadgeText}>🏅</Text>
          </View>
        </View>
        {unreadReportId && <View style={styles.updateDot} />}
      </TouchableOpacity>

      {/* Modal Bottom Sheet */}
      <Modal
        visible={isOpen}
        animationType="slide"
        transparent
        onRequestClose={handleClose}
        aria-labelledby={modalTitleId}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalCard}>
            {/* Modal Header */}
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text nativeID={modalTitleId} accessibilityRole="header" style={styles.modalTitle}>Canal Sócio-Fundador</Text>
                <Text style={styles.modalSubtitle}>
                  Envie um relato ou acompanhe o retorno da equipe.
                </Text>
              </View>

              <TouchableOpacity
                onPress={handleClose}
                style={styles.closeBtn}
                disabled={isSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Fechar relatos"
              >
                <Ionicons name="close" size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>

            <View style={styles.tabs}>
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: view === 'new' }}
                disabled={isSubmitting} onPress={() => setView('new')} style={[styles.tab, view === 'new' && styles.activeTab]}>
                <Text style={[styles.tabText, view === 'new' && styles.activeTabText]}>Novo relato</Text>
              </TouchableOpacity>
              <TouchableOpacity accessibilityRole="button" accessibilityState={{ selected: view === 'mine' }}
                accessibilityLabel={unreadReportId ? 'Meus relatos, nova resposta' : 'Meus relatos'}
                disabled={isSubmitting} onPress={() => {
                  if (view === 'mine') return;
                  setStartingReportId(null);
                  setView('mine');
                }} style={[styles.tab, view === 'mine' && styles.activeTab]}>
                <Text style={[styles.tabText, view === 'mine' && styles.activeTabText]}>Meus relatos</Text>
                {unreadReportId && <View style={styles.tabDot} />}
              </TouchableOpacity>
            </View>

            {view === 'mine' ? (
              isOpen && <FounderFeedbackInbox token={accessToken} initialReportId={startingReportId} onRead={refreshBadge} />
            ) : <>
            <ScrollView showsVerticalScrollIndicator={false} style={styles.formScroll} keyboardShouldPersistTaps="handled">
              {/* Type Selectors */}
              <View style={styles.typeSelectorRow}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setType('BUG')}
                  style={[styles.typeBtn, type === 'BUG' && styles.typeBtnActiveBug]}
                >
                  <Text style={[styles.typeBtnText, type === 'BUG' && styles.typeBtnTextActive]}>
                    🐛 Bug / Erro
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setType('SUGGESTION')}
                  style={[styles.typeBtn, type === 'SUGGESTION' && styles.typeBtnActiveSuggestion]}
                >
                  <Text
                    style={[styles.typeBtnText, type === 'SUGGESTION' && styles.typeBtnTextActive]}
                  >
                    💡 Sugestão
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setType('FEEDBACK')}
                  style={[styles.typeBtn, type === 'FEEDBACK' && styles.typeBtnActiveFeedback]}
                >
                  <Text
                    style={[styles.typeBtnText, type === 'FEEDBACK' && styles.typeBtnTextActive]}
                  >
                    💬 Feedback
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Title Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>TÍTULO DO REPORTE</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={
                    type === 'BUG'
                      ? 'Ex: Botão travou na tela de genealogia'
                      : type === 'SUGGESTION'
                        ? 'Ex: Ideia para novo filtro de matrizes'
                        : 'Ex: Minha impressão sobre o aplicativo'
                  }
                  placeholderTextColor="#64748B"
                  style={styles.textInput}
                  maxLength={120}
                />
              </View>

              {/* Description Input */}
              <View style={styles.inputGroup}>
                <Text style={styles.label}>O QUE ACONTECEU / SUA IDEIA</Text>
                <TextInput
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Conte com detalhes o que você viu ou como podemos melhorar..."
                  placeholderTextColor="#64748B"
                  style={[styles.textInput, styles.textArea]}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                  maxLength={1000}
                />
              </View>

              {/* User Note */}
              <View style={styles.footerInfoBox}>
                <Ionicons name="information-circle-outline" size={16} color="#D4BA80" />
                <Text style={styles.footerInfoText}>
                  Identificado como:{' '}
                  <Text style={{ color: '#FFFFFF', fontWeight: '700' }}>
                    {user?.name || user?.email || 'Sócio-Fundador'}
                  </Text>
                </Text>
              </View>
            </ScrollView>

            {/* Actions */}
            <View style={styles.actionRow}>
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleClose}
                style={styles.cancelBtn}
                disabled={isSubmitting}
              >
                <Text style={styles.cancelBtnText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity
                activeOpacity={0.85}
                onPress={handleSubmit}
                style={styles.submitBtn}
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <ActivityIndicator size="small" color="#1D2E42" />
                ) : (
                  <>
                    <Ionicons name="send" size={16} color="#1D2E42" style={{ marginRight: 6 }} />
                    <Text style={styles.submitBtnText}>Enviar para Análise</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            </>}
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  fabContainer: {
    position: 'absolute',
    bottom: 84,
    right: 18,
    zIndex: 9999,
    shadowColor: '#D4BA80',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 10,
  },
  fabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4BA80',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 28,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    gap: 6,
  },
  fabText: {
    color: '#1D2E42',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  fabBadge: {
    backgroundColor: '#1D2E42',
    borderRadius: 12,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  fabBadgeText: {
    fontSize: 11,
  },
  updateDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FF846D',
    borderColor: '#1D2E42',
    borderWidth: 3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(5, 12, 26, 0.85)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    width: '100%',
    maxWidth: 620,
    alignSelf: 'center',
    backgroundColor: '#1D2E42',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 22,
    paddingBottom: Platform.OS === 'ios' ? 38 : 22,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },
  modalSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  tabs: { flexDirection: 'row', gap: 6, padding: 4, marginBottom: 14, borderRadius: 12, backgroundColor: '#142337' },
  tab: { flex: 1, minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 8, borderRadius: 9 },
  activeTab: { backgroundColor: '#334960' },
  tabText: { fontSize: 14, fontWeight: '700', color: '#C2CFDE' },
  activeTabText: { color: '#FFE3A0' },
  tabDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#FF846D' },
  formScroll: {
    maxHeight: 380,
  },
  typeSelectorRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
  },
  typeBtn: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: '#1D2E42',
    borderWidth: 1,
    borderColor: '#293F58',
    alignItems: 'center',
  },
  typeBtnActiveBug: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderColor: '#EF4444',
  },
  typeBtnActiveSuggestion: {
    backgroundColor: 'rgba(212, 186, 128, 0.2)',
    borderColor: '#D4BA80',
  },
  typeBtnActiveFeedback: {
    backgroundColor: 'rgba(59, 130, 246, 0.15)',
    borderColor: '#3B82F6',
  },
  typeBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '700',
  },
  typeBtnTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  inputGroup: {
    marginBottom: 14,
  },
  label: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  textInput: {
    backgroundColor: '#1D2E42',
    borderWidth: 1,
    borderColor: '#293F58',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
  },
  textArea: {
    minHeight: 85,
  },
  footerInfoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(212, 186, 128, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
    padding: 10,
    borderRadius: 10,
    marginBottom: 16,
  },
  footerInfoText: {
    color: '#CBD5E1',
    fontSize: 11,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 6,
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
  },
  cancelBtnText: {
    color: '#94A3B8',
    fontSize: 14,
    fontWeight: '700',
  },
  submitBtn: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#D4BA80',
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    color: '#1D2E42',
    fontSize: 14,
    fontWeight: '800',
  },
});

