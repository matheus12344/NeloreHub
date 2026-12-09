import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, Stack, router } from 'expo-router';
import { fetchCollections } from '@/services/api';
import { FavoriteCollection, Animal } from '@/types/database';
import { AnimalCard } from '@/components/ui/AnimalCard';
import { useAuth } from '@/context/AuthContext';
import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';

export default function CollectionDetailsScreen() {
  const { id } = useLocalSearchParams();
  const { user } = useAuth();
  const [collection, setCollection] = useState<FavoriteCollection | null>(null);
  const [animals, setAnimals] = useState<Animal[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadCollection() {
      if (!user?.id) {
        setIsLoading(false);
        setCollection(null);
        setAnimals([]);
        return;
      }
      setIsLoading(true);
      const data = await fetchCollections(user.id);
      const found = data.collections?.find(c => c.id === id) || null;
      setCollection(found);
      const collectionAnimals = found?.items?.map(i => i.animal) || [];
      setAnimals(collectionAnimals);
      setIsLoading(false);
    }
    loadCollection();
  }, [id, user]);

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#D4BA80" />
      </View>
    );
  }

  const collectionName = collection ? collection.name : "Pasta de Favoritos";

  return (
    <View style={styles.container}>
      <Stack.Screen 
        options={{ 
          title: collectionName,
          headerStyle: { backgroundColor: '#1D2E42' },
          headerTintColor: '#D4BA80',
          headerTitleStyle: { fontWeight: '800' }
        }} 
      />

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Collection Hero Card */}
        <View style={styles.heroCard}>
          <Image 
            source={{ uri: 'https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80' }} 
            style={styles.heroImage} 
            resizeMode="cover" 
          />
          <LinearGradient
            colors={['transparent', 'rgba(29, 46, 66,0.95)']}
            style={styles.heroOverlay}
          >
            <View style={styles.iconBadge}>
              <Ionicons name="folder-open" size={20} color="#D4BA80" />
            </View>
            <Text style={styles.heroTitle}>{collectionName}</Text>
            <Text style={styles.heroSubtitle}>{animals.length} exemplares salvos nesta pasta</Text>
          </LinearGradient>
        </View>

        {/* Animals List */}
        <View style={styles.listSection}>
          {animals.length === 0 ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <Ionicons name="folder-outline" size={48} color="rgba(255,255,255,0.3)" />
              <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 12 }}>
                Nenhum animal nesta pasta ainda
              </Text>
              <Text style={{ color: '#94A3B8', fontSize: 13, marginTop: 4, textAlign: 'center' }}>
                Abra os detalhes de um animal no catálogo e toque em "Salvar em Pasta".
              </Text>
            </View>
          ) : (
            animals.map(animal => (
              <AnimalCard key={animal.id} animal={animal} viewMode="list" />
            ))
          )}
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
  heroCard: {
    height: 180,
    position: 'relative',
    backgroundColor: '#1E293B',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    top: 0,
    padding: 20,
    justifyContent: 'flex-end',
  },
  iconBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(29, 46, 66,0.8)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  heroTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  heroSubtitle: {
    fontSize: 13,
    color: '#94A3B8',
    marginTop: 2,
  },
  listSection: {
    paddingHorizontal: 20,
    marginTop: 16,
  },
});
