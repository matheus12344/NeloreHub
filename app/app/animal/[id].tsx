import { AnimalWatermark } from '@/components/AnimalWatermark';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  ScrollView,
  TouchableOpacity,
  Dimensions,
  Linking,
  Share,
  Modal,
  Alert,
  TextInput,
  ActivityIndicator,
  Platform
} from 'react-native';
import RenderHtml from 'react-native-render-html';
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { Animal, DepMetric } from '@/types/database';
import { fetchAnimalById, toggleFavoriteAnimal, addAnimalToCollection, fetchCollections, createCollection } from '@/services/api';
import { useSubscription } from '@/context/SubscriptionContext';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Toast } from '@/components/ui/Toast';
import { PedigreeTree } from '@/components/PedigreeTree';
import { AnimalPhotoViewerModal } from '@/components/AnimalPhotoViewerModal';
import { AnimalCommentsSection } from '@/components/AnimalCommentsSection';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
  withRepeat,
  withSequence
} from 'react-native-reanimated';
import { useResponsive } from '@/hooks/useResponsive';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';

// Animated individual DEP progress bar component
function AnimatedDepRow({ dep, index, accentColor = '#D4BA80' }: { dep: DepMetric, index: number, accentColor?: string }) {
  const progressWidth = useSharedValue(0);

  useEffect(() => {
    progressWidth.value = withDelay(
      index * 70,
      withSpring(dep.progress * 100, { damping: 14, stiffness: 90 })
    );
  }, [dep.progress]);

  const animatedBarStyle = useAnimatedStyle(() => ({
    width: `${progressWidth.value}%`,
  }));

  return (
    <Animated.View
      entering={FadeInDown.delay(index * 60).duration(350)}
      style={styles.depRow}
    >
      <View style={styles.depInfoRow}>
        <View>
          <Text style={styles.depName}>
            {dep.name} <Text style={styles.depLabel}>({dep.label})</Text>
          </Text>
        </View>
        <View style={styles.depValuesRow}>
          <Text style={styles.depValue}>{dep.value}</Text>
          <View style={[styles.percentileTag, dep.isTop && { backgroundColor: accentColor }]}>
            <Text style={[styles.percentileTagText, dep.isTop && { color: '#1D2E42' }]}>
              {dep.percentile}
            </Text>
          </View>
        </View>
      </View>

      {/* Dynamic Animated Bar */}
      <View style={styles.progressBarBg}>
        <Animated.View style={[styles.progressBarFill, { backgroundColor: accentColor }, animatedBarStyle]} />
      </View>
    </Animated.View>
  );
}

function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr || dateStr.trim() === '' || dateStr.toUpperCase() === 'ND') {
    return 'ND';
  }
  const clean = dateStr.trim();
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    return clean;
  }
  const parsedDate = new Date(clean);
  if (!isNaN(parsedDate.getTime())) {
    const day = String(parsedDate.getUTCDate()).padStart(2, '0');
    const month = String(parsedDate.getUTCMonth() + 1).padStart(2, '0');
    const year = parsedDate.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }
  return clean;
}

function formatValueOrND(value: string | number | null | undefined, suffix?: string): string {
  if (value === null || value === undefined || value === '') {
    return 'ND';
  }
  if (typeof value === 'number') {
    if (isNaN(value)) return 'ND';
    const formattedNum = new Intl.NumberFormat('pt-BR').format(value);
    return suffix ? `${formattedNum} ${suffix}` : formattedNum;
  }
  const str = String(value).trim();
  if (!str || str.toUpperCase() === 'ND' || str.toLowerCase() === 'null') {
    return 'ND';
  }
  if (suffix && !str.toLowerCase().includes(suffix.toLowerCase())) {
    return `${str} ${suffix}`;
  }
  return str;
}

