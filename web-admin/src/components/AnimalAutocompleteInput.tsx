"use client";

import React, { useState, useEffect, useRef } from "react";
import { Search, Loader2, X, Dna, ShieldCheck, ExternalLink, AlertTriangle, CheckCircle2 } from "lucide-react";
import { formatAnimalDisplayName, formatDateBR } from "@/lib/formatters";
import type { ResolvedGenealogyTree } from "@/lib/genealogy/smart-genealogy";

export interface AnimalAncestorResult {
  id: string;
  name: string;
  alternativeName?: string | null;
  rgd?: string | null;
  sex?: string;
  category?: string;
  lineage?: string | null;
  breeder?: string | null;
  birthDate?: string | null;
  imageUrl?: string;
  genealogy?: {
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
  } | null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pedigree?: any;
  resolvedTree?: ResolvedGenealogyTree;
  wouldCreateCycle?: boolean;
  cycleReason?: string | null;
}

export interface AnimalAutocompleteInputProps {
  value: string;
  onChange: (value: string) => void;
  onSelectAnimal?: (animal: AnimalAncestorResult) => void;
  linkedAnimalId?: string | null;
  onClearLink?: () => void;
  placeholder?: string;
  sex?: "M" | "F";
  excludeId?: string;
  className?: string;
  inputClassName?: string;
  disabled?: boolean;
}

