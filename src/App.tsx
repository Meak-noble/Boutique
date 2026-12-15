import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AlertTriangle, LogOut, MailCheck, RefreshCw, RotateCcw } from 'lucide-react';
import { auth, logOut, resendVerificationEmail } from './lib/firebase';
import {
  acceptShopInvite,
  adjustStockTransaction,
  cancelSaleTransaction,
  createCustomer,
  createExpense,
  createProduct,
  createShop,
  createShopInvite,
  createSupplier,
  deleteExpense,
  deleteProduct,
  ensureUserProfile,
  executePurchaseTransaction,
  executeSaleTransaction,
  listPendingInvitesForEmail,
  listUserShopRefs,
  loadShopSnapshot,
  recordDebtPaymentTransaction,
  revokeShopInvite,
  setActiveShopId,
  ShopSnapshotData,
  updateCustomer,
  updateProduct,
  updateShopMember,
  updateShopProfile,
  updateSupplier,
} from './services/firestoreService';
import { createDemoSnapshot } from './services/demoData';
import {
  AppRoute,
  MemberPermissions,
  MemberRole,
  PaymentBreakdown,
  PaymentMethod,
  Product,
  Purchase,
  Sale,
  SaleLineItem,
  ShopInvite,
  UserProfile,
  UserShopRef,
} from './types/mboutik';
import {
  clampNonNegative,
  generateReceiptNumber,
  generateSafeId,
} from './utils/format';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthView } from './components/AuthView';
import { ShopOnboarding } from './components/ShopOnboarding';
import { AppShell } from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { PosView } from './components/PosView';
import { ProductsView } from './components/ProductsView';
import { PurchasesView } from './components/PurchasesView';
import { ExpensesView } from './components/ExpensesView';
import { PartnersView } from './components/PartnersView';
import { AccountingView } from './components/AccountingView';
import { SettingsView } from './components/SettingsView';
import { OfflineIndicator } from './components/OfflineIndicator';

function withTimeout<T>(promise: Promise<T>, ms = 15000): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(
        new Error(
          'Le serveur met trop de temps à répondre. Vérifiez votre connexion internet puis réessayez.',
        ),
      );
    }, ms);
    promise.then(
      (val) => {
        window.clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function extractReadableError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: string };
    if (parsed?.error) extracted = parsed.error;
  } catch {
    // Keep raw string
  }
  if (
    extracted.includes('Missing or insufficient permissions') ||
    extracted.includes('permission-denied')
  ) {
    return "Autorisation Firestore en attente d'actualisation. Cliquez sur « Réessayer » ou reconnectez-vous.";
  }
  if (extracted.includes('offline') || extracted.includes('unavailable')) {
    return 'Connexion au serveur impossible pour le moment. Vérifiez votre réseau et réessayez.';
  }
  return extracted || 'Une erreur est survenue lors du chargement de votre compte.';
}

