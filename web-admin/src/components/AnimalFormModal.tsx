"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import "react-quill-new/dist/quill.snow.css";

const ReactQuill = dynamic(() => import("react-quill-new"), { ssr: false });

import {
  X,
  Plus,
  Trash2,
  AlertCircle,
  Dna,
  Ruler,
  Trophy,
  FileText,
  Camera,
  Info,
  Star,
  RefreshCw,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { ImageDropzone } from "@/components/ImageDropzone";
import { ABCZGenealogyPanel } from "@/components/ABCZGenealogyPanel";
import { ABCZAncestry } from "@/components/ABCZAncestry";
import { AnimalAutocompleteInput, type AnimalAncestorResult } from "@/components/AnimalAutocompleteInput";
import { type AncestorRole, type GenealogyCandidate, genealogyFieldSources, mergeGenealogy, readABCZSnapshot, readPedigree } from "@/lib/genealogy/genealogy-provider";
import {
  type AncestorLinks,
  type AncestorSlotKey,
  type GenealogyConflict,
  getSubtreeSlotMapping,
  SLOT_DESCRIPTORS,
} from "@/lib/genealogy/smart-genealogy";

const SLOT_DESCRIPTOR_MAP = new Map(SLOT_DESCRIPTORS.map((d) => [d.key, d]));

function normalizeComparableText(val: string | null | undefined): string {
  if (!val) return "";
  return val
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, " ");
}

function readSlotFromAncestorResult(
  animal: AnimalAncestorResult,
  sourceSlot: AncestorSlotKey
): { name: string; rgd: string; animalId: string | null } {
  const meta = animal.resolvedTree?.ancestorMeta?.[sourceSlot];
  if (meta) {
    return {
      name: meta.name || "",
      rgd: meta.rgd || "",
      animalId: meta.animalId || null,
    };
  }
  const desc = SLOT_DESCRIPTOR_MAP.get(sourceSlot);
  if (!desc) return { name: "", rgd: "", animalId: null };

  const links = (animal.pedigree?.ancestorLinks as Record<string, unknown> | undefined) || {};
  const abczGen = animal.pedigree?.abcz?.genealogy;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let abczNode: any = abczGen?.[desc.abczPath[0]];
  for (let i = 1; i < desc.abczPath.length; i++) {
    abczNode = abczNode?.[desc.abczPath[i]];
  }

  let name = "";
  let rgd = "";
  let animalId = typeof links[sourceSlot] === "string" && links[sourceSlot] ? (links[sourceSlot] as string) : null;

  if (desc.generation === 1 || desc.generation === 2) {
    const g = animal.genealogy as Record<string, string | null | undefined> | null | undefined;
    name = (g?.[`${sourceSlot}Name`] || abczNode?.name || "").trim();
    rgd = (g?.[`${sourceSlot}Rgd`] || abczNode?.rgd || "").trim();
    const colId = g?.[`${sourceSlot}Id`];
    if (!animalId && typeof colId === "string" && colId) animalId = colId;
  } else if (desc.generation === 3) {
    const ggp = (animal.pedigree?.greatGrandparents as Record<string, string | undefined> | undefined) || {};
    name = (ggp[`${sourceSlot}Name`] || abczNode?.name || "").trim();
    rgd = (ggp[`${sourceSlot}Rgd`] || abczNode?.rgd || "").trim();
  } else {
    const gggp =
      ((animal.pedigree?.greatGreatGrandparents || animal.pedigree?.fourthGeneration) as
        | Record<string, string | undefined>
        | undefined) || {};
    name = (gggp[`${sourceSlot}Name`] || abczNode?.name || "").trim();
    rgd = (gggp[`${sourceSlot}Rgd`] || abczNode?.rgd || "").trim();
  }

  return { name, rgd, animalId };
}

interface AwardFormItem {
  id?: string;
  title: string;
  event: string;
  location: string;
  year: string;
  description: string;
  sortOrder: number;
}

interface ImageFormItem {
  id?: string;
  url: string;
  caption: string;
  isMain: boolean;
  sortOrder: number;
}

export interface GreatGrandparentsFormData {
  paternalGGF1Name: string;
  paternalGGF1Rgd: string;
  paternalGGM1Name: string;
  paternalGGM1Rgd: string;
  paternalGGF2Name: string;
  paternalGGF2Rgd: string;
  paternalGGM2Name: string;
  paternalGGM2Rgd: string;
  maternalGGF1Name: string;
  maternalGGF1Rgd: string;
  maternalGGM1Name: string;
  maternalGGM1Rgd: string;
  maternalGGF2Name: string;
  maternalGGF2Rgd: string;
  maternalGGM2Name: string;
  maternalGGM2Rgd: string;
}

const emptyGreatGrandparents: GreatGrandparentsFormData = {
  paternalGGF1Name: "",
  paternalGGF1Rgd: "",
  paternalGGM1Name: "",
  paternalGGM1Rgd: "",
  paternalGGF2Name: "",
  paternalGGF2Rgd: "",
  paternalGGM2Name: "",
  paternalGGM2Rgd: "",
  maternalGGF1Name: "",
  maternalGGF1Rgd: "",
  maternalGGM1Name: "",
  maternalGGM1Rgd: "",
  maternalGGF2Name: "",
  maternalGGF2Rgd: "",
  maternalGGM2Name: "",
  maternalGGM2Rgd: "",
};

export interface GreatGreatGrandparentsFormData {
  paternalGGGF1Name: string;
  paternalGGGF1Rgd: string;
  paternalGGGM1Name: string;
  paternalGGGM1Rgd: string;
  paternalGGGF2Name: string;
  paternalGGGF2Rgd: string;
  paternalGGGM2Name: string;
  paternalGGGM2Rgd: string;
  paternalGGGF3Name: string;
  paternalGGGF3Rgd: string;
  paternalGGGM3Name: string;
  paternalGGGM3Rgd: string;
  paternalGGGF4Name: string;
  paternalGGGF4Rgd: string;
  paternalGGGM4Name: string;
  paternalGGGM4Rgd: string;
  maternalGGGF1Name: string;
  maternalGGGF1Rgd: string;
  maternalGGGM1Name: string;
  maternalGGGM1Rgd: string;
  maternalGGGF2Name: string;
  maternalGGGF2Rgd: string;
  maternalGGGM2Name: string;
  maternalGGGM2Rgd: string;
  maternalGGGF3Name: string;
  maternalGGGF3Rgd: string;
  maternalGGGM3Name: string;
  maternalGGGM3Rgd: string;
  maternalGGGF4Name: string;
  maternalGGGF4Rgd: string;
  maternalGGGM4Name: string;
  maternalGGGM4Rgd: string;
}

const emptyGreatGreatGrandparents: GreatGreatGrandparentsFormData = {
  paternalGGGF1Name: "",
  paternalGGGF1Rgd: "",
  paternalGGGM1Name: "",
  paternalGGGM1Rgd: "",
  paternalGGGF2Name: "",
  paternalGGGF2Rgd: "",
  paternalGGGM2Name: "",
  paternalGGGM2Rgd: "",
  paternalGGGF3Name: "",
  paternalGGGF3Rgd: "",
  paternalGGGM3Name: "",
  paternalGGGM3Rgd: "",
  paternalGGGF4Name: "",
  paternalGGGF4Rgd: "",
  paternalGGGM4Name: "",
  paternalGGGM4Rgd: "",
  maternalGGGF1Name: "",
  maternalGGGF1Rgd: "",
  maternalGGGM1Name: "",
  maternalGGGM1Rgd: "",
  maternalGGGF2Name: "",
  maternalGGGF2Rgd: "",
  maternalGGGM2Name: "",
  maternalGGGM2Rgd: "",
  maternalGGGF3Name: "",
  maternalGGGF3Rgd: "",
  maternalGGGM3Name: "",
  maternalGGGM3Rgd: "",
  maternalGGGF4Name: "",
  maternalGGGF4Rgd: "",
  maternalGGGM4Name: "",
  maternalGGGM4Rgd: "",
};

function normalizeGreatGreatGrandparents(
  raw?: Partial<GreatGreatGrandparentsFormData> | null
): GreatGreatGrandparentsFormData {
  const next = { ...emptyGreatGreatGrandparents };
  if (!raw || typeof raw !== "object") return next;
  for (const key of Object.keys(emptyGreatGreatGrandparents) as Array<keyof GreatGreatGrandparentsFormData>) {
    next[key] = typeof raw[key] === "string" ? raw[key] : "";
  }
  return next;
}

type GggpPairConfig = {
  pairLabel: string;
  maleNameKey: keyof GreatGreatGrandparentsFormData;
  maleRgdKey: keyof GreatGreatGrandparentsFormData;
  maleTitle: string;
  femaleNameKey: keyof GreatGreatGrandparentsFormData;
  femaleRgdKey: keyof GreatGreatGrandparentsFormData;
  femaleTitle: string;
};

const PATERNAL_GGGP_PAIRS: GggpPairConfig[] = [
  {
    pairLabel: "Pais do Bisavô Pat. 1",
    maleNameKey: "paternalGGGF1Name",
    maleRgdKey: "paternalGGGF1Rgd",
    maleTitle: "Trisavô (Pai do Bisavô P. 1)",
    femaleNameKey: "paternalGGGM1Name",
    femaleRgdKey: "paternalGGGM1Rgd",
    femaleTitle: "Trisavó (Mãe do Bisavô P. 1)",
  },
  {
    pairLabel: "Pais da Bisavó Pat. 1",
    maleNameKey: "paternalGGGF2Name",
    maleRgdKey: "paternalGGGF2Rgd",
    maleTitle: "Trisavô (Pai da Bisavó P. 1)",
    femaleNameKey: "paternalGGGM2Name",
    femaleRgdKey: "paternalGGGM2Rgd",
    femaleTitle: "Trisavó (Mãe da Bisavó P. 1)",
  },
  {
    pairLabel: "Pais do Bisavô Pat. 2",
    maleNameKey: "paternalGGGF3Name",
    maleRgdKey: "paternalGGGF3Rgd",
    maleTitle: "Trisavô (Pai do Bisavô P. 2)",
    femaleNameKey: "paternalGGGM3Name",
    femaleRgdKey: "paternalGGGM3Rgd",
    femaleTitle: "Trisavó (Mãe do Bisavô P. 2)",
  },
  {
    pairLabel: "Pais da Bisavó Pat. 2",
    maleNameKey: "paternalGGGF4Name",
    maleRgdKey: "paternalGGGF4Rgd",
    maleTitle: "Trisavô (Pai da Bisavó P. 2)",
    femaleNameKey: "paternalGGGM4Name",
    femaleRgdKey: "paternalGGGM4Rgd",
    femaleTitle: "Trisavó (Mãe da Bisavó P. 2)",
  },
];

