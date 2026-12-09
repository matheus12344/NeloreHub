"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ShieldCheck, Lock, Mail, AlertCircle, CheckCircle2, Loader2, KeyRound } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

function sanitizeRedirectPath(raw: string | null): string {
  if (!raw) return "/";
  const trimmed = raw.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/login")) {
    return "/";
  }
  return trimmed;
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = sanitizeRedirectPath(searchParams.get("next"));
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isResetMode, setIsResetMode] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorParam === "forbidden"
      ? "A conta autenticada não possui privilégios administrativos no NeloreHub Admin."
      : null
  );
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (errorParam === "forbidden") {
      const supabase = createClient();
      supabase.auth.signOut().catch(() => undefined);
    }
  }, [errorParam]);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMsg("Informe seu e-mail corporativo e sua senha para continuar.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });

      if (error) {
        setErrorMsg("Credenciais inválidas ou acesso não autorizado.");
        return;
      }

      router.replace(nextPath);
      router.refresh();
    } catch {
      setErrorMsg("Não foi possível autenticar no momento. Verifique sua conexão.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail) {
      setErrorMsg("Informe seu e-mail cadastrado para receber o link de redefinição.");
      return;
    }

    setIsLoading(true);
    try {
      const supabase = createClient();
      const redirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/login` : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
        redirectTo,
      });

      if (error) {
        setErrorMsg("Não foi possível solicitar a redefinição de senha no momento.");
        return;
      }

      setSuccessMsg(
        "Se o e-mail estiver cadastrado, enviamos as instruções seguras de redefinição de senha."
      );
    } catch {
      setErrorMsg("Falha ao comunicar com o serviço de autenticação.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#07132D] flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-[#0B1B3D] border border-[#162B5B] rounded-2xl p-8 shadow-2xl">
        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-14 h-14 rounded-2xl bg-[#162B5B]/70 border border-[#D4AF37]/40 flex items-center justify-center mb-4">
            <ShieldCheck className="w-7 h-7 text-[#D4AF37]" />
          </div>
          <div className="text-[#D4AF37] font-bold text-2xl tracking-wider">
            NELORE<span className="text-white">HUB</span>{" "}
            <span className="text-xs font-semibold text-[#D4AF37]/80 ml-1">ADMIN</span>
          </div>
          <p className="text-sm text-gray-400 mt-2">
            {isResetMode
              ? "Recuperação segura de credencial administrativa"
              : "Acesso restrito a administradores verificados"}
          </p>
        </div>

        {errorMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-200">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="mb-5 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        <form onSubmit={isResetMode ? handleResetPassword : handleSignIn} className="space-y-4">
          <div>
            <label htmlFor="admin-email" className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
              E-mail Administrativo
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="admin-email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@nelorehub.com.br"
                className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
              />
            </div>
          </div>

          {!isResetMode && (
            <div>
              <label htmlFor="admin-password" className="block text-xs font-semibold text-gray-300 uppercase tracking-wider mb-1.5">
                Senha
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[#07132D] border border-[#162B5B] text-white rounded-xl pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#D4AF37] focus:ring-1 focus:ring-[#D4AF37] transition-all"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full mt-2 bg-[#D4AF37] hover:bg-[#c59f2d] disabled:opacity-60 text-[#07132D] font-bold text-sm py-3 rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Verificando...</span>
              </>
            ) : isResetMode ? (
              <>
                <KeyRound className="w-4 h-4" />
                <span>Enviar Link de Redefinição</span>
              </>
            ) : (
              <span>Entrar no Painel</span>
            )}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[#162B5B] text-center">
          <button
            type="button"
            onClick={() => {
              setIsResetMode((prev) => !prev);
              setErrorMsg(null);
              setSuccessMsg(null);
            }}
            className="text-xs font-medium text-[#D4AF37] hover:text-[#e6c558] transition-colors cursor-pointer"
          >
            {isResetMode
              ? "Voltar para o login com senha"
              : "Esqueceu a senha ou primeiro acesso pós-migração?"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen w-full bg-[#07132D] flex items-center justify-center text-gray-400 text-sm">
          Carregando autenticação...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}

