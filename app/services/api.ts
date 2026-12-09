import { Platform } from 'react-native';
import { Animal, AnimalDescendant, Breeder, Auction, FavoriteCollection, User } from '@/types/database';
import { supabase } from '@/services/supabase';
import { resolveApiUrl } from '@/services/apiUrl';
import { sanitizeClientHtml } from '@/utils/sanitizeHtml';
import {
  extractAncestorSubtreeFromChild,
  normalizeComparableName,
  normalizeRgdComparable,
  parseVirtualAncestorId,
} from '@/utils/virtualAncestor';

const SAFE_ANIMAL_FAVORITE_SELECT =
  'id,name,alternativeName,slug,rgd,birthDate,lineage,category,breederId,breeder,imageUrl,gallery,sex,age,race,weight,iabczScore,mgteScore,isFeatured,semenAvailable,publishedAt,measurements:AnimalMeasurement(*),images:AnimalImage(*)';

function generateSecureId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return 'c' + globalThis.crypto.randomUUID().replace(/-/g, '').slice(0, 24);
  }
  const bytes = new Uint8Array(12);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
    return (
      'c' +
      Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    );
  }
  return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function normalizePlanTier(raw: unknown): User['planTier'] {
  const val = typeof raw === 'string' ? raw.trim().toLowerCase() : 'free';
  if (val === 'founder' || val === 'vip' || val === 'pro' || val === 'starter') {
    return val;
  }
  return 'free';
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatAnimal(a: any): Animal {
  if (!a) return a;
  let galleryArr: string[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let pedigreeObj: any = {};
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let depsArr: any[] = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let sellerContactObj: any = {};

  try {
    galleryArr = typeof a.gallery === 'string' ? JSON.parse(a.gallery || '[]') : (a.gallery || []);
  } catch {
    galleryArr = [];
  }

  const allImagesSet = new Set<string>();
  if (a.imageUrl && typeof a.imageUrl === 'string' && a.imageUrl.trim()) {
    allImagesSet.add(a.imageUrl.trim());
  }
  if (Array.isArray(a.images) && a.images.length > 0) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const sorted = [...a.images].sort((x: any, y: any) => (x.sortOrder || 0) - (y.sortOrder || 0));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sorted.forEach((img: any) => {
      const u = typeof img === 'string' ? img : img?.url;
      if (u && typeof u === 'string' && u.trim()) allImagesSet.add(u.trim());
    });
  }
  if (Array.isArray(galleryArr)) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    galleryArr.forEach((item: any) => {
      const u = typeof item === 'string' ? item : item?.url;
      if (u && typeof u === 'string' && u.trim()) allImagesSet.add(u.trim());
    });
  }
  galleryArr = Array.from(allImagesSet);
  if (galleryArr.length === 0 && a.imageUrl) {
    galleryArr = [a.imageUrl];
  }

  try {
    pedigreeObj = typeof a.pedigree === 'string' ? JSON.parse(a.pedigree || '{}') : (a.pedigree || {});
  } catch {
    pedigreeObj = {};
  }
  try {
    depsArr = typeof a.deps === 'string' ? JSON.parse(a.deps || '[]') : (a.deps || []);
  } catch {
    depsArr = [];
  }
  try {
    sellerContactObj =
      typeof a.sellerContact === 'string'
        ? JSON.parse(a.sellerContact || '{}')
        : (a.sellerContact || {});
  } catch {
    sellerContactObj = {};
  }

  const breederProfile =
    a.breederProfile || (Array.isArray(a.Breeder) ? a.Breeder[0] : a.Breeder) || null;

  const rawDescendants = Array.isArray(a.descendants)
    ? a.descendants
    : Array.isArray(pedigreeObj?.virtualDescendants)
      ? pedigreeObj.virtualDescendants
      : [];

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const normalizedDescendants: AnimalDescendant[] = rawDescendants
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .filter((d: any) => d && d.id && d.name)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    .map((d: any) => ({
      id: String(d.id),
      name: String(d.name),
      rgd: d.rgd ?? null,
      sex: d.sex ?? null,
      lineage: d.lineage ?? null,
      category: d.category ?? null,
      imageUrl: d.imageUrl ?? null,
      relationLabel: String(d.relationLabel || d.slotLabel || 'Descendente'),
      relationSlot: d.relationSlot ?? null,
    }));

  const isVirtualAncestor = Boolean(a.isVirtualAncestor || pedigreeObj?.isVirtualAncestor);
  const sourceChild =
    a.sourceChild && a.sourceChild.id
      ? { id: String(a.sourceChild.id), name: String(a.sourceChild.name || '') }
      : pedigreeObj?.sourceChildId
        ? {
            id: String(pedigreeObj.sourceChildId),
            name: String(pedigreeObj.sourceChildName || ''),
          }
        : null;

  return {
    ...a,
    imageUrl: typeof a.imageUrl === 'string' ? a.imageUrl : '',
    category: typeof a.category === 'string' && a.category.trim() ? a.category : 'Nelore PO',
    race: typeof a.race === 'string' && a.race.trim() ? a.race : 'Nelore PO',
    age: typeof a.age === 'string' && a.age.trim() ? a.age : 'ND',
    gallery: galleryArr,
    pedigree: pedigreeObj,
    deps: Array.isArray(depsArr) ? depsArr : [],
    hasLockedDeps: Boolean(a.hasLockedDeps),
    sellerContact: sellerContactObj,
    breeder: breederProfile?.name || a.breeder || 'NeloreHub',
    breederLogo: breederProfile?.logo || '',
    breederProfile: breederProfile ? formatBreeder(breederProfile) : null,
    measurements: Array.isArray(a.measurements) ? (a.measurements[0] || null) : (a.measurements || null),
    genealogy: Array.isArray(a.genealogy) ? (a.genealogy[0] || null) : (a.genealogy || null),
    images: Array.isArray(a.images) ? a.images : [],
    awards: Array.isArray(a.awards) ? a.awards : [],
    technicalComment: a.technicalComment ? sanitizeClientHtml(String(a.technicalComment)) : '',
    historicalInfo: a.historicalInfo ? sanitizeClientHtml(String(a.historicalInfo)) : null,
    isVirtualAncestor,
    sourceChild,
    descendants: normalizedDescendants,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function formatBreeder(b: any): Breeder {
  if (!b) return b;
  let specialtiesArr: string[] = [];
  try {
    specialtiesArr =
      typeof b.specialties === 'string'
        ? JSON.parse(b.specialties || '[]')
        : (b.specialties || []);
  } catch {
    specialtiesArr = [];
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const animalsFormatted = Array.isArray(b.animals) ? b.animals.map((anim: any) => formatAnimal(anim)) : [];

  return {
    ...b,
    phone: typeof b.phone === 'string' ? b.phone : '',
    whatsapp: typeof b.whatsapp === 'string' ? b.whatsapp : '',
    specialties: specialtiesArr,
    totalAnimals: Array.isArray(b.animals) ? b.animals.length : (b.totalAnimals || 0),
    animals: animalsFormatted,
  };
}

// ----------------------------------------------------
// ANIMAIS (SUPABASE RPC COM FILTRAGEM POR PLANO NO SERVIDOR)
// ----------------------------------------------------
export async function fetchAnimalCatalogPage(offset: number, limit = 40): Promise<{ items: Animal[]; total: number | null }> {
  const select = 'id,name,alternativeName,slug,rgd,birthDate,lineage,category,breederId,breeder,imageUrl,sex,age,race,weight,isFeatured,semenAvailable,publishedAt,createdAt,updatedAt,genealogy:AnimalGenealogy(fatherName,maternalGrandfatherName)';
  const { data, error, count } = await supabase.from('Animal')
    .select(select, offset === 0 ? { count: 'exact' } : {})
    .order('name', { ascending: true }).order('id', { ascending: true })
    .range(offset, offset + limit - 1);
  if (error) throw new Error(error.message);
  return { items: (data || []).map(formatAnimal), total: count };
}

export async function fetchAnimais(filters?: {
  search?: string;
  category?: string;
  lineage?: string;
  breederId?: string;
}): Promise<Animal[]> {
  try {
    const animals = new Map<string, Animal>();
    let offset = 0;
    while (true) {
      const page = await fetchAnimalCatalogPage(offset);
      page.items.forEach(animal => animals.set(animal.id, animal));
      offset += page.items.length;
      if (page.items.length < 40 || (page.total !== null && offset >= page.total)) break;
    }
    return [...animals.values()].filter(animal => {
      if (filters?.breederId && animal.breederId !== filters.breederId) return false;
      if (filters?.category && !['Todos', 'Para você'].includes(filters.category) && (filters.category === 'Sêmen Disponível' ? !animal.semenAvailable : animal.category !== filters.category)) return false;
      if (filters?.lineage && filters.lineage !== 'Todas' && !animal.lineage?.toLowerCase().includes(filters.lineage.toLowerCase())) return false;
      const query = filters?.search?.trim().toLowerCase();
      return !query || [animal.name, animal.alternativeName, animal.rgd, animal.breeder, animal.lineage].some(value => value?.toLowerCase().includes(query));
    });
  } catch (error) {
    console.error('Erro no fetchAnimais:', error);
    return [];
  }
}

async function resolveVirtualAncestorAnimal(rawId: string): Promise<Animal | null> {
  const payload = parseVirtualAncestorId(rawId);
  if (!payload) return null;

  const expectedSexChar = payload.sex;
  const isSexCompatible = (rawSex?: string | null) => {
    if (!rawSex) return true;
    const upper = rawSex.trim().toUpperCase();
    if (!upper || upper === 'ND' || upper === 'NI') return true;
    if (upper.startsWith('F') || upper.includes('FEM')) return expectedSexChar === 'F';
    if (upper.startsWith('M') || upper.includes('MAC')) return expectedSexChar === 'M';
    return true;
  };

  try {
    const normRgd = normalizeRgdComparable(payload.rgd);
    const normName = normalizeComparableName(payload.name);

    const { data: catalogRows } = await supabase
      .from('Animal')
      .select(
        'id,name,alternativeName,rgd,sex,category,imageUrl,genealogy:AnimalGenealogy(fatherName,fatherRgd,motherName,motherRgd,paternalGrandfatherName,paternalGrandfatherRgd,paternalGrandmotherName,paternalGrandmotherRgd,maternalGrandfatherName,maternalGrandfatherRgd,maternalGrandmotherName,maternalGrandmotherRgd)'
      )
      .limit(500);

    const rows = Array.isArray(catalogRows) ? catalogRows : [];

    // 1. Tenta localizar animal já cadastrado no acervo por RGD ou nome único + sexo compatível
    if (normRgd) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rgdMatches = rows.filter((r: any) => normalizeRgdComparable(r.rgd) === normRgd && isSexCompatible(r.sex));
      if (rgdMatches.length === 1) {
        const real = await fetchAnimalById(rgdMatches[0].id);
        if (real) return real;
      }
    } else if (normName) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nameMatches = rows.filter((r: any) => {
        if (!isSexCompatible(r.sex)) return false;
        return (
          normalizeComparableName(r.name) === normName ||
          normalizeComparableName(r.alternativeName) === normName
        );
      });
      if (nameMatches.length === 1) {
        const real = await fetchAnimalById(nameMatches[0].id);
        if (real) return real;
      }
    }

    // 2. Carrega subárvore genealógica conhecida a partir do descendente de origem (se houver)
    const childAnimal = payload.childId ? await fetchAnimalById(payload.childId) : null;
    const subtree =
      childAnimal && payload.slot
        ? extractAncestorSubtreeFromChild(childAnimal, payload.slot)
        : { genealogy: {}, pedigree: {} };

    // 3. Descendentes no acervo que referenciam este ancestral
    const descendantSlots: Array<{ key: string; label: string; sex: 'M' | 'F' }> = [
      { key: 'father', label: 'Pai', sex: 'M' },
      { key: 'mother', label: 'Mãe', sex: 'F' },
      { key: 'paternalGrandfather', label: 'Avô Paterno', sex: 'M' },
      { key: 'paternalGrandmother', label: 'Avó Paterna', sex: 'F' },
      { key: 'maternalGrandfather', label: 'Avô Materno', sex: 'M' },
      { key: 'maternalGrandmother', label: 'Avó Materna', sex: 'F' },
    ];
    const virtualDescendants: Array<{
      id: string;
      name: string;
      rgd?: string | null;
      slotLabel: string;
    }> = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const r of rows as any[]) {
      const g = Array.isArray(r.genealogy) ? r.genealogy[0] : r.genealogy;
      if (!g) continue;
      for (const slot of descendantSlots) {
        if (slot.sex !== expectedSexChar) continue;
        const sRgd = normalizeRgdComparable(g[`${slot.key}Rgd`]);
        const sName = normalizeComparableName(g[`${slot.key}Name`]);
        const matchRgd = Boolean(normRgd && sRgd && sRgd === normRgd);
        const matchName = Boolean(!normRgd && normName && sName && sName === normName);
        if (matchRgd || matchName) {
          virtualDescendants.push({
            id: r.id,
            name: r.alternativeName ? `${r.name} (${r.alternativeName})` : r.name,
            rgd: r.rgd,
            slotLabel: slot.label,
          });
          break;
        }
      }
    }

    return {
      id: rawId,
      name: payload.name,
      rgd: payload.rgd || 'PO',
      birthDate: null,
      lineage: 'Acervo Genealógico',
      category: payload.sex === 'F' ? 'Matriz Histórica' : 'Genearca Histórico',
      breederId: null,
      breeder: 'Registro Genealógico NeloreHub',
      breederProfile: null,
      imageUrl: 'https://images.unsplash.com/photo-1546497974-b213c9efb599?auto=format&fit=crop&w=800&q=80',
      gallery: [],
      sex: payload.sex === 'F' ? 'Fêmea' : 'Macho',
      age: 'ND',
      race: 'Nelore PO',
      deps: [],
      hasLockedDeps: false,
      sellerContact: {},
      historicalInfo:
        'Exemplar referenciado na genealogia de animais do acervo NeloreHub. Explore abaixo sua árvore ascendente conhecida e seus descendentes cadastrados.',
      genealogy: subtree.genealogy,
      pedigree: {
        ...subtree.pedigree,
        isVirtualAncestor: true,
        sourceChildId: childAnimal?.id || null,
        sourceChildName: childAnimal?.name || null,
        virtualDescendants,
      },
      measurements: null,
      awards: [],
      images: [],
    };
  } catch (err) {
    console.error('Erro ao montar ficha do ancestral:', err);
    return null;
  }
}