function MainApp() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [userShops, setUserShops] = useState<UserShopRef[]>([]);
  const [pendingInvites, setPendingInvites] = useState<ShopInvite[]>([]);
  const [snapshot, setSnapshot] = useState<ShopSnapshotData | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [bootstrapError, setBootstrapError] = useState('');
  const [showCreateShopModal, setShowCreateShopModal] = useState(false);

  // Demo mode state (strictly isolated from Firestore real data)
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoSnapshot, setDemoSnapshot] = useState<ShopSnapshotData>(() =>
    createDemoSnapshot(),
  );

  const [route, setRoute] = useState<AppRoute>('dashboard');
  const [verificationSent, setVerificationSent] = useState(false);
  const [checkingVerification, setCheckingVerification] = useState(false);
  const [verificationNotice, setVerificationNotice] = useState('');
  const verifyingLockRef = useRef(false);

  const refreshActiveShop = useCallback(
    async (uid: string, shopId: string) => {
      setLoadingData(true);
      setBootstrapError('');
      try {
        const snap = await withTimeout(loadShopSnapshot(shopId, uid));
        setSnapshot(snap);
      } catch (err) {
        setBootstrapError(extractReadableError(err));
      } finally {
        setLoadingData(false);
      }
    },
    [],
  );

  const bootstrapUser = useCallback(
    async (user: User, forceTokenRefresh = false) => {
      if (!user.emailVerified) return;
      setLoadingData(true);
      setBootstrapError('');
      try {
        if (forceTokenRefresh) {
          await withTimeout(user.getIdToken(true));
        }

        const email = user.email || '';
        const fallbackName = user.displayName || email.split('@')[0] || 'Commerçant';

        let profile: UserProfile;
        try {
          profile = await withTimeout(ensureUserProfile(user.uid, email, fallbackName));
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          // If the user just verified their email, Firestore may still have the old JWT without email_verified=true.
          if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
            await withTimeout(user.getIdToken(true));
            profile = await withTimeout(ensureUserProfile(user.uid, email, fallbackName));
          } else {
            throw err;
          }
        }
        setUserProfile(profile);

        const [refs, invites] = await withTimeout(
          Promise.all([
            listUserShopRefs(user.uid),
            email ? listPendingInvitesForEmail(email).catch(() => []) : Promise.resolve([]),
          ]),
        );
        setUserShops(refs);
        setPendingInvites(invites);

        const targetShopId =
          refs.find((r) => r.shopId === profile.activeShopId)?.shopId ||
          refs[0]?.shopId;

        if (targetShopId) {
          const snap = await withTimeout(loadShopSnapshot(targetShopId, user.uid));
          setSnapshot(snap);
        } else {
          setSnapshot(null);
        }
      } catch (err) {
        setBootstrapError(extractReadableError(err));
      } finally {
        setLoadingData(false);
      }
    },
    [],
  );

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setFirebaseUser(u);
      setAuthReady(true);
      setBootstrapError('');
      if (u && u.emailVerified) {
        setIsDemoMode(false);
        setVerificationNotice('');
        await bootstrapUser(u);
      } else {
        setUserProfile(null);
        setUserShops([]);
        setPendingInvites([]);
        setSnapshot(null);
        setLoadingData(false);
      }
    });
    return unsub;
  }, [bootstrapUser]);

  const checkEmailVerification = useCallback(
    async (silent = false) => {
      const current = auth.currentUser;
      if (!current || verifyingLockRef.current) return;
      verifyingLockRef.current = true;
      if (!silent) {
        setCheckingVerification(true);
        setVerificationNotice('');
      }
      try {
        await current.reload();
        const refreshed = auth.currentUser;
        if (refreshed?.emailVerified) {
          await refreshed.getIdToken(true);
          setFirebaseUser(refreshed);
          setVerificationNotice('');
          await bootstrapUser(refreshed, true);
        } else if (!silent) {
          setVerificationNotice(
            "Votre adresse e-mail n'est pas encore confirmée. Ouvrez le lien reçu dans votre boîte mail (vérifiez aussi les spams), puis cliquez à nouveau.",
          );
        }
      } catch (err) {
        if (!silent) {
          setVerificationNotice(extractReadableError(err));
        }
      } finally {
        verifyingLockRef.current = false;
        if (!silent) {
          setCheckingVerification(false);
        }
      }
    },
    [bootstrapUser],
  );

  // Auto-check email verification when the user returns to this tab or after clicking the link
  useEffect(() => {
    if (!firebaseUser || firebaseUser.emailVerified || isDemoMode) return;
    const onFocus = () => {
      void checkEmailVerification(true);
    };
    window.addEventListener('focus', onFocus);
    const interval = window.setInterval(() => {
      void checkEmailVerification(true);
    }, 4500);
    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(interval);
    };
  }, [firebaseUser, isDemoMode, checkEmailVerification]);

  // Active dataset (either isolated Demo or authenticated Firestore Shop)
  const activeData = isDemoMode ? demoSnapshot : snapshot;

  // Loading gate
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#0B1B36] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Initialisation de M&apos;Boutik...</p>
        </div>
      </div>
    );
  }

  // Unauthenticated view (unless Demo Mode active)
  if (!firebaseUser && !isDemoMode) {
    return (
      <AuthView
        onEnterDemo={() => {
          setDemoSnapshot(createDemoSnapshot());
          setIsDemoMode(true);
          setRoute('dashboard');
        }}
      />
    );
  }

  // Email verification gate for newly registered email/password accounts
  if (firebaseUser && !firebaseUser.emailVerified && !isDemoMode) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <MailCheck className="w-6 h-6 shrink-0" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Vérifiez votre adresse e-mail
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            Pour sécuriser votre boutique, confirmez votre adresse{' '}
            <strong>{firebaseUser.email}</strong> via le lien envoyé dans votre boîte de
            réception (vérifiez également vos courriers indésirables).
          </p>
          {verificationSent && (
            <p className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
              Un nouvel e-mail de vérification a été envoyé.
            </p>
          )}
          {verificationNotice && (
            <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg p-2.5 leading-relaxed">
              {verificationNotice}
            </p>
          )}
          <div className="flex flex-col gap-2">
            <button
              type="button"
              disabled={checkingVerification}
              onClick={() => void checkEmailVerification(false)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54] disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${checkingVerification ? 'animate-spin' : ''}`} />
              {checkingVerification ? 'Vérification...' : "J'ai vérifié, continuer"}
            </button>
            <button
              type="button"
              onClick={async () => {
                setVerificationNotice('');
                try {
                  await resendVerificationEmail();
                  setVerificationSent(true);
                } catch (err) {
                  setVerificationNotice(extractReadableError(err));
                }
              }}
              className="w-full py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Renvoyer l&apos;e-mail de vérification
            </button>
            <button
              type="button"
              onClick={() => logOut()}
              className="w-full py-2 text-xs text-slate-500 hover:text-slate-900"
            >
              Se déconnecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Error recovery gate (never trap the user on an infinite loading spinner)
  if (!isDemoMode && !loadingData && (bootstrapError || (!userProfile && !activeData))) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2.5 text-red-600">
            <AlertTriangle className="w-6 h-6 shrink-0" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              Impossible de charger votre compte
            </h2>
          </div>
          <p className="text-xs text-slate-600 leading-relaxed">
            {bootstrapError || 'La session n’a pas pu être initialisée correctement.'}
          </p>
          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                const target = auth.currentUser || firebaseUser;
                if (target) void bootstrapUser(target, true);
              }}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réessayer
            </button>
            <button
              type="button"
              onClick={() => logOut()}
              className="w-full inline-flex items-center justify-center gap-2 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              Se déconnecter
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Shop onboarding (when authenticated user has no shop yet or requested a new one)
  if (!isDemoMode && userProfile && (!snapshot || showCreateShopModal)) {
    return (
      <ShopOnboarding
        user={userProfile}
        pendingInvites={pendingInvites}
        canCancel={Boolean(snapshot)}
        onCancel={() => setShowCreateShopModal(false)}
        onSignOut={() => logOut()}
        onCreateShop={async (input) => {
          const shopId = await createShop({
            ownerUid: userProfile.uid,
            ownerEmail: userProfile.email,
            ownerName: userProfile.displayName,
            ...input,
          });
          const refs = await listUserShopRefs(userProfile.uid);
          setUserShops(refs);
          setUserProfile((prev) => (prev ? { ...prev, activeShopId: shopId } : prev));
          setShowCreateShopModal(false);
          await refreshActiveShop(userProfile.uid, shopId);
        }}
        onAcceptInvite={async (invite) => {
          await acceptShopInvite(invite, userProfile);
          const [refs, invites] = await Promise.all([
            listUserShopRefs(userProfile.uid),
            listPendingInvitesForEmail(userProfile.email).catch(() => []),
          ]);
          setUserShops(refs);
          setPendingInvites(invites);
          setUserProfile((prev) => (prev ? { ...prev, activeShopId: invite.shopId } : prev));
          setShowCreateShopModal(false);
          await refreshActiveShop(userProfile.uid, invite.shopId);
        }}
      />
    );
  }

  if (loadingData || !activeData) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center space-y-2">
          <div className="w-8 h-8 border-2 border-[#0B1B36] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs text-slate-500">Chargement de votre boutique...</p>
        </div>
      </div>
    );
  }

  const { shop, member, members, invites, products, stockMovements, customers, suppliers, sales, purchases, expenses, debtPayments, auditLogs } =
    activeData;
  const actor = { uid: member.uid, name: member.displayName };

  // Handlers supporting both real Firestore and isolated Demo Mode
  const reloadShop = async () => {
    if (!isDemoMode && firebaseUser) {
      await refreshActiveShop(firebaseUser.uid, shop.id);
    }
  };

  return (
    <AppShell
      route={route}
      onNavigate={setRoute}
      shop={shop}
      member={member}
      userShops={userShops}
      isDemoMode={isDemoMode}
      onSwitchShop={async (shopId) => {
        if (!firebaseUser) return;
        await setActiveShopId(firebaseUser.uid, shopId);
        await refreshActiveShop(firebaseUser.uid, shopId);
        setRoute('dashboard');
      }}
      onCreateNewShop={() => setShowCreateShopModal(true)}
      onResetDemo={() => setDemoSnapshot(createDemoSnapshot())}
      onExitDemo={() => setIsDemoMode(false)}
      onSignOut={() => logOut()}
    >
      {route === 'dashboard' && (
        <DashboardView
          member={member}
          products={products}
          sales={sales}
          expenses={expenses}
          customers={customers}
          suppliers={suppliers}
          onNavigate={setRoute}
        />
      )}

      {route === 'pos' && (
        <PosView
          shop={shop}
          member={member}
          products={products}
          customers={customers}
          sales={sales}
          onExecuteSale={async (payload) => {
            if (!isDemoMode) {
              const sale = await executeSaleTransaction({
                shopId: shop.id,
                ...payload,
                allowNegativeStock:
                  shop.allowNegativeStock ||
                  member.role === 'owner' ||
                  member.permissions.allowNegativeStockSale,
                actor,
              });
              await reloadShop();
              return sale;
            }
            // Demo mode atomic simulation
            const existing = demoSnapshot.sales.find(
              (s) => s.idempotencyKey === payload.idempotencyKey,
            );
            if (existing) return existing;

            const now = new Date().toISOString();
            const saleItems: SaleLineItem[] = [];
            let subtotal = 0;
            let totalCost = 0;
            const nextProducts = [...demoSnapshot.products];
            const newMovs = [...demoSnapshot.stockMovements];

            for (const it of payload.items) {
              const idx = nextProducts.findIndex((p) => p.id === it.productId);
              if (idx === -1) throw new Error('Produit introuvable.');
              const prod = nextProducts[idx];
              const nextQty = prod.stockQty - it.qty;
              if (nextQty < 0 && !shop.allowNegativeStock) {
                throw new Error(`Stock insuffisant pour ${prod.name}.`);
              }
              const lineTotal = Math.round(it.qty * it.unitSalePrice);
              const lineCost = Math.round(it.qty * prod.purchasePrice);
              subtotal += lineTotal;
              totalCost += lineCost;
              saleItems.push({
                productId: prod.id,
                productName: prod.name,
                unit: prod.unit,
                qty: it.qty,
                unitPurchasePrice: prod.purchasePrice,
                unitSalePrice: it.unitSalePrice,
                lineTotal,
                lineCost,
              });
              nextProducts[idx] = { ...prod, stockQty: nextQty, updatedAt: now };
              newMovs.unshift({
                id: generateSafeId('mov'),
                productId: prod.id,
                productName: prod.name,
                type: 'sale',
                quantityDelta: -it.qty,
                previousQty: prod.stockQty,
                newQty: nextQty,
                unitCost: prod.purchasePrice,
                reason: 'Vente caisse (Démo)',
                referenceId: payload.idempotencyKey,
                actorUid: actor.uid,
                actorName: actor.name,
                createdAt: now,
              });
            }

            const totalAmount = Math.max(0, subtotal - payload.discountAmount);
            const paid = Math.min(
              totalAmount,
              payload.paymentBreakdown.especes +
                payload.paymentBreakdown.orangeMoney +
                payload.paymentBreakdown.mtnMomo +
                payload.paymentBreakdown.wave,
            );
            const creditAmount = Math.max(0, totalAmount - paid);
            const sale: Sale = {
              id: payload.idempotencyKey,
              receiptNumber: generateReceiptNumber('TK-D'),
              idempotencyKey: payload.idempotencyKey,
              customerId: payload.customerId,
              customerName: payload.customerName,
              items: saleItems,
              subtotal,
              discountAmount: payload.discountAmount,
              totalAmount,
              totalCost,
              amountPaid: paid,
              amountTendered: Math.max(paid, payload.amountTendered),
              changeGiven: Math.max(0, payload.amountTendered - totalAmount),
              creditAmount,
              saleType: creditAmount > 0 ? 'credit' : 'cash',
              paymentMethod: payload.paymentMethod,
              paymentBreakdown: payload.paymentBreakdown,
              status: 'completed',
              cashierUid: actor.uid,
              cashierName: actor.name,
              createdAt: now,
            };

            const nextCustomers = demoSnapshot.customers.map((c) =>
              c.id === payload.customerId
                ? {
                    ...c,
                    creditBalance: c.creditBalance + creditAmount,
                    totalSpent: c.totalSpent + totalAmount,
                  }
                : c,
            );

            setDemoSnapshot((prev) => ({
              ...prev,
              products: nextProducts,
              stockMovements: newMovs,
              customers: nextCustomers,
              sales: [sale, ...prev.sales],
            }));
            return sale;
          }}
          onCancelSale={async (saleId, reason) => {
            if (!isDemoMode) {
              await cancelSaleTransaction({ shopId: shop.id, saleId, reason, actor });
              await reloadShop();
              return;
            }
            const target = demoSnapshot.sales.find((s) => s.id === saleId);
            if (!target || target.status === 'cancelled') return;
            const now = new Date().toISOString();
            const nextProds = demoSnapshot.products.map((p) => {
              const sold = target.items.find((i) => i.productId === p.id);
              return sold ? { ...p, stockQty: p.stockQty + sold.qty, updatedAt: now } : p;
            });
            const nextCusts = demoSnapshot.customers.map((c) =>
              c.id === target.customerId
                ? {
                    ...c,
                    creditBalance: Math.max(0, c.creditBalance - target.creditAmount),
                    totalSpent: Math.max(0, c.totalSpent - target.totalAmount),
                  }
                : c,
            );
            setDemoSnapshot((prev) => ({
              ...prev,
              products: nextProds,
              customers: nextCusts,
              sales: prev.sales.map((s) =>
                s.id === saleId
                  ? {
                      ...s,
                      status: 'cancelled',
                      cancelledAt: now,
                      cancelledByUid: actor.uid,
                      cancelReason: reason,
                    }
                  : s,
              ),
              auditLogs: [
                {
                  id: generateSafeId('log'),
                  action: 'ANNULATION_VENTE',
                  targetType: 'sale',
                  targetId: saleId,
                  summary: `Annulation ${target.receiptNumber} — ${reason}`,
                  actorUid: actor.uid,
                  actorName: actor.name,
                  createdAt: now,
                },
                ...prev.auditLogs,
              ],
            }));
          }}
        />
      )}

      {route === 'products' && (
        <ProductsView
          shop={shop}
          member={member}
          products={products}
          movements={stockMovements}
          onCreateProduct={async (input) => {
            if (!isDemoMode) {
              await createProduct(shop.id, actor, input);
              await reloadShop();
              return;
            }
            const now = new Date().toISOString();
            const newProd: Product = {
              id: generateSafeId('prd'),
              ...input,
              createdAt: now,
              updatedAt: now,
            };
            setDemoSnapshot((prev) => ({
              ...prev,
              products: [newProd, ...prev.products],
            }));
          }}
          onUpdateProduct={async (productId, updates) => {
            if (!isDemoMode) {
              await updateProduct(shop.id, productId, updates);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              products: prev.products.map((p) =>
                p.id === productId ? { ...p, ...updates, updatedAt: new Date().toISOString() } : p,
              ),
            }));
          }}
          onDeleteProduct={async (productId) => {
            if (!isDemoMode) {
              await deleteProduct(shop.id, productId);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              products: prev.products.filter((p) => p.id !== productId),
            }));
          }}
          onAdjustStock={async (params) => {
            if (!isDemoMode) {
              await adjustStockTransaction({
                shopId: shop.id,
                ...params,
                allowNegative: shop.allowNegativeStock,
                actor,
              });
              await reloadShop();
              return;
            }
            const target = demoSnapshot.products.find((p) => p.id === params.productId);
            if (!target) return;
            const nextQty = target.stockQty + params.quantityDelta;
            if (nextQty < 0 && !shop.allowNegativeStock) {
              throw new Error(`Stock insuffisant pour ${target.name}.`);
            }
            const now = new Date().toISOString();
            setDemoSnapshot((prev) => ({
              ...prev,
              products: prev.products.map((p) =>
                p.id === params.productId ? { ...p, stockQty: nextQty, updatedAt: now } : p,
              ),
              stockMovements: [
                {
                  id: generateSafeId('mov'),
                  productId: target.id,
                  productName: target.name,
                  type: params.type,
                  quantityDelta: params.quantityDelta,
                  previousQty: target.stockQty,
                  newQty: nextQty,
                  unitCost: target.purchasePrice,
                  reason: params.reason,
                  referenceId: target.id,
                  actorUid: actor.uid,
                  actorName: actor.name,
                  createdAt: now,
                },
                ...prev.stockMovements,
              ],
            }));
          }}
        />
      )}

      {route === 'purchases' && (
        <PurchasesView
          products={products}
          suppliers={suppliers}
          purchases={purchases}
          onExecutePurchase={async (params) => {
            if (!isDemoMode) {
              await executePurchaseTransaction({ shopId: shop.id, ...params, actor });
              await reloadShop();
              return;
            }
            const now = new Date().toISOString();
            const subtotal = params.items.reduce((a, b) => a + b.lineTotal, 0);
            const totalAmount = subtotal + params.extraFees;
            const debtAmount = Math.max(0, totalAmount - params.amountPaid);
            const purchase: Purchase = {
              id: generateSafeId('ach'),
              referenceNumber: generateReceiptNumber('AP-D'),
              supplierId: params.supplierId,
              supplierName: params.supplierName,
              items: params.items,
              subtotal,
              extraFees: params.extraFees,
              totalAmount,
              amountPaid: params.amountPaid,
              debtAmount,
              paymentStatus:
                debtAmount === 0 ? 'paid' : params.amountPaid > 0 ? 'partial' : 'unpaid',
              paymentMethod: params.paymentMethod,
              notes: params.notes,
              actorUid: actor.uid,
              actorName: actor.name,
              createdAt: now,
            };
            setDemoSnapshot((prev) => ({
              ...prev,
              products: prev.products.map((p) => {
                const it = params.items.find((x) => x.productId === p.id);
                return it
                  ? { ...p, stockQty: p.stockQty + it.qty, purchasePrice: it.unitCost, updatedAt: now }
                  : p;
              }),
              suppliers: prev.suppliers.map((s) =>
                s.id === params.supplierId
                  ? {
                      ...s,
                      debtBalance: s.debtBalance + debtAmount,
                      totalPurchased: s.totalPurchased + totalAmount,
                    }
                  : s,
              ),
              purchases: [purchase, ...prev.purchases],
            }));
          }}
        />
      )}

      {route === 'expenses' && (
        <ExpensesView
          shop={shop}
          member={member}
          expenses={expenses}
          onCreateExpense={async (input) => {
            if (!isDemoMode) {
              await createExpense(shop.id, actor, input);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              expenses: [
                {
                  id: generateSafeId('dep'),
                  ...input,
                  actorUid: actor.uid,
                  actorName: actor.name,
                  createdAt: new Date().toISOString(),
                },
                ...prev.expenses,
              ],
            }));
          }}
          onDeleteExpense={async (expenseId) => {
            if (!isDemoMode) {
              await deleteExpense(shop.id, expenseId);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              expenses: prev.expenses.filter((e) => e.id !== expenseId),
            }));
          }}
        />
      )}

      {route === 'partners' && (
        <PartnersView
          member={member}
          customers={customers}
          suppliers={suppliers}
          sales={sales}
          purchases={purchases}
          debtPayments={debtPayments}
          onCreateCustomer={async (input) => {
            if (!isDemoMode) {
              await createCustomer(shop.id, input);
              await reloadShop();
              return;
            }
            const now = new Date().toISOString();
            setDemoSnapshot((prev) => ({
              ...prev,
              customers: [
                { id: generateSafeId('cli'), ...input, creditBalance: 0, totalSpent: 0, createdAt: now, updatedAt: now },
                ...prev.customers,
              ],
            }));
          }}
          onUpdateCustomer={async (id, input) => {
            if (!isDemoMode) {
              await updateCustomer(shop.id, id, input);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              customers: prev.customers.map((c) => (c.id === id ? { ...c, ...input } : c)),
            }));
          }}
          onCreateSupplier={async (input) => {
            if (!isDemoMode) {
              await createSupplier(shop.id, input);
              await reloadShop();
              return;
            }
            const now = new Date().toISOString();
            setDemoSnapshot((prev) => ({
              ...prev,
              suppliers: [
                { id: generateSafeId('frn'), ...input, debtBalance: 0, totalPurchased: 0, createdAt: now, updatedAt: now },
                ...prev.suppliers,
              ],
            }));
          }}
          onUpdateSupplier={async (id, input) => {
            if (!isDemoMode) {
              await updateSupplier(shop.id, id, input);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...input } : s)),
            }));
          }}
          onRecordDebtPayment={async (params) => {
            if (!isDemoMode) {
              await recordDebtPaymentTransaction({ shopId: shop.id, ...params, actor });
              await reloadShop();
              return;
            }
            const now = new Date().toISOString();
            const amt = clampNonNegative(params.amount);
            if (params.partyType === 'customer') {
              const target = demoSnapshot.customers.find((c) => c.id === params.partyId);
              if (!target) return;
              const paid = Math.min(target.creditBalance, amt);
              setDemoSnapshot((prev) => ({
                ...prev,
                customers: prev.customers.map((c) =>
                  c.id === target.id ? { ...c, creditBalance: c.creditBalance - paid } : c,
                ),
                debtPayments: [
                  {
                    id: generateSafeId('pay'),
                    partyType: 'customer',
                    partyId: target.id,
                    partyName: target.name,
                    amount: paid,
                    paymentMethod: params.paymentMethod,
                    note: params.note,
                    actorUid: actor.uid,
                    actorName: actor.name,
                    createdAt: now,
                  },
                  ...prev.debtPayments,
                ],
              }));
            } else {
              const target = demoSnapshot.suppliers.find((s) => s.id === params.partyId);
              if (!target) return;
              const paid = Math.min(target.debtBalance, amt);
              setDemoSnapshot((prev) => ({
                ...prev,
                suppliers: prev.suppliers.map((s) =>
                  s.id === target.id ? { ...s, debtBalance: s.debtBalance - paid } : s,
                ),
                debtPayments: [
                  {
                    id: generateSafeId('pay'),
                    partyType: 'supplier',
                    partyId: target.id,
                    partyName: target.name,
                    amount: paid,
                    paymentMethod: params.paymentMethod,
                    note: params.note,
                    actorUid: actor.uid,
                    actorName: actor.name,
                    createdAt: now,
                  },
                  ...prev.debtPayments,
                ],
              }));
            }
          }}
        />
      )}

      {route === 'accounting' && (
        <AccountingView
          shop={shop}
          products={products}
          sales={sales}
          purchases={purchases}
          expenses={expenses}
          customers={customers}
          suppliers={suppliers}
          debtPayments={debtPayments}
        />
      )}

      {route === 'settings' && (
        <SettingsView
          shop={shop}
          member={member}
          members={members}
          invites={invites}
          auditLogs={auditLogs}
          isDemoMode={isDemoMode}
          onUpdateShop={async (updates) => {
            if (!isDemoMode) {
              await updateShopProfile(shop.id, updates);
              await reloadShop();
              return;
            }
            setDemoSnapshot((prev) => ({
              ...prev,
              shop: { ...prev.shop, ...updates, updatedAt: new Date().toISOString() },
            }));
          }}
          onCreateInvite={async (params: {
            email: string;
            displayName: string;
            role: Exclude<MemberRole, 'owner'>;
            permissions: MemberPermissions;
          }) => {
            if (isDemoMode) return;
            await createShopInvite({
              shopId: shop.id,
              shopName: shop.name,
              invitedByUid: member.uid,
              ...params,
            });
            await reloadShop();
          }}
          onRevokeInvite={async (inviteId) => {
            if (isDemoMode) return;
            await revokeShopInvite(inviteId);
            await reloadShop();
          }}
          onUpdateMember={async (memberUid, updates) => {
            if (isDemoMode) return;
            await updateShopMember(shop.id, memberUid, updates);
            await reloadShop();
          }}
        />
      )}
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApp />
      <OfflineIndicator />
    </ErrorBoundary>
  );
}
