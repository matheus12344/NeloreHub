import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  Image, 
  ScrollView, 
  TouchableOpacity, 
  Linking, 
  Share, 
  Dimensions,
  ActivityIndicator
} from 'react-native';
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { Breeder, Animal } from '@/types/database';
import { fetchBreederById } from '@/services/api';
import { AnimalCard } from '@/components/ui/AnimalCard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { 
  FadeInDown, 
  FadeInUp, 
  FadeIn 
} from 'react-native-reanimated';

export default function BreederProfileScreen() {
  const { id } = useLocalSearchParams();
  const [breeder, setBreeder] = useState<Breeder | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('Todos');

  useEffect(() => {
    async function loadBreeder() {
      if (!id) return;
      setIsLoading(true);
      const data = await fetchBreederById(String(id));
      setBreeder(data);
      setIsLoading(false);
    }
    loadBreeder();
  }, [id]);

  const categories = ['Todos', 'Genearcas', 'Touros', 'Matrizes', 'Doadoras', 'Bezerros'];
  const breederAnimals = breeder?.animals || [];

  const filteredAnimals = activeCategory === 'Todos' 
    ? breederAnimals
    : breederAnimals.filter(a => a.category === activeCategory);

  const handleShare = async () => {
    if (!breeder) return;
    try {
      await Share.share({
        title: `${breeder.name} - NeloreHub`,
        message: `Conheça o plantel e a genética da ${breeder.name} (${breeder.location || ''}) no NeloreHub!`,
      });
    } catch (err) {
      console.log('Share error:', err);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#D4BA80" />
      </View>
    );
  }

  if (!breeder) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center', padding: 20 }]}>
        <Ionicons name="alert-circle-outline" size={48} color="#D4BA80" />
        <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 12 }}>
          Criatório não encontrado
        </Text>
        <TouchableOpacity onPress={() => router.back()} style={{ marginTop: 16, backgroundColor: '#D4BA80', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 }}>
          <Text style={{ color: '#1D2E42', fontWeight: '700' }}>Voltar</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: breeder.name,
          headerStyle: { backgroundColor: '#1D2E42' },
          headerTintColor: '#D4BA80',
          headerTitleStyle: { fontWeight: '800' },
          headerRight: () => (
            <TouchableOpacity onPress={handleShare} style={{ marginRight: 8 }}>
              <Ionicons name="share-social-outline" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          )
        }} 
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Cover & Avatar */}
        <View style={styles.coverContainer}>
          <Image source={{ uri: breeder.coverImage }} style={styles.coverImage} resizeMode="cover" />
          <LinearGradient
            colors={['transparent', 'rgba(29, 46, 66,0.95)']}
            style={styles.coverGradient}
          />
          <Animated.View entering={FadeIn.duration(400)} style={styles.avatarContainer}>
            <Image source={{ uri: breeder.logo }} style={styles.avatar} />
            {breeder.verified && (
              <View style={styles.verifiedBadge}>
                <Ionicons name="checkmark" size={14} color="#1D2E42" />
              </View>
            )}
          </Animated.View>
        </View>

        {/* Breeder Header Info */}
        <View style={styles.headerInfo}>
          <Animated.View entering={FadeInDown.duration(400)}>
            <Text style={styles.breederTitle}>{breeder.name}</Text>
            <Text style={styles.ownerText}>Titular: {breeder.owner}</Text>
            <View style={styles.locationRow}>
              <Ionicons name="location-outline" size={14} color="#D4BA80" style={{ marginRight: 4 }} />
              <Text style={styles.locationText}>{breeder.location} • Seleção desde {breeder.establishedYear}</Text>
            </View>
          </Animated.View>

          {/* Quick Stats Grid */}
          <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.statsContainer}>
            <View style={styles.statBox}>
              <Text style={styles.statVal}>{breeder.totalAnimals}+</Text>
              <Text style={styles.statLabel}>Animais PO</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={[styles.statVal, { color: '#D4BA80' }]}>{breeder.rating} ★</Text>
              <Text style={styles.statLabel}>Avaliação</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statVal}>TOP 10</Text>
              <Text style={styles.statLabel}>Ranking ABCZ</Text>
            </View>
          </Animated.View>

          {/* Specialties Pills */}
          <Animated.View entering={FadeInDown.delay(150).duration(400)} style={styles.specialtiesRow}>
            {Array.isArray(breeder.specialties) && breeder.specialties.map((spec, i) => (
              <View key={i} style={styles.specialtyPill}>
                <Text style={styles.specialtyText}>{spec}</Text>
              </View>
            ))}
          </Animated.View>

          {/* Description */}
          <Animated.View entering={FadeInDown.delay(200).duration(400)} style={styles.aboutCard}>
            <Text style={styles.aboutTitle}>Sobre o Criatório</Text>
            <Text style={styles.aboutText}>{breeder.description}</Text>
          </Animated.View>

          {/* Plantel Section Header */}
          <View style={styles.catalogSection}>
            <View style={styles.catalogHeader}>
              <Text style={styles.catalogTitle}>Plantel da Fazenda</Text>
              <Text style={styles.catalogCount}>{filteredAnimals.length} exemplares</Text>
            </View>

            {/* Category filter tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryScroll}>
              {categories.map((cat) => {
                const isActive = cat === activeCategory;
                return (
                  <TouchableOpacity
                    key={cat}
                    activeOpacity={0.8}
                    onPress={() => setActiveCategory(cat)}
                    style={[
                      styles.categoryTab,
                      isActive && styles.categoryTabActive
                    ]}
                  >
                    <Text style={[
                      styles.categoryTabText,
                      isActive && styles.categoryTabTextActive
                    ]}>
                      {cat}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Animals list */}
            <View key={`breeder-${activeCategory}`} style={{ marginTop: 16 }}>
              {filteredAnimals.length === 0 ? (
                <View style={{ paddingVertical: 32, alignItems: 'center' }}>
                  <Text style={{ color: '#94A3B8', fontSize: 14 }}>Nenhum animal cadastrado neste criatório ainda.</Text>
                </View>
              ) : (
                filteredAnimals.map((animal, idx) => (
                  <AnimalCard key={animal.id} animal={animal} index={idx} viewMode="list" />
                ))
              )}
            </View>
          </View>

        </View>
      </ScrollView>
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
  coverContainer: {
    position: 'relative',
    height: 180,
    backgroundColor: '#1E293B',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverGradient: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 80,
  },
  avatarContainer: {
    position: 'absolute',
    bottom: -36,
    left: 20,
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 3,
    borderColor: '#D4BA80',
    backgroundColor: '#1D2E42',
  },
  avatar: {
    width: '100%',
    height: '100%',
    borderRadius: 38,
  },
  verifiedBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    backgroundColor: '#D4BA80',
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1D2E42',
  },
  headerInfo: {
    paddingHorizontal: 20,
    paddingTop: 46,
  },
  breederTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  ownerText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.7)',
    marginTop: 2,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 16,
  },
  locationText: {
    fontSize: 13,
    color: '#D4BA80',
    fontWeight: '600',
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: '#22364B',
    borderRadius: 16,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statVal: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
  },
  statDivider: {
    width: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  specialtiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  specialtyPill: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  specialtyText: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    fontWeight: '600',
  },
  aboutCard: {
    backgroundColor: '#22364B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  aboutTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 6,
  },
  aboutText: {
    fontSize: 13,
    lineHeight: 20,
    color: 'rgba(255,255,255,0.75)',
  },

  catalogSection: {
    marginTop: 8,
  },
  catalogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  catalogTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  catalogCount: {
    fontSize: 13,
    color: '#D4BA80',
    fontWeight: '700',
  },
  categoryScroll: {
    gap: 8,
    paddingBottom: 4,
  },
  categoryTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginRight: 6,
  },
  categoryTabActive: {
    backgroundColor: '#D4BA80',
  },
  categoryTabText: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 13,
    fontWeight: '600',
  },
  categoryTabTextActive: {
    color: '#1D2E42',
    fontWeight: '800',
  }
});
