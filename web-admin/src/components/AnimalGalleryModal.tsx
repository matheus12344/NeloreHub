"use client";

import React, { useEffect } from "react";
import { X, ChevronLeft, ChevronRight, Image as ImageIcon } from "lucide-react";

export interface GalleryPhoto {
  id?: string;
  url: string;
  caption?: string | null;
  sortOrder?: number;
}

interface AnimalGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  photos: GalleryPhoto[];
  initialIndex?: number;
  animalName: string;
}

export function AnimalGalleryModal({
  isOpen,
  onClose,
  photos,
  initialIndex = 0,
  animalName,
}: AnimalGalleryModalProps) {
  const [currentIndex, setCurrentIndex] = React.useState(initialIndex);

  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex, isOpen]);

  // Navegação por teclado
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, currentIndex, photos.length]);

  if (!isOpen || photos.length === 0) return null;

  const currentPhoto = photos[currentIndex] || photos[0];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-md p-4 animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-label={`Galeria de fotos de ${animalName}`}
    >
      {/* Botão Fechar */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 z-50 text-gray-400 hover:text-white bg-[#0B1B3D]/80 hover:bg-[#162B5B] border border-[#162B5B] p-2.5 rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
        title="Fechar (ESC)"
      >
        <X className="w-6 h-6" />
      </button>

      {/* Header com Nome e Contador */}
      <div className="absolute top-4 left-4 z-40 bg-[#0B1B3D]/80 border border-[#162B5B] px-4 py-2 rounded-xl backdrop-blur-md flex items-center gap-3">
        <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
        <span className="text-white text-sm font-semibold truncate max-w-xs md:max-w-md">
          {animalName}
        </span>
        <span className="text-xs text-gray-400 font-mono border-l border-[#162B5B] pl-3">
          {currentIndex + 1} de {photos.length}
        </span>
      </div>

      {/* Botão Anterior */}
      {photos.length > 1 && (
        <button
          onClick={handlePrev}
          className="absolute left-4 top-1/2 -translate-y-1/2 z-40 bg-[#0B1B3D]/80 hover:bg-[#162B5B] text-white p-3 rounded-full border border-[#162B5B] hover:border-[#D4AF37] transition-all focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          title="Foto anterior (Seta para a esquerda)"
        >
          <ChevronLeft className="w-6 h-6" />
        </button>
      )}

      {/* Imagem Central em Destaque */}
      <div className="max-w-5xl max-h-[80vh] w-full flex flex-col items-center justify-center relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={currentPhoto.url}
          alt={currentPhoto.caption || `${animalName} - Foto ${currentIndex + 1}`}
          className="max-h-[72vh] max-w-full object-contain rounded-lg shadow-2xl border border-[#162B5B]"
        />

        {/* Legenda */}
        {currentPhoto.caption && (
          <div className="mt-3 text-center text-sm text-gray-300 bg-[#0B1B3D]/90 border border-[#162B5B] px-4 py-1.5 rounded-lg max-w-2xl">
            {currentPhoto.caption}
          </div>
        )}
      </div>

      {/* Botão Próximo */}
      {photos.length > 1 && (
        <button
          onClick={handleNext}
          className="absolute right-4 top-1/2 -translate-y-1/2 z-40 bg-[#0B1B3D]/80 hover:bg-[#162B5B] text-white p-3 rounded-full border border-[#162B5B] hover:border-[#D4AF37] transition-all focus:outline-none focus:ring-2 focus:ring-[#D4AF37]"
          title="Próxima foto (Seta para a direita)"
        >
          <ChevronRight className="w-6 h-6" />
        </button>
      )}

      {/* Faixa de Miniaturas no Rodapé */}
      {photos.length > 1 && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-40 flex gap-2 max-w-[90vw] overflow-x-auto p-2 bg-[#0B1B3D]/90 border border-[#162B5B] rounded-xl backdrop-blur-md">
          {photos.map((p, idx) => (
            <button
              key={idx}
              onClick={() => setCurrentIndex(idx)}
              className={`h-14 w-14 rounded-lg overflow-hidden border-2 flex-shrink-0 transition-all ${
                currentIndex === idx
                  ? "border-[#D4AF37] scale-105 shadow-md shadow-[#D4AF37]/20"
                  : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt=""
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
