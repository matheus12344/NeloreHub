"use client";

import React from "react";
import Link from "next/link";
import { AlertTriangle, ExternalLink, Link2 } from "lucide-react";
import { type ABCZSnapshot } from "@/lib/genealogy/genealogy-provider";
import { readPedigree } from "@/lib/genealogy/genealogy-provider";
import {
  buildVirtualAncestorId,
  type AncestorNodeMeta,
  type AncestorSlotKey,
  type GenealogyConflict,
} from "@/lib/genealogy/smart-genealogy";

export interface GreatGrandparentsData {
  // Ramo Paterno: Pais do Avô Paterno
  paternalGGF1Name?: string | null;
  paternalGGF1Rgd?: string | null;
  paternalGGM1Name?: string | null;
  paternalGGM1Rgd?: string | null;
  // Ramo Paterno: Pais da Avó Paterna
  paternalGGF2Name?: string | null;
  paternalGGF2Rgd?: string | null;
  paternalGGM2Name?: string | null;
  paternalGGM2Rgd?: string | null;

  // Ramo Materno: Pais do Avô Materno
  maternalGGF1Name?: string | null;
  maternalGGF1Rgd?: string | null;
  maternalGGM1Name?: string | null;
  maternalGGM1Rgd?: string | null;
  // Ramo Materno: Pais da Avó Materna
  maternalGGF2Name?: string | null;
  maternalGGF2Rgd?: string | null;
  maternalGGM2Name?: string | null;
  maternalGGM2Rgd?: string | null;
}

export interface GreatGreatGrandparentsData {
  // Ramo Paterno: 8 Trisavós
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

  // Ramo Materno: 8 Trisavós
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

export interface GenealogyTreeData {
  fatherName?: string | null;
  fatherRgd?: string | null;
  fatherId?: string | null;

  motherName?: string | null;
  motherRgd?: string | null;
  motherId?: string | null;

  paternalGrandfatherName?: string | null;
  paternalGrandfatherRgd?: string | null;
  paternalGrandfatherId?: string | null;

  paternalGrandmotherName?: string | null;
  paternalGrandmotherRgd?: string | null;
  paternalGrandmotherId?: string | null;

  maternalGrandfatherName?: string | null;
  maternalGrandfatherRgd?: string | null;
  maternalGrandfatherId?: string | null;

  maternalGrandmotherName?: string | null;
  maternalGrandmotherRgd?: string | null;
  maternalGrandmotherId?: string | null;