const MATERNAL_GGGP_PAIRS: GggpPairConfig[] = [
  {
    pairLabel: "Pais do Bisavô Mat. 1",
    maleNameKey: "maternalGGGF1Name",
    maleRgdKey: "maternalGGGF1Rgd",
    maleTitle: "Trisavô (Pai do Bisavô M. 1)",
    femaleNameKey: "maternalGGGM1Name",
    femaleRgdKey: "maternalGGGM1Rgd",
    femaleTitle: "Trisavó (Mãe do Bisavô M. 1)",
  },
  {
    pairLabel: "Pais da Bisavó Mat. 1",
    maleNameKey: "maternalGGGF2Name",
    maleRgdKey: "maternalGGGF2Rgd",
    maleTitle: "Trisavô (Pai da Bisavó M. 1)",
    femaleNameKey: "maternalGGGM2Name",
    femaleRgdKey: "maternalGGGM2Rgd",
    femaleTitle: "Trisavó (Mãe da Bisavó M. 1)",
  },
  {
    pairLabel: "Pais do Bisavô Mat. 2",
    maleNameKey: "maternalGGGF3Name",
    maleRgdKey: "maternalGGGF3Rgd",
    maleTitle: "Trisavô (Pai do Bisavô M. 2)",
    femaleNameKey: "maternalGGGM3Name",
    femaleRgdKey: "maternalGGGM3Rgd",
    femaleTitle: "Trisavó (Mãe do Bisavô M. 2)",
  },
  {
    pairLabel: "Pais da Bisavó Mat. 2",
    maleNameKey: "maternalGGGF4Name",
    maleRgdKey: "maternalGGGF4Rgd",
    maleTitle: "Trisavô (Pai da Bisavó M. 2)",
    femaleNameKey: "maternalGGGM4Name",
    femaleRgdKey: "maternalGGGM4Rgd",
    femaleTitle: "Trisavó (Mãe da Bisavó M. 2)",
  },
];

