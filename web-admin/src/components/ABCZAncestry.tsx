import React from "react";
import { type AncestorData, type GenealogyRecord } from "@/lib/genealogy/genealogy-provider";

function identification(node: GenealogyRecord["animal"]) {
  return [node.rgd && `RGD: ${node.rgd}`, node.serieAlfa && node.rgn && `SUI: ${node.serieAlfa} / ${node.rgn}`].filter(Boolean).join(" · ") || "Identificadores não informados";
}

function Branch({ node, label, depth }: { node: AncestorData | null; label: string; depth: number }) {
  if (!node) return <li className="text-gray-500 text-xs">{label}: sem informação disponível</li>;
  return <li className="text-xs text-gray-300 space-y-1">
    <span className="text-[#D4AF37]">{label}:</span> {node.name || "Nome não informado"} <span className="text-gray-400">({identification(node)})</span>
    {depth < 6 && (node.father || node.mother) && <ul className="ml-3 pl-3 border-l border-[#162B5B] space-y-1"><Branch node={node.father} label={`Pai de ${node.name || label}`} depth={depth + 1} /><Branch node={node.mother} label={`Mãe de ${node.name || label}`} depth={depth + 1} /></ul>}
  </li>;
}

export function ABCZAncestry({ record, ancestorsOnly = false }: { record: GenealogyRecord; ancestorsOnly?: boolean }) {
  return <div className="space-y-2" aria-label="Ascendência retornada pela ABCZ">
    {!ancestorsOnly && <><p className="text-sm font-bold text-white">{record.animal.name || "Nome não informado"}</p><p className="text-xs text-gray-400">{identification(record.animal)} · {record.animal.race || "Raça não informada"} / {record.animal.bloodGrade || "Grau não informado"} / {record.animal.sex || "Sexo não informado"} · Nascimento: {record.animal.birthDate || "ND"}</p></>}
    <ul className="space-y-3"><Branch node={record.father} label="Pai" depth={1} /><Branch node={record.mother} label="Mãe" depth={1} /></ul>
    <p className="text-[11px] text-gray-400">Fonte: ABCZ · Consulta: {new Date(record.updatedAt).toLocaleString("pt-BR")} · Somente vínculos confirmados pela fonte.</p>
  </div>;
}
