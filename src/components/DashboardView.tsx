import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Package,
  Plus,
  Receipt,
  ShoppingCart,
  Truck,
  Users,
} from 'lucide-react';
import {
  AppRoute,
  Customer,
  Expense,
  PAYMENT_METHOD_LABELS,
  Product,
  Sale,
  ShopMember,
  Supplier,
} from '../types/mboutik';
import {
  dateKeyAbidjan,
  formatDateTimeAbidjan,
  formatFCFA,
  todayDateStringAbidjan,
} from '../utils/format';

interface DashboardViewProps {
  member: ShopMember;
  products: Product[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  suppliers: Supplier[];
  advancedMode?: boolean;
  onNavigate: (route: AppRoute) => void;
}

type PeriodPreset = 'today' | '7d' | '30d' | 'month' | 'custom';
type ChartGranularity = 'daily' | 'weekly' | 'monthly';

export function DashboardView({
  member,
  products,
  sales,
  expenses,
  customers,
  suppliers,
  advancedMode = false,
  onNavigate,
}: DashboardViewProps) {
  const today = todayDateStringAbidjan();
  const [showMore, setShowMore] = useState(false);
  const [period, setPeriod] = useState<PeriodPreset>('today');
  const [customStart, setCustomStart] = useState(today);
  const [customEnd, setCustomEnd] = useState(today);
  const [granularity, setGranularity] = useState<ChartGranularity>('daily');

  const dateRange = useMemo(() => {
    const now = new Date();
    const end = today;
    if (period === 'today') return { start: today, end };
    if (period === '7d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      return { start: dateKeyAbidjan(d), end };
    }
    if (period === '30d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      return { start: dateKeyAbidjan(d), end };
    }
    if (period === 'month') {
      return { start: `${today.slice(0, 7)}-01`, end };
    }
    return {
      start: customStart <= customEnd ? customStart : customEnd,
      end: customEnd >= customStart ? customEnd : customStart,
    };
  }, [period, customStart, customEnd, today]);

  // Always compute Today's 3 headline figures
  const todayMetrics = useMemo(() => {
    const todaySales = sales.filter(
      (s) => s.status === 'completed' && dateKeyAbidjan(s.createdAt) === today,
    );
    const revenue = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);
    const cogs = todaySales.reduce((acc, s) => acc + s.totalCost, 0);
    const todayExpenses = expenses
      .filter((e) => e.expenseDate === today)
      .reduce((acc, e) => acc + e.amount, 0);
    const profit = revenue - cogs - todayExpenses;
    const customerDebt = customers.reduce((acc, c) => acc + c.creditBalance, 0);

    return {
      revenue,
      profit,
      customerDebt,
      salesCount: todaySales.length,
    };
  }, [sales, expenses, customers, today]);

  const completedSalesInPeriod = useMemo(
    () =>
      sales.filter((s) => {
        if (s.status !== 'completed') return false;
        const k = dateKeyAbidjan(s.createdAt);
        return k >= dateRange.start && k <= dateRange.end;
      }),
    [sales, dateRange],
  );

  const expensesInPeriod = useMemo(
    () =>
      expenses.filter((e) => e.expenseDate >= dateRange.start && e.expenseDate <= dateRange.end),
    [expenses, dateRange],
  );

  const metrics = useMemo(() => {
    const revenue = completedSalesInPeriod.reduce((acc, s) => acc + s.totalAmount, 0);
    const cogs = completedSalesInPeriod.reduce((acc, s) => acc + s.totalCost, 0);
    const grossProfit = revenue - cogs;
    const totalExpenses = expensesInPeriod.reduce((acc, e) => acc + e.amount, 0);
    const netProfit = grossProfit - totalExpenses;
    const salesCount = completedSalesInPeriod.length;

    const stockValuation = products
      .filter((p) => p.isActive)
      .reduce((acc, p) => acc + Math.max(0, p.stockQty) * p.purchasePrice, 0);
    const lowStockProducts = products.filter(
      (p) => p.isActive && p.stockQty <= p.alertThreshold,
    );
    const totalReceivables = customers.reduce((acc, c) => acc + c.creditBalance, 0);
    const totalPayables = suppliers.reduce((acc, s) => acc + s.debtBalance, 0);

    const channels = {
      especes: 0,
      orangeMoney: 0,
      mtnMomo: 0,
      wave: 0,
      credit: 0,
    };
    for (const s of completedSalesInPeriod) {
      channels.especes += s.paymentBreakdown?.especes || 0;
      channels.orangeMoney += s.paymentBreakdown?.orangeMoney || 0;
      channels.mtnMomo += s.paymentBreakdown?.mtnMomo || 0;
      channels.wave += s.paymentBreakdown?.wave || 0;
      channels.credit += s.creditAmount || 0;
    }

    return {
      revenue,
      cogs,
      grossProfit,
      totalExpenses,
      netProfit,
      salesCount,
      stockValuation,
      lowStockProducts,
      totalReceivables,
      totalPayables,
      channels,
    };
  }, [completedSalesInPeriod, expensesInPeriod, products, customers, suppliers]);

