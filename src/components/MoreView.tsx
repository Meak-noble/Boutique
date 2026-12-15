import React, { useMemo } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronRight,
  LogOut,
  Package,
  Plus,
  Receipt,
  Settings,
  SlidersHorizontal,
  Store,
  Truck,
  Users,
} from 'lucide-react';
import {
  AppRoute,
  Customer,
  Expense,
  ROLE_LABELS,
  Sale,
  Shop,
  ShopMember,
  Supplier,
  UserShopRef,
} from '../types/mboutik';
import { dateKeyAbidjan, formatFCFA, todayDateStringAbidjan } from '../utils/format';
import { PWAInstallButton } from './PWAInstallButton';

interface MoreViewProps {
  shop: Shop;
  member: ShopMember;
  userShops: UserShopRef[];
  sales: Sale[];
  expenses: Expense[];
  customers: Customer[];
  suppliers: Supplier[];
  advancedMode: boolean;
  isDemoMode: boolean;
  onToggleAdvancedMode: (next: boolean) => void;
  onNavigate: (route: AppRoute, options?: { partnersTab?: 'customers' | 'suppliers' }) => void;
  onSwitchShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onExitDemo: () => void;
  onSignOut: () => void;
}

export function MoreView({
  shop,
  member,
  userShops,
  sales,
  expenses,
  customers,
  suppliers,
  advancedMode,
  isDemoMode,
  onToggleAdvancedMode,
  onNavigate,
  onSwitchShop,
  onCreateNewShop,
  onExitDemo,
  onSignOut,
}: MoreViewProps) {
  const today = todayDateStringAbidjan();

  const summary = useMemo(() => {
    const todaySales = sales.filter(
      (s) => s.status === 'completed' && dateKeyAbidjan(s.createdAt) === today,
    );
    const todayRevenue = todaySales.reduce((acc, s) => acc + s.totalAmount, 0);
    const todayCogs = todaySales.reduce((acc, s) => acc + s.totalCost, 0);
    const todayExpenses = expenses
      .filter((e) => e.expenseDate === today)
      .reduce((acc, e) => acc + e.amount, 0);
    const todayProfit = todayRevenue - todayCogs - todayExpenses;
    const customerDebt = customers.reduce((acc, c) => acc + c.creditBalance, 0);
    const supplierDebt = suppliers.reduce((acc, s) => acc + s.debtBalance, 0);

    return {
      todaySalesCount: todaySales.length,
      todayRevenue,
      todayProfit,
      customerDebt,
      supplierDebt,
    };
  }, [sales, expenses, customers, suppliers, today]);

  const canExpense = member.role === 'owner' || member.permissions.canManageExpenses;
  const canBuy = member.role === 'owner' || member.permissions.canManagePurchases;
  const canAccounting = member.role === 'owner' || member.permissions.canViewAccounting;
  const canSettings = member.role === 'owner' || member.permissions.canManageSettings;

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* 3 Big Numbers for Today */}
      <section className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
            <p className="text-sm font-medium text-slate-500">Ventes du jour</p>
            <p className="font-mono text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
              {formatFCFA(summary.todayRevenue)}
            </p>
            <p className="text-xs text-slate-500">
              {summary.todaySalesCount} vente{summary.todaySalesCount > 1 ? 's' : ''} aujourd&apos;hui
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5">
            <p className="text-sm font-medium text-slate-500">Bénéfice du jour</p>
            <p
              className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                summary.todayProfit >= 0 ? 'text-emerald-700' : 'text-red-600'
              }`}
            >
              {formatFCFA(summary.todayProfit)}
            </p>
            <p className="text-xs text-slate-500">Après coût et dépenses du jour</p>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('partners', { partnersTab: 'customers' })}
            className="text-left bg-white border border-slate-200 rounded-2xl p-5 space-y-1.5 hover:border-slate-300 transition-colors"
          >
            <p className="text-sm font-medium text-slate-500">
              Argent que les clients me doivent
            </p>
            <p
              className={`font-mono text-2xl sm:text-3xl font-bold tabular-nums ${
                summary.customerDebt > 0 ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {formatFCFA(summary.customerDebt)}
            </p>
            <p className="text-xs font-semibold text-[#0B1B36]">Voir qui me doit →</p>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-semibold text-[#0B1B36] hover:bg-slate-50"
        >
          <BarChart3 className="w-4 h-4" />
          Voir plus de chiffres
        </button>
      </section>

      {/* Everyday Actions */}
      <section className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
        {canExpense && (
          <button
            type="button"
            onClick={() => onNavigate('expenses')}
            className="w-full min-h-[60px] px-5 py-4 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B1B36] flex items-center justify-center shrink-0">
                <Receipt className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">Dépenses</p>
                <p className="text-sm text-slate-500">Loyer, courant, transport, salaires</p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
          </button>
        )}

        {canSettings && (
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="w-full min-h-[60px] px-5 py-4 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B1B36] flex items-center justify-center shrink-0">
                <Settings className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-bold text-slate-900">Boutique & Équipe</p>
                <p className="text-sm text-slate-500">
                  {shop.name} · Patron, gérant et caissiers
                </p>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
          </button>
        )}
      </section>

      {/* Mode avancé toggle */}
      <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-[#0B1B36] flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">Mode avancé</p>
              <p className="text-sm text-slate-500">
                Achats fournisseurs, comptabilité, exports et historique de stock
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={advancedMode}
            onClick={() => onToggleAdvancedMode(!advancedMode)}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              advancedMode ? 'bg-emerald-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow transition ${
                advancedMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {advancedMode && (
          <div className="border-t border-slate-100 divide-y divide-slate-100">
            {canBuy && (
              <button
                type="button"
                onClick={() => onNavigate('purchases')}
                className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Truck className="w-5 h-5 text-slate-600 shrink-0" />
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      Achats fournisseurs
                    </p>
                    <p className="text-sm text-slate-500">
                      Enregistrer une livraison et remplir le stock
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </button>
            )}

            {canBuy && (
              <button
                type="button"
                onClick={() => onNavigate('partners', { partnersTab: 'suppliers' })}
                className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Users className="w-5 h-5 text-slate-600 shrink-0" />
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      Fournisseurs & ce que je dois
                    </p>
                    <p className="text-sm text-slate-500">
                      {summary.supplierDebt > 0
                        ? `Vous devez ${formatFCFA(summary.supplierDebt)} au total`
                        : 'Aucune dette fournisseur'}
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </button>
            )}

            {canAccounting && (
              <button
                type="button"
                onClick={() => onNavigate('accounting')}
                className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <BookOpen className="w-5 h-5 text-slate-600 shrink-0" />
                  <div>
                    <p className="text-base font-semibold text-slate-900">
                      Comptabilité & exports PDF / Excel
                    </p>
                    <p className="text-sm text-slate-500">
                      Bilan complet et téléchargements
                    </p>
                  </div>
                </div>
                <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate('products')}
              className="w-full min-h-[56px] px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 text-left"
            >
              <div className="flex items-center gap-3.5">
                <Package className="w-5 h-5 text-slate-600 shrink-0" />
                <div>
                  <p className="text-base font-semibold text-slate-900">
                    Mouvements de stock
                  </p>
                  <p className="text-sm text-slate-500">
                    Historique des entrées et sorties dans « Stock »
                  </p>
                </div>
              </div>
              <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
            </button>
          </div>
        )}
      </section>

      {/* Shop switcher + PWA + Sign out */}
      {!isDemoMode && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Store className="w-4 h-4 text-[#0B1B36]" />
              <span>Mes boutiques</span>
            </div>
            <button
              type="button"
              onClick={onCreateNewShop}
              className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 hover:underline"
            >
              <Plus className="w-4 h-4" />
              Nouvelle boutique
            </button>
          </div>

          {userShops.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {userShops.map((ref) => (
                <button
                  key={ref.shopId}
                  type="button"
                  onClick={() => {
                    if (ref.shopId !== shop.id) onSwitchShop(ref.shopId);
                  }}
                  className={`min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left flex items-center justify-between text-sm ${
                    ref.shopId === shop.id
                      ? 'border-emerald-600 bg-emerald-50 font-bold text-emerald-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="truncate">{ref.shopName}</span>
                  <span className="text-xs text-slate-500 shrink-0 ml-2">
                    {ROLE_LABELS[ref.role]}
                  </span>
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <PWAInstallButton variant="outline" />
        <button
          type="button"
          onClick={isDemoMode ? onExitDemo : onSignOut}
          className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <LogOut className="w-4 h-4" />
          {isDemoMode ? 'Quitter la démo' : 'Se déconnecter'}
        </button>
      </div>
    </div>
  );
}
