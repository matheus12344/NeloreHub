import React, { useState, useMemo, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TextInput, 
  TouchableOpacity, 
  Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { fetchBreeders } from '@/services/api';
import { useAnimalCatalog } from '@/hooks/useAnimalCatalog';
import { AnimalCatalogList } from '@/components/AnimalCatalogList';
import { SORT_OPTIONS, SortOptionId, getSortOption, sortAnimals } from '@/constants/sorting';
import { SortModal } from '@/components/ui/SortModal';
import { Breeder } from '@/types/database';
import { useSubscription } from '@/context/SubscriptionContext';
import { router, useLocalSearchParams } from 'expo-router';
import Animated, { 
  FadeInDown
} from 'react-native-reanimated';
import { useResponsive } from '@/hooks/useResponsive';

export default function ExploreScreen() {
  const { theme } = useSubscription();
  const { isMobile } = useResponsive();
  const params = useLocalSearchParams<{
    category?: string;
    lineage?: string;
    sex?: string;
    semenOnly?: string;
    sortBy?: string;
  }>();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [showAllTags, setShowAllTags] = useState(false);
  const [activeCategory, setActiveCategory] = useState<string>(params.category || '');
  const [activeLineage, setActiveLineage] = useState<string>(params.lineage || '');
  const [activeSex, setActiveSex] = useState<string>(params.sex || '');
  const [activeSemenOnly, setActiveSemenOnly] = useState<boolean>(params.semenOnly === 'true');
  const [selectedSort, setSelectedSort] = useState<SortOptionId>((params.sortBy as SortOptionId) || 'name-asc');
  const [isSortModalVisible, setIsSortModalVisible] = useState(false);
  const { animals: animalsData, isLoading, updating, error, refresh } = useAnimalCatalog();
  const [breedersData, setBreedersData] = useState<Breeder[]>([]);


  useEffect(() => {
    if (params.category !== undefined) setActiveCategory(params.category || '');
    if (params.lineage !== undefined) setActiveLineage(params.lineage || '');
    if (params.sex !== undefined) setActiveSex(params.sex || '');
    if (params.semenOnly !== undefined) setActiveSemenOnly(params.semenOnly === 'true');
    if (params.sortBy !== undefined && params.sortBy) setSelectedSort(params.sortBy as SortOptionId);
  }, [params.category, params.lineage, params.sex, params.semenOnly, params.sortBy]);

  useEffect(() => {
    let mounted = true;
    void fetchBreeders().then(breeders => { if (mounted) setBreedersData(breeders); });
    return () => { mounted = false; };
  }, []);

  // Listas dinâmicas de categorias e linhagens alinhadas com o banco e web-admin
  const availableCategories = useMemo<string[]>(() => {
    const list = Array.from(
      new Set(
        animalsData
          .map((a) => a.category)
          .filter((c): c is string => Boolean(c && String(c).trim()))
      )
    );
    return list.length > 0 ? list : ['Genearcas', 'Touros', 'Matrizes', 'Doadoras', 'Bezerros'];
  }, [animalsData]);

  const availableLineages = useMemo<string[]>(() => {
    const list = Array.from(
      new Set(
        animalsData
          .map((a) => a.lineage)
          .filter((l): l is string => Boolean(l && l.trim() && l.toUpperCase() !== "ND"))
      )
    );
    return list.length > 0 ? list : ['Karvadi', 'Golias', 'Taj Mahal', 'Lemgruber', 'Akasamu', 'Nagpur', 'Rastã'];
  }, [animalsData]);

  // Tags de Filtros Rápidos & Tendências com categorias e linhagens reais da plataforma
  const trendingTags = useMemo<string[]>(() => {
    const tags = ['Todos', ...availableCategories, 'Sêmen Disponível'];
    availableLineages.forEach(lin => {
      if (lin && !tags.includes(lin)) {
        tags.push(lin);
      }
    });
    return tags;
  }, [availableCategories, availableLineages]);
  const compactTagCount = availableCategories.length + 6;
  const visibleTags = showAllTags ? trendingTags : trendingTags.filter((tag, index) => index < compactTagCount || tag === selectedTag);

  const featuredBreeder = breedersData.length > 0 ? breedersData[0] : null;

  const clearAllFilters = () => {
    setActiveCategory('');
    setActiveLineage('');
    setActiveSex('');
    setActiveSemenOnly(false);
    setSelectedTag(null);
    setSearchQuery('');
  };

  const hasActiveFilters = Boolean(activeCategory || activeLineage || activeSex || activeSemenOnly);

  // Dynamic search and filter logic aligned with web-admin
  const filteredAnimals = useMemo(() => {
    return animalsData.filter(animal => {
      // 1. Filtros da modal / parâmetros
      if (activeCategory && activeCategory !== 'Todas') {
        if (animal.category !== activeCategory) return false;
      }
      if (activeLineage && activeLineage !== 'Todas') {
        if (!animal.lineage || !animal.lineage.toLowerCase().includes(activeLineage.toLowerCase())) {
          return false;
        }
      }
      if (activeSex && activeSex !== 'Todos') {
        const isMale = (animal.sex || '').toLowerCase().includes('m');
        if (activeSex === 'Macho' && !isMale) return false;
        if (activeSex === 'Fêmea' && isMale) return false;
      }
      if (activeSemenOnly && !animal.semenAvailable) {
        return false;
      }

      // 2. Filtro rápido de tags horizontais (Filtros Rápidos & Tendências)
      if (selectedTag && selectedTag !== 'Todos') {
        if (selectedTag === 'Sêmen Disponível') {
          if (!animal.semenAvailable) return false;
        } else if (availableCategories.includes(selectedTag)) {
          if (animal.category !== selectedTag) return false;
        } else {
          // Trata como linhagem genética (ex: Karvadi, Golias, Taj Mahal, Lemgruber, etc.)
          const cleanTag = selectedTag.toLowerCase();
          if (!animal.lineage || !animal.lineage.toLowerCase().includes(cleanTag)) {
            return false;
          }
        }
      }

      // 3. Busca geral por texto (idêntica ao web-admin: nome, RGD, linhagem, criatório, pai, avô materno)
      if (searchQuery.trim().length > 0) {
        const q = searchQuery.toLowerCase().trim();
        const fatherStr = (animal.genealogy?.fatherName || (animal.pedigree as any)?.father || (animal.pedigree as any)?.pai || "").toLowerCase();
        const matGfStr = (animal.genealogy?.maternalGrandfatherName || (animal.pedigree as any)?.maternalGrandfather || (animal.pedigree as any)?.avoMaterno || "").toLowerCase();

        const matchesName = animal.name ? animal.name.toLowerCase().includes(q) : false;
        const matchesAltName = animal.alternativeName ? animal.alternativeName.toLowerCase().includes(q) : false;
        const matchesBreeder = animal.breeder ? animal.breeder.toLowerCase().includes(q) : false;
        const matchesCategory = animal.category ? animal.category.toLowerCase().includes(q) : false;
        const matchesLineage = animal.lineage ? animal.lineage.toLowerCase().includes(q) : false;
        const matchesRace = animal.race ? animal.race.toLowerCase().includes(q) : false;
        const matchesRgd = animal.rgd ? animal.rgd.toLowerCase().includes(q) : false;
        const matchesFather = fatherStr.includes(q);
        const matchesMatGf = matGfStr.includes(q);

        return matchesName || matchesAltName || matchesBreeder || matchesCategory || matchesLineage || matchesRace || matchesRgd || matchesFather || matchesMatGf;
      }

      return true;
    });
  }, [searchQuery, selectedTag, activeCategory, activeLineage, activeSex, activeSemenOnly, animalsData, availableCategories]);

  // Lista ordenada segundo critério selecionado
  const sortedAnimals = useMemo(() => {
    return sortAnimals(filteredAnimals, selectedSort);
  }, [filteredAnimals, selectedSort]);

  const handleTagPress = (tag: string) => {
    if (selectedTag === tag) {
      setSelectedTag(null);
    } else {
      setSelectedTag(tag);
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.primary }]} edges={['top', 'left', 'right']}>
      <AnimalCatalogList animals={sortedAnimals} loading={isLoading} updating={updating} error={error} onRefresh={refresh} header={
        <View style={styles.content} testID="explore-controls">
          {/* Header */}
          <Animated.View entering={FadeInDown.duration(400)} style={styles.header}>
            <View style={[styles.headerRow, isMobile && styles.headerStack]}>
              <View style={styles.headerCopy}>
                <Text style={styles.headerTitle}>Explorar</Text>
                <Text style={styles.headerSubtitle}>Pesquise por nome, linhagem, criatório ou RGD</Text>
              </View>
              <View style={[styles.headerActions, isMobile && styles.headerActionsMobile]}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push('/quiz' as any)}
                  accessibilityRole="button"
                  accessibilityLabel="Abrir quiz"
                  style={[styles.actionButton, isMobile && styles.mobileAction]}
                >
                  <Ionicons name="trophy" size={15} color="#D4BA80" />
                  <Text style={styles.actionText}>Quiz</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  onPress={() => router.push({
                    pathname: '/modal',
                    params: {
                      category: activeCategory,
                      lineage: activeLineage,
                      sex: activeSex,
                      semenOnly: activeSemenOnly ? 'true' : 'false',
                      sortBy: selectedSort
                    }
                  })}
                  accessibilityRole="button"
                  accessibilityLabel="Filtros"
                  style={[styles.actionButton, isMobile && styles.mobileAction]}
                >
                  <Ionicons name="options-outline" size={16} color="#D4BA80" />
                  <Text style={styles.actionText}>Filtros</Text>
                </TouchableOpacity>
              </View>
            </View>
          </Animated.View>

          {/* Search Bar */}
          <Animated.View entering={FadeInDown.delay(100).duration(400)} style={[styles.searchContainer, { borderColor: theme.accent }]}>
            <Ionicons name="search" size={20} color={theme.accent} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Nome ou RGD"
              accessibilityLabel="Buscar animais por nome, RGD, linhagem, criatório, pai ou avô"
              placeholderTextColor="rgba(255,255,255,0.4)"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearInput} accessibilityRole="button" accessibilityLabel="Limpar busca">
                <Ionicons name="close-circle" size={20} color="rgba(255,255,255,0.6)" />
              </TouchableOpacity>
            )}
          </Animated.View>
          <Text style={styles.searchHint}>Busque também por linhagem, criatório, pai ou avô</Text>

          {/* Active Filter Chips Banner */}
          {hasActiveFilters && (
            <Animated.View entering={FadeInDown.duration(300)} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' }}>
              <Text style={{ color: '#94A3B8', fontSize: 12 }}>Filtros ativos:</Text>
              {Boolean(activeCategory) && (
                <View style={{ backgroundColor: 'rgba(212, 186, 128,0.2)', borderWidth: 1, borderColor: '#D4BA80', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: '#D4BA80', fontSize: 10, fontWeight: '700' }}>Cat: {activeCategory}</Text>
                </View>
              )}
              {Boolean(activeLineage) && (
                <View style={{ backgroundColor: 'rgba(212, 186, 128,0.2)', borderWidth: 1, borderColor: '#D4BA80', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: '#D4BA80', fontSize: 10, fontWeight: '700' }}>Linhagem: {activeLineage}</Text>
                </View>
              )}
              {Boolean(activeSex) && (
                <View style={{ backgroundColor: 'rgba(212, 186, 128,0.2)', borderWidth: 1, borderColor: '#D4BA80', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: '#D4BA80', fontSize: 10, fontWeight: '700' }}>Sexo: {activeSex}</Text>
                </View>
              )}
              {activeSemenOnly && (
                <View style={{ backgroundColor: 'rgba(212, 186, 128,0.2)', borderWidth: 1, borderColor: '#D4BA80', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 }}>
                  <Text style={{ color: '#D4BA80', fontSize: 10, fontWeight: '700' }}>Sêmen Disponível</Text>
                </View>
              )}
              <TouchableOpacity onPress={clearAllFilters} style={{ paddingHorizontal: 6, paddingVertical: 3 }}>
                <Text style={{ color: '#EF4444', fontSize: 11, fontWeight: '700' }}>Limpar todos</Text>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Trending Tags */}
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.section}>
            <Text style={[styles.sectionTitle, { marginBottom: 12 }]}>Filtros rápidos</Text>
            <View style={styles.tagsContainer}>
              {visibleTags.map((tag) => {
                const isSelected = selectedTag === tag;
                return (
                  <TouchableOpacity 
                    key={tag} 
                    activeOpacity={0.8}
                    onPress={() => handleTagPress(tag)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected || (tag === 'Todos' && !selectedTag) }}
                    style={[
                      styles.tagPill, 
                      isSelected && { backgroundColor: theme.accent, borderColor: theme.accent }
                    ]}
                  >
                    <Text style={[
                      styles.tagText, 
                      isSelected && { color: '#1D2E42' }
                    ]}>
                      {tag === 'Sêmen Disponível' ? 'Sêmen disponível' : tag}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            {trendingTags.length > compactTagCount && <TouchableOpacity
              accessibilityRole="button"
              accessibilityState={{ expanded: showAllTags }}
              onPress={() => setShowAllTags(value => !value)}
              style={styles.moreTags}
            >
              <Text style={styles.actionText}>{showAllTags ? 'Mostrar menos linhagens' : 'Ver todas as linhagens'}</Text>
              <Ionicons name={showAllTags ? 'chevron-up' : 'chevron-down'} size={16} color="#D4BA80" />
            </TouchableOpacity>}
          </Animated.View>

          {/* Featured Breeder Card */}
          {!searchQuery && !selectedTag && featuredBreeder && (
            <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.section}>
              <View style={styles.sectionHeaderRow}>
                <Text style={styles.sectionTitle}>Criatório em Destaque</Text>
                <TouchableOpacity onPress={() => router.push(`/breeder/${featuredBreeder.id}` as any)}>
                  <Text style={[styles.seeAllText, { color: theme.accent }]}>Conhecer</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity 
                activeOpacity={0.9} 
                onPress={() => router.push(`/breeder/${featuredBreeder.id}` as any)}
                style={[styles.featuredBreederCard, { borderColor: theme.cardBorder }]}
              >
                <Image 
                  source={{ uri: featuredBreeder.coverImage }} 
                  style={StyleSheet.absoluteFill}
                />
                <LinearGradient
                  colors={['rgba(0,0,0,0.2)', 'rgba(29, 46, 66,0.95)']}
                  style={styles.featuredOverlay}
                >
                  <View style={[styles.featuredBadge, { backgroundColor: theme.accent }]}>
                    <Ionicons name="shield-checkmark" size={16} color="#1D2E42" style={{ marginRight: 4 }} />
                    <Text style={styles.featuredBadgeText}>Criatório em destaque</Text>
                  </View>
                  <Text style={styles.featuredBreederName}>{featuredBreeder.name}</Text>
                  <Text style={styles.featuredBreederDesc} numberOfLines={2}>{featuredBreeder.description}</Text>
                  
                  <View style={styles.breederFooterRow}>
                    <Text style={[styles.breederFooterLoc, { color: theme.accent }]}>{featuredBreeder.location}</Text>
                    <Text style={styles.breederFooterCount}>{featuredBreeder.totalAnimals}+ animais PO</Text>
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          )}

          {/* Results List */}
          <View style={styles.section}>
            <View style={[styles.sectionHeaderRow, isMobile && styles.resultsHeaderMobile]}>
              <View style={styles.headerCopy}>
                <Text style={styles.sectionTitle}>
                  {searchQuery || selectedTag ? `Resultados da Pesquisa` : `Catálogo Oficial`}
                </Text>
                <Text style={styles.resultsCountBadge}>{sortedAnimals.length} exemplares</Text>
              </View>

              {/* Botão Principal de Ordenação */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => setIsSortModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel={`Ordenar catálogo: ${getSortOption(selectedSort).shortLabel}`}
                style={[styles.sortSelectorBtn, isMobile && styles.mobileSort, { borderColor: theme.cardBorder }]}
              >
                <Ionicons name="swap-vertical" size={14} color={theme.accent} style={{ marginRight: 6 }} />
                <Text style={[styles.sortSelectorText, { color: theme.accent }]}>
                  Ordenar: {getSortOption(selectedSort).shortLabel}
                </Text>
                <Ionicons name="chevron-down" size={12} color={theme.accent} style={{ marginLeft: 4 }} />
              </TouchableOpacity>
            </View>

            {/* Quick Sort Horizontal Bar */}
            {!isMobile && <View style={styles.sortBarWrapper}>
              <View style={styles.sortBarScroll}>
                <View style={styles.sortBarLabelWrap}>
                  <Ionicons name="funnel-outline" size={11} color="#94A3B8" style={{ marginRight: 4 }} />
                  <Text style={styles.sortBarLabel}>Ordem:</Text>
                </View>
                {SORT_OPTIONS.map((opt) => {
                  const isActive = opt.id === selectedSort;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      activeOpacity={0.75}
                      onPress={() => setSelectedSort(opt.id)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isActive }}
                      style={[
                        styles.sortPill,
                        isActive && { backgroundColor: theme.accent, borderColor: theme.accent }
                      ]}
                    >
                      <Ionicons
                        name={opt.icon as any}
                        size={11}
                        color={isActive ? '#1D2E42' : '#94A3B8'}
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[
                        styles.sortPillText,
                        isActive && { color: '#1D2E42' }
                      ]}>
                        {opt.shortLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>}

          </View>
        </View>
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
    backgroundColor: '#1D2E42',
  },
  content: { paddingHorizontal: 8, paddingTop: 20, minWidth: 0 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  headerStack: { flexDirection: 'column', alignItems: 'stretch', gap: 16 },
  headerCopy: { flex: 1, minWidth: 0 },
  headerActions: { flexDirection: 'row', gap: 8, flexShrink: 0 },
  headerActionsMobile: { width: '100%' },
  actionButton: { minHeight: 44, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 8, borderWidth: 1, borderColor: 'rgba(212,186,128,0.3)', backgroundColor: 'rgba(255,255,255,0.04)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  mobileAction: { flex: 1, minWidth: 0 },
  moreTags: { minHeight: 44, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%' },
  actionText: { color: '#D4BA80', fontSize: 14, fontWeight: '500', flexShrink: 1 },
  clearInput: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  searchHint: { color: '#A8B5C5', fontSize: 12, lineHeight: 20, marginTop: 8, marginBottom: 24 },
  resultsHeaderMobile: { alignItems: 'stretch', flexDirection: 'column', gap: 12 },
  mobileSort: { alignSelf: 'stretch', justifyContent: 'space-between' },
  header: {
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 32,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.6)',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#22364B',
    borderRadius: 12,
    paddingHorizontal: 16,
    minHeight: 52,
    borderWidth: 1,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    color: '#FFFFFF',
    fontSize: 15,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  seeAllText: {
    fontWeight: '700',
    fontSize: 13,
  },
  resultsCountBadge: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    fontWeight: '600',
    marginTop: 2,
  },
  sortSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    maxWidth: '100%',
    backgroundColor: 'rgba(212, 186, 128, 0.1)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  sortSelectorText: {
    fontSize: 13,
    fontWeight: '500',
    flexShrink: 1,
  },
  sortBarWrapper: {
    marginBottom: 14,
  },
  sortBarScroll: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  sortBarLabelWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 2,
  },
  sortBarLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  sortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.05)',
    minHeight: 44,
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  sortPillText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  tagText: {
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '600',
    fontSize: 13,
  },
  featuredBreederCard: {
    minHeight: 240,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#1E293B',
    borderWidth: 1,
  },
  featuredOverlay: {
    justifyContent: 'flex-end',
    padding: 20,
    minHeight: 240,
  },
  featuredBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    marginBottom: 10,
  },
  featuredBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#1D2E42',
    flexShrink: 1,
  },
  featuredBreederName: {
    fontSize: 22,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  featuredBreederDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.75)',
    lineHeight: 18,
    marginBottom: 8,
  },
  breederFooterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  breederFooterLoc: {
    fontSize: 12,
    fontWeight: '600',
  },
  breederFooterCount: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.6)',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 12,
    marginBottom: 6,
  },
  emptyDesc: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.6)',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  clearSearchBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
  },
  clearSearchBtnText: {
    fontWeight: '800',
    fontSize: 14,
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
});

