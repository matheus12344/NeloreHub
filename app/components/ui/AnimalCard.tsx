import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Image } from 'expo-image';
import { AnimalWatermark } from '@/components/AnimalWatermark';
import { Colors } from '@/constants/Colors';
import { useColorScheme } from '@/components/useColorScheme';
import { Link } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Animal } from '@/types/database';
import Animated, { 
  FadeInDown, 
  useAnimatedStyle, 
  useSharedValue, 
  withSpring, 
  withSequence, 
  withTiming 
} from 'react-native-reanimated';

interface AnimalCardProps {
  animal: Animal;
  index?: number;
  onPress?: () => void;
  viewMode?: 'list' | 'grid';
  onToggleFavorite?: (id: string, isFav: boolean) => void;
  isFavorite?: boolean;
  uniformGrid?: boolean;
}

export function AnimalCard({ 
  animal, 
  index = 0, 
  onPress, 
  viewMode = 'list', 
  onToggleFavorite, 
  isFavorite = false,
  uniformGrid = false,
}: AnimalCardProps) {
  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? 'light'];
  const isGrid = viewMode === 'grid';
  const [favorite, setFavorite] = useState(isFavorite);

  // Animated scale for touch press
  const cardScale = useSharedValue(1);
  const heartScale = useSharedValue(1);

  // Consistent heights for masonry effect
  const gridHeight = useMemo(() => {
    if (uniformGrid) return 240;
    const hash = animal.id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
    const heights = [200, 240, 270, 300];
    return heights[hash % heights.length];
  }, [animal.id, uniformGrid]);

  const handlePressIn = () => {
    cardScale.value = withSpring(0.97, { damping: 15, stiffness: 200 });
  };

  const handlePressOut = () => {
    cardScale.value = withSpring(1, { damping: 12, stiffness: 180 });
  };

  const handleFavoriteToggle = (e: any) => {
    e.stopPropagation?.();
    const newState = !favorite;
    setFavorite(newState);
    heartScale.value = withSequence(
      withTiming(1.4, { duration: 150 }),
      withSpring(1, { damping: 8, stiffness: 150 })
    );
    onToggleFavorite?.(animal.id, newState);
  };

  const animatedCardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: cardScale.value }],
  }));

  const animatedHeartStyle = useAnimatedStyle(() => ({
    transform: [{ scale: heartScale.value }],
  }));

  if (isGrid) {
    return (
      <Animated.View 
        testID={`animal-card-${animal.id}`}
        entering={index < 6 ? FadeInDown.delay(index * 40).duration(250) : undefined}
        style={styles.gridWrapper}
      >
        <Animated.View style={animatedCardStyle}>
          <Link href={`/animal/${animal.id}`} asChild>
            <TouchableOpacity 
              activeOpacity={0.9} 
              onPressIn={handlePressIn}
              onPressOut={handlePressOut}
              onPress={onPress}
            >
              <View style={[styles.gridCard, { height: gridHeight }]}>
                <Image 
                  source={{ uri: animal.imageUrl }} 
                  style={styles.gridImage}
                  contentFit="cover" cachePolicy="memory-disk" recyclingKey={animal.id} allowDownscaling
                />
                <AnimalWatermark compact />
                <LinearGradient
                  colors={['rgba(0,0,0,0.3)', 'transparent', 'rgba(29, 46, 66, 0.95)']}
                  style={styles.gridOverlay}
                >
                  <View style={styles.gridTopRow}>
                    {animal.isFeatured ? (
                      <View style={styles.badgeGold}>
                        <Text style={styles.badgeGoldText}>DESTAQUE</Text>
                      </View>
                    ) : <View />}
                    <TouchableOpacity 
                      activeOpacity={0.7} 
                      onPress={handleFavoriteToggle} 
                      style={styles.favoriteButtonMini}
                    >
                      <Animated.View style={animatedHeartStyle}>
                        <Ionicons 
                          name={favorite ? "heart" : "heart-outline"} 
                          size={16} 
                          color={favorite ? "#EF4444" : "#FFFFFF"} 
                        />
                      </Animated.View>
                    </TouchableOpacity>
                  </View>

                  <View>
                    <Text style={styles.gridName} numberOfLines={1}>{animal.name}</Text>
                    <Text style={styles.gridBreeder} numberOfLines={1}>{animal.breeder}</Text>
                  </View>
                </LinearGradient>
              </View>
            </TouchableOpacity>
          </Link>
        </Animated.View>
      </Animated.View>
    );
  }

  return (
    <Animated.View 
      testID={`animal-card-${animal.id}`}
      entering={index < 6 ? FadeInDown.delay(index * 40).duration(250) : undefined}
    >
      <Animated.View style={animatedCardStyle}>
        <Link href={`/animal/${animal.id}`} asChild>
          <TouchableOpacity 
            activeOpacity={0.9} 
            style={styles.card} 
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            onPress={onPress}
          >
            <View style={styles.imageContainer}>
              <Image 
                source={{ uri: animal.imageUrl }} 
                style={styles.image}
                contentFit="cover" cachePolicy="memory-disk" recyclingKey={animal.id} allowDownscaling
              />
              <AnimalWatermark compact />
              <LinearGradient
                colors={['rgba(0,0,0,0.35)', 'transparent']}
                style={styles.topImageOverlay}
              >
                <View style={styles.categoryBadge}>
                  <Text style={styles.categoryBadgeText}>{animal.category.toUpperCase()}</Text>
                </View>
                <TouchableOpacity 
                  activeOpacity={0.7} 
                  onPress={handleFavoriteToggle} 
                  style={styles.favoriteButton}
                >
                  <Animated.View style={animatedHeartStyle}>
                    <Ionicons 
                      name={favorite ? "heart" : "heart-outline"} 
                      size={20} 
                      color={favorite ? "#EF4444" : "#FFFFFF"} 
                    />
                  </Animated.View>
                </TouchableOpacity>
              </LinearGradient>
              {animal.semenAvailable && (
                <View style={styles.semenBadge}>
                  <Ionicons name="sparkles" size={11} color="#1D2E42" style={{ marginRight: 3 }} />
                  <Text style={styles.semenBadgeText}>SÊMEN DISPONÍVEL</Text>
                </View>
              )}
            </View>

            <View style={styles.info}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.name} numberOfLines={1}>{animal.name}</Text>
                  <View style={styles.breederRow}>
                    <Ionicons name="location-outline" size={13} color="#D4BA80" style={{ marginRight: 3 }} />
                    <Text style={styles.breeder} numberOfLines={1}>{animal.breeder}</Text>
                  </View>
                </View>
                {animal.lineage && (
                  <View style={styles.indexBadge}>
                    <Text style={styles.indexLabel}>Linhagem</Text>
                    <Text style={styles.indexValue}>{animal.lineage.split(' ')[0].trim()}</Text>
                  </View>
                )}
              </View>

              <View style={styles.metaDivider} />

              <View style={styles.metaRow}>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Registro</Text>
                  <Text style={styles.metaVal}>{animal.rgd || 'PO'}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Idade</Text>
                  <Text style={styles.metaVal}>{animal.age}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Peso</Text>
                  <Text style={styles.metaVal}>{animal.weight || 'N/I'}</Text>
                </View>
                <View style={styles.metaItem}>
                  <Text style={styles.metaLabel}>Raça</Text>
                  <Text style={styles.metaVal}>{animal.race ? animal.race.split(' ')[0] : 'Nelore'}</Text>
                </View>
              </View>
            </View>
          </TouchableOpacity>
        </Link>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
    backgroundColor: '#22364B',
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  imageContainer: {
    position: 'relative',
    width: '100%',
    height: 220,
    backgroundColor: '#1D2E42',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  topImageOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 60,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 12,
  },
  categoryBadge: {
    backgroundColor: 'rgba(29, 46, 66, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  categoryBadgeText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  semenBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  semenBadgeText: {
    color: '#1D2E42',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  favoriteButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(29, 46, 66, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
  },
  info: {
    padding: 16,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  breederRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  breeder: {
    fontSize: 13,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  },
  indexBadge: {
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1,
    borderColor: '#D4BA80',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignItems: 'center',
  },
  indexLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D4BA80',
    textTransform: 'uppercase',
  },
  indexValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  metaDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.08)',
    marginVertical: 12,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  metaItem: {
    flex: 1,
  },
  metaLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.5)',
    marginBottom: 2,
  },
  metaVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  gridWrapper: {
    marginBottom: 14,
  },
  gridCard: {
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#22364B',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  gridImage: {
    width: '100%',
    height: '100%',
    position: 'absolute',
  },
  gridOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'space-between',
    padding: 12,
  },
  gridTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  badgeGold: {
    backgroundColor: '#D4BA80',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeGoldText: {
    color: '#1D2E42',
    fontSize: 9,
    fontWeight: '900',
  },
  favoriteButtonMini: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(29, 46, 66, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  gridBreeder: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '500',
  }
});
