import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  TouchableOpacity, 
  Image, 
  Dimensions, 
  Modal, 
  TextInput,
  Alert,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { fetchCollections, createCollection } from '@/services/api';
import { FavoriteCollection, Animal } from '@/types/database';
import { AnimalCard } from '@/components/ui/AnimalCard';
import { Toast } from '@/components/ui/Toast';
import { useSubscription } from '@/context/SubscriptionContext';
import { useAuth } from '@/context/AuthContext';
import { router } from 'expo-router';
import Animated, { 
  FadeInDown, 
  FadeInUp 
} from 'react-native-reanimated';
import { useResponsive } from '@/hooks/useResponsive';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';

export default function FavoritesScreen() {
  const { tier, theme, isFree } = useSubscription();
  const { isMobile, isTablet, isDesktop, width } = useResponsive();
  const cardWidth = isDesktop ? 220 : isTablet ? 200 : (width - 56) / 2;
  const { user } = useAuth();
  const currentUserId = user?.id || null;
  const [activeTab, setActiveTab] = useState<'collections' | 'all'>('collections');
  const [collections, setCollections] = useState<FavoriteCollection[]>([]);
  const [savedAnimals, setSavedAnimals] = useState<Animal[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Toast
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  useEffect(() => {
    async function loadFavorites() {
      if (!currentUserId) {
        setCollections([]);
        setSavedAnimals([]);
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      const data = await fetchCollections(currentUserId);
      setCollections(data.collections || []);
      setSavedAnimals(data.favorites || []);
      setIsLoading(false);
    }
    loadFavorites();
  }, [currentUserId]);

  const handleOpenCreateModal = () => {
    if (!currentUserId) {
      Alert.alert(
        'Autenticação Necessária',
        'Faça login ou crie sua conta para organizar seus animais favoritos em pastas.',
        [
          { text: 'Entrar', onPress: () => router.push('/(auth)/login') },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
      return;
    }
    setIsModalOpen(true);
  };

  const handleCreateCollection = async () => {
    if (!currentUserId || !newFolderName.trim()) return;

    const res = await createCollection({
      userId: currentUserId,
      collectionName: newFolderName.trim(),
      description: "Pasta personalizada"
    });

    if (res) {
      setCollections([res, ...collections]);
      setToastMessage(`Pasta "${newFolderName.trim()}" criada com sucesso!`);
    } else {
      Alert.alert('Aviso', 'Não foi possível criar a pasta no servidor. Verifique sua conexão e plano de assinatura.');
    }

    setNewFolderName('');
    setIsModalOpen(false);
    setToastVisible(true);
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.primary }]} edges={['top', 'left', 'right']}>
      <Toast 
        visible={toastVisible} 
        message={toastMessage} 
        type="success" 
        onHide={() => setToastVisible(false)} 
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ResponsiveContainer>
          {/* Header */}
          <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <Text style={styles.headerTitle}>Favoritos & Pastas</Text>
            <Text style={styles.headerSubtitle}>
              {isFree 
                ? 'Organize até 2 pastas no plano Visitante' 
                : 'Organização ilimitada de touros, matrizes e lotes'}
            </Text>
          </Animated.View>

          {/* Tab Switcher */}
          <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.tabSwitchContainer}>
            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => setActiveTab('collections')}
              style={[styles.tabBtn, activeTab === 'collections' && { backgroundColor: theme.accent }]}
            >
              <Ionicons 
                name="folder-outline" 
                size={18} 
                color={activeTab === 'collections' ? (isFree ? '#FFFFFF' : '#1D2E42') : 'rgba(255,255,255,0.7)'} 
                style={{ marginRight: 6 }} 
              />
              <Text style={[
                styles.tabBtnText, 
                activeTab === 'collections' && { color: isFree ? '#FFFFFF' : '#1D2E42', fontWeight: '800' }
              ]}>
                Minhas Pastas ({collections.length})
              </Text>
            </TouchableOpacity>

            <TouchableOpacity 
              activeOpacity={0.8}
              onPress={() => setActiveTab('all')}
              style={[styles.tabBtn, activeTab === 'all' && { backgroundColor: theme.accent }]}
            >
              <Ionicons 
                name="heart-outline" 
                size={18} 
                color={activeTab === 'all' ? (isFree ? '#FFFFFF' : '#1D2E42') : 'rgba(255,255,255,0.7)'} 
                style={{ marginRight: 6 }} 
              />
              <Text style={[
                styles.tabBtnText, 
                activeTab === 'all' && { color: isFree ? '#FFFFFF' : '#1D2E42', fontWeight: '800' }
              ]}>
                Todos Salvos ({savedAnimals.length})
              </Text>
            </TouchableOpacity>
          </Animated.View>

          {isLoading ? (
            <View style={{ paddingVertical: 50, alignItems: 'center' }}>
              <ActivityIndicator size="large" color={theme.accent} />
            </View>
          ) : activeTab === 'collections' ? (
            /* Collections Grid */
            <View key={`collections-grid-${tier}`} style={styles.grid}>
              {/* New Collection Button */}
              <Animated.View entering={FadeInDown.delay(150).duration(350)}>
                <TouchableOpacity 
                  activeOpacity={0.8} 
                  onPress={handleOpenCreateModal}
                  style={[styles.collectionCard, { width: cardWidth }, styles.newCollectionCard, { borderColor: theme.accent }]}
                >
                  <View style={[styles.newCollectionIconBox, { backgroundColor: theme.accentLight }]}>
                    <Ionicons name="add" size={32} color={theme.accent} />
                  </View>
                  <Text style={[styles.newCollectionText, { color: theme.accent }]}>Nova Pasta</Text>
                </TouchableOpacity>
              </Animated.View>

              {/* Render Collections */}
              {collections.map((collection, idx) => (
                <Animated.View key={collection.id} entering={FadeInDown.delay(200 + idx * 60).duration(350)}>
                  <TouchableOpacity 
                    activeOpacity={0.9} 
                    onPress={() => router.push(`/collection/${collection.id}` as any)}
                    style={[styles.collectionCard, { width: cardWidth, borderColor: theme.cardBorder }]}
                  >
                    <Image 
                      source={{ uri: 'https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80' }} 
                      style={StyleSheet.absoluteFill} 
                    />
                    <LinearGradient
                      colors={['transparent', 'rgba(29, 46, 66,0.95)']}
                      style={styles.cardOverlay}
                    >
                      <View style={styles.cardBadge}>
                        <Ionicons name="folder" size={12} color={theme.accent} style={{ marginRight: 4 }} />
                        <Text style={styles.cardBadgeText}>
                          {collection.items?.length ?? 0} itens
                        </Text>
                      </View>
                      <Text style={styles.collectionName} numberOfLines={2}>{collection.name}</Text>
                    </LinearGradient>
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </View>
          ) : (
            /* All Saved Animals List */
            <View key={`all-saved-list-${tier}`} style={{ paddingHorizontal: 20 }}>
              {savedAnimals.length === 0 ? (
                <View style={{ paddingVertical: 50, alignItems: 'center' }}>
                  <Ionicons name="heart-dislike-outline" size={48} color="rgba(255,255,255,0.3)" />
                  <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 12 }}>
                    Nenhum animal salvo ainda
                  </Text>
                  <Text style={{ color: '#94A3B8', fontSize: 13, marginTop: 4, textAlign: 'center', lineHeight: 18 }}>
                    Toque no ícone de coração nos exemplares do catálogo para salvá-los nesta lista.
                  </Text>
                </View>
              ) : (
                <View style={isMobile ? undefined : styles.desktopGrid}>
                  {savedAnimals.map((animal, idx) => (
                    <View key={animal.id} style={isMobile ? undefined : styles.desktopGridItem}>
                      <AnimalCard animal={animal} index={idx} viewMode="list" isFavorite={true} />
                    </View>
                  ))}
                </View>
              )}
            </View>
          )}
        </ResponsiveContainer>
        
        {/* Bottom padding */}
        <View style={{ height: isMobile ? 110 : 60 }} />
      </ScrollView>

      {/* Modal Criar Pasta */}
      <Modal
        visible={isModalOpen}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setIsModalOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeInUp.duration(300)} style={[styles.modalCard, { borderColor: theme.accent }]}>
            <View style={styles.modalHeader}>
              <View style={[styles.modalIconBox, { backgroundColor: theme.accentLight }]}>
                <Ionicons name="folder-outline" size={24} color={theme.accent} />
              </View>
              <Text style={styles.modalTitle}>Criar Nova Pasta</Text>
              <Text style={styles.modalSubtitle}>Organize touros e matrizes por lote, criatório ou estratégia</Text>
            </View>

            <TextInput
              style={[styles.modalInput, { borderColor: theme.cardBorder }]}
              placeholder="Ex: Touros Central 2026, Matrizes Pista..."
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={newFolderName}
              onChangeText={setNewFolderName}
              autoFocus
            />

            <View style={styles.modalActions}>
              <TouchableOpacity 
                activeOpacity={0.8}
                onPress={() => setIsModalOpen(false)} 
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancelar</Text>
              </TouchableOpacity>

              <TouchableOpacity 
                activeOpacity={0.8}
                onPress={handleCreateCollection} 
                style={[styles.modalCreateBtn, { backgroundColor: theme.accent }]}
              >
                <Text style={[styles.modalCreateText, { color: isFree ? '#FFFFFF' : '#1D2E42' }]}>
                  Criar Pasta
                </Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 4,
  },
  tabSwitchContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    marginBottom: 20,
    gap: 10,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tabBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 20,
    gap: 16,
  },
  desktopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 16,
  },
  desktopGridItem: {
    width: '48.5%',
  },
  collectionCard: {
    minWidth: 160,
    height: 160,
    borderRadius: 16,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    backgroundColor: '#22364B',
  },
  newCollectionCard: {
    borderStyle: 'dashed',
    backgroundColor: 'rgba(212, 186, 128, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newCollectionIconBox: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  newCollectionText: {
    fontSize: 13,
    fontWeight: '700',
  },
  cardOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    padding: 12,
    justifyContent: 'space-between',
  },
  cardBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 46, 66,0.85)',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cardBadgeText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  collectionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 480,
    backgroundColor: '#1D2E42',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
  },
  modalHeader: {
    alignItems: 'center',
    marginBottom: 20,
  },
  modalIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
  },
  modalInput: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalCancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
  },
  modalCancelText: {
    color: '#94A3B8',
    fontWeight: '600',
    fontSize: 14,
  },
  modalCreateBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  modalCreateText: {
    fontWeight: '700',
    fontSize: 14,
  },
});
