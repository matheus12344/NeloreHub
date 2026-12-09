"use client";

import React from "react";
import { formatUnknownValue } from "@/lib/formatters";
import { Ruler, Scale, Gauge } from "lucide-react";

export interface AnimalMeasurementsData {
  frontHeightCm?: number | null;
  rearHeightCm?: number | null;
  bodyLengthCm?: number | null;
  chestCircumferenceCm?: number | null;
  rumpLengthCm?: number | null;
  rumpWidthCm?: number | null;
  scrotalCircumferenceCm?: number | null;
  maxWeightKg?: number | null;
}

interface MeasurementsGridProps {
  measurements?: AnimalMeasurementsData | null;
}

export function MeasurementsGrid({ measurements }: MeasurementsGridProps) {
  const items = [
    {
      label: "Altura Anterior",
      sub: "Cernelha",
      value: formatUnknownValue(measurements?.frontHeightCm, "cm"),
      isAvailable: measurements?.frontHeightCm !== null && measurements?.frontHeightCm !== undefined,
    },
    {
      label: "Altura Posterior",
      sub: "Garupa",
      value: formatUnknownValue(measurements?.rearHeightCm, "cm"),
      isAvailable: measurements?.rearHeightCm !== null && measurements?.rearHeightCm !== undefined,
    },
    {
      label: "Comprimento Corporal",
      sub: "Espádua ao ísquio",
      value: formatUnknownValue(measurements?.bodyLengthCm, "cm"),
      isAvailable: measurements?.bodyLengthCm !== null && measurements?.bodyLengthCm !== undefined,
    },
    {
      label: "Perímetro Torácico",
      sub: "Caixa torácica",
      value: formatUnknownValue(measurements?.chestCircumferenceCm, "cm"),
      isAvailable: measurements?.chestCircumferenceCm !== null && measurements?.chestCircumferenceCm !== undefined,
    },
    {
      label: "Comprimento da Garupa",
      sub: "Ílio ao ísquio",
      value: formatUnknownValue(measurements?.rumpLengthCm, "cm"),
      isAvailable: measurements?.rumpLengthCm !== null && measurements?.rumpLengthCm !== undefined,
    },
    {
      label: "Largura da Garupa",
      sub: "Entre ílios",
      value: formatUnknownValue(measurements?.rumpWidthCm, "cm"),
      isAvailable: measurements?.rumpWidthCm !== null && measurements?.rumpWidthCm !== undefined,
    },
    {
      label: "Circunferência Escrotal",
      sub: "Andrológico",
      value: formatUnknownValue(measurements?.scrotalCircumferenceCm, "cm"),
      isAvailable: measurements?.scrotalCircumferenceCm !== null && measurements?.scrotalCircumferenceCm !== undefined,
    },
    {
      label: "Peso Máximo",
      sub: "Pesar adulto",
      value: formatUnknownValue(measurements?.maxWeightKg, "kg"),
      isAvailable: measurements?.maxWeightKg !== null && measurements?.maxWeightKg !== undefined,
      highlight: true,
    },
  ];

  return (
    <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 shadow-sm">
      {/* Header */}
      <div className="flex items-center justify-between mb-5 border-b border-[#162B5B] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-lg bg-[#162B5B]/60 text-[#D4AF37]">
            <Gauge className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">Medidas Corporais</h2>
            <p className="text-xs text-gray-400">Biometria e avaliação morfométrica oficial</p>
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-gray-400">
          <Ruler className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>8 Índices Padronizados</span>
        </div>
      </div>

      {/* Grid de Medidas */}
      <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {items.map((item, idx) => (
          <div
            key={idx}
            className={`p-4 rounded-xl border transition-all duration-200 flex flex-col justify-between ${
              item.highlight
                ? "bg-gradient-to-br from-[#162B5B]/80 to-[#0B1B3D] border-[#D4AF37]/50 shadow-md shadow-[#D4AF37]/10"
                : item.isAvailable
                ? "bg-[#07132D] border-[#162B5B] hover:border-[#D4AF37]/40"
                : "bg-[#07132D]/40 border-dashed border-[#162B5B]/50 opacity-70"
            }`}
          >
            <div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-gray-300">
                  {item.label}
                </span>
                {item.highlight && <Scale className="w-4 h-4 text-[#D4AF37]" />}
              </div>
              <span className="text-[11px] text-gray-400 block mt-0.5">
                {item.sub}
              </span>
            </div>

            <div className="mt-4 pt-2 border-t border-[#162B5B]/40 flex items-baseline justify-between">
              <span
                className={`text-lg font-bold font-mono tracking-tight ${
                  item.isAvailable
                    ? item.highlight
                      ? "text-[#D4AF37]"
                      : "text-white"
                    : "text-gray-400"
                }`}
              >
                {item.value}
              </span>
              {!item.isAvailable && (
                <span className="text-[10px] uppercase font-semibold text-gray-400 bg-[#162B5B]/30 px-1.5 py-0.5 rounded">
                  ND
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