function GreatGreatGrandparentsBranchSection({
  title,
  titleColorClass,
  pairs,
  values,
  onChange,
  variant = "main",
}: {
  title: string;
  titleColorClass: string;
  pairs: GggpPairConfig[];
  values: GreatGreatGrandparentsFormData;
  onChange: (updater: (prev: GreatGreatGrandparentsFormData) => GreatGreatGrandparentsFormData) => void;
  variant?: "main" | "newOption";
}) {
  const outerBg = variant === "main" ? "bg-[#0B1B3D]/50 p-3.5" : "bg-[#07132D] p-3";
  const cardBg = variant === "main" ? "bg-[#07132D] p-2.5 rounded-lg border border-[#162B5B]" : "bg-[#0B1B3D]/60 p-2 rounded-lg border border-[#162B5B]/80";
  const inputBg = variant === "main" ? "bg-[#0B1B3D]" : "bg-[#07132D]";

  return (
    <div className={`space-y-3 ${outerBg} rounded-xl border border-[#162B5B]`}>
      <span className={`${variant === "main" ? "text-[11px]" : "text-[10px]"} font-bold ${titleColorClass} uppercase tracking-wider block`}>
        {title}
      </span>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {pairs.map((pair) => (
          <div key={pair.pairLabel} className={`${cardBg} space-y-2.5`}>
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wide block border-b border-[#162B5B]/70 pb-1">
              {pair.pairLabel}
            </span>

            <div className="space-y-1">
              <span className="text-[10px] font-bold text-blue-400 uppercase block">{pair.maleTitle}</span>
              <input
                type="text"
                value={values[pair.maleNameKey]}
                onChange={(e) => onChange((prev) => ({ ...prev, [pair.maleNameKey]: e.target.value }))}
                placeholder="Nome"
                className={`w-full ${inputBg} border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]`}
              />
              <input
                type="text"
                value={values[pair.maleRgdKey]}
                onChange={(e) => onChange((prev) => ({ ...prev, [pair.maleRgdKey]: e.target.value }))}
                placeholder="RGD"
                className={`w-full ${inputBg} border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]`}
              />
            </div>

            <div className="space-y-1 pt-1 border-t border-[#162B5B]/40">
              <span className="text-[10px] font-bold text-rose-400 uppercase block">{pair.femaleTitle}</span>
              <input
                type="text"
                value={values[pair.femaleNameKey]}
                onChange={(e) => onChange((prev) => ({ ...prev, [pair.femaleNameKey]: e.target.value }))}
                placeholder="Nome"
                className={`w-full ${inputBg} border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]`}
              />
              <input
                type="text"
                value={values[pair.femaleRgdKey]}
                onChange={(e) => onChange((prev) => ({ ...prev, [pair.femaleRgdKey]: e.target.value }))}
                placeholder="RGD"
                className={`w-full ${inputBg} border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]`}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface GenealogyFormData {
  fatherName: string;
  fatherRgd: string;
  motherName: string;
  motherRgd: string;
  paternalGrandfatherName: string;
  paternalGrandfatherRgd: string;
  paternalGrandmotherName: string;
  paternalGrandmotherRgd: string;
  maternalGrandfatherName: string;
  maternalGrandfatherRgd: string;
  maternalGrandmotherName: string;
  maternalGrandmotherRgd: string;
  source: string;
}

interface MeasurementsFormData {
  frontHeightCm: string;
  rearHeightCm: string;
  bodyLengthCm: string;
  chestCircumferenceCm: string;
  rumpLengthCm: string;
  rumpWidthCm: string;
  scrotalCircumferenceCm: string;
  maxWeightKg: string;
}

interface AnimalFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  initialData?: any | null;
}

type FormTab = "principal" | "fotos" | "genealogia" | "medidas" | "premiacoes" | "comentario";

export function AnimalFormModal({
  isOpen,
  onClose,
  onSuccess,
  initialData,
}: AnimalFormModalProps) {
  const isEditing = Boolean(initialData?.id);
  const [activeTab, setActiveTab] = useState<FormTab>("principal");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Estados dos Campos
  const [name, setName] = useState("");
  const [alternativeName, setAlternativeName] = useState("");
  const [rgd, setRgd] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [lineage, setLineage] = useState("");
  const [category, setCategory] = useState("Touros");
  const [sex, setSex] = useState("Macho");
  const [imageUrl, setImageUrl] = useState("");
  const [technicalComment, setTechnicalComment] = useState("");
  const [historicalInfo, setHistoricalInfo] = useState("");

  // Fotos
  const [images, setImages] = useState<ImageFormItem[]>([]);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [newImageCaption, setNewImageCaption] = useState("");

  // Genealogia
  const [genealogy, setGenealogy] = useState<GenealogyFormData>({
    fatherName: "",
    fatherRgd: "",
    motherName: "",
    motherRgd: "",
    paternalGrandfatherName: "",
    paternalGrandfatherRgd: "",
    paternalGrandmotherName: "",
    paternalGrandmotherRgd: "",
    maternalGrandfatherName: "",
    maternalGrandfatherRgd: "",
    maternalGrandmotherName: "",
    maternalGrandmotherRgd: "",
    source: "manual",
  });

  const [greatGrandparents, setGreatGrandparents] = useState<GreatGrandparentsFormData>(emptyGreatGrandparents);
  const [greatGreatGrandparents, setGreatGreatGrandparents] = useState<GreatGreatGrandparentsFormData>(emptyGreatGreatGrandparents);
  const [ancestorLinks, setAncestorLinks] = useState<AncestorLinks>({});
  const [pendingConflicts, setPendingConflicts] = useState<GenealogyConflict[]>([]);

  // Nova Opção (Pai Biológico independente)
  const [isNewOption, setIsNewOption] = useState(false);
  const [newOptionNotes, setNewOptionNotes] = useState("");
  const [newOptionGenealogy, setNewOptionGenealogy] = useState<GenealogyFormData>({
    fatherName: "",
    fatherRgd: "",
    motherName: "",
    motherRgd: "",
    paternalGrandfatherName: "",
    paternalGrandfatherRgd: "",
    paternalGrandmotherName: "",
    paternalGrandmotherRgd: "",
    maternalGrandfatherName: "",
    maternalGrandfatherRgd: "",
    maternalGrandmotherName: "",
    maternalGrandmotherRgd: "",
    source: "nova-opcao",
  });
  const [newOptionGreatGrandparents, setNewOptionGreatGrandparents] = useState<GreatGrandparentsFormData>(emptyGreatGrandparents);
  const [newOptionGreatGreatGrandparents, setNewOptionGreatGreatGrandparents] = useState<GreatGreatGrandparentsFormData>(emptyGreatGreatGrandparents);

  const [abczImport, setAbczImport] = useState<GenealogyCandidate | null>(null);

  // Validação de unicidade de RGD e Autocomplete inteligente
  const [rgdConflict, setRgdConflict] = useState<{
    id: string;
    name: string;
    alternativeName?: string | null;
    rgd: string;
  } | null>(null);
  const [isValidatingRgd, setIsValidatingRgd] = useState(false);
  const [autoFilledNotice, setAutoFilledNotice] = useState<string | null>(null);

  // Medidas Corporais
  const [measurements, setMeasurements] = useState<MeasurementsFormData>({
    frontHeightCm: "",
    rearHeightCm: "",
    bodyLengthCm: "",
    chestCircumferenceCm: "",
    rumpLengthCm: "",
    rumpWidthCm: "",
    scrotalCircumferenceCm: "",
    maxWeightKg: "",
  });

  // Premiações (caixa de texto única em tópicos)
  const [awardsText, setAwardsText] = useState("");

  // Inicializa dados para edição ou limpa para novo
  useEffect(() => {
    if (!isOpen) return;

    if (initialData) {
      setName(initialData.name || "");
      setAlternativeName(initialData.alternativeName || "");
      setRgd(initialData.rgd || "");
      setBirthDate(initialData.birthDate || "");
      setLineage(initialData.lineage || "");
      setCategory(initialData.category || "Touros");
      setSex(initialData.sex || "Macho");
      setImageUrl(initialData.imageUrl || "");
      setTechnicalComment(initialData.technicalComment || "");
      setHistoricalInfo(initialData.historicalInfo || "");

      // Medidas
      if (initialData.measurements) {
        const m = initialData.measurements;
        setMeasurements({
          frontHeightCm: m.frontHeightCm !== null && m.frontHeightCm !== undefined ? String(m.frontHeightCm) : "",
          rearHeightCm: m.rearHeightCm !== null && m.rearHeightCm !== undefined ? String(m.rearHeightCm) : "",
          bodyLengthCm: m.bodyLengthCm !== null && m.bodyLengthCm !== undefined ? String(m.bodyLengthCm) : "",
          chestCircumferenceCm: m.chestCircumferenceCm !== null && m.chestCircumferenceCm !== undefined ? String(m.chestCircumferenceCm) : "",
          rumpLengthCm: m.rumpLengthCm !== null && m.rumpLengthCm !== undefined ? String(m.rumpLengthCm) : "",
          rumpWidthCm: m.rumpWidthCm !== null && m.rumpWidthCm !== undefined ? String(m.rumpWidthCm) : "",
          scrotalCircumferenceCm: m.scrotalCircumferenceCm !== null && m.scrotalCircumferenceCm !== undefined ? String(m.scrotalCircumferenceCm) : "",
          maxWeightKg: m.maxWeightKg !== null && m.maxWeightKg !== undefined ? String(m.maxWeightKg) : "",
        });
      } else {
        setMeasurements({
          frontHeightCm: "",
          rearHeightCm: "",
          bodyLengthCm: "",
          chestCircumferenceCm: "",
          rumpLengthCm: "",
          rumpWidthCm: "",
          scrotalCircumferenceCm: "",
          maxWeightKg: "",
        });
      }

      // Premiações em tópicos
      if (Array.isArray(initialData.awards) && initialData.awards.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const text = initialData.awards
          .map((a: any) => (a.title || a.description || "").trim())
          .filter(Boolean)
          .join("\n");
        setAwardsText(text);
      } else {
        setAwardsText("");
      }

      // Fotos
      if (Array.isArray(initialData.images) && initialData.images.length > 0) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        setImages(initialData.images.map((img: any, idx: number) => ({
          id: img.id,
          url: img.url,
          caption: img.caption || "",
          isMain: Boolean(img.isMain || idx === 0),
          sortOrder: img.sortOrder ?? idx + 1,
        })));
      } else if (Array.isArray(initialData.gallery) && initialData.gallery.length > 0) {
        setImages(
          initialData.gallery.map((url: string, idx: number) => ({
            url,
            caption: "",
            isMain: idx === 0,
            sortOrder: idx + 1,
          }))
        );
      } else if (initialData.imageUrl) {
        setImages([
          {
            url: initialData.imageUrl,
            caption: "Foto principal",
            isMain: true,
            sortOrder: 1,
          },
        ]);
      } else {
        setImages([]);
      }

      // Genealogia
      if (initialData.genealogy) {
        const g = initialData.genealogy;
        setGenealogy({
          fatherName: g.fatherName || "",
          fatherRgd: g.fatherRgd || "",
          motherName: g.motherName || "",
          motherRgd: g.motherRgd || "",
          paternalGrandfatherName: g.paternalGrandfatherName || "",
          paternalGrandfatherRgd: g.paternalGrandfatherRgd || "",
          paternalGrandmotherName: g.paternalGrandmotherName || "",
          paternalGrandmotherRgd: g.paternalGrandmotherRgd || "",
          maternalGrandfatherName: g.maternalGrandfatherName || "",
          maternalGrandfatherRgd: g.maternalGrandfatherRgd || "",
          maternalGrandmotherName: g.maternalGrandmotherName || "",
          maternalGrandmotherRgd: g.maternalGrandmotherRgd || "",
          source: g.source || "manual",
        });
      } else {
        setGenealogy({
          fatherName: "",
          fatherRgd: "",
          motherName: "",
          motherRgd: "",
          paternalGrandfatherName: "",
          paternalGrandfatherRgd: "",
          paternalGrandmotherName: "",
          paternalGrandmotherRgd: "",
          maternalGrandfatherName: "",
          maternalGrandfatherRgd: "",
          maternalGrandmotherName: "",
          maternalGrandmotherRgd: "",
          source: "manual",
        });
      }

      // 8 Bisavós
      const ped = readPedigree(initialData.pedigree);
      const ggp = (ped.greatGrandparents as Partial<GreatGrandparentsFormData>) || {};
      setGreatGrandparents({
        paternalGGF1Name: ggp.paternalGGF1Name || "",
        paternalGGF1Rgd: ggp.paternalGGF1Rgd || "",
        paternalGGM1Name: ggp.paternalGGM1Name || "",
        paternalGGM1Rgd: ggp.paternalGGM1Rgd || "",
        paternalGGF2Name: ggp.paternalGGF2Name || "",
        paternalGGF2Rgd: ggp.paternalGGF2Rgd || "",
        paternalGGM2Name: ggp.paternalGGM2Name || "",
        paternalGGM2Rgd: ggp.paternalGGM2Rgd || "",
        maternalGGF1Name: ggp.maternalGGF1Name || "",
        maternalGGF1Rgd: ggp.maternalGGF1Rgd || "",
        maternalGGM1Name: ggp.maternalGGM1Name || "",
        maternalGGM1Rgd: ggp.maternalGGM1Rgd || "",
        maternalGGF2Name: ggp.maternalGGF2Name || "",
        maternalGGF2Rgd: ggp.maternalGGF2Rgd || "",
        maternalGGM2Name: ggp.maternalGGM2Name || "",
        maternalGGM2Rgd: ggp.maternalGGM2Rgd || "",
      });

      // 16 Trisavós (4ª Geração)
      setGreatGreatGrandparents(
        normalizeGreatGreatGrandparents(
          (ped.greatGreatGrandparents || ped.fourthGeneration) as Partial<GreatGreatGrandparentsFormData>
        )
      );

      // Vínculos inteligentes (ancestorLinks + campos *Id da tabela AnimalGenealogy)
      const initialLinks: AncestorLinks = {};
      const rawPedLinks =
        ped.ancestorLinks && typeof ped.ancestorLinks === "object"
          ? (ped.ancestorLinks as Record<string, unknown>)
          : {};
      for (const desc of SLOT_DESCRIPTORS) {
        const val = rawPedLinks[desc.key];
        if (typeof val === "string" && val.trim()) {
          initialLinks[desc.key] = val.trim();
        }
      }
      if (initialData.genealogy) {
        const g = initialData.genealogy;
        if (typeof g.fatherId === "string" && g.fatherId) initialLinks.father = g.fatherId;
        if (typeof g.motherId === "string" && g.motherId) initialLinks.mother = g.motherId;
        if (typeof g.paternalGrandfatherId === "string" && g.paternalGrandfatherId) {
          initialLinks.paternalGrandfather = g.paternalGrandfatherId;
        }
        if (typeof g.paternalGrandmotherId === "string" && g.paternalGrandmotherId) {
          initialLinks.paternalGrandmother = g.paternalGrandmotherId;
        }
        if (typeof g.maternalGrandfatherId === "string" && g.maternalGrandfatherId) {
          initialLinks.maternalGrandfather = g.maternalGrandfatherId;
        }
        if (typeof g.maternalGrandmotherId === "string" && g.maternalGrandmotherId) {
          initialLinks.maternalGrandmother = g.maternalGrandmotherId;
        }
      }
      setAncestorLinks(initialLinks);
      setPendingConflicts(
        Array.isArray(ped.genealogyConflicts) ? (ped.genealogyConflicts as GenealogyConflict[]) : []
      );

      // Nova Opção
      const isNew = Boolean(ped.isNewOption);
      setIsNewOption(isNew);
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const newOpt = (ped.newOption as any) || {};
      setNewOptionNotes(newOpt.notes || "");
      setNewOptionGenealogy({
        fatherName: newOpt.fatherName || "",
        fatherRgd: newOpt.fatherRgd || "",
        motherName: newOpt.motherName || "",
        motherRgd: newOpt.motherRgd || "",
        paternalGrandfatherName: newOpt.paternalGrandfatherName || "",
        paternalGrandfatherRgd: newOpt.paternalGrandfatherRgd || "",
        paternalGrandmotherName: newOpt.paternalGrandmotherName || "",
        paternalGrandmotherRgd: newOpt.paternalGrandmotherRgd || "",
        maternalGrandfatherName: newOpt.maternalGrandfatherName || "",
        maternalGrandfatherRgd: newOpt.maternalGrandfatherRgd || "",
        maternalGrandmotherName: newOpt.maternalGrandmotherName || "",
        maternalGrandmotherRgd: newOpt.maternalGrandmotherRgd || "",
        source: "nova-opcao",
      });
      const newOptGgp = (newOpt.greatGrandparents as Partial<GreatGrandparentsFormData>) || {};
      setNewOptionGreatGrandparents({
        paternalGGF1Name: newOptGgp.paternalGGF1Name || "",
        paternalGGF1Rgd: newOptGgp.paternalGGF1Rgd || "",
        paternalGGM1Name: newOptGgp.paternalGGM1Name || "",
        paternalGGM1Rgd: newOptGgp.paternalGGM1Rgd || "",
        paternalGGF2Name: newOptGgp.paternalGGF2Name || "",
        paternalGGF2Rgd: newOptGgp.paternalGGF2Rgd || "",
        paternalGGM2Name: newOptGgp.paternalGGM2Name || "",
        paternalGGM2Rgd: newOptGgp.paternalGGM2Rgd || "",
        maternalGGF1Name: newOptGgp.maternalGGF1Name || "",
        maternalGGF1Rgd: newOptGgp.maternalGGF1Rgd || "",
        maternalGGM1Name: newOptGgp.maternalGGM1Name || "",
        maternalGGM1Rgd: newOptGgp.maternalGGM1Rgd || "",
        maternalGGF2Name: newOptGgp.maternalGGF2Name || "",
        maternalGGF2Rgd: newOptGgp.maternalGGF2Rgd || "",
        maternalGGM2Name: newOptGgp.maternalGGM2Name || "",
        maternalGGM2Rgd: newOptGgp.maternalGGM2Rgd || "",
      });
      setNewOptionGreatGreatGrandparents(
        normalizeGreatGreatGrandparents(newOpt.greatGreatGrandparents as Partial<GreatGreatGrandparentsFormData>)
      );
    } else {
      // Limpa formulário para criação
      setName("");
      setAlternativeName("");
      setRgd("");
      setBirthDate("");
      setLineage("");
      setCategory("Touros");
      setSex("Macho");
      setImageUrl("https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80");
      setTechnicalComment("");
      setHistoricalInfo("");
      setImages([]);
      setAwardsText("");
      setMeasurements({
        frontHeightCm: "",
        rearHeightCm: "",
        bodyLengthCm: "",
        chestCircumferenceCm: "",
        rumpLengthCm: "",
        rumpWidthCm: "",
        scrotalCircumferenceCm: "",
        maxWeightKg: "",
      });
      setGenealogy({
        fatherName: "",
        fatherRgd: "",
        motherName: "",
        motherRgd: "",
        paternalGrandfatherName: "",
        paternalGrandfatherRgd: "",
        paternalGrandmotherName: "",
        paternalGrandmotherRgd: "",
        maternalGrandfatherName: "",
        maternalGrandfatherRgd: "",
        maternalGrandmotherName: "",
        maternalGrandmotherRgd: "",
        source: "manual",
      });
      setGreatGrandparents(emptyGreatGrandparents);
      setGreatGreatGrandparents(emptyGreatGreatGrandparents);
      setAncestorLinks({});
      setPendingConflicts([]);
      setIsNewOption(false);
      setNewOptionNotes("");
      setNewOptionGenealogy({
        fatherName: "",
        fatherRgd: "",
        motherName: "",
        motherRgd: "",
        paternalGrandfatherName: "",
        paternalGrandfatherRgd: "",
        paternalGrandmotherName: "",
        paternalGrandmotherRgd: "",
        maternalGrandfatherName: "",
        maternalGrandfatherRgd: "",
        maternalGrandmotherName: "",
        maternalGrandmotherRgd: "",
        source: "nova-opcao",
      });
      setNewOptionGreatGrandparents(emptyGreatGrandparents);
      setNewOptionGreatGreatGrandparents(emptyGreatGreatGrandparents);
    }

    setActiveTab("principal");
    setErrorMsg(null);
    setAbczImport(null);
    setRgdConflict(null);
    setIsValidatingRgd(false);
    setAutoFilledNotice(null);
  }, [isOpen, initialData]);

  // Validação em tempo real de RGD duplicado com debounce de 250ms
  useEffect(() => {
    if (!isOpen) return;
    const trimmed = rgd.trim();
    if (!trimmed || trimmed.toUpperCase() === "ND") {
      setRgdConflict(null);
      setIsValidatingRgd(false);
      return;
    }

    setIsValidatingRgd(true);
    const timer = setTimeout(async () => {
      try {
        const excludeParam = initialData?.id ? `&excludeId=${encodeURIComponent(initialData.id)}` : "";
        const res = await fetch(`/api/animais/check-rgd?rgd=${encodeURIComponent(trimmed)}${excludeParam}`);
        if (res.ok) {
          const data = await res.json();
          if (!data.available && data.conflict) {
            setRgdConflict(data.conflict);
          } else {
            setRgdConflict(null);
          }
        }
      } catch (err) {
        console.error("Erro ao validar unicidade de RGD:", err);
      } finally {
        setIsValidatingRgd(false);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [rgd, isOpen, initialData?.id]);

  // Handlers inteligentes para vínculo por ID e propagação recursiva até a 4ª geração (Trisavós)
  const clearAncestorLink = (slot: AncestorSlotKey) => {
    setAncestorLinks((prev) => {
      if (!prev[slot]) return prev;
      const next = { ...prev };
      delete next[slot];
      return next;
    });
  };

  const applySlotDraft = (
    slot: AncestorSlotKey,
    slotName: string,
    slotRgd: string,
    animalId: string | null,
    gen: GenealogyFormData,
    ggp: GreatGrandparentsFormData,
    gggp: GreatGreatGrandparentsFormData,
    links: AncestorLinks
  ) => {
    const desc = SLOT_DESCRIPTOR_MAP.get(slot);
    if (desc?.generation === 1 || desc?.generation === 2) {
      (gen as unknown as Record<string, string>)[`${slot}Name`] = slotName;
      (gen as unknown as Record<string, string>)[`${slot}Rgd`] = slotRgd;
    } else if (desc?.generation === 3) {
      (ggp as unknown as Record<string, string>)[`${slot}Name`] = slotName;
      (ggp as unknown as Record<string, string>)[`${slot}Rgd`] = slotRgd;
    } else if (desc?.generation === 4) {
      (gggp as unknown as Record<string, string>)[`${slot}Name`] = slotName;
      (gggp as unknown as Record<string, string>)[`${slot}Rgd`] = slotRgd;
    }
    if (animalId) {
      links[slot] = animalId;
    } else {
      delete links[slot];
    }
  };

  const readSlotDraft = (
    slot: AncestorSlotKey,
    gen: GenealogyFormData,
    ggp: GreatGrandparentsFormData,
    gggp: GreatGreatGrandparentsFormData,
    links: AncestorLinks
  ) => {
    const desc = SLOT_DESCRIPTOR_MAP.get(slot);
    let slotName = "";
    let slotRgd = "";
    if (desc?.generation === 1 || desc?.generation === 2) {
      slotName = (gen as unknown as Record<string, string>)[`${slot}Name`] || "";
      slotRgd = (gen as unknown as Record<string, string>)[`${slot}Rgd`] || "";
    } else if (desc?.generation === 3) {
      slotName = (ggp as unknown as Record<string, string>)[`${slot}Name`] || "";
      slotRgd = (ggp as unknown as Record<string, string>)[`${slot}Rgd`] || "";
    } else if (desc?.generation === 4) {
      slotName = (gggp as unknown as Record<string, string>)[`${slot}Name`] || "";
      slotRgd = (gggp as unknown as Record<string, string>)[`${slot}Rgd`] || "";
    }
    return {
      name: slotName,
      rgd: slotRgd,
      animalId: links[slot] || null,
    };
  };

  const applySelectedAncestor = (targetSlot: AncestorSlotKey, animal: AnimalAncestorResult) => {
    const nextGen: GenealogyFormData = { ...genealogy };
    const nextGgp: GreatGrandparentsFormData = { ...greatGrandparents };
    const nextGggp: GreatGreatGrandparentsFormData = { ...greatGreatGrandparents };
    const nextLinks: AncestorLinks = { ...ancestorLinks };

    const curTarget = readSlotDraft(targetSlot, nextGen, nextGgp, nextGggp, nextLinks);
    const targetRgd =
      animal.rgd || (curTarget.animalId && curTarget.animalId !== animal.id ? "" : curTarget.rgd);
    applySlotDraft(targetSlot, animal.name, targetRgd, animal.id, nextGen, nextGgp, nextGggp, nextLinks);

    const subtreeMappings = getSubtreeSlotMapping(targetSlot);
    const detectedConflicts: GenealogyConflict[] = [];
    let filledCount = 0;

    for (const mapping of subtreeMappings) {
      const src = readSlotFromAncestorResult(animal, mapping.sourceSlotOnAncestor);
      if (!src.name && !src.rgd && !src.animalId) continue;

      const cur = readSlotDraft(mapping.destSlotOnSubject, nextGen, nextGgp, nextGggp, nextLinks);
      const normCurName = normalizeComparableText(cur.name);
      const normSrcName = normalizeComparableText(src.name);
      const normCurRgd = normalizeComparableText(cur.rgd);
      const normSrcRgd = normalizeComparableText(src.rgd);

      const isEmpty = !normCurName && !normCurRgd && !cur.animalId;
      if (isEmpty) {
        applySlotDraft(
          mapping.destSlotOnSubject,
          src.name,
          src.rgd,
          src.animalId,
          nextGen,
          nextGgp,
          nextGggp,
          nextLinks
        );
        filledCount += 1;
        continue;
      }

      const idsConflict = Boolean(cur.animalId && src.animalId && cur.animalId !== src.animalId);
      const namesConflict = Boolean(normCurName && normSrcName && normCurName !== normSrcName);
      const rgdsConflict = Boolean(normCurRgd && normSrcRgd && normCurRgd !== normSrcRgd);

      if (idsConflict || namesConflict || rgdsConflict) {
        detectedConflicts.push({
          slot: mapping.destSlotOnSubject,
          slotLabel: mapping.destLabel,
          localName: cur.name || null,
          localRgd: cur.rgd || null,
          localAnimalId: cur.animalId,
          linkedName: src.name || null,
          linkedRgd: src.rgd || null,
          linkedAnimalId: src.animalId,
          sourceAncestorName: animal.name,
        });
      } else {
        // Mesma identidade/texto: apenas enriquece vínculo/RGD faltante sem sobrescrever
        const enrichedName = cur.name || src.name;
        const enrichedRgd = cur.rgd || src.rgd;
        const enrichedId = cur.animalId || src.animalId;
        if (enrichedId && !cur.animalId) filledCount += 1;
        applySlotDraft(
          mapping.destSlotOnSubject,
          enrichedName,
          enrichedRgd,
          enrichedId,
          nextGen,
          nextGgp,
          nextGggp,
          nextLinks
        );
      }
    }

    setGenealogy(nextGen);
    setGreatGrandparents(nextGgp);
    setGreatGreatGrandparents(nextGggp);
    setAncestorLinks(nextLinks);

    // Atualiza conflitos pendentes (substituindo conflitos anteriores dos mesmos slots)
    const touchedSlots = new Set<AncestorSlotKey>([
      targetSlot,
      ...subtreeMappings.map((m) => m.destSlotOnSubject),
    ]);
    setPendingConflicts((prev) => [
      ...prev.filter((c) => !touchedSlots.has(c.slot)),
      ...detectedConflicts,
    ]);

    const targetLabel = SLOT_DESCRIPTOR_MAP.get(targetSlot)?.label || targetSlot;
    if (detectedConflicts.length > 0) {
      setAutoFilledNotice(
        `"${animal.name}" vinculado em ${targetLabel} (${filledCount} slot(s) preenchido(s) automaticamente; ${detectedConflicts.length} conflito(s) preservado(s) para sua revisão abaixo).`
      );
    } else {
      setAutoFilledNotice(
        `"${animal.name}" vinculado por ID em ${targetLabel} (${filledCount} ancestral(is) preenchido(s) automaticamente em cascata). Você pode editar qualquer campo livremente.`
      );
    }
  };

  const resolveConflict = (conflict: GenealogyConflict, acceptLinked: boolean) => {
    if (acceptLinked) {
      const nextGen: GenealogyFormData = { ...genealogy };
      const nextGgp: GreatGrandparentsFormData = { ...greatGrandparents };
      const nextGggp: GreatGreatGrandparentsFormData = { ...greatGreatGrandparents };
      const nextLinks: AncestorLinks = { ...ancestorLinks };
      applySlotDraft(
        conflict.slot,
        conflict.linkedName || "",
        conflict.linkedRgd || "",
        conflict.linkedAnimalId,
        nextGen,
        nextGgp,
        nextGggp,
        nextLinks
      );
      setGenealogy(nextGen);
      setGreatGrandparents(nextGgp);
      setGreatGreatGrandparents(nextGggp);
      setAncestorLinks(nextLinks);
    }
    setPendingConflicts((prev) => prev.filter((c) => c.slot !== conflict.slot));
  };

  const resolveAllConflicts = (acceptLinked: boolean) => {
    if (acceptLinked && pendingConflicts.length > 0) {
      const nextGen: GenealogyFormData = { ...genealogy };
      const nextGgp: GreatGrandparentsFormData = { ...greatGrandparents };
      const nextGggp: GreatGreatGrandparentsFormData = { ...greatGreatGrandparents };
      const nextLinks: AncestorLinks = { ...ancestorLinks };
      for (const c of pendingConflicts) {
        applySlotDraft(
          c.slot,
          c.linkedName || "",
          c.linkedRgd || "",
          c.linkedAnimalId,
          nextGen,
          nextGgp,
          nextGggp,
          nextLinks
        );
      }
      setGenealogy(nextGen);
      setGreatGrandparents(nextGgp);
      setGreatGreatGrandparents(nextGggp);
      setAncestorLinks(nextLinks);
    }
    setPendingConflicts([]);
  };

  if (!isOpen) return null;

  // Sanitizador de número (remove "cm", "kg", converte para int ou null)
  const parseMeasurementNumber = (val: string): number | null => {
    if (!val || typeof val !== "string") return null;
    const clean = val.replace(/[^0-9]/g, "");
    if (!clean) return null;
    const parsed = parseInt(clean, 10);
    return isNaN(parsed) ? null : parsed;
  };

  const applyAbczPreview = (candidate: GenealogyCandidate, replace: boolean) => {
    if (!name && candidate.genealogy.animal.name) setName(candidate.genealogy.animal.name);
    if (!rgd && candidate.genealogy.animal.rgd) setRgd(candidate.genealogy.animal.rgd);
    if (!birthDate && candidate.genealogy.animal.birthDate) setBirthDate(candidate.genealogy.animal.birthDate);
    if (!isEditing && candidate.genealogy.animal.sex) setSex(candidate.genealogy.animal.sex === "F" ? "Fêmea" : "Macho");
    setGenealogy(current => mergeGenealogy(current, candidate.genealogy, replace));
    setAbczImport(candidate);
    setActiveTab("genealogia");
  };

  const importedRecord = abczImport?.genealogy || readABCZSnapshot(initialData?.pedigree)?.genealogy;
  const fieldSources = importedRecord ? genealogyFieldSources(genealogy, importedRecord) : {};
  const ancestorOrigin = (role: AncestorRole) => `Nome: ${fieldSources[`${role}Name`] || (genealogy[`${role}Name`] ? "manual" : "sem informação")} · RGD: ${fieldSources[`${role}Rgd`] || (genealogy[`${role}Rgd`] ? "manual" : "sem informação")}`;

  // Galeria de fotos: adicionar foto
  const handleAddImage = () => {
    if (!newImageUrl.trim()) return;

    const newPhoto: ImageFormItem = {
      url: newImageUrl.trim(),
      caption: newImageCaption.trim() || "",
      isMain: images.length === 0,
      sortOrder: images.length + 1,
    };

    setImages((prev) => [...prev, newPhoto]);
    if (images.length === 0) {
      setImageUrl(newImageUrl.trim());
    }
    setNewImageUrl("");
    setNewImageCaption("");
  };

  // Galeria de fotos: remover foto
  const handleRemoveImage = (index: number) => {
    setImages((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      // Se removeu a principal e restam fotos, define a primeira como principal
      if (next.length > 0 && !next.some((p) => p.isMain)) {
        next[0].isMain = true;
        setImageUrl(next[0].url);
      }
      return next;
    });
  };

  // Galeria de fotos: definir como principal
  const handleSetMainImage = (index: number) => {
    setImages((prev) =>
      prev.map((img, idx) => ({
        ...img,
        isMain: idx === index,
      }))
    );
    if (images[index]) {
      setImageUrl(images[index].url);
    }
  };

  // Copiar genealogia ABCZ para Nova Opção como ponto de partida
  const copyGenealogyToNewOption = () => {
    setNewOptionGenealogy({
      fatherName: genealogy.fatherName,
      fatherRgd: genealogy.fatherRgd,
      motherName: genealogy.motherName,
      motherRgd: genealogy.motherRgd,
      paternalGrandfatherName: genealogy.paternalGrandfatherName,
      paternalGrandfatherRgd: genealogy.paternalGrandfatherRgd,
      paternalGrandmotherName: genealogy.paternalGrandmotherName,
      paternalGrandmotherRgd: genealogy.paternalGrandmotherRgd,
      maternalGrandfatherName: genealogy.maternalGrandfatherName,
      maternalGrandfatherRgd: genealogy.maternalGrandfatherRgd,
      maternalGrandmotherName: genealogy.maternalGrandmotherName,
      maternalGrandmotherRgd: genealogy.maternalGrandmotherRgd,
      source: "nova-opcao",
    });
    setNewOptionGreatGrandparents({ ...greatGrandparents });
    setNewOptionGreatGreatGrandparents({ ...greatGreatGrandparents });
  };

  // Submit Final
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    // Validação obrigatória
    if (!name.trim()) {
      setActiveTab("principal");
      setErrorMsg("O Nome do animal é obrigatório.");
      return;
    }

    // Bloqueio por RGD duplicado
    if (rgdConflict) {
      setActiveTab("principal");
      setErrorMsg(
        `O animal já foi cadastrado (${rgdConflict.name}${
          rgdConflict.alternativeName ? ` / ${rgdConflict.alternativeName}` : ""
        } - RGD: ${rgdConflict.rgd}). Por favor, digite um novo RGD.`
      );
      return;
    }

    setIsSubmitting(true);

    try {
      const cleanAncestorLinks: AncestorLinks = {};
      for (const [k, v] of Object.entries(ancestorLinks)) {
        if (typeof v === "string" && v.trim()) {
          cleanAncestorLinks[k as AncestorSlotKey] = v.trim();
        }
      }
      const cleanBasePedigree = { ...readPedigree(initialData?.pedigree) } as Record<string, unknown>;
      delete cleanBasePedigree.genealogyConflicts;

      const payload = {
        name: name.trim(),
        alternativeName: alternativeName.trim() || null,
        rgd: rgd.trim() || null,
        birthDate: birthDate.trim() || null,
        lineage: lineage.trim() || null,
        category: category.trim() || "Touros",
        sex,
        imageUrl: imageUrl.trim() || (images[0]?.url || "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80"),
        technicalComment: technicalComment.trim(),
        historicalInfo: historicalInfo.trim() || null,
        // Medidas sanitizadas
        measurements: {
          frontHeightCm: parseMeasurementNumber(measurements.frontHeightCm),
          rearHeightCm: parseMeasurementNumber(measurements.rearHeightCm),
          bodyLengthCm: parseMeasurementNumber(measurements.bodyLengthCm),
          chestCircumferenceCm: parseMeasurementNumber(measurements.chestCircumferenceCm),
          rumpLengthCm: parseMeasurementNumber(measurements.rumpLengthCm),
          rumpWidthCm: parseMeasurementNumber(measurements.rumpWidthCm),
          scrotalCircumferenceCm: parseMeasurementNumber(measurements.scrotalCircumferenceCm),
          maxWeightKg: parseMeasurementNumber(measurements.maxWeightKg),
        },
        // Premiações em tópicos
        awards: awardsText
          .split("\n")
          .map((line) => line.replace(/^[-•*]\s*/, "").trim())
          .filter((line) => line.length > 0)
          .map((line, idx) => ({
            title: line,
            description: line,
            sortOrder: idx + 1,
          })),
        // Imagens
        images: images.map((img, idx) => ({
          url: img.url.trim(),
          caption: img.caption.trim() || null,
          isMain: Boolean(img.isMain),
          sortOrder: idx + 1,
        })),
        abczImportToken: abczImport?.importToken,
        // Genealogia
        genealogy: {
          fatherName: genealogy.fatherName.trim() || null,
          fatherRgd: genealogy.fatherRgd.trim() || null,
          fatherId: cleanAncestorLinks.father || null,
          motherName: genealogy.motherName.trim() || null,
          motherRgd: genealogy.motherRgd.trim() || null,
          motherId: cleanAncestorLinks.mother || null,
          paternalGrandfatherName: genealogy.paternalGrandfatherName.trim() || null,
          paternalGrandfatherRgd: genealogy.paternalGrandfatherRgd.trim() || null,
          paternalGrandfatherId: cleanAncestorLinks.paternalGrandfather || null,
          paternalGrandmotherName: genealogy.paternalGrandmotherName.trim() || null,
          paternalGrandmotherRgd: genealogy.paternalGrandmotherRgd.trim() || null,
          paternalGrandmotherId: cleanAncestorLinks.paternalGrandmother || null,
          maternalGrandfatherName: genealogy.maternalGrandfatherName.trim() || null,
          maternalGrandfatherRgd: genealogy.maternalGrandfatherRgd.trim() || null,
          maternalGrandfatherId: cleanAncestorLinks.maternalGrandfather || null,
          maternalGrandmotherName: genealogy.maternalGrandmotherName.trim() || null,
          maternalGrandmotherRgd: genealogy.maternalGrandmotherRgd.trim() || null,
          maternalGrandmotherId: cleanAncestorLinks.maternalGrandmother || null,
          source: genealogy.source.trim() || "manual",
        },
        pedigree: {
          ...cleanBasePedigree,
          greatGrandparents,
          greatGreatGrandparents,
          ancestorLinks: cleanAncestorLinks,
          isNewOption,
          newOption: isNewOption ? {
            notes: newOptionNotes.trim() || undefined,
            fatherName: newOptionGenealogy.fatherName.trim() || null,
            fatherRgd: newOptionGenealogy.fatherRgd.trim() || null,
            motherName: newOptionGenealogy.motherName.trim() || null,
            motherRgd: newOptionGenealogy.motherRgd.trim() || null,
            paternalGrandfatherName: newOptionGenealogy.paternalGrandfatherName.trim() || null,
            paternalGrandfatherRgd: newOptionGenealogy.paternalGrandfatherRgd.trim() || null,
            paternalGrandmotherName: newOptionGenealogy.paternalGrandmotherName.trim() || null,
            paternalGrandmotherRgd: newOptionGenealogy.paternalGrandmotherRgd.trim() || null,
            maternalGrandfatherName: newOptionGenealogy.maternalGrandfatherName.trim() || null,
            maternalGrandfatherRgd: newOptionGenealogy.maternalGrandfatherRgd.trim() || null,
            maternalGrandmotherName: newOptionGenealogy.maternalGrandmotherName.trim() || null,
            maternalGrandmotherRgd: newOptionGenealogy.maternalGrandmotherRgd.trim() || null,
            greatGrandparents: newOptionGreatGrandparents,
            greatGreatGrandparents: newOptionGreatGreatGrandparents,
          } : null,
        },
      };

      const url = isEditing ? `/api/animais/${initialData.id}` : "/api/animais";
      const method = isEditing ? "PUT" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || "Erro ao salvar animal.");
      }

      onSuccess();
      onClose();
    } catch (err: unknown) {
      console.error("Erro no submit do formulário:", err);
      setErrorMsg(err instanceof Error ? err.message : "Erro inesperado ao salvar os dados.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl shadow-2xl w-full max-w-4xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-[#162B5B] flex justify-between items-center bg-[#07132D]">
          <div>
            <h2 id="modal-title" className="text-xl font-bold text-white tracking-wide">
              {isEditing ? "Editar Animal / Genearca" : "Cadastrar Novo Animal / Genearca"}
            </h2>
            <p className="text-xs text-gray-400 mt-0.5">
              Preencha as informações técnicas, biometria, genealogia e fotos oficiais.
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-2 rounded-lg hover:bg-[#162B5B] transition-colors"
            title="Fechar formulário"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mensagem de Erro Global */}
        {errorMsg && (
          <div className="mx-6 mt-4 p-3 bg-red-500/15 border border-red-500/40 rounded-xl text-red-400 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Abas de Navegação */}
        <div className="flex border-b border-[#162B5B] bg-[#0B1B3D] px-6 overflow-x-auto no-scrollbar gap-2">
          {[
            { id: "principal", label: "Identificação", icon: Info },
            { id: "fotos", label: "Fotos & Galeria", icon: Camera },
            { id: "genealogia", label: "Genealogia", icon: Dna },
            { id: "medidas", label: "Medidas Corporais", icon: Ruler },
            { id: "premiacoes", label: "Premiações", icon: Trophy },
            { id: "comentario", label: "Comentário Técnico", icon: FileText },
          ].map((tab) => {
            const IconComponent = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as FormTab)}
                className={`py-3 px-3 text-xs font-semibold border-b-2 flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  isActive
                    ? "border-[#D4AF37] text-[#D4AF37]"
                    : "border-transparent text-gray-400 hover:text-gray-200"
                }`}
              >
                <IconComponent className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Corpo do Formulário */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className={activeTab === "genealogia" ? "mb-4" : "hidden"}>
            <ABCZGenealogyPanel key={initialData?.id || "new"} rgd={rgd} isEditing={isEditing} animalId={initialData?.id}
              snapshot={readABCZSnapshot(initialData?.pedigree)} fields={genealogy} onApply={applyAbczPreview} defaultCollapsed={true} />
          </div>
          {/* ABA 1: IDENTIFICAÇÃO PRINCIPAL */}
          {abczImport && <button type="button" className="text-xs text-gray-400 underline" onClick={() => {
            setAbczImport(null);
            setGenealogy(current => ({ ...current, source: "manual" }));
          }}>Cancelar vinculação ABCZ pendente e manter campos como dados manuais</button>}
          {activeTab === "principal" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Nome Obrigatório */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Nome do Animal <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex: HANOMET ou LUDY DE GARÇA"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {/* Nome Alternativo / Apelido */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Nome Alternativo / Apelido
                  </label>
                  <input
                    type="text"
                    value={alternativeName}
                    onChange={(e) => setAlternativeName(e.target.value)}
                    placeholder="Ex: MAOMÉ (não é necessário digitar parênteses)"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* RGD Alfanumérico */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-gray-300">
                      RGD (Registro Geral Definitivo)
                    </label>
                    {isValidatingRgd && (
                      <span className="text-[10px] text-gray-400 flex items-center gap-1">
                        <RefreshCw className="w-2.5 h-2.5 animate-spin text-[#D4AF37]" />
                        <span className="text-[10px]">Validando...</span>
                      </span>
                    )}
                  </div>
                  <input
                    type="text"
                    value={rgd}
                    onChange={(e) => setRgd(e.target.value)}
                    placeholder="Ex: C6740 (deixe em branco se ND)"
                    className={`w-full bg-[#07132D] border text-white font-mono rounded-lg px-3.5 py-2.5 text-sm focus:outline-none transition-colors ${
                      rgdConflict
                        ? "border-red-500 focus:border-red-400"
                        : "border-[#162B5B] focus:border-[#D4AF37]"
                    }`}
                  />
                  {rgdConflict && (
                    <div className="mt-1.5 p-2 bg-red-500/15 border border-red-500/40 rounded-lg text-red-400 text-xs flex items-start gap-1.5 animate-in fade-in">
                      <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                      <span>
                        Este animal já foi cadastrado (<strong>{rgdConflict.name}</strong>
                        {rgdConflict.alternativeName ? ` / ${rgdConflict.alternativeName}` : ""} - RGD: {rgdConflict.rgd}). Por favor, digite um novo RGD.
                      </span>
                    </div>
                  )}
                </div>

                {/* Data de Nascimento */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Data de Nascimento
                  </label>
                  <input
                    type="text"
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    placeholder="DD/MM/AAAA ou AAAA-MM-DD"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                {/* Linhagem */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Linhagem
                  </label>
                  <input
                    type="text"
                    value={lineage}
                    onChange={(e) => setLineage(e.target.value)}
                    placeholder="Ex: KARVADI ou LEMGRUBER"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div>
                {/* Categoria */}
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                    Categoria na Plataforma
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Genearcas">Genearcas</option>
                    <option value="Touros">Touros</option>
                    <option value="Matrizes">Matrizes</option>
                    <option value="Doadoras">Doadoras</option>
                    <option value="Bezerros">Bezerros</option>
                  </select>
                </div>

                {/* Upload Foto Principal (Drag & Drop ou URL) */}
                <div className="mt-4">
                  <ImageDropzone
                    value={imageUrl}
                    onChange={setImageUrl}
                    label="Foto Principal do Animal"
                    helperText="Arraste uma foto do seu computador ou clique para selecionar (PNG, JPG, WEBP até 10MB)"
                    required
                  />
                </div>
              </div>
            </div>
          )}

          {/* ABA 2: FOTOS & GALERIA */}
          {activeTab === "fotos" && (
            <div className="space-y-5">
              {/* Adicionar Foto à Galeria com Drag & Drop */}
              <div className="bg-[#07132D] border border-[#162B5B] p-4 rounded-xl space-y-4">
                <h3 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                  Adicionar Foto à Galeria
                </h3>

                <ImageDropzone
                  value={newImageUrl}
                  onChange={(url) => setNewImageUrl(url)}
                  label="Selecionar Imagem"
                  helperText="Arraste uma imagem do seu computador ou clique para escolher"
                />

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-1">
                  <div className="md:col-span-8">
                    <label className="block text-xs font-semibold text-gray-300 mb-1">
                      Legenda da foto (opcional)
                    </label>
                    <input
                      type="text"
                      value={newImageCaption}
                      onChange={(e) => setNewImageCaption(e.target.value)}
                      placeholder="Ex: Foto aos 24 meses / Vista lateral esquerda"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div className="md:col-span-4 flex items-end">
                    <button
                      type="button"
                      disabled={!newImageUrl.trim()}
                      onClick={handleAddImage}
                      className="w-full bg-[#162B5B] hover:bg-[#D4AF37] disabled:opacity-50 disabled:hover:bg-[#162B5B] text-white hover:text-[#0B1B3D] disabled:hover:text-white font-semibold py-2 px-3 rounded-lg text-xs transition-colors flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-4 h-4" />
                      Incluir na Galeria
                    </button>
                  </div>
                </div>
              </div>

              {/* Lista de Fotos Cadastradas */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-gray-300">
                  Fotos Cadastradas ({images.length})
                </label>

                {images.length === 0 ? (
                  <p className="text-xs text-gray-400 py-6 text-center bg-[#07132D]/50 border border-dashed border-[#162B5B] rounded-xl">
                    Nenhuma foto adicional cadastrada na galeria.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {images.map((img, idx) => (
                      <div
                        key={idx}
                        className={`relative rounded-xl border overflow-hidden p-2 bg-[#07132D] flex flex-col justify-between ${
                          img.isMain ? "border-[#D4AF37]" : "border-[#162B5B]"
                        }`}
                      >
                        <div className="h-32 w-full rounded-lg overflow-hidden relative bg-slate-900 mb-2">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={img.url}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                          {img.isMain && (
                            <span className="absolute top-2 left-2 bg-[#D4AF37] text-[#0B1B3D] text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 shadow">
                              <Star className="w-3 h-3 fill-current" />
                              Principal
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-gray-300 truncate mb-2">
                          {img.caption || "Sem legenda"}
                        </p>

                        <div className="flex items-center justify-between border-t border-[#162B5B] pt-2">
                          {!img.isMain && (
                            <button
                              type="button"
                              onClick={() => handleSetMainImage(idx)}
                              className="text-[11px] text-[#D4AF37] hover:underline"
                            >
                              Tornar Principal
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(idx)}
                            className="text-red-400 hover:text-red-300 text-xs ml-auto p-1"
                            title="Remover foto"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ABA 3: GENEALOGIA */}
          {activeTab === "genealogia" && (
            <div className="space-y-6">
              {/* Notificação de linhagem preenchida automaticamente em cascata */}
              {autoFilledNotice && (
                <div className="p-3 bg-amber-500/15 border border-amber-500/40 rounded-xl text-amber-300 text-xs flex items-center justify-between gap-3 animate-in fade-in">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 flex-shrink-0 text-[#D4AF37]" />
                    <span>{autoFilledNotice}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAutoFilledNotice(null)}
                    className="text-amber-400 hover:text-white text-xs font-bold px-1.5 py-0.5 rounded hover:bg-amber-500/20 transition-colors"
                  >
                    ✕
                  </button>
                </div>
              )}

              {/* Alerta de conflitos genealógicos para revisão explícita */}
              {pendingConflicts.length > 0 && (
                <div className="p-3.5 bg-red-500/10 border border-red-500/40 rounded-xl text-xs space-y-2.5 animate-in fade-in">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-red-300 font-bold">
                      <AlertTriangle className="w-4 h-4 text-red-400 flex-shrink-0" />
                      <span>
                        {pendingConflicts.length} conflito(s) genealógico(s) detectado(s) — vínculos já preenchidos foram preservados:
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => resolveAllConflicts(true)}
                        className="px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 font-semibold text-[11px] cursor-pointer"
                      >
                        Aplicar todos
                      </button>
                      <button
                        type="button"
                        onClick={() => resolveAllConflicts(false)}
                        className="px-2.5 py-1 rounded-md bg-[#0B1B3D] border border-[#162B5B] text-gray-300 hover:text-white font-semibold text-[11px] cursor-pointer"
                      >
                        Manter todos atuais
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {pendingConflicts.map((conflict) => (
                      <div
                        key={conflict.slot}
                        className="p-2.5 rounded-lg bg-[#07132D] border border-red-500/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5 text-[11px]">
                          <span className="font-bold text-white block">{conflict.slotLabel}</span>
                          <span className="text-gray-300 block">
                            Atual: <strong className="text-amber-300">{conflict.localName || "Não informado"}</strong>
                            {conflict.localRgd ? ` (${conflict.localRgd})` : ""} · Cadastro de{" "}
                            <strong className="text-emerald-300">{conflict.sourceAncestorName}</strong>:{" "}
                            <strong className="text-emerald-200">{conflict.linkedName || "Não informado"}</strong>
                            {conflict.linkedRgd ? ` (${conflict.linkedRgd})` : ""}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            onClick={() => resolveConflict(conflict, true)}
                            className="px-2 py-1 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 font-semibold text-[10px] cursor-pointer"
                          >
                            Usar do ancestral
                          </button>
                          <button
                            type="button"
                            onClick={() => resolveConflict(conflict, false)}
                            className="px-2 py-1 rounded bg-[#0B1B3D] border border-[#162B5B] text-gray-300 hover:text-white font-semibold text-[10px] cursor-pointer"
                          >
                            Manter atual
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(abczImport || readABCZSnapshot(initialData?.pedigree)) && <details className="text-xs text-gray-300 border border-[#162B5B] rounded-xl p-3" open>
                <summary className="cursor-pointer text-[#D4AF37] mb-3">Árvore da consulta ABCZ confirmada (confira os dados editáveis abaixo)</summary>
                <ABCZAncestry record={abczImport?.genealogy || readABCZSnapshot(initialData?.pedigree)!.genealogy} />
              </details>}

              {/* Preenchimento Inteligente / Manual */}
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#162B5B] pb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-gray-400">
                    Dados Genealógicos (1ª e 2ª Gerações: Pais e Avós)
                  </h4>
                  <span className="text-[11px] text-[#D4AF37] flex items-center gap-1 font-medium">
                    <Sparkles className="w-3.5 h-3.5" /> Digite nome, RGD ou ID para vincular e aplicar em cascata
                  </span>
                </div>

                {/* Pais */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#07132D] p-3 rounded-xl border border-[#162B5B] space-y-2">
                    <span className="text-xs font-bold text-[#D4AF37]">PAI (1ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("father")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.fatherName}
                      onChange={(val) => setGenealogy({ ...genealogy, fatherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("father", animal)}
                      linkedAnimalId={ancestorLinks.father || null}
                      onClearLink={() => clearAncestorLink("father")}
                      placeholder="Nome ou RGD do Pai (ex: GANGAYAH DO BRUMADO)"
                      sex="M"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.fatherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, fatherRgd: e.target.value })}
                      placeholder="RGD do Pai"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="bg-[#07132D] p-3 rounded-xl border border-[#162B5B] space-y-2">
                    <span className="text-xs font-bold text-pink-400">MÃE (1ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("mother")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.motherName}
                      onChange={(val) => setGenealogy({ ...genealogy, motherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("mother", animal)}
                      linkedAnimalId={ancestorLinks.mother || null}
                      onClearLink={() => clearAncestorLink("mother")}
                      placeholder="Nome ou RGD da Mãe"
                      sex="F"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.motherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, motherRgd: e.target.value })}
                      placeholder="RGD da Mãe"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* Avós Paternos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                    <span className="text-[11px] font-bold text-gray-300">AVÔ PATERNO (2ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("paternalGrandfather")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.paternalGrandfatherName}
                      onChange={(val) => setGenealogy({ ...genealogy, paternalGrandfatherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("paternalGrandfather", animal)}
                      linkedAnimalId={ancestorLinks.paternalGrandfather || null}
                      onClearLink={() => clearAncestorLink("paternalGrandfather")}
                      placeholder="Nome ou RGD do Avô Paterno (ex: MAN PO DA ZEBULÂNDIA)"
                      sex="M"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.paternalGrandfatherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, paternalGrandfatherRgd: e.target.value })}
                      placeholder="RGD do Avô Paterno"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                    <span className="text-[11px] font-bold text-gray-300">AVÓ PATERNA (2ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("paternalGrandmother")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.paternalGrandmotherName}
                      onChange={(val) => setGenealogy({ ...genealogy, paternalGrandmotherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("paternalGrandmother", animal)}
                      linkedAnimalId={ancestorLinks.paternalGrandmother || null}
                      onClearLink={() => clearAncestorLink("paternalGrandmother")}
                      placeholder="Nome ou RGD da Avó Paterna"
                      sex="F"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.paternalGrandmotherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, paternalGrandmotherRgd: e.target.value })}
                      placeholder="RGD da Avó Paterna"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* Avós Maternos */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                    <span className="text-[11px] font-bold text-gray-300">AVÔ MATERNO (2ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("maternalGrandfather")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.maternalGrandfatherName}
                      onChange={(val) => setGenealogy({ ...genealogy, maternalGrandfatherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("maternalGrandfather", animal)}
                      linkedAnimalId={ancestorLinks.maternalGrandfather || null}
                      onClearLink={() => clearAncestorLink("maternalGrandfather")}
                      placeholder="Nome ou RGD do Avô Materno"
                      sex="M"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.maternalGrandfatherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, maternalGrandfatherRgd: e.target.value })}
                      placeholder="RGD do Avô Materno"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                    <span className="text-[11px] font-bold text-gray-300">AVÓ MATERNA (2ª Geração)</span>
                    <p className="text-[10px] text-gray-400">{ancestorOrigin("maternalGrandmother")}</p>
                    <AnimalAutocompleteInput
                      value={genealogy.maternalGrandmotherName}
                      onChange={(val) => setGenealogy({ ...genealogy, maternalGrandmotherName: val })}
                      onSelectAnimal={(animal) => applySelectedAncestor("maternalGrandmother", animal)}
                      linkedAnimalId={ancestorLinks.maternalGrandmother || null}
                      onClearLink={() => clearAncestorLink("maternalGrandmother")}
                      placeholder="Nome ou RGD da Avó Materna"
                      sex="F"
                      excludeId={initialData?.id}
                    />
                    <input
                      type="text"
                      value={genealogy.maternalGrandmotherRgd}
                      onChange={(e) => setGenealogy({ ...genealogy, maternalGrandmotherRgd: e.target.value })}
                      placeholder="RGD da Avó Materna"
                      className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* 3ª Geração: 8 Bisavós (com busca inteligente + cascata para Trisavós) */}
                <div className="pt-4 border-t border-[#162B5B] space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                      Bisavós (3ª Geração — 8 Indivíduos)
                    </h4>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Busque bisavós já cadastrados para vincular e preencher os trisavós automaticamente, ou digite manualmente.
                    </p>
                  </div>

                  {(
                    [
                      {
                        branchTitle: "Bisavós - Ramo Paterno (Pais do Avô e da Avó Paterna)",
                        branchColor: "text-blue-300",
                        slots: [
                          { key: "paternalGGF1", label: "Bisavô (Pai do Avô P.)", color: "text-blue-400", sex: "M", namePh: "Nome (ex: KARVADI IMP.)", rgdPh: "RGD (ex: 3987 - PO)" },
                          { key: "paternalGGM1", label: "Bisavó (Mãe do Avô P.)", color: "text-rose-400", sex: "F", namePh: "Nome (ex: MARA IMP.)", rgdPh: "RGD (ex: B399 - PO)" },
                          { key: "paternalGGF2", label: "Bisavô (Pai da Avó P.)", color: "text-blue-400", sex: "M", namePh: "Nome (ex: SUVARNA IMP.)", rgdPh: "RGD (ex: 4501 - PO)" },
                          { key: "paternalGGM2", label: "Bisavó (Mãe da Avó P.)", color: "text-rose-400", sex: "F", namePh: "Nome (ex: CARTOMANTE)", rgdPh: "RGD (ex: D1883 - PO)" },
                        ],
                      },
                      {
                        branchTitle: "Bisavós - Ramo Materno (Pais do Avô e da Avó Materna)",
                        branchColor: "text-rose-300",
                        slots: [
                          { key: "maternalGGF1", label: "Bisavô (Pai do Avô M.)", color: "text-blue-400", sex: "M", namePh: "Nome (ex: PADHU IMP.)", rgdPh: "RGD (ex: 1.4217 - PO)" },
                          { key: "maternalGGM1", label: "Bisavó (Mãe do Avô M.)", color: "text-rose-400", sex: "F", namePh: "Nome (ex: JANETE)", rgdPh: "RGD (ex: D7578 - PO)" },
                          { key: "maternalGGF2", label: "Bisavô (Pai da Avó M.)", color: "text-blue-400", sex: "M", namePh: "Nome (ex: HEERA DA RV)", rgdPh: "RGD (ex: A5534 - PO)" },
                          { key: "maternalGGM2", label: "Bisavó (Mãe da Avó M.)", color: "text-rose-400", sex: "F", namePh: "Nome (ex: EXCLAMACAO DA RV)", rgdPh: "RGD (ex: I3518 - PO)" },
                        ],
                      },
                    ] as const
                  ).map((branch) => (
                    <div key={branch.branchTitle} className="space-y-3 bg-[#0B1B3D]/50 p-3.5 rounded-xl border border-[#162B5B]">
                      <span className={`text-[11px] font-bold ${branch.branchColor} uppercase tracking-wider block`}>
                        {branch.branchTitle}
                      </span>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                        {branch.slots.map((slotCfg) => {
                          const nameField = `${slotCfg.key}Name` as keyof GreatGrandparentsFormData;
                          const rgdField = `${slotCfg.key}Rgd` as keyof GreatGrandparentsFormData;
                          return (
                            <div key={slotCfg.key} className="bg-[#07132D] p-2.5 rounded-lg border border-[#162B5B] space-y-1.5">
                              <span className={`text-[10px] font-bold ${slotCfg.color} uppercase block`}>
                                {slotCfg.label}
                              </span>
                              <AnimalAutocompleteInput
                                value={greatGrandparents[nameField]}
                                onChange={(val) => setGreatGrandparents({ ...greatGrandparents, [nameField]: val })}
                                onSelectAnimal={(animal) => applySelectedAncestor(slotCfg.key, animal)}
                                linkedAnimalId={ancestorLinks[slotCfg.key] || null}
                                onClearLink={() => clearAncestorLink(slotCfg.key)}
                                placeholder={slotCfg.namePh}
                                sex={slotCfg.sex}
                                excludeId={initialData?.id}
                                inputClassName="rounded px-2 py-1 text-[11px] pr-7"
                              />
                              <input
                                type="text"
                                value={greatGrandparents[rgdField]}
                                onChange={(e) => setGreatGrandparents({ ...greatGrandparents, [rgdField]: e.target.value })}
                                placeholder={slotCfg.rgdPh}
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 4ª Geração: 16 Trisavós / Triavós */}
                <div className="pt-4 border-t border-[#162B5B] space-y-4">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37]">
                      Trisavós / Triavós (4ª Geração — 16 Indivíduos)
                    </h4>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      Preencha os trisavós (pais dos bisavós) para exibir a 4ª geração completa na árvore genealógica.
                    </p>
                  </div>

                  <GreatGreatGrandparentsBranchSection
                    title="Trisavós - Ramo Paterno (Pais dos Bisavós Paternos — 8 indivíduos)"
                    titleColorClass="text-blue-300"
                    pairs={PATERNAL_GGGP_PAIRS}
                    values={greatGreatGrandparents}
                    onChange={setGreatGreatGrandparents}
                    variant="main"
                  />

                  <GreatGreatGrandparentsBranchSection
                    title="Trisavós - Ramo Materno (Pais dos Bisavós Maternos — 8 indivíduos)"
                    titleColorClass="text-rose-300"
                    pairs={MATERNAL_GGGP_PAIRS}
                    values={greatGreatGrandparents}
                    onChange={setGreatGreatGrandparents}
                    variant="main"
                  />
                </div>

                {/* SEÇÃO NOVA OPÇÃO */}
                <div className="pt-6 border-t-2 border-[#162B5B] space-y-4">
                  <div className="p-4 rounded-xl bg-[#07132D] border border-[#162B5B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <Dna className="w-4 h-4 text-[#D4AF37]" />
                        <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                          Animal é &quot;Nova Opção&quot;? (Pai biológico diferente da ABCZ)
                        </h4>
                      </div>
                      <p className="text-[11px] text-gray-400 mt-1">
                        Ative para cadastrar a genealogia com o pai biológico comprovado. A genealogia ABCZ acima continuará sendo a principal.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setIsNewOption(!isNewOption)}
                      className={`px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer ${
                        isNewOption
                          ? "bg-[#D4AF37] text-[#0B1B3D] shadow-md font-extrabold"
                          : "bg-[#0B1B3D] text-gray-400 hover:text-white border border-[#162B5B]"
                      }`}
                    >
                      <span>{isNewOption ? "✓ Nova Opção Ativada" : "Ativar Nova Opção"}</span>
                    </button>
                  </div>

                  {isNewOption && (
                    <div className="space-y-4 p-4 rounded-xl bg-[#0B1B3D]/80 border border-[#D4AF37]/40 animate-in fade-in duration-200">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#162B5B] pb-3">
                        <div>
                          <h5 className="text-xs font-bold uppercase tracking-wider text-[#D4AF37] flex items-center gap-1.5">
                            <Dna className="w-3.5 h-3.5" />
                            Genealogia Nova Opção (Linhagem Biológica Independente)
                          </h5>
                          <p className="text-[11px] text-gray-400 mt-0.5">
                            Preencha os dados do pai biológico e seus ancestrais. Você pode copiar os dados da ABCZ para editar apenas os divergentes.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={copyGenealogyToNewOption}
                          className="self-start sm:self-auto inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#162B5B] hover:bg-[#162B5B]/80 text-[#D4AF37] border border-[#D4AF37]/30 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Copiar linhagem da ABCZ
                        </button>
                      </div>

                      {/* Laudo / Observações */}
                      <div>
                        <label className="text-xs font-bold text-gray-300 block mb-1">
                          Laudo Genômico / Observações da Nova Opção (Opcional)
                        </label>
                        <input
                          type="text"
                          value={newOptionNotes}
                          onChange={(e) => setNewOptionNotes(e.target.value)}
                          placeholder="Ex.: Laudo genômico nº 12345/2024 comprova paternidade biológica."
                          className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      {/* Pais Biológicos */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-[#07132D] p-3 rounded-xl border border-[#D4AF37]/40 space-y-2">
                          <span className="text-xs font-bold text-[#D4AF37]">PAI BIOLÓGICO (1ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.fatherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, fatherName: e.target.value })}
                            placeholder="Nome do Pai Biológico"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.fatherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, fatherRgd: e.target.value })}
                            placeholder="RGD do Pai Biológico"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>

                        <div className="bg-[#07132D] p-3 rounded-xl border border-[#162B5B] space-y-2">
                          <span className="text-xs font-bold text-pink-400">MÃE BIOLÓGICA (1ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.motherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, motherName: e.target.value })}
                            placeholder="Nome da Mãe"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.motherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, motherRgd: e.target.value })}
                            placeholder="RGD da Mãe"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                      </div>

                      {/* Avós Paternos Biológicos */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                          <span className="text-[11px] font-bold text-blue-300">AVÔ PATERNO BIOLÓGICO (2ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.paternalGrandfatherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, paternalGrandfatherName: e.target.value })}
                            placeholder="Nome do Avô Paterno Biológico"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.paternalGrandfatherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, paternalGrandfatherRgd: e.target.value })}
                            placeholder="RGD do Avô Paterno Biológico"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>

                        <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                          <span className="text-[11px] font-bold text-rose-300">AVÓ PATERNA BIOLÓGICA (2ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.paternalGrandmotherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, paternalGrandmotherName: e.target.value })}
                            placeholder="Nome da Avó Paterna Biológica"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.paternalGrandmotherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, paternalGrandmotherRgd: e.target.value })}
                            placeholder="RGD da Avó Paterna Biológica"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                      </div>

                      {/* Avós Maternos */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                          <span className="text-[11px] font-bold text-gray-300">AVÔ MATERNO (2ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.maternalGrandfatherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, maternalGrandfatherName: e.target.value })}
                            placeholder="Nome do Avô Materno"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.maternalGrandfatherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, maternalGrandfatherRgd: e.target.value })}
                            placeholder="RGD do Avô Materno"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>

                        <div className="bg-[#07132D]/70 p-3 rounded-xl border border-[#162B5B]/80 space-y-2">
                          <span className="text-[11px] font-bold text-gray-300">AVÓ MATERNA (2ª Geração)</span>
                          <input
                            type="text"
                            value={newOptionGenealogy.maternalGrandmotherName}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, maternalGrandmotherName: e.target.value })}
                            placeholder="Nome da Avó Materna"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                          <input
                            type="text"
                            value={newOptionGenealogy.maternalGrandmotherRgd}
                            onChange={(e) => setNewOptionGenealogy({ ...newOptionGenealogy, maternalGrandmotherRgd: e.target.value })}
                            placeholder="RGD da Avó Materna"
                            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37]"
                          />
                        </div>
                      </div>

                      {/* Bisavós da Nova Opção */}
                      <div className="pt-3 border-t border-[#162B5B] space-y-3">
                        <span className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider block">
                          Bisavós da Nova Opção (3ª Geração — 8 Indivíduos)
                        </span>

                        {/* Bisavós Paternos Biológicos */}
                        <div className="space-y-2 bg-[#07132D] p-3 rounded-xl border border-[#162B5B]">
                          <span className="text-[10px] font-bold text-blue-300 uppercase tracking-wider block">
                            Bisavós Paternos (Pais do Avô e da Avó Paterna Biológicos)
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-blue-400 uppercase block">Bisavô (Pai do Avô P.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGF1Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGF1Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGF1Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGF1Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-rose-400 uppercase block">Bisavó (Mãe do Avô P.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGM1Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGM1Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGM1Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGM1Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-blue-400 uppercase block">Bisavô (Pai da Avó P.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGF2Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGF2Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGF2Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGF2Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-rose-400 uppercase block">Bisavó (Mãe da Avó P.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGM2Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGM2Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.paternalGGM2Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, paternalGGM2Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Bisavós Maternos */}
                        <div className="space-y-2 bg-[#07132D] p-3 rounded-xl border border-[#162B5B]">
                          <span className="text-[10px] font-bold text-rose-300 uppercase tracking-wider block">
                            Bisavós Maternos (Pais do Avô e da Avó Materna)
                          </span>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-blue-400 uppercase block">Bisavô (Pai do Avô M.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGF1Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGF1Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGF1Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGF1Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-rose-400 uppercase block">Bisavó (Mãe do Avô M.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGM1Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGM1Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGM1Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGM1Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-blue-400 uppercase block">Bisavô (Pai da Avó M.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGF2Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGF2Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGF2Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGF2Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                            <div className="space-y-1">
                              <span className="text-[10px] font-bold text-rose-400 uppercase block">Bisavó (Mãe da Avó M.)</span>
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGM2Name}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGM2Name: e.target.value })}
                                placeholder="Nome"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                              <input
                                type="text"
                                value={newOptionGreatGrandparents.maternalGGM2Rgd}
                                onChange={(e) => setNewOptionGreatGrandparents({ ...newOptionGreatGrandparents, maternalGGM2Rgd: e.target.value })}
                                placeholder="RGD"
                                className="w-full bg-[#0B1B3D] border border-[#162B5B] text-white font-mono rounded px-2 py-1 text-[11px] focus:outline-none focus:border-[#D4AF37]"
                              />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Trisavós da Nova Opção */}
                      <div className="pt-3 border-t border-[#162B5B] space-y-3">
                        <span className="text-[11px] font-bold text-[#D4AF37] uppercase tracking-wider block">
                          Trisavós / Triavós da Nova Opção (4ª Geração — 16 Indivíduos)
                        </span>

                        <GreatGreatGrandparentsBranchSection
                          title="Trisavós Paternos Biológicos (8 indivíduos)"
                          titleColorClass="text-blue-300"
                          pairs={PATERNAL_GGGP_PAIRS}
                          values={newOptionGreatGreatGrandparents}
                          onChange={setNewOptionGreatGreatGrandparents}
                          variant="newOption"
                        />

                        <GreatGreatGrandparentsBranchSection
                          title="Trisavós Maternos (8 indivíduos)"
                          titleColorClass="text-rose-300"
                          pairs={MATERNAL_GGGP_PAIRS}
                          values={newOptionGreatGreatGrandparents}
                          onChange={setNewOptionGreatGreatGrandparents}
                          variant="newOption"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ABA 4: MEDIDAS CORPORAIS */}
          {activeTab === "medidas" && (
            <div className="space-y-4">
              <div className="p-3 bg-[#07132D] border border-[#162B5B] rounded-xl text-xs text-gray-400">
                💡 <strong>Importante:</strong> Informe apenas números (ex: 171 ou 1165). Os valores em branco serão salvos como <code>null</code> no banco e exibidos como <strong>ND</strong> na ficha pública.
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Altura Anterior (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.frontHeightCm}
                    onChange={(e) => setMeasurements({ ...measurements, frontHeightCm: e.target.value })}
                    placeholder="Ex: 171"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Altura Posterior (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.rearHeightCm}
                    onChange={(e) => setMeasurements({ ...measurements, rearHeightCm: e.target.value })}
                    placeholder="Ex: 172"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Comprimento Corporal (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.bodyLengthCm}
                    onChange={(e) => setMeasurements({ ...measurements, bodyLengthCm: e.target.value })}
                    placeholder="Ex: 190"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Perímetro Torácico (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.chestCircumferenceCm}
                    onChange={(e) => setMeasurements({ ...measurements, chestCircumferenceCm: e.target.value })}
                    placeholder="Ex: 240"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Comprimento da Garupa (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.rumpLengthCm}
                    onChange={(e) => setMeasurements({ ...measurements, rumpLengthCm: e.target.value })}
                    placeholder="Ex: 66"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Largura da Garupa (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.rumpWidthCm}
                    onChange={(e) => setMeasurements({ ...measurements, rumpWidthCm: e.target.value })}
                    placeholder="Ex: 64"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1">
                    Circunferência Escrotal (cm)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.scrotalCircumferenceCm}
                    onChange={(e) => setMeasurements({ ...measurements, scrotalCircumferenceCm: e.target.value })}
                    placeholder="Ex: 43"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white font-mono rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#D4AF37] mb-1">
                    Peso Máximo (kg)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={measurements.maxWeightKg}
                    onChange={(e) => setMeasurements({ ...measurements, maxWeightKg: e.target.value })}
                    placeholder="Ex: 1165"
                    className="w-full bg-[#07132D] border border-[#D4AF37]/50 text-white font-mono font-bold rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* ABA 5: PREMIAÇÕES EM TÓPICOS */}
          {activeTab === "premiacoes" && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#162B5B] pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-[#D4AF37]" />
                    Premiações e Conquistas
                  </h3>
                  <p className="text-xs text-gray-400 mt-0.5">
                    Insira cada premiação ou título em uma linha separada (estrutura de tópicos).
                  </p>
                </div>
                {awardsText.split("\n").filter((l) => l.trim().length > 0).length > 0 && (
                  <span className="self-start sm:self-auto px-2.5 py-1 text-xs font-bold rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                    {awardsText.split("\n").filter((l) => l.trim().length > 0).length} tópicos informados
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-2">
                  Tópicos de Premiações (uma premiação por linha):
                </label>
                <textarea
                  rows={8}
                  value={awardsText}
                  onChange={(e) => setAwardsText(e.target.value)}
                  placeholder={`Exemplo:\nGrande Campeão ExpoZebu 1984\nReservado Grande Campeão Nacional 1985\nCampeão Touro Sênior - Expoinel 1986\nRecordista de Progênie`}
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-xl p-4 text-xs font-mono leading-relaxed focus:outline-none focus:border-[#D4AF37] transition-colors"
                />
                <p className="text-[11px] text-gray-400 mt-2">
                  Dica: Pressione <kbd className="px-1.5 py-0.5 bg-[#162B5B] rounded text-gray-300 font-mono text-[10px]">Enter</kbd> para adicionar uma nova premiação. Marcadores como &ldquo;•&rdquo; ou &ldquo;-&rdquo; são aceitos e organizados automaticamente.
                </p>
              </div>
            </div>
          )}

          {/* ABA 6: COMENTÁRIO TÉCNICO & HISTÓRICO */}
          {activeTab === "comentario" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Comentário Técnico & Avaliação Genética
                </label>
                <div className="bg-[#07132D] rounded-lg overflow-hidden focus-within:ring-1 focus-within:ring-[#D4AF37] text-white transition-all">
                  <ReactQuill
                    theme="snow"
                    value={technicalComment}
                    onChange={setTechnicalComment}
                    placeholder="Descreva a importância genética, trajetória do animal, rusticidade, progênie, dados de comercialização de sêmen e parágrafos completos..."
                    className="text-sm border-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 mb-1.5">
                  Informações Históricas Complementares
                </label>
                <textarea
                  rows={3}
                  value={historicalInfo}
                  onChange={(e) => setHistoricalInfo(e.target.value)}
                  placeholder="Ex: Local de falecimento, recordes de sêmen, países onde descendentes foram premiados..."
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg p-3 text-xs leading-relaxed focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {/* Footer com Ações */}
          <div className="pt-4 border-t border-[#162B5B] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white transition-colors"
            >
              Cancelar
            </button>

            <button
              type="submit"
              disabled={isSubmitting}
              className="bg-gradient-to-r from-[#D4AF37] to-[#F4C430] hover:opacity-90 text-[#0B1B3D] px-5 py-2.5 rounded-lg font-bold text-xs transition-all shadow-md shadow-[#D4AF37]/20 flex items-center gap-2"
            >
              {isSubmitting && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
              <span>{isEditing ? "Salvar Alterações" : "Cadastrar Animal"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
