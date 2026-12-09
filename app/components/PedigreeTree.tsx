import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { AnimalGenealogy } from '@/types/database';
import { buildVirtualAncestorId, type AncestorSlotKey } from '@/utils/virtualAncestor';

export interface GreatGrandparentsData {
  paternalGGF1Name?: string | null;
  paternalGGF1Rgd?: string | null;
  paternalGGM1Name?: string | null;
  paternalGGM1Rgd?: string | null;
  paternalGGF2Name?: string | null;
  paternalGGF2Rgd?: string | null;
  paternalGGM2Name?: string | null;
  paternalGGM2Rgd?: string | null;
  maternalGGF1Name?: string | null;
  maternalGGF1Rgd?: string | null;
  maternalGGM1Name?: string | null;
  maternalGGM1Rgd?: string | null;
  maternalGGF2Name?: string | null;
  maternalGGF2Rgd?: string | null;
  maternalGGM2Name?: string | null;
  maternalGGM2Rgd?: string | null;
}

export interface GreatGreatGrandparentsData {
  // Ramo Paterno: Trisavós (8 indivíduos)
  paternalGGGF1Name?: string | null;
  paternalGGGF1Rgd?: string | null;
  paternalGGGM1Name?: string | null;
  paternalGGGM1Rgd?: string | null;
  paternalGGGF2Name?: string | null;
  paternalGGGF2Rgd?: string | null;
  paternalGGGM2Name?: string | null;
  paternalGGGM2Rgd?: string | null;
  paternalGGGF3Name?: string | null;
  paternalGGGF3Rgd?: string | null;
  paternalGGGM3Name?: string | null;
  paternalGGGM3Rgd?: string | null;
  paternalGGGF4Name?: string | null;
  paternalGGGF4Rgd?: string | null;
  paternalGGGM4Name?: string | null;
  paternalGGGM4Rgd?: string | null;

  // Ramo Materno: Trisavós (8 indivíduos)
  maternalGGGF1Name?: string | null;
  maternalGGGF1Rgd?: string | null;
  maternalGGGM1Name?: string | null;
  maternalGGGM1Rgd?: string | null;
  maternalGGGF2Name?: string | null;
  maternalGGGF2Rgd?: string | null;
  maternalGGGM2Name?: string | null;
  maternalGGGM2Rgd?: string | null;
  maternalGGGF3Name?: string | null;
  maternalGGGF3Rgd?: string | null;
  maternalGGGM3Name?: string | null;
  maternalGGGM3Rgd?: string | null;
  maternalGGGF4Name?: string | null;
  maternalGGGF4Rgd?: string | null;
  maternalGGGM4Name?: string | null;
  maternalGGGM4Rgd?: string | null;
}

export interface PedigreeTreeProps {
  animalId?: string;
  genealogy?: AnimalGenealogy | null;
  animalName?: string;
  animalRgd?: string | null;
  animalSex?: string | null;
  animalBirthDate?: string | null;
  animalRace?: string | null;
  animalCategory?: string | null;
  animalPedigree?: any;
  onExpand?: () => void;
  isExpanded?: boolean;
  onNavigateAncestor?: () => void;
}

function PedigreeCard({
  name,
  rgd,
  sex,
  fallbackLabel,
  compact = false,
  linkedAnimalId,
  slot,
  childAnimalId,
  isSubject = false,
  onPressLinked,
}: {
  name?: string | null;
  rgd?: string | null;
  sex: 'M' | 'F';
  fallbackLabel?: string;
  compact?: boolean;
  linkedAnimalId?: string | null;
  slot?: AncestorSlotKey;
  childAnimalId?: string;
  isSubject?: boolean;
  onPressLinked?: (animalId: string) => void;
}) {
  const isMale = sex === 'M';
  const cleanStr = (v?: string | null) => {
    if (!v) return '';
    const t = v.trim();
    if (!t || t === '-' || t.toUpperCase() === 'ND' || t.toUpperCase() === 'NI') return '';
    return t;
  };
  const validName = cleanStr(name);
  const validRgd = cleanStr(rgd);
  const hasName = Boolean(validName);
  const hasRgd = Boolean(validRgd);
  const isUnknown = !isSubject && !hasName && !hasRgd && !linkedAnimalId;
  const isLinked = !isSubject && Boolean(linkedAnimalId);
  const isInteractive = !isSubject && !isUnknown;

  const displayName = hasName ? validName : hasRgd ? validRgd : (fallbackLabel || 'Não informado');

  let displaySubtitle = '';
  if (hasRgd) {
    displaySubtitle = validRgd.includes('-') ? validRgd : `${validRgd} - PO`;
  } else if (hasName) {
    displaySubtitle = 'PO';
  } else {
    displaySubtitle = isSubject ? '-' : 'Não informado';
  }

  const targetId = isInteractive
    ? linkedAnimalId ||
      buildVirtualAncestorId({
        name: validName || validRgd,
        rgd: validRgd || null,
        sex,
        slot,
        childId: childAnimalId,
      })
    : null;

  const cardContent = (
    <>
      <View style={styles.cardTitleRow}>
        <Text
          numberOfLines={1}
          style={[
            styles.cardTitle,
            compact && styles.cardTitleCompact,
            isUnknown
              ? styles.textUnknownTitle
              : isMale
                ? styles.textMaleTitle
                : styles.textFemaleTitle,
            { flex: 1 },
          ]}
        >
          {displayName}
        </Text>
        {isInteractive && (
          <View style={isLinked ? styles.linkedBadge : styles.virtualBadge}>
            <Ionicons
              name={isLinked ? 'link' : 'open-outline'}
              size={9}
              color={isLinked ? '#065F46' : '#0F3B75'}
            />
            {!compact && (
              <Text style={isLinked ? styles.linkedBadgeText : styles.virtualBadgeText}>
                {isLinked ? 'Perfil' : 'Ficha'}
              </Text>
            )}
          </View>
        )}
      </View>
      <Text
        numberOfLines={1}
        style={[
          styles.cardSubtitle,
          compact && styles.cardSubtitleCompact,
          isUnknown
            ? styles.textUnknownSub
            : isMale
              ? styles.textMaleSub
              : styles.textFemaleSub,
        ]}
      >
        {displaySubtitle}
        {!isSubject && !isUnknown && !isLinked ? ' · Histórico' : ''}
      </Text>
    </>
  );

  const cardStyles = [
    styles.card,
    compact && styles.cardCompact,
    isUnknown ? styles.cardUnknown : isMale ? styles.cardMale : styles.cardFemale,
    isLinked ? styles.cardLinked : isInteractive && styles.cardInteractive,
  ];

  if (targetId && onPressLinked) {
    return (
      <TouchableOpacity
        activeOpacity={0.78}
        accessibilityRole="button"
        accessibilityLabel={`Abrir ficha de ${displayName}`}
        onPress={() => onPressLinked(targetId)}
        style={cardStyles}
      >
        {cardContent}
      </TouchableOpacity>
    );
  }

  return <View style={cardStyles}>{cardContent}</View>;
}

