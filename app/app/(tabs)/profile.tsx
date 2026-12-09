import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Alert, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import { useSubscription, PlanTier } from '@/context/SubscriptionContext';
import { useAuth } from '@/context/AuthContext';
import { Toast } from '@/components/ui/Toast';
import Animated, { FadeInDown, FadeInUp, FadeIn } from 'react-native-reanimated';
import { useResponsive } from '@/hooks/useResponsive';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';
import { PwaInstallOption } from '@/components/PwaInstallOption';

function getInitials(name?: string | null, email?: string | null): string {
  const cleanName = (name || '').trim();
  if (cleanName) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    if (parts.length === 1 && parts[0].length >= 2) {
      return parts[0].slice(0, 2).toUpperCase();
    }
    if (parts.length === 1) {
      return parts[0][0].toUpperCase();
    }
  }

  const cleanEmail = (email || '').trim();
  if (cleanEmail) {
    const prefix = cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '');
    if (prefix.length >= 2) return prefix.slice(0, 2).toUpperCase();
    if (prefix.length === 1) return prefix.toUpperCase();
  }

  return 'NH';
}

export default function ProfileScreen() {
  const { tier, theme, isFree, isPro, isVip, currentPlan } = useSubscription();
  const { isMobile } = useResponsive();
  const { user, signOut } = useAuth();
  const [customPhotoUri, setCustomPhotoUri] = useState<string | null>(user?.avatarUrl || null);

  useEffect(() => {
    async function loadSavedAvatar() {
      if (user?.avatarUrl) {
        setCustomPhotoUri(user.avatarUrl);
        return;
      }
      const key = `nelorehub_avatar_${user?.id || user?.email || 'guest'}`;
      if (Platform.OS === 'web') {
        try {
          if (typeof window !== 'undefined' && window.localStorage) {
            const saved = window.localStorage.getItem(key);
            if (saved) setCustomPhotoUri(saved);
          }
        } catch {
          // ignore
        }
      } else {
        try {
          const saved = await SecureStore.getItemAsync(key);
          if (saved) setCustomPhotoUri(saved);
        } catch {
          // ignore
        }
      }
    }
    loadSavedAvatar();
  }, [user?.avatarUrl, user?.id, user?.email]);

  const handleEditAvatar = () => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = (e: any) => {
        const file = e.target?.files?.[0];
        if (file) {
          if (file.size > 5 * 1024 * 1024) {
            Alert.alert('Imagem muito grande', 'Por favor, selecione uma imagem de até 5MB.');
            return;
          }
          const reader = new FileReader();
          reader.onload = (uploadEvent) => {
            const dataUrl = uploadEvent.target?.result as string;
            if (dataUrl) {
              setCustomPhotoUri(dataUrl);
              const key = `nelorehub_avatar_${user?.id || user?.email || 'guest'}`;
              try {
                if (typeof window !== 'undefined' && window.localStorage) {
                  window.localStorage.setItem(key, dataUrl);
                }
              } catch {
                // ignore quota
              }
            }
          };
          reader.readAsDataURL(file);
        }
      };

      if (customPhotoUri) {
        Alert.alert(
          'Foto de Perfil',
          'Deseja alterar sua foto ou voltar a exibir apenas as iniciais do seu nome?',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Remover Foto (Usar Iniciais)',
              style: 'destructive',
              onPress: () => {
                setCustomPhotoUri(null);
                const key = `nelorehub_avatar_${user?.id || user?.email || 'guest'}`;
                try {
                  if (typeof window !== 'undefined' && window.localStorage) {
                    window.localStorage.removeItem(key);
                  }
                } catch {
                  // ignore
                }
              },
            },
            {
              text: 'Escolher Nova Foto',
              onPress: () => input.click(),
            },
          ]
        );
      } else {
        input.click();
      }
    } else {
      if (customPhotoUri) {
        Alert.alert(
          'Foto de Perfil',
          'Escolha uma opção:',
          [
            { text: 'Cancelar', style: 'cancel' },
            {
              text: 'Remover Foto (Usar Iniciais)',
              style: 'destructive',
              onPress: async () => {
                setCustomPhotoUri(null);
                const key = `nelorehub_avatar_${user?.id || user?.email || 'guest'}`;
                try {
                  await SecureStore.deleteItemAsync(key);
                } catch {
                  // ignore
                }
              },
            },
          ]
        );
      } else {
        Alert.alert('Foto de Perfil', 'Para adicionar uma foto personalizada, selecione um arquivo na versão web.');
      }
    }
  };

  const handleLogout = () => {
    Alert.alert(
      'Sair da Conta',
      'Tem certeza que deseja sair do NeloreHub?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { 
          text: 'Sair', 
          style: 'destructive', 
          onPress: async () => {
            await signOut();
            router.replace('/');
          }
        }
      ]
    );
  };

  const handleMenuClick = (title: string) => {
    Alert.alert(title, `A seção "${title}" está disponível na versão completa com sincronização de conta.`);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.primary }]} edges={['top', 'left', 'right']}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ResponsiveContainer maxWidth={760}>
        
        {/* Header Title */}
        <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
          <Text style={styles.headerTitle}>Perfil & Assinatura</Text>
        </Animated.View>

        {/* User Info & Avatar with dynamic badge */}
        <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.profileSection}>
          <View style={styles.avatarContainer}>
            {customPhotoUri ? (
              <Image 
                source={{ uri: customPhotoUri }} 
                style={[styles.avatar, { borderColor: theme.accent }]}
              />
            ) : (
              <LinearGradient
                colors={isVip ? ['#293F58', '#1D2E42'] : ['#293F58', '#1D2E42']}
                style={[styles.initialsAvatar, { borderColor: theme.accent }]}
              >
                <Text style={[styles.initialsText, { color: theme.accent }]}>
                  {getInitials(user?.name, user?.email)}
                </Text>
              </LinearGradient>
            )}
          </View>
          
          <Text style={styles.userName}>{user?.name || 'Visitante Agro'}</Text>
          <Text style={styles.userRole}>{user?.farmName ? `${user.farmName} • Brasil` : 'Membro NeloreHub'}</Text>

          <View style={[styles.badgeContainer, { backgroundColor: theme.badgeBg }]}>
            <Ionicons 
              name={isVip ? "trophy" : isPro ? "star" : "person"} 
              size={14} 
              color={theme.badgeText} 
              style={{ marginRight: 4 }} 
            />
            <Text style={[styles.badgeText, { color: theme.badgeText }]}>
              {theme.badgeLabel}
            </Text>
          </View>
        </Animated.View>

        {/* Subscription Plan Card */}
        <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.accent }]}>Sua Assinatura Atual</Text>
          <LinearGradient
            colors={isVip ? ['#1B273E', '#22364B'] : isPro ? ['#172B59', '#22364B'] : ['#1E293B', '#0F172A']}
            style={[styles.planCard, { borderColor: theme.cardBorder }]}
          >
            <View style={styles.planHeader}>
              <View>
                <Text style={styles.planName}>{currentPlan.name}</Text>
                <Text style={styles.planValidity}>
                  Plano Ativo • Acesso NeloreHub
                </Text>
              </View>
              <View style={[styles.planIconBg, { backgroundColor: theme.accentLight }]}>
                <Ionicons 
                  name={isVip ? "trophy" : isPro ? "star" : "diamond-outline"} 
                  size={24} 
                  color={theme.accent} 
                />
              </View>
            </View>
            
            <View style={styles.planActions}>
              <TouchableOpacity 
                style={[styles.planBtnPrimary, { backgroundColor: theme.accent }]} 
                activeOpacity={0.85}
                onPress={() => router.push('/plans')}
              >
                <Text style={[styles.planBtnPrimaryText, { color: theme.primary }]}>
                  Conhecer / Alterar Pacote
                </Text>
              </TouchableOpacity>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Account Settings */}
        <Animated.View entering={FadeInDown.delay(250).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.accent }]}>Configurações</Text>
          <View style={[styles.menuCard, { borderColor: theme.cardBorder }]}>
            <MenuItem 
              icon="person-outline" 
              accentColor={theme.accent}
              title="Dados Cadastrais" 
              onPress={() => handleMenuClick('Dados Cadastrais')} 
            />
            <MenuItem 
              icon="notifications-outline" 
              accentColor={theme.accent}
              title="Alertas de Leilões & Sêmen" 
              onPress={() => handleMenuClick('Notificações')} 
            />
            <PwaInstallOption renderButton={(onPress, disabled) => (
              <MenuItem
                icon="download-outline"
                accentColor={theme.accent}
                title="Instalar aplicativo"
                onPress={onPress}
                disabled={disabled}
              />
            )} />
            <MenuItem 
              icon="shield-checkmark-outline" 
              accentColor={theme.accent}
              title="Segurança e Senha" 
              onPress={() => handleMenuClick('Segurança')} 
              isLast 
            />
          </View>
        </Animated.View>

        {/* Support */}
        <Animated.View entering={FadeInDown.delay(300).duration(400)} style={styles.section}>
          <Text style={[styles.sectionTitle, { color: theme.accent }]}>Ajuda e Suporte</Text>
          <View style={[styles.menuCard, { borderColor: theme.cardBorder }]}>
            <MenuItem 
              icon="chatbubbles-outline" 
              accentColor={theme.accent}
              title={isVip ? "Consultoria Zootécnica VIP 24h" : "Falar com o Suporte NeloreHub"} 
              onPress={() => handleMenuClick('Suporte')} 
            />
            <MenuItem 
              icon="help-circle-outline" 
              accentColor={theme.accent}
              title="Perguntas Frequentes (FAQ)" 
              onPress={() => handleMenuClick('FAQ')} 
              isLast 
            />
          </View>
        </Animated.View>

        {/* Logout */}
        <TouchableOpacity style={styles.logoutBtn} activeOpacity={0.8} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color="#EF4444" style={{ marginRight: 8 }} />
          <Text style={styles.logoutText}>Sair da Conta</Text>
        </TouchableOpacity>
        </ResponsiveContainer>

        <View style={{ height: isMobile ? 120 : 60 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

// Reusable Menu Item Component
function MenuItem({ 
  icon, 
  title, 
  onPress, 
  accentColor = '#D4BA80',
  disabled = false,
  isLast = false 
}: { 
  icon: any, 
  title: string, 
  onPress?: () => void, 
  accentColor?: string,
  disabled?: boolean,
  isLast?: boolean 
}) {
  return (
    <TouchableOpacity 
      activeOpacity={0.7} 
      accessibilityRole="button"
      accessibilityLabel={title}
      disabled={disabled}
      onPress={onPress}
      style={[styles.menuItem, !isLast && styles.menuItemBorder]}
    >
      <View style={styles.menuItemLeft}>
        <Ionicons name={icon} size={20} color={accentColor} style={{ marginRight: 12 }} />
        <Text style={styles.menuItemTitle}>{title}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="rgba(255,255,255,0.3)" />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
  scrollContent: {
    paddingTop: 16,
  },
  header: {
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  profileSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainer: {
    position: 'relative',
    marginBottom: 14,
  },
  avatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
  },
  initialsAvatar: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsText: {
    fontSize: 34,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  editAvatarBtn: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1D2E42',
  },
  userName: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  userRole: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 10,
  },
  badgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  badgeText: {
    fontWeight: '900',
    fontSize: 11,
    letterSpacing: 0.5,
  },
  section: {
    marginBottom: 24,
    paddingHorizontal: 20,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  planCard: {
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  planName: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  planValidity: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: 12,
  },
  planIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  planActions: {
    flexDirection: 'row',
  },
  planBtnPrimary: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  planBtnPrimaryText: {
    fontWeight: '800',
    fontSize: 14,
  },
  menuCard: {
    backgroundColor: '#22364B',
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  menuItemBorder: {
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  menuItemTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 20,
    marginTop: 8,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  logoutText: {
    color: '#EF4444',
    fontSize: 15,
    fontWeight: 'bold',
  },
  securityCard: {
    backgroundColor: '#1D2E42',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
  },
  securityHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  securityTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  securityStatusBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(34, 197, 94, 0.4)',
  },
  badgeInactive: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  securityStatusText: {
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  textActive: {
    color: '#22C55E',
  },
  textInactive: {
    color: '#EF4444',
  },
  securityDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  securityTestBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
    borderRadius: 10,
    paddingVertical: 10,
    marginTop: 14,
  },
  securityTestBtnText: {
    color: '#D4BA80',
    fontSize: 12,
    fontWeight: '700',
  },
});