async function fetchAnimalFromSmartGenealogyApi(id: string): Promise<Animal | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 9000);
  try {
    const { data: sessionData } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    const accessToken = sessionData?.session?.access_token;

    const headers: Record<string, string> = {
      Accept: 'application/json',
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const url = `${resolveApiUrl()}/api/animais/${encodeURIComponent(id)}`;
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });

    if (!response.ok) {
      return null;
    }

    const payload = await response.json();
    if (!payload || typeof payload !== 'object' || !payload.id) {
      return null;
    }

    return formatAnimal(payload);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchAnimalById(id: string): Promise<Animal | null> {
  try {
    const trimmed = id?.trim();
    if (!trimmed) return null;

    // Prioriza o motor de Genealogia Inteligente do servidor (4 gerações resolvidas,
    // vínculos dinâmicos em todo o catálogo, fichas virtuais e descendentes no acervo)
    const apiAnimal = await fetchAnimalFromSmartGenealogyApi(trimmed);
    if (apiAnimal) {
      return apiAnimal;
    }

    // Fallback resiliente via Supabase direto (ex.: modo offline/rede instável)
    if (parseVirtualAncestorId(trimmed)) {
      return await resolveVirtualAncestorAnimal(trimmed);
    }
    const { data, error } = await supabase.rpc('get_catalog_animal_by_id', {
      p_id: trimmed,
    });

    if (error || !data) {
      return null;
    }

    return formatAnimal(data);
  } catch (error) {
    console.error(`Erro no fetchAnimalById (${id}):`, error);
    return null;
  }
}