export function PedigreeTree({
  animalId,
  genealogy,
  animalName = 'ANIMAL',
  animalRgd,
  animalSex = 'Macho',
  animalBirthDate,
  animalRace = 'NELORE',
  animalCategory = 'PO',
  animalPedigree,
  onExpand,
  isExpanded = false,
  onNavigateAncestor,
}: PedigreeTreeProps) {
  const router = useRouter();
  const [activeView, setActiveView] = React.useState<'abcz' | 'newOption'>('abcz');

  // Extrai bisavós e trisavós: ou do snapshot da ABCZ ou do JSON pedigree manual
  let manualGgp: Partial<GreatGrandparentsData> = {};
  let manualGggp: Partial<GreatGreatGrandparentsData> = {};
  let ancestorLinks: Record<string, string | null> = {};
  let ancestorMeta: Record<string, { animalId?: string | null }> = {};
  let abczGen: any = null;
  let isNewOption = false;
  let newOptionData: any = null;

  try {
    const pedigreeObj = typeof animalPedigree === 'string' ? JSON.parse(animalPedigree) : (animalPedigree || {});
    manualGgp = pedigreeObj?.greatGrandparents || {};
    manualGggp = pedigreeObj?.greatGreatGrandparents || pedigreeObj?.fourthGeneration || {};
    ancestorLinks = (pedigreeObj?.ancestorLinks && typeof pedigreeObj.ancestorLinks === 'object') ? pedigreeObj.ancestorLinks : {};
    ancestorMeta = (pedigreeObj?.ancestorMeta && typeof pedigreeObj.ancestorMeta === 'object') ? pedigreeObj.ancestorMeta : {};
    abczGen = pedigreeObj?.abcz?.genealogy;
    isNewOption = Boolean(pedigreeObj?.isNewOption);
    newOptionData = pedigreeObj?.newOption || null;
  } catch {
    manualGgp = {};
    manualGggp = {};
    ancestorLinks = {};
    ancestorMeta = {};
  }

  const isShowingNewOption = activeView === 'newOption' && isNewOption && Boolean(newOptionData);
  const getLinkedId = (slot: string, directColId?: string | null): string | null => {
    if (isShowingNewOption) return null;
    return ancestorLinks?.[slot] || ancestorMeta?.[slot]?.animalId || directColId || null;
  };
  const handleOpenAncestor = (targetAncestorId: string) => {
    onNavigateAncestor?.();
    router.push(`/animal/${encodeURIComponent(targetAncestorId)}` as any);
  };

  const linkedCount = React.useMemo(() => {
    if (isShowingNewOption) return 0;
    const ids = new Set<string>();
    const directIds = [
      genealogy?.fatherId,
      genealogy?.motherId,
      genealogy?.paternalGrandfatherId,
      genealogy?.paternalGrandmotherId,
      genealogy?.maternalGrandfatherId,
      genealogy?.maternalGrandmotherId,
    ];
    directIds.forEach((id) => {
      if (id && typeof id === 'string') ids.add(id);
    });
    Object.values(ancestorLinks || {}).forEach((id) => {
      if (id && typeof id === 'string') ids.add(id);
    });
    Object.values(ancestorMeta || {}).forEach((meta) => {
      if (meta?.animalId && typeof meta.animalId === 'string') ids.add(meta.animalId);
    });
    return ids.size;
  }, [isShowingNewOption, genealogy, ancestorLinks, ancestorMeta]);

  // Linha Paterna (Dinâmica com base na visão ativa)
  const fatherName = isShowingNewOption
    ? (newOptionData?.fatherName || '-')
    : (genealogy?.fatherName || abczGen?.father?.name);
  const fatherRgd = isShowingNewOption
    ? (newOptionData?.fatherRgd || null)
    : (genealogy?.fatherRgd || abczGen?.father?.rgd);

  const patGfName = isShowingNewOption
    ? (newOptionData?.paternalGrandfatherName || null)
    : (genealogy?.paternalGrandfatherName || abczGen?.paternalGrandfather?.name);
  const patGfRgd = isShowingNewOption
    ? (newOptionData?.paternalGrandfatherRgd || null)
    : (genealogy?.paternalGrandfatherRgd || abczGen?.paternalGrandfather?.rgd);

  const patGmName = isShowingNewOption
    ? (newOptionData?.paternalGrandmotherName || null)
    : (genealogy?.paternalGrandmotherName || abczGen?.paternalGrandmother?.name);
  const patGmRgd = isShowingNewOption
    ? (newOptionData?.paternalGrandmotherRgd || null)
    : (genealogy?.paternalGrandmotherRgd || abczGen?.paternalGrandmother?.rgd);

  const patGgf1Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGF1Name || null)
    : (manualGgp.paternalGGF1Name || abczGen?.paternalGrandfather?.father?.name);
  const patGgf1Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGF1Rgd || null)
    : (manualGgp.paternalGGF1Rgd || abczGen?.paternalGrandfather?.father?.rgd);

  const patGgm1Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGM1Name || null)
    : (manualGgp.paternalGGM1Name || abczGen?.paternalGrandfather?.mother?.name);
  const patGgm1Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGM1Rgd || null)
    : (manualGgp.paternalGGM1Rgd || abczGen?.paternalGrandfather?.mother?.rgd);

  const patGgf2Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGF2Name || null)
    : (manualGgp.paternalGGF2Name || abczGen?.paternalGrandmother?.father?.name);
  const patGgf2Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGF2Rgd || null)
    : (manualGgp.paternalGGF2Rgd || abczGen?.paternalGrandmother?.father?.rgd);

  const patGgm2Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGM2Name || null)
    : (manualGgp.paternalGGM2Name || abczGen?.paternalGrandmother?.mother?.name);
  const patGgm2Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.paternalGGM2Rgd || null)
    : (manualGgp.paternalGGM2Rgd || abczGen?.paternalGrandmother?.mother?.rgd);

  // Linha Materna
  const motherName = isShowingNewOption
    ? (newOptionData?.motherName || genealogy?.motherName || abczGen?.mother?.name)
    : (genealogy?.motherName || abczGen?.mother?.name);
  const motherRgd = isShowingNewOption
    ? (newOptionData?.motherRgd || genealogy?.motherRgd || abczGen?.mother?.rgd)
    : (genealogy?.motherRgd || abczGen?.mother?.rgd);

  const matGfName = isShowingNewOption
    ? (newOptionData?.maternalGrandfatherName || genealogy?.maternalGrandfatherName || abczGen?.maternalGrandfather?.name)
    : (genealogy?.maternalGrandfatherName || abczGen?.maternalGrandfather?.name);
  const matGfRgd = isShowingNewOption
    ? (newOptionData?.maternalGrandfatherRgd || genealogy?.maternalGrandfatherRgd || abczGen?.maternalGrandfather?.rgd)
    : (genealogy?.maternalGrandfatherRgd || abczGen?.maternalGrandfather?.rgd);

  const matGmName = isShowingNewOption
    ? (newOptionData?.maternalGrandmotherName || genealogy?.maternalGrandmotherName || abczGen?.maternalGrandmother?.name)
    : (genealogy?.maternalGrandmotherName || abczGen?.maternalGrandmother?.name);
  const matGmRgd = isShowingNewOption
    ? (newOptionData?.maternalGrandmotherRgd || genealogy?.maternalGrandmotherRgd || abczGen?.maternalGrandmother?.rgd)
    : (genealogy?.maternalGrandmotherRgd || abczGen?.maternalGrandmother?.rgd);

  const matGgf1Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGF1Name || manualGgp.maternalGGF1Name || abczGen?.maternalGrandfather?.father?.name)
    : (manualGgp.maternalGGF1Name || abczGen?.maternalGrandfather?.father?.name);
  const matGgf1Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGF1Rgd || manualGgp.maternalGGF1Rgd || abczGen?.maternalGrandfather?.father?.rgd)
    : (manualGgp.maternalGGF1Rgd || abczGen?.maternalGrandfather?.father?.rgd);

  const matGgm1Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGM1Name || manualGgp.maternalGGM1Name || abczGen?.maternalGrandfather?.mother?.name)
    : (manualGgp.maternalGGM1Name || abczGen?.maternalGrandfather?.mother?.name);
  const matGgm1Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGM1Rgd || manualGgp.maternalGGM1Rgd || abczGen?.maternalGrandfather?.mother?.rgd)
    : (manualGgp.maternalGGM1Rgd || abczGen?.maternalGrandfather?.mother?.rgd);

  const matGgf2Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGF2Name || manualGgp.maternalGGF2Name || abczGen?.maternalGrandmother?.father?.name)
    : (manualGgp.maternalGGF2Name || abczGen?.maternalGrandmother?.father?.name);
  const matGgf2Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGF2Rgd || manualGgp.maternalGGF2Rgd || abczGen?.maternalGrandmother?.father?.rgd)
    : (manualGgp.maternalGGF2Rgd || abczGen?.maternalGrandmother?.father?.rgd);

  const matGgm2Name = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGM2Name || manualGgp.maternalGGM2Name || abczGen?.maternalGrandmother?.mother?.name)
    : (manualGgp.maternalGGM2Name || abczGen?.maternalGrandmother?.mother?.name);
  const matGgm2Rgd = isShowingNewOption
    ? (newOptionData?.greatGrandparents?.maternalGGM2Rgd || manualGgp.maternalGGM2Rgd || abczGen?.maternalGrandmother?.mother?.rgd)
    : (manualGgp.maternalGGM2Rgd || abczGen?.maternalGrandmother?.mother?.rgd);

  // ================= 4ª GERAÇÃO: TRISAVÓS (8 PATERNOS + 8 MATERNOS) =================
  // Ramo Paterno: Pais dos 4 Bisavós Paternos
  const patGggf1Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF1Name || null)
    : (manualGggp.paternalGGGF1Name || abczGen?.paternalGrandfather?.father?.father?.name);
  const patGggf1Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF1Rgd || null)
    : (manualGggp.paternalGGGF1Rgd || abczGen?.paternalGrandfather?.father?.father?.rgd);

  const patGggm1Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM1Name || null)
    : (manualGggp.paternalGGGM1Name || abczGen?.paternalGrandfather?.father?.mother?.name);
  const patGggm1Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM1Rgd || null)
    : (manualGggp.paternalGGGM1Rgd || abczGen?.paternalGrandfather?.father?.mother?.rgd);

  const patGggf2Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF2Name || null)
    : (manualGggp.paternalGGGF2Name || abczGen?.paternalGrandfather?.mother?.father?.name);
  const patGggf2Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF2Rgd || null)
    : (manualGggp.paternalGGGF2Rgd || abczGen?.paternalGrandfather?.mother?.father?.rgd);

  const patGggm2Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM2Name || null)
    : (manualGggp.paternalGGGM2Name || abczGen?.paternalGrandfather?.mother?.mother?.name);
  const patGggm2Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM2Rgd || null)
    : (manualGggp.paternalGGGM2Rgd || abczGen?.paternalGrandfather?.mother?.mother?.rgd);

  const patGggf3Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF3Name || null)
    : (manualGggp.paternalGGGF3Name || abczGen?.paternalGrandmother?.father?.father?.name);
  const patGggf3Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF3Rgd || null)
    : (manualGggp.paternalGGGF3Rgd || abczGen?.paternalGrandmother?.father?.father?.rgd);

  const patGggm3Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM3Name || null)
    : (manualGggp.paternalGGGM3Name || abczGen?.paternalGrandmother?.father?.mother?.name);
  const patGggm3Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM3Rgd || null)
    : (manualGggp.paternalGGGM3Rgd || abczGen?.paternalGrandmother?.father?.mother?.rgd);

  const patGggf4Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF4Name || null)
    : (manualGggp.paternalGGGF4Name || abczGen?.paternalGrandmother?.mother?.father?.name);
  const patGggf4Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGF4Rgd || null)
    : (manualGggp.paternalGGGF4Rgd || abczGen?.paternalGrandmother?.mother?.father?.rgd);

  const patGggm4Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM4Name || null)
    : (manualGggp.paternalGGGM4Name || abczGen?.paternalGrandmother?.mother?.mother?.name);
  const patGggm4Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.paternalGGGM4Rgd || null)
    : (manualGggp.paternalGGGM4Rgd || abczGen?.paternalGrandmother?.mother?.mother?.rgd);

  // Ramo Materno: Pais dos 4 Bisavós Maternos
  const matGggf1Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF1Name || null)
    : (manualGggp.maternalGGGF1Name || abczGen?.maternalGrandfather?.father?.father?.name);
  const matGggf1Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF1Rgd || null)
    : (manualGggp.maternalGGGF1Rgd || abczGen?.maternalGrandfather?.father?.father?.rgd);

  const matGggm1Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM1Name || null)
    : (manualGggp.maternalGGGM1Name || abczGen?.maternalGrandfather?.father?.mother?.name);
  const matGggm1Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM1Rgd || null)
    : (manualGggp.maternalGGGM1Rgd || abczGen?.maternalGrandfather?.father?.mother?.rgd);

  const matGggf2Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF2Name || null)
    : (manualGggp.maternalGGGF2Name || abczGen?.maternalGrandfather?.mother?.father?.name);
  const matGggf2Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF2Rgd || null)
    : (manualGggp.maternalGGGF2Rgd || abczGen?.maternalGrandfather?.mother?.father?.rgd);

  const matGggm2Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM2Name || null)
    : (manualGggp.maternalGGGM2Name || abczGen?.maternalGrandfather?.mother?.mother?.name);
  const matGggm2Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM2Rgd || null)
    : (manualGggp.maternalGGGM2Rgd || abczGen?.maternalGrandfather?.mother?.mother?.rgd);

  const matGggf3Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF3Name || null)
    : (manualGggp.maternalGGGF3Name || abczGen?.maternalGrandmother?.father?.father?.name);
  const matGggf3Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF3Rgd || null)
    : (manualGggp.maternalGGGF3Rgd || abczGen?.maternalGrandmother?.father?.father?.rgd);

  const matGggm3Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM3Name || null)
    : (manualGggp.maternalGGGM3Name || abczGen?.maternalGrandmother?.father?.mother?.name);
  const matGggm3Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM3Rgd || null)
    : (manualGggp.maternalGGGM3Rgd || abczGen?.maternalGrandmother?.father?.mother?.rgd);

  const matGggf4Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF4Name || null)
    : (manualGggp.maternalGGGF4Name || abczGen?.maternalGrandmother?.mother?.father?.name);
  const matGggf4Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGF4Rgd || null)
    : (manualGggp.maternalGGGF4Rgd || abczGen?.maternalGrandmother?.mother?.father?.rgd);

  const matGggm4Name = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM4Name || null)
    : (manualGggp.maternalGGGM4Name || abczGen?.maternalGrandmother?.mother?.mother?.name);
  const matGggm4Rgd = isShowingNewOption
    ? (newOptionData?.greatGreatGrandparents?.maternalGGGM4Rgd || null)
    : (manualGggp.maternalGGGM4Rgd || abczGen?.maternalGrandmother?.mother?.mother?.rgd);

  const titleString = animalRgd?.trim()
    ? `${animalName.trim().toUpperCase()} - ${animalRgd.trim().toUpperCase()}`
    : animalName.trim().toUpperCase();

  const formattedSex = animalSex?.toUpperCase().includes('F') ? 'FÊMEA' : 'MACHO';
  const formattedBirth = animalBirthDate?.trim() || 'NÃO INFORMADO';
  const formattedRace = animalRace?.trim() || 'NELORE';
  const formattedCategory = animalCategory?.trim() || 'PO';

  return (
    <View style={styles.container}>
      {/* CARD DE DADOS TÉCNICOS DO EXEMPLAR */}
      <View style={styles.specCard}>
        <Text style={styles.specAnimalTitle} numberOfLines={1}>
          {titleString}
        </Text>
        <View style={styles.specGrid}>
          <View style={styles.specItem}>
            <Text style={styles.specLabel}>SEXO</Text>
            <Text style={styles.specValue}>{formattedSex}</Text>
          </View>
          <View style={styles.specItem}>
            <Text style={styles.specLabel}>NASCIMENTO</Text>
            <Text style={styles.specValue}>{formattedBirth}</Text>
          </View>
          <View style={styles.specItem}>
            <Text style={styles.specLabel}>RAÇA</Text>
            <Text style={styles.specValue}>{formattedRace}</Text>
          </View>
          <View style={styles.specItem}>
            <Text style={styles.specLabel}>CATEGORIA</Text>
            <Text style={styles.specValue}>{formattedCategory}</Text>
          </View>
        </View>

        {!isExpanded && onExpand && (
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onExpand}
            style={styles.expandTriggerBtn}
          >
            <Ionicons name="scan-outline" size={14} color="#D4BA80" style={{ marginRight: 6 }} />
            <Text style={styles.expandTriggerText}>Expandir em Tela Cheia 🔍</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* SELETOR DE GENEALOGIAS (QUANDO FOR NOVA OPÇÃO) */}
      {isNewOption && (
        <View style={styles.newOptionSwitchWrap}>
          <View style={styles.newOptionTabRow}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveView('abcz')}
              style={[
                styles.newOptionTabBtn,
                activeView === 'abcz' && styles.newOptionTabBtnActive,
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={14}
                color={activeView === 'abcz' ? '#FFFFFF' : '#94A3B8'}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.newOptionTabText,
                  activeView === 'abcz' && styles.newOptionTabTextActive,
                ]}
              >
                Genealogia ABCZ
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setActiveView('newOption')}
              style={[
                styles.newOptionTabBtn,
                activeView === 'newOption' && styles.newOptionTabBtnActiveGold,
              ]}
            >
              <Ionicons
                name="git-branch-outline"
                size={14}
                color={activeView === 'newOption' ? '#1D2E42' : '#D4BA80'}
                style={{ marginRight: 4 }}
              />
              <Text
                style={[
                  styles.newOptionTabText,
                  activeView === 'newOption' && styles.newOptionTabTextActiveGold,
                ]}
              >
                Nova Opção
              </Text>
            </TouchableOpacity>
          </View>

          {activeView === 'newOption' && (
            <View style={styles.newOptionBanner}>
              <View style={styles.newOptionBannerHeader}>
                <Ionicons name="git-branch" size={14} color="#D4BA80" style={{ marginRight: 5 }} />
                <Text style={styles.newOptionBannerTitle}>Linhagem Biológica Comprovada (Nova Opção)</Text>
              </View>
              <Text style={styles.newOptionBannerDesc}>
                Esta árvore genealógica reflete a linhagem do pai biológico comprovado, divergente do registro oficial da associação.
              </Text>
              {Boolean(newOptionData?.notes) && (
                <View style={styles.newOptionNotesRow}>
                  <Text style={styles.newOptionNotesLabel}>Laudo / Observações: </Text>
                  <Text style={styles.newOptionNotesText}>{newOptionData.notes}</Text>
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* LEGENDA DE GENEALOGIA INTELIGENTE */}
      <View style={styles.smartLegendBar}>
        <View style={styles.smartLegendItem}>
          <View style={[styles.smartLegendDot, { backgroundColor: '#059669' }]} />
          <Text style={styles.smartLegendText}>
            Perfil no acervo{linkedCount > 0 ? ` (${linkedCount})` : ''}
          </Text>
        </View>
        <View style={styles.smartLegendItem}>
          <View style={[styles.smartLegendDot, { backgroundColor: '#0F3B75' }]} />
          <Text style={styles.smartLegendText}>Ficha histórica</Text>
        </View>
        <View style={styles.smartLegendItem}>
          <View style={[styles.smartLegendDot, { backgroundColor: '#94A3B8' }]} />
          <Text style={styles.smartLegendText}>Não informado</Text>
        </View>
      </View>

      {/* ÁRVORE GENEALÓGICA COM 4 GERAÇÕES DE ASCENDÊNCIA (PADRÃO OFICIAL ABCZ) */}
      <View style={styles.treeOuter}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={true}
          contentContainerStyle={styles.treeScrollContent}
        >
          <View style={styles.treeCanvas}>
            {/* CABEÇALHO DAS GERAÇÕES */}
            <View style={styles.generationHeaderRow}>
              <View style={styles.genHeaderItem}>
                <Text style={styles.genHeaderBadge}>ANIMAL</Text>
                <Text style={styles.genHeaderLabel}>EXEMPLAR</Text>
              </View>
              <View style={styles.genHeaderItem}>
                <Text style={styles.genHeaderBadge}>1ª GERAÇÃO</Text>
                <Text style={styles.genHeaderLabel}>PAIS</Text>
              </View>
              <View style={styles.genHeaderItem}>
                <Text style={styles.genHeaderBadge}>2ª GERAÇÃO</Text>
                <Text style={styles.genHeaderLabel}>AVÓS</Text>
              </View>
              <View style={styles.genHeaderItem}>
                <Text style={styles.genHeaderBadge}>3ª GERAÇÃO</Text>
                <Text style={styles.genHeaderLabel}>BISAVÓS</Text>
              </View>
              <View style={styles.genHeaderItem}>
                <Text style={styles.genHeaderBadge}>4ª GERAÇÃO</Text>
                <Text style={styles.genHeaderLabel}>TRISAVÓS</Text>
              </View>
            </View>

            {/* CORPO DA ÁRVORE COM AS GERAÇÕES */}
            <View style={styles.treeBodyRow}>
              {/* COLUNA 1: ANIMAL (EXEMPLAR) */}
              <View style={styles.colAnimal}>
                <View style={styles.animalCardHighlight}>
                  <View style={styles.animalCardHeader}>
                    <Text style={styles.animalCardBadge}>EXEMPLAR</Text>
                  </View>
                  <PedigreeCard
                    name={animalName}
                    rgd={animalRgd}
                    sex={animalSex?.toUpperCase().includes('F') ? 'F' : 'M'}
                    fallbackLabel="EXEMPLAR"
                    isSubject
                  />
                </View>
              </View>

              {/* CONJUNTO DOS RAMOS (1ª, 2ª, 3ª E 4ª GERAÇÕES DE ASCENDÊNCIA) */}
              <View style={styles.branchesContainer}>
                {/* ================= RAMO PATERNO ================= */}
                <View style={styles.branchRow}>
                  {/* Coluna 2: PAI (1ª GERAÇÃO) */}
                  <View style={styles.colSingle}>
                    <Text style={styles.colRoleBadge}>PAI</Text>
                    <PedigreeCard
                      name={fatherName}
                      rgd={fatherRgd}
                      sex="M"
                      fallbackLabel="PAI NÃO INFORMADO"
                      linkedAnimalId={getLinkedId('father', genealogy?.fatherId)}
                      slot="father"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                  </View>

                  {/* Coluna 3: AVÓS PATERNO (2ª GERAÇÃO) */}
                  <View style={styles.colDouble}>
                    <PedigreeCard
                      name={patGfName}
                      rgd={patGfRgd}
                      sex="M"
                      fallbackLabel="AVÔ PATERNO"
                      linkedAnimalId={getLinkedId('paternalGrandfather', genealogy?.paternalGrandfatherId)}
                      slot="paternalGrandfather"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                    <PedigreeCard
                      name={patGmName}
                      rgd={patGmRgd}
                      sex="F"
                      fallbackLabel="AVÓ PATERNA"
                      linkedAnimalId={getLinkedId('paternalGrandmother', genealogy?.paternalGrandmotherId)}
                      slot="paternalGrandmother"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                  </View>

                  {/* Coluna 4: BISAVÓS PATERNO (3ª GERAÇÃO) */}
                  <View style={styles.colQuad}>
                    {/* Pais do Avô Paterno */}
                    <View style={styles.subPair}>
                      <PedigreeCard
                        name={patGgf1Name}
                        rgd={patGgf1Rgd}
                        sex="M"
                        fallbackLabel="BISAVÔ PAT. (PAI)"
                        linkedAnimalId={getLinkedId('paternalGGF1')}
                        slot="paternalGGF1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                      <PedigreeCard
                        name={patGgm1Name}
                        rgd={patGgm1Rgd}
                        sex="F"
                        fallbackLabel="BISAVÓ PAT. (PAI)"
                        linkedAnimalId={getLinkedId('paternalGGM1')}
                        slot="paternalGGM1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                    </View>

                    {/* Pais da Avó Paterna */}
                    <View style={styles.subPair}>
                      <PedigreeCard
                        name={patGgf2Name}
                        rgd={patGgf2Rgd}
                        sex="M"
                        fallbackLabel="BISAVÔ PAT. (MÃE)"
                        linkedAnimalId={getLinkedId('paternalGGF2')}
                        slot="paternalGGF2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                      <PedigreeCard
                        name={patGgm2Name}
                        rgd={patGgm2Rgd}
                        sex="F"
                        fallbackLabel="BISAVÓ PAT. (MÃE)"
                        linkedAnimalId={getLinkedId('paternalGGM2')}
                        slot="paternalGGM2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                    </View>
                  </View>

                  {/* Coluna 5: TRISAVÓS PATERNO (4ª GERAÇÃO) */}
                  <View style={styles.colOcta}>
                    {/* Pais do Bisavô Pat 1 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={patGggf1Name}
                        rgd={patGggf1Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGF1')}
                        slot="paternalGGGF1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={patGggm1Name}
                        rgd={patGggm1Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGM1')}
                        slot="paternalGGGM1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais da Bisavó Pat 1 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={patGggf2Name}
                        rgd={patGggf2Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGF2')}
                        slot="paternalGGGF2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={patGggm2Name}
                        rgd={patGggm2Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGM2')}
                        slot="paternalGGGM2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais do Bisavô Pat 2 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={patGggf3Name}
                        rgd={patGggf3Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGF3')}
                        slot="paternalGGGF3"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={patGggm3Name}
                        rgd={patGggm3Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGM3')}
                        slot="paternalGGGM3"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais da Bisavó Pat 2 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={patGggf4Name}
                        rgd={patGggf4Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGF4')}
                        slot="paternalGGGF4"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={patGggm4Name}
                        rgd={patGggm4Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ PAT."
                        linkedAnimalId={getLinkedId('paternalGGGM4')}
                        slot="paternalGGGM4"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>
                  </View>
                </View>

                {/* LINHA DIVISÓRIA CENTRAL */}
                <View style={styles.branchDivider} />

                {/* ================= RAMO MATERNO ================= */}
                <View style={styles.branchRow}>
                  {/* Coluna 2: MÃE (1ª GERAÇÃO) */}
                  <View style={styles.colSingle}>
                    <Text style={styles.colRoleBadge}>MÃE</Text>
                    <PedigreeCard
                      name={motherName}
                      rgd={motherRgd}
                      sex="F"
                      fallbackLabel="MÃE NÃO INFORMADA"
                      linkedAnimalId={getLinkedId('mother', genealogy?.motherId)}
                      slot="mother"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                  </View>

                  {/* Coluna 3: AVÓS MATERNO (2ª GERAÇÃO) */}
                  <View style={styles.colDouble}>
                    <PedigreeCard
                      name={matGfName}
                      rgd={matGfRgd}
                      sex="M"
                      fallbackLabel="AVÔ MATERNO"
                      linkedAnimalId={getLinkedId('maternalGrandfather', genealogy?.maternalGrandfatherId)}
                      slot="maternalGrandfather"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                    <PedigreeCard
                      name={matGmName}
                      rgd={matGmRgd}
                      sex="F"
                      fallbackLabel="AVÓ MATERNA"
                      linkedAnimalId={getLinkedId('maternalGrandmother', genealogy?.maternalGrandmotherId)}
                      slot="maternalGrandmother"
                      childAnimalId={animalId}
                      onPressLinked={handleOpenAncestor}
                    />
                  </View>

                  {/* Coluna 4: BISAVÓS MATERNO (3ª GERAÇÃO) */}
                  <View style={styles.colQuad}>
                    {/* Pais do Avô Materno */}
                    <View style={styles.subPair}>
                      <PedigreeCard
                        name={matGgf1Name}
                        rgd={matGgf1Rgd}
                        sex="M"
                        fallbackLabel="BISAVÔ MAT. (PAI)"
                        linkedAnimalId={getLinkedId('maternalGGF1')}
                        slot="maternalGGF1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                      <PedigreeCard
                        name={matGgm1Name}
                        rgd={matGgm1Rgd}
                        sex="F"
                        fallbackLabel="BISAVÓ MAT. (PAI)"
                        linkedAnimalId={getLinkedId('maternalGGM1')}
                        slot="maternalGGM1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                    </View>

                    {/* Pais da Avó Materna */}
                    <View style={styles.subPair}>
                      <PedigreeCard
                        name={matGgf2Name}
                        rgd={matGgf2Rgd}
                        sex="M"
                        fallbackLabel="BISAVÔ MAT. (MÃE)"
                        linkedAnimalId={getLinkedId('maternalGGF2')}
                        slot="maternalGGF2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                      <PedigreeCard
                        name={matGgm2Name}
                        rgd={matGgm2Rgd}
                        sex="F"
                        fallbackLabel="BISAVÓ MAT. (MÃE)"
                        linkedAnimalId={getLinkedId('maternalGGM2')}
                        slot="maternalGGM2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                      />
                    </View>
                  </View>

                  {/* Coluna 5: TRISAVÓS MATERNO (4ª GERAÇÃO) */}
                  <View style={styles.colOcta}>
                    {/* Pais do Bisavô Mat 1 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={matGggf1Name}
                        rgd={matGggf1Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGF1')}
                        slot="maternalGGGF1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={matGggm1Name}
                        rgd={matGggm1Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGM1')}
                        slot="maternalGGGM1"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais da Bisavó Mat 1 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={matGggf2Name}
                        rgd={matGggf2Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGF2')}
                        slot="maternalGGGF2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={matGggm2Name}
                        rgd={matGggm2Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGM2')}
                        slot="maternalGGGM2"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais do Bisavô Mat 2 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={matGggf3Name}
                        rgd={matGggf3Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGF3')}
                        slot="maternalGGGF3"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={matGggm3Name}
                        rgd={matGggm3Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGM3')}
                        slot="maternalGGGM3"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>

                    {/* Pais da Bisavó Mat 2 */}
                    <View style={styles.subPairCompact}>
                      <PedigreeCard
                        name={matGggf4Name}
                        rgd={matGggf4Rgd}
                        sex="M"
                        fallbackLabel="TRISAVÔ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGF4')}
                        slot="maternalGGGF4"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                      <PedigreeCard
                        name={matGggm4Name}
                        rgd={matGggm4Rgd}
                        sex="F"
                        fallbackLabel="TRISAVÓ MAT."
                        linkedAnimalId={getLinkedId('maternalGGGM4')}
                        slot="maternalGGGM4"
                        childAnimalId={animalId}
                        onPressLinked={handleOpenAncestor}
                        compact
                      />
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  specCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: 'rgba(226, 232, 240, 0.8)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  specAnimalTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F3B75',
    textAlign: 'center',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  specGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  specItem: {
    width: '48%',
  },
  specLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#94A3B8',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  specValue: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F3B75',
    marginTop: 1,
  },
  expandTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1D2E42',
    borderRadius: 8,
    paddingVertical: 7,
    marginTop: 10,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.4)',
  },
  expandTriggerText: {
    color: '#D4BA80',
    fontSize: 11,
    fontWeight: '700',
  },
  treeOuter: {
    backgroundColor: '#F7F5EF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
  },
  treeScrollContent: {
    padding: 14,
  },
  treeCanvas: {
    width: 930,
  },
  generationHeaderRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(203, 213, 225, 0.7)',
    paddingBottom: 8,
  },
  genHeaderItem: {
    width: 170,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  genHeaderBadge: {
    fontSize: 9,
    fontWeight: '800',
    color: '#D4BA80',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  genHeaderLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#0F3B75',
    textTransform: 'uppercase',
  },
  treeBodyRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  colAnimal: {
    width: 170,
    justifyContent: 'center',
    alignItems: 'center',
  },
  animalCardHighlight: {
    width: '100%',
    borderRadius: 8,
    padding: 3,
    backgroundColor: 'rgba(212, 186, 128, 0.15)',
    borderWidth: 1.5,
    borderColor: '#D4BA80',
  },
  animalCardHeader: {
    alignItems: 'center',
    marginBottom: 4,
  },
  animalCardBadge: {
    fontSize: 8,
    fontWeight: '800',
    color: '#1D2E42',
    backgroundColor: '#D4BA80',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    textTransform: 'uppercase',
  },
  branchesContainer: {
    flex: 1,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  colSingle: {
    width: 170,
    justifyContent: 'center',
  },
  colDouble: {
    width: 170,
    justifyContent: 'space-around',
    paddingVertical: 4,
    gap: 12,
  },
  colQuad: {
    width: 170,
    justifyContent: 'space-around',
    gap: 12,
  },
  colOcta: {
    width: 170,
    justifyContent: 'space-between',
    gap: 8,
  },
  subPair: {
    gap: 6,
  },
  subPairCompact: {
    gap: 4,
  },
  colRoleBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 4,
  },
  branchDivider: {
    height: 1,
    backgroundColor: '#CBD5E1',
    marginVertical: 14,
  },
  card: {
    width: 170,
    minHeight: 46,
    paddingVertical: 6,
    paddingHorizontal: 9,
    borderRadius: 6,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  cardCompact: {
    minHeight: 44,
    paddingVertical: 5,
    paddingHorizontal: 7,
  },
  cardMale: {
    backgroundColor: '#93C5FD',
  },
  cardFemale: {
    backgroundColor: '#FCA5A5',
  },
  cardTitle: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: -0.2,
  },
  cardTitleCompact: {
    fontSize: 10,
    lineHeight: 13,
  },
  cardSubtitle: {
    fontSize: 10,
    fontWeight: '700',
    marginTop: 2,
  },
  cardSubtitleCompact: {
    fontSize: 9,
    lineHeight: 12,
    marginTop: 1,
  },
  textMaleTitle: {
    color: '#0F3B75',
  },
  textFemaleTitle: {
    color: '#781818',
  },
  textMaleSub: {
    color: '#1D4ED8',
  },
  textFemaleSub: {
    color: '#991B1B',
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  cardUnknown: {
    backgroundColor: '#E2E8F0',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#94A3B8',
  },
  cardLinked: {
    borderWidth: 1.5,
    borderColor: '#059669',
  },
  cardInteractive: {
    borderWidth: 1,
    borderColor: 'rgba(15, 59, 117, 0.25)',
  },
  textUnknownTitle: {
    color: '#64748B',
  },
  textUnknownSub: {
    color: '#64748B',
    fontWeight: '500',
    fontStyle: 'italic',
  },
  linkedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.85)',
    paddingHorizontal: 4,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  linkedBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#065F46',
  },
  virtualBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.65)',
    paddingHorizontal: 4,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  virtualBadgeText: {
    fontSize: 8,
    fontWeight: '800',
    color: '#0F3B75',
  },
  // Nova Opção Styles
  newOptionSwitchWrap: {
    marginBottom: 12,
  },
  newOptionTabRow: {
    flexDirection: 'row',
    backgroundColor: '#1D2E42',
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: '#293F58',
  },
  newOptionTabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    borderRadius: 8,
  },
  newOptionTabBtnActive: {
    backgroundColor: '#293F58',
  },
  newOptionTabBtnActiveGold: {
    backgroundColor: '#D4BA80',
  },
  newOptionTabText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  newOptionTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  newOptionTabTextActiveGold: {
    color: '#1D2E42',
    fontWeight: '800',
  },
  newOptionBanner: {
    marginTop: 8,
    padding: 10,
    backgroundColor: 'rgba(212, 186, 128, 0.1)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.35)',
  },
  newOptionBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  newOptionBannerTitle: {
    fontSize: 11,
    fontWeight: '800',
    color: '#D4BA80',
    textTransform: 'uppercase',
  },
  newOptionBannerDesc: {
    fontSize: 10,
    color: '#E2E8F0',
    lineHeight: 14,
  },
  newOptionNotesRow: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(212, 186, 128, 0.2)',
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  newOptionNotesLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D4BA80',
  },
  newOptionNotesText: {
    fontSize: 10,
    color: '#CBD5E1',
    flex: 1,
  },
  smartLegendBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    marginBottom: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(212, 186, 128, 0.2)',
  },
  smartLegendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  smartLegendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  smartLegendText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#CBD5E1',
  },
});
