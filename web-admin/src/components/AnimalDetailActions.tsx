"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, CheckCircle2 } from "lucide-react";
import { AnimalFormModal } from "@/components/AnimalFormModal";

interface AnimalDetailActionsProps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  animalData: Record<string, any>;
  mode?: "edit" | "create-from-virtual";
  descendantsCount?: number;
}

export function AnimalDetailActions({
  animalData,
  mode = "edit",
  descendantsCount = 0,
}: AnimalDetailActionsProps) {
  const router = useRouter();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSuccess = () => {
    setIsModalOpen(false);
    setSavedNotice(true);
    router.refresh();
    window.setTimeout(() => setSavedNotice(false), 5000);
  };

  return (
    <>
      <div className="flex items-center gap-2.5 flex-wrap">
        {savedNotice && (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/40 px-3 py-1.5 rounded-lg">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            {descendantsCount > 0
              ? `Salvo e sincronizado em ${descendantsCount} descendente${descendantsCount > 1 ? "s" : ""}`
              : "Alterações salvas com sucesso"}
          </span>
        )}

        <button
          type="button"
          onClick={() => setIsModalOpen(true)}
          className="inline-flex items-center gap-2 text-xs font-bold text-[#07132D] bg-[#D4AF37] hover:bg-[#e3c04d] transition-colors px-4 py-2 rounded-lg shadow-sm cursor-pointer"
        >
          {mode === "edit" ? (
            <>
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Animal</span>
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar no Acervo</span>
            </>
          )}
        </button>
      </div>

      <AnimalFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSuccess={handleSuccess}
        initialData={animalData}
      />
    </>
  );
}