export function AnimalAutocompleteInput({
  value,
  onChange,
  onSelectAnimal,
  linkedAnimalId,
  onClearLink,
  placeholder = "Digite o nome ou RGD do animal...",
  sex,
  excludeId,
  className = "",
  inputClassName = "",
  disabled = false,
}: AnimalAutocompleteInputProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [suggestions, setSuggestions] = useState<AnimalAncestorResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Fecha ao clicar fora
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Busca sugestões com debounce de 150ms
  const fetchSuggestions = (query: string) => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);

    debounceTimerRef.current = setTimeout(async () => {
      try {
        const params = new URLSearchParams();
        params.set("q", trimmed);
        if (sex) params.set("sex", sex);
        if (excludeId) params.set("excludeId", excludeId);

        const res = await fetch(`/api/animais/search-ancestor?${params.toString()}`);
        if (res.ok) {
          const data: AnimalAncestorResult[] = await res.json();
          setSuggestions(data);
          setIsOpen(data.length > 0);
          setHighlightedIndex(-1);
        } else {
          setSuggestions([]);
        }
      } catch (err) {
        console.error("Erro no autocomplete de animais:", err);
        setSuggestions([]);
      } finally {
        setIsLoading(false);
      }
    }, 150);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newVal = e.target.value;
    if (linkedAnimalId && onClearLink) {
      onClearLink();
    }
    onChange(newVal);
    fetchSuggestions(newVal);
  };

  const handleSelect = (animal: AnimalAncestorResult) => {
    if (animal.wouldCreateCycle) return;
    onChange(animal.name);
    setIsOpen(false);
    setSuggestions([]);
    if (onSelectAnimal) {
      onSelectAnimal(animal);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightedIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter" && highlightedIndex >= 0) {
      e.preventDefault();
      handleSelect(suggestions[highlightedIndex]);
    } else if (e.key === "Escape") {
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className={`relative w-full ${className}`}>
      <div className="relative flex items-center">
        <input
          type="text"
          value={value}
          onChange={handleInputChange}
          onFocus={() => {
            if (value.trim().length >= 2 && suggestions.length > 0) {
              setIsOpen(true);
            }
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          disabled={disabled}
          autoComplete="off"
          className={`w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-1.5 text-xs focus:outline-none focus:border-[#D4AF37] pr-8 ${inputClassName}`}
        />

        <div className="absolute right-2.5 flex items-center gap-1 pointer-events-none">
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 text-[#D4AF37] animate-spin" />
          ) : linkedAnimalId ? (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Search className="w-3.5 h-3.5 text-gray-500" />
          )}
        </div>
      </div>

      {linkedAnimalId && (
        <div className="mt-1 flex items-center justify-between gap-2 px-2 py-1 rounded-md bg-emerald-500/10 border border-emerald-500/30 text-[10px]">
          <span className="text-emerald-300 font-semibold flex items-center gap-1 truncate">
            <CheckCircle2 className="w-3 h-3 text-emerald-400 flex-shrink-0" />
            Cadastro vinculado (ID: {linkedAnimalId.slice(0, 8)}…)
          </span>
          <div className="flex items-center gap-2 flex-shrink-0">
            <a
              href={`/animais/${linkedAnimalId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#D4AF37] hover:underline inline-flex items-center gap-0.5"
              title="Abrir ficha do ancestral em nova aba"
            >
              Ver perfil <ExternalLink className="w-2.5 h-2.5" />
            </a>
            {onClearLink && (
              <button
                type="button"
                onClick={onClearLink}
                className="text-gray-400 hover:text-red-300 inline-flex items-center gap-0.5"
                title="Remover vínculo e manter apenas texto"
              >
                <X className="w-3 h-3" /> Desvincular
              </button>
            )}
          </div>
        </div>
      )}

      {/* DROPDOWN DE SUGESTÕES ESTILO GOOGLE */}
      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-50 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl bg-[#07132D] border border-[#162B5B] shadow-2xl backdrop-blur-md divide-y divide-[#162B5B]/50 animate-in fade-in duration-150">
          <div className="px-3 py-1.5 bg-[#0B1B3D] text-[10px] font-bold text-gray-400 uppercase tracking-wider flex items-center justify-between">
            <span>Sugestões da Base de Dados</span>
            <span className="text-[#D4AF37] lowercase font-normal">clique para vincular e preencher linhagem</span>
          </div>

          {suggestions.map((item, idx) => {
            const isHighlighted = idx === highlightedIndex;
            const displayName = formatAnimalDisplayName(item.name, item.alternativeName);
            const resolvedCount = item.resolvedTree?.ancestorCount || 0;
            const hasGenealogyData = resolvedCount > 0 || Boolean(
              item.genealogy?.fatherName ||
              item.genealogy?.motherName ||
              item.pedigree?.abcz?.genealogy?.father?.name
            );
            const blocked = Boolean(item.wouldCreateCycle);

            return (
              <div
                key={item.id}
                onClick={() => handleSelect(item)}
                onMouseEnter={() => setHighlightedIndex(idx)}
                className={`p-2.5 flex items-center gap-3 transition-colors ${
                  blocked
                    ? "opacity-55 cursor-not-allowed bg-red-950/20 text-gray-400"
                    : isHighlighted
                      ? "bg-[#162B5B] text-white cursor-pointer"
                      : "hover:bg-[#162B5B]/60 text-gray-200 cursor-pointer"
                }`}
              >
                {/* Miniatura ou Ícone */}
                <div className="w-8 h-8 rounded-lg overflow-hidden border border-[#162B5B] bg-slate-900 flex-shrink-0 flex items-center justify-center">
                  {item.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Dna className="w-4 h-4 text-[#D4AF37]" />
                  )}
                </div>

                {/* Dados do Animal */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {displayName}
                    </span>
                    {item.rgd && (
                      <span className="text-[10px] font-mono font-bold bg-[#0B1B3D] text-[#D4AF37] px-1.5 py-0.2 rounded border border-[#D4AF37]/30">
                        {item.rgd}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5 text-[10px] text-gray-400">
                    {item.category && <span>{item.category}</span>}
                    {item.breeder && <span>• {item.breeder}</span>}
                    {item.birthDate && <span>• Nasc.: {formatDateBR(item.birthDate)}</span>}
                    {item.lineage && <span>• Linhagem {item.lineage}</span>}
                    {blocked ? (
                      <span className="text-red-400 flex items-center gap-0.5 font-semibold">
                        • <AlertTriangle className="w-3 h-3 inline" /> Geraria ciclo genealógico
                      </span>
                    ) : hasGenealogyData && (
                      <span className="text-emerald-400 flex items-center gap-0.5 font-semibold">
                        • ⚡ {resolvedCount > 0 ? `${resolvedCount} ancestrais na linhagem` : "Linhagem pronta"}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
