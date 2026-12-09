import React, { useState } from 'react';
import { 
  StyleSheet, 
  View, 
  Text, 
  ScrollView, 
  TouchableOpacity, 
  Switch 
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { LINEAGES } from '@/constants/categories';
import { SORT_OPTIONS, SortOptionId } from '@/constants/sorting';

export default function ModalFilterScreen() {
  const params = useLocalSearchParams<{
    category?: string;
    lineage?: string;
    sex?: string;
    semenOnly?: string;
    sortBy?: string;
  }>();

  const [selectedCategory, setSelectedCategory] = useState(params.category || 'Todas');
  const [selectedLineage, setSelectedLineage] = useState(params.lineage || 'Todas');
  const [selectedSex, setSelectedSex] = useState(params.sex || 'Todos');
  const [semenOnly, setSemenOnly] = useState(params.semenOnly === 'true');
  const [selectedSort, setSelectedSort] = useState<SortOptionId>((params.sortBy as SortOptionId) || 'name-asc');

  const categories = ['Todas', 'Genearcas', 'Touros', 'Matrizes', 'Doadoras', 'Bezerros'];
  const lineages = LINEAGES;
  const sexes = ['Todos', 'Macho', 'Fêmea'];

  const handleApply = () => {
    router.replace({
      pathname: '/(tabs)/explore',
      params: {
        category: selectedCategory === 'Todas' ? '' : selectedCategory,
        lineage: selectedLineage === 'Todas' ? '' : selectedLineage,
        sex: selectedSex === 'Todos' ? '' : selectedSex,
        semenOnly: semenOnly ? 'true' : 'false',
        sortBy: selectedSort,
      }
    });
  };

  const handleReset = () => {
    setSelectedCategory('Todas');
    setSelectedLineage('Todas');
    setSelectedSex('Todos');
    setSemenOnly(false);
    setSelectedSort('name-asc');
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Ionicons name="options" size={24} color="#D4BA80" style={{ marginRight: 8 }} />
          <Text style={styles.title}>Filtros do Catálogo</Text>
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn} accessibilityRole="button" accessibilityLabel="Fechar filtros">
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Category Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Categoria do Animal</Text>
          <View style={styles.chipsContainer}>
            {categories.map(cat => (
              <TouchableOpacity
                key={cat}
                activeOpacity={0.8}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.chip, selectedCategory === cat && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedCategory === cat && styles.chipTextActive]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Lineage Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Linhagem Genética</Text>
          <View style={styles.chipsContainer}>
            {lineages.map(lin => (
              <TouchableOpacity
                key={lin}
                activeOpacity={0.8}
                onPress={() => setSelectedLineage(lin)}
                style={[styles.chip, selectedLineage === lin && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedLineage === lin && styles.chipTextActive]}>
                  {lin}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Sex Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Sexo</Text>
          <View style={styles.chipsContainer}>
            {sexes.map(sx => (
              <TouchableOpacity
                key={sx}
                activeOpacity={0.8}
                onPress={() => setSelectedSex(sx)}
                style={[styles.chip, selectedSex === sx && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedSex === sx && styles.chipTextActive]}>
                  {sx}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Sort Order Filter */}
        <View style={styles.filterSection}>
          <Text style={styles.sectionTitle}>Ordem de Exibição</Text>
          <View style={styles.chipsContainer}>
            {SORT_OPTIONS.map(opt => (
              <TouchableOpacity
                key={opt.id}
                activeOpacity={0.8}
                onPress={() => setSelectedSort(opt.id)}
                style={[styles.chip, selectedSort === opt.id && styles.chipActive]}
              >
                <Text style={[styles.chipText, selectedSort === opt.id && styles.chipTextActive]}>
                  {opt.shortLabel}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Semen Toggle */}
        <View style={styles.toggleRow}>
          <View style={styles.toggleCopy}>
            <Text style={styles.toggleTitle}>Apenas com Sêmen Disponível</Text>
            <Text style={styles.toggleSubtitle}>Exibir touros com doses disponíveis para venda</Text>
          </View>
          <Switch
            value={semenOnly}
            onValueChange={setSemenOnly}
            trackColor={{ false: 'rgba(255,255,255,0.1)', true: '#D4BA80' }}
            thumbColor={semenOnly ? '#1D2E42' : '#f4f3f4'}
          />
        </View>
      </ScrollView>

      {/* Footer Buttons */}
      <View style={styles.footer}>
        <TouchableOpacity activeOpacity={0.8} onPress={handleReset} style={styles.resetBtn}>
          <Text style={styles.resetBtnText}>Limpar</Text>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.85} onPress={handleApply} style={styles.applyBtn}>
          <Text style={styles.applyBtnText}>Aplicar Filtros</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1D2E42',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    flexShrink: 1,
    color: '#FFFFFF',
  },
  closeBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  filterSection: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#D4BA80',
    marginBottom: 12,
  },
  chipsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minHeight: 44,
    maxWidth: '100%',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  chipActive: {
    backgroundColor: '#D4BA80',
    borderColor: '#D4BA80',
  },
  chipText: {
    color: 'rgba(255,255,255,0.75)',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#1D2E42',
    fontWeight: '800',
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#22364B',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128,0.2)',
    marginBottom: 20,
    gap: 12,
  },
  toggleCopy: { flex: 1, minWidth: 0 },
  toggleTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  toggleSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.5)',
    marginTop: 2,
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    paddingBottom: 34,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.08)',
    backgroundColor: '#1D2E42',
    gap: 12,
  },
  resetBtn: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  resetBtnText: {
    color: 'rgba(255,255,255,0.7)',
    fontWeight: '700',
    fontSize: 15,
  },
  applyBtn: {
    flex: 2,
    minWidth: 0,
    paddingVertical: 16,
    borderRadius: 14,
    backgroundColor: '#D4BA80',
    justifyContent: 'center',
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#1D2E42',
    fontWeight: '900',
    fontSize: 14,
  }
});
