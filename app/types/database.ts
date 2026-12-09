export interface DepMetric {
  name: string;
  label: string;
  value: string;
  percentile: string;
  progress: number;
  isTop: boolean;
}

export interface Pedigree {
  sire?: string;
  dam?: string;
  paternalGrandSire?: string;
  paternalGrandDam?: string;
  maternalGrandSire?: string;
  maternalGrandDam?: string;
  greatGrandparents?: any;
  greatGreatGrandparents?: any;
  ancestorLinks?: Record<string, string | null>;
  [key: string]: any;
}

export interface SellerContact {
  name?: string;
  farmName?: string;
  phone?: string;
  whatsapp?: string;
  city?: string;
  uf?: string;
}

export interface AnimalMeasurement {
  id?: string;
  frontHeightCm?: number | null;
  rearHeightCm?: number | null;
  bodyLengthCm?: number | null;
  chestCircumferenceCm?: number | null;
  rumpLengthCm?: number | null;
  rumpWidthCm?: number | null;
  scrotalCircumferenceCm?: number | null;
  maxWeightKg?: number | null;
}

export interface AnimalAward {
  id?: string;
  title?: string | null;
  event?: string | null;
  location?: string | null;
  year?: string | null;
  description: string;
  sortOrder?: number;
}

export interface AnimalImage {
  id?: string;
  url: string;
  caption?: string | null;
  sortOrder?: number;
  isMain?: boolean;
}

export interface AnimalGenealogy {
  id?: string;
  fatherName?: string | null;
  fatherRgd?: string | null;
  fatherId?: string | null;
  motherName?: string | null;
  motherRgd?: string | null;
  motherId?: string | null;
  paternalGrandfatherName?: string | null;
  paternalGrandfatherRgd?: string | null;
  paternalGrandfatherId?: string | null;
  paternalGrandmotherName?: string | null;
  paternalGrandmotherRgd?: string | null;
  paternalGrandmotherId?: string | null;
  maternalGrandfatherName?: string | null;
  maternalGrandfatherRgd?: string | null;
  maternalGrandfatherId?: string | null;
  maternalGrandmotherName?: string | null;
  maternalGrandmotherRgd?: string | null;
  maternalGrandmotherId?: string | null;
  source?: string;
}

export interface AnimalDescendant {
  id: string;
  name: string;
  rgd?: string | null;
  sex?: string | null;
  lineage?: string | null;
  category?: string | null;
  imageUrl?: string | null;
  relationLabel: string;
  relationSlot?: string | null;
}

export interface Animal {
  id: string;
  name: string;
  alternativeName?: string | null;
  slug?: string | null;
  rgd?: string | null;
  birthDate?: string | null;
  lineage?: string | null;
  category: string;
  breederId?: string | null;
  breeder: string;
  breederProfile?: Breeder | null;
  imageUrl: string;
  gallery: string[];
  sex: 'Macho' | 'Fêmea';
  age: string;
  race: string;
  weight?: string | null;
  iabczScore?: string | null;
  mgteScore?: string | null;
  isFeatured?: boolean;
  semenAvailable?: boolean;
  technicalComment?: string;
  historicalInfo?: string | null;
  pedigree: Pedigree;
  deps: DepMetric[];
  hasLockedDeps?: boolean;
  sellerContact: SellerContact;
  publishedAt?: string;
  measurements?: AnimalMeasurement | null;
  awards?: AnimalAward[];
  images?: AnimalImage[];
  genealogy?: AnimalGenealogy | null;
  isVirtualAncestor?: boolean;
  sourceChild?: { id: string; name: string } | null;
  descendants?: AnimalDescendant[];
}

export interface Breeder {
  id: string;
  name: string;
  owner?: string | null;
  location?: string | null;
  city?: string | null;
  uf?: string | null;
  logo: string;
  coverImage: string;
  description: string;
  establishedYear?: number | null;
  verified: boolean;
  rating: number;
  totalAnimals?: number;
  phone: string;
  whatsapp: string;
  instagram: string;
  specialties: string[];
  animals?: Animal[];
}

export interface Auction {
  id: string;
  title: string;
  date: string;
  time: string;
  organizer: string;
  transmission: string;
  bannerUrl: string;
  lotsCount: number;
  badge: string;
  status: string;
}

export interface SubscriptionPlan {
  id: string;
  name: string;
  tagline: string;
  price: string;
  period: string;
  badge?: string;
  isPopular?: boolean;
  isFounder?: boolean;
  checkoutUrl?: string;
  features: string[];
}

export interface User {
  id: string;
  authUserId?: string | null;
  name: string;
  email: string;
  farmName?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  role?: string;
  planTier: 'founder' | 'starter' | 'pro' | 'vip' | 'free';
  status: string;
  avatarUrl?: string | null;
}

export interface FavoriteCollection {
  id: string;
  userId: string;
  name: string;
  description?: string | null;
  color: string;
  icon: string;
  items?: { animal: Animal }[];
  animalCount?: number;
  previewImages?: string[];
}
