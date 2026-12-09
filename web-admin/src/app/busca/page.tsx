import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, Search } from "lucide-react";
import { getOptionalAuthContext } from "@/lib/auth/server-auth";
import { searchAdminRecords, SEARCH_RESULT_LIMIT } from "@/lib/admin-search";

function Results({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <section className="rounded-xl border border-[#162B5B] bg-[#0B1B3D]">
      <h2 className="border-b border-[#162B5B] px-5 py-4 text-base font-semibold text-white">{title}</h2>
      <ul className="divide-y divide-[#162B5B]">{children}</ul>
      {count > SEARCH_RESULT_LIMIT && (
        <p className="px-5 py-3 text-sm text-gray-400">Exibindo {SEARCH_RESULT_LIMIT} resultados. Refine o termo para encontrar um registro específico.</p>
      )}
    </section>
  );
}

const linkClass = "flex items-center gap-4 justify-between px-5 py-3 hover:bg-[#162B5B]/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#D4AF37]";

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const auth = await getOptionalAuthContext();
  if (!auth) redirect("/login");
  if (!auth.isAdmin) redirect("/login?error=forbidden");

  const { q } = await searchParams;
  const query = typeof q === "string" ? q.trim().slice(0, 120) : "";

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-white">Resultados da busca</h1>
        {query && <p className="mt-1 wrap-anywhere text-sm text-gray-400">Registros para “{query}”</p>}
      </div>
      {query.length < 2 ? (
        <p className="flex items-center gap-2 text-sm text-gray-300"><Search size={16} aria-hidden="true" /> Digite pelo menos dois caracteres no campo do cabeçalho.</p>
      ) : <SearchResults query={query} />}
    </div>
  );
}

async function SearchResults({ query }: { query: string }) {
  let results: Awaited<ReturnType<typeof searchAdminRecords>>;
  try {
    results = await searchAdminRecords(query);
  } catch {
    return <p role="alert" className="text-sm text-amber-300">Não foi possível consultar os registros agora. Tente buscar novamente.</p>;
  }
  const [animals, auctions, users] = results;
  if (animals.length + auctions.length + users.length === 0) {
    return <p className="text-sm text-gray-300">Nenhum animal, leilão ou usuário encontrado.</p>;
  }
  return (
    <>
      <Results title="Animais" count={animals.length}>
        {animals.slice(0, SEARCH_RESULT_LIMIT).map(animal => (
          <li key={animal.id}>
            <Link href={`/animais/${encodeURIComponent(animal.id)}`} className={linkClass}>
              <span className="min-w-0 wrap-anywhere"><strong className="block text-sm text-white">{animal.name}</strong>
                <span className="text-xs text-gray-400">{[animal.rgd && `RGD ${animal.rgd}`, animal.category, animal.breeder].filter(Boolean).join(" · ")}</span></span>
              <ArrowUpRight size={16} className="shrink-0 text-[#D4AF37]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </Results>
      <Results title="Leilões e lotes" count={auctions.length}>
        {auctions.slice(0, SEARCH_RESULT_LIMIT).map(auction => (
          <li key={auction.id} className="px-5 py-3">
            <strong className="block text-sm text-white">{auction.title}</strong>
            <span className="text-xs text-gray-400">{[auction.organizer, auction.date, auction.time, `${auction.lotsCount} ${auction.lotsCount === 1 ? "lote" : "lotes"}`].filter(Boolean).join(" · ")}</span>
          </li>
        ))}
      </Results>
      <Results title="Usuários e assinantes" count={users.length}>
        {users.slice(0, SEARCH_RESULT_LIMIT).map(user => (
          <li key={user.id}>
            <Link href={`/assinantes?usuario=${encodeURIComponent(user.id)}`} className={linkClass}>
              <span className="min-w-0 wrap-anywhere"><strong className="block text-sm text-white">{user.name}</strong>
                <span className="text-xs text-gray-400">{[user.email, user.farmName].filter(Boolean).join(" · ")}</span></span>
              <ArrowUpRight size={16} className="shrink-0 text-[#D4AF37]" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </Results>
    </>
  );
}
