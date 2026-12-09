import React, { useCallback } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View } from 'react-native';
import { AnimalCard } from '@/components/ui/AnimalCard';
import { Animal } from '@/types/database';
import { useResponsive } from '@/hooks/useResponsive';

export function AnimalCatalogList({ animals, header, viewMode = 'list', loading, updating, error, onRefresh, empty }: {
  animals: Animal[]; header: React.ReactElement; viewMode?: 'grid' | 'list'; loading: boolean; updating: boolean; error: string | null; onRefresh: () => void; empty?: React.ReactElement;
}) {
  const { isMobile, isTablet, maxContentWidth, horizontalPadding } = useResponsive();
  const columns = viewMode === 'grid' ? (isMobile ? 2 : 3) : (isMobile ? 1 : isTablet ? 2 : 2);
  const renderItem = useCallback(({ item, index }: { item: Animal; index: number }) => (
    <View style={{ flex: 1, maxWidth: `${100 / columns}%`, paddingHorizontal: viewMode === 'grid' ? 4 : 8 }}>
      <AnimalCard animal={item} index={index} viewMode={viewMode} uniformGrid />
    </View>
  ), [columns, viewMode]);
  return <FlatList
    key={`${viewMode}-${columns}`}
    data={animals}
    renderItem={renderItem}
    keyExtractor={item => item.id}
    numColumns={columns}
    style={{ flex: 1, width: '100%' }}
    contentContainerStyle={{ width: '100%', maxWidth: maxContentWidth, alignSelf: 'center', paddingHorizontal: isMobile ? 12 : horizontalPadding - 8, paddingBottom: isMobile ? 116 : 48 }}
    ListHeaderComponent={header}
    ListEmptyComponent={loading ? <ActivityIndicator color="#D4BA80" style={{ margin: 32 }} /> : error ? null : empty ?? <Text style={{ color: '#CBD5E1', padding: 32, textAlign: 'center' }}>Nenhum exemplar encontrado</Text>}
    ListFooterComponent={<View style={{ padding: 16, alignItems: 'center' }}>{updating && <ActivityIndicator size="small" color="#D4BA80" />}{error && <TouchableOpacity onPress={onRefresh} accessibilityRole="button"><Text style={{ color: '#D4BA80', textAlign: 'center', lineHeight: 24 }}>Não foi possível atualizar o catálogo. Toque para tentar novamente.</Text></TouchableOpacity>}</View>}
    refreshing={updating && !loading}
    onRefresh={onRefresh}
    initialNumToRender={6}
    maxToRenderPerBatch={6}
    updateCellsBatchingPeriod={48}
    windowSize={5}
    showsVerticalScrollIndicator={false}
    keyboardShouldPersistTaps="handled"
  />;
}