  // Chart buckets
  const chartSeries = useMemo(() => {
    const completed = sales.filter((s) => s.status === 'completed');
    const now = new Date();

    if (granularity === 'daily') {
      const buckets: { key: string; label: string; revenue: number; expenses: number }[] = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = dateKeyAbidjan(d);
        const label = new Intl.DateTimeFormat('fr-FR', {
          day: '2-digit',
          month: '2-digit',
        }).format(d);
        buckets.push({ key, label, revenue: 0, expenses: 0 });
      }
      for (const s of completed) {
        const k = dateKeyAbidjan(s.createdAt);
        const b = buckets.find((x) => x.key === k);
        if (b) b.revenue += s.totalAmount;
      }
      for (const e of expenses) {
        const b = buckets.find((x) => x.key === e.expenseDate);
        if (b) b.expenses += e.amount;
      }
      return buckets;
    }

    if (granularity === 'weekly') {
      const buckets: { key: string; label: string; revenue: number; expenses: number }[] = [];
      for (let w = 7; w >= 0; w--) {
        const endD = new Date(now);
        endD.setDate(endD.getDate() - w * 7);
        const startD = new Date(endD);
        startD.setDate(startD.getDate() - 6);
        const startK = dateKeyAbidjan(startD);
        const endK = dateKeyAbidjan(endD);
        const label = `S-${w === 0 ? 'act.' : w}`;
        const rev = completed
          .filter((s) => {
            const k = dateKeyAbidjan(s.createdAt);
            return k >= startK && k <= endK;
          })
          .reduce((a, b) => a + b.totalAmount, 0);
        const exp = expenses
          .filter((e) => e.expenseDate >= startK && e.expenseDate <= endK)
          .reduce((a, b) => a + b.amount, 0);
        buckets.push({ key: startK, label, revenue: rev, expenses: exp });
      }
      return buckets;
    }

    // Monthly (last 6 months)
    const buckets: { key: string; label: string; revenue: number; expenses: number }[] = [];
    for (let m = 5; m >= 0; m--) {
      const d = new Date(now.getFullYear(), now.getMonth() - m, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(d);
      const rev = completed
        .filter((s) => dateKeyAbidjan(s.createdAt).startsWith(ym))
        .reduce((a, b) => a + b.totalAmount, 0);
      const exp = expenses
        .filter((e) => e.expenseDate.startsWith(ym))
        .reduce((a, b) => a + b.amount, 0);
      buckets.push({ key: ym, label, revenue: rev, expenses: exp });
    }
    return buckets;
  }, [sales, expenses, granularity]);

  const maxChartVal = Math.max(
    1,
    ...chartSeries.map((b) => Math.max(b.revenue, b.expenses)),
  );

  const canSell = member.role === 'owner' || member.permissions.canSell;
  const canBuy = member.role === 'owner' || member.permissions.canManagePurchases;
  const canExpense = member.role === 'owner' || member.permissions.canManageExpenses;

