"use client";

import React from "react";
import { Award, Trophy, MapPin, Calendar } from "lucide-react";

export interface AwardItemData {
  id?: string;
  title?: string | null;
  event?: string | null;
  location?: string | null;
  year?: string | null;
  description: string;
  sortOrder?: number;
}

interface AwardsTimelineProps {
  awards?: AwardItemData[];
}

export function AwardsTimeline({ awards = [] }: AwardsTimelineProps) {
  if (!awards || awards.length === 0) {
    return null;
  }

  // Ordena por sortOrder ou ordem do array
  const sortedAwards = [...awards].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));

  // Extrai e normaliza todas as linhas de tópicos
  const topics: { text: string; details?: string }[] = [];

  sortedAwards.forEach((award) => {
    const raw = (award.title || award.description || "").trim();
    if (!raw) return;

    // Se o texto tiver múltiplas linhas, divide em tópicos separados
    const lines = raw.split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);

    const hasDetails = Boolean(award.event || award.location || award.year);
    const details = hasDetails
      ? [award.event, award.location, award.year].filter(Boolean).join(" • ")
      : undefined;

    if (lines.length > 1) {
      lines.forEach((l) => topics.push({ text: l }));
    } else {
      topics.push({ text: lines[0] || raw, details });
    }
  });

  if (topics.length === 0) {
    return null;
  }

  return (
    <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 lg:p-8 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 border-b border-[#162B5B] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#162B5B]/60 text-[#D4AF37]">
            <Trophy className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">Premiações e Conquistas</h2>
            <p className="text-xs text-gray-400">Títulos em pistas e grandes campeonatos</p>
          </div>
        </div>

        <span className="px-3 py-1 text-xs font-bold rounded-full bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30 flex items-center gap-1.5">
          <Trophy className="w-3.5 h-3.5" />
          <span>{topics.length} {topics.length > 1 ? "Tópicos" : "Tópico"}</span>
        </span>
      </div>

      {/* Lista em Formato de Tópicos (Bullet Points) */}
      <ul className="space-y-3.5 pl-1">
        {topics.map((topic, index) => (
          <li
            key={index}
            className="flex items-start gap-3 text-sm text-gray-200 leading-relaxed group"
          >
            {/* Marcador de Tópico (Bullet point dourado) */}
            <span className="w-2 h-2 rounded-full bg-[#D4AF37] mt-2 flex-shrink-0 shadow-[0_0_8px_rgba(212,175,55,0.7)] group-hover:scale-125 transition-transform" />
            <div className="flex-1">
              <span className="text-gray-200 font-normal leading-relaxed">
                {topic.text}
              </span>
              {topic.details && (
                <span className="text-xs text-gray-400 ml-2">
                  ({topic.details})
                </span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