// ----------------------------------------------------
// CRIATÓRIOS / BREEDERS (SUPABASE RPC COM FILTRAGEM DE CONTATOS)
// ----------------------------------------------------
export async function fetchBreeders(search?: string): Promise<Breeder[]> {
  try {
    const { data, error } = await supabase.rpc('get_catalog_breeders', {
      p_search: search?.trim() || null,
      p_limit: 100,
      p_offset: 0,
    });

    if (error) {
      console.error('Erro no fetchBreeders RPC:', error.message);
      return [];
    }

    const list = Array.isArray(data) ? data : [];
    return list.map(formatBreeder);
  } catch (error) {
    console.error('Erro no fetchBreeders:', error);
    return [];
  }
}

export async function fetchBreederById(id: string): Promise<Breeder | null> {
  try {
    if (!id || !id.trim()) return null;
    const { data, error } = await supabase.rpc('get_catalog_breeder_by_id', {
      p_id: id.trim(),
    });

    if (error || !data) {
      return null;
    }

    return formatBreeder(data);
  } catch (error) {
    console.error(`Erro no fetchBreederById (${id}):`, error);
    return null;
  }
}

// ----------------------------------------------------
// LEILÕES / AUCTIONS
// ----------------------------------------------------
export async function fetchAuctions(status?: string): Promise<Auction[]> {
  try {
    let query = supabase.from('Auction').select('*').limit(100);
    if (status) {
      query = query.eq('status', status);
    }
    const { data, error } = await query.order('date', { ascending: true });

    if (error) {
      console.error('Erro no fetchAuctions:', error.message);
      return [];
    }

    return (data || []) as Auction[];
  } catch (error) {
    console.error('Erro no fetchAuctions:', error);
    return [];
  }
}

