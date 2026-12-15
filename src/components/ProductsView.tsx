import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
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
  in: 'Entrée manuelle',
  out: 'Sortie manuelle',
  adjustment: 'Inventaire / Ajustement',
  sale: 'Vente caisse',
  sale_cancel: 'Retour annulation vente',
  purchase: 'Approvisionnement',
};

export function ProductsView({
  shop,
  member,
  products,
  movements,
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
  const [stockModalProduct, setStockModalProduct] = useState<Product | null>(null);

  // Product form states
  const [name, setName] = useState('');
  const [sku, setSku] = useState('');
  const [category, setCategory] = useState('Alimentation');
  const [unit, setUnit] = useState<string>('pièce');
  const [purchasePrice, setPurchasePrice] = useState<string>('0');
  const [salePrice, setSalePrice] = useState<string>('0');
  const [stockQty, setStockQty] = useState<string>('0');
  const [alertThreshold, setAlertThreshold] = useState<string>('5');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Stock adjustment states
  const [adjType, setAdjType] = useState<'in' | 'out' | 'adjustment'>('in');
  const [adjQty, setAdjQty] = useState<string>('1');
  const [adjReason, setAdjReason] = useState('');

  const canManage = member.role === 'owner' || member.permissions.canManageProducts;
  const canDelete = member.role === 'owner' || member.role === 'manager';

  const totalStockValue = useMemo(
    () =>
      products
        .filter((p) => p.isActive)
        .reduce((acc, p) => acc + Math.max(0, p.stockQty) * p.purchasePrice, 0),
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
        p.sku.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [products, search, stockFilter]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setSku('');
    setCategory('Alimentation');
    setUnit('pièce');
    setPurchasePrice('0');
    setSalePrice('0');
    setStockQty('0');
    setAlertThreshold('5');
    setError('');
    setShowForm(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setName(p.name);
    setSku(p.sku);
    setCategory(p.category);
    setUnit(p.unit);
    setPurchasePrice(String(p.purchasePrice));
    setSalePrice(String(p.salePrice));
    setStockQty(String(p.stockQty));
    setAlertThreshold(String(p.alertThreshold));
    setError('');
    setShowForm(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Le nom du produit est obligatoire.');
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
          purchasePrice: clampNonNegative(Number(purchasePrice)),
          salePrice: clampNonNegative(Number(salePrice)),
          alertThreshold: clampNonNegative(Number(alertThreshold)),
          isActive: editing.isActive,
        });
      } else {
        await onCreateProduct({
          name: name.trim(),
          sku: sku.trim(),
          category: category.trim() || 'Général',
          unit: unit.trim() || 'pièce',
          purchasePrice: clampNonNegative(Number(purchasePrice)),
          salePrice: clampNonNegative(Number(salePrice)),
          stockQty: Number(stockQty) || 0,
          alertThreshold: clampNonNegative(Number(alertThreshold)),
          isActive: true,
        });
      }
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockModalProduct) return;
    const rawQty = Number(adjQty);
    if (!Number.isFinite(rawQty) || rawQty === 0) {
      setError('Indiquez une quantité valide différente de 0.');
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
            ? `Inventaire physique (${rawQty} ${stockModalProduct.unit})`
            : MOVEMENT_LABELS[adjType]),
      });
      setStockModalProduct(null);
      setAdjReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ajustement refusé.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Valuation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="inline-flex p-1 bg-white border border-slate-200 rounded-lg">
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-4 py-2 text-xs font-semibold rounded-md ${
              tab === 'catalog' ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            Produits ({products.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('movements')}
            className={`px-4 py-2 text-xs font-semibold rounded-md inline-flex items-center gap-1.5 ${
              tab === 'movements' ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Mouvements ({movements.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-xs">
            <span className="text-slate-500 mr-2">Valeur du stock (achat) :</span>
            <span className="font-mono font-bold text-[#0B1B36] tabular-nums">
              {formatFCFA(totalStockValue)}
            </span>
          </div>
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
            >
              <Plus className="w-4 h-4" />
              Nouveau produit
            </button>
          )}
        </div>
      </div>

      {error && !showForm && !stockModalProduct && (
        <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
          {error}
        </div>
      )}

      {tab === 'catalog' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Rechercher nom, référence, catégorie..."
                className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="inline-flex p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Tous' },
                  { id: 'low', label: 'Stock faible' },
                  { id: 'out', label: 'Rupture' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStockFilter(f.id)}
                  className={`px-3 py-1 text-xs font-medium rounded-md ${
                    stockFilter === f.id
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Produit & Référence</th>
                  <th className="py-3 px-4 font-semibold">Catégorie</th>
                  <th className="py-3 px-4 font-semibold text-right">Prix achat</th>
                  <th className="py-3 px-4 font-semibold text-right">Prix vente</th>
                  <th className="py-3 px-4 font-semibold text-right">Stock actuel</th>
                  <th className="py-3 px-4 font-semibold text-right">Valeur (achat)</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500">
                      Aucun produit à afficher.
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((p) => {
                    const isOut = p.stockQty <= 0;
                    const isLow = p.stockQty > 0 && p.stockQty <= p.alertThreshold;
                    return (
                      <tr key={p.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-slate-900">{p.name}</p>
                          <p className="text-[11px] text-slate-500">
                            {p.sku || 'Sans réf.'} · Unité : {p.unit}
                          </p>
                        </td>
                        <td className="py-3 px-4 text-slate-600">{p.category}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                          {formatFCFA(p.purchasePrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-emerald-700">
                          {formatFCFA(p.salePrice)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              isOut
                                ? 'text-red-600'
                                : isLow
                                  ? 'text-amber-700'
                                  : 'text-slate-900'
                            }`}
                          >
                            {p.stockQty} {p.unit}
                          </span>
                          <span className="block text-[10px] text-slate-400">
                            {isOut ? 'Rupture' : isLow ? `Seuil ${p.alertThreshold}` : 'Normal'}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800">
                          {formatFCFA(Math.max(0, p.stockQty) * p.purchasePrice)}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap space-x-1.5">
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
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                              >
                                <ArrowUpDown className="w-3 h-3" />
                                Stock
                              </button>
                              <button
                                type="button"
                                onClick={() => openEdit(p)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100"
                              >
                                <Edit3 className="w-3 h-3" />
                                Modifier
                              </button>
                            </>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => onDeleteProduct(p.id)}
                              className="inline-flex items-center p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50"
                              aria-label="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Produit</th>
                  <th className="py-3 px-4 font-semibold">Type</th>
                  <th className="py-3 px-4 font-semibold text-right">Variation</th>
                  <th className="py-3 px-4 font-semibold text-right">Avant → Après</th>
                  <th className="py-3 px-4 font-semibold">Motif & Opérateur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Aucun mouvement de stock enregistré.
                    </td>
                  </tr>
                ) : (
                  movements.map((m) => (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTimeAbidjan(m.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900">{m.productName}</td>
                      <td className="py-3 px-4 text-slate-600">{MOVEMENT_LABELS[m.type]}</td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums ${
                          m.quantityDelta >= 0 ? 'text-emerald-700' : 'text-red-600'
                        }`}
                      >
                        {m.quantityDelta >= 0 ? `+${m.quantityDelta}` : m.quantityDelta}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {m.previousQty} → {m.newQty}
                      </td>
                      <td className="py-3 px-4 text-slate-600">
                        {m.reason} · <span className="text-slate-400">{m.actorName}</span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <form
            onSubmit={handleSaveProduct}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900 flex items-center gap-2">
                <PackagePlus className="w-4 h-4 text-emerald-600" />
                {editing ? 'Modifier le produit' : 'Nouveau produit'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3.5 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-medium text-slate-700 mb-1">Nom du produit *</label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex. Riz Parfumé Dinor 25 kg"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Référence / Code</label>
                <input
                  type="text"
                  maxLength={60}
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ex. RIZ-25"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Catégorie *</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="Alimentation, Boissons..."
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Unité *</label>
                <select
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  {PRODUCT_UNITS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Seuil d&apos;alerte</label>
                <input
                  type="number"
                  min={0}
                  value={alertThreshold}
                  onChange={(e) => setAlertThreshold(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Prix d&apos;achat (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">
                  Prix de vente (FCFA) *
                </label>
                <input
                  type="number"
                  min={0}
                  required
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>

              {!editing && (
                <div className="sm:col-span-2">
                  <label className="block font-medium text-slate-700 mb-1">
                    Quantité initiale en stock
                  </label>
                  <input
                    type="number"
                    min={shop.allowNegativeStock ? undefined : 0}
                    step="any"
                    value={stockQty}
                    onChange={(e) => setStockQty(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                  />
                </div>
              )}
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex justify-between text-xs">
              <span className="text-slate-600">Marge unitaire estimée</span>
              <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                {formatFCFA(
                  clampNonNegative(Number(salePrice)) - clampNonNegative(Number(purchasePrice)),
                )}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] rounded-lg hover:bg-[#142D54] disabled:opacity-50"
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
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Mouvement de stock · {stockModalProduct.name}
              </h3>
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-500">
              Stock actuel :{' '}
              <strong className="font-mono text-slate-900">
                {stockModalProduct.stockQty} {stockModalProduct.unit}
              </strong>
            </p>

            {error && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-lg text-xs">
              {(
                [
                  { id: 'in', label: 'Entrée (+)' },
                  { id: 'out', label: 'Sortie (-)' },
                  { id: 'adjustment', label: 'Nouveau total' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setAdjType(t.id)}
                  className={`py-1.5 font-medium rounded-md ${
                    adjType === t.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {adjType === 'adjustment'
                  ? `Quantité comptée en stock (${stockModalProduct.unit})`
                  : `Quantité (${stockModalProduct.unit})`}
              </label>
              <input
                type="number"
                step="any"
                min={adjType === 'adjustment' ? 0 : 0.01}
                required
                value={adjQty}
                onChange={(e) => setAdjQty(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Motif</label>
              <input
                type="text"
                maxLength={240}
                value={adjReason}
                onChange={(e) => setAdjReason(e.target.value)}
                placeholder="Ex. Casse, perte, inventaire de fin de mois..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setStockModalProduct(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] rounded-lg hover:bg-[#142D54] disabled:opacity-50"
              >
                {saving ? 'Validation...' : 'Valider le mouvement'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
