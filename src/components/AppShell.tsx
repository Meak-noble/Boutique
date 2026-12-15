import React, { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  ChevronDown,
  Grid2x2,
  LogOut,
  Package,
  Plus,
  RotateCcw,
  ShoppingCart,
  Users,
} from 'lucide-react';
import {
  AppRoute,
  Product,
  ROLE_LABELS,
  Shop,
  ShopMember,
  UserShopRef,
} from '../types/mboutik';
import { PWAInstallButton } from './PWAInstallButton';

interface AppShellProps {
  route: AppRoute;
  onNavigate: (route: AppRoute) => void;
  shop: Shop;
  member: ShopMember;
  products: Product[];
  userShops: UserShopRef[];
  isDemoMode: boolean;
  onSwitchShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onResetDemo: () => void;
  onExitDemo: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

type PrimaryTabId = 'pos' | 'products' | 'partners' | 'more';

interface PrimaryNavItem {
  id: PrimaryTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PRIMARY_TABS: PrimaryNavItem[] = [
  { id: 'pos', label: 'Vendre', icon: ShoppingCart },
  { id: 'products', label: 'Stock', icon: Package },
  { id: 'partners', label: 'Clients', icon: Users },
  { id: 'more', label: 'Plus', icon: Grid2x2 },
];

const ROUTE_TITLES: Record<AppRoute, string> = {
  pos: 'Vendre',
  products: 'Stock',
  partners: 'Clients',
  more: 'Plus',
  dashboard: 'Chiffres en détail',
  expenses: 'Dépenses',
  purchases: 'Achats fournisseurs',
  accounting: 'Comptabilité & Exports',
  settings: 'Boutique & Équipe',
};

function isUnderMore(route: AppRoute): boolean {
  return (
    route === 'more' ||
    route === 'dashboard' ||
    route === 'expenses' ||
    route === 'purchases' ||
    route === 'accounting' ||
    route === 'settings'
  );
}

export function AppShell({
  route,
  onNavigate,
  shop,
  member,
  products,
  userShops,
  isDemoMode,
  onSwitchShop,
  onCreateNewShop,
  onResetDemo,
  onExitDemo,
  onSignOut,
  children,
}: AppShellProps) {
  const [shopMenuOpen, setShopMenuOpen] = useState(false);

  const lowStockCount = products.filter(
    (p) => p.isActive && p.stockQty <= p.alertThreshold,
  ).length;

  const activePrimary: PrimaryTabId = isUnderMore(route)
    ? 'more'
    : (route as PrimaryTabId);

  const isSubRoute =
    route !== 'pos' &&
    route !== 'products' &&
    route !== 'partners' &&
    route !== 'more';

  const logoSrc =
    shop.logoUrl || '/src/assets/images/mboutik_default_logo_1797345000196.jpg';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (Midnight Navy — 4 Primary Tabs Only) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1B36] text-white border-r border-slate-800 no-print">
        {/* Brand & Shop Switcher */}
        <div className="p-4 border-b border-white/10">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShopMenuOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2.5 p-2 rounded-xl hover:bg-white/10 transition-colors text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={logoSrc}
                  alt={shop.name}
                  referrerPolicy="no-referrer"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).src =
                      '/src/assets/images/mboutik_default_logo_1797345000196.jpg';
                  }}
                  className="w-10 h-10 rounded-xl object-cover shrink-0 bg-slate-800"
                />
                <div className="min-w-0">
                  <p className="font-display text-base font-bold text-white truncate">
                    {shop.name}
                  </p>
                  <p className="text-xs text-slate-300 truncate">
                    {ROLE_LABELS[member.role]} · FCFA
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
            </button>

            {shopMenuOpen && !isDemoMode && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-lg py-1.5 z-50">
                <p className="px-3 py-1 text-xs font-semibold text-slate-400">
                  Mes boutiques
                </p>
                {userShops.map((ref) => (
                  <button
                    key={ref.shopId}
                    type="button"
                    onClick={() => {
                      setShopMenuOpen(false);
                      if (ref.shopId !== shop.id) onSwitchShop(ref.shopId);
                    }}
                    className={`w-full text-left px-3 py-2.5 text-sm flex items-center justify-between hover:bg-slate-50 ${
                      ref.shopId === shop.id ? 'font-semibold text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    <span className="truncate">{ref.shopName}</span>
                    <span className="text-xs text-slate-400 shrink-0 ml-2">
                      {ROLE_LABELS[ref.role]}
                    </span>
                  </button>
                ))}
                <div className="border-t border-slate-100 mt-1 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setShopMenuOpen(false);
                      onCreateNewShop();
                    }}
                    className="w-full text-left px-3 py-2.5 text-sm font-medium text-[#0B1B36] hover:bg-slate-50 flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    Nouvelle boutique
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 4 Primary Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1.5">
          {PRIMARY_TABS.map((item) => {
            const Icon = item.icon;
            const active = activePrimary === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full min-h-[48px] flex items-center justify-between px-3.5 py-3 rounded-xl text-base font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.id === 'products' && lowStockCount > 0 && (
                  <span
                    className={`font-mono text-xs font-bold tabular-nums ${
                      active ? 'text-white' : 'text-amber-300'
                    }`}
                  >
                    {lowStockCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="px-2 py-1">
            <p className="text-sm font-medium text-white truncate">{member.displayName}</p>
            <p className="text-xs text-slate-400 truncate">{member.email}</p>
          </div>
          {isDemoMode ? (
            <button
              type="button"
              onClick={onExitDemo}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 text-sm font-medium text-white hover:bg-white/20 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Quitter la démo
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[44px] flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Déconnexion
            </button>
          )}
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar (Clean 3-Zone Header, <= 56px) */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            {isSubRoute ? (
              <button
                type="button"
                onClick={() => onNavigate('more')}
                className="min-h-[44px] -ml-2 px-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#0B1B36] hover:bg-slate-100 rounded-lg whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
                Plus
              </button>
            ) : (
              <img
                src={logoSrc}
                alt={shop.name}
                referrerPolicy="no-referrer"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src =
                    '/src/assets/images/mboutik_default_logo_1797345000196.jpg';
                }}
                className="lg:hidden w-8 h-8 rounded-lg object-cover shrink-0 bg-slate-100"
              />
            )}
            <h1 className="font-display text-lg font-bold text-slate-900 truncate">
              {ROUTE_TITLES[route] || "M'Boutik"}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="hidden sm:inline text-sm text-slate-500 truncate max-w-[180px]">
              {shop.name}
            </span>
            <div className="hidden sm:block">
              <PWAInstallButton variant="outline" compact />
            </div>
            {route !== 'pos' && (
              <button
                type="button"
                onClick={() => onNavigate('pos')}
                className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
              >
                <ShoppingCart className="w-4 h-4" />
                Vendre
              </button>
            )}
          </div>
        </header>

        {/* Demo Environment Banner */}
        {isDemoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-sm no-print">
            <div className="flex items-center gap-2 text-amber-900">
              <BarChart3 className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Mode démo</strong> · Boutique d&apos;essai « {shop.name} »
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-amber-900 text-xs font-semibold hover:bg-amber-100 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={onExitDemo}
                className="px-3 py-1.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54] whitespace-nowrap"
              >
                Créer ma boutique
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (Strictly 4 tabs, compact 64px height) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-4 h-16 no-print">
        {PRIMARY_TABS.map((item) => {
          const Icon = item.icon;
          const active = activePrimary === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`relative flex flex-col items-center justify-center gap-1 text-xs font-semibold whitespace-nowrap ${
                active ? 'text-emerald-600' : 'text-slate-500'
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" />
                {item.id === 'products' && lowStockCount > 0 && (
                  <span className="absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-white font-mono text-[10px] font-bold flex items-center justify-center">
                    {lowStockCount}
                  </span>
                )}
              </div>
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
