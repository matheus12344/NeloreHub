/**
 * Utilitários de Formatação para o NeloreHub
 * Tratamento rigoroso do padrão "ND" (Não Disponível/Não Informado),
 * formatação numérica brasileira e nomes de genearcas.
 */

/**
 * Formata um valor desconhecido/nulo para "ND"
 * Exemplo: formatUnknownValue(171, "cm") => "171 cm"
 * Exemplo: formatUnknownValue(null, "cm") => "ND"
 * Exemplo: formatUnknownValue(1165, "kg") => "1.165 kg"
 */
export function formatUnknownValue(
  value: string | number | null | undefined,
  suffix?: string
): string {
  if (value === null || value === undefined || value === "") {
    return "ND";
  }

  if (typeof value === "number") {
    if (isNaN(value)) return "ND";
    const formattedNum = new Intl.NumberFormat("pt-BR").format(value);
    return suffix ? `${formattedNum} ${suffix}` : formattedNum;
  }

  const str = String(value).trim();
  if (!str || str.toUpperCase() === "ND" || str.toLowerCase() === "null") {
    return "ND";
  }

  // Se já tiver a unidade no texto, não duplicar
  if (suffix && !str.toLowerCase().includes(suffix.toLowerCase())) {
    return `${str} ${suffix}`;
  }

  return str;
}

/**
 * Formata data no formato brasileiro DD/MM/AAAA
 * Exemplo: formatDateBR("1980-12-18") => "18/12/1980"
 * Exemplo: formatDateBR("18/12/1980") => "18/12/1980"
 * Exemplo: formatDateBR(null) => "ND"
 */
export function formatDateBR(dateStr: string | null | undefined): string {
  if (!dateStr || dateStr.trim() === "" || dateStr.toUpperCase() === "ND") {
    return "ND";
  }

  const clean = dateStr.trim();

  // Se já estiver no formato DD/MM/AAAA
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(clean)) {
    return clean;
  }

  // Tenta parsear formato ISO ou Date string
  const parsedDate = new Date(clean);
  if (!isNaN(parsedDate.getTime())) {
    const day = String(parsedDate.getUTCDate()).padStart(2, "0");
    const month = String(parsedDate.getUTCMonth() + 1).padStart(2, "0");
    const year = parsedDate.getUTCFullYear();
    return `${day}/${month}/${year}`;
  }

  return clean;
}

/**
 * Formata exibição do nome do animal com apelido/nome alternativo
 * Exemplo: formatAnimalDisplayName("HANOMET", "MAOMÉ") => "HANOMET (MAOMÉ)"
 * Exemplo: formatAnimalDisplayName("LUDY DE GARÇA", null) => "LUDY DE GARÇA"
 */
export function formatAnimalDisplayName(
  name: string,
  alternativeName?: string | null
): string {
  const cleanName = (name || "").trim();
  const cleanAlt = (alternativeName || "").trim();

  if (!cleanAlt) {
    return cleanName;
  }

  // Se o próprio apelido já tiver parênteses, não duplica
  if (cleanAlt.startsWith("(") && cleanAlt.endsWith(")")) {
    return `${cleanName} ${cleanAlt}`;
  }

  return `${cleanName} (${cleanAlt})`;
}

/**
 * Gera um slug a partir de um nome e/ou RGD
 */
export function generateSlug(name: string, rgd?: string | null): string {
  const base = `${name} ${rgd || ""}`.trim().toLowerCase();
  return base
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "") // remove acentos
    .replace(/[^a-z0-9]+/g, "-") // substitui caracteres especiais por hífen
    .replace(/^-+|-+$/g, ""); // remove hífens do início e fim
}
