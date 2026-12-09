import { prisma } from "@/lib/prisma";
import { effectivePlan, subscriptionGrantsAccess } from "@/lib/subscription-access";
import { eduzzRevenueEventTypes, summarizeEduzzRevenue } from "@/lib/eduzz-revenue";

const planLabels = [
  { key: "free", name: "Visitante Agro", color: "#94A3B8" },
  { key: "founder", name: "Sócio-Fundador", color: "#D4AF37" },
  { key: "starter", name: "Produtor Nelore", color: "#38BDF8" },
  { key: "pro", name: "Criador PRO", color: "#818CF8" },
  { key: "vip", name: "Cabanha VIP", color: "#34D399" },
] as const;

const monthInBrazil = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", month: "2-digit", year: "numeric" });
const monthLabel = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", month: "short", year: "2-digit" });

function monthKey(date: Date) {
  const parts = monthInBrazil.formatToParts(date);
  return `${parts.find(part => part.type === "year")?.value}-${parts.find(part => part.type === "month")?.value}`;
}

export async function loadDashboardStats(now = new Date()) {
  const [year, month] = monthKey(now).split("-").map(Number);
  const firstMonth = new Date(Date.UTC(year, month - 6, 1));
  const months = Array.from({ length: 6 }, (_, offset) => {
    const date = new Date(Date.UTC(year, month - 6 + offset, 1));
    return { key: date.toISOString().slice(0, 7), name: monthLabel.format(date), registrations: 0 };
  });
  const monthByKey = new Map(months.map(entry => [entry.key, entry]));
  const plans = planLabels.map(plan => ({ ...plan, value: 0 }));
  const planByKey = new Map<string, (typeof plans)[number]>(plans.map(plan => [plan.key, plan]));

  const [totalAnimals, totalBreeders, totalSubscribers, activeAuctions, users, invoiceEvents] = await Promise.all([
    prisma.animal.count(),
    prisma.breeder.count(),
    prisma.user.count(),
    prisma.auction.count({ where: { status: { in: ["ao_vivo", "agendado"] } } }),
    prisma.user.findMany({
      where: { OR: [{ status: "Ativo" }, { createdAt: { gte: firstMonth } }] },
      select: {
        createdAt: true, status: true, planTier: true,
        subscriptions: { select: {
          plan: true, status: true, currentPeriodEnd: true, accessRevokedAt: true,
          provider: true, providerProductId: true, providerSubscriptionId: true, canceledAt: true, lastPaymentAt: true,
        } },
      },
    }),
    prisma.webhookEvent.findMany({
      where: { provider: "eduzz", eventType: { in: eduzzRevenueEventTypes } },
      select: { eventType: true, payloadSummary: true },
      orderBy: { createdAt: "asc" },
    }),
  ]);

  const founderMonthlyId = process.env.EDUZZ_PRODUCT_ID_FOUNDER?.trim();
  const founderAnnualId = process.env.EDUZZ_PRODUCT_ID_FOUNDER_ANNUAL?.trim();
  let activeUsers = 0;
  let paidUsers = 0;
  let monthlyContracts = 0;
  let annualContracts = 0;
  for (const user of users) {
    const month = monthByKey.get(monthKey(user.createdAt));
    if (month) month.registrations++;
    if (user.status !== "Ativo") continue;

    activeUsers++;
    const plan = planByKey.get(effectivePlan(user.subscriptions, user.planTier, now));
    if (plan) {
      plan.value++;
      if (plan.key !== "free") paidUsers++;
    }

    for (const sub of user.subscriptions) {
      if (sub.provider !== "eduzz" || !sub.providerSubscriptionId || !sub.currentPeriodEnd || !sub.lastPaymentAt || sub.canceledAt ||
          sub.status !== "ACTIVE" || !subscriptionGrantsAccess(sub, now)) continue;
      if (sub.providerProductId === founderMonthlyId) monthlyContracts++;
      if (sub.providerProductId === founderAnnualId) annualContracts++;
    }
  }

  // Public offer prices, in cents. An annual contract contributes one twelfth.
  const revenue = [
    { name: "Plano mensal", value: monthlyContracts * 2990 / 100, contracts: monthlyContracts },
    { name: "Plano anual", value: Math.round(annualContracts * 29900 / 12) / 100, contracts: annualContracts },
  ];
  const accumulatedRevenue = summarizeEduzzRevenue(invoiceEvents, [founderMonthlyId, founderAnnualId]);
  return { totalAnimals, totalBreeders, totalSubscribers, activeAuctions, activeUsers, paidUsers, months, plans, revenue, accumulatedRevenue };
}

export type DashboardStats = Awaited<ReturnType<typeof loadDashboardStats>>;
