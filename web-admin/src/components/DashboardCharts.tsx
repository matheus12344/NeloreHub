"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { DashboardStats } from "@/lib/dashboard-data";

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const axis = { fill: "#A8B4C8", fontSize: 12 };
const tooltip = { backgroundColor: "#0B1B3D", border: "1px solid #233D70", borderRadius: 8 };
const panel = "min-w-0 rounded-xl border border-[#162B5B] bg-[#0B1B3D] p-5";

export function DashboardCharts({ initialStats }: { initialStats: DashboardStats | null }) {
  const [liveStats, setLiveStats] = useState<DashboardStats | null>(null);
  const stats = liveStats ?? initialStats;
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let inFlight = false;
    let lastSnapshot = JSON.stringify(initialStats);
    async function refresh() {
      if (document.hidden || inFlight) return;
      inFlight = true;
      try {
        const response = await fetch("/api/dashboard/stats", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error("stats unavailable");
        const snapshot = await response.text();
        if (!controller.signal.aborted) {
          if (snapshot !== lastSnapshot) {
            setLiveStats(JSON.parse(snapshot) as DashboardStats);
            lastSnapshot = snapshot;
          }
          setHasError(false);
        }
      } catch {
        if (!controller.signal.aborted) setHasError(true);
      } finally {
        inFlight = false;
      }
    }
    if (!initialStats) void refresh();
    const check = () => { void refresh(); };
    const timer = window.setInterval(check, 30_000);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, [initialStats]);

  if (!stats) return <p role="status" className="text-sm text-gray-300">{hasError ? "Não foi possível carregar os gráficos. Tentaremos novamente." : "Carregando gráficos…"}</p>;

  const estimatedMrr = stats.revenue.reduce((sum, item) => sum + item.value, 0);
  const { totalCents, invoiceCount, unreconciledCount } = stats.accumulatedRevenue;
  const plans = stats.plans.filter(plan => plan.value > 0);

  return (
    <section aria-label="Gráficos do NeloreHub" className="space-y-4">
      {hasError && <p role="status" className="text-sm text-amber-300">Atualização indisponível. Exibindo os últimos dados carregados.</p>}
      <div className="grid gap-5 xl:grid-cols-3">
        <div className={`${panel} xl:col-span-2`}>
          <h2 className="text-lg font-medium text-white">Cadastros por mês</h2>
          <p className="mb-4 text-sm text-gray-400">Contas criadas nos últimos seis meses</p>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={stats.months} margin={{ top: 8, right: 8 }}>
                <CartesianGrid stroke="#162B5B" vertical={false} />
                <XAxis dataKey="name" tick={axis} tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} domain={[0, (max: number) => Math.max(max, 1)]} width={32} tick={axis} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={tooltip} labelStyle={{ color: "#E5E7EB" }} cursor={{ fill: "#162B5B" }} />
                <Bar dataKey="registrations" name="Cadastros" fill="#D4AF37" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className={panel}>
          <h2 className="text-lg font-medium text-white">Usuários por plano</h2>
          <p className="text-sm text-gray-400">Plano atual das contas ativas · {stats.paidUsers} com plano pago</p>
          {plans.length ? (
            <>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie data={plans} dataKey="value" nameKey="name" innerRadius={48} outerRadius={69} stroke="none" isAnimationActive={false}>
                      {plans.map(plan => <Cell key={plan.key} fill={plan.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltip} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="space-y-2 text-sm text-gray-200">
                {plans.map(plan => <li key={plan.key} className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2"><span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: plan.color }} />{plan.name}</span>
                  <strong className="font-medium tabular-nums text-white">{plan.value}</strong>
                </li>)}
              </ul>
            </>
          ) : <p className="mt-5 text-sm text-gray-400">Nenhuma conta ativa.</p>}
        </div>

        <div className={panel}>
          <h2 className="text-lg font-medium text-white">Receita acumulada</h2>
          <p className="mb-4 text-sm text-gray-400">Total pago nos planos Sócio-Fundador na Eduzz, com anuidades integrais, após estornos e antes das taxas.</p>
          {unreconciledCount > 0 && <p className="mb-1 text-sm text-amber-300">{invoiceCount ? "Total parcial" : "Valor em conciliação"}</p>}
          {(!unreconciledCount || invoiceCount > 0) && (
            <strong className="text-2xl font-semibold tabular-nums text-white">{money.format(totalCents / 100)}</strong>
          )}
          <p className="mt-3 text-sm text-gray-400">
            {invoiceCount === 1 ? "1 fatura confirmada" : `${invoiceCount} faturas confirmadas`}
          </p>
          {unreconciledCount > 0 && <p className="mt-1 text-sm text-amber-300">
            {unreconciledCount} {unreconciledCount === 1 ? "fatura aguarda conciliação" : "faturas aguardam conciliação"}.
          </p>}
        </div>

        <div className={`${panel} xl:col-span-2`}>
          <h2 className="text-lg font-medium text-white">Receita recorrente mensal estimada</h2>
          <p className="mb-4 text-sm text-gray-400">Estimativa pelo preço dos planos ativos com pagamento confirmado pela Eduzz. A anuidade é dividida por 12.</p>
          <strong className="text-2xl font-semibold tabular-nums text-white">{money.format(estimatedMrr)}</strong>
          {estimatedMrr > 0 ? (
            <div className="mt-3 h-40 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={stats.revenue} layout="vertical" margin={{ top: 4, right: 16 }}>
                  <CartesianGrid stroke="#162B5B" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis type="category" dataKey="name" width={96} tick={axis} tickLine={false} axisLine={false} />
                  <Tooltip contentStyle={tooltip} cursor={{ fill: "#162B5B" }} formatter={value => money.format(Number(value))} />
                  <Bar dataKey="value" name="Receita estimada" fill="#D4AF37" radius={[0, 4, 4, 0]} maxBarSize={32} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : <p className="mt-3 text-sm text-gray-400">Nenhum contrato elegível para a estimativa de receita recorrente.</p>}
        </div>
      </div>
    </section>
  );
}
