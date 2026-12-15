import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Minus,
  Plus,
  Printer,
  Search,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Trash2,
  Wallet,
  X,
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
  guidedFirstSale?: boolean;
  onDismissGuidedFirstSale?: () => void;
  onGoToProducts?: () => void;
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
  onQuickCreateCustomer: (name: string) => Promise<Customer>;
  onCancelSale: (saleId: string, reason: string) => Promise<void>;
}

interface CartItem {
  product: Product;
  qty: number;
  unitSalePrice: number;
}

const SWATCH_COLORS = [
  'bg-[#0B1B36] text-white',
  'bg-emerald-700 text-white',
  'bg-sky-700 text-white',
  'bg-amber-600 text-white',
  'bg-indigo-700 text-white',
  'bg-teal-700 text-white',
];

function getProductSwatch(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return SWATCH_COLORS[hash % SWATCH_COLORS.length];
}

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'PR';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export function PosView({
  shop,
  member,
  products,
  customers,
  sales,
  guidedFirstSale,
  onDismissGuidedFirstSale,
  onGoToProducts,
  onExecuteSale,
  onQuickCreateCustomer,
  onCancelSale,
}: PosViewProps) {
  const [viewMode, setViewMode] = useState<'register' | 'history'>('register');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartItem[]>([]);

  // 2-tap primary payment state: Espèces or Mobile Money (defaults to Wave when Mobile Money selected)
  const [primaryPayMode, setPrimaryPayMode] = useState<'cash' | 'mobile' | 'mixed'>('cash');
  const [mobileChannel, setMobileChannel] = useState<'wave' | 'orange_money' | 'mtn_momo'>('wave');
  const [amountTendered, setAmountTendered] = useState<string>('');

  // Collapsible « Options » (Discount, Mixed payment, Credit & Customer)
  const [showOptions, setShowOptions] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [saleType, setSaleType] = useState<'cash' | 'credit'>('cash');
  const [customerId, setCustomerId] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [partialCreditPaid, setPartialCreditPaid] = useState<string>('0');
  const [mixedBreakdown, setMixedBreakdown] = useState<PaymentBreakdown>({
    especes: 0,
    orangeMoney: 0,
    mtnMomo: 0,
    wave: 0,
  });

  const [checkoutKey, setCheckoutKey] = useState(() => generateSafeId('sale'));
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [activeReceipt, setActiveReceipt] = useState<Sale | null>(null);

  // History filters & cancellation
  const [historySearch, setHistorySearch] = useState('');
  const [cancelTarget, setCancelTarget] = useState<Sale | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const allowNegative =
    shop.allowNegativeStock || member.role === 'owner' || member.permissions.allowNegativeStockSale;
  const canSell = member.role === 'owner' || member.permissions.canSell;
  const canCancel = member.role === 'owner' || member.permissions.canCancelSale;

  // Compute best sellers from completed sales
  const topSellerIds = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sales) {
      if (s.status !== 'completed') continue;
      for (const it of s.items) {
        counts.set(it.productId, (counts.get(it.productId) || 0) + it.qty);
      }
    }
    return counts;
  }, [sales]);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activeProducts.filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
    return [...list].sort(
      (a, b) => (topSellerIds.get(b.id) || 0) - (topSellerIds.get(a.id) || 0),
    );
  }, [activeProducts, search, topSellerIds]);

  // Top 6 best sellers shown as oversized quick-tap buttons when not searching
  const topProducts = useMemo(() => {
    if (search.trim()) return [];
    return filteredProducts.slice(0, 6);
  }, [filteredProducts, search]);

  const otherProducts = useMemo(() => {
    if (search.trim()) return filteredProducts;
    return filteredProducts.slice(6);
  }, [filteredProducts, search]);

  const matchingCustomers = useMemo(() => {
    const q = customerQuery.trim().toLowerCase();
    return customers.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q),
    );
  }, [customers, customerQuery]);

  const subtotal = useMemo(
    () => cart.reduce((acc, it) => acc + Math.round(it.qty * it.unitSalePrice), 0),
    [cart],
  );
  const safeDiscount = Math.min(clampNonNegative(discountAmount), subtotal);
  const totalAmount = Math.max(0, subtotal - safeDiscount);
  const selectedCustomer = customers.find((c) => c.id === customerId);

  const effectivePaymentMethod: PaymentMethod =
    saleType === 'credit'
      ? primaryPayMode === 'mobile'
        ? mobileChannel
        : 'especes'
      : primaryPayMode === 'mixed'
        ? 'mixte'
        : primaryPayMode === 'mobile'
          ? mobileChannel
          : 'especes';

  const computedBreakdown: PaymentBreakdown = useMemo(() => {
    if (saleType === 'credit') {
      const paid = Math.min(totalAmount, clampNonNegative(Number(partialCreditPaid || 0)));
      if (effectivePaymentMethod === 'orange_money')
        return { especes: 0, orangeMoney: paid, mtnMomo: 0, wave: 0 };
      if (effectivePaymentMethod === 'mtn_momo')
        return { especes: 0, orangeMoney: 0, mtnMomo: paid, wave: 0 };
      if (effectivePaymentMethod === 'wave')
        return { especes: 0, orangeMoney: 0, mtnMomo: 0, wave: paid };
      return { especes: paid, orangeMoney: 0, mtnMomo: 0, wave: 0 };
    }
    if (effectivePaymentMethod === 'mixte') {
      return mixedBreakdown;
    }
    if (effectivePaymentMethod === 'orange_money')
      return { especes: 0, orangeMoney: totalAmount, mtnMomo: 0, wave: 0 };
    if (effectivePaymentMethod === 'mtn_momo')
      return { especes: 0, orangeMoney: 0, mtnMomo: totalAmount, wave: 0 };
    if (effectivePaymentMethod === 'wave')
      return { especes: 0, orangeMoney: 0, mtnMomo: 0, wave: totalAmount };
    return { especes: totalAmount, orangeMoney: 0, mtnMomo: 0, wave: 0 };
  }, [saleType, effectivePaymentMethod, totalAmount, mixedBreakdown, partialCreditPaid]);

  const paidSum =
    computedBreakdown.especes +
    computedBreakdown.orangeMoney +
    computedBreakdown.mtnMomo +
    computedBreakdown.wave;

  const tenderedNum =
    effectivePaymentMethod === 'especes' && saleType === 'cash' && amountTendered !== ''
      ? clampNonNegative(Number(amountTendered))
      : paidSum;
  const changeGiven =
    saleType === 'cash' && effectivePaymentMethod === 'especes'
      ? Math.max(0, tenderedNum - totalAmount)
      : 0;

  const addToCart = (product: Product) => {
    setError('');
    setSuccessMsg('');
    const existing = cart.find((c) => c.product.id === product.id);
    const nextQty = (existing?.qty || 0) + 1;
    if (!allowNegative && nextQty > product.stockQty) {
      setError(`Plus assez de stock pour « ${product.name} » (${product.stockQty} restant).`);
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
            setError(`Maximum en stock atteint (${c.product.stockQty}).`);
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((x): x is CartItem => x !== null),
    );
  };

  const handleCheckout = async () => {
    if (!canSell || submitting) return;
    setError('');
    setSuccessMsg('');

    if (cart.length === 0) {
      setError('Touchez d’abord un produit pour l’ajouter.');
      return;
    }

    if (saleType === 'cash' && effectivePaymentMethod === 'mixte' && paidSum !== totalAmount) {
      setError(
        `Le paiement mixte (${formatFCFA(paidSum)}) doit faire ${formatFCFA(totalAmount)}.`,
      );
      return;
    }

    if (
      saleType === 'cash' &&
      effectivePaymentMethod === 'especes' &&
      amountTendered !== '' &&
      tenderedNum < totalAmount
    ) {
      setError('Le client a donné moins que le total à payer.');
      return;
    }

    if (saleType === 'credit' && !customerId) {
      setError('Choisissez le client qui prend à crédit dans Options.');
      setShowOptions(true);
      return;
    }

    setSubmitting(true);
    try {
      const finalMethod: PaymentMethod =
        saleType === 'credit' && paidSum === 0 ? 'credit' : effectivePaymentMethod;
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
        paymentMethod: finalMethod,
        paymentBreakdown: computedBreakdown,
        amountTendered: tenderedNum,
      });

      setActiveReceipt(sale);
      setSuccessMsg(`Vente encaissée : ${formatFCFA(sale.totalAmount)}.`);
      setCart([]);
      setDiscountAmount(0);
      setCustomerId('');
      setCustomerQuery('');
      setSaleType('cash');
      setPrimaryPayMode('cash');
      setAmountTendered('');
      setPartialCreditPaid('0');
      setMixedBreakdown({ especes: 0, orangeMoney: 0, mtnMomo: 0, wave: 0 });
      setShowOptions(false);
      setCheckoutKey(generateSafeId('sale'));
      onDismissGuidedFirstSale?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Impossible d’enregistrer cette vente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const filteredSales = useMemo(() => {
    const q = historySearch.trim().toLowerCase();
    return sales.filter((s) => {
      if (!q) return true;
      return (
        s.receiptNumber.toLowerCase().includes(q) ||
        s.customerName.toLowerCase().includes(q)
      );
    });
  }, [sales, historySearch]);

  const confirmCancel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelTarget || cancelling) return;
    setCancelling(true);
    try {
      await onCancelSale(cancelTarget.id, cancelReason.trim() || 'Erreur en caisse');
      setCancelTarget(null);
      setCancelReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’annuler cette vente.');
    } finally {
      setCancelling(false);
    }
  };

  const renderProductButton = (p: Product, featured = false) => {
    const outOfStock = p.stockQty <= 0 && !allowNegative;
    const lowStock = p.stockQty <= p.alertThreshold;
    const inCartQty = cart.find((c) => c.product.id === p.id)?.qty || 0;
    const swatch = getProductSwatch(p.name);

    return (
      <button
        key={p.id}
        type="button"
        disabled={outOfStock || !canSell}
        onClick={() => addToCart(p)}
        className={`relative text-left bg-white border rounded-2xl transition-all flex flex-col justify-between gap-3 ${
          featured ? 'p-4 min-h-[124px]' : 'p-3.5 min-h-[104px]'
        } ${
          outOfStock
            ? 'border-slate-200 opacity-50 cursor-not-allowed'
            : inCartQty > 0
              ? 'border-emerald-600 ring-2 ring-emerald-600/15'
              : 'border-slate-200 hover:border-emerald-500 active:scale-[0.98]'
        }`}
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center font-display text-sm font-bold shrink-0 ${swatch}`}
          >
            {getInitials(p.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold text-slate-900 leading-snug line-clamp-2">
              {p.name}
            </p>
            <p
              className={`text-xs mt-0.5 font-medium ${
                p.stockQty <= 0
                  ? 'text-red-600'
                  : lowStock
                    ? 'text-amber-700'
                    : 'text-slate-500'
              }`}
            >
              {p.stockQty <= 0 ? 'Rupture' : `${p.stockQty} en stock`}
            </p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <span className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
            {formatFCFA(p.salePrice)}
          </span>
          {inCartQty > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white font-mono text-xs font-bold tabular-nums">
              ×{inCartQty}
            </span>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      {/* Guided Step 3 Banner for new merchants */}
      {guidedFirstSale && sales.length === 0 && viewMode === 'register' && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-sm text-emerald-950">
            <Sparkles className="w-5 h-5 text-emerald-600 shrink-0" />
            <p>
              <strong>Dernière étape :</strong> touchez un produit ci-dessous puis appuyez sur{' '}
              <strong>Encaisser</strong> pour faire votre première vente.
            </p>
          </div>
          {onDismissGuidedFirstSale && (
            <button
              type="button"
              onClick={onDismissGuidedFirstSale}
              className="p-1.5 text-emerald-700 hover:bg-emerald-100 rounded-lg shrink-0"
              aria-label="Fermer le conseil"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Single clean top row: Search + History switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {viewMode === 'register' ? (
          <div className="relative flex-1 max-w-xl">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher un produit..."
              className="w-full min-h-[48px] pl-11 pr-10 py-3 text-base bg-white border border-slate-300 rounded-2xl focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700"
                aria-label="Effacer la recherche"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ) : (
          <h2 className="font-display text-lg font-bold text-slate-900">
            Ventes récentes ({sales.length})
          </h2>
        )}

        <button
          type="button"
          onClick={() => setViewMode((m) => (m === 'register' ? 'history' : 'register'))}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <History className="w-4 h-4" />
          {viewMode === 'register'
            ? `Ventes passées (${sales.length})`
            : 'Retour à la caisse'}
        </button>
      </div>

      {viewMode === 'register' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Best Sellers + Product Grid */}
          <div className="lg:col-span-7 space-y-6">
            {activeProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
                <p className="text-base font-semibold text-slate-900">
                  Vous n&apos;avez pas encore de produits en stock.
                </p>
                <p className="text-sm text-slate-500">
                  Ajoutez quelques articles pour commencer à vendre en 2 touches.
                </p>
                {onGoToProducts && (
                  <button
                    type="button"
                    onClick={onGoToProducts}
                    className="min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700"
                  >
                    <Plus className="w-4 h-4" />
                    Ajouter un produit
                  </button>
                )}
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-base text-slate-500">
                Aucun produit ne correspond à « {search} ».
              </div>
            ) : (
              <>
                {topProducts.length > 0 && (
                  <section className="space-y-3">
                    <h2 className="font-display text-sm font-bold uppercase tracking-wide text-slate-500">
                      Les plus vendus
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {topProducts.map((p) => renderProductButton(p, true))}
                    </div>
                  </section>
                )}

                {otherProducts.length > 0 && (
                  <section className="space-y-3">
                    {topProducts.length > 0 && (
                      <h2 className="font-display text-sm font-bold uppercase tracking-wide text-slate-500">
                        Tous les produits
                      </h2>
                    )}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                      {otherProducts.map((p) => renderProductButton(p, false))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>

          {/* Right: Cart & 2-Tap Payment */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 lg:sticky lg:top-20">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#0B1B36]" />
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Panier {cart.length > 0 ? `(${cart.reduce((a, b) => a + b.qty, 0)})` : ''}
                </h2>
              </div>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setCart([]);
                    setDiscountAmount(0);
                    setCheckoutKey(generateSafeId('sale'));
                  }}
                  className="text-sm font-medium text-red-600 hover:underline"
                >
                  Vider
                </button>
              )}
            </div>

            {error && (
              <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
                {error}
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50 text-sm text-emerald-800 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <span className="font-medium">{successMsg}</span>
              </div>
            )}

            {cart.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Touchez un produit pour démarrer la vente.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div
                    key={item.product.id}
                    className="py-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">
                        {item.product.name}
                      </p>
                      <p className="text-xs font-mono text-slate-500 tabular-nums">
                        {formatFCFA(item.unitSalePrice)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, -1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                        aria-label="Retirer un"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-8 text-center font-mono text-sm font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product.id, 1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center hover:bg-slate-50"
                        aria-label="Ajouter un"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.filter((c) => c.product.id !== item.product.id),
                          )
                        }
                        className="p-2 text-slate-400 hover:text-red-600"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Total */}
            <div className="border-t border-slate-200 pt-3">
              {safeDiscount > 0 && (
                <div className="flex justify-between text-sm text-slate-500 mb-1">
                  <span>Remise</span>
                  <span className="font-mono tabular-nums">-{formatFCFA(safeDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between items-baseline">
                <span className="text-base font-bold text-slate-900">Total</span>
                <span className="font-mono text-2xl font-bold text-emerald-700 tabular-nums">
                  {formatFCFA(totalAmount)}
                </span>
              </div>
            </div>

            {/* 2-Tap Payment: Espèces OR Mobile Money */}
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setPrimaryPayMode('cash');
                  }}
                  className={`min-h-[52px] flex items-center justify-center gap-2 px-3 py-3 rounded-xl border text-base font-bold transition-colors ${
                    primaryPayMode === 'cash'
                      ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Wallet className="w-5 h-5 shrink-0" />
                  Espèces
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPrimaryPayMode('mobile');
                  }}
                  className={`min-h-[52px] flex items-center justify-center gap-2 px-3 py-3 rounded-xl border text-base font-bold transition-colors ${
                    primaryPayMode === 'mobile'
                      ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Smartphone className="w-5 h-5 shrink-0" />
                  Mobile Money
                </button>
              </div>

              {/* Mobile Money provider choice (1 tap) */}
              {primaryPayMode === 'mobile' && (
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'wave', label: 'Wave' },
                      { id: 'orange_money', label: 'Orange' },
                      { id: 'mtn_momo', label: 'MTN MoMo' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMobileChannel(m.id)}
                      className={`min-h-[44px] px-2 py-2 rounded-xl border text-sm font-semibold transition-colors ${
                        mobileChannel === m.id
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Quick change calculator for cash when cart has items */}
              {saleType === 'cash' && primaryPayMode === 'cash' && cart.length > 0 && (
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1.5 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-slate-600 font-medium">Le client donne</label>
                    <input
                      type="number"
                      min={0}
                      value={amountTendered}
                      onChange={(e) => setAmountTendered(e.target.value)}
                      placeholder={String(totalAmount)}
                      className="w-32 text-right font-mono font-semibold px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                    />
                  </div>
                  {changeGiven > 0 && (
                    <div className="flex justify-between font-bold">
                      <span className="text-slate-700">Monnaie à rendre</span>
                      <span className="font-mono text-emerald-700 tabular-nums">
                        {formatFCFA(changeGiven)}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Tucked away behind « Options »: Discount, Mixed Payment, Credit + Client */}
              <div className="border-t border-slate-100 pt-2">
                <button
                  type="button"
                  onClick={() => setShowOptions((v) => !v)}
                  className="w-full min-h-[40px] flex items-center justify-between text-sm font-semibold text-slate-600 hover:text-slate-900 py-1"
                >
                  <span>
                    Options
                    {(safeDiscount > 0 || saleType === 'credit' || primaryPayMode === 'mixed' || selectedCustomer) &&
                      ' · actives'}
                  </span>
                  {showOptions ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showOptions && (
                  <div className="mt-3 space-y-4 p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
                    {/* Remise */}
                    <div className="flex items-center justify-between gap-2">
                      <label className="font-medium text-slate-700">Remise (F)</label>
                      <input
                        type="number"
                        min={0}
                        max={subtotal}
                        value={discountAmount || ''}
                        onChange={(e) => setDiscountAmount(Number(e.target.value || 0))}
                        placeholder="0"
                        className="w-32 text-right font-mono px-3 py-1.5 border border-slate-300 rounded-lg bg-white"
                      />
                    </div>

                    {/* Paiement mixte toggle */}
                    {saleType === 'cash' && (
                      <div className="space-y-2">
                        <button
                          type="button"
                          onClick={() =>
                            setPrimaryPayMode((m) => (m === 'mixed' ? 'cash' : 'mixed'))
                          }
                          className={`w-full min-h-[40px] px-3 py-2 rounded-lg border text-sm font-semibold text-left flex items-center justify-between ${
                            primaryPayMode === 'mixed'
                              ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          <span>Paiement mixte (Espèces + Mobile)</span>
                          <span>{primaryPayMode === 'mixed' ? 'Activé' : 'Activer'}</span>
                        </button>

                        {primaryPayMode === 'mixed' && (
                          <div className="space-y-2 pt-1">
                            {(
                              [
                                { key: 'especes', label: 'Espèces' },
                                { key: 'wave', label: 'Wave' },
                                { key: 'orangeMoney', label: 'Orange Money' },
                                { key: 'mtnMomo', label: 'MTN MoMo' },
                              ] as { key: keyof PaymentBreakdown; label: string }[]
                            ).map((ch) => (
                              <div
                                key={ch.key}
                                className="flex items-center justify-between gap-2"
                              >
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
                                  className="w-28 text-right font-mono px-2.5 py-1 border border-slate-300 rounded-lg bg-white"
                                />
                              </div>
                            ))}
                            <div className="flex justify-between font-bold pt-1 border-t border-slate-200">
                              <span>Total saisi</span>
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
                      </div>
                    )}

                    {/* Vendre à crédit */}
                    <div className="space-y-2 border-t border-slate-200 pt-3">
                      <div className="grid grid-cols-2 gap-1.5 p-1 bg-white border border-slate-200 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setSaleType('cash')}
                          className={`py-2 text-sm font-semibold rounded-lg ${
                            saleType === 'cash'
                              ? 'bg-[#0B1B36] text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          Payé maintenant
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSaleType('credit');
                            if (primaryPayMode === 'mixed') setPrimaryPayMode('cash');
                          }}
                          className={`py-2 text-sm font-semibold rounded-lg ${
                            saleType === 'credit'
                              ? 'bg-amber-600 text-white'
                              : 'text-slate-600'
                          }`}
                        >
                          À crédit
                        </button>
                      </div>

                      {saleType === 'cash' ? (
                        <p className="text-xs text-slate-500">
                          Passant : aucun nom à enregistrer quand il paie tout de suite.
                        </p>
                      ) : (
                        <>
                          <div className="space-y-2 pt-1">
                            <div className="flex items-center justify-between gap-2">
                              <label className="text-slate-700 font-medium">
                                Avance donnée (F)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={totalAmount}
                                value={partialCreditPaid}
                                onChange={(e) => setPartialCreditPaid(e.target.value)}
                                className="w-28 text-right font-mono px-2.5 py-1.5 border border-slate-300 rounded-lg bg-white"
                              />
                            </div>
                            <div className="flex justify-between font-bold text-amber-800">
                              <span>Le client devra</span>
                              <span className="font-mono tabular-nums">
                                {formatFCFA(Math.max(0, totalAmount - paidSum))}
                              </span>
                            </div>
                          </div>

                          {/* Instant inline neighborhood customer input (no pre-registration needed) */}
                          <div className="space-y-2 pt-1">
                            <label className="block font-medium text-slate-700">
                              Nom ou surnom du client *
                            </label>
                            {selectedCustomer ? (
                              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white border border-emerald-300">
                                <span className="font-semibold text-slate-900">
                                  {selectedCustomer.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setCustomerId('');
                                    setCustomerQuery('');
                                  }}
                                  className="text-xs font-medium text-red-600 hover:underline"
                                >
                                  Changer
                                </button>
                              </div>
                            ) : (
                              <>
                                <input
                                  type="text"
                                  value={customerQuery}
                                  onChange={(e) => setCustomerQuery(e.target.value)}
                                  placeholder="Tapez juste un nom (ex. Maman Awa)..."
                                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                />
                                {matchingCustomers.length > 0 && (
                                  <div className="max-h-32 overflow-y-auto space-y-1">
                                    {matchingCustomers.slice(0, 5).map((c) => (
                                      <button
                                        key={c.id}
                                        type="button"
                                        onClick={() => {
                                          setCustomerId(c.id);
                                          setCustomerQuery(c.name);
                                        }}
                                        className="w-full text-left px-3 py-2 rounded-lg bg-white border border-slate-200 hover:border-[#0B1B36] flex items-center justify-between text-sm"
                                      >
                                        <span className="font-medium text-slate-900">{c.name}</span>
                                        {c.creditBalance > 0 && (
                                          <span className="text-xs font-mono text-amber-700">
                                            Doit {formatFCFA(c.creditBalance)}
                                          </span>
                                        )}
                                      </button>
                                    ))}
                                  </div>
                                )}
                                {customerQuery.trim() &&
                                  !customers.some(
                                    (c) =>
                                      c.name.trim().toLowerCase() ===
                                      customerQuery.trim().toLowerCase(),
                                  ) && (
                                    <p className="text-xs text-emerald-700 font-medium">
                                      « {customerQuery.trim()} » sera ajouté automatiquement au
                                      moment d&apos;encaisser.
                                    </p>
                                  )}
                              </>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                disabled={!canSell || submitting || cart.length === 0}
                onClick={handleCheckout}
                className="w-full min-h-[54px] py-3.5 rounded-2xl bg-emerald-600 text-white text-lg font-bold hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {submitting
                  ? 'Encaissement...'
                  : cart.length === 0
                    ? 'Encaisser'
                    : `Encaisser ${formatFCFA(totalAmount)}`}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Simplified Sales History */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200">
            <div className="relative max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={historySearch}
                onChange={(e) => setHistorySearch(e.target.value)}
                placeholder="Rechercher un ticket ou un client..."
                className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-xl"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-100">
            {filteredSales.length === 0 ? (
              <p className="py-10 text-center text-base text-slate-500">
                Aucune vente trouvée.
              </p>
            ) : (
              filteredSales.map((s) => (
                <div
                  key={s.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {s.receiptNumber}
                      </span>
                      <span className="text-sm text-slate-600">· {s.customerName}</span>
                    </div>
                    <p className="text-xs text-slate-500">
                      {formatDateTimeAbidjan(s.createdAt)} · {PAYMENT_METHOD_LABELS[s.paymentMethod]}
                      {s.status === 'cancelled' && ' · Annulée'}
                    </p>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3">
                    <span
                      className={`font-mono text-base font-bold tabular-nums ${
                        s.status === 'cancelled'
                          ? 'text-red-600 line-through'
                          : 'text-emerald-700'
                      }`}
                    >
                      {formatFCFA(s.totalAmount)}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveReceipt(s)}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <Printer className="w-4 h-4" />
                        Reçu
                      </button>
                      {canCancel && s.status === 'completed' && (
                        <button
                          type="button"
                          onClick={() => setCancelTarget(s)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-red-200 text-sm font-medium text-red-700 hover:bg-red-50"
                        >
                          <Ban className="w-4 h-4" />
                          Annuler
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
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

      {/* Cancellation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={confirmCancel}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="font-display text-lg font-bold text-slate-900">
              Annuler cette vente ?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Les produits du ticket <strong>{cancelTarget.receiptNumber}</strong> seront remis
              en stock automatiquement.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Pourquoi annulez-vous ? *
              </label>
              <input
                type="text"
                required
                maxLength={240}
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ex. Erreur de caisse, le client a changé d'avis"
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCancelTarget(null);
                  setCancelReason('');
                }}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Fermer
              </button>
              <button
                type="submit"
                disabled={cancelling}
                className="min-h-[44px] px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-xl hover:bg-red-700 disabled:opacity-50"
              >
                {cancelling ? 'Annulation...' : 'Annuler la vente'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
