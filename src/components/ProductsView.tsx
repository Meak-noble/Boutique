import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  ChevronDown,
  ChevronUp,
  Edit3,
  History,
  PackagePlus,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Product,
  PRODUCT_UNITS,
  Shop,
  ShopMember,
  StockMovement,
  StockMovementType,
} from '../types/mboutik';
import { clampNonNegative, formatDateTimeAbidjan, formatFCFA } from '../utils/format';

interface ProductsViewProps {
  shop: Shop;
  member: ShopMember;
  products: Product[];
  movements: StockMovement[];
  advancedMode?: boolean;
  onCreateProduct: (input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onUpdateProduct: (
    productId: string,
    updates: Partial<
      Pick<
        Product,
        'name' | 'sku' | 'category' | 'unit' | 'purchasePrice' | 'salePrice' | 'alertThreshold' | 'isActive'
      >
    >,
  ) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
  onAdjustStock: (params: {
    productId: string;
    type: Extract<StockMovementType, 'in' | 'out' | 'adjustment'>;
    quantityDelta: number;
    reason: string;
  }) => Promise<void>;
}

const MOVEMENT_LABELS: Record<StockMovementType, string> = {
  in: 'Ajout en stock',
  out: 'Sortie du stock',
  adjustment: 'Comptage réel',
  sale: 'Vendu en caisse',
  sale_cancel: 'Vente annulée',
  purchase: 'Achat fournisseur',
};

export function ProductsView({
  shop,
  member,
  products,
  movements,
  advancedMode = false,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onAdjustStock,
}: ProductsViewProps) {
  const [tab, setTab] = useState<'catalog' | 'movements'>('catalog');
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState<'all' | 'low' | 'out'>('all');
  const [editing, setEditing] = useState<Product | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showExtraFields, setShowExtraFields] = useState(false);
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);

  // Simple 3-field defaults + optional details hidden
  const [name, setName] = useState('');
  const [salePrice, setSalePrice] = useState<string>('');
  const [stockQty, setStockQty] = useState<string>('10');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Général');
  const [unit, setUnit] = useState<string>('pièce');
  const [purchasePrice, setPurchasePrice] = useState<string>('0');
  const [alertThreshold, setAlertThreshold] = useState<string>('5');

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Stock adjustment states
  const [adjType, setAdjType] = useState<'in' | 'out' | 'adjustment'>('in');
  const [adjQty, setAdjQty] = useState<string>('1');
  const [adjReason, setAdjReason] = useState('');

  const canManage = member.role === 'owner' || member.permissions.canManageProducts;
  const canDelete = member.role === 'owner' || member.role === 'manager';

  const lowCount = useMemo(
    () => products.filter((p) => p.stockQty > 0 && p.stockQty <= p.alertThreshold).length,
    [products],
  );
  const outCount = useMemo(
    () => products.filter((p) => p.stockQty <= 0).length,
    [products],
  );

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      if (stockFilter === 'low' && !(p.stockQty > 0 && p.stockQty <= p.alertThreshold))
        return false;
      if (stockFilter === 'out' && p.stockQty > 0) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSalePrice('');
    setStockQty('10');
    setSku('');
    setCategory('Général');
    setUnit('pièce');
    setPurchasePrice('0');
    setAlertThreshold('5');
    setShowExtraFields(false);
    setError('');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSalePrice(String(p.salePrice));
    setStockQty(String(p.stockQty));
    setSku(p.sku);
    setCategory(p.category);
    setUnit(p.unit);
    setPurchasePrice(String(p.purchasePrice));
    setAlertThreshold(String(p.alertThreshold));
    setShowExtraFields(false);
    setError('');
    setShowForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Donnez un nom au produit.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      if (editing) {
        await onUpdateProduct(editing.id, {
          name: name.trim(),
          sku: sku.trim(),
          category: category.trim() || 'Général',
          unit: unit.trim() || 'pièce',
          purchasePrice: clampNonNegative(Number(purchasePrice || 0)),
          salePrice: clampNonNegative(Number(salePrice || 0)),
          alertThreshold: clampNonNegative(Number(alertThreshold || 5)),
          isActive: editing.isActive,
        });
      } else {
        await onCreateProduct({
          name: name.trim(),
          sku: sku.trim(),
          category: category.trim() || 'Général',
          unit: unit.trim() || 'pièce',
          purchasePrice: clampNonNegative(Number(purchasePrice || 0)),
          salePrice: clampNonNegative(Number(salePrice || 0)),
          stockQty: Number(stockQty) || 0,
          alertThreshold: clampNonNegative(Number(alertThreshold || 5)),
          isActive: true,
        });
      }
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer ce produit.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    const rawQty = Number(adjQty);
    if (!Number.isFinite(rawQty) || (adjType !== 'adjustment' && rawQty === 0)) {
      setError('Indiquez une quantité valide.');
      return;
    }
    const delta =
      adjType === 'in'
        ? Math.abs(rawQty)
        : adjType === 'out'
          ? -Math.abs(rawQty)
          : rawQty - stockModalProduct.stockQty;

    setSaving(true);
    setError('');
    try {
      await onAdjustStock({
        productId: stockModalProduct.id,
        type: adjType,
        quantityDelta: delta,
        reason:
          adjReason.trim() ||
          (adjType === 'adjustment'
            ? `Stock compté : ${rawQty}`
            : MOVEMENT_LABELS[adjType]),
      });
      setStockModalProduct(null);
      setAdjReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier le stock.');
    } finally {
      setSaving(false);
    }
  };

  const effectiveTab = advancedMode ? tab : 'catalog';

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex p-1 bg-white border border-slate-200 rounded-xl">
            {(
              [
                { id: 'all', label: `Tous (${products.length})` },
                { id: 'low', label: `Stock bas (${lowCount})` },
                { id: 'out', label: `Rupture (${outCount})` },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setTab('catalog');
                  setStockFilter(f.id);
                }}
                className={`min-h-[40px] px-3.5 py-1.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  effectiveTab === 'catalog' && stockFilter === f.id
                    ? 'bg-[#0B1B36] text-white'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {advancedMode && (
            <button
              type="button"
              onClick={() => setTab((t) => (t === 'movements' ? 'catalog' : 'movements'))}
              className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-sm font-semibold whitespace-nowrap ${
                effectiveTab === 'movements'
                  ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <History className="w-4 h-4" />
              Mouvements ({movements.length})
            </button>
          )}
        </div>

        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 text-white text-base font-bold hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            <Plus className="w-5 h-5" />
            Ajouter un produit
          </button>
        )}
      </div>

      {error && !showForm && !stockModalProduct && (
        <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
          {error}
        </div>
      )}

      {effectiveTab === 'catalog' ? (
        <div className="space-y-4">
          <div className="relative max-w-xl">
            <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chercher un produit..."
              className="w-full min-h-[48px] pl-11 pr-4 py-2.5 text-base bg-white border border-slate-300 rounded-2xl"
            />
          </div>

          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-base text-slate-500">
              Aucun produit à afficher ici.
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
              {filteredProducts.map((p) => {
                const isOut = p.stockQty <= 0;
                const isLow = p.stockQty > 0 && p.stockQty <= p.alertThreshold;
                return (
                  <div
                    key={p.id}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0 space-y-1">
                      <p className="text-base font-bold text-slate-900">{p.name}</p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                        <span className="font-mono font-bold text-emerald-700 tabular-nums">
                          {formatFCFA(p.salePrice)}
                        </span>
                        <span className="text-slate-300">·</span>
                        <span
                          className={`font-semibold ${
                            isOut
                              ? 'text-red-600'
                              : isLow
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {isOut
                            ? 'Rupture de stock'
                            : isLow
                              ? `Stock bas (${p.stockQty} restant)`
                              : `${p.stockQty} en stock`}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setStockModalProduct(p);
                              setAdjType('in');
                              setAdjQty('1');
                              setAdjReason('');
                              setError('');
                            }}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold hover:bg-slate-200 whitespace-nowrap"
                          >
                            <ArrowUpDown className="w-4 h-4" />
                            Ajuster stock
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-100 whitespace-nowrap"
                          >
                            <Edit3 className="w-4 h-4" />
                            Modifier
                          </button>
                        </>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteProduct(p.id)}
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50"
                          aria-label="Supprimer ce produit"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Movements history (only shown in Mode avancé) */
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Produit</th>
                  <th className="py-3 px-4 font-semibold">Opération</th>
                  <th className="py-3 px-4 font-semibold text-right">Variation</th>
                  <th className="py-3 px-4 font-semibold text-right">Avant → Après</th>
                  <th className="py-3 px-4 font-semibold">Par</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Aucun mouvement enregistré.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTimeAbidjan(m.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-semibold text-slate-900">{m.productName}</td>
                      <td className="py-3 px-4 text-slate-600">{MOVEMENT_LABELS[m.type]}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-bold tabular-nums ${
                          m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {m.previousQty} → {m.newQty}
                      </td>
                      <td className="py-3 px-4 text-slate-600">{m.actorName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Simplified 3-Field Create / Edit Product Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900 flex items-center gap-2">
                <PackagePlus className="w-5 h-5 text-emerald-600" />
                {editing ? 'Modifier le produit' : 'Nouveau produit'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            {/* The 3 essential fields */}
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                  Nom du produit *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={140}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Riz Parfumé 25 kg"
                  className="w-full px-3.5 py-3 text-base border border-slate-300 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                    Prix de vente (F) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={salePrice}
                    onChange={(e) => setSalePrice(e.target.value)}
                    placeholder="Ex. 12000"
                    className="w-full px-3.5 py-3 text-base font-mono border border-slate-300 rounded-xl"
                  />
                </div>

                {!editing && (
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">
                      Quantité en stock *
                    </label>
                    <input
                      type="number"
                      min={shop.allowNegativeStock ? undefined : 0}
                      step="any"
                      value={stockQty}
                      onChange={(e) => setStockQty(e.target.value)}
                      className="w-full px-3.5 py-3 text-base font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                )}
              </div>

              {/* Optional advanced product details collapsed by default */}
              <div>
                <button
                  type="button"
                  onClick={() => setShowExtraFields((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
                >
                  {showExtraFields ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                  Plus de détails (prix d&apos;achat, alerte, unité...)
                </button>

                {showExtraFields && (
                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Prix d&apos;achat (F)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={purchasePrice}
                        onChange={(e) => setPurchasePrice(e.target.value)}
                        className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">
                        Alerte stock bas à
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={alertThreshold}
                        onChange={(e) => setAlertThreshold(e.target.value)}
                        className="w-full px-3 py-2 font-mono border border-slate-300 rounded-xl"
                      />
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Unité</label>
                      <select
                        value={unit}
                        onChange={(e) => setUnit(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                      >
                        {PRODUCT_UNITS.map((u) => (
                          <option key={u} value={u}>
                            {u}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-slate-700 mb-1">Catégorie</label>
                      <input
                        type="text"
                        maxLength={80}
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>

                    <div className="col-span-2">
                      <label className="block font-medium text-slate-700 mb-1">
                        Code / Référence
                      </label>
                      <input
                        type="text"
                        maxLength={60}
                        value={sku}
                        onChange={(e) => setSku(e.target.value)}
                        placeholder="Facultatif"
                        className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : 'Enregistrer'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockModalProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleAdjustSubmit}
            className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                Stock · {stockModalProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600">
              Actuellement en stock :{' '}
              <strong className="font-mono text-slate-900">
                {stockModalProduct.stockQty}
              </strong>
            </p>

            {error && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-sm">
              {(
                [
                  { id: 'in', label: 'Ajouter (+)' },
                  { id: 'out', label: 'Retirer (-)' },
                  { id: 'adjustment', label: 'Nouveau total' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdjType(t.id)}
                  className={`py-2 font-semibold rounded-lg ${
                    adjType === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                {adjType === 'adjustment' ? 'Combien en reste-t-il au total ?' : 'Quantité'}
              </label>
              <input
                type="number"
                step="any"
                min={adjType === 'adjustment' ? 0 : 0.01}
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="w-full px-3.5 py-3 text-base font-mono border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">
                Note (facultatif)
              </label>
              <input
                type="text"
                maxLength={240}
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Ex. Nouvel arrivage, casse..."
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-[#0B1B36] rounded-xl hover:bg-[#142D54] disabled:opacity-50"
              >
                {saving ? 'Enregistrement...' : 'Valider'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
