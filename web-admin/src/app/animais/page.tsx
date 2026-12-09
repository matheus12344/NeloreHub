"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Plus,
  Search,
  Filter,
  RefreshCw,
  ExternalLink,
  Edit2,
  Trash2,
  LayoutGrid,
  List,
  Dna,
  Calendar,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
} from "lucide-react";
import { AnimalCard } from "@/components/AnimalCard";
import { formatAnimalDisplayName, formatUnknownValue, formatDateBR } from "@/lib/formatters";
import type { AdminCatalogItem } from "@/lib/admin-catalog";

const AnimalFormModal = dynamic(() => import("@/components/AnimalFormModal").then(module => module.AnimalFormModal), { ssr: false });
const pageSize = 30;

type SortField = "name" | "rgd" | "category" | "lineage" | "birthDate" | "father" | "maternalGrandfather";
type SortOrder = "asc" | "desc";

export default function AnimaisPage() {
  const [animais, setAnimais] = useState<AdminCatalogItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [lineageFilter, setLineageFilter] = useState("TODAS");
  const [viewMode, setViewMode] = useState<"table" | "cards">("table");

  // Filtros individuais do cabeçalho da tabela
  const [columnFilters, setColumnFilters] = useState({
    name: "",
    rgd: "",
    category: "",
    lineage: "",
    birthDate: "",
    father: "",
    maternalGrandfather: "",
  });

  // Ordenação de colunas
  const [sortField, setSortField] = useState<SortField>("name");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [selectedAnimal, setSelectedAnimal] = useState<any | null>(null);

  const fetchAnimais = useCallback(async () => {
    setIsLoading(true);
    setLoadError("");
    try {
      const res = await fetch("/api/animais?view=summary", { cache: "no-store" });
      if (!res.ok) throw new Error("Falha ao carregar o catálogo.");
      setAnimais(await res.json());
    } catch {
      setLoadError("Não foi possível carregar o catálogo. Use Atualizar lista para tentar novamente.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAnimais();
  }, [fetchAnimais]);

  const openNewModal = () => {
    setSelectedAnimal(null);
    setIsModalOpen(true);
  };

  const openEditModal = async (animal: AdminCatalogItem) => {
    if (editingId) return;
    setEditingId(animal.id);
    setLoadError("");
    try {
      const res = await fetch(`/api/animais/${encodeURIComponent(animal.id)}`, { cache: "no-store" });
      if (!res.ok) throw new Error("Ficha indisponível.");
      setSelectedAnimal(await res.json());
      setIsModalOpen(true);
    } catch {
      setLoadError("Não foi possível abrir a ficha para edição. Tente novamente.");
    } finally {
      setEditingId(null);
    }
  };

  const handleDelete = async (id: string, name: string) => {
    if (window.confirm(`Tem certeza que deseja excluir o exemplar ${name}?`)) {
      try {
        const res = await fetch(`/api/animais/${id}`, { method: "DELETE" });
        if (res.ok) {
          await fetchAnimais();
        } else {
          alert("Erro ao excluir o animal.");
        }
      } catch (error) {
        console.error("Erro ao excluir:", error);
      }
    }
  };

  const handleSort = (field: SortField) => {
    setPage(1);
    if (sortField === field) {
      setSortOrder(prev => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  // Listas únicas de categorias e linhagens disponíveis
  const availableCategories = useMemo(() => {
    return Array.from(
      new Set(
        animais
          .map((a) => a.category)
          .filter((c) => Boolean(c && String(c).trim()))
      )
    );
  }, [animais]);

  const availableLineages = useMemo(() => {
    return Array.from(
      new Set(
        animais
          .map((a) => a.lineage)
          .filter((l) => Boolean(l && l.trim() && l.toUpperCase() !== "ND"))
      )
    );
  }, [animais]);

  const hasActiveHeaderFilters = Boolean(
    columnFilters.name.trim() ||
    columnFilters.rgd.trim() ||
    columnFilters.category ||
    columnFilters.lineage ||
    columnFilters.birthDate.trim() ||
    columnFilters.father.trim() ||
    columnFilters.maternalGrandfather.trim()
  );

  const clearHeaderFilters = () => {
    setPage(1);
    setColumnFilters({
      name: "",
      rgd: "",
      category: "",
      lineage: "",
      birthDate: "",
      father: "",
      maternalGrandfather: "",
    });
  };

  const updateColumnFilter = (field: SortField, value: string) => {
    setColumnFilters(previous => ({ ...previous, [field]: value }));
    setPage(1);
  };

  const clearAllFilters = () => {
    setSearchTerm("");
    setLineageFilter("TODAS");
    clearHeaderFilters();
  };

  // Filtros locais em tempo real combinados + Ordenação
  const filteredAnimais = useMemo(() => {
    return animais.filter((a) => {
      // 1. Busca Geral da barra superior
      if (searchTerm.trim()) {
        const term = searchTerm.toLowerCase();
        const fatherStr = (a.father.name || "").toLowerCase();
        const matGfStr = (a.maternalGrandfather.name || "").toLowerCase();
        const matchesGlobal =
          (a.name && a.name.toLowerCase().includes(term)) ||
          (a.alternativeName && a.alternativeName.toLowerCase().includes(term)) ||
          (a.rgd && a.rgd.toLowerCase().includes(term)) ||
          (a.lineage && a.lineage.toLowerCase().includes(term)) ||
          (a.birthDate && a.birthDate.toLowerCase().includes(term)) ||
          fatherStr.includes(term) ||
          matGfStr.includes(term);

        if (!matchesGlobal) return false;
      }

      // 2. Filtro de Linhagem do cabeçalho da página
      if (lineageFilter !== "TODAS") {
        if (!a.lineage || !a.lineage.toUpperCase().includes(lineageFilter.toUpperCase())) {
          return false;
        }
      }

      // 3. Filtros no Cabeçalho da Tabela
      // 3.1 Filtro por Nome/Apelido
      if (columnFilters.name.trim()) {
        const term = columnFilters.name.toLowerCase();
        const nameMatch =
          (a.name && a.name.toLowerCase().includes(term)) ||
          (a.alternativeName && a.alternativeName.toLowerCase().includes(term));
        if (!nameMatch) return false;
      }

      // 3.2 Filtro por RGD
      if (columnFilters.rgd.trim()) {
        const term = columnFilters.rgd.toLowerCase();
        if (!a.rgd || !a.rgd.toLowerCase().includes(term)) return false;
      }

      // 3.3 Filtro por Categoria
      if (columnFilters.category) {
        if (!a.category || a.category !== columnFilters.category) return false;
      }

      // 3.4 Filtro por Linhagem
      if (columnFilters.lineage) {
        if (!a.lineage || a.lineage !== columnFilters.lineage) return false;
      }

      // 3.5 Filtro por Data de Nascimento
      if (columnFilters.birthDate.trim()) {
        const term = columnFilters.birthDate.toLowerCase();
        const formattedDate = formatDateBR(a.birthDate).toLowerCase();
        const rawDate = (a.birthDate || "").toLowerCase();
        if (!formattedDate.includes(term) && !rawDate.includes(term)) return false;
      }

      // 3.6 Filtro por Nome do Pai
      if (columnFilters.father.trim()) {
        const term = columnFilters.father.toLowerCase();
        const fatherName = (a.father.name || "").toLowerCase();
        const fatherRgd = (a.father.rgd || "").toLowerCase();
        if (!fatherName.includes(term) && !fatherRgd.includes(term)) return false;
      }

      // 3.7 Filtro por Nome do Avô Materno
      if (columnFilters.maternalGrandfather.trim()) {
        const term = columnFilters.maternalGrandfather.toLowerCase();
        const matGfName = (a.maternalGrandfather.name || "").toLowerCase();
        const matGfRgd = (a.maternalGrandfather.rgd || "").toLowerCase();
        if (!matGfName.includes(term) && !matGfRgd.includes(term)) return false;
      }

      return true;
    }).sort((a, b) => {
      let valA: string = "";
      let valB: string = "";

      switch (sortField) {
        case "name":
          valA = a.name || "";
          valB = b.name || "";
          break;
        case "rgd":
          valA = a.rgd || "";
          valB = b.rgd || "";
          break;
        case "category":
          valA = a.category || "";
          valB = b.category || "";
          break;
        case "lineage":
          valA = a.lineage || "";
          valB = b.lineage || "";
          break;
        case "birthDate":
          valA = a.birthDate || "";
          valB = b.birthDate || "";
          break;
        case "father":
          valA = a.father.name || "";
          valB = b.father.name || "";
          break;
        case "maternalGrandfather":
          valA = a.maternalGrandfather.name || "";
          valB = b.maternalGrandfather.name || "";
          break;
        default:
          return 0;
      }

      const comp = valA.localeCompare(valB, "pt-BR", { sensitivity: "base" });
      return sortOrder === "asc" ? comp : -comp;
    });
  }, [animais, searchTerm, lineageFilter, columnFilters, sortField, sortOrder]);
  const pageCount = Math.max(1, Math.ceil(filteredAnimais.length / pageSize));
  const currentPage = Math.min(page, pageCount);
  const visibleAnimais = filteredAnimais.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return (
    <div className="w-full max-w-[1600px] mx-auto space-y-6 pb-12">
      {/* Header Principal */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">
            Animais & Genearcas Nelore
          </h1>
          <p className="text-gray-400 text-sm mt-1">
            Gerenciamento do acervo genético, biometria oficial, genealogia e premiações.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Botão Alternar Visualização Tabela / Cards */}
          <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-lg p-1 flex items-center">
            <button
              onClick={() => setViewMode("table")}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === "table"
                  ? "bg-[#162B5B] text-[#D4AF37]"
                  : "text-gray-400 hover:text-white"
              }`}
              title="Visualização em Lista/Tabela"
            >
              <List className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode("cards")}
              className={`p-1.5 rounded-md transition-colors ${
                viewMode === "cards"
                  ? "bg-[#162B5B] text-[#D4AF37]"
                  : "text-gray-400 hover:text-white"
              }`}
              title="Visualização em Cards"
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
          </div>

          <button
            onClick={fetchAnimais}
            disabled={isLoading}
            className="bg-[#0B1B3D] border border-[#162B5B] hover:bg-[#162B5B] text-gray-300 p-2.5 rounded-lg transition-colors"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin text-[#D4AF37]" : ""}`} />
          </button>

          <button
            onClick={openNewModal}
            disabled={Boolean(editingId)}
            className="bg-gradient-to-r from-[#D4AF37] to-[#F4C430] hover:opacity-90 text-[#0B1B3D] px-5 py-2.5 rounded-lg font-bold text-xs transition-all shadow-lg shadow-[#D4AF37]/20 flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Novo Animal
          </button>
        </div>
      </div>

      {/* Toolbar: Busca Rápida e Filtro de Linhagem */}
      <div className="flex flex-col sm:flex-row gap-3 justify-between items-stretch sm:items-center">
        {/* Barra de Busca Geral */}
        <div className="relative flex-1 max-w-md">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="w-4 h-4 text-gray-400" />
          </span>
          <input
            type="text"
            placeholder="Buscar por Nome, RGD, Linhagem, Pai ou Avô..."
            value={searchTerm}
            onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-gray-200 rounded-lg pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:border-[#D4AF37] transition-all"
          />
        </div>

        {/* Filtro por Linhagem & Contador */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-400" />
            <select
              value={lineageFilter}
              onChange={(e) => { setLineageFilter(e.target.value); setPage(1); }}
              className="bg-[#0B1B3D] border border-[#162B5B] text-gray-200 rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#D4AF37]"
            >
              <option value="TODAS">Todas as Linhagens</option>
              {availableLineages.map((lin, idx) => (
                <option key={idx} value={String(lin)}>
                  {String(lin)}
                </option>
              ))}
            </select>
          </div>

          <div className="text-xs text-gray-400 bg-[#0B1B3D] border border-[#162B5B] px-3 py-2 rounded-lg font-mono">
            <span className="text-[#D4AF37] font-bold">{filteredAnimais.length}</span> de {animais.length} exemplares
          </div>
        </div>
      </div>
      {loadError && <p role="alert" className="text-sm text-amber-300">{loadError}</p>}

      {/* Visualização em CARDS */}
      {viewMode === "cards" && (
        <div>
          {isLoading ? (
            <div className="py-16 text-center text-gray-400">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-[#D4AF37]" />
              Carregando catálogo de animais...
            </div>
          ) : filteredAnimais.length === 0 ? (
            <div className="py-12 text-center text-gray-400 bg-[#0B1B3D] border border-[#162B5B] rounded-2xl">
              Nenhum exemplar encontrado para os filtros informados.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {visibleAnimais.map((animal) => (
                <AnimalCard
                  key={animal.id}
                  animal={animal}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Visualização em TABELA COM FILTROS NO CABEÇALHO */}
      {viewMode === "table" && (
        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-auto">
              <thead>
                {/* Linha 1: Títulos das Colunas com Ordenação */}
                <tr className="bg-[#162B5B]/40 border-b border-[#162B5B]">
                  {/* Animal */}
                  <th className="px-2.5 py-3 w-[22%] sm:w-[20%]">
                    <button
                      onClick={() => handleSort("name")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "name" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Animal</span>
                      {sortField === "name" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* RGD */}
                  <th className="px-2 py-3 w-[7%]">
                    <button
                      onClick={() => handleSort("rgd")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "rgd" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>RGD</span>
                      {sortField === "rgd" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Categoria */}
                  <th className="px-2 py-3 w-[10%]">
                    <button
                      onClick={() => handleSort("category")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "category" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Categoria</span>
                      {sortField === "category" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Linhagem */}
                  <th className="px-2 py-3 w-[11%]">
                    <button
                      onClick={() => handleSort("lineage")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "lineage" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Linhagem</span>
                      {sortField === "lineage" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Data de Nascimento */}
                  <th className="px-2 py-3 w-[11%]">
                    <button
                      onClick={() => handleSort("birthDate")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "birthDate" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Nascimento</span>
                      {sortField === "birthDate" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Nome do Pai */}
                  <th className="px-2 py-3 w-[16%]">
                    <button
                      onClick={() => handleSort("father")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "father" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Nome do Pai</span>
                      {sortField === "father" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Nome do Avô Materno */}
                  <th className="px-2 py-3 w-[16%]">
                    <button
                      onClick={() => handleSort("maternalGrandfather")}
                      className={`flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider transition-colors hover:text-white ${
                        sortField === "maternalGrandfather" ? "text-[#D4AF37]" : "text-gray-400"
                      }`}
                    >
                      <span>Avô Materno</span>
                      {sortField === "maternalGrandfather" ? (
                        sortOrder === "asc" ? <ArrowUp className="w-3 h-3 text-[#D4AF37]" /> : <ArrowDown className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 text-gray-500" />
                      )}
                    </button>
                  </th>

                  {/* Ações */}
                  <th className="px-2 py-3 w-[7%] text-right text-[11px] font-semibold text-gray-400 uppercase tracking-wider">
                    Ações
                  </th>
                </tr>

                {/* Linha 2: FILTROS NO CABEÇALHO DA TABELA */}
                <tr className="bg-[#0B1B3D]/95 border-b border-[#162B5B]">
                  {/* Filtro Animal */}
                  <th className="px-1.5 py-1.5 font-normal">
                    <input
                      type="text"
                      placeholder="Filtrar animal..."
                      value={columnFilters.name}
                      onChange={(e) => updateColumnFilter("name", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-2 py-1 placeholder:text-[10px] placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </th>

                  {/* Filtro RGD */}
                  <th className="px-1 py-1.5 font-normal">
                    <input
                      type="text"
                      placeholder="Filtrar RGD..."
                      value={columnFilters.rgd}
                      onChange={(e) => updateColumnFilter("rgd", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1.5 py-1 placeholder:text-[10px] placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </th>

                  {/* Filtro Categoria */}
                  <th className="px-1 py-1.5 font-normal">
                    <select
                      value={columnFilters.category}
                      onChange={(e) => updateColumnFilter("category", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1 py-1 focus:outline-none transition-colors"
                    >
                      <option value="">Todas</option>
                      {availableCategories.map((cat, idx) => (
                        <option key={idx} value={String(cat)}>
                          {String(cat)}
                        </option>
                      ))}
                    </select>
                  </th>

                  {/* Filtro Linhagem */}
                  <th className="px-1 py-1.5 font-normal">
                    <select
                      value={columnFilters.lineage}
                      onChange={(e) => updateColumnFilter("lineage", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1 py-1 focus:outline-none transition-colors"
                    >
                      <option value="">Todas</option>
                      {availableLineages.map((lin, idx) => (
                        <option key={idx} value={String(lin)}>
                          {String(lin)}
                        </option>
                      ))}
                    </select>
                  </th>

                  {/* Filtro Nascimento */}
                  <th className="px-1 py-1.5 font-normal">
                    <input
                      type="text"
                      placeholder="Data..."
                      value={columnFilters.birthDate}
                      onChange={(e) => updateColumnFilter("birthDate", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1.5 py-1 placeholder:text-[10px] placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </th>

                  {/* Filtro Pai */}
                  <th className="px-1 py-1.5 font-normal">
                    <input
                      type="text"
                      placeholder="Filtrar pai..."
                      value={columnFilters.father}
                      onChange={(e) => updateColumnFilter("father", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1.5 py-1 placeholder:text-[10px] placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </th>

                  {/* Filtro Avô Materno */}
                  <th className="px-1 py-1.5 font-normal">
                    <input
                      type="text"
                      placeholder="Filtrar avô..."
                      value={columnFilters.maternalGrandfather}
                      onChange={(e) => updateColumnFilter("maternalGrandfather", e.target.value)}
                      className="w-full bg-[#162B5B]/50 border border-[#162B5B] hover:border-[#D4AF37]/50 focus:border-[#D4AF37] text-white text-[11px] rounded px-1.5 py-1 placeholder:text-[10px] placeholder-gray-500 focus:outline-none transition-colors"
                    />
                  </th>

                  {/* Limpar Filtros */}
                  <th className="px-1 py-1.5 font-normal text-right">
                    {hasActiveHeaderFilters ? (
                      <button
                        onClick={clearHeaderFilters}
                        className="inline-flex items-center gap-1 text-[10px] text-[#D4AF37] hover:text-[#F4C430] bg-[#162B5B]/70 hover:bg-[#162B5B] px-1.5 py-1 rounded transition-colors font-medium border border-[#D4AF37]/30"
                        title="Limpar filtros do cabeçalho"
                      >
                        <X className="w-2.5 h-2.5" />
                        Limpar
                      </button>
                    ) : (
                      <span className="text-[10px] text-gray-500 italic block pr-1">Filtros</span>
                    )}
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[#162B5B]/60">
                {isLoading ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                      <RefreshCw className="w-7 h-7 animate-spin mx-auto mb-2 text-[#D4AF37]" />
                      Carregando dados da base NeloreHub...
                    </td>
                  </tr>
                ) : visibleAnimais.map((animal) => {
                  const displayName = formatAnimalDisplayName(
                    animal.name,
                    animal.alternativeName
                  );
                  const formattedRgd = formatUnknownValue(animal.rgd);
                  const formattedLineage = formatUnknownValue(animal.lineage);

                  // Data de Nascimento
                  const formattedBirthDate = formatDateBR(animal.birthDate);

                  const { name: fatherName, rgd: fatherRgd, href: fatherHref } = animal.father;
                  const { name: matGfName, rgd: matGfRgd, href: matGfHref } = animal.maternalGrandfather;

                  return (
                    <tr
                      key={animal.id}
                      className="hover:bg-[#162B5B]/20 transition-colors group"
                    >
                      {/* Animal e Foto */}
                      <td className="px-2.5 py-2">
                        <div className="flex items-center min-w-0">
                          <div className="h-8 w-8 flex-shrink-0 rounded-lg overflow-hidden border border-[#162B5B] bg-slate-900">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              loading="lazy"
                              decoding="async"
                              className="h-full w-full object-cover"
                              src={
                                animal.imageUrl ||
                                "https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80"
                              }
                              alt=""
                            />
                          </div>
                          <div className="ml-2.5 min-w-0">
                            <Link
                              href={`/animais/${animal.slug || animal.id}`}
                              prefetch={false}
                              className="text-xs font-bold text-white group-hover:text-[#D4AF37] transition-colors truncate block max-w-[140px] xl:max-w-[180px]"
                              title={displayName}
                            >
                              {displayName}
                            </Link>
                            {animal.isNewOption && (
                              <span className="inline-flex items-center gap-0.5 text-[9px] font-bold px-1 py-0.2 rounded bg-amber-500/15 text-[#D4AF37] border border-[#D4AF37]/30 mt-0.5">
                                🧬 Nova Opção
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* RGD */}
                      <td className="px-2 py-2 whitespace-nowrap text-[11px] text-gray-300 font-mono font-bold">
                        {formattedRgd}
                      </td>

                      {/* Categoria */}
                      <td className="px-2 py-2 whitespace-nowrap">
                        <span className="px-2 py-0.5 inline-flex text-[11px] font-semibold rounded bg-[#162B5B] text-gray-200 border border-[#162B5B]/60">
                          {animal.category || "Genearca"}
                        </span>
                      </td>

                      {/* Linhagem */}
                      <td className="px-2 py-2 whitespace-nowrap text-[11px] text-gray-300">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#162B5B]/50 text-gray-200 border border-[#162B5B]">
                          <Dna className="w-3 h-3 text-[#D4AF37]" />
                          {formattedLineage}
                        </span>
                      </td>

                      {/* Data de Nascimento */}
                      <td className="px-2 py-2 whitespace-nowrap text-[11px] text-gray-300">
                        {formattedBirthDate !== "ND" ? (
                          <div className="flex items-center gap-1 font-mono">
                            <Calendar className="w-3 h-3 text-[#D4AF37]" />
                            <span>{formattedBirthDate}</span>
                          </div>
                        ) : (
                          <span className="text-gray-500 font-mono">ND</span>
                        )}
                      </td>

                      {/* Nome do Pai */}
                      <td className="px-2 py-2 text-[11px] text-gray-200">
                        {fatherName && fatherHref ? (
                          <Link href={fatherHref} prefetch={false} className="min-w-0 block group/link" title={`Abrir ficha de ${fatherName}`}>
                            <span className="font-semibold text-white group-hover/link:text-[#D4AF37] transition-colors block truncate max-w-[125px] xl:max-w-[150px] underline-offset-2 group-hover/link:underline">
                              {fatherName}
                            </span>
                            {fatherRgd && (
                              <span className="text-[10px] text-blue-400 font-mono block">
                                RGD: {fatherRgd}
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span className="text-gray-500">-</span>
                        )}
                      </td>

                      {/* Nome do Avô Materno */}
                      <td className="px-2 py-2 text-[11px] text-gray-200">
                        {matGfName && matGfHref ? (
                          <Link href={matGfHref} prefetch={false} className="min-w-0 block group/link" title={`Abrir ficha de ${matGfName}`}>
                            <span className="font-semibold text-white group-hover/link:text-[#D4AF37] transition-colors block truncate max-w-[125px] xl:max-w-[150px] underline-offset-2 group-hover/link:underline">
                              {matGfName}
                            </span>
                            {matGfRgd && (
                              <span className="text-[10px] text-rose-300/80 font-mono block">
                                RGD: {matGfRgd}
                              </span>
                            )}
                          </Link>
                        ) : (
                          <span className="text-gray-500">-</span>
                        )}
                      </td>

                      {/* Ações */}
                      <td className="px-2 py-2 whitespace-nowrap text-right text-[11px] font-medium">
                        <div className="flex justify-end items-center gap-1">
                          {/* Ver Ficha Pública */}
                          <Link
                            href={`/animais/${animal.slug || animal.id}`}
                            prefetch={false}
                            className="text-gray-400 hover:text-[#D4AF37] bg-[#162B5B]/40 hover:bg-[#162B5B] p-1.5 rounded-lg transition-colors"
                            title="Ver Ficha Pública Completa"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>

                          {/* Editar */}
                          <button
                            onClick={() => openEditModal(animal)}
                            disabled={Boolean(editingId)}
                            className="text-gray-400 hover:text-[#D4AF37] bg-[#162B5B]/40 hover:bg-[#162B5B] p-1.5 rounded-lg transition-colors"
                            title="Editar Dados Técnicos"
                          >
                            {editingId === animal.id ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Edit2 className="w-3.5 h-3.5" />}
                          </button>

                          {/* Excluir */}
                          <button
                            onClick={() => handleDelete(animal.id, animal.name)}
                            className="text-gray-400 hover:text-red-400 bg-[#162B5B]/40 hover:bg-red-500/20 p-1.5 rounded-lg transition-colors"
                            title="Excluir Animal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}

                {!isLoading && filteredAnimais.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-gray-400">
                      <div className="flex flex-col items-center justify-center">
                        <p className="text-sm font-medium text-gray-300">
                          Nenhum animal cadastrado encontrado para os critérios pesquisados.
                        </p>
                        {hasActiveHeaderFilters && (
                          <button
                            onClick={clearAllFilters}
                            className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#D4AF37] hover:underline"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            Limpar todos os filtros da tabela
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!isLoading && pageCount > 1 && (
        <nav aria-label="Paginação do catálogo" className="flex flex-wrap items-center justify-end gap-3 text-sm text-gray-300">
          <span>Página {currentPage} de {pageCount}</span>
          <button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}
            className="rounded-lg border border-[#294675] px-3 py-2 disabled:opacity-40">Anterior</button>
          <button type="button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}
            className="rounded-lg border border-[#294675] px-3 py-2 disabled:opacity-40">Próxima</button>
        </nav>
      )}

      {isModalOpen && <AnimalFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={fetchAnimais}
        initialData={selectedAnimal}
      />}
    </div>
  );
}
