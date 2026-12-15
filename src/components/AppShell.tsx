import React, { useState } from 'react';
import {
  BarChart3,
  BookOpen,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Plus,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingCart,
  Truck,
  Users,
  X,
} from 'lucide-react';
import {
  AppRoute,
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
  userShops: UserShopRef[];
  isDemoMode: boolean;
  onSwitchShop: (shopId: string) => void;
  onCreateNewShop: () => void;
  onResetDemo: () => void;
  onExitDemo: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

interface NavItem {
  id: AppRoute;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: (m: ShopMember) => boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Tableau de bord',
    shortLabel: 'Accueil',
    icon: LayoutDashboard,
    visible: () => true,
  },
  {
    id: 'pos',
    label: 'Caisse & Ventes',
    shortLabel: 'Caisse',
    icon: ShoppingCart,
    visible: (m) => m.role === 'owner' || m.permissions.canSell || m.permissions.canCancelSale,
  },
  {
    id: 'products',
    label: 'Produits & Stocks',
    shortLabel: 'Stocks',
    icon: Package,
    visible: () => true,
  },
  {
    id: 'purchases',
    label: 'Approvisionnements',
    shortLabel: 'Achats',
    icon: Truck,
    visible: (m) => m.role === 'owner' || m.permissions.canManagePurchases,
  },
  {
    id: 'expenses',
    label: 'Dépenses',
    shortLabel: 'Dépenses',
    icon: Receipt,
    visible: (m) => m.role === 'owner' || m.permissions.canManageExpenses,
  },
  {
    id: 'partners',
    label: 'Clients & Fournisseurs',
    shortLabel: 'Tiers',
    icon: Users,
    visible: (m) =>
      m.role === 'owner' ||
      m.permissions.canManageCustomers ||
      m.permissions.canManagePurchases ||
      m.permissions.canSell,
  },
  {
    id: 'accounting',
    label: 'Comptabilité & Rapports',
    shortLabel: 'Compta',
    icon: BookOpen,
    visible: (m) => m.role === 'owner' || m.permissions.canViewAccounting,
  },
  {
    id: 'settings',
    label: 'Paramètres & Équipe',
    shortLabel: 'Réglages',
    icon: Settings,
    visible: (m) => m.role === 'owner' || m.permissions.canManageSettings,
  },
];

