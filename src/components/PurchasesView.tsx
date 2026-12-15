import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, Trash2, Truck } from 'lucide-react';
import {
  DirectPaymentMethod,
  PAYMENT_METHOD_LABELS,
  Product,
  Purchase,
  PurchaseLineItem,
  Supplier,
} from '../types/mboutik';
import { clampNonNegative, formatDateTimeAbidjan, formatFCFA } from '../utils/format';

interface PurchasesViewProps {
  products: Product[];
  suppliers: Supplier[];
  purchases: Purchase[];
  onExecutePurchase: (params: {
    supplierId: string;
    supplierName: string;
    items: PurchaseLineItem[];
    extraFees: number;
    amountPaid: number;
    paymentMethod: DirectPaymentMethod | 'credit';
    notes: string;
  }) => Promise<void>;
}

export function PurchasesView({
  products,
  suppliers,
  purchases,
  onExecutePurchase,
}: PurchasesViewProps) {
  const [supplierId, setSupplierId] = useState('');
  const [selectedProdId, setSelectedProdId] = useState('');
  const [qty, setQty] = useState('1');
  const [unitCost, setUnitCost] = useState('');
  const [lines, setLines] = useState<PurchaseLineItem[]>([]);
  const [extraFees, setExtraFees] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState<DirectPaymentMethod | 'credit'>('especes');
  const [amountPaid, setAmountPaid] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const subtotal = useMemo(
    () => lines.reduce((acc, l) => acc + l.lineTotal, 0),
    [lines],
  );
  const totalAmount = subtotal + clampNonNegative(Number(extraFees || 0));

  const addLine = () => {
    setError('');
    const p = products.find((x) => x.id === selectedProdId);
    if (!p) return;
    const qNum = Number(qty);
    const cNum = clampNonNegative(Number(unitCost || p.purchasePrice));
    if (!Number.isFinite(qNum) || qNum <= 0) {
      setError('Quantité reçue invalide.');
      return;
    }
    const lineTotal = Math.round(qNum * cNum);
    setLines((prev) => {
      const existing = prev.find((x) => x.productId === p.id);
      if (existing) {
        return prev.map((x) =>
          x.productId === p.id
            ? {
                ...x,
                qty: x.qty + qNum,
                unitCost: cNum,
                lineTotal: Math.round((x.qty + qNum) * cNum),
              }
            : x,
        );
      }
      return [
        ...prev,
        {
          productId: p.id,
          productName: p.name,
          unit: p.unit,
          qty: qNum,
          unitCost: cNum,
          lineTotal,
        },
      ];
    });
    setSelectedProdId('');
    setQty('1');
    setUnitCost('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    if (lines.length === 0) {
      setError('Ajoutez au moins un produit à réceptionner.');
      return;
    }
    const paid =
      paymentMethod === 'credit'
        ? 0
        : amountPaid === ''
          ? totalAmount
          : Math.min(totalAmount, clampNonNegative(Number(amountPaid)));
    const debt = totalAmount - paid;
    if (debt > 0 && !supplierId) {
      setError('Sélectionnez un fournisseur si le règlement est partiel ou à crédit.');
      return;
    }

    const sup = suppliers.find((s) => s.id === supplierId);
    setSubmitting(true);
    try {
      await onExecutePurchase({
        supplierId,
        supplierName: sup?.name || 'Fournisseur comptant',
        items: lines,
        extraFees: clampNonNegative(Number(extraFees || 0)),
        amountPaid: paid,
        paymentMethod,
        notes: notes.trim(),
      });
      setLines([]);
      setExtraFees('0');
      setAmountPaid('');
      setNotes('');
      setNotice('Approvisionnement enregistré : stocks et dettes fournisseurs mis à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'approvisionnement.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* New Purchase Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
          <Truck className="w-4 h-4 text-[#0B1B36]" />
          <h2 className="font-display text-base font-bold text-slate-900">
            Nouvel approvisionnement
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

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Fournisseur</label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Fournisseur comptant (non enregistré)</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.debtBalance > 0 ? `(Dette: ${formatFCFA(s.debtBalance)})` : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Add product line */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2.5">
            <p className="font-semibold text-slate-800">Ajouter un article reçu</p>
            <select
              value={selectedProdId}
              onChange={(e) => {
                const pid = e.target.value;
                setSelectedProdId(pid);
                const found = products.find((p) => p.id === pid);
                if (found) setUnitCost(String(found.purchasePrice));
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="">Sélectionner un produit...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stock actuel : {p.stockQty} {p.unit})
                </option>
              ))}
            </select>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Quantité reçue</label>
                <input
                  type="number"
                  min={0.01}
                  step="any"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md bg-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  Prix achat unitaire
                </label>
                <input
                  type="number"
                  min={0}
                  value={unitCost}
                  onChange={(e) => setUnitCost(e.target.value)}
                  placeholder="FCFA"
                  className="w-full px-2.5 py-1.5 font-mono border border-slate-300 rounded-md bg-white"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={addLine}
              disabled={!selectedProdId}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-white border border-slate-300 font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              Ajouter au bon
            </button>
          </div>

          {/* Lines */}
          {lines.length > 0 && (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg px-3">
              {lines.map((l) => (
                <div key={l.productId} className="py-2 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 truncate">{l.productName}</p>
                    <p className="text-[11px] font-mono text-slate-500">
                      {l.qty} {l.unit} × {formatFCFA(l.unitCost)}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold tabular-nums">
                      {formatFCFA(l.lineTotal)}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setLines((prev) => prev.filter((x) => x.productId !== l.productId))
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Frais transport / annexes
              </label>
              <input
                type="number"
                min={0}
                value={extraFees}
                onChange={(e) => setExtraFees(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Mode de paiement</label>
              <select
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as DirectPaymentMethod | 'credit')
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
              >
                <option value="especes">Espèces</option>
                <option value="wave">Wave</option>
                <option value="orange_money">Orange Money</option>
                <option value="mtn_momo">MTN MoMo</option>
                <option value="credit">À crédit total</option>
              </select>
            </div>
          </div>

          {paymentMethod !== 'credit' && (
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Montant payé au fournisseur (laisser vide = {formatFCFA(totalAmount)})
              </label>
              <input
                type="number"
                min={0}
                max={totalAmount}
                value={amountPaid}
                onChange={(e) => setAmountPaid(e.target.value)}
                placeholder={String(totalAmount)}
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
              />
            </div>
          )}

          <div>
            <label className="block font-medium text-slate-700 mb-1">Note / Livraison</label>
            <input
              type="text"
              maxLength={400}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Ex. Facture fournisseur N°..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 flex justify-between items-center">
            <span className="font-semibold text-slate-700">Total approvisionnement</span>
            <span className="font-mono text-base font-bold text-[#0B1B36] tabular-nums">
              {formatFCFA(totalAmount)}
            </span>
          </div>

          <button
            type="submit"
            disabled={submitting || lines.length === 0}
            className="w-full py-2.5 rounded-lg bg-[#0B1B36] text-white font-semibold hover:bg-[#142D54] disabled:opacity-50"
          >
            {submitting ? 'Enregistrement...' : 'Valider l’entrée en stock'}
          </button>
        </div>
      </form>

      {/* Purchases History */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200">
          <h2 className="font-display text-base font-bold text-slate-900">
            Historique des approvisionnements
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Réf. & Date</th>
                <th className="py-3 px-4 font-semibold">Fournisseur</th>
                <th className="py-3 px-4 font-semibold text-right">Total (+frais)</th>
                <th className="py-3 px-4 font-semibold text-right">Payé</th>
                <th className="py-3 px-4 font-semibold text-right">Reste dû</th>
                <th className="py-3 px-4 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {purchases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    Aucun approvisionnement enregistré.
                  </td>
                </tr>
              ) : (
                purchases.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4">
                      <p className="font-mono font-semibold text-slate-900">
                        {p.referenceNumber}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatDateTimeAbidjan(p.createdAt)} · {p.items.length} réf.
                      </p>
                    </td>
                    <td className="py-3 px-4 text-slate-700">
                      <p className="font-medium">{p.supplierName}</p>
                      <p className="text-[11px] text-slate-500">
                        {PAYMENT_METHOD_LABELS[p.paymentMethod]}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                      {formatFCFA(p.totalAmount)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {formatFCFA(p.amountPaid)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700 font-semibold">
                      {formatFCFA(p.debtAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`font-medium ${
                          p.paymentStatus === 'paid'
                            ? 'text-emerald-700'
                            : p.paymentStatus === 'partial'
                              ? 'text-amber-700'
                              : 'text-red-600'
                        }`}
                      >
                        {p.paymentStatus === 'paid'
                          ? 'Soldé'
                          : p.paymentStatus === 'partial'
                            ? 'Partiel'
                            : 'À crédit'}
                      </span>
                    </td>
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
