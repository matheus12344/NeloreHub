import { createCatalogIndex } from '@/utils/catalogIndex';
import { fetchAnimalCatalogPage } from '@/services/api';

export const animalCatalog = createCatalogIndex(fetchAnimalCatalogPage);
