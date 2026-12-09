"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Search, Settings2, Trash2, User as UserIcon, Mail, ShieldCheck, Loader2, Calendar } from "lucide-react";
import { UserEditModal, type SubscriberUser } from "@/components/UserEditModal";
import { UserDeleteDialog } from "@/components/UserDeleteDialog";

export default function AssinantesPage() {
  return <Suspense fallback={<p className="text-sm text-gray-400">Carregando usuários…</p>}><SubscriberScope /></Suspense>;
}

function SubscriberScope() {
  const userId = useSearchParams().get("usuario")?.slice(0, 128) || "";
  return <SubscriberList key={userId} userId={userId} />;
}

function SubscriberList({ userId }: { userId: string }) {
  const [subscribers, setSubscribers] = useState<SubscriberUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [planFilter, setPlanFilter] = useState("Todos");

  const [selectedUser, setSelectedUser] = useState<SubscriberUser | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<SubscriberUser | null>(null);
  const [notice, setNotice] = useState("");
  const deletedIds = useRef(new Set<string>());

  useEffect(() => {
    let mounted = true;
    let inFlight = false;
    async function loadSubscribers(initial = false) {
      if (inFlight || (!initial && document.hidden)) return;
      inFlight = true;
      if (initial) setIsLoading(true);
      try {
        const url = userId ? `/api/users?id=${encodeURIComponent(userId)}` : "/api/users";
        const res = await fetch(url, {cache:"no-store"});
        if (res.ok) {
          const data = await res.json();
          if (mounted) setSubscribers(data.filter((user: SubscriberUser) => !deletedIds.current.has(user.id)));
        }
      } catch (error) {
        console.error("Erro ao carregar assinantes:", error);
      } finally {
        inFlight = false;
        if (mounted) setIsLoading(false);
      }
    }
    void loadSubscribers(true);
    const check = () => { void loadSubscribers(); };
    const timer = setInterval(check, 15_000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => { mounted = false; clearInterval(timer); window.removeEventListener("focus",check); document.removeEventListener("visibilitychange",check); };
  }, [userId]);

  const handleUserUpdated = (updatedUser: SubscriberUser) => {
    setSubscribers((prev) =>
      prev.map((s) => (s.id === updatedUser.id ? { ...s, ...updatedUser } : s))
    );
  };

  const filtered = subscribers.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.email.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (s.farmName && s.farmName.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesStatus = statusFilter === "Todos" || s.status === statusFilter;
    const matchesPlan =
      planFilter === "Todos" || s.planTier.toLowerCase() === planFilter.toLowerCase();
    return matchesSearch && matchesStatus && matchesPlan;
  });

  const formatPlanName = (tier: string) => {
    if (tier.toLowerCase() === "founder") return "Sócio-Fundador 🏅";
    if (tier.toLowerCase() === "vip") return "Cabanha VIP";
    if (tier.toLowerCase() === "pro") return "Criador PRO";
    return "Visitante Agro";
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Assinantes & Usuários</h1>
          <p className="text-gray-400 text-sm mt-1">
            Gerencie planos, senhas de acesso, dados cadastrais e permissões administrativas no NeloreHub.
          </p>
        </div>
        {!userId && <div className="flex items-center gap-3">
          <div className="bg-[#162B5B]/50 px-4 py-2 rounded-lg border border-[#162B5B] flex items-center">
            <ShieldCheck className="w-4 h-4 text-[#D4AF37] mr-2" />
            <span className="text-sm font-medium text-white">
              {subscribers.filter((s) => s.status === "Ativo" && s.planTier !== "free").length} Assinaturas ativas
            </span>
          </div>
          <div className="bg-[#162B5B]/50 px-4 py-2 rounded-lg border border-[#162B5B] flex items-center">
            <span className="text-sm font-medium text-[#D4AF37]">
              {subscribers.filter((s) => s.planTier.toLowerCase() === "vip").length} VIP
            </span>
          </div>
        </div>}
      </div>

      {userId && <Link href="/assinantes" className="inline-flex text-sm font-medium text-[#D4AF37] hover:underline">Ver todos os usuários</Link>}
      {notice && <p role="status" className="text-sm text-emerald-300">{notice}</p>}

      {/* Toolbar */}
      {!userId && <div className="flex flex-col md:flex-row gap-4 justify-between">
        <div className="relative flex-1 max-w-md">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="w-4 h-4 text-gray-400" />
          </span>
          <input 
            type="text" 
            placeholder="Buscar por nome, e-mail ou fazenda..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-gray-200 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="bg-[#0B1B3D] border border-[#162B5B] text-gray-300 px-4 py-2 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="Todos">Plano: Todos</option>
            <option value="founder">Sócio-Fundador 🏅</option>
            <option value="vip">Cabanha VIP</option>
            <option value="pro">Criador PRO</option>
            <option value="free">Visitante Agro (Free)</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0B1B3D] border border-[#162B5B] text-gray-300 px-4 py-2 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="Todos">Status: Todos</option>
            <option value="Ativo">Status: Ativo</option>
            <option value="Cancelado">Status: Cancelado</option>
            <option value="Pendente">Status: Pendente</option>
            <option value="Bloqueado">Status: Bloqueado</option>
          </select>
        </div>
      </div>}

      {/* Table */}
      <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#162B5B]/30 border-b border-[#162B5B]">
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Usuário</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Contato / Fazenda</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Plano & Vigência</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Conta</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider">Cliente Desde</th>
                <th className="px-6 py-4 text-xs font-semibold text-gray-400 uppercase tracking-wider text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#162B5B]">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <div className="flex items-center justify-center gap-2">
                      <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
                      <span>Carregando dados dos assinantes...</span>
                    </div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    {userId ? "Usuário não encontrado." : "Nenhum usuário encontrado para os filtros selecionados."}
                  </td>
                </tr>
              ) : (
                filtered.map((sub) => {
                  const planName = formatPlanName(sub.planTier);
                  const subPeriodEnd = sub.subscriptions?.[0]?.currentPeriodEnd;

                  return (
                    <tr key={sub.id} className="hover:bg-[#162B5B]/20 transition-colors group">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="h-9 w-9 rounded-full bg-[#162B5B] flex items-center justify-center text-[#D4AF37] border border-[#D4AF37]/30 font-bold text-xs">
                            {sub.name ? sub.name.slice(0, 2).toUpperCase() : <UserIcon className="w-4 h-4" />}
                          </div>
                          <div className="ml-4">
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-white">{sub.name}</span>
                              {sub.role === "ADMIN" && (
                                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30">
                                  ADMIN
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col text-sm text-gray-400">
                          <span className="flex items-center">
                            <Mail className="w-3.5 h-3.5 mr-1.5 opacity-70" />
                            {sub.email}
                          </span>
                          {sub.farmName && (
                            <span className="text-xs text-gray-500 mt-0.5">{sub.farmName}</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex flex-col">
                          <span className={`px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-md border w-fit
                            ${sub.planTier.toLowerCase() === 'founder' ? 'bg-amber-500/15 text-amber-300 border-amber-400/40' :
                              sub.planTier.toLowerCase() === 'vip' ? 'bg-[#D4AF37]/10 text-[#D4AF37] border-[#D4AF37]/25' : 
                              sub.planTier.toLowerCase() === 'pro' ? 'bg-blue-500/10 text-blue-400 border-blue-500/25' : 
                              'bg-gray-500/10 text-gray-400 border-gray-500/25'}`}>
                            {planName}
                          </span>
                          {subPeriodEnd ? (
                            <span className="text-[11px] text-gray-400 mt-1 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-[#D4AF37]" />
                              Até {new Date(subPeriodEnd).toLocaleDateString('pt-BR')}
                            </span>
                          ) : (
                            <span className="text-[11px] text-gray-500 mt-1">
                              {sub.planTier.toLowerCase() === 'free' ? 'Sem expiração' : 'Vigência Contínua'}
                            </span>
                          )}
                          <span className="text-xs text-gray-400 mt-1">
                            {sub.subscriptions?.[0]?.status === "CANCELED" && sub.planTier !== "free" ? "Renovação cancelada; acesso até o fim da vigência" :
                              sub.planTier !== "free" ? "Assinatura ativa" :
                              ({PENDING:"Aguardando pagamento",PAST_DUE:"Pagamento em atraso",SUSPENDED:"Acesso suspenso",CANCELED:"Assinatura cancelada",EXPIRED:"Assinatura encerrada"} as Record<string,string>)[sub.subscriptions?.[0]?.status || ""] || "Sem assinatura ativa"}
                          </span>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {sub.status === 'Ativo' ? (
                          <span className="flex items-center text-sm text-emerald-400">
                            <span className="w-2 h-2 rounded-full bg-emerald-400 mr-2"></span>
                            Ativo
                          </span>
                        ) : sub.status === 'Pendente' ? (
                          <span className="flex items-center text-sm text-amber-400">
                            <span className="w-2 h-2 rounded-full bg-amber-400 mr-2"></span>
                            Pendente
                          </span>
                        ) : (
                          <span className="flex items-center text-sm text-red-400">
                            <span className="w-2 h-2 rounded-full bg-red-400 mr-2"></span>
                            {sub.status}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-400">
                        {new Date(sub.createdAt).toLocaleDateString('pt-BR')}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <button
                          onClick={() => {
                            setSelectedUser(sub);
                            setIsModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#162B5B]/80 hover:bg-[#D4AF37] border border-[#D4AF37]/40 text-xs font-semibold text-[#D4AF37] hover:text-[#0B1B3D] transition-all shadow-sm"
                          title="Gerenciar plano, senha e dados"
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                          <span>Gerenciar</span>
                        </button>
                        {sub.role.toUpperCase() !== "ADMIN" && (
                          <button type="button" onClick={() => { setNotice(""); setDeleteTarget(sub); }}
                            aria-label={`Excluir ${sub.name}`} title="Excluir usuário"
                            className="ml-2 inline-flex items-center gap-1.5 rounded-lg border border-red-400/30 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-400/15 focus-visible:outline-2 focus-visible:outline-red-300">
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Excluir
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Management Modal */}
      <UserEditModal
        user={selectedUser}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setSelectedUser(null);
        }}
        onSuccess={handleUserUpdated}
      />
      {deleteTarget && (
        <UserDeleteDialog user={deleteTarget} onClose={() => setDeleteTarget(null)} onDeleted={() => {
          deletedIds.current.add(deleteTarget.id);
          setSubscribers(current => current.filter(user => user.id !== deleteTarget.id));
          setNotice("Usuário excluído.");
          setDeleteTarget(null);
        }} />
      )}
    </div>
  );
}