export function AppShell({
  route,
  onNavigate,
  shop,
  member,
  userShops,
  isDemoMode,
  onSwitchShop,
  onCreateNewShop,
  onResetDemo,
  onExitDemo,
  onSignOut,
  children,
}: AppShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shopMenuOpen, setShopMenuOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((n) => n.visible(member));
  const currentTitle = visibleNav.find((n) => n.id === route)?.label || "M'Boutik";

  const logoSrc =
    shop.logoUrl || '/src/assets/images/mboutik_default_logo_1797345000196.jpg';

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar (Midnight Navy) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0B1B36] text-white border-r border-slate-800 no-print">
        {/* Brand & Shop Switcher */}
        <div className="p-4 border-b border-white/10">
          <div className="relative">
            <button
              type="button"
              onClick={() => setShopMenuOpen((v) => !v)}
              className="w-full flex items-center justify-between gap-2.5 p-2 rounded-lg hover:bg-white/10 transition-colors text-left"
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
                  className="w-9 h-9 rounded-lg object-cover shrink-0 bg-slate-800"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-white truncate">
                    {shop.name}
                  </p>
                  <p className="text-[11px] text-slate-300 truncate">
                    {ROLE_LABELS[member.role]} · FCFA
                  </p>
                </div>
              </div>
              <ChevronDown className="w-4 h-4 text-slate-300 shrink-0" />
            </button>

            {shopMenuOpen && !isDemoMode && (
              <div className="absolute left-0 right-0 mt-1.5 bg-white text-slate-900 rounded-xl border border-slate-200 shadow-lg py-1.5 z-50">
                <p className="px-3 py-1 text-[11px] font-semibold text-slate-400">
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
                    className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-50 ${
                      ref.shopId === shop.id ? 'font-semibold text-emerald-700' : 'text-slate-700'
                    }`}
                  >
                    <span className="truncate">{ref.shopName}</span>
                    <span className="text-[11px] text-slate-400 shrink-0 ml-2">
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
                    className="w-full text-left px-3 py-2 text-xs font-medium text-[#0B1B36] hover:bg-slate-50 flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Créer une autre boutique
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom User Profile & Sign Out */}
        <div className="p-3 border-t border-white/10 space-y-2">
          <div className="px-2 py-1">
            <p className="text-xs font-medium text-white truncate">{member.displayName}</p>
            <p className="text-[11px] text-slate-400 truncate">{member.email}</p>
          </div>
          {isDemoMode ? (
            <button
              type="button"
              onClick={onExitDemo}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg bg-white/10 text-xs font-medium text-white hover:bg-white/20 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Quitter la démo
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Déconnexion
            </button>
          )}
        </div>
      </aside>

      {/* Main Viewport */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0 pb-20 lg:pb-0">
        {/* Top Bar (Clean 3-Zone Header) */}
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-lg"
              aria-label="Ouvrir le menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="font-display text-base sm:text-lg font-bold text-slate-900 truncate">
              {currentTitle}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden sm:block">
              <PWAInstallButton variant="outline" compact />
            </div>
            {route !== 'pos' &&
              (member.role === 'owner' || member.permissions.canSell) && (
                <button
                  type="button"
                  onClick={() => onNavigate('pos')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingCart className="w-3.5 h-3.5" />
                  Nouvelle vente
                </button>
              )}
          </div>
        </header>

        {/* Demo Environment Banner (Strictly separated from real data) */}
        {isDemoMode && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs no-print">
            <div className="flex items-center gap-2 text-amber-900">
              <BarChart3 className="w-4 h-4 text-amber-700 shrink-0" />
              <span>
                <strong>Mode Démonstration</strong> · Données fictives isolées («{' '}
                {shop.name} »). Vos opérations ici ne modifient aucune donnée réelle.
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onResetDemo}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-amber-300 text-amber-900 font-medium hover:bg-amber-100 transition-colors whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" />
                Réinitialiser
              </button>
              <button
                type="button"
                onClick={onExitDemo}
                className="px-2.5 py-1 rounded-md bg-[#0B1B36] text-white font-medium hover:bg-[#142D54] transition-colors whitespace-nowrap"
              >
                Créer ma vraie boutique
              </button>
            </div>
          </div>
        )}

        {/* Main Content */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {children}
        </main>
      </div>

      {/* Mobile Bottom Navigation (<= 15% height, compact 5-item bar) */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-slate-200 grid grid-cols-5 h-16 no-print">
        {visibleNav.slice(0, 4).map((item) => {
          const Icon = item.icon;
          const active = route === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium ${
                active ? 'text-emerald-600' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-[64px]">{item.shortLabel}</span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-500"
        >
          <Menu className="w-5 h-5" />
          <span>Plus</span>
        </button>
      </nav>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex no-print">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-[#0B1B36] text-white flex flex-col h-full">
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={logoSrc}
                  alt={shop.name}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover"
                />
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold truncate">{shop.name}</p>
                  <p className="text-[11px] text-slate-300">{ROLE_LABELS[member.role]}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 p-3 space-y-1 overflow-y-auto">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      onNavigate(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active ? 'bg-emerald-600 text-white' : 'text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}

              {!isDemoMode && userShops.length > 0 && (
                <div className="pt-4 mt-4 border-t border-white/10 space-y-1">
                  <p className="px-3 text-[11px] font-semibold text-slate-400">
                    Changer de boutique
                  </p>
                  {userShops.map((ref) => (
                    <button
                      key={ref.shopId}
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        if (ref.shopId !== shop.id) onSwitchShop(ref.shopId);
                      }}
                      className={`w-full text-left px-3 py-2 rounded-lg text-xs ${
                        ref.shopId === shop.id
                          ? 'bg-white/15 text-emerald-300 font-semibold'
                          : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      {ref.shopName}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onCreateNewShop();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg text-xs text-emerald-400 hover:bg-white/10 flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Nouvelle boutique
                  </button>
                </div>
              )}
            </div>
            <div className="p-4 border-t border-white/10 space-y-2.5">
              <div className="flex justify-center">
                <PWAInstallButton variant="primary" />
              </div>
              <button
                type="button"
                onClick={isDemoMode ? onExitDemo : onSignOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-lg bg-white/10 text-xs font-semibold text-white"
              >
                <LogOut className="w-4 h-4" />
                {isDemoMode ? 'Quitter la démo' : 'Déconnexion'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
