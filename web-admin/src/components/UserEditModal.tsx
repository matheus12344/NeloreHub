"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  User as UserIcon,
  Mail,
  Phone,
  Building,
  Shield,
  KeyRound,
  Calendar,
  Sparkles,
  Copy,
  Check,
  Eye,
  EyeOff,
  AlertCircle,
  CheckCircle2,
  Loader2,
  Send,
  Trophy,
  Star,
  Users,
} from "lucide-react";

export interface SubscriberUser {
  id: string;
  name: string;
  email: string;
  farmName?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  role: string;
  planTier: string;
  status: string;
  createdAt: string;
  subscriptions?: {
    id: string;
    plan: string;
    status: string;
    currentPeriodEnd?: string | null;
  }[];
}

interface UserEditModalProps {
  user: SubscriberUser | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updatedUser: SubscriberUser) => void;
}

type TabType = "geral" | "plano" | "senha" | "role";

export function UserEditModal({ user, isOpen, onClose, onSuccess }: UserEditModalProps) {
  const [activeTab, setActiveTab] = useState<TabType>("geral");
  const [isLoading, setIsLoading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Form states
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [farmName, setFarmName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [planTier, setPlanTier] = useState("free");
  const [status, setStatus] = useState("Ativo");
  const [role, setRole] = useState("USER");
  const [periodEnd, setPeriodEnd] = useState("");
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setEmail(user.email || "");
      setFarmName(user.farmName || "");
      setPhone(user.phone || "");
      setWhatsapp(user.whatsapp || "");
      setPlanTier(user.planTier?.toLowerCase() || "free");
      setStatus(user.status || "Ativo");
      setRole(user.role?.toUpperCase() || "USER");
      setNewPassword("");
      setErrorMsg(null);
      setSuccessMsg(null);
      setCopied(false);

      const latestSub = user.subscriptions?.[0];
      if (latestSub?.currentPeriodEnd) {
        try {
          const isoDate = new Date(latestSub.currentPeriodEnd).toISOString().split("T")[0];
          setPeriodEnd(isoDate);
        } catch {
          setPeriodEnd("");
        }
      } else {
        setPeriodEnd("");
      }
    }
  }, [user]);

  if (!isOpen || !user) return null;

  const handleGeneratePassword = () => {
    const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    let randomPart = "";
    for (let i = 0; i < 6; i++) {
      randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    const generated = `Nelore@${randomPart}`;
    setNewPassword(generated);
    setShowPassword(true);
    if (navigator.clipboard) {
      navigator.clipboard.writeText(generated);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleSendResetEmail = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSendingReset(true);

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sendResetEmail: true }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Falha ao enviar e-mail de recuperação.");
      }

      setSuccessMsg(`Link de redefinição de senha enviado com sucesso para ${email}!`);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro ao solicitar recuperação de senha.");
    } finally {
      setIsSendingReset(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!name.trim()) {
      setErrorMsg("O nome completo é obrigatório.");
      return;
    }
    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Informe um endereço de e-mail válido.");
      return;
    }
    if (newPassword && newPassword.length < 6) {
      setErrorMsg("A nova senha deve ter no mínimo 6 caracteres.");
      return;
    }

    setIsLoading(true);

    try {
      const payload: Record<string, any> = {
        name: name.trim(),
        email: email.trim().toLowerCase(),
        farmName: farmName.trim() || null,
        phone: phone.trim() || null,
        whatsapp: whatsapp.trim() || null,
        planTier,
        status,
        role,
        subscriptionPeriodEnd: periodEnd ? new Date(periodEnd).toISOString() : null,
      };

      if (newPassword.trim()) {
        payload.newPassword = newPassword.trim();
      }

      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Não foi possível atualizar o usuário.");
      }

      setSuccessMsg("Dados do usuário atualizados com sucesso!");
      onSuccess(data);
      setTimeout(() => {
        onClose();
      }, 1200);
    } catch (err: any) {
      setErrorMsg(err.message || "Erro inesperado ao salvar alterações.");
    } finally {
      setIsLoading(false);
    }
  };

  const setPresetDate = (days: number | null) => {
    if (days === null) {
      setPeriodEnd("");
      return;
    }
    const d = new Date(Date.now() + days * 86400000);
    setPeriodEnd(d.toISOString().split("T")[0]);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl bg-[#0B1B3D] border border-[#162B5B] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-[#162B5B] bg-[#162B5B]/30 flex items-start justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-[#162B5B] border border-[#D4AF37]/30 flex items-center justify-center text-[#D4AF37] font-bold text-lg">
              {name ? name.slice(0, 2).toUpperCase() : <UserIcon className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-white tracking-wide">{user.name}</h2>
                <span
                  className={`px-2 py-0.5 text-xs font-semibold rounded border ${
                    planTier === "vip"
                      ? "bg-[#D4AF37]/15 text-[#D4AF37] border-[#D4AF37]/30"
                      : planTier === "pro"
                      ? "bg-blue-500/15 text-blue-400 border-blue-500/30"
                      : "bg-gray-500/15 text-gray-300 border-gray-500/30"
                  }`}
                >
                  {planTier.toUpperCase()}
                </span>
                {role === "ADMIN" && (
                  <span className="px-2 py-0.5 text-xs font-semibold rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                    ADMIN
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">{user.email}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white transition-colors p-1.5 rounded-lg hover:bg-[#162B5B]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-[#162B5B] bg-[#07132D] px-6">
          <button
            type="button"
            onClick={() => setActiveTab("geral")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === "geral"
                ? "border-[#D4AF37] text-[#D4AF37]"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <UserIcon className="w-4 h-4" />
            Dados Cadastrais
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("plano")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === "plano"
                ? "border-[#D4AF37] text-[#D4AF37]"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Trophy className="w-4 h-4" />
            Plano & Assinatura
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("senha")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === "senha"
                ? "border-[#D4AF37] text-[#D4AF37]"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <KeyRound className="w-4 h-4" />
            Segurança & Senha
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("role")}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-all flex items-center gap-2 ${
              activeTab === "role"
                ? "border-[#D4AF37] text-[#D4AF37]"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Shield className="w-4 h-4" />
            Papel & Acesso
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSave} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Status Alerts */}
          {errorMsg && (
            <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200">
              <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* TAB 1: GERAL */}
          {activeTab === "geral" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                  Nome Completo / Titular
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Nome do produtor ou criatório"
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                  E-mail de Acesso
                </label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                />
                <p className="text-[11px] text-gray-500 mt-1">
                  Se alterado, o novo e-mail será sincronizado automaticamente no Supabase Auth para login.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                  Nome da Fazenda / Criatório
                </label>
                <input
                  type="text"
                  value={farmName}
                  onChange={(e) => setFarmName(e.target.value)}
                  placeholder="Ex: Fazenda Santa Maria"
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    Telefone de Contato
                  </label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(00) 0000-0000"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    WhatsApp Comercial
                  </label>
                  <input
                    type="text"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(00) 90000-0000"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PLANO & ASSINATURA */}
          {activeTab === "plano" && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                  Plano Ativo no NeloreHub
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                  {/* SÓCIO-FUNDADOR */}
                  <div
                    onClick={() => setPlanTier("founder")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all text-left flex flex-col justify-between ${
                      planTier === "founder"
                        ? "bg-amber-500/20 border-amber-400 ring-1 ring-amber-400"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Sparkles className={`w-5 h-5 ${planTier === "founder" ? "text-amber-300" : "text-gray-400"}`} />
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/30 text-amber-300 border border-amber-500/40">
                        FUNDADOR
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">Sócio-Fundador 🏅</div>
                    <div className="text-[11px] text-gray-400 mt-1">VIP vitalício + report de bugs</div>
                  </div>

                  {/* VIP */}
                  <div
                    onClick={() => setPlanTier("vip")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all text-left flex flex-col justify-between ${
                      planTier === "vip"
                        ? "bg-[#D4AF37]/15 border-[#D4AF37] ring-1 ring-[#D4AF37]"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Trophy className={`w-5 h-5 ${planTier === "vip" ? "text-[#D4AF37]" : "text-gray-400"}`} />
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#D4AF37]/20 text-[#D4AF37]">
                        VIP
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">Cabanha VIP</div>
                    <div className="text-[11px] text-gray-400 mt-1">Acesso irrestrito a DEPs e leilões</div>
                  </div>

                  {/* PRO */}
                  <div
                    onClick={() => setPlanTier("pro")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all text-left flex flex-col justify-between ${
                      planTier === "pro"
                        ? "bg-blue-500/15 border-blue-400 ring-1 ring-blue-400"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Star className={`w-5 h-5 ${planTier === "pro" ? "text-blue-400" : "text-gray-400"}`} />
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400">
                        PRO
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">Criador PRO</div>
                    <div className="text-[11px] text-gray-400 mt-1">Filtros avançados e favoritos</div>
                  </div>

                  {/* FREE */}
                  <div
                    onClick={() => setPlanTier("free")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all text-left flex flex-col justify-between ${
                      planTier === "free"
                        ? "bg-gray-500/20 border-gray-400 ring-1 ring-gray-400"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Users className={`w-5 h-5 ${planTier === "free" ? "text-gray-300" : "text-gray-400"}`} />
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-gray-500/20 text-gray-300">
                        FREE
                      </span>
                    </div>
                    <div className="text-sm font-bold text-white">Visitante Agro</div>
                    <div className="text-[11px] text-gray-400 mt-1">Visualização básica do catálogo</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    Status da Assinatura
                  </label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  >
                    <option value="Ativo">Ativo (Acesso Liberado)</option>
                    <option value="Pendente">Pendente (Aguardando Pagamento)</option>
                    <option value="Cancelado">Cancelado (Sem Acesso)</option>
                    <option value="Bloqueado">Bloqueado (Suspenso)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                    Data de Expiração / Validade
                  </label>
                  <input
                    type="date"
                    value={periodEnd}
                    onChange={(e) => setPeriodEnd(e.target.value)}
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              {/* Quick Date Presets */}
              <div>
                <label className="block text-[11px] font-medium text-gray-400 mb-1.5">
                  Atalhos de Vigência Rápida:
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setPresetDate(30)}
                    className="px-2.5 py-1 text-xs rounded-md bg-[#162B5B] text-gray-200 hover:text-white hover:bg-[#162B5B]/80 transition-colors"
                  >
                    +30 Dias
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDate(90)}
                    className="px-2.5 py-1 text-xs rounded-md bg-[#162B5B] text-gray-200 hover:text-white hover:bg-[#162B5B]/80 transition-colors"
                  >
                    +3 Meses
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDate(180)}
                    className="px-2.5 py-1 text-xs rounded-md bg-[#162B5B] text-gray-200 hover:text-white hover:bg-[#162B5B]/80 transition-colors"
                  >
                    +6 Meses
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDate(365)}
                    className="px-2.5 py-1 text-xs rounded-md bg-[#162B5B] text-gray-200 hover:text-white hover:bg-[#162B5B]/80 transition-colors"
                  >
                    +1 Ano
                  </button>
                  <button
                    type="button"
                    onClick={() => setPresetDate(null)}
                    className="px-2.5 py-1 text-xs rounded-md bg-amber-500/15 text-[#D4AF37] border border-[#D4AF37]/30 hover:bg-amber-500/25 transition-colors"
                  >
                    Acesso Vitalício (Sem Validade)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: SEGURANÇA & SENHA */}
          {activeTab === "senha" && (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-[#162B5B]/30 border border-[#162B5B] space-y-3">
                <div className="flex items-start gap-3">
                  <KeyRound className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-semibold text-white">Redefinição Direta de Senha</h4>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Você pode definir uma nova senha segura para o usuário agora mesmo. A senha será criptografada
                      com bcrypt no Supabase Auth.
                    </p>
                  </div>
                </div>

                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Digite a nova senha (mínimo 6 dígitos)"
                    className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-lg pl-3.5 pr-20 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37]"
                  />
                  <div className="absolute right-2 top-2 flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="p-1.5 text-gray-400 hover:text-white transition-colors"
                      title={showPassword ? "Ocultar" : "Mostrar"}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                    {newPassword && (
                      <button
                        type="button"
                        onClick={() => {
                          if (navigator.clipboard) {
                            navigator.clipboard.writeText(newPassword);
                            setCopied(true);
                            setTimeout(() => setCopied(false), 2000);
                          }
                        }}
                        className="p-1.5 text-gray-400 hover:text-[#D4AF37] transition-colors"
                        title="Copiar senha"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="text-xs font-semibold text-[#D4AF37] hover:underline flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    Gerar Senha Forte Aleatória
                  </button>

                  {copied && <span className="text-xs text-emerald-400 font-medium">Copiada para a área de transferência!</span>}
                </div>
              </div>

              {/* Alternative: Send Recovery Email */}
              <div className="p-4 rounded-xl bg-[#07132D] border border-[#162B5B] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h4 className="text-sm font-semibold text-white">Disparar Link por E-mail</h4>
                  <p className="text-xs text-gray-400 mt-0.5">
                    O pecuarista receberá as instruções para definir a própria senha pelo e-mail oficial.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSendResetEmail}
                  disabled={isSendingReset}
                  className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#162B5B] text-gray-200 hover:text-white hover:bg-[#162B5B]/80 transition-colors flex items-center justify-center gap-2 shrink-0 disabled:opacity-50"
                >
                  {isSendingReset ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Enviando...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Enviar Link de Reset</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* TAB 4: PAPEL & ACESSO */}
          {activeTab === "role" && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30">
                <div className="flex items-start gap-2.5">
                  <Shield className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="text-sm font-bold text-amber-300">Controle de Privilégios Administrativos</h4>
                    <p className="text-xs text-amber-200/80 mt-1 leading-relaxed">
                      Usuários com papel <strong>ADMIN</strong> possuem autorização total para alterar dados de animais,
                      cadastrar leilões, criar criadores e gerenciar outros usuários neste painel. Conceda com cautela.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-2">
                  Nível de Permissão
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div
                    onClick={() => setRole("USER")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all ${
                      role === "USER"
                        ? "bg-[#162B5B]/50 border-[#D4AF37] ring-1 ring-[#D4AF37]"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-white">USER (Padrão)</span>
                      {role === "USER" && <Check className="w-4 h-4 text-[#D4AF37]" />}
                    </div>
                    <p className="text-xs text-gray-400">Cliente pecuarista comum, acesso restrito ao app do usuário.</p>
                  </div>

                  <div
                    onClick={() => setRole("ADMIN")}
                    className={`cursor-pointer p-4 rounded-xl border transition-all ${
                      role === "ADMIN"
                        ? "bg-amber-500/15 border-amber-400 ring-1 ring-amber-400"
                        : "bg-[#07132D] border-[#162B5B] hover:border-gray-500"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-amber-300">ADMINISTRADOR</span>
                      {role === "ADMIN" && <Check className="w-4 h-4 text-amber-400" />}
                    </div>
                    <p className="text-xs text-gray-400">Acesso completo com gestão de conteúdo e catálogo.</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="pt-4 border-t border-[#162B5B] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2.5 text-xs font-semibold rounded-lg text-gray-300 hover:text-white hover:bg-[#162B5B] transition-colors"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 text-xs font-bold rounded-lg bg-[#D4AF37] hover:bg-[#C9A25E] text-[#0B1B3D] transition-colors flex items-center gap-2 shadow-lg shadow-[#D4AF37]/10 disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando Alterações...</span>
                </>
              ) : (
                <span>Salvar Alterações</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

