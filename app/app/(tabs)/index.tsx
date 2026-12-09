import React, { useCallback, useState, useEffect } from 'react';
import {
  StyleSheet,
  FlatList,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Image,
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimalCard } from '@/components/ui/AnimalCard';
import { CATEGORIES } from '@/constants/categories';
import { SORT_OPTIONS, SortOptionId, getSortOption, sortAnimals } from '@/constants/sorting';
import { SortModal } from '@/components/ui/SortModal';
import { fetchAuctions } from '@/services/api';
import { useAnimalCatalog } from '@/hooks/useAnimalCatalog';
import { AnimalCatalogList } from '@/components/AnimalCatalogList';
import { BrandLogo } from '@/components/BrandLogo';
import { Animal, Auction } from '@/types/database';
import { useSubscription } from '@/context/SubscriptionContext';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  withSpring
} from 'react-native-reanimated';
import { useResponsive } from '@/hooks/useResponsive';
import { ResponsiveContainer } from '@/components/ui/ResponsiveContainer';

// Live auction card with glowing indicator
function AuctionCard({ auction, index, accentColor = '#D4BA80', cardWidth }: { auction: any, index: number, accentColor?: string, cardWidth?: number }) {
  const pulseOpacity = useSharedValue(1);

  useEffect(() => {
    pulseOpacity.value = withRepeat(
      withSequence(
        withTiming(0.4, { duration: 700 }),
        withTiming(1, { duration: 700 })
      ),
      -1,
      true
    );
  }, []);

  const animatedDotStyle = useAnimatedStyle(() => ({
    opacity: pulseOpacity.value,
  }));

  return (
    <Animated.View entering={FadeInRight.delay(index * 100).duration(400)}>
      <TouchableOpacity activeOpacity={0.9} style={[styles.auctionCard, cardWidth ? { width: cardWidth } : null, { borderColor: accentColor }]}>
        <Image source={{ uri: auction.bannerUrl || 'https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80' }} style={styles.auctionImage} resizeMode="cover" />
        <LinearGradient
          colors={['rgba(0,0,0,0.3)', 'rgba(29, 46, 66,0.95)']}
          style={styles.auctionOverlay}
        >
          <View style={[styles.auctionBadge, { backgroundColor: accentColor }]}>
            {auction.badge && auction.badge.includes('AO VIVO') && (
              <Animated.View style={[styles.liveDot, animatedDotStyle]} />
            )}
            <Text style={styles.auctionBadgeText}>{auction.badge || 'LEILÃO'}</Text>
          </View>
          <View>
            <Text style={styles.auctionTitle} numberOfLines={2}>{auction.title}</Text>
            <Text style={styles.auctionInfo}>
              📅 {auction.date} às {auction.time} • {auction.transmission}
            </Text>
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

export default function TabOneScreen() {
  const { tier, theme, isFree, isPro, isVip } = useSubscription();
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [activeCategory, setActiveCategory] = useState('Para você');
  const [selectedSort, setSelectedSort] = useState<SortOptionId>('name-asc');
  const [isSortModalVisible, setIsSortModalVisible] = useState(false);
  const { animals: animalsData, isLoading, updating, error, refresh } = useAnimalCatalog();
  const [auctionsData, setAuctionsData] = useState<Auction[]>([]);

  const { isMobile, isTablet, isDesktop, width } = useResponsive();

  useEffect(() => {
    let mounted = true;
    void fetchAuctions().then(auctions => { if (mounted) setAuctionsData(auctions); });
    return () => { mounted = false; };
  }, []);

  // Filter & Sort logic
  const sortedAnimals = React.useMemo(() => {
    let base = animalsData;
    if (activeCategory === 'Sêmen Disponível') {
      base = animalsData.filter(a => a.semenAvailable);
    } else if (activeCategory !== 'Para você') {
      base = animalsData.filter(animal => animal.category === activeCategory);
    }
    return sortAnimals(base, selectedSort);
  }, [activeCategory, animalsData, selectedSort]);

  // Dynamic columns for responsive masonry (2 on mobile, 3 on tablet/desktop)
  const numCols = isDesktop ? 3 : isTablet ? 3 : 2;
  const auctionCardWidth = isDesktop ? 340 : Math.min(width * 0.78, 340);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.primary }]} edges={['top', 'left', 'right']}>
      {/* Mobile Top Header */}
      {isMobile ? (
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={styles.logoRow}><BrandLogo width={width < 360 ? 124 : 148} /></View>
            <View style={styles.headerActions}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
                style={styles.iconButton}
                accessibilityLabel="Alternar visualização"
              >
                <Ionicons name={viewMode === 'grid' ? 'list' : 'grid'} size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsSortModalVisible(true)}
                style={styles.iconButton}
                accessibilityLabel="Ordenar catálogo"
              >
                <Ionicons name="swap-vertical" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/modal')}
                style={styles.iconButton}
                accessibilityLabel="Filtros avançados"
              >
                <Ionicons name="options-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/(tabs)/explore')}
                style={styles.iconButton}
                accessibilityLabel="Buscar animais"
              >
                <Ionicons name="search" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Free Plan Upgrade Callout Banner */}
          {isFree && (
            <TouchableOpacity
              activeOpacity={0.9}
              onPress={() => router.push('/plans')}
              style={styles.freeBannerCallout}
            >
              <Ionicons name="lock-open-outline" size={16} color="#1D2E42" style={{ marginRight: 6 }} />
              <Text style={styles.freeBannerCalloutText}>
                Você está no plano Free. <Text style={{ textDecorationLine: 'underline' }}>Conheça a genealogia e os recursos dos planos NeloreHub</Text>
              </Text>
            </TouchableOpacity>
          )}



          {/* Categories Carousel */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesContainer}>
            {CATEGORIES.map((category: string) => {
              const isActive = category === activeCategory;
              return (
                <TouchableOpacity
                  key={category}
                  activeOpacity={0.8}
                  onPress={() => setActiveCategory(category)}
                  style={[
                    styles.categoryTab,
                    isActive && { backgroundColor: theme.accent }
                  ]}
                >
                  <Text style={[
                    styles.categoryText,
                    isActive && { color: isFree ? '#FFFFFF' : '#1D2E42', fontWeight: '800' }
                  ]}>
                    {category}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : (
        /* Desktop Hero / Category Bar */
        <ResponsiveContainer style={styles.desktopHeroContainer}>
          <View style={styles.desktopHeroTop}>
            <View>
              <Text style={styles.desktopHeroTitle}>Catálogo Geral</Text>
              <Text style={styles.desktopHeroSubtitle}>
                Explore reprodutores, matrizes e doadoras Nelore PO com genealogia e biometria
              </Text>
            </View>
            <View style={styles.desktopActionsGroup}>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
                style={styles.iconButton}
                accessibilityLabel="Alternar visualização"
              >
                <Ionicons name={viewMode === 'grid' ? 'list' : 'grid'} size={20} color="#FFFFFF" />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setIsSortModalVisible(true)}
                style={styles.iconButton}
                accessibilityLabel="Ordenar catálogo"
              >
                <Ionicons name="swap-vertical" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push('/modal')}
                style={styles.iconButton}
                accessibilityLabel="Filtros avançados"
              >
                <Ionicons name="options-outline" size={20} color={theme.accent} />
              </TouchableOpacity>
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => router.push('/(tabs)/explore')}
                style={[styles.desktopSearchButton, { borderColor: theme.accent }]}
              >
                <Ionicons name="search" size={16} color={theme.accent} />
                <Text style={[styles.desktopSearchButtonText, { color: theme.accent }]}>Buscar Animal ou RGD</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Desktop Categories Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoriesContainer}>
            {CATEGORIES.map((category: string) => {
              const isActive = category === activeCategory;
              return (
                <TouchableOpacity
                  key={category}
                  activeOpacity={0.8}
                  onPress={() => setActiveCategory(category)}
                  style={[
                    styles.categoryTab,
                    isActive && { backgroundColor: theme.accent }
                  ]}
                >
                  <Text style={[
                    styles.categoryText,
                    isActive && { color: isFree ? '#FFFFFF' : '#1D2E42', fontWeight: '800' }
                  ]}>
                    {category}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </ResponsiveContainer>
      )}

      <AnimalCatalogList animals={sortedAnimals} viewMode={viewMode} loading={isLoading} updating={updating} error={error} onRefresh={refresh} header={
        <ResponsiveContainer style={{ paddingHorizontal: 4 }}>
          {/* Auctions / Events Banner Carousel */}
          {activeCategory === 'Para você' && auctionsData.length > 0 && (
            <View style={styles.auctionsSection}>
              <View style={styles.sectionTitleRow}>
                <Text style={styles.sectionHeaderTitle}>Próximos Leilões & Destaques</Text>
                <Text style={[styles.sectionHeaderLink, { color: theme.accent }]}>Ver Calendário</Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.auctionsScroll}>
                {auctionsData.map((auction, idx) => (
                  <AuctionCard
                    key={auction.id}
                    auction={auction}
                    index={idx}
                    accentColor={theme.accent}
                    cardWidth={auctionCardWidth}
                  />
                ))}
              </ScrollView>
            </View>
          )}

          {/* Quiz Challenge Banner Card */}
          {activeCategory === 'Para você' && (
            <Animated.View entering={FadeInDown.delay(120).duration(400)} style={{ marginBottom: 12 }}>
              <TouchableOpacity
                activeOpacity={0.88}
                onPress={() => router.push('/quiz' as any)}
                style={styles.quizBannerCard}
              >
                <LinearGradient
                  colors={['#1D2E42', '#1D2E42']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.quizBannerGradient}
                >
                  <View style={styles.quizBannerContent}>
                    <View style={styles.quizBannerBadge}>
                      <Ionicons name="flame" size={12} color="#D4BA80" style={{ marginRight: 4 }} />
                      <Text style={styles.quizBannerBadgeText}>DESAFIO DO CRIADOR</Text>
                    </View>
                    <Text style={styles.quizBannerTitle}>Hub Game</Text>
                    <Text style={styles.quizBannerDesc}>
                      Teste seu conhecimento sobre a raça Nelore!
                    </Text>
                  </View>
                  <View style={styles.quizBannerAction}>
                    <View style={styles.quizPlayIconCircle}>
                      <Ionicons name="play" size={16} color="#1D2E42" />
                    </View>
                    <Text style={styles.quizActionText}>Jogar</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Section Title for Feed */}
          <View style={[styles.sectionTitleRow, { marginTop: 12, marginBottom: 8, alignItems: 'center' }]}>
            <View>
              <Text style={styles.sectionHeaderTitle}>
                {activeCategory === 'Para você' ? 'Todos os exemplares' : `Exemplares: ${activeCategory}`}
              </Text>
              <Text style={styles.resultsCount}>{sortedAnimals.length} animais{updating ? ' • Atualizando catálogo…' : ''}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setIsSortModalVisible(true)}
              style={[styles.sortSelectorBtn, { borderColor: theme.cardBorder }]}
            >
              <Ionicons name="swap-vertical" size={13} color={theme.accent} style={{ marginRight: 5 }} />
              <Text style={[styles.sortSelectorText, { color: theme.accent }]}>
                {getSortOption(selectedSort).shortLabel}
              </Text>
              <Ionicons name="chevron-down" size={11} color={theme.accent} style={{ marginLeft: 3 }} />
            </TouchableOpacity>
          </View>

        </ResponsiveContainer>
      } />

      {/* Modal de Ordenação */}
      <SortModal
        visible={isSortModalVisible}
        onClose={() => setIsSortModalVisible(false)}
        selectedSort={selectedSort}
        onSelectSort={setSelectedSort}
        accentColor={theme.accent}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  logoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoBadgeText: {
    fontSize: 20,
    fontWeight: '900',
  },
  headerSubtitle: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  freeBannerCallout: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4BA80',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  freeBannerCalloutText: {
    flex: 1,
    color: '#1D2E42',
    fontSize: 12,
    fontWeight: '700',
  },
  vipBannerCallout: {
    backgroundColor: '#22364B',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
  },
  vipBannerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  vipTagTop: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  vipTagTopText: {
    color: '#1D2E42',
    fontSize: 9,
    fontWeight: '900',
  },
  vipBannerCount: {
    fontSize: 11,
    color: '#D4BA80',
    fontWeight: '700',
  },
  vipBannerDesc: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    lineHeight: 16,
  },
  categoriesContainer: {
    paddingHorizontal: 16,
    gap: 8,
  },
  categoryTab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginRight: 6,
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.7)',
  },
  mainScrollContent: {
    paddingTop: 12,
  },
  auctionsSection: {
    marginBottom: 16,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sectionHeaderLink: {
    fontSize: 12,
    fontWeight: '700',
  },
  sortSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  sortSelectorText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  resultsCount: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '600',
  },
  auctionsScroll: {
    paddingHorizontal: 16,
    gap: 14,
  },
  auctionCard: {
    width: 290,
    height: 160,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: '#22364B',
    borderWidth: 1,
  },
  auctionImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  auctionOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    padding: 14,
  },
  auctionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
    marginRight: 5,
  },
  auctionBadgeText: {
    color: '#1D2E42',
    fontSize: 10,
    fontWeight: '900',
  },
  auctionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  auctionInfo: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
  },
  masonryContainer: {
    flexDirection: 'row',
    paddingHorizontal: 12,
  },
  masonryColumn: {
    flex: 1,
    paddingHorizontal: 4,
  },
  desktopHeroContainer: {
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.06)',
  },
  desktopHeroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  desktopHeroTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  desktopHeroSubtitle: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    marginTop: 4,
  },
  desktopActionsGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  desktopSearchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: 'rgba(212, 186, 128, 0.1)',
    borderWidth: 1,
  },
  desktopSearchButtonText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quizBannerCard: {
    marginHorizontal: 12,
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
  },
  quizBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  quizBannerContent: {
    flex: 1,
    paddingRight: 12,
  },
  quizBannerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(212, 186, 128, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
    marginBottom: 6,
  },
  quizBannerBadgeText: {
    color: '#D4BA80',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  quizBannerTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 4,
  },
  quizBannerDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  quizBannerAction: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizPlayIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#D4BA80',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  quizActionText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
});

