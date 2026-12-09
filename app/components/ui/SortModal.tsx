import React from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TouchableWithoutFeedback
} from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SORT_OPTIONS, SortOptionId } from '@/constants/sorting';

interface SortModalProps {
  visible: boolean;
  onClose: () => void;
  selectedSort: SortOptionId;
  onSelectSort: (id: SortOptionId) => void;
  accentColor?: string;
}

export function SortModal({
  visible,
  onClose,
  selectedSort,
  onSelectSort,
  accentColor = '#D4BA80'
}: SortModalProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.modalCard}>
              {/* Header */}
              <View style={styles.headerRow}>
                <View style={styles.headerTitleRow}>
                  <View style={[styles.iconWrap, { backgroundColor: `${accentColor}20` }]}>
                    <Ionicons name="swap-vertical" size={20} color={accentColor} />
                  </View>
                  <View style={styles.headerText}>
                    <Text style={styles.title}>Ordenar Catálogo</Text>
                    <Text style={styles.subtitle}>Escolha como deseja visualizar os animais e fotos</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={onClose} style={styles.closeBtn} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Fechar ordenação">
                  <Ionicons name="close" size={20} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Options List */}
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
                {SORT_OPTIONS.map((opt) => {
                  const isSelected = opt.id === selectedSort;
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      activeOpacity={0.8}
                      onPress={() => {
                        onSelectSort(opt.id);
                        onClose();
                      }}
                      style={[
                        styles.optionCard,
                        isSelected && { borderColor: accentColor, backgroundColor: 'rgba(212, 186, 128, 0.12)' }
                      ]}
                    >
                      <View style={styles.optionLeft}>
                        <View style={[
                          styles.optionIconCircle,
                          isSelected && { backgroundColor: accentColor }
                        ]}>
                          <Ionicons
                            name={opt.icon as any}
                            size={16}
                            color={isSelected ? '#1D2E42' : '#94A3B8'}
                          />
                        </View>
                        <View style={styles.optionTextCol}>
                          <Text style={[
                            styles.optionLabel,
                            isSelected && { color: accentColor, fontWeight: '800' }
                          ]}>
                            {opt.label}
                          </Text>
                          <Text style={styles.optionDesc}>
                            {opt.description}
                          </Text>
                        </View>
                      </View>

                      <View style={[
                        styles.radioCircle,
                        isSelected && { borderColor: accentColor, backgroundColor: accentColor }
                      ]}>
                        {isSelected && <Ionicons name="checkmark" size={14} color="#1D2E42" />}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  modalCard: {
    width: '100%',
    maxWidth: 540,
    backgroundColor: '#1D2E42',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.25)',
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 36,
    maxHeight: '85%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
  },
  headerText: { flex: 1, minWidth: 0, marginRight: 8 },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 19,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    flexShrink: 0,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  subtitle: {
    fontSize: 11,
    lineHeight: 16,
    color: '#94A3B8',
    marginTop: 2,
  },
  closeBtn: {
    width: 44,
    height: 44,
    flexShrink: 0,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingVertical: 6,
    gap: 8,
  },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  optionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0,
    marginRight: 12,
  },
  optionIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  optionTextCol: {
    flex: 1,
    minWidth: 0,
  },
  optionLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 2,
  },
  optionDesc: {
    fontSize: 11,
    lineHeight: 16,
    color: '#94A3B8',
  },
  radioCircle: {
    flexShrink: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
});

