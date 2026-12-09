"use client";

import React, { useState, useRef } from "react";
import { UploadCloud, Image as ImageIcon, X, Check, Loader2, Link2 } from "lucide-react";

interface ImageDropzoneProps {
  value: string;
  onChange: (url: string) => void;
  label?: string;
  helperText?: string;
  required?: boolean;
}

export function ImageDropzone({
  value,
  onChange,
  label = "Foto Principal",
  helperText = "Formatos aceitos: PNG, JPG ou WEBP até 10MB",
  required = false,
}: ImageDropzoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [inputUrl, setInputUrl] = useState(value);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = async (file: File) => {
    // Validar tipo
    if (!file.type.startsWith("image/")) {
      setUploadError("Por favor, selecione um arquivo de imagem válido (JPG, PNG, WEBP).");
      return;
    }

    // Validar tamanho (10MB)
    if (file.size > 10 * 1024 * 1024) {
      setUploadError("O arquivo selecionado é maior que o limite de 10MB.");
      return;
    }

    setUploadError(null);
    setIsUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Falha ao enviar imagem.");
      }

      const data = await res.json();
      onChange(data.url);
      setInputUrl(data.url);
    } catch (err: unknown) {
      console.error("Erro no upload:", err);
      setUploadError(err instanceof Error ? err.message : "Erro ao carregar arquivo.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const file = e.dataTransfer.files[0];
      handleFileUpload(file);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      handleFileUpload(file);
    }
  };

  const handleClear = () => {
    onChange("");
    setInputUrl("");
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleUrlSubmit = () => {
    if (inputUrl.trim()) {
      onChange(inputUrl.trim());
      setUploadError(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <label className="block text-xs font-semibold text-gray-300">
          {label} {required && <span className="text-red-400">*</span>}
        </label>
        <button
          type="button"
          onClick={() => setShowUrlInput(!showUrlInput)}
          className="text-[11px] text-[#D4AF37] hover:underline flex items-center gap-1 transition-colors"
        >
          <Link2 className="w-3 h-3" />
          {showUrlInput ? "Usar upload de arquivo" : "Inserir por link URL"}
        </button>
      </div>

      {showUrlInput ? (
        <div className="flex gap-2">
          <input
            type="url"
            value={inputUrl}
            onChange={(e) => setInputUrl(e.target.value)}
            placeholder="https://exemplo.com/foto-do-animal.jpg"
            className="flex-1 bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
          />
          <button
            type="button"
            onClick={handleUrlSubmit}
            className="bg-[#162B5B] hover:bg-[#D4AF37] text-white hover:text-[#0B1B3D] font-semibold px-4 py-2 rounded-lg text-xs transition-colors"
          >
            Aplicar
          </button>
        </div>
      ) : (
        <div>
          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={handleFileSelect}
            className="hidden"
          />

          {value ? (
            /* Visualização da Imagem Carregada */
            <div className="relative group border border-[#D4AF37]/50 bg-[#07132D] rounded-xl p-3 flex items-center gap-4">
              <div className="w-20 h-20 rounded-lg overflow-hidden relative bg-slate-900 flex-shrink-0 border border-[#162B5B]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={value}
                  alt="Pré-visualização"
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold mb-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>Foto carregada com sucesso</span>
                </div>
                <p className="text-xs text-gray-400 truncate max-w-full font-mono">
                  {value}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] bg-[#162B5B] hover:bg-[#203a78] text-white font-medium px-2.5 py-1 rounded-md transition-colors"
                  >
                    Trocar foto
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    className="text-[11px] text-red-400 hover:text-red-300 font-medium px-2 py-1 transition-colors"
                  >
                    Remover
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Área de Arrastar e Soltar (Dropzone) */
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => !isUploading && fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-all duration-200 flex flex-col items-center justify-center gap-2 ${
                isDragging
                  ? "border-[#D4AF37] bg-[#D4AF37]/10 scale-[1.01]"
                  : "border-[#162B5B] hover:border-[#D4AF37]/60 bg-[#07132D]/60 hover:bg-[#07132D]"
              } ${isUploading ? "opacity-75 cursor-wait" : ""}`}
            >
              {isUploading ? (
                <>
                  <Loader2 className="w-8 h-8 text-[#D4AF37] animate-spin mb-1" />
                  <p className="text-xs font-semibold text-white">
                    Enviando imagem para a nuvem...
                  </p>
                  <p className="text-[11px] text-gray-400">
                    Aguarde a conclusão do upload
                  </p>
                </>
              ) : (
                <>
                  <div className="w-12 h-12 rounded-full bg-[#162B5B]/60 flex items-center justify-center text-[#D4AF37] mb-1">
                    <UploadCloud className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">
                      Clique para selecionar ou arraste a imagem aqui
                    </p>
                    <p className="text-xs text-gray-400 mt-1">
                      {helperText}
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <p className="text-xs text-red-400 flex items-center gap-1 mt-1">
          <X className="w-3.5 h-3.5" />
          {uploadError}
        </p>
      )}
    </div>
  );
}
