import { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getOptionalAuthContext } from "@/lib/auth/server-auth";
import { sanitizeRichHtml } from "@/lib/security/sanitize";
import { formatAnimalDisplayName, formatUnknownValue, formatDateBR } from "@/lib/formatters";
import { PedigreeTree } from "@/components/PedigreeTree";
import { readABCZSnapshot, readPedigree } from "@/lib/genealogy/genealogy-provider";
import {
  enrichAnimalWithResolvedGenealogy,
  extractAncestorSubtreeFromChild,
  fetchCatalogIndexFromDb,
  findCatalogAnimalForVirtualAncestor,
  findDescendantsForAncestor,
  parseVirtualAncestorId,
} from "@/lib/genealogy/smart-genealogy";
import { MeasurementsGrid } from "@/components/MeasurementsGrid";
import { AwardsTimeline } from "@/components/AwardsTimeline";
import { AnimalDetailActions } from "@/components/AnimalDetailActions";
import { AnimalPageClient } from "./AnimalPageClient";
import {
  ChevronLeft,
  Calendar,
  Tag,
  Dna,
  ShieldCheck,
  FileText,
  ExternalLink,
  GitBranch,
} from "lucide-react";

interface PageProps {
  params: Promise<{ id: string }> | { id: string };
}

// SEO Dinâmico
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const resolvedParams = await Promise.resolve(params);
  const idOrSlug = decodeURIComponent(resolvedParams.id);

  const virtual = parseVirtualAncestorId(idOrSlug);
  if (virtual) {
    return {
      title: `${virtual.name} | Ficha Genealógica | NeloreHub`,
      description: `Ficha genealógica e descendência de ${virtual.name}${virtual.rgd ? ` (RGD ${virtual.rgd})` : ""} no NeloreHub.`,
    };
  }

  const animal = await prisma.animal.findFirst({
    where: {
      OR: [{ id: idOrSlug }, { slug: idOrSlug }],
    },
    include: {
      measurements: true,
      awards: true,
    },
  });

  if (!animal) {
    return {
      title: "Animal não encontrado | NeloreHub",
      description: "Ficha do exemplar genético Nelore.",
    };
  }

  const displayName = formatAnimalDisplayName(animal.name, animal.alternativeName);
  const lineage = animal.lineage ? `Linhagem ${animal.lineage}` : "Raça Nelore";

  return {
    title: `${displayName} | NeloreHub`,
    description: `Conheça a genealogia, linhagem ${lineage}, biometria, premiações e trajetória histórica de ${displayName}.`,
    openGraph: {
      title: `${displayName} | NeloreHub`,
      description: `Ficha técnica completa e acervo genético de ${displayName}.`,
      images: animal.imageUrl ? [{ url: animal.imageUrl }] : [],
    },
  };
}