// ----------------------------------------------------
// FAVORITOS & COLEÇÕES (RLS OWNER-ISOLATED, SEM FALLBACK HARDCODED)
// ----------------------------------------------------
export async function fetchCollections(userId?: string | null): Promise<{
  collections: FavoriteCollection[];
  favorites: Animal[];
}> {
  if (!userId || !userId.trim()) {
    return { collections: [], favorites: [] };
  }

  try {
    const cleanUserId = userId.trim();
    const [{ data: collectionsData, error: colError }, { data: favsData, error: favError }] =
      await Promise.all([
        supabase
          .from('FavoriteCollection')
          .select(`*, items:FavoriteCollectionItem(*, animal:Animal(${SAFE_ANIMAL_FAVORITE_SELECT}))`)
          .eq('userId', cleanUserId)
          .order('createdAt', { ascending: false })
          .limit(100),
        supabase
          .from('FavoriteAnimal')
          .select(`*, animal:Animal(${SAFE_ANIMAL_FAVORITE_SELECT})`)
          .eq('userId', cleanUserId)
          .order('createdAt', { ascending: false })
          .limit(200),
      ]);

    if (colError) console.error('Erro ao buscar coleções:', colError.message);
    if (favError) console.error('Erro ao buscar favoritos:', favError.message);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const collections: FavoriteCollection[] = (collectionsData || []).map((c: any) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const items = (c.items || [])
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .filter((it: any) => Boolean(it.animal))
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((it: any) => ({
          animal: formatAnimal(it.animal),
        }));

      const previewImages = items
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        .map((it: any) => it.animal?.imageUrl)
        .filter(Boolean)
        .slice(0, 4);

      return {
        id: c.id,
        userId: c.userId,
        name: c.name,
        description: c.description,
        color: c.color,
        icon: c.icon,
        items,
        animalCount: items.length,
        previewImages,
      };
    });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const favorites: Animal[] = (favsData || [])
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      .map((f: any) => (f.animal ? formatAnimal(f.animal) : null))
      .filter((a): a is Animal => a !== null);

    return { collections, favorites };
  } catch (error) {
    console.error('Erro no fetchCollections:', error);
    return { collections: [], favorites: [] };
  }
}

