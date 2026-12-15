import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Receipt, Trash2 } from 'lucide-react';
import {
  DirectPaymentMethod,
  Expense,
  PAYMENT_METHOD_LABELS,
  Shop,
  ShopMember,
} from '../types/mboutik';
import { clampNonNegative, formatFCFA, todayDateStringAbidjan } from '../utils/format';

interface ExpensesViewProps {
  shop: Shop;
  member: ShopMember;
  expenses: Expense[];
  onCreateExpense: (
    input: Omit<Expense, 'id' | 'actorUid' | 'actorName' | 'createdAt'>,
  ) => Promise<void>;
  onDeleteExpense: (expenseId: string) => Promise<void>;
}

export function ExpensesView({
  shop,
  member,
  expenses,
  onCreateExpense,
  onDeleteExpense,
}: ExpensesViewProps) {
  const [category, setCategory] = useState(shop.expenseCategories[0] || 'Loyer');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [expenseDate, setExpenseDate] = useState(todayDateStringAbidjan());
  const [paymentMethod, setPaymentMethod] = useState<DirectPaymentMethod>('especes');
  const [receiptRef, setReceiptRef] = useState('');
  const [filterCategory, setFilterCategory] = useState('Toutes');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const canDelete = member.role === 'owner' || member.role === 'manager';

  const filtered = useMemo(
    () =>
      expenses.filter(
        (e) => filterCategory === 'Toutes' || e.category === filterCategory,
      ),
    [expenses, filterCategory],
  );

  const totalFiltered = useMemo(
    () => filtered.reduce((acc, e) => acc + e.amount, 0),
    [filtered],
  );

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    for (const e of expenses) {
      map.set(e.category, (map.get(e.category) || 0) + e.amount);
    }
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    const amt = clampNonNegative(Number(amount));
    if (amt <= 0) {
      setError('Le montant doit être supérieur à 0 FCFA.');
      return;
    }
    if (!description.trim()) {
      setError('Indiquez une description de la dépense.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateExpense({
        category,
        description: description.trim(),
        amount: amt,
        expenseDate,
        paymentMethod,
        receiptRef: receiptRef.trim(),
      });
      setDescription('');
      setAmount('');
      setReceiptRef('');
      setNotice('Dépense enregistrée.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Add Expense Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Receipt className="w-4 h-4 text-[#0B1B36]" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Enregistrer une dépense
          </h2>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}
        {notice && (
          <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{notice}</span>
          </div>
        )}

        <div className="space-y-3 text-sm">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Type de dépense *</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2.5 border border-slate-300 rounded-xl bg-white"
            >
              {shop.expenseCategories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Montant (FCFA) *</label>
              <input
                type="number"
                min={1}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Ex. 5000"
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Description *</label>
            <input
              type="text"
              required
              maxLength={240}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex. Recharge compteur CIE, transport marchandise..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Mode de règlement</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value as DirectPaymentMethod)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="especes">Espèces</option>
              <option value="wave">Wave</option>
              <option value="orange_money">Orange Money</option>
              <option value="mtn_momo">MTN MoMo</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              N° justificatif / reçu (optionnel)
            </label>
            <input
              type="text"
              maxLength={240}
              value={receiptRef}
              onChange={(e) => setReceiptRef(e.target.value)}
              placeholder="Ex. Facture CIE-88412"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-lg bg-[#0B1B36] text-white font-semibold hover:bg-[#142D54] disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {submitting ? 'Enregistrement...' : 'Ajouter la dépense'}
          </button>
        </div>

        {/* Category breakdown */}
        {byCategory.length > 0 && (
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-xs font-semibold text-slate-700">Répartition par catégorie</p>
            {byCategory.map(([cat, sum]) => (
              <div key={cat} className="flex justify-between text-xs">
                <span className="text-slate-600">{cat}</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {formatFCFA(sum)}
                </span>
              </div>
            ))}
          </div>
        )}
      </form>

      {/* Expenses Table */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">
              Historique des dépenses
            </h2>
            <p className="text-xs text-slate-500">
              Total affiché :{' '}
              <strong className="font-mono text-slate-900 tabular-nums">
                {formatFCFA(totalFiltered)}
              </strong>
            </p>
          </div>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
          >
            <option value="Toutes">Toutes les catégories</option>
            {shop.expenseCategories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Catégorie</th>
                <th className="py-3 px-4 font-semibold">Description</th>
                <th className="py-3 px-4 font-semibold">Paiement</th>
                <th className="py-3 px-4 font-semibold text-right">Montant</th>
                {canDelete && <th className="py-3 px-4 font-semibold text-right">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={canDelete ? 6 : 5} className="py-8 text-center text-slate-500">
                    Aucune dépense enregistrée.
                  </td>
                </tr>
              ) : (
                filtered.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono text-slate-600 whitespace-nowrap">
                      {e.expenseDate}
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900">{e.category}</td>
                    <td className="py-3 px-4 text-slate-700">
                      <p>{e.description}</p>
                      {e.receiptRef && (
                        <p className="text-[11px] text-slate-400">Réf: {e.receiptRef}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {PAYMENT_METHOD_LABELS[e.paymentMethod]}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {formatFCFA(e.amount)}
                    </td>
                    {canDelete && (
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteExpense(e.id)}
                          className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="Supprimer la dépense"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