  source?: string | null;
  lastUpdatedAt?: string | Date | null;
}

export interface NewOptionGenealogyData {
  notes?: string;
  fatherName?: string | null;
  fatherRgd?: string | null;
  motherName?: string | null;
  motherRgd?: string | null;
  paternalGrandfatherName?: string | null;
  paternalGrandfatherRgd?: string | null;
  paternalGrandmotherName?: string | null;
  paternalGrandmotherRgd?: string | null;
  maternalGrandfatherName?: string | null;
  maternalGrandfatherRgd?: string | null;
  maternalGrandmotherName?: string | null;
  maternalGrandmotherRgd?: string | null;
  greatGrandparents?: Partial<GreatGrandparentsData>;
  greatGreatGrandparents?: Partial<GreatGreatGrandparentsData>;
}

export interface PedigreeTreeProps {
  animalId?: string;
  genealogy?: GenealogyTreeData | null;
  animalName?: string;
  animalRgd?: string | null;
  animalSex?: string | null;
  animalBirthDate?: string | null;
  animalRace?: string | null;
  animalCategory?: string | null;
  animalPedigree?: unknown;
  snapshot?: ABCZSnapshot;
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
}: {
  name?: string | null;
  rgd?: string | null;
  sex: "M" | "F";
  fallbackLabel?: string;
  compact?: boolean;
  linkedAnimalId?: string | null;
  slot?: AncestorSlotKey;
  childAnimalId?: string;
  isSubject?: boolean;
}) {
  const isMale = sex === "M";
  const cleanStr = (v?: string | null) => {
    if (!v) return "";
    const t = v.trim();
    if (!t || t === "-" || t.toUpperCase() === "ND" || t.toUpperCase() === "NI") return "";
    return t;
  };
  const validName = cleanStr(name);
  const validRgd = cleanStr(rgd);
  const hasName = Boolean(validName);
  const hasRgd = Boolean(validRgd);
  const isUnknown = !isSubject && !hasName && !hasRgd && !linkedAnimalId;
  const isLinked = !isSubject && Boolean(linkedAnimalId);
  const isInteractive = !isSubject && !isUnknown;

  const displayName = hasName ? validName : hasRgd ? validRgd : (fallbackLabel || "Não informado");

  let displaySubtitle = "";
  if (hasRgd) {
    displaySubtitle = validRgd.includes("-") ? validRgd : `${validRgd} - PO`;
  } else if (hasName) {
    displaySubtitle = "PO";
  } else {
    displaySubtitle = isSubject ? "-" : "Não informado";
  }

  const targetHref = isInteractive
    ? linkedAnimalId
      ? `/animais/${linkedAnimalId}`
      : `/animais/${buildVirtualAncestorId({
          name: validName || validRgd,
          rgd: validRgd || null,
          sex,
          slot,
          childId: childAnimalId,
        })}`
    : null;

  const cardClasses = `${compact ? "w-40 sm:w-44 py-1.5 px-2.5" : "w-44 sm:w-48 py-2 px-3"} rounded-md shadow-sm transition-all duration-150 flex flex-col justify-center ${
    isUnknown
      ? "bg-slate-200/70 text-slate-500 border border-dashed border-slate-400/80 cursor-default"
      : isMale
        ? "bg-[#93c5fd] text-[#0f3b75]"
        : "bg-[#fca5a5] text-[#781818]"
  } ${
    isLinked
      ? "ring-2 ring-emerald-700/45 hover:ring-emerald-700 hover:scale-[1.03] cursor-pointer"
      : isInteractive
        ? "hover:ring-2 hover:ring-[#0f3b75]/45 hover:scale-[1.03] cursor-pointer"
        : ""
  }`;

  const innerContent = (
    <>
      <div className="flex items-start justify-between gap-1.5">
        <div
          className={`font-bold ${compact ? "text-[10px] sm:text-[11px]" : "text-[11px] sm:text-xs"} uppercase tracking-tight truncate leading-tight`}
          title={displayName}
        >
          {displayName}
        </div>
        {isInteractive && (
          <span
            className={`inline-flex items-center gap-0.5 text-[8px] font-extrabold px-1 py-0.5 rounded shrink-0 ${
              isLinked
                ? "text-emerald-800 bg-white/85"
                : "text-[#0f3b75] bg-white/65"
            }`}
            title={
              isLinked
                ? "Ancestral cadastrado — clique para abrir a ficha"
                : "Ancestral histórico — clique para ver ficha genealógica"
            }
          >
            {isLinked && <Link2 className="w-2.5 h-2.5" />}
            {!compact && <span>{isLinked ? "Perfil" : "Ficha"}</span>}
            <ExternalLink className="w-2 h-2" />
          </span>
        )}
      </div>
      <div
        className={`${compact ? "text-[9px] sm:text-[10px]" : "text-[10px] sm:text-[11px]"} font-semibold truncate leading-tight mt-0.5 ${
          isUnknown
            ? "text-slate-500/90 italic font-normal"
            : isMale
              ? "text-[#1d4ed8]"
              : "text-[#991b1b]"
        }`}
      >
        {displaySubtitle}
        {!isSubject && !isUnknown && !isLinked && (
          <span className="font-normal opacity-75"> · Histórico</span>
        )}
      </div>
    </>
  );

  if (targetHref) {
    return (
      <Link
        href={targetHref}
        className={cardClasses}
        title={`Abrir ficha de ${displayName}`}
      >
        {innerContent}
      </Link>
    );
  }

  return <div className={cardClasses}>{innerContent}</div>;
}

