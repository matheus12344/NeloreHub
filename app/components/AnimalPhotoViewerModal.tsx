import React, { useState, useEffect, useRef } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ScrollView,
  StatusBar,
  Platform,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AnimalWatermark } from '@/components/AnimalWatermark';

interface AnimalPhotoViewerModalProps {
  visible: boolean;
  onClose: () => void;
  images: string[];
  initialIndex?: number;
  animalName: string;
  rgd?: string;
  footerHint?: string;
  headerBadge?: string;
}

export function AnimalPhotoViewerModal({
  visible,
  onClose,
  images,
  initialIndex = 0,
  animalName,
  rgd,
  footerHint,
  headerBadge
}: AnimalPhotoViewerModalProps) {
  const { width: windowWidth } = useWindowDimensions();
  const sanitizedImages = (images || []).filter(
    (img) => typeof img === 'string' && img.trim().length > 0
  );

  const [currentIndex, setCurrentIndex] = useState(
    Math.min(Math.max(0, initialIndex), Math.max(0, sanitizedImages.length - 1))
  );
  const touchStartX = useRef(0);

  useEffect(() => {
    if (visible) {
      const validIndex = Math.min(
        Math.max(0, initialIndex),
        Math.max(0, sanitizedImages.length - 1)
      );
      setCurrentIndex(validIndex);
    }
  }, [visible, initialIndex, sanitizedImages.length]);

  // Suporte a teclado no Web (Seta esquerda, seta direita, Esc)
  useEffect(() => {
    if (Platform.OS === 'web' && visible) {
      const handleKeyDown = (e: any) => {
        if (e.key === 'ArrowLeft') {
          handlePrev();
        } else if (e.key === 'ArrowRight') {
          handleNext();
        } else if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKeyDown);
      return () => window.removeEventListener('keydown', handleKeyDown);
    }
  }, [visible, currentIndex, sanitizedImages.length]);

  if (!visible || sanitizedImages.length === 0) return null;

  const currentImageUri = sanitizedImages[currentIndex] || sanitizedImages[0];

  const handlePrev = () => {
    if (sanitizedImages.length <= 1) return;
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : sanitizedImages.length - 1));
  };

  const handleNext = () => {
    if (sanitizedImages.length <= 1) return;
    setCurrentIndex((prev) => (prev < sanitizedImages.length - 1 ? prev + 1 : 0));
  };

  const onTouchStart = (e: any) => {
    const pageX = e.nativeEvent?.pageX || e.nativeEvent?.touches?.[0]?.pageX || 0;
    touchStartX.current = pageX;
  };

  const onTouchEnd = (e: any) => {
    const pageX =
      e.nativeEvent?.pageX || e.nativeEvent?.changedTouches?.[0]?.pageX || 0;
    const deltaX = pageX - touchStartX.current;
    if (deltaX > 45) {
      handlePrev();
    } else if (deltaX < -45) {
      handleNext();
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={styles.container} testID="animal-photo-viewer">
        <StatusBar barStyle="light-content" backgroundColor="#1D2E42" />
        <SafeAreaView style={styles.safeArea} edges={['top', 'bottom', 'left', 'right']}>
          {/* Header Superior */}
          <View style={[styles.header, windowWidth < 600 && styles.headerCompact]}>
            <View style={styles.headerInfo}>
              <Text style={styles.animalName} numberOfLines={1}>
                {animalName}
              </Text>
              {Boolean(rgd) && (
                <View style={styles.rgdBadge}>
                  <Text style={styles.rgdText}>RGD: {rgd}</Text>
                </View>
              )}
            </View>

            <View style={[styles.headerActions, windowWidth < 600 && styles.headerActionsCompact]}>
              <View style={styles.protectedBadge}>
                <Ionicons name="shield-checkmark" size={11} color="#D4BA80" style={{ marginRight: 4 }} />
                <Text style={styles.protectedBadgeText}>Acervo protegido</Text>
              </View>

              {headerBadge ? (
                <View style={styles.headerCustomBadge}>
                  <Text style={styles.headerCustomBadgeText}>{headerBadge}</Text>
                </View>
              ) : sanitizedImages.length > 1 ? (
                <View style={styles.counterBadge}>
                  <Ionicons name="images-outline" size={13} color="#D4BA80" style={{ marginRight: 5 }} />
                  <Text style={styles.counterText}>
                    {currentIndex + 1} de {sanitizedImages.length}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityLabel="Fechar visualizador de fotos"
                accessibilityRole="button"
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>
          </View>

          {/* Área Principal de Exibição da Imagem Completa */}
          <View
            style={styles.viewerArea}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <View style={styles.imageSlide}>
              <Image
                testID="viewer-photo"
                key={currentImageUri}
                source={{ uri: currentImageUri }}
                style={styles.fullImage}
                resizeMode="contain"
              />

              {/* Escudo transparente invisível sobre a imagem (impede salvar no clique direito/long-press no navegador) */}
              <View style={StyleSheet.absoluteFill} pointerEvents="auto" />

              <AnimalWatermark />

              {/* Marca D'Água de Rodapé */}
              <View style={styles.watermarkContainer} pointerEvents="none">
                <Ionicons name="shield-outline" size={11} color="rgba(212, 186, 128, 0.8)" style={{ marginRight: 5 }} />
                <Text style={styles.watermarkText}>ACERVO PROTEGIDO</Text>
              </View>
            </View>

            {/* Setas de navegação direta (quando há mais de 1 foto) */}
            {sanitizedImages.length > 1 && (
              <>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handlePrev}
                  style={[styles.navArrow, styles.navArrowLeft]}
                  accessibilityLabel="Foto anterior"
                >
                  <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={handleNext}
                  style={[styles.navArrow, styles.navArrowRight]}
                  accessibilityLabel="Próxima foto"
                >
                  <Ionicons name="chevron-forward" size={24} color="#FFFFFF" />
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Barra Inferior com Miniaturas e Dica */}
          <View style={styles.footer}>
            {sanitizedImages.length > 1 ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbnailsList}
              >
                {sanitizedImages.map((img, index) => {
                  const isActive = index === currentIndex;
                  return (
                    <TouchableOpacity
                      key={`thumb-${index}`}
                      activeOpacity={0.8}
                      onPress={() => setCurrentIndex(index)}
                      style={[styles.thumbWrap, isActive && styles.thumbWrapActive]}
                    >
                      <Image source={{ uri: img }} style={styles.thumbImage} resizeMode="cover" />
                      {isActive && <View style={styles.thumbActiveIndicator} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            ) : (
              <View style={styles.singlePhotoHint}>
                <Ionicons name="checkmark-circle-outline" size={14} color="#D4BA80" style={{ marginRight: 6 }} />
                <Text style={styles.hintText}>{footerHint || 'Fotografia oficial de catálogo do exemplar'}</Text>
              </View>
            )}
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1D2E42',
    ...Platform.select({
      web: {
        position: 'fixed' as any,
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        width: '100vw' as any,
        height: '100vh' as any,
        zIndex: 99999,
      },
    }),
  },
  safeArea: {
    flex: 1,
    width: '100%',
    height: '100%',
    justifyContent: 'space-between',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#1D2E42',
    zIndex: 10,
  },
  headerInfo: {
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  animalName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  rgdBadge: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 3,
    borderWidth: 0.5,
    borderColor: 'rgba(212, 186, 128, 0.4)',
  },
  rgdText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  headerCompact: { flexDirection: 'column', alignItems: 'stretch', gap: 12 },
  headerActionsCompact: { justifyContent: 'space-between' },
  headerCustomBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 46, 66, 0.9)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  headerCustomBadgeText: {
    color: '#D4BA80',
    fontSize: 12,
    fontWeight: '800',
  },
  counterBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1D2E42',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  counterText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  closeBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  viewerArea: {
    flex: 1,
    minHeight: 0,
    width: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  imageSlide: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 8,
  },
  fullImage: {
    width: '100%',
    height: '100%',
    ...Platform.select({
      web: {
        maxWidth: '100%',
        maxHeight: '100%',
        objectFit: 'contain' as any,
      },
    }),
  },
  navArrow: {
    position: 'absolute',
    top: '50%',
    marginTop: -22,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(29, 46, 66, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.5,
        shadowRadius: 4,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  navArrowLeft: {
    left: 12,
  },
  navArrowRight: {
    right: 12,
  },
  footer: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#1D2E42',
    alignItems: 'center',
  },
  thumbnailsList: {
    gap: 10,
    paddingHorizontal: 4,
    alignItems: 'center',
  },
  thumbWrap: {
    width: 58,
    height: 58,
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    position: 'relative',
  },
  thumbWrapActive: {
    borderColor: '#D4BA80',
    borderWidth: 2,
    transform: [{ scale: 1.05 }],
  },
  thumbImage: {
    width: '100%',
    height: '100%',
  },
  thumbActiveIndicator: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#D4BA80',
  },
  singlePhotoHint: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  hintText: {
    flexShrink: 1,
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '500',
  },
  protectedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    borderRadius: 14,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  protectedBadgeText: {
    color: '#D4BA80',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  watermarkContainer: {
    position: 'absolute',
    bottom: 16,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(29, 46, 66, 0.75)',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
  },
  watermarkText: {
    color: 'rgba(255, 255, 255, 0.75)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  diagonalWatermarkWrap: {
    position: 'absolute',
    alignSelf: 'center',
    top: '44%',
    transform: [{ rotate: '-18deg' }],
    backgroundColor: 'rgba(29, 46, 66, 0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(212, 186, 128, 0.4)',
    borderRadius: 12,
    paddingHorizontal: 20,
    paddingVertical: 10,
    alignItems: 'center',
  },
  diagonalWatermarkText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  diagonalWatermarkSub: {
    color: 'rgba(212, 186, 128, 0.65)',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 2,
  },
});