export default async function AnimalDetailPage({ params }: PageProps) {
  const authCtx = await getOptionalAuthContext();
  if (!authCtx) redirect("/login");
  if (!authCtx.isAdmin) redirect("/login?error=forbidden");

  const resolvedParams = await Promise.resolve(params);
  const idOrSlug = decodeURIComponent(resolvedParams.id);

  const [animal, catalogIndex] = await Promise.all([
    prisma.animal.findFirst({
      where: {
        OR: [{ id: idOrSlug }, { slug: idOrSlug }],
      },
      include: {
        measurements: true,
        awards: { orderBy: { sortOrder: "asc" } },
        images: { orderBy: { sortOrder: "asc" } },
        genealogy: true,
      },
    }),
    fetchCatalogIndexFromDb(prisma),
  ]);

  if (!animal) {
    const virtualPayload = parseVirtualAncestorId(idOrSlug);
    if (!virtualPayload) {
      notFound();
    }

    const matchedRegistered = findCatalogAnimalForVirtualAncestor(
      virtualPayload,
      catalogIndex.byId,
      catalogIndex.byRgd,
      catalogIndex.byName
    );
    if (matchedRegistered) {
      redirect(`/animais/${matchedRegistered.id}`);
    }

    const childNode = virtualPayload.childId
      ? catalogIndex.byId.get(virtualPayload.childId)
      : undefined;
    const subtree =
      childNode && virtualPayload.slot
        ? extractAncestorSubtreeFromChild(
            childNode,
            virtualPayload.slot,
            catalogIndex.byId,
            catalogIndex.byRgd,
            catalogIndex.byName
          )
        : { genealogy: {}, pedigree: {} };

    const virtualDescendants = findDescendantsForAncestor(
      {
        name: virtualPayload.name,
        rgd: virtualPayload.rgd,
        sex: virtualPayload.sex === "F" ? "Fêmea" : "Macho",
      },
      catalogIndex.byId,
      catalogIndex.byRgd,
      catalogIndex.byName
    );

    const formattedVirtualRgd = formatUnknownValue(virtualPayload.rgd);
    const virtualSexLabel = virtualPayload.sex === "F" ? "Fêmea" : "Macho";

    return (
      <div className="max-w-7xl mx-auto space-y-8 pb-16">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Link
              href="/animais"
              className="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-[#D4AF37] transition-colors bg-[#0B1B3D] border border-[#162B5B] px-3.5 py-2 rounded-lg"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Lista de Animais</span>
            </Link>
            {childNode && (
              <Link
                href={`/animais/${childNode.id}`}
                className="inline-flex items-center gap-2 text-xs font-semibold text-[#D4AF37] hover:bg-[#162B5B] transition-colors bg-[#0B1B3D] border border-[#D4AF37]/40 px-3.5 py-2 rounded-lg"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Voltar para {childNode.name}</span>
              </Link>
            )}
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-400">RGD:</span>
              <span className="font-mono text-xs font-bold text-[#D4AF37] bg-[#162B5B]/50 px-2.5 py-1 rounded border border-[#162B5B]">
                {formattedVirtualRgd}
              </span>
            </div>
            <AnimalDetailActions
              animalData={{
                name: virtualPayload.name,
                rgd: virtualPayload.rgd || "",
                sex: virtualSexLabel,
                lineage: "Nelore PO",
                genealogy: subtree.genealogy,
                pedigree: JSON.stringify(subtree.pedigree),
              }}
              mode="create-from-virtual"
              descendantsCount={virtualDescendants.length}
            />
          </div>
        </div>

        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-3xl p-6 lg:p-8 shadow-xl space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-[#D4AF37] border border-[#D4AF37]/40 flex items-center gap-1.5">
              <Dna className="w-3.5 h-3.5" />
              Ficha Genealógica (Registro Histórico)
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#162B5B] text-gray-200 border border-[#162B5B]">
              {virtualSexLabel}
            </span>
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#162B5B]/50 text-gray-300 border border-[#162B5B]">
              Nelore PO
            </span>
          </div>

          <h1 className="text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
            {virtualPayload.name}
          </h1>

          <p className="text-xs text-gray-300 max-w-3xl leading-relaxed">
            Este exemplar aparece como ancestral histórico em registros do acervo NeloreHub. Abaixo estão seus dados genealógicos conhecidos e os animais cadastrados que descendem desta linhagem.
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 max-w-2xl">
            <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
              <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider flex items-center gap-1">
                <Tag className="w-3 h-3 text-[#D4AF37]" /> RGD
              </span>
              <span className="text-base font-bold font-mono text-white mt-1 block">
                {formattedVirtualRgd}
              </span>
            </div>
            <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
              <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider">
                Sexo
              </span>
              <span className="text-base font-bold text-white mt-1 block">
                {virtualSexLabel}
              </span>
            </div>
            <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
              <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider flex items-center gap-1">
                <GitBranch className="w-3 h-3 text-[#D4AF37]" /> Descendentes no acervo
              </span>
              <span className="text-base font-bold text-[#D4AF37] mt-1 block">
                {virtualDescendants.length}
              </span>
            </div>
          </div>
        </div>

        <section id="genealogia">
          <PedigreeTree
            genealogy={subtree.genealogy}
            animalName={virtualPayload.name}
            animalRgd={virtualPayload.rgd}
            animalSex={virtualSexLabel}
            animalRace="NELORE"
            animalCategory="PO"
            animalPedigree={subtree.pedigree}
          />
        </section>

        {virtualDescendants.length > 0 && (
          <section className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2 border-b border-[#162B5B] pb-3">
              <GitBranch className="w-4 h-4 text-[#D4AF37]" />
              <h2 className="text-base font-bold text-white">
                Descendentes cadastrados no acervo ({virtualDescendants.length})
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {virtualDescendants.map(({ animal: descAnimal, slotLabel }) => (
                <Link
                  key={descAnimal.id}
                  href={`/animais/${descAnimal.id}`}
                  className="p-3 rounded-xl bg-[#07132D] border border-[#162B5B] hover:border-[#D4AF37] transition-colors flex items-center justify-between gap-3 group"
                >
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white group-hover:text-[#D4AF37] truncate block">
                      {formatAnimalDisplayName(descAnimal.name, descAnimal.alternativeName)}
                    </span>
                    <span className="text-[11px] text-gray-400 block">
                      Posição: <strong className="text-gray-200">{slotLabel}</strong>
                      {descAnimal.rgd ? ` · RGD ${descAnimal.rgd}` : ""}
                    </span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#D4AF37] shrink-0" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    );
  }

  const enrichedAnimal = enrichAnimalWithResolvedGenealogy(
    animal,
    catalogIndex.byId,
    catalogIndex.byRgd,
    { preserveResolvedInPedigree: true, catalogByName: catalogIndex.byName }
  );

  const descendants = findDescendantsForAncestor(
    { id: animal.id, name: animal.name, rgd: animal.rgd, sex: animal.sex },
    catalogIndex.byId,
    catalogIndex.byRgd,
    catalogIndex.byName
  );

  const displayName = formatAnimalDisplayName(animal.name, animal.alternativeName);
  const formattedRgd = formatUnknownValue(animal.rgd);
  const formattedBirth = formatDateBR(animal.birthDate);
  const formattedLineage = formatUnknownValue(animal.lineage);
  const safeTechnicalHtml = sanitizeRichHtml(
    animal.technicalComment
      ? animal.technicalComment.includes("<")
        ? animal.technicalComment
        : animal.technicalComment.replace(/\n/g, "<br/>")
      : ""
  );
  const hasTechnicalComment = safeTechnicalHtml.replace(/<[^>]*>/g, "").trim().length > 0;

  // Galeria unificada
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let galleryPhotos: any[] = [];
  if (animal.images && animal.images.length > 0) {
    galleryPhotos = animal.images.map((img) => ({
      id: img.id,
      url: img.url,
      caption: img.caption,
      sortOrder: img.sortOrder,
    }));
  } else {
    try {
      const parsed = JSON.parse(animal.gallery || "[]");
      if (Array.isArray(parsed) && parsed.length > 0) {
        galleryPhotos = parsed.map((url: string, idx: number) => ({
          url,
          caption: idx === 0 ? "Foto principal" : null,
          sortOrder: idx + 1,
        }));
      }
    } catch {
      galleryPhotos = [];
    }
  }

  if (galleryPhotos.length === 0 && animal.imageUrl) {
    galleryPhotos = [{ url: animal.imageUrl, caption: "Foto oficial", sortOrder: 1 }];
  }

  const mainPhotoUrl =
    animal.images.find((img) => img.isMain)?.url ||
    animal.imageUrl ||
    galleryPhotos[0]?.url ||
    "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80";

  const serializableAnimal = JSON.parse(JSON.stringify(enrichedAnimal));

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-16">
      {/* Barra de Navegação Superior */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/animais"
          className="inline-flex items-center gap-2 text-xs font-semibold text-gray-400 hover:text-[#D4AF37] transition-colors bg-[#0B1B3D] border border-[#162B5B] px-3.5 py-2 rounded-lg"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Voltar para Lista de Animais</span>
        </Link>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">RGD:</span>
            <span className="font-mono text-xs font-bold text-[#D4AF37] bg-[#162B5B]/50 px-2.5 py-1 rounded border border-[#162B5B]">
              {formattedRgd}
            </span>
          </div>
          <AnimalDetailActions
            animalData={serializableAnimal}
            mode="edit"
            descendantsCount={descendants.length}
          />
        </div>
      </div>

      {/* HERO SECTION: FOTO PRINCIPAL & IDENTIFICAÇÃO (2 Colunas Desktop / 1 Coluna Mobile) */}
      <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-3xl p-6 lg:p-8 shadow-xl relative overflow-hidden">
        {/* Glow decorativo de fundo */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Coluna da Imagem Principal */}
          <div className="lg:col-span-5 flex flex-col items-center">
            <div className="relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-[#162B5B] shadow-2xl bg-slate-950 group">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mainPhotoUrl}
                alt={displayName}
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B3D] via-transparent to-transparent opacity-60" />

              {/* Badge de Genearca */}
              <div className="absolute top-3 left-3">
                <span className="px-3 py-1 text-xs font-bold rounded-lg bg-[#0B1B3D]/80 backdrop-blur-md text-[#D4AF37] border border-[#D4AF37]/40 flex items-center gap-1.5 shadow">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  {animal.category || "Genearca"}
                </span>
              </div>
            </div>

            {/* Botão "Ver mais fotos" com Lightbox Modal */}
            <AnimalPageClient
              photos={galleryPhotos}
              animalName={displayName}
              photoCount={galleryPhotos.length}
            />
          </div>

          {/* Coluna de Informações e Identificação */}
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div>
              {/* Badges superiores */}
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#162B5B] text-[#D4AF37] border border-[#D4AF37]/30">
                  Linhagem: {formattedLineage}
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-[#162B5B]/50 text-gray-300 border border-[#162B5B]">
                  {animal.race || "Nelore PO"}
                </span>
                {Boolean(readPedigree(animal.pedigree).isNewOption) && (
                  <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-amber-500/15 text-[#D4AF37] border border-[#D4AF37]/50 flex items-center gap-1.5 shadow">
                    <Dna className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Nova Opção (Pai Biológico)
                  </span>
                )}
              </div>

              {/* NOME DO ANIMAL + APELIDO */}
              <h1 className="text-3xl lg:text-4xl font-extrabold text-white tracking-tight leading-tight">
                {displayName}
              </h1>
            </div>

            {/* Grid de Dados Cadastrais Principais */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
                <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider flex items-center gap-1">
                  <Tag className="w-3 h-3 text-[#D4AF37]" />
                  RGD
                </span>
                <span className="text-base font-bold font-mono text-white mt-1 block">
                  {formattedRgd}
                </span>
              </div>

              <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
                <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-[#D4AF37]" />
                  Nascimento
                </span>
                <span className="text-base font-bold text-white mt-1 block">
                  {formattedBirth}
                </span>
              </div>

              <div className="bg-[#07132D] p-3.5 rounded-xl border border-[#162B5B]">
                <span className="text-[11px] text-gray-400 uppercase font-semibold tracking-wider flex items-center gap-1">
                  <Dna className="w-3 h-3 text-[#D4AF37]" />
                  Linhagem
                </span>
                <span className="text-base font-bold text-white mt-1 block truncate">
                  {formattedLineage}
                </span>
              </div>
            </div>

            {/* Destaque Histórico Rápido */}
            {animal.historicalInfo && (
              <div className="p-3.5 rounded-xl bg-[#162B5B]/30 border border-[#162B5B] text-xs text-gray-300 leading-relaxed whitespace-pre-wrap">
                <span className="text-[#D4AF37] font-bold block mb-1">Registro Histórico:</span>
                {animal.historicalInfo}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* SEÇÃO 1: GENEALOGIA HIERÁRQUICA */}
      <section id="genealogia">
        <PedigreeTree
          animalId={animal.id}
          genealogy={enrichedAnimal.genealogy}
          animalName={displayName}
          animalRgd={animal.rgd}
          animalSex={animal.sex}
          animalBirthDate={animal.birthDate}
          animalRace={animal.race}
          animalCategory={animal.category}
          animalPedigree={enrichedAnimal.pedigree}
          snapshot={readABCZSnapshot(animal.pedigree)}
        />
      </section>

      {descendants.length > 0 && (
        <section id="descendentes" className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#162B5B] pb-3">
            <GitBranch className="w-4 h-4 text-[#D4AF37]" />
            <h2 className="text-base font-bold text-white">
              Progênie &amp; Descendentes no Acervo ({descendants.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {descendants.map(({ animal: descAnimal, slotLabel }) => (
              <Link
                key={descAnimal.id}
                href={`/animais/${descAnimal.id}`}
                className="p-3 rounded-xl bg-[#07132D] border border-[#162B5B] hover:border-[#D4AF37] transition-colors flex items-center justify-between gap-3 group"
              >
                <div className="min-w-0">
                  <span className="text-xs font-bold text-white group-hover:text-[#D4AF37] truncate block">
                    {formatAnimalDisplayName(descAnimal.name, descAnimal.alternativeName)}
                  </span>
                  <span className="text-[11px] text-gray-400 block">
                    É <strong className="text-gray-200">{slotLabel}</strong> deste exemplar
                    {descAnimal.rgd ? ` · RGD ${descAnimal.rgd}` : ""}
                  </span>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-gray-400 group-hover:text-[#D4AF37] shrink-0" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* SEÇÃO 2: MEDIDAS BIOMÉTRICAS (8 MEDIDAS) */}
      <section id="medidas">
        <MeasurementsGrid measurements={animal.measurements} />
      </section>

      {/* SEÇÃO 3: PREMIAÇÕES */}
      <section id="premiacoes">
        <AwardsTimeline awards={animal.awards} />
      </section>

      {/* SEÇÃO 4: COMENTÁRIO TÉCNICO & HISTÓRIA (OPCIONAL) */}
      {hasTechnicalComment && (
        <section id="comentario" className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 lg:p-8 shadow-sm overflow-hidden">
          <div className="flex items-center gap-2.5 mb-5 border-b border-[#162B5B] pb-4">
            <div className="p-2 rounded-lg bg-[#162B5B]/60 text-[#D4AF37]">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">Comentário Técnico e Avaliação</h2>
              <p className="text-xs text-gray-400">Importância racial, conformação física e progênie</p>
            </div>
          </div>

          <div className="w-full max-w-full overflow-hidden break-words text-gray-200 text-sm leading-relaxed font-normal">
            <div
              className="text-left leading-relaxed text-gray-300 break-words [overflow-wrap:anywhere]"
              dangerouslySetInnerHTML={{
                __html: safeTechnicalHtml,
              }}
            />
          </div>
        </section>
      )}
    </div>
  );
}
