import { redirect } from "next/navigation";
import { DashboardCharts } from "@/components/DashboardCharts";
import { loadDashboardStats, type DashboardStats } from "@/lib/dashboard-data";
import { getOptionalAuthContext } from "@/lib/auth/server-auth";
import { Users, Dna, Building2, Calendar, AlertCircle } from "lucide-react";

export const dynamic = "force-dynamic";

export default async function Home() {
  const authCtx = await getOptionalAuthContext();
  if (!authCtx) redirect("/login");
  if (!authCtx.isAdmin) redirect("/login?error=forbidden");

  let stats: DashboardStats | null = null;
  try {
    stats = await loadDashboardStats();
  } catch {
    console.warn("Não foi possível carregar as estatísticas do NeloreHub.");
  }
  const isDbConnected = stats !== null;
  const animalsCount = stats?.totalAnimals ?? "—";
  const breedersCount = stats?.totalBreeders ?? "—";
  const subscribersCount = stats?.totalSubscribers ?? "—";
  const activeAuctionsCount = stats?.activeAuctions ?? "—";

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-10">
      
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Visão Geral</h1>
          <p className="text-gray-400 text-sm mt-1">Métricas reais da plataforma NeloreHub conectadas ao banco de dados.</p>
        </div>
        
        <div className="flex items-center gap-3">
          {isDbConnected ? (
            <div className="bg-[#0B1B3D] border border-[#162B5B] text-emerald-400 text-xs px-3 py-1.5 rounded-full flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              Banco Conectado
            </div>
          ) : (
            <div className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs px-3 py-1.5 rounded-full flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              Dados indisponíveis
            </div>
          )}
        </div>
      </div>

      {/* Banner Informativo se o banco ainda não estiver conectado */}
      {!isDbConnected && (
        <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <h4 className="font-semibold text-amber-300">Não foi possível carregar o painel</h4>
            <p className="text-gray-300 mt-1">
              Os dados do aplicativo estão temporariamente indisponíveis. Atualize a página para consultar novamente.
            </p>
          </div>
        </div>
      )}

      {/* KPI Cards - Métricas Reais */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        
        {/* Card 1: Animais Cadastrados */}
        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl p-5 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Dna className="w-16 h-16 text-[#D4AF37]" />
          </div>
          <div className="relative z-10">
            <p className="text-gray-400 text-sm font-medium">Animais no Catálogo</p>
            <h2 className="text-3xl font-bold text-white mt-2">{animalsCount}</h2>
            <div className="flex items-center mt-4 text-gray-400 text-xs font-medium">
              <span>Touros, matrizes e doadoras ativas</span>
            </div>
          </div>
        </div>

        {/* Card 2: Criatórios & Cabanhas */}
        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl p-5 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Building2 className="w-16 h-16 text-[#D4AF37]" />
          </div>
          <div className="relative z-10">
            <p className="text-gray-400 text-sm font-medium">Criatórios Parceiros</p>
            <h2 className="text-3xl font-bold text-white mt-2">{breedersCount}</h2>
            <div className="flex items-center mt-4 text-gray-400 text-xs font-medium">
              <span>Fazendas e cabanhas cadastradas</span>
            </div>
          </div>
        </div>

        {/* Card 3: Assinantes Registrados */}
        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl p-5 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Users className="w-16 h-16 text-[#D4AF37]" />
          </div>
          <div className="relative z-10">
            <p className="text-gray-400 text-sm font-medium">Assinantes & Usuários</p>
            <h2 className="text-3xl font-bold text-white mt-2">{subscribersCount}</h2>
            <div className="flex items-center mt-4 text-gray-400 text-xs font-medium">
              <span>Visitantes, Criadores PRO e VIP</span>
            </div>
          </div>
        </div>

        {/* Card 4: Leilões Ativos */}
        <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl p-5 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Calendar className="w-16 h-16 text-[#D4AF37]" />
          </div>
          <div className="relative z-10">
            <p className="text-gray-400 text-sm font-medium">Leilões Agendados</p>
            <h2 className="text-3xl font-bold text-white mt-2">{activeAuctionsCount}</h2>
            <div className="flex items-center mt-4 text-gray-400 text-xs font-medium">
              <span>Transmissões e remates ao vivo</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-3">
          {/* Charts Component */}
          <DashboardCharts initialStats={stats} />
        </div>

        {/* Status do Sistema */}
        <div className="lg:col-span-1 mt-6">
          <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl p-5 shadow-sm h-full">
            <div className="mb-4">
              <h3 className="text-white font-medium text-lg">Status da Conexão</h3>
              <p className="text-sm text-gray-400">Ambiente de dados em produção</p>
            </div>
            
            <div className="space-y-4">
              {isDbConnected && <div className="bg-emerald-500/10 border border-emerald-500/20 p-3 rounded-lg flex items-start gap-3">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-400 mt-1 shrink-0" />
                <div>
                  <h4 className="text-sm font-semibold text-emerald-400">Dados do aplicativo</h4>
                  <p className="text-xs text-gray-300 mt-1">
                    O painel consulta a mesma base usada pelo NeloreHub.
                  </p>
                </div>
              </div>}

              <div className="bg-[#162B5B]/30 border border-[#162B5B] p-3 rounded-lg flex items-start gap-3">
                <AlertCircle className="w-4 h-4 text-[#D4AF37] mt-0.5 shrink-0" />
                <div>
                  <h4 className="text-sm font-semibold text-gray-200">Atualização dos gráficos</h4>
                  <p className="text-xs text-gray-400 mt-1">
                    Os gráficos atualizam a cada 30 segundos enquanto o painel está visível.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