export async function createCollection(data: {
  userId: string;
  collectionName: string;
  description?: string;
  color?: string;
  icon?: string;
}): Promise<FavoriteCollection | null> {
  if (!data.userId?.trim() || !data.collectionName?.trim()) {
    return null;
  }

  try {
    const id = generateSecureId();
    const { data: created, error } = await supabase
      .from('FavoriteCollection')
      .insert({
        id,
        userId: data.userId.trim(),
        name: data.collectionName.trim().slice(0, 100),
        description: data.description?.trim().slice(0, 300) || '',
        color: data.color || '#C9A25E',
        icon: data.icon || 'folder',
      })
      .select()
      .single();

    if (error || !created) {
      console.error('Erro ao criar coleção:', error?.message);
      return null;
    }

    return {
      id: created.id,
      userId: created.userId,
      name: created.name,
      description: created.description,
      color: created.color,
      icon: created.icon,
      animalCount: 0,
      previewImages: [],
      items: [],
    };
  } catch (error) {
    console.error('Erro no createCollection:', error);
    return null;
  }
}

export async function addAnimalToCollection(
  collectionId: string,
  animalId: string
): Promise<boolean> {
  if (!collectionId?.trim() || !animalId?.trim()) return false;

  try {
    const id = generateSecureId();
    const { error } = await supabase
      .from('FavoriteCollectionItem')
      .upsert(
        {
          id,
          collectionId: collectionId.trim(),
          animalId: animalId.trim(),
        },
        { onConflict: 'collectionId,animalId' }
      );

    if (error) {
      console.error('Erro ao adicionar animal na coleção:', error.message);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Erro no addAnimalToCollection:', error);
    return false;
  }
}

export async function toggleFavoriteAnimal(
  userId: string,
  animalId: string
): Promise<boolean | null> {
  if (!userId?.trim() || !animalId?.trim()) return null;

  try {
    const cleanUserId = userId.trim();
    const cleanAnimalId = animalId.trim();

    const { data: existing, error: selectErr } = await supabase
      .from('FavoriteAnimal')
      .select('id')
      .eq('userId', cleanUserId)
      .eq('animalId', cleanAnimalId)
      .maybeSingle();

    if (selectErr) {
      console.error('Erro ao verificar favorito:', selectErr.message);
      return null;
    }

    if (existing) {
      const { error: delErr } = await supabase
        .from('FavoriteAnimal')
        .delete()
        .eq('id', existing.id);
      if (delErr) return null;
      return false;
    }

    const id = generateSecureId();
    const { error: insErr } = await supabase
      .from('FavoriteAnimal')
      .insert({ id, userId: cleanUserId, animalId: cleanAnimalId });
    if (insErr) {
      console.error('Erro ao salvar favorito:', insErr.message);
      return null;
    }
    return true;
  } catch (error) {
    console.error('Erro no toggleFavoriteAnimal:', error);
    return null;
  }
}

// ----------------------------------------------------
// AUTENTICAÇÃO REAL VIA SUPABASE AUTH (ZERO SENHA EM TEXTO PURO)
// ----------------------------------------------------
export async function fetchMyProfile(): Promise<User | null> {
  try {
    const { data, error } = await supabase.rpc('get_my_profile');
    if (error || !data || typeof data !== 'object') {
      return null;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const profile = data as any;
    if (!profile.id || !profile.email) return null;

    return {
      id: String(profile.id),
      authUserId: profile.authUserId ? String(profile.authUserId) : null,
      name: String(profile.name || profile.email.split('@')[0]),
      email: String(profile.email),
      farmName: profile.farmName || null,
      phone: profile.phone || null,
      whatsapp: profile.whatsapp || null,
      role: profile.role || 'USER',
      planTier: normalizePlanTier(profile.planTier),
      status: String(profile.status || 'Ativo'),
      avatarUrl: profile.avatarUrl || profile.avatar_url || null,
    };
  } catch (error) {
    console.error('Erro ao carregar perfil autenticado:', error);
    return null;
  }
}

export async function registerUser(userData: {
  name: string;
  email: string;
  farmName?: string;
  phone?: string;
  whatsapp?: string;
  password: string;
}): Promise<{
  user: User | null;
  requiresEmailConfirmation?: boolean;
  emailAlreadyExists?: boolean;
  errorMessage?: string;
}> {
  const email = userData.email?.trim().toLowerCase() || '';
  const name = userData.name?.trim() || '';
  const password = userData.password || '';

  if (!name || !email || !email.includes('@')) {
    return { user: null, errorMessage: 'Informe nome e e-mail válidos.' };
  }

  if (password.length < 8) {
    return {
      user: null,
      errorMessage: 'A senha deve conter no mínimo 8 caracteres.',
    };
  }

  try {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          name,
          farmName: userData.farmName?.trim() || null,
          phone: userData.phone?.trim() || null,
          whatsapp: userData.whatsapp?.trim() || null,
        },
      },
    });

    if (error) {
      const isDuplicateEmail =
        error.code === 'user_already_exists' ||
        error.code === 'email_exists' ||
        /already\s*(registered|exists|in\s*use)/i.test(error.message || '');

      if (isDuplicateEmail) {
        return {
          user: null,
          emailAlreadyExists: true,
          errorMessage:
            'Você já possui uma conta cadastrada com este e-mail. Faça login ou utilize um e-mail novo para criar outra conta.',
        };
      }

      return {
        user: null,
        errorMessage: 'Não foi possível criar a conta. Verifique os dados informados e tente novamente.',
      };
    }

    // No Supabase Auth, tentar cadastrar um e-mail já existente com confirmação ativa
    // retorna `data.user` sem `session` e com `identities` vazio ([]).
    if (
      data.user &&
      !data.session &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        user: null,
        emailAlreadyExists: true,
        errorMessage:
          'Você já possui uma conta cadastrada com este e-mail. Faça login ou utilize um e-mail novo para criar outra conta.',
      };
    }

    if (data.user && !data.session) {
      // Tenta login direto automático caso o e-mail já esteja confirmado pelo banco
      const autoLogin = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (autoLogin.data.session) {
        const profile = await fetchMyProfile();
        return { user: profile };
      }

      return {
        user: null,
        requiresEmailConfirmation: true,
      };
    }

    const profile = await fetchMyProfile();
    return { user: profile };
  } catch {
    return {
      user: null,
      errorMessage: 'Erro de comunicação ao registrar conta.',
    };
  }
}

