import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Trash2,
} from 'lucide-react';
import {
  Customer,
  PAYMENT_METHOD_LABELS,
  PaymentBreakdown,
  PaymentMethod,
  Product,
  Sale,
  Shop,
  ShopMember,
} from '../types/mboutik';
import {
  clampNonNegative,
  formatDateTimeAbidjan,
  formatFCFA,
  generateSafeId,
} from '../utils/format';
import { ReceiptModal } from './ReceiptModal';

interface PosViewProps {
  shop: Shop;
  member: ShopMember;
  products: Product[];
  customers: Customer[];
  sales: Sale[];
  onExecuteSale: (payload: {
    idempotencyKey: string;
    customerId: string;
    customerName: string;
    items: { productId: string; qty: number; unitSalePrice: number }[];
    discountAmount: number;
    saleType: 'cash' | 'credit';
    paymentMethod: PaymentMethod;
    paymentBreakdown: PaymentBreakdown;
    amountTendered: number;
  }) => Promise<Sale>;
  onCancelSale: (saleId: string, reason: string) => Promise<void>;
}

interface CartItem {
  product: Product;
  qty: number;
  unitSalePrice: number;
}

export function PosView({
  shop,
  member,
  products,
  customers,
  sales,
  onExecuteSale,
  onCancelSale,
}: PosViewProps) {
  const [tab, setTab] = useState<'register' | 'history'>('register');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('Tous');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [customerId, setCustomerId] = useState('');
  const [saleType, setSaleType] = useState<'cash' | 'credit'>('cash');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('especes');
  const [amountTendered, setAmountTendered] = useState<string>('');
  const [mixedBreakdown, setMixedBreakdown] = useState<PaymentBreakdown>({
    especes: 0,
    orangeMoney: 0,
    mtnMomo: 0,
    wave: 0,
  });
  const [partialCreditPaid, setPartialCreditPaid] = useState<string>('0');
  const [checkoutKey, setCheckoutKey] = useState(() => generateSafeId('sale'));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);

  // History filters & cancellation
  const [historySearch, setHistorySearch] = useState('');
  const [historyStatus, setHistoryStatus] = useState<'all' | 'completed' | 'cancelled'>('all');
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const allowNegative =
    shop.allowNegativeStock || member.role === 'owner' || member.permissions.allowNegativeStockSale;
  const canSell = member.role === 'owner' || member.permissions.canSell;
  const canCancel = member.role === 'owner' || member.permissions.canCancelSale;

  const categories = useMemo(() => {
    const set = new Set(products.filter((p) => p.isActive).map((p) => p.category));
    return ['Tous', ...Array.from(set)];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.isActive) return false;
      if (categoryFilter !== 'Tous' && p.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, categoryFilter]);

  const subtotal = useMemo(
    () => cart.reduce((acc, it) => acc + Math.round(it.qty * it.unitSalePrice), 0),
    [cart],
  );
  const safeDiscount = Math.min(clampNonNegative(discountAmount), subtotal);
  const totalAmount = Math.max(0, subtotal - safeDiscount);

  const selectedCustomer = customers.find((c) => c.id === customerId);

  const addToCart = (product: Product) => {
    setError('');
    setSuccessMsg('');
    const existing = cart.find((c) => c.product.id === product.id);
    const nextQty = (existing?.qty || 0) + 1;
    if (!allowNegative && nextQty > product.stockQty) {
      setError(
        `Stock insuffisant pour ${product.name} (disponible : ${product.stockQty} ${product.unit}).`,
      );
      return;
    }
    if (existing) {
      setCart((prev) =>
        prev.map((c) => (c.product.id === product.id ? { ...c, qty: nextQty } : c)),
      );
    } else {
      setCart((prev) => [
        ...prev,
        { product, qty: 1, unitSalePrice: product.salePrice },
      ]);
    }
  };

  const updateCartQty = (productId: string, delta: number) => {
    setError('');
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== productId) return c;
          const next = c.qty + delta;
          if (next <= 0) return null;
          if (!allowNegative && next > c.product.stockQty) {
            setError(
              `Stock maximum atteint pour ${c.product.name} (${c.product.stockQty} ${c.product.unit}).`,
            );
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((x): x is CartItem => x !== null),
    );
  };

  const computedBreakdown: PaymentBreakdown = useMemo(() => {
    if (saleType === 'credit') {
      const paid = Math.min(totalAmount, clampNonNegative(Number(partialCreditPaid || 0)));
      if (paymentMethod === 'orange_money')
        return { especes: 0, orangeMoney: paid, mtnMomo: 0, wave: 0 };
      if (paymentMethod === 'mtn_momo')
        return { especes: 0, orangeMoney: 0, mtnMomo: paid, wave: 0 };
      if (paymentMethod === 'wave')
        return { especes: 0, orangeMoney: 0, mtnMomo: 0, wave: paid };
      return { especes: paid, orangeMoney: 0, mtnMomo: 0, wave: 0 };
    }
    if (paymentMethod === 'mixte') {
      return mixedBreakdown;
    }
    if (paymentMethod === 'orange_money')
      return { especes: 0, orangeMoney: totalAmount, mtnMomo: 0, wave: 0 };
    if (paymentMethod === 'mtn_momo')
      return { especes: 0, orangeMoney: 0, mtnMomo: totalAmount, wave: 0 };
    if (paymentMethod === 'wave')
      return { especes: 0, orangeMoney: 0, mtnMomo: 0, wave: totalAmount };
    return { especes: totalAmount, orangeMoney: 0, mtnMomo: 0, wave: 0 };
  }, [saleType, paymentMethod, totalAmount, mixedBreakdown, partialCreditPaid]);

  const paidSum =
    computedBreakdown.especes +
    computedBreakdown.orangeMoney +
    computedBreakdown.mtnMomo +
    computedBreakdown.wave;

  const tenderedNum =
    paymentMethod === 'especes' && saleType === 'cash' && amountTendered !== ''
      ? clampNonNegative(Number(amountTendered))
      : paidSum;
  const changeGiven =
    saleType === 'cash' && paymentMethod === 'especes'
      ? Math.max(0, tenderedNum - totalAmount)
      : 0;

  const handleCheckout = async () => {
    if (!canSell || submitting) return;
    setError('');
    setSuccessMsg('');

    if (cart.length === 0) {
      setError('Ajoutez au moins un article dans le panier.');
      return;
    }

    if (saleType === 'cash' && paymentMethod === 'mixte' && paidSum !== totalAmount) {
      setError(
        `Le total du paiement mixte (${formatFCFA(paidSum)}) doit égaler ${formatFCFA(totalAmount)}.`,
      );
      return;
    }

    if (saleType === 'cash' && paymentMethod === 'especes' && amountTendered !== '' && tenderedNum < totalAmount) {
      setError('Le montant remis par le client est inférieur au total à payer.');
      return;
    }

    if (saleType === 'credit' && !customerId) {
      setError('Sélectionnez un client pour enregistrer une vente à crédit.');
      return;
    }

    setSubmitting(true);
    try {
      const effectiveMethod: PaymentMethod =
        saleType === 'credit' && paidSum === 0 ? 'credit' : paymentMethod;
      const sale = await onExecuteSale({
        idempotencyKey: checkoutKey,
        customerId,
        customerName: selectedCustomer?.name || 'Client comptoir',
        items: cart.map((c) => ({
          productId: c.product.id,
          qty: c.qty,
          unitSalePrice: c.unitSalePrice,
        })),
        discountAmount: safeDiscount,
        saleType,
        paymentMethod: effectiveMethod,
        paymentBreakdown: computedBreakdown,
        amountTendered: tenderedNum,
      });

      setActiveReceipt(sale);
      setSuccessMsg(`Vente ${sale.receiptNumber} enregistrée (${formatFCFA(sale.totalAmount)}).`);
      setCart([]);
      setDiscountAmount(0);
      setCustomerId('');
      setSaleType('cash');
      setPaymentMethod('especes');
      setAmountTendered('');
      setPartialCreditPaid('0');
      setMixedBreakdown({ especes: 0, orangeMoney: 0, mtnMomo: 0, wave: 0 });
      setCheckoutKey(generateSafeId('sale'));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la validation de la vente.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSales = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (historyStatus !== 'all' && s.status !== historyStatus) return false;
      if (!q) return true;
      return (
        s.receiptNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q) ||
        s.cashierName.toLowerCase().includes(q)
      );
    });
  }, [sales, historySearch, historyStatus]);

  const confirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await onCancelSale(cancelTarget.id, cancelReason.trim() || 'Annulation en caisse');
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'annuler la vente.");
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Sub-navigation tabs */}
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('register')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'register'
                ? 'bg-[#0B1B36] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Caisse rapide
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors ${
              tab === 'history'
                ? 'bg-[#0B1B36] text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Historique des ventes ({sales.length})
          </button>
        </div>
      </div>

      {tab === 'register' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Product Catalog */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Rechercher un produit par nom, référence..."
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                      categoryFilter === cat
                        ? 'bg-[#0B1B36] text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            {filteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
                Aucun produit trouvé. Ajoutez des produits depuis « Produits & Stocks ».
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                {filteredProducts.map((p) => {
                  const outOfStock = p.stockQty <= 0 && !allowNegative;
                  const lowStock = p.stockQty <= p.alertThreshold;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={outOfStock || !canSell}
                      onClick={() => addToCart(p)}
                      className={`text-left bg-white border rounded-xl p-4 transition-all flex flex-col justify-between gap-3 ${
                        outOfStock
                          ? 'border-slate-200 opacity-60 cursor-not-allowed'
                          : 'border-slate-200 hover:border-emerald-500 active:scale-[0.99]'
                      }`}
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-semibold text-slate-900 line-clamp-2">
                          {p.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {p.category} {p.sku ? `· ${p.sku}` : ''}
                        </p>
                      </div>
                      <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
                        <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                          {formatFCFA(p.salePrice)}
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            p.stockQty <= 0
                              ? 'text-red-600 font-semibold'
                              : lowStock
                                ? 'text-amber-700 font-semibold'
                                : 'text-slate-500'
                          }`}
                        >
                          {p.stockQty} {p.unit}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Cart & Payment */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#0B1B36]" />
                <h2 className="font-display text-base font-bold text-slate-900">
                  Panier en cours
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setCheckoutKey(generateSafeId('sale'));
                  }}
                  className="text-xs text-red-600 hover:underline"
                >
                  Vider
                </button>
              )}
            </div>

            {error && (
              <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Touchez un produit à gauche pour l&apos;ajouter au ticket de caisse.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-64 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.product.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-slate-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        {formatFCFA(item.unitSalePrice)} / {item.product.unit}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, -1)}
                        className="w-7 h-7 rounded-md border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-8 text-center font-mono text-xs font-semibold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, 1)}
                        className="w-7 h-7 rounded-md border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) => prev.filter((c) => c.product.id !== item.product.id))
                        }
                        className="p-1 text-slate-400 hover:text-red-600"
                        aria-label="Retirer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Totals & Discount */}
            <div className="border-t border-slate-200 pt-3 space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Sous-total</span>
                <span className="font-mono tabular-nums">{formatFCFA(subtotal)}</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <label className="text-slate-600">Remise (FCFA)</label>
                <input
                  type="number"
                  min={0}
                  max={subtotal}
                  value={discountAmount || ''}
                  onChange={(e) => setDiscountAmount(Number(e.target.value || 0))}
                  placeholder="0"
                  className="w-28 text-right font-mono px-2.5 py-1 border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex justify-between items-center text-base font-bold text-slate-900 pt-1">
                <span>Total à payer</span>
                <span className="font-mono text-emerald-700 tabular-nums">
                  {formatFCFA(totalAmount)}
                </span>
              </div>
            </div>

            {/* Customer & Sale Type */}
            <div className="space-y-3 border-t border-slate-200 pt-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Client {saleType === 'credit' ? '(obligatoire pour crédit)' : '(optionnel)'}
                </label>
                <select
                  value={customerId}
                  onChange={(e) => setCustomerId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  <option value="">Client comptoir</option>
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} {c.creditBalance > 0 ? `(Crédit: ${formatFCFA(c.creditBalance)})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => setSaleType('cash')}
                  className={`py-1.5 text-xs font-semibold rounded-md ${
                    saleType === 'cash' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Au comptant
                </button>
                <button
                  type="button"
                  onClick={() => setSaleType('credit')}
                  className={`py-1.5 text-xs font-semibold rounded-md ${
                    saleType === 'credit'
                      ? 'bg-white text-amber-800 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  À crédit
                </button>
              </div>

              {/* Payment Method */}
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mode de paiement
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'especes', label: 'Espèces' },
                      { id: 'wave', label: 'Wave' },
                      { id: 'orange_money', label: 'Orange Money' },
                      { id: 'mtn_momo', label: 'MTN MoMo' },
                      ...(saleType === 'cash' ? [{ id: 'mixte', label: 'Mixte' }] : []),
                    ] as { id: PaymentMethod; label: string }[]
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setPaymentMethod(m.id)}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors ${
                        paymentMethod === m.id
                          ? 'border-[#0B1B36] bg-[#0B1B36] text-white'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {saleType === 'cash' && paymentMethod === 'especes' && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-700 font-medium">Montant reçu (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      value={amountTendered}
                      onChange={(e) => setAmountTendered(e.target.value)}
                      placeholder={String(totalAmount)}
                      className="w-32 text-right font-mono px-2.5 py-1.5 border border-slate-300 rounded-md bg-white"
                    />
                  </div>
                  <div className="flex justify-between font-semibold">
                    <span className="text-slate-600">Monnaie à rendre</span>
                    <span className="font-mono text-emerald-700 tabular-nums">
                      {formatFCFA(changeGiven)}
                    </span>
                  </div>
                </div>
              )}

              {saleType === 'cash' && paymentMethod === 'mixte' && (
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-2 text-xs">
                  {(
                    [
                      { key: 'especes', label: 'Espèces' },
                      { key: 'wave', label: 'Wave' },
                      { key: 'orangeMoney', label: 'Orange Money' },
                      { key: 'mtnMomo', label: 'MTN MoMo' },
                    ] as { key: keyof PaymentBreakdown; label: string }[]
                  ).map((ch) => (
                    <div key={ch.key} className="flex items-center justify-between gap-2">
                      <span className="text-slate-700">{ch.label}</span>
                      <input
                        type="number"
                        min={0}
                        value={mixedBreakdown[ch.key] || ''}
                        onChange={(e) =>
                          setMixedBreakdown((prev) => ({
                            ...prev,
                            [ch.key]: clampNonNegative(Number(e.target.value || 0)),
                          }))
                        }
                        placeholder="0"
                        className="w-28 text-right font-mono px-2 py-1 border border-slate-300 rounded-md bg-white"
                      />
                    </div>
                  ))}
                  <div className="flex justify-between font-semibold pt-1 border-t border-slate-200">
                    <span>Somme saisie</span>
                    <span
                      className={`font-mono tabular-nums ${
                        paidSum === totalAmount ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {formatFCFA(paidSum)} / {formatFCFA(totalAmount)}
                    </span>
                  </div>
                </div>
              )}

              {saleType === 'credit' && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-amber-900 font-medium">Acompte versé (FCFA)</label>
                    <input
                      type="number"
                      min={0}
                      max={totalAmount}
                      value={partialCreditPaid}
                      onChange={(e) => setPartialCreditPaid(e.target.value)}
                      className="w-32 text-right font-mono px-2.5 py-1.5 border border-amber-300 rounded-md bg-white"
                    />
                  </div>
                  <div className="flex justify-between font-semibold text-amber-900">
                    <span>Reste enregistré en créance</span>
                    <span className="font-mono tabular-nums">
                      {formatFCFA(Math.max(0, totalAmount - paidSum))}
                    </span>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={!canSell || submitting || cart.length === 0}
                onClick={handleCheckout}
                className="w-full py-3 rounded-lg bg-emerald-600 text-white text-sm font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {submitting
                  ? 'Validation en cours...'
                  : `Encaisser ${formatFCFA(totalAmount)}`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* History Tab */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Ticket, client ou caissier..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Toutes' },
                  { id: 'completed', label: 'Validées' },
                  { id: 'cancelled', label: 'Annulées' },
                ] as const
              ).map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setHistoryStatus(st.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    historyStatus === st.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Ticket & Date</th>
                  <th className="py-3 px-4 font-semibold">Client</th>
                  <th className="py-3 px-4 font-semibold">Paiement</th>
                  <th className="py-3 px-4 font-semibold text-right">Total</th>
                  <th className="py-3 px-4 font-semibold text-right">Encaissé</th>
                  <th className="py-3 px-4 font-semibold">Statut</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSales.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Aucune vente correspondante.
                    </td>
                  </tr>
                ) : (
                  filteredSales.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4">
                        <p className="font-mono font-semibold text-slate-900">
                          {s.receiptNumber}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {formatDateTimeAbidjan(s.createdAt)} · {s.cashierName}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">{s.customerName}</td>
                      <td className="py-3 px-4 text-slate-600">
                        {PAYMENT_METHOD_LABELS[s.paymentMethod]}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-slate-900">
                        {formatFCFA(s.totalAmount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                        {formatFCFA(s.amountPaid)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-medium ${
                            s.status === 'completed' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {s.status === 'completed' ? 'Validée' : 'Annulée'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setActiveReceipt(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                        >
                          <Printer className="w-3 h-3" />
                          Reçu
                        </button>
                        {canCancel && s.status === 'completed' && (
                          <button
                            type="button"
                            onClick={() => setCancelTarget(s)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-red-200 text-red-700 hover:bg-red-50"
                          >
                            <Ban className="w-3 h-3" />
                            Annuler
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeReceipt && (
        <ReceiptModal
          sale={activeReceipt}
          shop={shop}
          onClose={() => setActiveReceipt(null)}
        />
      )}

      {/* Controlled Cancellation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={confirmCancel}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-display text-base font-bold text-slate-900">
              Annuler la vente {cancelTarget.receiptNumber}
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Cette opération va remettre automatiquement les quantités en stock et ajuster la
              créance client le cas échéant. Elle sera consignée dans le journal d&apos;audit.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Motif de l&apos;annulation *
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex. Erreur de saisie article / retour client"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? 'Annulation...' : "Confirmer l'annulation"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