export function PedigreeTree({
  animalId,
  genealogy,
  animalName = "ANIMAL",
  animalRgd,
  animalSex = "Macho",
  animalBirthDate,
  animalRace = "NELORE",
  animalCategory = "PO",
  animalPedigree,
  snapshot,
}: PedigreeTreeProps) {
  const [activeView, setActiveView] = React.useState<"abcz" | "newOption">("abcz");

  // Extrai bisavós e trisavós: ou do snapshot da ABCZ ou do JSON pedigree manual
  const pedigreeObj = readPedigree(animalPedigree);
  const isNewOption = Boolean(pedigreeObj.isNewOption);
  const newOptionData = (pedigreeObj.newOption as NewOptionGenealogyData) || null;
  const isShowingNewOption = activeView === "newOption" && isNewOption && Boolean(newOptionData);

  const manualGgp = (pedigreeObj.greatGrandparents as Partial<GreatGrandparentsData>) || {};
  const manualGggp =
    ((pedigreeObj.greatGreatGrandparents || pedigreeObj.fourthGeneration) as Partial<GreatGreatGrandparentsData>) || {};
  const ancestorLinks =
    (pedigreeObj.ancestorLinks && typeof pedigreeObj.ancestorLinks === "object"
      ? (pedigreeObj.ancestorLinks as Partial<Record<AncestorSlotKey, string | null>>)
      : {}) as Partial<Record<AncestorSlotKey, string | null>>;
  const ancestorMeta =
    (pedigreeObj.ancestorMeta && typeof pedigreeObj.ancestorMeta === "object"
      ? (pedigreeObj.ancestorMeta as Partial<Record<AncestorSlotKey, AncestorNodeMeta>>)
      : {}) as Partial<Record<AncestorSlotKey, AncestorNodeMeta>>;
  const genealogyConflicts = Array.isArray(pedigreeObj.genealogyConflicts)
    ? (pedigreeObj.genealogyConflicts as GenealogyConflict[])
    : [];

  const getLinkedId = (slot: AncestorSlotKey, directColId?: string | null): string | null => {
    if (isShowingNewOption) return null;
    return ancestorLinks[slot] || ancestorMeta[slot]?.animalId || directColId || null;
  };

  const abczGen = snapshot?.genealogy;

  const resolveGggp = (
    keyName: keyof GreatGreatGrandparentsData,
    keyRgd: keyof GreatGreatGrandparentsData,
    abczNode?: { name?: string | null; rgd?: string | null } | null
  ) => {
    const newOptValName = newOptionData?.greatGreatGrandparents?.[keyName];
    const newOptValRgd = newOptionData?.greatGreatGrandparents?.[keyRgd];
    if (isShowingNewOption) {
      return {
        name: newOptValName || manualGggp[keyName] || abczNode?.name || null,
        rgd: newOptValRgd || manualGggp[keyRgd] || abczNode?.rgd || null,
      };
    }
    return {
      name: manualGggp[keyName] || abczNode?.name || null,
      rgd: manualGggp[keyRgd] || abczNode?.rgd || null,
    };
  };

  const patFourthGenPairs: Array<Array<{ name: string | null; rgd: string | null; sex: "M" | "F"; fallback: string; slot: AncestorSlotKey }>> = [
    [
      { ...resolveGggp("paternalGGGF1Name", "paternalGGGF1Rgd", abczGen?.paternalGrandfather?.father?.father), sex: "M", fallback: "TRISAVÔ PAT.", slot: "paternalGGGF1" },
      { ...resolveGggp("paternalGGGM1Name", "paternalGGGM1Rgd", abczGen?.paternalGrandfather?.father?.mother), sex: "F", fallback: "TRISAVÓ PAT.", slot: "paternalGGGM1" },
    ],
    [
      { ...resolveGggp("paternalGGGF2Name", "paternalGGGF2Rgd", abczGen?.paternalGrandfather?.mother?.father), sex: "M", fallback: "TRISAVÔ PAT.", slot: "paternalGGGF2" },
      { ...resolveGggp("paternalGGGM2Name", "paternalGGGM2Rgd", abczGen?.paternalGrandfather?.mother?.mother), sex: "F", fallback: "TRISAVÓ PAT.", slot: "paternalGGGM2" },
    ],
    [
      { ...resolveGggp("paternalGGGF3Name", "paternalGGGF3Rgd", abczGen?.paternalGrandmother?.father?.father), sex: "M", fallback: "TRISAVÔ PAT.", slot: "paternalGGGF3" },
      { ...resolveGggp("paternalGGGM3Name", "paternalGGGM3Rgd", abczGen?.paternalGrandmother?.father?.mother), sex: "F", fallback: "TRISAVÓ PAT.", slot: "paternalGGGM3" },
    ],
    [
      { ...resolveGggp("paternalGGGF4Name", "paternalGGGF4Rgd", abczGen?.paternalGrandmother?.mother?.father), sex: "M", fallback: "TRISAVÔ PAT.", slot: "paternalGGGF4" },
      { ...resolveGggp("paternalGGGM4Name", "paternalGGGM4Rgd", abczGen?.paternalGrandmother?.mother?.mother), sex: "F", fallback: "TRISAVÓ PAT.", slot: "paternalGGGM4" },
    ],
  ];

  const matFourthGenPairs: Array<Array<{ name: string | null; rgd: string | null; sex: "M" | "F"; fallback: string; slot: AncestorSlotKey }>> = [
    [
      { ...resolveGggp("maternalGGGF1Name", "maternalGGGF1Rgd", abczGen?.maternalGrandfather?.father?.father), sex: "M", fallback: "TRISAVÔ MAT.", slot: "maternalGGGF1" },
      { ...resolveGggp("maternalGGGM1Name", "maternalGGGM1Rgd", abczGen?.maternalGrandfather?.father?.mother), sex: "F", fallback: "TRISAVÓ MAT.", slot: "maternalGGGM1" },
    ],
    [
      { ...resolveGggp("maternalGGGF2Name", "maternalGGGF2Rgd", abczGen?.maternalGrandfather?.mother?.father), sex: "M", fallback: "TRISAVÔ MAT.", slot: "maternalGGGF2" },
      { ...resolveGggp("maternalGGGM2Name", "maternalGGGM2Rgd", abczGen?.maternalGrandfather?.mother?.mother), sex: "F", fallback: "TRISAVÓ MAT.", slot: "maternalGGGM2" },
    ],
    [
      { ...resolveGggp("maternalGGGF3Name", "maternalGGGF3Rgd", abczGen?.maternalGrandmother?.father?.father), sex: "M", fallback: "TRISAVÔ MAT.", slot: "maternalGGGF3" },
      { ...resolveGggp("maternalGGGM3Name", "maternalGGGM3Rgd", abczGen?.maternalGrandmother?.father?.mother), sex: "F", fallback: "TRISAVÓ MAT.", slot: "maternalGGGM3" },
    ],
    [
      { ...resolveGggp("maternalGGGF4Name", "maternalGGGF4Rgd", abczGen?.maternalGrandmother?.mother?.father), sex: "M", fallback: "TRISAVÔ MAT.", slot: "maternalGGGF4" },
      { ...resolveGggp("maternalGGGM4Name", "maternalGGGM4Rgd", abczGen?.maternalGrandmother?.mother?.mother), sex: "F", fallback: "TRISAVÓ MAT.", slot: "maternalGGGM4" },
    ],
  ];

  // Linha Paterna (Dinâmica com base na visão ativa)
  const fatherName = isShowingNewOption
    ? (newOptionData?.fatherName || "-")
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

  // Formatações do topo
  const titleString = animalRgd?.trim()
    ? `${animalName.trim().toUpperCase()} - ${animalRgd.trim().toUpperCase()}`
    : animalName.trim().toUpperCase();

  const formattedSex = animalSex?.toUpperCase().includes("F") ? "FÊMEA" : "MACHO";
  const formattedBirth = animalBirthDate?.trim() || "NÃO INFORMADO";
  const formattedRace = animalRace?.trim() || "NELORE";
  const formattedCategory = animalCategory?.trim() || "PO";

  return (
    <div className="w-full max-w-6xl mx-auto py-6 px-3 sm:px-4">
      {/* 1. TÍTULO DO ANIMAL PRINCIPAL */}
      <h2 className="text-xl sm:text-2xl font-extrabold text-[#0f3b75] text-center tracking-tight mb-4 uppercase">
        {titleString}
      </h2>

      {/* 2. CARD SUPERIOR DE DADOS TÉCNICOS (GRID 2x2) */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 p-4 sm:p-5 mb-6 max-w-lg mx-auto">
        <div className="grid grid-cols-2 gap-y-3.5 gap-x-6 sm:gap-x-10 text-left">
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              SEXO
            </span>
            <span className="block text-sm sm:text-base font-extrabold text-[#0f3b75]">
              {formattedSex}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              NASCIMENTO
            </span>
            <span className="block text-sm sm:text-base font-extrabold text-[#0f3b75]">
              {formattedBirth}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              RAÇA
            </span>
            <span className="block text-sm sm:text-base font-extrabold text-[#0f3b75]">
              {formattedRace}
            </span>
          </div>
          <div>
            <span className="block text-[10px] font-bold uppercase tracking-wider text-slate-400">
              CATEGORIA
            </span>
            <span className="block text-sm sm:text-base font-extrabold text-[#0f3b75]">
              {formattedCategory}
            </span>
          </div>
        </div>
      </div>

      {/* SELETOR DE GENEALOGIAS (QUANDO ANIMAL FOR NOVA OPÇÃO) */}
      {isNewOption && (
        <div className="flex flex-col items-center justify-center mb-6">
          <div className="inline-flex p-1 rounded-xl bg-[#0B1B3D] border border-[#162B5B] shadow-sm">
            <button
              type="button"
              onClick={() => setActiveView("abcz")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeView === "abcz"
                  ? "bg-[#162B5B] text-white shadow-sm"
                  : "text-gray-400 hover:text-white"
              }`}
            >
              <span>📜 Genealogia ABCZ (Oficial)</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView("newOption")}
              className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                activeView === "newOption"
                  ? "bg-[#D4AF37] text-[#0B1B3D] shadow-md font-extrabold"
                  : "text-[#D4AF37] hover:bg-[#D4AF37]/10"
              }`}
            >
              <span>🧬 Genealogia Nova Opção</span>
            </button>
          </div>

          {activeView === "newOption" && (
            <div className="mt-4 w-full max-w-2xl bg-amber-500/10 border border-[#D4AF37]/40 rounded-xl p-3.5 text-center">
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#D4AF37] uppercase tracking-wider mb-1">
                <span>🧬 Linhagem Biológica Comprovada (Nova Opção)</span>
              </div>
              <p className="text-xs text-amber-200/90 leading-relaxed">
                Esta árvore genealógica reflete a linhagem do <strong>pai biológico</strong> comprovado, divergente do registro oficial da associação.
              </p>
              {newOptionData?.notes && (
                <div className="mt-2.5 pt-2 border-t border-[#D4AF37]/20 text-[11px] text-gray-300 text-left">
                  <span className="font-bold text-[#D4AF37]">Laudo Genômico / Justificativa: </span>
                  {newOptionData.notes}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ALERTA DE CONFLITOS GENEALÓGICOS PARA REVISÃO */}
      {!isShowingNewOption && genealogyConflicts.length > 0 && (
        <div className="mb-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5 shadow-xs">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold block">
              {genealogyConflicts.length} divergência(s) entre vínculo manual e cadastro conectado (vínculo confirmado foi preservado):
            </span>
            <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-amber-900">
              {genealogyConflicts.map((c) => (
                <li key={c.slot}>
                  <strong>{c.slotLabel}:</strong> registrado como &ldquo;{c.localName || "Não informado"}&rdquo; vs. informado em {c.sourceAncestorName} como &ldquo;{c.linkedName || "Não informado"}&rdquo;.
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* 3. ÁRVORE GENEALÓGICA DE 4 GERAÇÕES DE ASCENDÊNCIA (FUNDO CREME CLARO / PADRÃO ABCZ) */}
      <div className="bg-[#f7f5ef] border border-slate-200/80 rounded-2xl p-5 sm:p-8 shadow-sm overflow-x-auto">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 text-[10px] text-slate-600">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1 font-semibold">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-emerald-600/40 text-emerald-800 font-bold">
                <Link2 className="w-2.5 h-2.5" /> Perfil
              </span>
              Ancestral cadastrado no acervo (clique para abrir)
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[#0f3b75] font-bold">
                <ExternalLink className="w-2.5 h-2.5" /> Ficha
              </span>
              Ancestral histórico (clique para explorar ficha e descendentes)
            </span>
            <span className="inline-flex items-center gap-1 font-medium">
              <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 border border-dashed border-slate-400 inline-block" /> Não informado
            </span>
          </div>
        </div>
        <div className="min-w-[1060px] space-y-6">
          {/* CABEÇALHO DAS 4 GERAÇÕES + EXEMPLAR */}
          <div className="grid grid-cols-5 gap-6 pb-3 border-b border-slate-300">
            <div className="bg-white rounded-lg py-1.5 text-center shadow-xs border border-slate-200">
              <span className="block text-[9px] font-extrabold text-[#D4AF37] uppercase tracking-wider">ANIMAL</span>
              <span className="block text-[11px] font-bold text-[#0f3b75] uppercase">EXEMPLAR</span>
            </div>
            <div className="bg-white rounded-lg py-1.5 text-center shadow-xs border border-slate-200">
              <span className="block text-[9px] font-extrabold text-[#D4AF37] uppercase tracking-wider">1ª GERAÇÃO</span>
              <span className="block text-[11px] font-bold text-[#0f3b75] uppercase">PAIS</span>
            </div>
            <div className="bg-white rounded-lg py-1.5 text-center shadow-xs border border-slate-200">
              <span className="block text-[9px] font-extrabold text-[#D4AF37] uppercase tracking-wider">2ª GERAÇÃO</span>
              <span className="block text-[11px] font-bold text-[#0f3b75] uppercase">AVÓS</span>
            </div>
            <div className="bg-white rounded-lg py-1.5 text-center shadow-xs border border-slate-200">
              <span className="block text-[9px] font-extrabold text-[#D4AF37] uppercase tracking-wider">3ª GERAÇÃO</span>
              <span className="block text-[11px] font-bold text-[#0f3b75] uppercase">BISAVÓS</span>
            </div>
            <div className="bg-white rounded-lg py-1.5 text-center shadow-xs border border-slate-200">
              <span className="block text-[9px] font-extrabold text-[#D4AF37] uppercase tracking-wider">4ª GERAÇÃO</span>
              <span className="block text-[11px] font-bold text-[#0f3b75] uppercase">TRISAVÓS</span>
            </div>
          </div>

          {/* CORPO DA ÁRVORE COM AS 5 COLUNAS */}
          <div className="flex items-stretch gap-6">
            {/* Coluna 1: ANIMAL (EXEMPLAR) */}
            <div className="w-44 sm:w-48 flex flex-col justify-center items-center shrink-0">
              <div className="w-full p-1 rounded-lg border-2 border-[#D4AF37] bg-amber-500/10">
                <div className="text-center mb-1">
                  <span className="bg-[#D4AF37] text-[#0B1B3D] text-[8px] font-extrabold px-1.5 py-0.5 rounded">
                    EXEMPLAR
                  </span>
                </div>
                <PedigreeCard
                  name={animalName}
                  rgd={animalRgd}
                  sex={animalSex?.toUpperCase().includes("F") ? "F" : "M"}
                  fallbackLabel="EXEMPLAR"
                  isSubject
                />
              </div>
            </div>

            {/* RAMOS GENÉTICOS (1ª, 2ª, 3ª e 4ª GERAÇÕES DE ASCENDÊNCIA) */}
            <div className="flex-1 space-y-6">
              {/* ================= RAMO PATERNO ================= */}
              <div className="flex items-stretch gap-6 sm:gap-8">
                {/* Coluna 2: PAI (1ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-center shrink-0">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
                    PAI
                  </span>
                  <PedigreeCard
                    name={fatherName}
                    rgd={fatherRgd}
                    sex="M"
                    fallbackLabel="PAI NÃO INFORMADO"
                    linkedAnimalId={getLinkedId("father", genealogy?.fatherId)}
                    slot="father"
                    childAnimalId={animalId}
                  />
                </div>

                {/* Coluna 3: AVÓS PATERNO (2ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-around py-2 shrink-0">
                  <PedigreeCard
                    name={patGfName}
                    rgd={patGfRgd}
                    sex="M"
                    fallbackLabel="AVÔ PATERNO"
                    linkedAnimalId={getLinkedId("paternalGrandfather", genealogy?.paternalGrandfatherId)}
                    slot="paternalGrandfather"
                    childAnimalId={animalId}
                  />
                  <PedigreeCard
                    name={patGmName}
                    rgd={patGmRgd}
                    sex="F"
                    fallbackLabel="AVÓ PATERNA"
                    linkedAnimalId={getLinkedId("paternalGrandmother", genealogy?.paternalGrandmotherId)}
                    slot="paternalGrandmother"
                    childAnimalId={animalId}
                  />
                </div>

                {/* Coluna 4: BISAVÓS PATERNO (3ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-around gap-4 shrink-0">
                  {/* Pais do Avô Paterno */}
                  <div className="space-y-3">
                    <PedigreeCard
                      name={patGgf1Name}
                      rgd={patGgf1Rgd}
                      sex="M"
                      fallbackLabel="BISAVÔ PATERNO (PAI)"
                      linkedAnimalId={getLinkedId("paternalGGF1")}
                      slot="paternalGGF1"
                      childAnimalId={animalId}
                    />
                    <PedigreeCard
                      name={patGgm1Name}
                      rgd={patGgm1Rgd}
                      sex="F"
                      fallbackLabel="BISAVÓ PATERNA (PAI)"
                      linkedAnimalId={getLinkedId("paternalGGM1")}
                      slot="paternalGGM1"
                      childAnimalId={animalId}
                    />
                  </div>

                  {/* Pais da Avó Paterna */}
                  <div className="space-y-3">
                    <PedigreeCard
                      name={patGgf2Name}
                      rgd={patGgf2Rgd}
                      sex="M"
                      fallbackLabel="BISAVÔ PATERNO (MÃE)"
                      linkedAnimalId={getLinkedId("paternalGGF2")}
                      slot="paternalGGF2"
                      childAnimalId={animalId}
                    />
                    <PedigreeCard
                      name={patGgm2Name}
                      rgd={patGgm2Rgd}
                      sex="F"
                      fallbackLabel="BISAVÓ PATERNA (MÃE)"
                      linkedAnimalId={getLinkedId("paternalGGM2")}
                      slot="paternalGGM2"
                      childAnimalId={animalId}
                    />
                  </div>
                </div>

                {/* Coluna 5: TRISAVÓS PATERNO (4ª GERAÇÃO) */}
                <div className="w-40 sm:w-44 flex flex-col justify-between gap-2 shrink-0">
                  {patFourthGenPairs.map((pair, idx) => (
                    <div key={idx} className="space-y-1">
                      {pair.map((ancestor, pIdx) => (
                        <PedigreeCard
                          key={pIdx}
                          name={ancestor.name}
                          rgd={ancestor.rgd}
                          sex={ancestor.sex}
                          fallbackLabel={ancestor.fallback}
                          linkedAnimalId={getLinkedId(ancestor.slot)}
                          slot={ancestor.slot}
                          childAnimalId={animalId}
                          compact
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>

              {/* ================= LINHA DIVISÓRIA CENTRAL ================= */}
              <div className="border-t border-slate-300 my-6" />

              {/* ================= RAMO MATERNO ================= */}
              <div className="flex items-stretch gap-6 sm:gap-8">
                {/* Coluna 2: MÃE (1ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-center shrink-0">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5 block">
                    MÃE
                  </span>
                  <PedigreeCard
                    name={motherName}
                    rgd={motherRgd}
                    sex="F"
                    fallbackLabel="MÃE NÃO INFORMADA"
                    linkedAnimalId={getLinkedId("mother", genealogy?.motherId)}
                    slot="mother"
                    childAnimalId={animalId}
                  />
                </div>

                {/* Coluna 3: AVÓS MATERNO (2ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-around py-2 shrink-0">
                  <PedigreeCard
                    name={matGfName}
                    rgd={matGfRgd}
                    sex="M"
                    fallbackLabel="AVÔ MATERNO"
                    linkedAnimalId={getLinkedId("maternalGrandfather", genealogy?.maternalGrandfatherId)}
                    slot="maternalGrandfather"
                    childAnimalId={animalId}
                  />
                  <PedigreeCard
                    name={matGmName}
                    rgd={matGmRgd}
                    sex="F"
                    fallbackLabel="AVÓ MATERNA"
                    linkedAnimalId={getLinkedId("maternalGrandmother", genealogy?.maternalGrandmotherId)}
                    slot="maternalGrandmother"
                    childAnimalId={animalId}
                  />
                </div>

                {/* Coluna 4: BISAVÓS MATERNO (3ª GERAÇÃO) */}
                <div className="w-44 sm:w-48 flex flex-col justify-around gap-4 shrink-0">
                  {/* Pais do Avô Materno */}
                  <div className="space-y-3">
                    <PedigreeCard
                      name={matGgf1Name}
                      rgd={matGgf1Rgd}
                      sex="M"
                      fallbackLabel="BISAVÔ MATERNO (PAI)"
                      linkedAnimalId={getLinkedId("maternalGGF1")}
                      slot="maternalGGF1"
                      childAnimalId={animalId}
                    />
                    <PedigreeCard
                      name={matGgm1Name}
                      rgd={matGgm1Rgd}
                      sex="F"
                      fallbackLabel="BISAVÓ MATERNA (PAI)"
                      linkedAnimalId={getLinkedId("maternalGGM1")}
                      slot="maternalGGM1"
                      childAnimalId={animalId}
                    />
                  </div>

                  {/* Pais da Avó Materna */}
                  <div className="space-y-3">
                    <PedigreeCard
                      name={matGgf2Name}
                      rgd={matGgf2Rgd}
                      sex="M"
                      fallbackLabel="BISAVÔ MATERNO (MÃE)"
                      linkedAnimalId={getLinkedId("maternalGGF2")}
                      slot="maternalGGF2"
                      childAnimalId={animalId}
                    />
                    <PedigreeCard
                      name={matGgm2Name}
                      rgd={matGgm2Rgd}
                      sex="F"
                      fallbackLabel="BISAVÓ MATERNA (MÃE)"
                      linkedAnimalId={getLinkedId("maternalGGM2")}
                      slot="maternalGGM2"
                      childAnimalId={animalId}
                    />
                  </div>
                </div>

                {/* Coluna 5: TRISAVÓS MATERNO (4ª GERAÇÃO) */}
                <div className="w-40 sm:w-44 flex flex-col justify-between gap-2 shrink-0">
                  {matFourthGenPairs.map((pair, idx) => (
                    <div key={idx} className="space-y-1">
                      {pair.map((ancestor, pIdx) => (
                        <PedigreeCard
                          key={pIdx}
                          name={ancestor.name}
                          rgd={ancestor.rgd}
                          sex={ancestor.sex}
                          fallbackLabel={ancestor.fallback}
                          linkedAnimalId={getLinkedId(ancestor.slot)}
                          slot={ancestor.slot}
                          childAnimalId={animalId}
                          compact
                        />
                      ))}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
