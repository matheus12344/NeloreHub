"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  Bug,
  Lightbulb,
  MessageSquare,
  Search,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Smartphone,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  RefreshCw,
  FileText,
  Send,
} from "lucide-react";

const statuses = {
  PENDING: { label: "Pendente", style: "bg-amber-500/20 text-amber-300 border-amber-500/30" },
  IN_REVIEW: { label: "Em análise", style: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  RESOLVED: { label: "Resolvido", style: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30" },
  DECLINED: { label: "Sem previsão", style: "bg-slate-500/20 text-slate-300 border-slate-500/30" },
} as const;
type FeedbackStatus = keyof typeof statuses;

interface FeedbackItem {
  id: string;
  userId?: string | null;
  userName?: string | null;
  userEmail?: string | null;
  type: "BUG" | "FEEDBACK" | "SUGGESTION";
  title: string;
  description: string;
  deviceInfo?: string | null;
  screenshotUrl?: string | null;
  status: FeedbackStatus;
  adminNotes?: string | null;
  responseText?: string | null;
  responseVersion: number;
  responsePublishedAt?: string | null;
  responseReadAt?: string | null;
  createdAt: string;
  updatedAt: string;
  user?: {
    id: string;
    name: string;
    email: string;
    farmName?: string | null;
    planTier: string;
  } | null;
}

export default function FeedbacksPage() {
  const [reports, setReports] = useState<FeedbackItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Todos");
  const [typeFilter, setTypeFilter] = useState("Todos");
  const [selectedReport, setSelectedReport] = useState<FeedbackItem | null>(null);
  const [adminNotesDraft, setAdminNotesDraft] = useState("");
  const [statusDraft, setStatusDraft] = useState<FeedbackStatus>("PENDING");
  const [responseDraft, setResponseDraft] = useState("");
  const [notice, setNotice] = useState<{ error: boolean; text: string } | null>(null);
  const detailRef = useRef<HTMLDivElement>(null);

  const loadFeedbacks = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/feedback", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setReports(data.reports || []);
        setSelectedReport(null);
      }
    } catch (error) {
      console.error("Erro ao carregar feedbacks:", error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFeedbacks();
  }, [loadFeedbacks]);

  function selectReport(report: FeedbackItem) {
    if (isUpdating || selectedReport?.id === report.id) return;
    setSelectedReport(report);
    setAdminNotesDraft(report.adminNotes || "");
    setStatusDraft(report.status);
    setResponseDraft("");
    setNotice(null);
    if (window.matchMedia("(max-width: 1023px)").matches) {
      detailRef.current?.scrollIntoView({ block: "start" });
    }
  }

  const handleUpdate = async (action: "publish" | "status" | "note") => {
    if (!selectedReport || isUpdating) return;
    const { id } = selectedReport;
    const changes = action === "publish"
      ? { status: statusDraft, responseText: responseDraft, expectedResponseVersion: selectedReport.responseVersion }
      : action === "status" ? { status: statusDraft } : { adminNotes: adminNotesDraft };
    setIsUpdating(id);
    setNotice(null);
    try {
      const res = await fetch("/api/feedback", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...changes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setNotice({ error: true, text: data.error || "Não foi possível salvar a atualização." });
        return;
      }
      const updated = data.report as FeedbackItem;
      setReports(prev => prev.map(report => report.id === id ? { ...report, ...updated } : report));
      setSelectedReport(prev => prev?.id === id ? { ...prev, ...updated } : prev);
      if (action === "publish") setResponseDraft("");
      const unchanged = updated.responseVersion === selectedReport.responseVersion;
      setNotice({ error: false, text: action === "publish"
        ? unchanged ? "Essa resposta já foi enviada." : "Atualização enviada ao autor."
        : "Informações internas salvas." });
    } catch {
      setNotice({ error: true, text: "A conexão falhou. Tente salvar novamente." });
    } finally {
      setIsUpdating(null);
    }
  };

  const filtered = reports.filter((r) => {
    const matchesSearch =
      r.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      r.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (r.userEmail && r.userEmail.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (r.userName && r.userName.toLowerCase().includes(searchTerm.toLowerCase()));

    const matchesStatus = statusFilter === "Todos" || r.status === statusFilter;
    const matchesType = typeFilter === "Todos" || r.type === typeFilter;

    return matchesSearch && matchesStatus && matchesType;
  });

  const pendingCount = reports.filter((r) => r.status === "PENDING").length;
  const resolvedCount = reports.filter((r) => r.status === "RESOLVED").length;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-white tracking-tight">
              Feedbacks & Reportes de Bugs
            </h1>
            {pendingCount > 0 && (
              <span className="px-2.5 py-0.5 text-xs font-bold rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                {pendingCount} Pendente{pendingCount > 1 ? "s" : ""}
              </span>
            )}
          </div>
          <p className="text-gray-400 text-sm mt-1">
            Canal prioritário de retornos técnicos e sugestões enviadas por Sócios-Fundadores e usuários do aplicativo.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadFeedbacks}
            disabled={isLoading || Boolean(isUpdating)}
            className="p-2 rounded-lg bg-[#162B5B]/50 hover:bg-[#162B5B] text-gray-300 hover:text-white border border-[#162B5B] transition-colors"
            title="Atualizar lista"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`} />
          </button>
          <div className="bg-[#162B5B]/50 px-4 py-2 rounded-lg border border-[#162B5B] flex items-center">
            <AlertTriangle className="w-4 h-4 text-amber-400 mr-2" />
            <span className="text-sm font-medium text-white">{pendingCount} Pendentes</span>
          </div>
          <div className="bg-[#162B5B]/50 px-4 py-2 rounded-lg border border-[#162B5B] flex items-center">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 mr-2" />
            <span className="text-sm font-medium text-white">{resolvedCount} Resolvidos</span>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-col md:flex-row gap-4 justify-between">
        <div className="relative flex-1 max-w-md">
          <span className="absolute inset-y-0 left-0 flex items-center pl-3">
            <Search className="w-4 h-4 text-gray-400" />
          </span>
          <input
            type="text"
            placeholder="Buscar por título, descrição ou e-mail..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-[#0B1B3D] border border-[#162B5B] text-gray-200 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-[#0B1B3D] border border-[#162B5B] text-gray-300 px-4 py-2 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="Todos">Tipo: Todos</option>
            <option value="BUG">🐛 Bug / Erro</option>
            <option value="FEEDBACK">💬 Feedback Geral</option>
            <option value="SUGGESTION">💡 Sugestão</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-[#0B1B3D] border border-[#162B5B] text-gray-300 px-4 py-2 rounded-lg text-sm focus:outline-none focus:border-[#D4AF37]"
          >
            <option value="Todos">Status: Todos</option>
            {Object.entries(statuses).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
      </div>

      {/* Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Reports List */}
        <div className="lg:col-span-2 space-y-3">
          {isLoading ? (
            <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-12 text-center text-gray-400">
              <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3 text-[#D4AF37]" />
              <p>Carregando reportes de feedbacks...</p>
            </div>
          ) : filtered.length === 0 ? (
            <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-12 text-center text-gray-400">
              <MessageSquare className="w-10 h-10 mx-auto mb-3 opacity-30 text-gray-400" />
              <p className="font-semibold text-white">Nenhum reporte encontrado</p>
              <p className="text-xs text-gray-400 mt-1">
                {reports.length === 0
                  ? "Assim que os sócios-fundadores enviarem sugestões ou bugs no app, eles aparecerão aqui em tempo real."
                  : "Nenhum resultado corresponde aos filtros aplicados."}
              </p>
            </div>
          ) : (
            filtered.map((report) => {
              const isSelected = selectedReport?.id === report.id;
              const isFounder =
                report.user?.planTier === "founder" ||
                report.userEmail?.toLowerCase().includes("fundador");

              return (
                <div
                  key={report.id}
                  role="button"
                  tabIndex={0}
                  aria-pressed={isSelected}
                  onClick={() => selectReport(report)}
                  onKeyDown={event => {
                    if (event.key === "Enter" || event.key === " ") {
                      event.preventDefault();
                      selectReport(report);
                    }
                  }}
                  className={`p-5 rounded-xl border transition-all cursor-pointer ${
                    isSelected
                      ? "bg-[#162B5B]/60 border-[#D4AF37] ring-1 ring-[#D4AF37]"
                      : "bg-[#0B1B3D] border-[#162B5B] hover:border-[#D4AF37]/50 hover:bg-[#0E2046]"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      {report.type === "BUG" ? (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-red-500/20 text-red-300 border border-red-500/30 flex items-center gap-1">
                          <Bug className="w-3 h-3" /> BUG
                        </span>
                      ) : report.type === "SUGGESTION" ? (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                          <Lightbulb className="w-3 h-3" /> SUGESTÃO
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-blue-500/20 text-blue-300 border border-blue-500/30 flex items-center gap-1">
                          <MessageSquare className="w-3 h-3" /> FEEDBACK
                        </span>
                      )}

                      {isFounder && (
                        <span className="px-2 py-0.5 text-[11px] font-bold rounded bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/40 flex items-center gap-1">
                          <Sparkles className="w-3 h-3" /> SÓCIO-FUNDADOR
                        </span>
                      )}

                      <span className="text-xs text-gray-400">
                        {new Date(report.createdAt).toLocaleString("pt-BR")}
                      </span>
                    </div>

                    <span className={`px-2.5 py-0.5 text-[11px] font-bold rounded-full border shrink-0 ${statuses[report.status].style}`}>
                      {statuses[report.status].label}
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-white mb-1.5">{report.title}</h3>
                  <p className="text-sm text-gray-300 line-clamp-2 leading-relaxed">
                    {report.description}
                  </p>

                  <div className="mt-3 pt-3 border-t border-[#162B5B]/80 flex items-center justify-between text-xs text-gray-400">
                    <span className="truncate max-w-[240px]">
                      De: <strong className="text-gray-200">{report.userEmail || report.userName || "Usuário Anônimo"}</strong>
                    </span>
                    {report.responsePublishedAt ? (
                      <span>{report.responseReadAt ? "Resposta lida" : "Resposta enviada"}</span>
                    ) : report.deviceInfo && (
                      <span className="flex items-center gap-1 text-[11px] text-gray-400 truncate max-w-[200px]">
                        <Smartphone className="w-3 h-3" /> {report.deviceInfo}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Report Detail Sidebar */}
        <div ref={detailRef} className="lg:col-span-1 scroll-mt-20">
          {selectedReport ? (
            <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-6 sticky top-6 space-y-5">
              <div className="flex items-start justify-between">
                <div>
                  <span className="text-[10px] font-mono text-gray-500">ID: {selectedReport.id.slice(-8)}</span>
                  <h2 className="text-lg font-bold text-white mt-1">{selectedReport.title}</h2>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Relato Completo
                </label>
                <div className="p-3.5 rounded-xl bg-[#07132D] border border-[#162B5B] text-sm text-gray-200 whitespace-pre-wrap leading-relaxed max-h-60 overflow-y-auto">
                  {selectedReport.description}
                </div>
              </div>

              {selectedReport.screenshotUrl && /^https:\/\//i.test(selectedReport.screenshotUrl) && (
                <div>
                  <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                    Anexo / Screenshot
                  </label>
                  <a
                    href={selectedReport.screenshotUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-[#D4AF37] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Abrir imagem anexa
                  </a>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1">
                  Dados do Usuário & Dispositivo
                </label>
                <div className="p-3 rounded-xl bg-[#07132D] border border-[#162B5B] text-xs text-gray-300 space-y-1">
                  <div><strong>Email:</strong> {selectedReport.userEmail || "Não informado"}</div>
                  {selectedReport.user?.farmName && (
                    <div><strong>Fazenda:</strong> {selectedReport.user.farmName}</div>
                  )}
                  <div><strong>Dispositivo:</strong> {selectedReport.deviceInfo || "Não especificado"}</div>
                  <div><strong>Data:</strong> {new Date(selectedReport.createdAt).toLocaleString("pt-BR")}</div>
                </div>
              </div>

              <form className="space-y-3 border-t border-[#162B5B] pt-4" onSubmit={event => {
                event.preventDefault();
                void handleUpdate(selectedReport.userId ? "publish" : "status");
              }}>
                <h3 className="font-semibold text-white">Responder ao autor</h3>
                {selectedReport.userId ? (
                  <p className="text-xs text-gray-300">A mensagem e o status ficam disponíveis no app apenas para quem enviou o relato.</p>
                ) : <p className="text-xs text-amber-300">Relato sem conta vinculada. Você pode atualizar o status pelo painel.</p>}
                <label htmlFor="feedback-status" className="block text-sm text-gray-300">Status</label>
                <select id="feedback-status" value={statusDraft} onChange={event => setStatusDraft(event.target.value as FeedbackStatus)}
                  disabled={Boolean(isUpdating)}
                  className="w-full rounded-lg border border-[#162B5B] bg-[#07132D] p-2.5 text-sm text-gray-200">
                  {Object.entries(statuses).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
                </select>
                {selectedReport.userId && (
                  <>
                    <label htmlFor="feedback-reply" className="block text-sm text-gray-300">Mensagem para o autor</label>
                    <textarea id="feedback-reply" value={responseDraft} onChange={event => setResponseDraft(event.target.value)}
                      placeholder="Ex. A correção já está disponível. Atualize a página e tente novamente."
                      rows={4} maxLength={2000} required disabled={Boolean(isUpdating)}
                      className="w-full rounded-lg border border-[#162B5B] bg-[#07132D] p-2.5 text-sm text-gray-200 focus:border-[#D4AF37]" />
                  </>
                )}
                <button type="submit" disabled={Boolean(isUpdating) || Boolean(selectedReport.userId && !responseDraft.trim())}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#07132D] disabled:opacity-50">
                  <Send className="size-4" /> {selectedReport.userId ? "Enviar atualização" : "Salvar status"}
                </button>
              </form>

              {selectedReport.responsePublishedAt && (
                <div className="space-y-2 rounded-lg border border-[#162B5B] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-gray-300">
                    <strong className="text-white">Última resposta</strong>
                    <span>{selectedReport.responseReadAt ? "Lida pelo autor" : "Aguardando leitura"}</span>
                  </div>
                  <p className="whitespace-pre-wrap break-words text-sm text-gray-200">{selectedReport.responseText}</p>
                  <p className="text-xs text-gray-400">{new Date(selectedReport.responsePublishedAt).toLocaleString("pt-BR")}</p>
                </div>
              )}

              <form className="space-y-2 border-t border-[#162B5B] pt-4" onSubmit={event => {
                event.preventDefault();
                void handleUpdate("note");
              }}>
                <label htmlFor="feedback-note" className="block text-sm font-medium text-gray-300">Nota interna</label>
                <textarea id="feedback-note" value={adminNotesDraft} onChange={event => setAdminNotesDraft(event.target.value)}
                  maxLength={2000} rows={3} disabled={Boolean(isUpdating)}
                  className="w-full rounded-lg border border-[#162B5B] bg-[#07132D] p-2.5 text-sm text-gray-200" />
                <button type="submit" disabled={Boolean(isUpdating) || adminNotesDraft.trim() === (selectedReport.adminNotes || "")}
                  className="rounded-lg border border-[#294675] px-3 py-2 text-xs font-semibold text-gray-200 disabled:opacity-50">Salvar nota</button>
              </form>
              {notice && <p role={notice.error ? "alert" : "status"} className={notice.error ? "text-sm text-rose-300" : "text-sm text-emerald-300"}>{notice.text}</p>}
            </div>
          ) : (
            <div className="bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-8 text-center text-gray-400 sticky top-6">
              <FileText className="w-10 h-10 mx-auto mb-3 opacity-30 text-gray-400" />
              <p className="font-semibold text-white">Nenhum item selecionado</p>
              <p className="text-xs text-gray-400 mt-1">
                Selecione um reporte na lista ao lado para inspecionar os detalhes técnicos e atualizar o status.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

