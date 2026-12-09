export interface CatalogPage<T> { items: T[]; total: number | null }
export interface CatalogSnapshot<T> {
  items: T[];
  total: number;
  updating: boolean;
  loaded: boolean;
  error: string | null;
  updatedAt: number;
}

// Only small catalog records live here. Photos, pedigrees and full technical
// records are fetched by the animal detail screen, never by this index.
export function createCatalogIndex<T extends { id: string }>(
  loadPage: (offset: number, limit: number) => Promise<CatalogPage<T>>,
  pageSize = 40,
  ttl = 120_000,
) {
  let snapshot: CatalogSnapshot<T> = { items: [], total: 0, updating: false, loaded: false, error: null, updatedAt: 0 };
  let pending: Promise<T[]> | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: CatalogSnapshot<T>) => { snapshot = next; listeners.forEach(listener => listener()); };
  return {
    getSnapshot: () => snapshot,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    refresh(force = false): Promise<T[]> {
      if (pending) return pending;
      if (!force && snapshot.loaded && !snapshot.error && Date.now() - snapshot.updatedAt < ttl) return Promise.resolve(snapshot.items);
      const previous = snapshot;
      publish({ ...snapshot, updating: true, error: null });
      pending = (async () => {
        const byId = new Map<string, T>();
        let offset = 0;
        let total: number | null = null;
        try {
          while (true) {
            const page = await loadPage(offset, pageSize);
            if (page.total !== null) total = page.total;
            page.items.forEach(item => byId.set(item.id, item));
            offset += page.items.length;
            // Publish initial batches promptly. A refresh keeps the previous
            // complete index visible until its replacement is ready.
            if (!previous.loaded) publish({ ...snapshot, items: [...byId.values()], total: total ?? byId.size, updating: true });
            if (page.items.length < pageSize || (total !== null && offset >= total)) break;
            // Yield between batches so mobile interaction remains responsive.
            await new Promise<void>(resolve => setTimeout(resolve, 0));
          }
          const items = [...byId.values()];
          publish({ items, total: items.length, updating: false, loaded: true, error: null, updatedAt: Date.now() });
          return items;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Não foi possível atualizar o catálogo';
          publish({ ...(previous.loaded ? previous : snapshot), updating: false, error: message });
          throw error;
        } finally { pending = null; }
      })();
      return pending;
    },
  };
}