  return (
    <div className="space-y-6">
      {/* The 3 Human Numbers */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <p className="text-sm font-medium text-slate-500">Ventes du jour</p>
          <p className="font-mono text-3xl font-bold text-slate-900 tabular-nums">
            {formatFCFA(todayMetrics.revenue)}
          </p>
          <p className="text-sm text-slate-500">
            {todayMetrics.salesCount} vente{todayMetrics.salesCount > 1 ? 's' : ''} aujourd&apos;hui
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-2">
          <p className="text-sm font-medium text-slate-500">Bénéfice du jour</p>
          <p
            className={`font-mono text-3xl font-bold tabular-nums ${
              todayMetrics.profit >= 0 ? 'text-emerald-700' : 'text-red-600'
            }`}
          >
            {formatFCFA(todayMetrics.profit)}
          </p>
          <p className="text-sm text-slate-500">Ce qu&apos;il vous reste après les coûts</p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('partners')}
          className="text-left bg-white border border-slate-200 rounded-2xl p-6 space-y-2 hover:border-slate-300 transition-colors"
        >
          <p className="text-sm font-medium text-slate-500">
            Argent que les clients me doivent
          </p>
          <p
            className={`font-mono text-3xl font-bold tabular-nums ${
              todayMetrics.customerDebt > 0 ? 'text-amber-700' : 'text-emerald-700'
            }`}
          >
            {formatFCFA(todayMetrics.customerDebt)}
          </p>
          <p className="text-sm font-semibold text-[#0B1B36]">Encaisser mes clients →</p>
        </button>
      </div>

      {/* « Voir plus » Toggle */}
      <div>
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-slate-300 text-base font-semibold text-[#0B1B36] hover:bg-slate-50"
        >
          {showMore ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
          {showMore ? 'Masquer les détails' : 'Voir plus'}
        </button>
      </div>

      {/* Detailed Analytics hidden behind « Voir plus » */}
      {showMore && (
        <div className="space-y-6 pt-2">
          {/* Period Filters & Quick Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl">
                {(
                  [
                    { id: 'today', label: "Aujourd'hui" },
                    { id: '7d', label: '7 jours' },
                    { id: '30d', label: '30 jours' },
                    { id: 'month', label: 'Ce mois' },
                    { id: 'custom', label: 'Dates' },
                  ] as { id: PeriodPreset; label: string }[]
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setPeriod(p.id)}
                    className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                      period === p.id
                        ? 'bg-[#0B1B36] text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              {period === 'custom' && (
                <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-xl px-3 py-1.5 text-sm">
                  <input
                    type="date"
                    value={customStart}
                    onChange={(e) => setCustomStart(e.target.value)}
                    className="text-slate-700 focus:outline-none"
                  />
                  <span className="text-slate-400">au</span>
                  <input
                    type="date"
                    value={customEnd}
                    onChange={(e) => setCustomEnd(e.target.value)}
                    className="text-slate-700 focus:outline-none"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canSell && (
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 whitespace-nowrap"
                >
                  <ShoppingCart className="w-4 h-4" />
                  Vendre
                </button>
              )}
              {canExpense && (
                <button
                  type="button"
                  onClick={() => onNavigate('expenses')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" />
                  Dépense
                </button>
              )}
              {advancedMode && canBuy && (
                <button
                  type="button"
                  onClick={() => onNavigate('purchases')}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50 whitespace-nowrap"
                >
                  <Truck className="w-4 h-4" />
                  Achat fournisseur
                </button>
              )}
            </div>
          </div>

          {/* Period breakdown */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <p className="text-sm text-slate-500">Ventes sur la période</p>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatFCFA(metrics.revenue)}
              </p>
              <p className="text-xs text-slate-500">{metrics.salesCount} ventes</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <p className="text-sm text-slate-500">Bénéfice sur la période</p>
              <p
                className={`font-mono text-2xl font-bold tabular-nums ${
                  metrics.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatFCFA(metrics.netProfit)}
              </p>
              <p className="text-xs text-slate-500">
                Marge avant dépenses : {formatFCFA(metrics.grossProfit)}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <p className="text-sm text-slate-500">Dépenses</p>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatFCFA(metrics.totalExpenses)}
              </p>
              <p className="text-xs text-slate-500">
                {expensesInPeriod.length} dépense{expensesInPeriod.length > 1 ? 's' : ''}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1">
              <div className="flex items-center justify-between text-sm text-slate-500">
                <span>Valeur du stock</span>
                <Package className="w-4 h-4 text-[#0B1B36]" />
              </div>
              <p className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                {formatFCFA(metrics.stockValuation)}
              </p>
              <p className="text-xs text-slate-500">
                {metrics.lowStockProducts.length} alerte
                {metrics.lowStockProducts.length > 1 ? 's' : ''} de stock bas
              </p>
            </div>
          </div>

          {advancedMode && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onNavigate('partners')}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between hover:border-slate-300 text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Les clients vous doivent</p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {formatFCFA(metrics.totalReceivables)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#0B1B36]">Voir →</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('partners')}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center justify-between hover:border-slate-300 text-left"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
                    <Receipt className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">Vous devez aux fournisseurs</p>
                    <p className="font-mono text-xl font-bold text-slate-900 tabular-nums">
                      {formatFCFA(metrics.totalPayables)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold text-[#0B1B36]">Payer →</span>
              </button>
            </div>
          )}

          {/* Chart & Payment Channels */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            <div className="xl:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Ventes et dépenses
                  </h2>
                  <p className="text-sm text-slate-500">Évolution sur les derniers jours</p>
                </div>
                <div className="inline-flex p-1 bg-slate-100 rounded-xl">
                  {(
                    [
                      { id: 'daily', label: 'Par jour' },
                      { id: 'weekly', label: 'Par semaine' },
                      { id: 'monthly', label: 'Par mois' },
                    ] as { id: ChartGranularity; label: string }[]
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setGranularity(g.id)}
                      className={`px-3 py-1 text-sm font-medium rounded-lg transition-colors ${
                        granularity === g.id
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-52 flex items-end gap-2 pt-4 border-b border-slate-100 pb-2 overflow-x-auto">
                {chartSeries.map((b) => {
                  const revH = Math.max(4, Math.round((b.revenue / maxChartVal) * 155));
                  const expH =
                    b.expenses > 0 ? Math.max(4, Math.round((b.expenses / maxChartVal) * 155)) : 0;
                  return (
                    <div
                      key={b.key}
                      className="flex-1 min-w-[32px] flex flex-col items-center gap-1.5 group"
                      title={`${b.label} — Ventes : ${formatFCFA(b.revenue)} · Dépenses : ${formatFCFA(b.expenses)}`}
                    >
                      <div className="w-full flex items-end justify-center gap-1 h-40">
                        <div
                          style={{ height: `${b.revenue > 0 ? revH : 2}px` }}
                          className={`w-3 sm:w-4 rounded-t transition-all ${
                            b.revenue > 0 ? 'bg-[#0B1B36] group-hover:bg-emerald-600' : 'bg-slate-200'
                          }`}
                        />
                        {expH > 0 && (
                          <div
                            style={{ height: `${expH}px` }}
                            className="w-2 sm:w-2.5 rounded-t bg-amber-500"
                          />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
                        {b.label}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center gap-5 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-[#0B1B36] inline-block" />
                  Ventes
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-3 rounded-sm bg-amber-500 inline-block" />
                  Dépenses
                </span>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900">
                  Comment vos clients paient
                </h2>
                <p className="text-sm text-slate-500">Sur la période choisie</p>
              </div>

              <div className="space-y-3">
                {[
                  { label: 'Espèces', val: metrics.channels.especes, color: 'bg-[#0B1B36]' },
                  { label: 'Wave', val: metrics.channels.wave, color: 'bg-sky-500' },
                  { label: 'Orange Money', val: metrics.channels.orangeMoney, color: 'bg-orange-500' },
                  { label: 'MTN MoMo', val: metrics.channels.mtnMomo, color: 'bg-amber-400' },
                  { label: 'À crédit', val: metrics.channels.credit, color: 'bg-slate-400' },
                ].map((row) => {
                  const pct = metrics.revenue > 0 ? (row.val / metrics.revenue) * 100 : 0;
                  return (
                    <div key={row.label} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="text-slate-700 font-medium">{row.label}</span>
                        <span className="font-mono font-bold text-slate-900 tabular-nums">
                          {formatFCFA(row.val)}
                        </span>
                      </div>
                      <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full ${row.color} rounded-full`}
                          style={{ width: `${Math.min(100, Math.round(pct))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Low Stock & Recent Sales */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5 text-amber-600" />
                  <h2 className="font-display text-base font-bold text-slate-900">
                    Produits à recommander
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('products')}
                  className="text-sm font-semibold text-[#0B1B36] hover:underline"
                >
                  Voir le stock
                </button>
              </div>

              {metrics.lowStockProducts.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Tout votre stock est suffisant.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {metrics.lowStockProducts.slice(0, 6).map((p) => (
                    <div key={p.id} className="py-2.5 flex items-center justify-between gap-3">
                      <p className="text-sm font-semibold text-slate-900 truncate">{p.name}</p>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                          p.stockQty <= 0 ? 'text-red-600' : 'text-amber-700'
                        }`}
                      >
                        {p.stockQty <= 0 ? 'Rupture' : `${p.stockQty} restant`}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Dernières ventes
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="text-sm font-semibold text-[#0B1B36] hover:underline"
                >
                  Ouvrir la caisse
                </button>
              </div>

              {sales.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 text-center">
                  Aucune vente pour le moment.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {sales.slice(0, 6).map((s) => (
                    <div key={s.id} className="py-2.5 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {s.customerName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateTimeAbidjan(s.createdAt)} · {PAYMENT_METHOD_LABELS[s.paymentMethod]}
                        </p>
                      </div>
                      <p
                        className={`font-mono text-sm font-bold tabular-nums shrink-0 ${
                          s.status === 'cancelled'
                            ? 'text-red-600 line-through'
                            : 'text-emerald-700'
                        }`}
                      >
                        {formatFCFA(s.totalAmount)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
