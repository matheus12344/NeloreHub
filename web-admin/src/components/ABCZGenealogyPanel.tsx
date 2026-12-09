"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Dna, RefreshCw, ChevronDown, ChevronUp, Clock } from "lucide-react";
import { type ABCZSnapshot, type GenealogyCandidate, type GenealogyFields, type GenealogyQuery, ancestorRoles, normalizeIdentifier } from "@/lib/genealogy/genealogy-provider";
import { ABCZAncestry } from "./ABCZAncestry";

interface Props {
  rgd: string;
  isEditing: boolean;
  animalId?: string;
  snapshot?: ABCZSnapshot;
  fields: GenealogyFields;
  onApply: (candidate: GenealogyCandidate, replace: boolean) => void;
  defaultCollapsed?: boolean;
}

export function ABCZGenealogyPanel({ rgd, isEditing, animalId, snapshot, fields, onApply, defaultCollapsed = false }: Props) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [mode, setMode] = useState<"rgd" | "sui">(snapshot?.genealogy.animal.serieAlfa ? "sui" : "rgd");
  const [serieAlfa, setSerieAlfa] = useState(snapshot?.genealogy.animal.serieAlfa || "");
  const [rgn, setRgn] = useState(snapshot?.genealogy.animal.rgn || "");
  const [race, setRace] = useState(snapshot?.genealogy.animal.race || "");
  const [bloodGrade, setBloodGrade] = useState(snapshot?.genealogy.animal.bloodGrade || "");
  const [sex, setSex] = useState(snapshot?.genealogy.animal.sex || "");
  const [automatic, setAutomatic] = useState(!isEditing);
  const [searchLoading, setLoading] = useState(false);
  const [searchMessage, setMessage] = useState("");
  const [searchCandidates, setCandidates] = useState<GenealogyCandidate[]>([]);
  const [resultKey, setResultKey] = useState("");
  const [selected, setSelected] = useState<number | null>(null);
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const attempted = useRef(new Set<string>());
  const key = JSON.stringify(mode === "sui" ? { mode, serieAlfa: normalizeIdentifier(serieAlfa), rgn: normalizeIdentifier(rgn) } :
    { mode, rgd: normalizeIdentifier(rgd), race: normalizeIdentifier(race), bloodGrade: normalizeIdentifier(bloodGrade), sex });
  const query = JSON.parse(key) as GenealogyQuery;
  const candidates = resultKey === key ? searchCandidates : [];
  const loading = resultKey === key && searchLoading;
  const message = resultKey === key ? searchMessage : "";
  const identifier = (value: string, max = 30) => Boolean(value && value.length <= max && /^[A-Z0-9-]+$/.test(value));
  const valid = query.mode === "sui" ? identifier(query.serieAlfa, 12) && identifier(query.rgn) :
    identifier(query.rgd) && identifier(query.race, 12) && identifier(query.bloodGrade, 12) && (query.sex === "M" || query.sex === "F");

  const search = useCallback(async (refresh: boolean) => {
    const id = ++sequence.current;
    controller.current?.abort();
    const abort = new AbortController();
    abort.signal.addEventListener("abort", () => setLoading(false), { once: true });
    controller.current = abort;
    attempted.current.add(key);
    setResultKey(key);
    setLoading(true); setCandidates([]); setSelected(null); setMessage("Consultando informações na ABCZ...");
    try {
      const response = await fetch("/api/genealogy", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: JSON.parse(key), animalId, refresh }), signal: abort.signal });
      const data = await response.json();
      if (sequence.current !== id || abort.signal.aborted) return;
      if (!response.ok) { setMessage(data.error || "Falha na consulta. Tente novamente."); return; }
      setCandidates(data.candidates || []);
      setSelected(data.candidates?.length === 1 ? 0 : null);
      setMessage(data.message || "Não encontramos uma genealogia correspondente na base consultada.");
    } catch {
      if (sequence.current === id && !abort.signal.aborted) setMessage("Não foi possível conectar à ABCZ. Tente novamente; o cadastro pode continuar normalmente.");
    } finally { if (sequence.current === id && !abort.signal.aborted) setLoading(false); }
  }, [key, animalId]);

  const cancelSearch = useCallback(() => {
    ++sequence.current;
    controller.current?.abort();
  }, []);

  useEffect(() => {
    cancelSearch();
    const timer = automatic && valid && !attempted.current.has(key) ? setTimeout(() => { void search(false); }, 700) : undefined;
    return () => { clearTimeout(timer); cancelSearch(); };
  }, [key, automatic, valid, search, cancelSearch]);

  const candidate = selected === null ? undefined : candidates[selected];
  const changes = candidate ? ancestorRoles.filter(role => {
    const node = candidate.genealogy[role];
    return node && ((node.name && node.name !== fields[`${role}Name`]) || (node.rgd && node.rgd !== fields[`${role}Rgd`]));
  }) : [];
  const occupied = ancestorRoles.some(role => fields[`${role}Name`] || fields[`${role}Rgd`]);
  const inputClass = "w-full bg-[#0B1B3D] border border-[#162B5B] text-white rounded-lg px-3 py-2 text-xs focus:outline-none focus:border-[#D4AF37]";
  const apply = (replace: boolean) => { if (candidate) { onApply(candidate, replace); setCandidates([]); setSelected(null); setMessage("Genealogia confirmada no formulário. Salve o animal para concluir a vinculação."); } };

  return (
    <section className="bg-[#07132D] border border-[#162B5B] p-4 rounded-xl space-y-3" aria-label="Consulta genealógica ABCZ">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#162B5B]/60 pb-2.5">
        <div className="flex items-center gap-2.5">
          <Dna className="w-4 h-4 text-[#D4AF37]" />
          <h3 className="text-xs font-bold text-white">Consulta Genealógica ABCZ</h3>
          <span className="px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-amber-500/15 text-amber-400 border border-amber-500/30 rounded-full flex items-center gap-1 shadow-sm">
            <Clock className="w-3 h-3 text-amber-400" />
            Em breve...
          </span>
        </div>
        <button
          type="button"
          onClick={() => setCollapsed(!collapsed)}
          className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-2.5 py-1 rounded-lg hover:bg-[#162B5B]/50 transition-colors"
          title={collapsed ? "Expandir consulta ABCZ" : "Recolher painel"}
        >
          <span>{collapsed ? "Mostrar opções da ABCZ" : "Recolher"}</span>
          {collapsed ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronUp className="w-3.5 h-3.5 text-gray-400" />}
        </button>
      </div>

      {collapsed ? (
        <p className="text-[11px] text-gray-400 leading-relaxed">
          A integração automática via webservice da ABCZ está em fase de homologação. Utilize os campos manuais abaixo para preencher as <strong>4 gerações da árvore genealógica</strong>.
        </p>
      ) : null}

      <div className={collapsed ? "hidden" : "space-y-3"}>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="text-xs text-gray-300">Consultar por<select aria-label="Modalidade ABCZ" value={mode} onChange={e => setMode(e.target.value as "rgd" | "sui")} className={inputClass}>
            <option value="rgd">RGD (animal sem SUI)</option><option value="sui">Série Alfa + RGN (SUI)</option>
          </select></label>
          {mode === "sui" ? <>
            <label className="text-xs text-gray-300">Série Alfa<input aria-label="Série Alfa" value={serieAlfa} onChange={e => setSerieAlfa(e.target.value)} maxLength={12} className={inputClass} /></label>
            <label className="text-xs text-gray-300">RGN<input aria-label="RGN" value={rgn} onChange={e => setRgn(e.target.value)} maxLength={30} className={inputClass} /></label>
          </> : <>
            <p className="text-xs text-gray-400 self-center">RGD do cadastro: <strong className="text-white">{rgd || "Não informado"}</strong></p>
            <label className="text-xs text-gray-300">Sigla da raça ABCZ<input aria-label="Sigla da raça ABCZ" value={race} onChange={e => setRace(e.target.value)} maxLength={12} className={inputClass} /></label>
            <label className="text-xs text-gray-300">Grau de sangue ABCZ<input aria-label="Grau de sangue ABCZ" value={bloodGrade} onChange={e => setBloodGrade(e.target.value)} maxLength={12} className={inputClass} /></label>
            <label className="text-xs text-gray-300">Sexo<select aria-label="Sexo ABCZ" value={sex} onChange={e => setSex(e.target.value)} className={inputClass}><option value="">Selecione</option><option value="M">Macho</option><option value="F">Fêmea</option></select></label>
          </>}
        </div>
        <p className="text-[11px] text-gray-400">Use as siglas oficiais. Busca por nome e SUI em campo único não são oferecidas por estas operações.</p>
        <div className="flex flex-wrap gap-3 items-center">
          <button type="button" disabled={!valid || loading} onClick={() => void search(isEditing || attempted.current.has(key))} className="bg-[#162B5B] text-white px-4 py-2 rounded-lg text-xs font-semibold disabled:opacity-40 flex items-center gap-2">
            {loading && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}{isEditing ? "Atualizar genealogia ABCZ" : "Consultar genealogia"}
          </button>
          <label className="text-xs text-gray-300 flex items-center gap-2"><input type="checkbox" checked={automatic} onChange={e => { setAutomatic(e.target.checked); setLoading(false); }} />Consulta automática</label>
        </div>
        <p role="status" aria-live="polite" className="text-xs text-gray-300">{message}</p>
        {snapshot && <p className="text-[11px] text-gray-400">Última consulta confirmada: {new Date(snapshot.genealogy.updatedAt).toLocaleString("pt-BR")}</p>}
        {candidates.length > 1 && <fieldset className="space-y-2"><legend className="text-xs text-[#D4AF37]">Selecione o registro correto</legend>{candidates.map((item, index) => <label key={index} className="flex gap-2 text-xs text-gray-300"><input type="radio" name="abcz-candidate" checked={selected === index} onChange={() => setSelected(index)} />{item.genealogy.animal.name || "Nome não informado"} — RGD: {item.genealogy.animal.rgd || "ND"} — SUI: {item.genealogy.animal.serieAlfa || "ND"} / {item.genealogy.animal.rgn || "ND"} — {item.genealogy.animal.race} / {item.genealogy.animal.bloodGrade} / {item.genealogy.animal.sex} — Nascimento: {item.genealogy.animal.birthDate || "ND"}</label>)}</fieldset>}
        {candidate && <div className="border border-[#D4AF37]/40 rounded-xl p-3 space-y-3">
          <ABCZAncestry record={candidate.genealogy} />
          <p className="text-xs text-gray-300">{changes.length ? `${changes.length} parentes com novas informações ou diferenças.` : "Os dados de pais e avós coincidem com o formulário."} Confira a árvore antes de confirmar.</p>
          {changes.map(role => <p className="text-[11px] text-gray-400" key={role}>{fields[`${role}Name`] || "Sem nome"} / {fields[`${role}Rgd`] || "Sem RGD"} → {candidate.genealogy[role]?.name || "Sem nome"} / {candidate.genealogy[role]?.rgd || "Sem RGD"}</p>)}
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => apply(false)} className="bg-[#D4AF37] text-[#0B1B3D] font-bold text-xs px-3 py-2 rounded-lg">Confirmar e preservar dados existentes</button>
            {occupied && <button type="button" onClick={() => apply(true)} className="border border-[#D4AF37] text-[#D4AF37] font-semibold text-xs px-3 py-2 rounded-lg">Confirmar substituição dos parentes apresentados</button>}
            <button type="button" onClick={() => { setCandidates([]); setSelected(null); }} className="text-gray-400 text-xs px-3 py-2">Descartar</button>
          </div>
        </div>}
      </div>
    </section>
  );
}
