import React, { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Info } from 'lucide-react';
import {
  Customer,
  DebtPayment,
  Expense,
  Product,
  Purchase,
  Sale,
  Shop,
  Supplier,
} from '../types/mboutik';
import { dateKeyAbidjan, formatFCFA, todayDateStringAbidjan } from '../utils/format';
import {
  AccountingSummaryPayload,
  exportAccountingExcel,
  exportAccountingPDF,
} from '../utils/exports';

interface AccountingViewProps {
  shop: Shop;
  products: Product[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  customers: Customer[];
  suppliers: Supplier[];
  debtPayments: DebtPayment[];
}

export function AccountingView({
  shop,
  products,
  sales,
  purchases,
  expenses,
  customers,
  suppliers,
  debtPayments,
}: AccountingViewProps) {
  const today = todayDateStringAbidjan();
  const [preset, setPreset] = useState<'today' | '7d' | '30d' | 'month' | 'custom'>('30d');
  const [customStart, setCustomStart] = useState(`${today.slice(0, 7)}-01`);
  const [customEnd, setCustomEnd] = useState(today);

  const range = useMemo(() => {
    const now = new Date();
    if (preset === 'today') return { start: today, end: today, label: `Aujourd'hui (${today})` };
    if (preset === '7d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      const s = dateKeyAbidjan(d);
      return { start: s, end: today, label: `7 derniers jours (${s} au ${today})` };
    }
    if (preset === '30d') {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      const s = dateKeyAbidjan(d);
      return { start: s, end: today, label: `30 derniers jours (${s} au ${today})` };
    }
    if (preset === 'month') {
      const s = `${today.slice(0, 7)}-01`;
      return { start: s, end: today, label: `Mois en cours (${s} au ${today})` };
    }
    const start = customStart <= customEnd ? customStart : customEnd;
    const end = customEnd >= customStart ? customEnd : customStart;
    return { start, end, label: `Du ${start} au ${end}` };
  }, [preset, customStart, customEnd, today]);

  const periodSales = useMemo(
    () =>
      sales.filter((s) => {
        if (s.status !== 'completed') return false;
        const k = dateKeyAbidjan(s.createdAt);
        return k >= range.start && k <= range.end;
      }),
    [sales, range],
  );

  const periodExpenses = useMemo(
    () => expenses.filter((e) => e.expenseDate >= range.start && e.expenseDate <= range.end),
    [expenses, range],
  );

  const periodPurchases = useMemo(
    () =>
      purchases.filter((p) => {
        const k = dateKeyAbidjan(p.createdAt);
        return k >= range.start && k <= range.end;
      }),
    [purchases, range],
  );

  const periodDebtPayments = useMemo(
    () =>
      debtPayments.filter((dp) => {
        const k = dateKeyAbidjan(dp.createdAt);
        return k >= range.start && k <= range.end;
      }),
    [debtPayments, range],
  );

  const summary: AccountingSummaryPayload = useMemo(() => {
    const revenue = periodSales.reduce((a, s) => a + s.totalAmount, 0);
    const cogs = periodSales.reduce((a, s) => a + s.totalCost, 0);
    const grossProfit = revenue - cogs;
    const grossMarginPct = revenue > 0 ? (grossProfit / revenue) * 100 : 0;
    const operatingExpenses = periodExpenses.reduce((a, e) => a + e.amount, 0);
    const netProfit = grossProfit - operatingExpenses;
    const netMarginPct = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    const cashCollectedSales = periodSales.reduce((a, s) => a + s.amountPaid, 0);
    const customerRepayments = periodDebtPayments
      .filter((d) => d.partyType === 'customer')
      .reduce((a, d) => a + d.amount, 0);
    const purchasesPaid = periodPurchases.reduce((a, p) => a + p.amountPaid, 0);
    const supplierRepayments = periodDebtPayments
      .filter((d) => d.partyType === 'supplier')
      .reduce((a, d) => a + d.amount, 0);

    const netCashFlow =
      cashCollectedSales +
      customerRepayments -
      purchasesPaid -
      supplierRepayments -
      operatingExpenses;

    const stockValuation = products
      .filter((p) => p.isActive)
      .reduce((a, p) => a + Math.max(0, p.stockQty) * p.purchasePrice, 0);
    const totalReceivables = customers.reduce((a, c) => a + c.creditBalance, 0);
    const totalPayables = suppliers.reduce((a, s) => a + s.debtBalance, 0);

    return {
      periodLabel: range.label,
      revenue,
      cogs,
      grossProfit,
      grossMarginPct,
      operatingExpenses,
      netProfit,
      netMarginPct,
      cashCollectedSales,
      customerRepayments,
      purchasesPaid,
      supplierRepayments,
      netCashFlow,
      stockValuation,
      totalReceivables,
      totalPayables,
    };
  }, [
    range.label,
    periodSales,
    periodExpenses,
    periodPurchases,
    periodDebtPayments,
    products,
    customers,
    suppliers,
  ]);

  return (
    <div className="space-y-6">
      {/* Period & Export Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-slate-200 rounded-lg">
            {(
              [
                { id: 'today', label: "Aujourd'hui" },
                { id: '7d', label: '7 jours' },
                { id: '30d', label: '30 jours' },
                { id: 'month', label: 'Ce mois' },
                { id: 'custom', label: 'Personnalisé' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPreset(p.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md ${
                  preset === p.id ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {preset === 'custom' && (
            <div className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-2.5 py-1 text-xs">
              <input
                type="date"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
                className="focus:outline-none"
              />
              <span className="text-slate-400">au</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() =>
              exportAccountingExcel({
                shop,
                summary,
                sales: periodSales,
                expenses: periodExpenses,
                products,
                customers,
                suppliers,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Exporter Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={() =>
              exportAccountingPDF({
                shop,
                summary,
                sales: periodSales,
                expenses: periodExpenses,
              })
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54]"
          >
            <Download className="w-4 h-4" />
            Exporter PDF
          </button>
        </div>
      </div>

      {/* Clear Accounting Principle Notice */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3 text-xs text-slate-600">
        <Info className="w-4 h-4 text-[#0B1B36] shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          <strong>Distinction comptable :</strong> Le <em>chiffre d&apos;affaires</em> représente
          le total des ventes validées (y compris à crédit). Le <em>bénéfice net estimé</em> déduit
          le coût d&apos;achat des articles vendus (CMV) et les dépenses opérationnelles.
          L&apos;<em>argent en caisse (trésorerie)</em> mesure uniquement les entrées et sorties
          réelles d&apos;argent (ventes payées, recouvrements, achats payés et dépenses).
        </p>
      </div>

      {/* Two-Column Financial Statements */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Compte de résultat */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-[#0B1B36] text-white">
            <h2 className="font-display text-base font-bold">
              1. Compte de résultat (Rentabilité)
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">{summary.periodLabel}</p>
          </div>

          <div className="p-5 divide-y divide-slate-100 text-sm">
            <div className="py-3 flex justify-between items-center">
              <div>
                <p className="font-medium text-slate-900">Chiffre d&apos;affaires (Ventes)</p>
                <p className="text-xs text-slate-500">{periodSales.length} ventes validées</p>
              </div>
              <span className="font-mono font-bold text-slate-900 tabular-nums">
                {formatFCFA(summary.revenue)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <div>
                <p className="font-medium text-slate-700">
                  (-) Coût des marchandises vendues (CMV)
                </p>
                <p className="text-xs text-slate-500">Coût d&apos;achat des articles sortis</p>
              </div>
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                -{formatFCFA(summary.cogs)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center bg-slate-50/70 -mx-5 px-5">
              <div>
                <p className="font-semibold text-slate-900">(=) Bénéfice brut</p>
                <p className="text-xs text-slate-500">
                  Marge brute : {summary.grossMarginPct.toFixed(1)} %
                </p>
              </div>
              <span className="font-mono font-bold text-[#0B1B36] tabular-nums">
                {formatFCFA(summary.grossProfit)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <div>
                <p className="font-medium text-slate-700">(-) Dépenses opérationnelles</p>
                <p className="text-xs text-slate-500">
                  Loyer, transport, électricité, salaires, entretien...
                </p>
              </div>
              <span className="font-mono font-medium text-amber-700 tabular-nums">
                -{formatFCFA(summary.operatingExpenses)}
              </span>
            </div>

            <div className="py-4 flex justify-between items-center">
              <div>
                <p className="font-display text-base font-bold text-slate-900">
                  (=) Bénéfice net estimé
                </p>
                <p className="text-xs text-slate-500">
                  Marge nette : {summary.netMarginPct.toFixed(1)} %
                </p>
              </div>
              <span
                className={`font-mono text-lg font-bold tabular-nums ${
                  summary.netProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatFCFA(summary.netProfit)}
              </span>
            </div>
          </div>
        </div>

        {/* Trésorerie & Situation patrimoniale */}
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 bg-emerald-700 text-white">
            <h2 className="font-display text-base font-bold">
              2. Trésorerie réelle & Situation
            </h2>
            <p className="text-xs text-emerald-100 mt-0.5">
              Flux réels d&apos;argent (Espèces + Mobile Money) et bilan actuel
            </p>
          </div>

          <div className="p-5 divide-y divide-slate-100 text-sm">
            <div className="py-3 flex justify-between items-center">
              <span className="text-slate-700">(+) Encaissements ventes comptant</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                +{formatFCFA(summary.cashCollectedSales)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-slate-700">(+) Remboursements crédits clients reçus</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                +{formatFCFA(summary.customerRepayments)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-slate-700">(-) Approvisionnements payés comptant</span>
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                -{formatFCFA(summary.purchasesPaid)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-slate-700">(-) Règlements dettes fournisseurs</span>
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                -{formatFCFA(summary.supplierRepayments)}
              </span>
            </div>

            <div className="py-3 flex justify-between items-center">
              <span className="text-slate-700">(-) Dépenses opérationnelles décaissées</span>
              <span className="font-mono font-medium text-slate-700 tabular-nums">
                -{formatFCFA(summary.operatingExpenses)}
              </span>
            </div>

            <div className="py-3.5 flex justify-between items-center bg-slate-50/70 -mx-5 px-5">
              <span className="font-bold text-slate-900">(=) Flux net de trésorerie (période)</span>
              <span
                className={`font-mono text-base font-bold tabular-nums ${
                  summary.netCashFlow >= 0 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {formatFCFA(summary.netCashFlow)}
              </span>
            </div>

            <div className="pt-4 grid grid-cols-3 gap-3 text-center">
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-xs text-slate-500">Valeur du stock</p>
                <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                  {formatFCFA(summary.stockValuation)}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-xs text-slate-500">Les clients vous doivent</p>
                <p className="font-mono text-sm font-bold text-emerald-700 mt-1 tabular-nums">
                  {formatFCFA(summary.totalReceivables)}
                </p>
              </div>
              <div className="border border-slate-200 rounded-lg p-3">
                <p className="text-xs text-slate-500">Vous devez aux fournisseurs</p>
                <p className="font-mono text-sm font-bold text-amber-700 mt-1 tabular-nums">
                  {formatFCFA(summary.totalPayables)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