export interface LoginResult {
  user: User | null;
  error?: string | null;
  requiresPasswordReset?: boolean;
}

export async function loginUser(email: string, password: string): Promise<LoginResult> {
  const cleanEmail = email?.trim().toLowerCase() || '';
  if (!cleanEmail || !password) {
    return { user: null, error: 'Por favor, informe seu e-mail e sua senha.' };
  }

  try {
    let { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });

    // Se falhar e a senha tiver espaços nas extremidades (ex: copiado acidentalmente com espaço do chat), tenta com .trim()
    if (error && password !== password.trim()) {
      const trimmedResult = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password: password.trim(),
      });
      if (!trimmedResult.error && trimmedResult.data.session) {
        data = trimmedResult.data;
        error = null;
      }
    }

    if (error) {
      console.warn('Supabase signInWithPassword erro:', error.message);
      if (
        error.message?.includes('Invalid login credentials') ||
        error.message?.includes('invalid_credentials')
      ) {
        return {
          user: null,
          error:
            'E-mail ou senha incorretos. Se este é o seu primeiro acesso após a migração de segurança, utilize "Esqueceu a senha?" para definir uma nova senha segura.',
          requiresPasswordReset: true,
        };
      }

      if (error.message?.includes('Email not confirmed')) {
        return {
          user: null,
          error: 'E-mail cadastrado, mas ainda não confirmado. Verifique sua caixa de entrada e spam.',
        };
      }

      return {
        user: null,
        error: error.message || 'Não foi possível autenticar. Verifique suas credenciais.',
      };
    }

    if (!data.session) {
      return { user: null, error: 'Sessão não pôde ser iniciada. Tente novamente.' };
    }

    const profile = await fetchMyProfile();
    if (!profile) {
      // Fallback seguro: se a RPC do perfil falhar pontualmente, constrói perfil com base na sessão
      const fallbackUser: User = {
        id: data.session.user.id,
        authUserId: data.session.user.id,
        name: (data.session.user.user_metadata?.name as string) || cleanEmail.split('@')[0],
        email: cleanEmail,
        farmName: (data.session.user.user_metadata?.farmName as string) || null,
        phone: (data.session.user.user_metadata?.phone as string) || null,
        whatsapp: (data.session.user.user_metadata?.whatsapp as string) || null,
        role: (data.session.user.app_metadata?.role as string) || 'USER',
        planTier: 'free',
        status: 'Ativo',
      };
      return { user: fallbackUser };
    }

    return { user: profile };
  } catch (err: any) {
    console.error('Erro inesperado em loginUser:', err);
    return {
      user: null,
      error: 'Falha de comunicação ao conectar. Verifique sua conexão com a internet.',
    };
  }
}

export async function requestPasswordReset(
  email: string
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email?.trim().toLowerCase() || '';
  if (!cleanEmail || !cleanEmail.includes('@')) {
    return { success: false, message: 'Informe um endereço de e-mail válido.' };
  }

  try {
    let redirectTo: string | undefined;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
      redirectTo = `${window.location.origin}/(auth)/login`;
    }

    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo,
    });
    if (error) {
      return { success: false, message: error.message || 'Erro ao solicitar recuperação.' };
    }
    return {
      success: true,
      message: `Enviamos as instruções de recuperação para ${cleanEmail}. Verifique sua caixa de entrada e spam.`,
    };
  } catch {
    return { success: false, message: 'Erro de comunicação ao solicitar redefinição.' };
  }
}
