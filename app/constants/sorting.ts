import { Animal } from '@/types/database';

export type SortOptionId =
  | 'name-asc'
  | 'name-desc'
  | 'rgd-asc'
  | 'rgd-desc'
  | 'recent'
  | 'birth-desc'
  | 'birth-asc'
  | 'lineage-asc';

export interface SortOptionItem {
  id: SortOptionId;
  label: string;
  shortLabel: string;
  icon: string;
  description: string;
}

export const SORT_OPTIONS: SortOptionItem[] = [
  {
    id: 'name-asc',
    label: 'Ordem Alfabética (A → Z)',
    shortLabel: 'Nome (A-Z)',
    icon: 'text-outline',
    description: 'Nomes dos animais em ordem alfabética crescente',
  },
  {
    id: 'name-desc',
    label: 'Ordem Alfabética (Z → A)',
    shortLabel: 'Nome (Z-A)',
    icon: 'text-outline',
    description: 'Nomes dos animais em ordem alfabética decrescente',
  },
  {
    id: 'rgd-asc',
    label: 'Registro / RGD (Crescente)',
    shortLabel: 'RGD (Cresc.)',
    icon: 'barcode-outline',
    description: 'Do menor número de registro RGD ao maior',
  },
  {
    id: 'rgd-desc',
    label: 'Registro / RGD (Decrescente)',
    shortLabel: 'RGD (Decresc.)',
    icon: 'barcode-outline',
    description: 'Do maior número de registro RGD ao menor',
  },
  {
    id: 'recent',
    label: 'Mais Recentes no Catálogo',
    shortLabel: 'Mais Recentes',
    icon: 'sparkles-outline',
    description: 'Últimos animais adicionados à plataforma',
  },
  {
    id: 'birth-desc',
    label: 'Data de Nascimento (Mais Jovens)',
    shortLabel: 'Mais Jovens',
    icon: 'calendar-outline',
    description: 'Animais com data de nascimento mais recente',
  },
  {
    id: 'birth-asc',
    label: 'Data de Nascimento (Mais Antigos)',
    shortLabel: 'Mais Antigos',
    icon: 'time-outline',
    description: 'Genearcas e nascimentos mais antigos primeiro',
  },
  {
    id: 'lineage-asc',
    label: 'Linhagem Genética (A → Z)',
    shortLabel: 'Linhagem (A-Z)',
    icon: 'git-branch-outline',
    description: 'Agrupados por Karvadi, Golias, Lemgruber, etc.',
  },
];

export function getSortOption(id: SortOptionId): SortOptionItem {
  return SORT_OPTIONS.find((opt) => opt.id === id) || SORT_OPTIONS[0];
}

export function sortAnimals(animals: Animal[], sortId: SortOptionId): Animal[] {
  const cloned = [...animals];

  return cloned.sort((a, b) => {
    switch (sortId) {
      case 'name-asc': {
        const nameA = (a.name || '').trim();
        const nameB = (b.name || '').trim();
        return nameA.localeCompare(nameB, 'pt-BR', { sensitivity: 'base' });
      }
      case 'name-desc': {
        const nameA = (a.name || '').trim();
        const nameB = (b.name || '').trim();
        return nameB.localeCompare(nameA, 'pt-BR', { sensitivity: 'base' });
      }
      case 'rgd-asc': {
        const rgdA = (a.rgd || '').trim();
        const rgdB = (b.rgd || '').trim();
        if (!rgdA && !rgdB) return 0;
        if (!rgdA) return 1;
        if (!rgdB) return -1;
        return rgdA.localeCompare(rgdB, 'pt-BR', { numeric: true, sensitivity: 'base' });
      }
      case 'rgd-desc': {
        const rgdA = (a.rgd || '').trim();
        const rgdB = (b.rgd || '').trim();
        if (!rgdA && !rgdB) return 0;
        if (!rgdA) return 1;
        if (!rgdB) return -1;
        return rgdB.localeCompare(rgdA, 'pt-BR', { numeric: true, sensitivity: 'base' });
      }
      case 'recent': {
        const timeA = new Date(a.publishedAt || (a as any).createdAt || 0).getTime();
        const timeB = new Date(b.publishedAt || (b as any).createdAt || 0).getTime();
        return timeB - timeA;
      }
      case 'birth-desc': {
        const dateA = parseDateScore(a.birthDate);
        const dateB = parseDateScore(b.birthDate);
        if (dateA === 0 && dateB === 0) return 0;
        if (dateA === 0) return 1;
        if (dateB === 0) return -1;
        return dateB - dateA;
      }
      case 'birth-asc': {
        const dateA = parseDateScore(a.birthDate);
        const dateB = parseDateScore(b.birthDate);
        if (dateA === 0 && dateB === 0) return 0;
        if (dateA === 0) return 1;
        if (dateB === 0) return -1;
        return dateA - dateB;
      }
      case 'lineage-asc': {
        const linA = (a.lineage || '').trim();
        const linB = (b.lineage || '').trim();
        return linA.localeCompare(linB, 'pt-BR', { sensitivity: 'base' });
      }
      default:
        return 0;
    }
  });
}

function parseDateScore(dStr?: string | null): number {
  if (!dStr || dStr.trim() === '' || dStr.toUpperCase() === 'ND') return 0;
  const clean = dStr.trim();
  const parts = clean.split('/');
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    return new Date(y, m, d).getTime();
  }
  const parsed = new Date(clean).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