export default function AnimalDetailsScreen() {
  const { id } = useLocalSearchParams();
  const [animal, setAnimal] = useState<Animal | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const { tier, theme, isFree, isPro, isVip, canContactSeller, canSaveFavorites } = useSubscription();
  const { user } = useAuth();
  const currentUserId = user?.id || null;

  const [collections, setCollections] = useState<any[]>([]);

  useEffect(() => {
    let isMounted = true;
    const rawParam = Array.isArray(id) ? id[0] : id;
    const normalizedId = rawParam
      ? (() => {
          try {
            return decodeURIComponent(String(rawParam));
          } catch {
            return String(rawParam);
          }
        })()
      : '';

    const loadData = async () => {
      if (!normalizedId) return;
      setIsLoading(true);
      setActiveImageIndex(0);
      try {
        const [animalData, collectionsData] = await Promise.all([
          fetchAnimalById(normalizedId),
          currentUserId ? fetchCollections(currentUserId) : Promise.resolve({ collections: [], favorites: [] }),
        ]);
        if (isMounted) {
          setAnimal(animalData);
          const resolvedId = animalData?.id || normalizedId;
          setCollections(collectionsData?.collections || []);
          const isFav = collectionsData?.favorites?.some((fav: any) => fav.id === resolvedId) ?? false;
          setIsFavorite(isFav);
          const containingColIds = (collectionsData?.collections || [])
            .filter((col: any) => (col.items || []).some((item: any) => item.animal?.id === resolvedId))
            .map((col: any) => col.id);
          setSavedCollectionIds(containingColIds);
        }
      } catch (err) {
        console.error('Error loading animal:', err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };
    loadData();
    return () => {
      isMounted = false;
    };
  }, [id, currentUserId]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [savedCollectionIds, setSavedCollectionIds] = useState<string[]>([]);
  const [collectionModalVisible, setCollectionModalVisible] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [isPedigreeModalVisible, setIsPedigreeModalVisible] = useState(false);
  const [isPhotoViewerOpen, setIsPhotoViewerOpen] = useState(false);

  // Toast state
  const [toastVisible, setToastVisible] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [toastType, setToastType] = useState<'success' | 'favorite' | 'info'>('success');

  // Pulsing badge animation
  const badgeScale = useSharedValue(1);
  useEffect(() => {
    badgeScale.value = withRepeat(
      withSequence(
        withTiming(1.05, { duration: 800 }),
        withTiming(1, { duration: 800 })
      ),
      -1,
      true
    );
  }, []);

  const animatedBadgeStyle = useAnimatedStyle(() => ({
    transform: [{ scale: badgeScale.value }],
  }));

  const images: string[] = React.useMemo(() => {
    if (!animal) return [];
    const list: string[] = [];

    // Prioriza fotos estruturadas de AnimalImage
    if (Array.isArray(animal.images) && animal.images.length > 0) {
      const sorted = [...animal.images].sort((a: any, b: any) => (a.sortOrder || 0) - (b.sortOrder || 0));
      sorted.forEach((img: any) => {
        const u = typeof img === 'string' ? img : img?.url;
        if (u && typeof u === 'string' && u.trim()) list.push(u.trim());
      });
    }

    // Inclui fotos de animal.gallery
    if (Array.isArray(animal.gallery) && animal.gallery.length > 0) {
      animal.gallery.forEach((g: any) => {
        const u = typeof g === 'string' ? g : g?.url;
        if (u && typeof u === 'string' && u.trim()) list.push(u.trim());
      });
    }

    // Se tiver foto principal, assegura presença no topo
    if (animal.imageUrl && typeof animal.imageUrl === 'string' && animal.imageUrl.trim()) {
      list.unshift(animal.imageUrl.trim());
    }

    const unique = Array.from(new Set(list.filter(Boolean)));
    return unique.length > 0 ? unique : (animal.imageUrl ? [animal.imageUrl] : []);
  }, [animal]);

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: theme.accent, marginTop: 12 }}>Carregando dados...</Text>
      </SafeAreaView>
    );
  }

  if (!animal) {
    return (
      <SafeAreaView style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#D4BA80" />
        <Text style={styles.notFoundText}>Exemplar não encontrado.</Text>
        <Button title="Voltar ao Catálogo" onPress={() => router.back()} style={{ marginTop: 16 }} />
      </SafeAreaView>
    );
  }

  const displayName = animal.alternativeName
    ? `${animal.name} (${animal.alternativeName})`
    : animal.name;

  const breeder: any = (animal as any).breederProfile || {
    id: animal.breederId || '1',
    name: animal.breeder || 'Criatório NeloreHub',
    location: `${animal.sellerContact?.city || 'Brasil'}, ${animal.sellerContact?.uf || 'BR'}`,
    phone: animal.sellerContact?.phone || '',
    whatsapp: animal.sellerContact?.whatsapp || '',
    logo: 'https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=200&q=80',
    coverImage: 'https://images.unsplash.com/photo-1517722014278-c256a91a6fba?auto=format&fit=crop&w=1200&q=80',
    description: 'Criatório participante da rede oficial NeloreHub.',
    verified: true,
    rating: 4.9,
    totalAnimals: 1,
    specialties: []
  };

  const handleOpenCollectionModal = () => {
    if (!currentUserId) {
      Alert.alert(
        'Autenticação Necessária',
        'Faça login ou crie sua conta para favoritar exemplares e organizar em pastas.',
        [
          { text: 'Entrar', onPress: () => router.push('/(auth)/login') },
          { text: 'Cancelar', style: 'cancel' }
        ]
      );
      return;
    }
    setCollectionModalVisible(true);
  };

  const handleFavoriteToggle = () => {
    handleOpenCollectionModal();
  };

  const handleSaveToGeneralFavorites = async () => {
    if (!currentUserId || !animal) return;
    const next = !isFavorite;
    setIsFavorite(next);
    setToastType('favorite');
    setToastMessage(next ? `${animal.name} adicionado aos Favoritos Gerais!` : `${animal.name} removido dos favoritos.`);
    setToastVisible(true);
    setCollectionModalVisible(false);
    await toggleFavoriteAnimal(currentUserId, animal.id);
  };

  const handleSaveToCollection = async (collectionId: string, collectionName: string) => {
    if (!currentUserId || !animal) return;
    setCollectionModalVisible(false);
    setToastType('success');
    setToastMessage(`Adicionado na pasta "${collectionName}"!`);
    setToastVisible(true);
    setIsFavorite(true);
    setSavedCollectionIds((prev) => Array.from(new Set([...prev, collectionId])));
    await addAnimalToCollection(collectionId, animal.id);
    await toggleFavoriteAnimal(currentUserId, animal.id);
  };

  const handleCreateAndSaveToCollection = async () => {
    if (!currentUserId || !animal) {
      Alert.alert('Autenticação Necessária', 'Faça login para criar pastas.');
      return;
    }
    const cleanName = newFolderName.trim();
    if (!cleanName) {
      Alert.alert('Nome da Pasta', 'Digite um nome para a nova pasta antes de salvar.');
      return;
    }

    setIsCreatingFolder(true);
    try {
      const newCol = await createCollection({
        userId: currentUserId,
        collectionName: cleanName,
        description: 'Pasta personalizada de favoritos',
      });

      if (newCol) {
        setCollections((prev: any) => [newCol, ...prev]);
        setSavedCollectionIds((prev) => [...prev, newCol.id]);
        setIsFavorite(true);
        setNewFolderName('');
        setCollectionModalVisible(false);
        setToastType('success');
        setToastMessage(`Salvo na nova pasta "${cleanName}"!`);
        setToastVisible(true);
        await addAnimalToCollection(newCol.id, animal.id);
        await toggleFavoriteAnimal(currentUserId, animal.id);
      } else {
        Alert.alert('Aviso', 'Não foi possível criar a pasta no servidor.');
      }
    } catch (err) {
      console.error('Erro ao criar pasta:', err);
      Alert.alert('Erro', 'Ocorreu um erro ao salvar na nova pasta.');
    } finally {
      setIsCreatingFolder(false);
    }
  };

  const handleShare = async () => {
    try {
      await Share.share({
        title: `${animal.name} - NeloreHub`,
        message: `Confira a ficha técnica do animal ${animal.name} (${animal.category}) no NeloreHub: Linhagem ${animal.lineage || 'Nelore PO'} - Criatório: ${animal.breeder}`,
      });
    } catch (error) {
      console.log('Error sharing:', error);
    }
  };

  const handleOpenAd = async () => {
    const adUrl = 'https://www.carlosmarinoassessoria.com.br/';
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.open(adUrl, '_blank', 'noopener,noreferrer');
      } else {
        const canOpen = await Linking.canOpenURL(adUrl);
        if (canOpen) {
          await Linking.openURL(adUrl);
        } else {
          await Linking.openURL(adUrl);
        }
      }
    } catch (err) {
      console.error('Erro ao abrir link do anúncio:', err);
      Linking.openURL(adUrl).catch(() => { });
    }
  };

  // DEPs to show based on subscription tier
  const isVirtualAncestor = Boolean(animal.isVirtualAncestor || animal.pedigree?.isVirtualAncestor);
  const sourceChildId =
    animal.sourceChild?.id ||
    (typeof animal.pedigree?.sourceChildId === 'string' ? animal.pedigree.sourceChildId : null);
  const sourceChildName =
    animal.sourceChild?.name ||
    (typeof animal.pedigree?.sourceChildName === 'string' ? animal.pedigree.sourceChildName : null);
  const descendants = Array.isArray(animal.descendants) && animal.descendants.length > 0
    ? animal.descendants
    : Array.isArray(animal.pedigree?.virtualDescendants)
      ? (animal.pedigree.virtualDescendants as Array<{ id: string; name: string; rgd?: string | null; slotLabel: string }>).map((d) => ({
          id: d.id,
          name: d.name,
          rgd: d.rgd ?? null,
          imageUrl: null,
          lineage: null,
          relationLabel: d.slotLabel || 'Descendente',
        }))
      : [];

  const awardTopics = (() => {
    if (!Array.isArray(animal.awards) || animal.awards.length === 0) return [];
    const sorted = [...animal.awards].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    const list: Array<{ text: string; details?: string }> = [];
    for (const award of sorted) {
      const raw = (award.title || award.description || '').trim();
      if (!raw) continue;
      const lines = raw
        .split(/\r?\n/)
        .map((line) => line.replace(/^[-•*]\s*/, '').trim())
        .filter(Boolean);
      const detailsParts = [award.event, award.location, award.year]
        .map((v) => (typeof v === 'string' ? v.trim() : ''))
        .filter(Boolean);
      const details = detailsParts.length > 0 ? detailsParts.join(' • ') : undefined;
      if (lines.length > 1) {
        lines.forEach((line) => list.push({ text: line }));
      } else {
        list.push({ text: lines[0] || raw, details });
      }
    }
    return list;
  })();

  const allDeps = animal.deps || [];
  const showLockedDepsCard = !isVirtualAncestor && (Boolean(animal.hasLockedDeps) || (!canContactSeller && allDeps.length === 0));
  const visibleDeps = allDeps;

  return (
    <View style={[styles.container, { backgroundColor: theme.primary }]}>
      <Toast
        visible={toastVisible}
        message={toastMessage}
        type={toastType}
        onHide={() => setToastVisible(false)}
      />

      <Stack.Screen
        options={{
          title: animal.name,
          headerStyle: { backgroundColor: theme.primary },
          headerTintColor: theme.accent,
          headerTitleStyle: { fontWeight: '800', fontSize: 18 },
          headerRight: () => (
            <View style={{ flexDirection: 'row', gap: 12, marginRight: 8 }}>
              <TouchableOpacity onPress={handleShare}>
                <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
              </TouchableOpacity>
              {!isVirtualAncestor && (
                <TouchableOpacity onPress={handleFavoriteToggle}>
                  <Ionicons
                    name={isFavorite ? "heart" : "heart-outline"}
                    size={24}
                    color={isFavorite ? "#EF4444" : "#FFFFFF"}
                  />
                </TouchableOpacity>
              )}
            </View>
          )
        }}
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <ResponsiveContainer maxWidth={980}>
          {/* Gallery / Carousel */}
          <View style={styles.galleryBlock}>
            {isVirtualAncestor && images.length === 0 ? (
              <LinearGradient
                colors={['#12263F', '#1D2E42']}
                style={styles.virtualHeroBanner}
              >
                <View style={styles.virtualHeroIconCircle}>
                  <Ionicons name="git-branch-outline" size={30} color="#D4BA80" />
                </View>
                <Text style={styles.virtualHeroTag}>GENEALOGIA INTELIGENTE • REGISTRO HISTÓRICO</Text>
                <Text style={styles.virtualHeroSub}>
                  Ancestral referenciado no acervo NeloreHub. Explore abaixo sua árvore ascendente e descendentes cadastrados.
                </Text>
              </LinearGradient>
            ) : (
              <View style={styles.carouselContainer}>
                <TouchableOpacity
                  activeOpacity={0.92}
                  onPress={() => setIsPhotoViewerOpen(true)}
                  style={styles.mainImageTouchArea}
                >
                  <Animated.Image
                    key={activeImageIndex}
                    entering={FadeIn.duration(300)}
                    source={{ uri: images[activeImageIndex] || animal.imageUrl }}
                    style={styles.mainImage}
                    resizeMode="cover"
                  />
                  <AnimalWatermark />
                  <LinearGradient
                    colors={['transparent', 'rgba(29, 46, 66, 0.75)']}
                    style={styles.imageGradient}
                  />
                </TouchableOpacity>

                {/* Sêmen Floating Badge */}
                {animal.semenAvailable && (
                  <Animated.View style={[styles.semenFloatingBadge, { backgroundColor: theme.accent }, animatedBadgeStyle]}>
                    <Ionicons name="sparkles" size={14} color={isFree ? "#FFFFFF" : "#1D2E42"} style={{ marginRight: 4 }} />
                    <Text style={[styles.semenFloatingText, { color: isFree ? "#FFFFFF" : "#1D2E42" }]}>
                      DOSES DE SÊMEN DISPONÍVEIS
                    </Text>
                  </Animated.View>
                )}

                {/* Contador Flutuante se houver múltiplas fotos */}
                {images.length > 1 && (
                  <View style={styles.photoCountFloating}>
                    <Ionicons name="images-outline" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.photoCountFloatingText}>
                      {activeImageIndex + 1} / {images.length}
                    </Text>
                  </View>
                )}

                {/* Botão de Tela Cheia / Foto Completa */}
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setIsPhotoViewerOpen(true)}
                  style={styles.expandPhotoBtn}
                >
                  <Ionicons name="scan-outline" size={14} color="#D4BA80" style={{ marginRight: 5 }} />
                  <Text style={styles.expandPhotoBtnText}>
                    {images.length > 1 ? `Ver Todas (${images.length})` : 'Foto Completa'}
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Miniaturas de Fotos em Linha Separada (quando houver mais de 1 foto) */}
            {images.length > 1 && (
              <View style={styles.thumbnailsContainer}>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.thumbnailsScrollContent}
                >
                  {images.map((img, idx) => {
                    const isActive = activeImageIndex === idx;
                    return (
                      <TouchableOpacity
                        key={idx}
                        activeOpacity={0.8}
                        onPress={() => setActiveImageIndex(idx)}
                        style={[
                          styles.thumbnailWrap,
                          isActive && { borderColor: theme.accent, borderWidth: 2.5 }
                        ]}
                      >
                        <Image source={{ uri: img }} style={styles.thumbnailImg} resizeMode="cover" />
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>
            )}
          </View>

          <View style={styles.content}>
            {/* Header Info */}
            <Animated.View entering={FadeInDown.duration(400)} style={styles.headerBlock}>
              <View style={styles.tagsContainer}>
                <View style={[styles.categoryPill, { borderColor: theme.accent, backgroundColor: theme.accentLight }]}>
                  <Text style={[styles.categoryPillText, { color: theme.accent }]}>{animal.category.toUpperCase()}</Text>
                </View>
                <View style={styles.racePill}>
                  <Text style={styles.racePillText}>{animal.race || 'Nelore PO'}</Text>
                </View>
                <View style={styles.rgdPill}>
                  <Text style={styles.rgdPillText}>RGD: {animal.rgd || 'PO'}</Text>
                </View>
                {Boolean(animal.pedigree?.isNewOption) && (
                  <View style={styles.novaOpcaoPill}>
                    <Ionicons name="git-branch" size={11} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.novaOpcaoPillText}>NOVA OPÇÃO</Text>
                  </View>
                )}
                {isVirtualAncestor && (
                  <View style={styles.novaOpcaoPill}>
                    <Ionicons name="time-outline" size={11} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.novaOpcaoPillText}>REGISTRO HISTÓRICO</Text>
                  </View>
                )}
              </View>

              <Text style={styles.animalTitle}>{animal.name}</Text>

              {isVirtualAncestor ? (
                sourceChildId && sourceChildName ? (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => router.push(`/animal/${sourceChildId}`)}
                    style={styles.breederLinkRow}
                  >
                    <Ionicons name="arrow-back" size={16} color={theme.accent} style={{ marginRight: 6 }} />
                    <Text style={[styles.breederName, { color: theme.accent }]}>
                      Voltar para {sourceChildName}
                    </Text>
                  </TouchableOpacity>
                ) : null
              ) : (
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push(`/breeder/${animal.breederId || '1'}` as any)}
                  style={styles.breederLinkRow}
                >
                  <Ionicons name="shield-checkmark" size={18} color={theme.accent} style={{ marginRight: 6 }} />
                  <Text style={[styles.breederName, { color: theme.accent }]}>{animal.breeder}</Text>
                  <Ionicons name="chevron-forward" size={16} color="rgba(255,255,255,0.4)" />
                </TouchableOpacity>
              )}
            </Animated.View>

            {/* Ficha de Registro Oficial */}
            <Animated.View entering={FadeInDown.delay(100).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="document-text-outline" size={18} color="#D4BA80" />
                  <Text style={styles.sectionHeaderTitle}>Ficha de Registro Oficial</Text>
                </View>
                <View style={[styles.decilBadge, { backgroundColor: 'rgba(212, 186, 128, 0.15)', borderWidth: 1, borderColor: '#D4BA80' }]}>
                  <Text style={[styles.decilBadgeText, { color: '#D4BA80' }]}>DADOS CADASTRAIS</Text>
                </View>
              </View>

              <View style={styles.matrixGrid}>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>RGD Oficial</Text>
                  <Text style={[styles.matrixVal, { color: '#D4BA80', fontFamily: 'SpaceMono' }]}>
                    {animal.rgd?.trim() || 'ND'}
                  </Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Linhagem</Text>
                  <Text style={styles.matrixVal}>{animal.lineage?.trim() || 'Nelore PO'}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Nascimento</Text>
                  <Text style={styles.matrixVal}>{formatDateBR(animal.birthDate)}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Sexo</Text>
                  <Text style={styles.matrixVal}>{animal.sex || 'ND'}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Idade</Text>
                  <Text style={styles.matrixVal}>{animal.age || 'ND'}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Raça</Text>
                  <Text style={styles.matrixVal}>{animal.race || 'Nelore PO'}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Categoria</Text>
                  <Text style={styles.matrixVal}>{animal.category || 'ND'}</Text>
                </View>
                <View style={styles.matrixItem}>
                  <Text style={styles.matrixLabel}>Peso Atual</Text>
                  <Text style={[styles.matrixVal, { color: theme.accent }]}>
                    {formatValueOrND(animal.weight || animal.measurements?.maxWeightKg, 'kg')}
                  </Text>
                </View>
              </View>
            </Animated.View>

            {/* Ficha Biométrica & Medidas Corporais (8 Medidas Oficiais) */}
            <Animated.View entering={FadeInDown.delay(150).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
              <View style={styles.sectionHeaderRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Ionicons name="speedometer-outline" size={18} color="#D4BA80" />
                  <Text style={styles.sectionHeaderTitle}>Ficha Biométrica & Medidas Corporais</Text>
                </View>
                <View style={[styles.decilBadge, { backgroundColor: 'rgba(255, 255, 255, 0.08)' }]}>
                  <Text style={[styles.decilBadgeText, { color: 'rgba(255, 255, 255, 0.7)' }]}>8 MEDIDAS</Text>
                </View>
              </View>
              <Text style={styles.sectionSubtitle}>Avaliação morfométrica padronizada e biometria zootécnica oficial:</Text>

              <View style={styles.biometryGrid}>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Altura Anterior</Text>
                  <Text style={styles.biometrySub}>Cernelha</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.frontHeightCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Altura Posterior</Text>
                  <Text style={styles.biometrySub}>Garupa</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.rearHeightCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Comp. Corporal</Text>
                  <Text style={styles.biometrySub}>Espádua a ísquio</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.bodyLengthCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Perímetro Torácico</Text>
                  <Text style={styles.biometrySub}>Caixa torácica</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.chestCircumferenceCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Comp. da Garupa</Text>
                  <Text style={styles.biometrySub}>Ílio ao ísquio</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.rumpLengthCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Largura da Garupa</Text>
                  <Text style={styles.biometrySub}>Entre ílios</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.rumpWidthCm, 'cm')}</Text>
                </View>
                <View style={styles.biometryCard}>
                  <Text style={styles.biometryLabel}>Circ. Escrotal (CE)</Text>
                  <Text style={styles.biometrySub}>Andrológico</Text>
                  <Text style={styles.biometryVal}>{formatValueOrND(animal.measurements?.scrotalCircumferenceCm, 'cm')}</Text>
                </View>
                <View style={[styles.biometryCard, { borderColor: 'rgba(212, 186, 128, 0.4)' }]}>
                  <Text style={[styles.biometryLabel, { color: '#D4BA80' }]}>Peso Máximo</Text>
                  <Text style={styles.biometrySub}>Pesar adulto</Text>
                  <Text style={[styles.biometryVal, { color: '#D4BA80' }]}>
                    {formatValueOrND(animal.measurements?.maxWeightKg || animal.weight, 'kg')}
                  </Text>
                </View>
              </View>
            </Animated.View>

            {/* DEPs Genetic Gauges with Dynamic Animations */}
            {(visibleDeps.length > 0 || showLockedDepsCard) && (
              <Animated.View entering={FadeInDown.delay(200).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeaderTitle}>Régua de DEPs Genéticas (Avaliação Oficial)</Text>
                  <View style={[styles.decilBadge, { backgroundColor: theme.accent }]}>
                    <Text style={[styles.decilBadgeText, { color: isFree ? "#FFFFFF" : "#1D2E42" }]}>OFICIAL</Text>
                  </View>
                </View>
                <Text style={styles.sectionSubtitle}>
                  {showLockedDepsCard
                    ? 'Métricas genômicas e percentis oficiais restritos a assinantes:'
                    : 'Métricas genômicas e de carcaça completas avaliadas oficialmente:'}
                </Text>

                {visibleDeps.length > 0 && (
                  <View style={styles.depsContainer}>
                    {visibleDeps.map((dep: DepMetric, index: number) => (
                      <AnimatedDepRow key={dep.name} dep={dep} index={index} accentColor={theme.accent} />
                    ))}
                  </View>
                )}

                {/* Paywall Lock Card for Free Tier */}
                {showLockedDepsCard && (
                  <View style={styles.paywallBlock}>
                    <LinearGradient
                      colors={['rgba(29, 46, 66, 0.9)', '#1D2E42']}
                      style={styles.paywallOverlay}
                    >
                      <View style={styles.lockCircle}>
                        <Ionicons name="lock-closed" size={24} color="#D4BA80" />
                      </View>
                      <Text style={styles.paywallTitle}>DEPs Genéticas Bloqueadas</Text>
                      <Text style={styles.paywallDesc}>
                        Assine o Plano Criador PRO para ter acesso a todas as métricas genômicas do animal.
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.85}
                        onPress={() => router.push('/plans')}
                        style={styles.upgradeBtn}
                      >
                        <Ionicons name="star" size={16} color="#1D2E42" style={{ marginRight: 6 }} />
                        <Text style={styles.upgradeBtnText}>Desbloquear com Criador PRO</Text>
                      </TouchableOpacity>
                    </LinearGradient>
                  </View>
                )}
              </Animated.View>
            )}

            {/* Genealogia Oficial (Pedigree) */}
            <Animated.View entering={FadeInDown.delay(250).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
              <View style={styles.pedigreeHeaderRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.sectionHeaderTitle}>Genealogia Oficial (Pedigree)</Text>
                  <Text style={styles.sectionSubtitle}>Toque em qualquer ancestral para abrir sua ficha e linhagem (Pais, Avós, Bisavós e Trisavós):</Text>
                </View>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => setIsPedigreeModalVisible(true)}
                  style={styles.expandHeaderBtn}
                >
                  <Ionicons name="scan-outline" size={13} color="#D4BA80" style={{ marginRight: 4 }} />
                  <Text style={styles.expandHeaderBtnText}>Tela Cheia</Text>
                </TouchableOpacity>
              </View>

              <PedigreeTree
                animalId={isVirtualAncestor ? undefined : animal.id}
                genealogy={animal.genealogy}
                animalName={displayName}
                animalRgd={animal.rgd}
                animalSex={animal.sex}
                animalBirthDate={animal.birthDate}
                animalRace={animal.race}
                animalCategory={animal.category}
                animalPedigree={animal.pedigree}
                onExpand={() => setIsPedigreeModalVisible(true)}
                onNavigateAncestor={() => setIsPedigreeModalVisible(false)}
              />
            </Animated.View>

            {descendants.length > 0 && (
              <Animated.View entering={FadeInDown.delay(270).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
                <View style={styles.sectionHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="git-branch-outline" size={18} color="#D4BA80" />
                    <Text style={styles.sectionHeaderTitle}>
                      Descendentes no Acervo ({descendants.length})
                    </Text>
                  </View>
                </View>
                <Text style={styles.sectionSubtitle}>
                  Exemplares cadastrados que possuem este animal em sua árvore genealógica:
                </Text>
                <View style={styles.descendantsList}>
                  {descendants.map((desc) => (
                    <TouchableOpacity
                      key={desc.id}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={`Abrir ficha de ${desc.name}`}
                      onPress={() => router.push(`/animal/${encodeURIComponent(desc.id)}` as any)}
                      style={styles.descendantRow}
                    >
                      {desc.imageUrl ? (
                        <Image
                          source={{ uri: desc.imageUrl }}
                          style={styles.descendantThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View style={styles.descendantThumbPlaceholder}>
                          <Ionicons name="paw-outline" size={18} color="#D4BA80" />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.descendantName} numberOfLines={1}>{desc.name}</Text>
                        <Text style={styles.descendantSub} numberOfLines={1}>
                          {desc.relationLabel}{desc.rgd ? ` · RGD ${desc.rgd}` : ''}{desc.lineage ? ` · ${desc.lineage}` : ''}
                        </Text>
                      </View>
                      <Ionicons name="chevron-forward" size={18} color="#D4BA80" />
                    </TouchableOpacity>
                  ))}
                </View>
              </Animated.View>
            )}

            {/* Premiações e Conquistas (Opcional - só exibe se houver premiações cadastradas) */}
            {awardTopics.length > 0 && (
              <Animated.View entering={FadeInDown.delay(285).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
                <View style={styles.sectionHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                    <View style={styles.awardsIconBadge}>
                      <Ionicons name="trophy" size={16} color="#D4BA80" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.sectionHeaderTitle}>Premiações e Conquistas</Text>
                      <Text style={styles.awardsHeaderSub}>Títulos em pistas e grandes campeonatos</Text>
                    </View>
                  </View>
                  <View style={styles.awardsCountPill}>
                    <Ionicons name="ribbon-outline" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.awardsCountText}>
                      {awardTopics.length} {awardTopics.length === 1 ? 'Título' : 'Títulos'}
                    </Text>
                  </View>
                </View>

                <View style={styles.awardsList}>
                  {awardTopics.map((topic, idx) => (
                    <View key={`${idx}-${topic.text.slice(0, 24)}`} style={styles.awardItemRow}>
                      <View style={styles.awardBullet} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.awardItemText}>{topic.text}</Text>
                        {Boolean(topic.details) && (
                          <Text style={styles.awardItemDetails}>{topic.details}</Text>
                        )}
                      </View>
                    </View>
                  ))}
                </View>
              </Animated.View>
            )}

            {/* Technical Comment (Opcional - só exibe se preenchido) */}
            {Boolean(
              animal.technicalComment &&
              animal.technicalComment.replace(/<[^>]*>/g, '').trim().length > 0
            ) && (
                <Animated.View entering={FadeInDown.delay(300).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
                  <Text style={styles.sectionHeaderTitle}>Comentário Técnico</Text>
                  <RenderHtml
                    contentWidth={Dimensions.get('window').width - 80}
                    source={{
                      html: (animal.technicalComment!.includes('<')
                        ? animal.technicalComment!
                        : animal.technicalComment!.replace(/\n/g, '<br/>')
                      ).replace(/&nbsp;/g, ' ').replace(/\u00A0/g, ' ')
                    }}
                    baseStyle={{ ...styles.bodyText, color: '#D1D5DB' }}
                    tagsStyles={{
                      p: { marginBottom: 10, lineHeight: 22 },
                      strong: { fontWeight: '700', color: '#FFFFFF' }
                    }}
                    ignoredStyles={['color', 'backgroundColor', 'fontFamily']}
                  />
                </Animated.View>
              )}

            {/* Informações Históricas Complementares (Opcional - cadastrado na plataforma web) */}
            {Boolean(
              animal.historicalInfo &&
              animal.historicalInfo.replace(/<[^>]*>/g, '').trim().length > 0
            ) && (
                <Animated.View entering={FadeInDown.delay(310).duration(400)} style={[styles.sectionCard, { borderColor: theme.cardBorder }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                    <Ionicons name="book-outline" size={18} color="#D4BA80" style={{ marginRight: 8 }} />
                    <Text style={styles.sectionHeaderTitle}>Informações Históricas Complementares</Text>
                  </View>
                  {animal.historicalInfo!.includes('<') ? (
                    <RenderHtml
                      contentWidth={Dimensions.get('window').width - 80}
                      source={{
                        html: animal.historicalInfo!.replace(/&nbsp;/g, ' ').replace(/\u00A0/g, ' ')
                      }}
                      baseStyle={{ ...styles.bodyText, color: '#D1D5DB' }}
                      tagsStyles={{
                        p: { marginBottom: 10, lineHeight: 22 },
                        strong: { fontWeight: '700', color: '#FFFFFF' }
                      }}
                      ignoredStyles={['color', 'backgroundColor', 'fontFamily']}
                    />
                  ) : (
                    <Text style={[styles.bodyText, { color: '#CBD5E1', lineHeight: 22, fontSize: 13 }]}>
                      {animal.historicalInfo!.trim()}
                    </Text>
                  )}
                </Animated.View>
              )}

            {/* Espaço Publicitário - Curso de Morfologia Carlos Marino */}
            <Animated.View entering={FadeInDown.delay(320).duration(400)} style={styles.adBannerCard}>
              <LinearGradient
                colors={['#14254C', '#0A152C']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.adBannerGradient}
              >
                {/* Ad Header Bar */}
                <View style={styles.adHeaderRow}>
                  <View style={styles.adBadge}>
                    <Ionicons name="megaphone-outline" size={11} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.adBadgeText}>ESPAÇO PUBLICITÁRIO</Text>
                  </View>
                  <View style={styles.adPartnerTag}>
                    <Ionicons name="ribbon-outline" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.adPartnerText}>Carlos Marino Assessoria</Text>
                  </View>
                </View>

                {/* Ad Main Info */}
                <View style={styles.adContentRow}>
                  <View style={styles.adIconBox}>
                    <Ionicons name="school" size={24} color="#D4BA80" />
                  </View>
                  <View style={styles.adTextWrap}>
                    <Text style={styles.adTitle}>Noções de Morfologia da Raça Nelore</Text>
                    <Text style={styles.adAuthor}>por Carlos Marino</Text>
                  </View>
                </View>

                {/* Engaging Copy */}
                <Text style={styles.adDescription}>
                  Aprenda a avaliar aprumos, carcaça, funcionalidade e padrão racial com um dos maiores jurados e especialistas em Zebuínos do Brasil. Desenvolva olho clínico apurado para selecionar animais superiores e valorizar o seu plantel.
                </Text>

                {/* Feature Highlights */}
                <View style={styles.adFeaturesRow}>
                  <View style={styles.adFeaturePill}>
                    <Ionicons name="checkmark-circle" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.adFeatureText}>Avaliação em Pista</Text>
                  </View>
                  <View style={styles.adFeaturePill}>
                    <Ionicons name="checkmark-circle" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.adFeatureText}>Padrão Racial & Carcaça</Text>
                  </View>
                  <View style={styles.adFeaturePill}>
                    <Ionicons name="checkmark-circle" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                    <Text style={styles.adFeatureText}>Inscrições Abertas</Text>
                  </View>
                </View>

                {/* Call to Action Button */}
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleOpenAd}
                  style={styles.adCtaBtn}
                  accessibilityLabel="Acessar o site do curso de morfologia de Carlos Marino"
                >
                  <Text style={styles.adCtaBtnText}>Conhecer o Curso no Site Oficial</Text>
                  <Ionicons name="open-outline" size={16} color="#1D2E42" style={{ marginLeft: 6 }} />
                </TouchableOpacity>
              </LinearGradient>
            </Animated.View>

            {/* Seção de Comentários da Comunidade */}
            {!isVirtualAncestor && (
              <AnimalCommentsSection
                animalId={animal.id}
                animalName={displayName}
                accentColor={theme.accent}
                cardBorder={theme.cardBorder}
              />
            )}

            {/* Bottom Action CTA - Salvar em Coleção */}
            {!isVirtualAncestor && (
              <Animated.View entering={FadeInUp.delay(400).duration(400)} style={styles.actionButtonsContainer}>
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={handleOpenCollectionModal}
                  style={[
                    styles.saveCollectionPrimaryBtn,
                    { backgroundColor: theme.accent }
                  ]}
                  accessibilityLabel="Salvar em Coleção"
                >
                  <Ionicons
                    name="folder-outline"
                    size={20}
                    color={isFree ? "#FFFFFF" : "#1D2E42"}
                    style={{ marginRight: 8 }}
                  />
                  <Text style={[styles.saveCollectionPrimaryBtnText, { color: isFree ? "#FFFFFF" : "#1D2E42" }]}>
                    Salvar em Coleção
                  </Text>
                </TouchableOpacity>
              </Animated.View>
            )}

            <View style={{ height: 40 }} />
          </View>
        </ResponsiveContainer>
      </ScrollView>

      {/* Modal: Salvar em Coleção e Pastas */}
      <Modal
        visible={collectionModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCollectionModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Animated.View entering={FadeInUp.duration(300).springify()} style={[styles.modalCard, { borderColor: theme.cardBorder }]}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Salvar em Coleção</Text>
                <Text style={styles.modalSubtitle}>Organize este exemplar em suas pastas</Text>
              </View>
              <TouchableOpacity onPress={() => setCollectionModalVisible(false)} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Criar nova pasta na hora */}
            <View style={styles.createFolderRow}>
              <TextInput
                style={styles.createFolderInput}
                placeholder="Nome da nova pasta..."
                placeholderTextColor="#64748B"
                value={newFolderName}
                onChangeText={setNewFolderName}
                maxLength={40}
              />
              <TouchableOpacity
                style={[styles.createFolderInlineBtn, { backgroundColor: theme.accent }]}
                activeOpacity={0.8}
                onPress={handleCreateAndSaveToCollection}
                disabled={isCreatingFolder}
              >
                {isCreatingFolder ? (
                  <ActivityIndicator size="small" color="#1D2E42" />
                ) : (
                  <>
                    <Ionicons name="add" size={18} color="#1D2E42" style={{ marginRight: 4 }} />
                    <Text style={styles.createFolderInlineBtnText}>Criar e Salvar</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Lista de Pastas e Favoritos Gerais */}
            <ScrollView style={{ maxHeight: 260, marginVertical: 10 }} showsVerticalScrollIndicator={false}>
              {/* Opção 1: Favoritos Gerais */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={handleSaveToGeneralFavorites}
                style={[
                  styles.collectionItem,
                  isFavorite && { borderColor: 'rgba(239, 68, 68, 0.4)', backgroundColor: 'rgba(239, 68, 68, 0.08)' }
                ]}
              >
                <View style={styles.collectionItemLeft}>
                  <View style={[styles.collectionIconBox, { backgroundColor: isFavorite ? 'rgba(239, 68, 68, 0.2)' : 'rgba(255, 255, 255, 0.08)' }]}>
                    <Ionicons name={isFavorite ? "heart" : "heart-outline"} size={20} color={isFavorite ? "#EF4444" : "#FFFFFF"} />
                  </View>
                  <View>
                    <Text style={styles.collectionItemName}>Favoritos Gerais</Text>
                    <Text style={styles.collectionItemCount}>
                      {isFavorite ? 'Salvo na lista principal' : 'Salvar sem pasta específica'}
                    </Text>
                  </View>
                </View>
                <Ionicons
                  name={isFavorite ? "checkmark-circle" : "add-circle-outline"}
                  size={22}
                  color={isFavorite ? "#EF4444" : theme.accent}
                />
              </TouchableOpacity>

              {/* Pastas personalizadas do usuário */}
              {collections.map((col: any) => {
                const isAlreadyInCol = savedCollectionIds.includes(col.id);
                return (
                  <TouchableOpacity
                    key={col.id}
                    activeOpacity={0.8}
                    onPress={() => handleSaveToCollection(col.id, col.name)}
                    style={[
                      styles.collectionItem,
                      isAlreadyInCol && { borderColor: 'rgba(212, 186, 128, 0.4)', backgroundColor: 'rgba(212, 186, 128, 0.08)' }
                    ]}
                  >
                    <View style={styles.collectionItemLeft}>
                      <View style={[styles.collectionIconBox, { backgroundColor: isAlreadyInCol ? 'rgba(212, 186, 128, 0.2)' : 'rgba(255, 255, 255, 0.08)' }]}>
                        <Ionicons name="folder" size={20} color={isAlreadyInCol ? theme.accent : "#94A3B8"} />
                      </View>
                      <View>
                        <Text style={styles.collectionItemName}>{col.name}</Text>
                        <Text style={styles.collectionItemCount}>{col.items?.length ?? 0} exemplares</Text>
                      </View>
                    </View>
                    <Ionicons
                      name={isAlreadyInCol ? "checkmark-circle" : "add-circle-outline"}
                      size={22}
                      color={isAlreadyInCol ? theme.accent : "#94A3B8"}
                    />
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>
        </View>
      </Modal>

      {/* Modal de Tela Cheia da Genealogia de 4 Gerações */}
      <Modal
        visible={isPedigreeModalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setIsPedigreeModalVisible(false)}
      >
        <SafeAreaView style={styles.modalPedigreeContainer} edges={['top', 'bottom', 'left', 'right']}>
          {/* Top Bar */}
          <View style={styles.modalPedigreeHeader}>
            <View style={{ flex: 1, paddingRight: 12 }}>
              <Text style={styles.modalPedigreeTitle} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={styles.modalPedigreeSub}>
                Árvore Genealógica de 4 Gerações • Padrão ABCZ
              </Text>
            </View>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsPedigreeModalVisible(false)}
              style={styles.modalPedigreeCloseBtn}
            >
              <Ionicons name="close" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          {/* Dica de usabilidade */}
          <View style={styles.modalPedigreeHint}>
            <Ionicons name="swap-horizontal-outline" size={14} color="#D4BA80" style={{ marginRight: 6 }} />
            <Text style={styles.modalPedigreeHintText}>
              Arraste para os lados para visualizar as 4 gerações completas de ascendência
            </Text>
          </View>

          {/* Área com Scroll duplo (Vertical e Horizontal) */}
          <ScrollView
            showsVerticalScrollIndicator={true}
            contentContainerStyle={styles.modalPedigreeScrollContent}
          >
            <PedigreeTree
              animalId={isVirtualAncestor ? undefined : animal.id}
              genealogy={animal.genealogy}
              animalName={displayName}
              animalRgd={animal.rgd}
              animalSex={animal.sex}
              animalBirthDate={animal.birthDate}
              animalRace={animal.race}
              animalCategory={animal.category}
              animalPedigree={animal.pedigree}
              isExpanded={true}
              onNavigateAncestor={() => setIsPedigreeModalVisible(false)}
            />
            <View style={{ height: 40 }} />
          </ScrollView>
        </SafeAreaView>
      </Modal>

      {/* Visualizador de Foto Completa e Galeria em Tela Cheia */}
      <AnimalPhotoViewerModal
        visible={isPhotoViewerOpen}
        onClose={() => setIsPhotoViewerOpen(false)}
        images={images}
        initialIndex={activeImageIndex}
        animalName={displayName}
        rgd={animal.rgd || undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  notFoundText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 12,
  },
  galleryBlock: {
    position: 'relative',
    width: '100%',
  },
  carouselContainer: {
    position: 'relative',
    width: '100%',
    height: 330,
    backgroundColor: '#1D2E42',
    overflow: 'hidden',
  },
  mainImageTouchArea: {
    width: '100%',
    height: '100%',
  },
  mainImage: {
    width: '100%',
    height: '100%',
  },
  imageGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
  },
  semenFloatingBadge: {
    position: 'absolute',
    top: 20,
    left: 20,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 6,
    elevation: 5,
  },
  semenFloatingText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  expandPhotoBtn: {
    position: 'absolute',
    bottom: 14,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 46, 66, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.45)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    shadowColor: '#000',
    shadowOpacity: 0.35,
    shadowRadius: 4,
    elevation: 4,
  },
  expandPhotoBtnText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
  photoCountFloating: {
    position: 'absolute',
    bottom: 14,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 46, 66, 0.88)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  photoCountFloatingText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  thumbnailsContainer: {
    marginTop: 14,
    marginBottom: 6,
    height: 60,
  },
  thumbnailsScrollContent: {
    paddingHorizontal: 20,
    gap: 12,
    alignItems: 'center',
  },
  thumbnailWrap: {
    width: 56,
    height: 56,
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: '#0E1A38',
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
  },
  content: {
    paddingHorizontal: 20,
    marginTop: 18,
  },
  headerBlock: {
    marginBottom: 20,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  categoryPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  categoryPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  racePill: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  racePillText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  rgdPill: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  rgdPillText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontWeight: '600',
  },
  novaOpcaoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.45)',
  },
  novaOpcaoPillText: {
    color: '#D4BA80',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  animalTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  breederLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breederName: {
    fontSize: 15,
    fontWeight: '700',
    marginRight: 4,
  },
  highlightsGrid: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  highlightCard: {
    flex: 1,
    backgroundColor: '#22364B',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  highlightLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  highlightValue: {
    fontSize: 18,
    fontWeight: '900',
    marginBottom: 2,
  },
  highlightSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '600',
  },
  sectionCard: {
    backgroundColor: '#22364B',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sectionHeaderTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 16,
  },
  decilBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  decilBadgeText: {
    fontSize: 9,
    fontWeight: '900',
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 8,
  },
  matrixItem: {
    width: '50%',
    marginBottom: 12,
  },
  matrixLabel: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 2,
  },
  matrixVal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  depsContainer: {
    gap: 14,
  },
  depRow: {
    marginBottom: 2,
  },
  depInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  depName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  depLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: 'normal',
  },
  depValuesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  depValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  percentileTag: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  percentileTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  progressBarBg: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  paywallBlock: {
    marginTop: 16,
    padding: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.4)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
    alignItems: 'center',
  },
  paywallOverlay: {
    alignItems: 'center',
    width: '100%',
  },
  lockCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  paywallTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
    textAlign: 'center',
  },
  paywallDesc: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 12,
    paddingHorizontal: 10,
  },
  upgradeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  upgradeBtnText: {
    color: '#1D2E42',
    fontWeight: '900',
    fontSize: 13,
  },
  pedigreeTree: {
    gap: 12,
    marginTop: 4,
  },
  pedigreeNodePrimary: {
    backgroundColor: 'rgba(255,255,255,0.03)',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  pedigreeBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 6,
  },
  pedigreeBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    color: '#FFFFFF',
  },
  pedigreeName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  pedigreeSub: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
  bodyText: {
    fontSize: 14,
    lineHeight: 22,
    color: 'rgba(255,255,255,0.85)',
  },
  biometryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 6,
  },
  biometryCard: {
    width: '48.5%',
    backgroundColor: '#0E1A38',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 4,
  },
  biometryLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  biometrySub: {
    fontSize: 10,
    color: 'rgba(255, 255, 255, 0.45)',
    marginBottom: 6,
  },
  biometryVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#CBD5E1',
  },
  adBannerCard: {
    marginBottom: 24,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    backgroundColor: '#0A152C',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 4,
  },
  adBannerGradient: {
    padding: 18,
  },
  adHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  adBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.16)',
    paddingHorizontal: 8,
    paddingVertical: 3.5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
  },
  adBadgeText: {
    color: '#D4BA80',
    fontSize: 9.5,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  adPartnerTag: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  adPartnerText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '700',
  },
  adContentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  adIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: 'rgba(212, 186, 128, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  adTextWrap: {
    flex: 1,
  },
  adTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  adAuthor: {
    fontSize: 12,
    fontWeight: '700',
    color: '#D4BA80',
  },
  adDescription: {
    fontSize: 12.5,
    color: 'rgba(255, 255, 255, 0.82)',
    lineHeight: 18.5,
    marginBottom: 14,
  },
  adFeaturesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 16,
  },
  adFeaturePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
  },
  adFeatureText: {
    color: '#CBD5E1',
    fontSize: 11,
    fontWeight: '600',
  },
  adCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4BA80',
    paddingVertical: 12,
    borderRadius: 12,
    shadowColor: '#D4BA80',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 3,
  },
  adCtaBtnText: {
    color: '#1D2E42',
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 0.3,
  },
  breederCard: {
    backgroundColor: '#1E293B',
    borderRadius: 20,
    padding: 18,
    marginBottom: 24,
    borderWidth: 1,
  },
  breederCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  breederLogo: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
  },
  breederTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  breederLoc: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 2,
  },
  breederDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
    lineHeight: 18,
    marginBottom: 14,
  },
  viewBreederBtn: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  viewBreederBtnText: {
    fontWeight: '700',
    fontSize: 13,
  },
  actionButtonsContainer: {
    gap: 12,
  },
  saveCollectionPrimaryBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
    borderRadius: 16,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  saveCollectionPrimaryBtnText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#22364B',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    borderWidth: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  modalSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginBottom: 8,
  },
  createFolderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
  },
  createFolderInput: {
    flex: 1,
    height: 44,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 13,
  },
  createFolderInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  createFolderInlineBtnText: {
    color: '#1D2E42',
    fontWeight: '800',
    fontSize: 13,
  },
  collectionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    padding: 14,
    borderRadius: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  collectionItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  collectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  collectionItemName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  collectionItemCount: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
  },
  createCollectionBtn: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 14,
    marginTop: 8,
  },
  createCollectionBtnText: {
    fontWeight: '800',
    fontSize: 15,
  },
  pedigreeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  expandHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  expandHeaderBtnText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
  modalPedigreeContainer: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
  modalPedigreeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#293F58',
    backgroundColor: '#1D2E42',
  },
  modalPedigreeTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  modalPedigreeSub: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  modalPedigreeCloseBtn: {
    backgroundColor: '#293F58',
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalPedigreeHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.1)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(212, 186, 128, 0.2)',
  },
  modalPedigreeHintText: {
    color: '#E2E8F0',
    fontSize: 11,
    fontWeight: '600',
  },
  modalPedigreeScrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  descendantsList: {
    marginTop: 10,
    gap: 8,
  },
  descendantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 56,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  descendantThumb: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#162B45',
  },
  descendantThumbPlaceholder: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  virtualHeroBanner: {
    width: '100%',
    paddingVertical: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(212, 186, 128, 0.2)',
  },
  virtualHeroIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(212, 186, 128, 0.14)',
    borderWidth: 1.5,
    borderColor: 'rgba(212, 186, 128, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  virtualHeroTag: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1,
    textAlign: 'center',
    marginBottom: 6,
  },
  virtualHeroSub: {
    color: '#CBD5E1',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
    maxWidth: 420,
  },
  descendantName: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  descendantSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  awardsIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(212, 186, 128, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  awardsHeaderSub: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  awardsCountPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  awardsCountText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
  awardsList: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    gap: 10,
  },
  awardItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  awardBullet: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#D4BA80',
    marginTop: 7,
  },
  awardItemText: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
  },
  awardItemDetails: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
});
