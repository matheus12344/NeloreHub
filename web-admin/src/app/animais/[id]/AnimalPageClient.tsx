"use client";

import React, { useState } from "react";
import { Camera, Image as ImageIcon } from "lucide-react";
import { AnimalGalleryModal, GalleryPhoto } from "@/components/AnimalGalleryModal";

interface AnimalPageClientProps {
  photos: GalleryPhoto[];
  animalName: string;
  photoCount: number;
}

export function AnimalPageClient({
  photos,
  animalName,
  photoCount,
}: AnimalPageClientProps) {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);

  return (
    <>
      <div className="w-full mt-3 flex items-center justify-center">
        <button
          type="button"
          onClick={() => setIsGalleryOpen(true)}
          className="w-full inline-flex items-center justify-center gap-2 bg-[#162B5B] hover:bg-[#D4AF37] text-gray-200 hover:text-[#0B1B3D] py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-200 shadow"
        >
          <Camera className="w-4 h-4" />
          <span>Ver mais fotos ({photoCount})</span>
        </button>
      </div>

      <AnimalGalleryModal
        isOpen={isGalleryOpen}
        onClose={() => setIsGalleryOpen(false)}
        photos={photos}
        animalName={animalName}
      />
    </>
  );
}
