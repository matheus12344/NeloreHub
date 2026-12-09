"use client";

import React from "react";
import Link from "next/link";
import { formatAnimalDisplayName, formatUnknownValue } from "@/lib/formatters";
import { Award, ChevronRight, Dna } from "lucide-react";

export interface AnimalCardProps {
  animal: {
    id: string;
    slug?: string | null;
    name: string;
    alternativeName?: string | null;
    rgd?: string | null;
    lineage?: string | null;
    imageUrl?: string | null;
    category?: string | null;
    awardsCount?: number;
    hasGenealogy?: boolean;
    isNewOption?: boolean;
  };
}

export function AnimalCard({ animal }: AnimalCardProps) {
  const displayName = formatAnimalDisplayName(animal.name, animal.alternativeName);
  const rgdDisplay = formatUnknownValue(animal.rgd);
  const lineageDisplay = formatUnknownValue(animal.lineage);
  const targetUrl = `/animais/${animal.slug || animal.id}`;

  return (
    <div className="bg-[#0B1B3D] border border-[#162B5B] hover:border-[#D4AF37]/60 rounded-xl overflow-hidden shadow-md hover:shadow-xl transition-all duration-300 flex flex-col group">
      {/* Imagem do Animal com overlay */}
      <div className="relative h-48 w-full overflow-hidden bg-slate-900">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={animal.imageUrl || "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80"}
          alt={displayName}
          className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-500"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0B1B3D] via-transparent to-transparent opacity-80" />

        {/* Badge de Linhagem */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5 items-start">
          <span className="px-2.5 py-1 text-xs font-semibold rounded-md bg-[#0B1B3D]/80 backdrop-blur-md text-[#D4AF37] border border-[#D4AF37]/30">
            {lineageDisplay !== "ND" ? `Linhagem ${lineageDisplay}` : "Linhagem ND"}
          </span>
          {animal.isNewOption && (
            <span
              className="px-2 py-0.5 rounded-md bg-amber-500/20 backdrop-blur-md text-[#D4AF37] border border-[#D4AF37]/50 flex items-center gap-1 text-[10px] font-bold shadow"
              title="Animal com Genealogia Nova Opção (Pai Biológico)"
            >
              <Dna className="w-3 h-3 text-[#D4AF37]" />
              Nova Opção
            </span>
          )}
        </div>

        {/* Badges de Genealogia / Premiações */}
        <div className="absolute top-3 right-3 flex gap-1.5">
          {animal.hasGenealogy && (
            <span
              className="p-1 rounded bg-[#162B5B]/80 text-[#D4AF37] border border-[#162B5B]"
              title="Genealogia cadastrada"
            >
              <Dna className="w-3.5 h-3.5" />
            </span>
          )}
          {animal.awardsCount && animal.awardsCount > 0 ? (
            <span
              className="p-1 rounded bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/30 flex items-center gap-1 text-[11px] px-1.5"
              title={`${animal.awardsCount} premiações registradas`}
            >
              <Award className="w-3.5 h-3.5" />
              <span className="font-bold">{animal.awardsCount}</span>
            </span>
          ) : null}
        </div>
      </div>

      {/* Conteúdo do Card */}
      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Nome e Apelido */}
          <h3 className="text-lg font-bold text-white tracking-wide group-hover:text-[#D4AF37] transition-colors line-clamp-1">
            {displayName}
          </h3>

          {/* Dados Resumidos */}
          <div className="mt-3 grid grid-cols-2 gap-2 text-xs text-gray-400">
            <div className="bg-[#07132D] p-2 rounded border border-[#162B5B]/60">
              <span className="block text-gray-400 text-[10px] uppercase tracking-wider">RGD</span>
              <span className="font-mono text-gray-200 font-medium">{rgdDisplay}</span>
            </div>
            <div className="bg-[#07132D] p-2 rounded border border-[#162B5B]/60">
              <span className="block text-gray-400 text-[10px] uppercase tracking-wider">Categoria</span>
              <span className="text-gray-200 font-medium truncate block">{animal.category || "Genearca"}</span>
            </div>
          </div>
        </div>

        {/* Botão de Ação */}
        <div className="mt-4 pt-3 border-t border-[#162B5B]/60 flex items-center justify-between">
          <Link
            href={targetUrl}
            prefetch={false}
            className="w-full inline-flex items-center justify-center gap-2 bg-[#162B5B] hover:bg-[#D4AF37] text-gray-200 hover:text-[#0B1B3D] py-2 px-3 rounded-lg text-xs font-semibold transition-all duration-200"
          >
            <span>Ver Ficha Completa</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
