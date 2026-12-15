import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  AuditLog,
  Customer,
  DebtPayment,
  DEFAULT_EXPENSE_CATEGORIES,
  DEFAULT_PERMISSIONS_BY_ROLE,
  DirectPaymentMethod,
  Expense,
  MemberPermissions,
  MemberRole,
  PaymentBreakdown,
  PaymentMethod,
  Product,
  Purchase,
  PurchaseLineItem,
  Sale,
  SaleLineItem,
  Shop,
  ShopInvite,
  ShopMember,
  StockMovement,
  StockMovementType,
  Supplier,
  UserProfile,
  UserShopRef,
} from '../types/mboutik';
import {
  clampNonNegative,
  generateReceiptNumber,
  generateSafeId,
  sanitizeStr,
  toIsoString,
} from '../utils/format';

export interface ShopSnapshotData {
  shop: Shop;
  member: ShopMember;
  members: ShopMember[];
  invites: ShopInvite[];
  products: Product[];
  stockMovements: StockMovement[];
  customers: Customer[];
  suppliers: Supplier[];
  sales: Sale[];
  purchases: Purchase[];
  expenses: Expense[];
  debtPayments: DebtPayment[];
  auditLogs: AuditLog[];
}

export async function ensureUserProfile(
  uid: string,
  email: string,
  displayName: string,
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const ref = doc(db, 'users', uid);
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: data.uid,
        email: data.email,
        displayName: data.displayName,
        activeShopId: data.activeShopId || undefined,
        createdAt: toIsoString(data.createdAt),
        updatedAt: toIsoString(data.updatedAt),
      };
    }
    const safeName = sanitizeStr(displayName || email.split('@')[0] || 'Commerçant', 100);
    const safeEmail = sanitizeStr(email, 200);
    await setDoc(ref, {
      uid,
      email: safeEmail,
      displayName: safeName,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      uid,
      email: safeEmail,
      displayName: safeName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setActiveShopId(uid: string, shopId: string): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      activeShopId: sanitizeStr(shopId, 128),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listUserShopRefs(uid: string): Promise<UserShopRef[]> {
  const path = `users/${uid}/shopRefs`;
  try {
    const q = query(collection(db, 'users', uid, 'shopRefs'), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        shopId: data.shopId,
        shopName: data.shopName,
        role: data.role as MemberRole,
        createdAt: toIsoString(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createShop(params: {
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  name: string;
  activity: string;
  phone: string;
  address: string;
  logoUrl?: string;
}): Promise<string> {
  const shopId = generateSafeId('shop');
  const path = `shops/${shopId}`;
  try {
    const batch = writeBatch(db);
    const shopRef = doc(db, 'shops', shopId);
    const memberRef = doc(db, 'shops', shopId, 'members', params.ownerUid);
    const userShopRef = doc(db, 'users', params.ownerUid, 'shopRefs', shopId);
    const userRef = doc(db, 'users', params.ownerUid);

    const safeName = sanitizeStr(params.name, 120);
    batch.set(shopRef, {
      name: safeName,
      activity: sanitizeStr(params.activity, 120),
      phone: sanitizeStr(params.phone, 40),
      address: sanitizeStr(params.address, 240),
      logoUrl: sanitizeStr(params.logoUrl ?? '', 500),
      currency: 'XOF',
      timezone: 'Africa/Abidjan',
      language: 'fr',
      planTier: 'gratuit',
      allowNegativeStock: false,
      ownerUid: params.ownerUid,
      expenseCategories: DEFAULT_EXPENSE_CATEGORIES,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(memberRef, {
      uid: params.ownerUid,
      email: sanitizeStr(params.ownerEmail, 200),
      displayName: sanitizeStr(params.ownerName, 100),
      role: 'owner',
      status: 'active',
      permissions: DEFAULT_PERMISSIONS_BY_ROLE.owner,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(userShopRef, {
      shopId,
      shopName: safeName,
      role: 'owner',
      createdAt: serverTimestamp(),
    });

    batch.update(userRef, {
      activeShopId: shopId,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return shopId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateShopProfile(
  shopId: string,
  updates: {
    name: string;
    activity: string;
    phone: string;
    address: string;
    logoUrl: string;
    allowNegativeStock: boolean;
    expenseCategories: string[];
  },
): Promise<void> {
  const path = `shops/${shopId}`;
  try {
    const cats = updates.expenseCategories
      .map((c) => sanitizeStr(c, 60))
      .filter(Boolean)
      .slice(0, 20);
    await updateDoc(doc(db, 'shops', shopId), {
      name: sanitizeStr(updates.name, 120),
      activity: sanitizeStr(updates.activity, 120),
      phone: sanitizeStr(updates.phone, 40),
      address: sanitizeStr(updates.address, 240),
      logoUrl: sanitizeStr(updates.logoUrl, 500),
      allowNegativeStock: Boolean(updates.allowNegativeStock),
      expenseCategories: cats.length ? cats : DEFAULT_EXPENSE_CATEGORIES,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function listPendingInvitesForEmail(email: string): Promise<ShopInvite[]> {
  const path = 'invites';
  const normalized = email.trim();
  if (!normalized) return [];
  try {
    const q = query(
      collection(db, 'invites'),
      where('email', '==', normalized),
      limit(25),
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          shopId: data.shopId,
          shopName: data.shopName,
          email: data.email,
          displayName: data.displayName,
          role: data.role,
          permissions: data.permissions,
          invitedByUid: data.invitedByUid,
          status: data.status,
          createdAt: toIsoString(data.createdAt),
        } as ShopInvite;
      })
      .filter((inv) => inv.status === 'pending');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createShopInvite(params: {
  shopId: string;
  shopName: string;
  email: string;
  displayName: string;
  role: Exclude<MemberRole, 'owner'>;
  permissions: MemberPermissions;
  invitedByUid: string;
}): Promise<ShopInvite> {
  const inviteId = generateSafeId('inv');
  const path = `invites/${inviteId}`;
  try {
    const cleanEmail = sanitizeStr(params.email.toLowerCase(), 200);
    const cleanName = sanitizeStr(params.displayName, 100);
    const cleanShopName = sanitizeStr(params.shopName, 120);
    await setDoc(doc(db, 'invites', inviteId), {
      shopId: params.shopId,
      shopName: cleanShopName,
      email: cleanEmail,
      displayName: cleanName,
      role: params.role,
      permissions: params.permissions,
      invitedByUid: params.invitedByUid,
      status: 'pending',
      createdAt: serverTimestamp(),
    });
    return {
      id: inviteId,
      shopId: params.shopId,
      shopName: cleanShopName,
      email: cleanEmail,
      displayName: cleanName,
      role: params.role,
      permissions: params.permissions,
      invitedByUid: params.invitedByUid,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function acceptShopInvite(
  invite: ShopInvite,
  user: { uid: string; email: string; displayName: string },
): Promise<void> {
  const path = `invites/${invite.id}`;
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'shops', invite.shopId, 'members', user.uid), {
      uid: user.uid,
      email: sanitizeStr(user.email, 200),
      displayName: sanitizeStr(user.displayName || invite.displayName, 100),
      role: invite.role,
      status: 'active',
      inviteId: invite.id,
      permissions: invite.permissions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', user.uid, 'shopRefs', invite.shopId), {
      shopId: invite.shopId,
      shopName: invite.shopName,
      role: invite.role,
      createdAt: serverTimestamp(),
    });
    batch.update(doc(db, 'invites', invite.id), {
      status: 'accepted',
    });
    batch.update(doc(db, 'users', user.uid), {
      activeShopId: invite.shopId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeShopInvite(inviteId: string): Promise<void> {
  const path = `invites/${inviteId}`;
  try {
    await updateDoc(doc(db, 'invites', inviteId), { status: 'revoked' });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateShopMember(
  shopId: string,
  memberUid: string,
  updates: {
    displayName: string;
    role: Exclude<MemberRole, 'owner'>;
    status: 'active' | 'disabled';
    permissions: MemberPermissions;
  },
): Promise<void> {
  const path = `shops/${shopId}/members/${memberUid}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'members', memberUid), {
      displayName: sanitizeStr(updates.displayName, 100),
      role: updates.role,
      status: updates.status,
      permissions: updates.permissions,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadShopSnapshot(
  shopId: string,
  currentUid: string,
): Promise<ShopSnapshotData> {
  try {
    const shopSnap = await getDoc(doc(db, 'shops', shopId));
    if (!shopSnap.exists()) {
      throw new Error('Boutique introuvable.');
    }
    const sd = shopSnap.data();
    const shop: Shop = {
      id: shopSnap.id,
      name: sd.name,
      activity: sd.activity,
      phone: sd.phone || '',
      address: sd.address || '',
      logoUrl: sd.logoUrl || '',
      currency: 'XOF',
      timezone: 'Africa/Abidjan',
      language: 'fr',
      planTier: sd.planTier || 'gratuit',
      allowNegativeStock: Boolean(sd.allowNegativeStock),
      ownerUid: sd.ownerUid,
      expenseCategories: Array.isArray(sd.expenseCategories)
        ? sd.expenseCategories
        : DEFAULT_EXPENSE_CATEGORIES,
      createdAt: toIsoString(sd.createdAt),
      updatedAt: toIsoString(sd.updatedAt),
    };

    const memberSnap = await getDoc(doc(db, 'shops', shopId, 'members', currentUid));
    if (!memberSnap.exists()) {
      throw new Error("Vous n'avez pas accès à cette boutique.");
    }
    const md = memberSnap.data();
    const member: ShopMember = {
      uid: md.uid,
      email: md.email,
      displayName: md.displayName,
      role: md.role,
      status: md.status,
      inviteId: md.inviteId,
      permissions: md.permissions,
      createdAt: toIsoString(md.createdAt),
      updatedAt: toIsoString(md.updatedAt),
    };

    const isOwnerOrMgr = member.role === 'owner' || member.role === 'manager';

    const [
      productsSnap,
      movementsSnap,
      customersSnap,
      suppliersSnap,
      salesSnap,
      purchasesSnap,
      expensesSnap,
      paymentsSnap,
      membersSnap,
      invitesSnap,
      auditSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'shops', shopId, 'products'), orderBy('name'), limit(300))),
      getDocs(
        query(
          collection(db, 'shops', shopId, 'stockMovements'),
          orderBy('createdAt', 'desc'),
          limit(200),
        ),
      ),
      getDocs(query(collection(db, 'shops', shopId, 'customers'), orderBy('name'), limit(200))),
      getDocs(query(collection(db, 'shops', shopId, 'suppliers'), orderBy('name'), limit(200))),
      getDocs(
        query(collection(db, 'shops', shopId, 'sales'), orderBy('createdAt', 'desc'), limit(300)),
      ),
      getDocs(
        query(collection(db, 'shops', shopId, 'purchases'), orderBy('createdAt', 'desc'), limit(200)),
      ),
      getDocs(
        query(collection(db, 'shops', shopId, 'expenses'), orderBy('createdAt', 'desc'), limit(200)),
      ),
      getDocs(
        query(
          collection(db, 'shops', shopId, 'debtPayments'),
          orderBy('createdAt', 'desc'),
          limit(200),
        ),
      ),
      isOwnerOrMgr
        ? getDocs(query(collection(db, 'shops', shopId, 'members'), limit(50)))
        : Promise.resolve(null),
      member.role === 'owner'
        ? getDocs(
            query(
              collection(db, 'invites'),
              where('invitedByUid', '==', currentUid),
              limit(50),
            ),
          )
        : Promise.resolve(null),
      isOwnerOrMgr
        ? getDocs(
            query(
              collection(db, 'shops', shopId, 'auditLogs'),
              orderBy('createdAt', 'desc'),
              limit(100),
            ),
          )
        : Promise.resolve(null),
    ]);

    return {
      shop,
      member,
      members: membersSnap
        ? membersSnap.docs.map((d) => {
            const x = d.data();
            return {
              uid: x.uid,
              email: x.email,
              displayName: x.displayName,
              role: x.role,
              status: x.status,
              inviteId: x.inviteId,
              permissions: x.permissions,
              createdAt: toIsoString(x.createdAt),
              updatedAt: toIsoString(x.updatedAt),
            };
          })
        : [member],
      invites: invitesSnap
        ? invitesSnap.docs
            .map((d) => {
              const x = d.data();
              return {
                id: d.id,
                shopId: x.shopId,
                shopName: x.shopName,
                email: x.email,
                displayName: x.displayName,
                role: x.role,
                permissions: x.permissions,
                invitedByUid: x.invitedByUid,
                status: x.status,
                createdAt: toIsoString(x.createdAt),
              };
            })
            .filter((inv) => inv.shopId === shopId)
        : [],
      products: productsSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: x.name,
          sku: x.sku || '',
          category: x.category,
          unit: x.unit,
          purchasePrice: Number(x.purchasePrice || 0),
          salePrice: Number(x.salePrice || 0),
          stockQty: Number(x.stockQty || 0),
          alertThreshold: Number(x.alertThreshold || 0),
          isActive: Boolean(x.isActive),
          createdAt: toIsoString(x.createdAt),
          updatedAt: toIsoString(x.updatedAt),
        };
      }),
      stockMovements: movementsSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          productId: x.productId,
          productName: x.productName,
          type: x.type,
          quantityDelta: Number(x.quantityDelta || 0),
          previousQty: Number(x.previousQty || 0),
          newQty: Number(x.newQty || 0),
          unitCost: Number(x.unitCost || 0),
          reason: x.reason || '',
          referenceId: x.referenceId || '',
          actorUid: x.actorUid,
          actorName: x.actorName,
          createdAt: toIsoString(x.createdAt),
        };
      }),
      customers: customersSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: x.name,
          phone: x.phone || '',
          address: x.address || '',
          notes: x.notes || '',
          creditBalance: Number(x.creditBalance || 0),
          totalSpent: Number(x.totalSpent || 0),
          createdAt: toIsoString(x.createdAt),
          updatedAt: toIsoString(x.updatedAt),
        };
      }),
      suppliers: suppliersSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          name: x.name,
          phone: x.phone || '',
          address: x.address || '',
          notes: x.notes || '',
          debtBalance: Number(x.debtBalance || 0),
          totalPurchased: Number(x.totalPurchased || 0),
          createdAt: toIsoString(x.createdAt),
          updatedAt: toIsoString(x.updatedAt),
        };
      }),
      sales: salesSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          receiptNumber: x.receiptNumber,
          idempotencyKey: x.idempotencyKey,
          customerId: x.customerId || '',
          customerName: x.customerName || 'Client comptoir',
          items: x.items || [],
          subtotal: Number(x.subtotal || 0),
          discountAmount: Number(x.discountAmount || 0),
          totalAmount: Number(x.totalAmount || 0),
          totalCost: Number(x.totalCost || 0),
          amountPaid: Number(x.amountPaid || 0),
          amountTendered: Number(x.amountTendered || 0),
          changeGiven: Number(x.changeGiven || 0),
          creditAmount: Number(x.creditAmount || 0),
          saleType: x.saleType,
          paymentMethod: x.paymentMethod,
          paymentBreakdown: x.paymentBreakdown,
          status: x.status,
          cashierUid: x.cashierUid,
          cashierName: x.cashierName,
          cancelledAt: x.cancelledAt,
          cancelledByUid: x.cancelledByUid,
          cancelReason: x.cancelReason,
          createdAt: toIsoString(x.createdAt),
        };
      }),
      purchases: purchasesSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          referenceNumber: x.referenceNumber,
          supplierId: x.supplierId || '',
          supplierName: x.supplierName,
          items: x.items || [],
          subtotal: Number(x.subtotal || 0),
          extraFees: Number(x.extraFees || 0),
          totalAmount: Number(x.totalAmount || 0),
          amountPaid: Number(x.amountPaid || 0),
          debtAmount: Number(x.debtAmount || 0),
          paymentStatus: x.paymentStatus,
          paymentMethod: x.paymentMethod,
          notes: x.notes || '',
          actorUid: x.actorUid,
          actorName: x.actorName,
          createdAt: toIsoString(x.createdAt),
        };
      }),
      expenses: expensesSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          category: x.category,
          description: x.description,
          amount: Number(x.amount || 0),
          expenseDate: x.expenseDate,
          paymentMethod: x.paymentMethod,
          receiptRef: x.receiptRef || '',
          actorUid: x.actorUid,
          actorName: x.actorName,
          createdAt: toIsoString(x.createdAt),
        };
      }),
      debtPayments: paymentsSnap.docs.map((d) => {
        const x = d.data();
        return {
          id: d.id,
          partyType: x.partyType,
          partyId: x.partyId,
          partyName: x.partyName,
          amount: Number(x.amount || 0),
          paymentMethod: x.paymentMethod,
          note: x.note || '',
          actorUid: x.actorUid,
          actorName: x.actorName,
          createdAt: toIsoString(x.createdAt),
        };
      }),
      auditLogs: auditSnap
        ? auditSnap.docs.map((d) => {
            const x = d.data();
            return {
              id: d.id,
              action: x.action,
              targetType: x.targetType,
              targetId: x.targetId || '',
              summary: x.summary,
              actorUid: x.actorUid,
              actorName: x.actorName,
              createdAt: toIsoString(x.createdAt),
            };
          })
        : [],
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `shops/${shopId}`);
  }
}

export async function createProduct(
  shopId: string,
  actor: { uid: string; name: string },
  input: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
): Promise<Product> {
  const productId = generateSafeId('prd');
  const path = `shops/${shopId}/products/${productId}`;
  try {
    const batch = writeBatch(db);
    const prodRef = doc(db, 'shops', shopId, 'products', productId);
    const initialQty = Number(input.stockQty) || 0;
    const purchasePrice = clampNonNegative(input.purchasePrice);
    const payload = {
      name: sanitizeStr(input.name, 140),
      sku: sanitizeStr(input.sku, 60),
      category: sanitizeStr(input.category || 'Général', 80),
      unit: sanitizeStr(input.unit || 'pièce', 40),
      purchasePrice,
      salePrice: clampNonNegative(input.salePrice),
      stockQty: initialQty,
      alertThreshold: clampNonNegative(input.alertThreshold),
      isActive: Boolean(input.isActive),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(prodRef, payload);

    if (initialQty !== 0) {
      const movId = generateSafeId('mov');
      batch.set(doc(db, 'shops', shopId, 'stockMovements', movId), {
        productId,
        productName: payload.name,
        type: 'in',
        quantityDelta: initialQty,
        previousQty: 0,
        newQty: initialQty,
        unitCost: purchasePrice,
        reason: 'Stock initial à la création du produit',
        referenceId: productId,
        actorUid: actor.uid,
        actorName: sanitizeStr(actor.name, 100),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    const now = new Date().toISOString();
    return { id: productId, ...payload, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  shopId: string,
  productId: string,
  updates: Partial<
    Pick<
      Product,
      'name' | 'sku' | 'category' | 'unit' | 'purchasePrice' | 'salePrice' | 'alertThreshold' | 'isActive'
    >
  >,
): Promise<void> {
  const path = `shops/${shopId}/products/${productId}`;
  try {
    const patch: Record<string, unknown> = { updatedAt: serverTimestamp() };
    if (updates.name !== undefined) patch.name = sanitizeStr(updates.name, 140);
    if (updates.sku !== undefined) patch.sku = sanitizeStr(updates.sku, 60);
    if (updates.category !== undefined) patch.category = sanitizeStr(updates.category, 80);
    if (updates.unit !== undefined) patch.unit = sanitizeStr(updates.unit, 40);
    if (updates.purchasePrice !== undefined)
      patch.purchasePrice = clampNonNegative(updates.purchasePrice);
    if (updates.salePrice !== undefined) patch.salePrice = clampNonNegative(updates.salePrice);
    if (updates.alertThreshold !== undefined)
      patch.alertThreshold = clampNonNegative(updates.alertThreshold);
    if (updates.isActive !== undefined) patch.isActive = Boolean(updates.isActive);
    await updateDoc(doc(db, 'shops', shopId, 'products', productId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(shopId: string, productId: string): Promise<void> {
  const path = `shops/${shopId}/products/${productId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adjustStockTransaction(params: {
  shopId: string;
  productId: string;
  type: Extract<StockMovementType, 'in' | 'out' | 'adjustment'>;
  quantityDelta: number;
  reason: string;
  allowNegative: boolean;
  actor: { uid: string; name: string };
}): Promise<void> {
  const path = `shops/${params.shopId}/products/${params.productId}`;
  try {
    await runTransaction(db, async (tx) => {
      const prodRef = doc(db, 'shops', params.shopId, 'products', params.productId);
      const snap = await tx.get(prodRef);
      if (!snap.exists()) throw new Error('Produit introuvable.');
      const prod = snap.data();
      const prev = Number(prod.stockQty || 0);
      const next = prev + params.quantityDelta;
      if (next < 0 && !params.allowNegative) {
        throw new Error(
          `Stock insuffisant pour ${prod.name} (disponible : ${prev} ${prod.unit}).`,
        );
      }

      const movId = generateSafeId('mov');
      tx.update(prodRef, { stockQty: next, updatedAt: serverTimestamp() });
      tx.set(doc(db, 'shops', params.shopId, 'stockMovements', movId), {
        productId: params.productId,
        productName: sanitizeStr(prod.name, 140),
        type: params.type,
        quantityDelta: params.quantityDelta,
        previousQty: prev,
        newQty: next,
        unitCost: Number(prod.purchasePrice || 0),
        reason: sanitizeStr(params.reason || 'Ajustement manuel', 240),
        referenceId: movId,
        actorUid: params.actor.uid,
        actorName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('Stock insuffisant')) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function executeSaleTransaction(params: {
  shopId: string;
  idempotencyKey: string;
  customerId: string;
  customerName: string;
  items: { productId: string; qty: number; unitSalePrice: number }[];
  discountAmount: number;
  saleType: 'cash' | 'credit';
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  amountTendered: number;
  allowNegativeStock: boolean;
  actor: { uid: string; name: string };
}): Promise<Sale> {
  if (!params.items.length || params.items.length > 50) {
    throw new Error('Le panier doit contenir entre 1 et 50 articles.');
  }

  const saleId = params.idempotencyKey;
  const path = `shops/${params.shopId}/sales/${saleId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'shops', params.shopId, 'sales', saleId);
      const existingSale = await tx.get(saleRef);
      if (existingSale.exists()) {
        const d = existingSale.data();
        return {
          id: existingSale.id,
          receiptNumber: d.receiptNumber,
          idempotencyKey: d.idempotencyKey,
          customerId: d.customerId,
          customerName: d.customerName,
          items: d.items,
          subtotal: d.subtotal,
          discountAmount: d.discountAmount,
          totalAmount: d.totalAmount,
          totalCost: d.totalCost,
          amountPaid: d.amountPaid,
          amountTendered: d.amountTendered,
          changeGiven: d.changeGiven,
          creditAmount: d.creditAmount,
          saleType: d.saleType,
          paymentMethod: d.paymentMethod,
          paymentBreakdown: d.paymentBreakdown,
          status: d.status,
          cashierUid: d.cashierUid,
          cashierName: d.cashierName,
          createdAt: toIsoString(d.createdAt),
        };
      }

      // Read all product docs first
      const productSnaps = await Promise.all(
        params.items.map((item) =>
          tx.get(doc(db, 'shops', params.shopId, 'products', item.productId)),
        ),
      );

      let customerSnap = null;
      if (params.customerId) {
        customerSnap = await tx.get(
          doc(db, 'shops', params.shopId, 'customers', params.customerId),
        );
        if (!customerSnap.exists()) {
          throw new Error('Client sélectionné introuvable.');
        }
      }

      const saleItems: SaleLineItem[] = [];
      let subtotal = 0;
      let totalCost = 0;
      const stockUpdates: {
        ref: ReturnType<typeof doc>;
        name: string;
        prevQty: number;
        newQty: number;
        delta: number;
        unitCost: number;
      }[] = [];

      for (let i = 0; i < params.items.length; i++) {
        const reqItem = params.items[i];
        const snap = productSnaps[i];
        if (!snap.exists()) {
          throw new Error(`Produit introuvable (${reqItem.productId}).`);
        }
        const prod = snap.data();
        const qty = Number(reqItem.qty);
        if (!Number.isFinite(qty) || qty <= 0) {
          throw new Error(`Quantité invalide pour ${prod.name}.`);
        }
        const prevQty = Number(prod.stockQty || 0);
        const newQty = prevQty - qty;
        if (newQty < 0 && !params.allowNegativeStock) {
          throw new Error(
            `Stock insuffisant pour ${prod.name} (disponible : ${prevQty} ${prod.unit}).`,
          );
        }

        const unitSalePrice = clampNonNegative(reqItem.unitSalePrice);
        const unitPurchasePrice = clampNonNegative(prod.purchasePrice);
        const lineTotal = Math.round(unitSalePrice * qty);
        const lineCost = Math.round(unitPurchasePrice * qty);

        subtotal += lineTotal;
        totalCost += lineCost;

        saleItems.push({
          productId: snap.id,
          productName: sanitizeStr(prod.name, 140),
          unit: sanitizeStr(prod.unit, 40),
          qty,
          unitPurchasePrice,
          unitSalePrice,
          lineTotal,
          lineCost,
        });

        stockUpdates.push({
          ref: snap.ref,
          name: sanitizeStr(prod.name, 140),
          prevQty,
          newQty,
          delta: -qty,
          unitCost: unitPurchasePrice,
        });
      }

      const discountAmount = Math.min(clampNonNegative(params.discountAmount), subtotal);
      const totalAmount = Math.max(0, subtotal - discountAmount);

      const pbSum =
        clampNonNegative(params.paymentBreakdown.especes) +
        clampNonNegative(params.paymentBreakdown.orangeMoney) +
        clampNonNegative(params.paymentBreakdown.mtnMomo) +
        clampNonNegative(params.paymentBreakdown.wave);

      const amountPaid = Math.min(totalAmount, pbSum);
      const creditAmount = Math.max(0, totalAmount - amountPaid);

      if (creditAmount > 0 && !params.customerId) {
        throw new Error('Veuillez sélectionner un client pour enregistrer une vente à crédit.');
      }

      const amountTendered = Math.max(amountPaid, clampNonNegative(params.amountTendered));
      const changeGiven = Math.max(0, amountTendered - totalAmount);
      const receiptNumber = generateReceiptNumber('TK');

      const salePayload = {
        receiptNumber,
        idempotencyKey: sanitizeStr(params.idempotencyKey, 128),
        customerId: sanitizeStr(params.customerId, 128),
        customerName: sanitizeStr(params.customerName || 'Client comptoir', 120),
        items: saleItems,
        subtotal,
        discountAmount,
        totalAmount,
        totalCost,
        amountPaid,
        amountTendered,
        changeGiven,
        creditAmount,
        saleType: creditAmount > 0 ? ('credit' as const) : ('cash' as const),
        paymentMethod: params.paymentMethod,
        paymentBreakdown: {
          especes: clampNonNegative(params.paymentBreakdown.especes),
          orangeMoney: clampNonNegative(params.paymentBreakdown.orangeMoney),
          mtnMomo: clampNonNegative(params.paymentBreakdown.mtnMomo),
          wave: clampNonNegative(params.paymentBreakdown.wave),
        },
        status: 'completed' as const,
        cashierUid: params.actor.uid,
        cashierName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      };

      // Writes
      tx.set(saleRef, salePayload);

      for (const upd of stockUpdates) {
        tx.update(upd.ref, {
          stockQty: upd.newQty,
          updatedAt: serverTimestamp(),
        });
        const movId = generateSafeId('mov');
        tx.set(doc(db, 'shops', params.shopId, 'stockMovements', movId), {
          productId: upd.ref.id,
          productName: upd.name,
          type: 'sale',
          quantityDelta: upd.delta,
          previousQty: upd.prevQty,
          newQty: upd.newQty,
          unitCost: upd.unitCost,
          reason: `Vente ${receiptNumber}`,
          referenceId: saleId,
          actorUid: params.actor.uid,
          actorName: sanitizeStr(params.actor.name, 100),
          createdAt: serverTimestamp(),
        });
      }

      if (customerSnap && customerSnap.exists()) {
        const c = customerSnap.data();
        tx.update(customerSnap.ref, {
          creditBalance: Number(c.creditBalance || 0) + creditAmount,
          totalSpent: Number(c.totalSpent || 0) + totalAmount,
          updatedAt: serverTimestamp(),
        });
      }

      if (creditAmount > 0 || discountAmount > 0) {
        const logId = generateSafeId('log');
        tx.set(doc(db, 'shops', params.shopId, 'auditLogs', logId), {
          action: creditAmount > 0 ? 'VENTE_CREDIT' : 'VENTE_REMISE',
          targetType: 'sale',
          targetId: saleId,
          summary: `Ticket ${receiptNumber} (${totalAmount} FCFA, remise ${discountAmount} FCFA, crédit ${creditAmount} FCFA)`,
          actorUid: params.actor.uid,
          actorName: sanitizeStr(params.actor.name, 100),
          createdAt: serverTimestamp(),
        });
      }

      return {
        id: saleId,
        ...salePayload,
        createdAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Stock insuffisant') ||
        error.message.includes('client') ||
        error.message.includes('panier') ||
        error.message.includes('Quantité'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelSaleTransaction(params: {
  shopId: string;
  saleId: string;
  reason: string;
  actor: { uid: string; name: string };
}): Promise<void> {
  const path = `shops/${params.shopId}/sales/${params.saleId}`;
  try {
    await runTransaction(db, async (tx) => {
      const saleRef = doc(db, 'shops', params.shopId, 'sales', params.saleId);
      const saleSnap = await tx.get(saleRef);
      if (!saleSnap.exists()) throw new Error('Vente introuvable.');
      const sale = saleSnap.data();
      if (sale.status === 'cancelled') {
        throw new Error('Cette vente est déjà annulée.');
      }

      const items: SaleLineItem[] = sale.items || [];
      const prodSnaps = await Promise.all(
        items.map((it) => tx.get(doc(db, 'shops', params.shopId, 'products', it.productId))),
      );

      let customerSnap = null;
      if (sale.customerId) {
        customerSnap = await tx.get(doc(db, 'shops', params.shopId, 'customers', sale.customerId));
      }

      const nowIso = new Date().toISOString();
      tx.update(saleRef, {
        status: 'cancelled',
        cancelledAt: nowIso,
        cancelledByUid: params.actor.uid,
        cancelReason: sanitizeStr(params.reason || 'Annulation contrôlée', 240),
      });

      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        const pSnap = prodSnaps[i];
        if (!pSnap.exists()) continue;
        const pData = pSnap.data();
        const prevQty = Number(pData.stockQty || 0);
        const newQty = prevQty + Number(it.qty);
        tx.update(pSnap.ref, {
          stockQty: newQty,
          updatedAt: serverTimestamp(),
        });
        const movId = generateSafeId('mov');
        tx.set(doc(db, 'shops', params.shopId, 'stockMovements', movId), {
          productId: pSnap.id,
          productName: sanitizeStr(pData.name, 140),
          type: 'sale_cancel',
          quantityDelta: Number(it.qty),
          previousQty: prevQty,
          newQty,
          unitCost: Number(it.unitPurchasePrice || 0),
          reason: `Annulation ${sale.receiptNumber}: ${sanitizeStr(params.reason, 120)}`,
          referenceId: params.saleId,
          actorUid: params.actor.uid,
          actorName: sanitizeStr(params.actor.name, 100),
          createdAt: serverTimestamp(),
        });
      }

      if (customerSnap && customerSnap.exists()) {
        const c = customerSnap.data();
        tx.update(customerSnap.ref, {
          creditBalance: Math.max(0, Number(c.creditBalance || 0) - Number(sale.creditAmount || 0)),
          totalSpent: Math.max(0, Number(c.totalSpent || 0) - Number(sale.totalAmount || 0)),
          updatedAt: serverTimestamp(),
        });
      }

      const logId = generateSafeId('log');
      tx.set(doc(db, 'shops', params.shopId, 'auditLogs', logId), {
        action: 'ANNULATION_VENTE',
        targetType: 'sale',
        targetId: params.saleId,
        summary: `Annulation ticket ${sale.receiptNumber} (${sale.totalAmount} FCFA) — ${sanitizeStr(params.reason, 140)}`,
        actorUid: params.actor.uid,
        actorName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('déjà annulée')) throw error;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function executePurchaseTransaction(params: {
  shopId: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseLineItem[];
  extraFees: number;
  amountPaid: number;
  paymentMethod: DirectPaymentMethod | 'credit';
  notes: string;
  actor: { uid: string; name: string };
}): Promise<Purchase> {
  if (!params.items.length || params.items.length > 50) {
    throw new Error('Ajoutez au moins 1 article (maximum 50).');
  }
  const purchaseId = generateSafeId('ach');
  const path = `shops/${params.shopId}/purchases/${purchaseId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const prodSnaps = await Promise.all(
        params.items.map((it) =>
          tx.get(doc(db, 'shops', params.shopId, 'products', it.productId)),
        ),
      );
      const supplierSnap = params.supplierId
        ? await tx.get(doc(db, 'shops', params.shopId, 'suppliers', params.supplierId))
        : null;

      let subtotal = 0;
      const normalizedItems: PurchaseLineItem[] = [];
      const stockUpdates: {
        ref: ReturnType<typeof doc>;
        name: string;
        prevQty: number;
        newQty: number;
        qty: number;
        unitCost: number;
      }[] = [];

      for (let i = 0; i < params.items.length; i++) {
        const it = params.items[i];
        const snap = prodSnaps[i];
        if (!snap.exists()) throw new Error(`Produit introuvable (${it.productName}).`);
        const pData = snap.data();
        const qty = Number(it.qty);
        const unitCost = clampNonNegative(it.unitCost);
        if (!Number.isFinite(qty) || qty <= 0) throw new Error('Quantité reçue invalide.');
        const lineTotal = Math.round(qty * unitCost);
        subtotal += lineTotal;
        normalizedItems.push({
          productId: snap.id,
          productName: sanitizeStr(pData.name, 140),
          unit: sanitizeStr(pData.unit, 40),
          qty,
          unitCost,
          lineTotal,
        });
        const prevQty = Number(pData.stockQty || 0);
        stockUpdates.push({
          ref: snap.ref,
          name: sanitizeStr(pData.name, 140),
          prevQty,
          newQty: prevQty + qty,
          qty,
          unitCost,
        });
      }

      const extraFees = clampNonNegative(params.extraFees);
      const totalAmount = subtotal + extraFees;
      const amountPaid = Math.min(totalAmount, clampNonNegative(params.amountPaid));
      const debtAmount = Math.max(0, totalAmount - amountPaid);
      if (debtAmount > 0 && !params.supplierId) {
        throw new Error('Sélectionnez un fournisseur pour enregistrer une dette fournisseur.');
      }
      const paymentStatus: Purchase['paymentStatus'] =
        debtAmount === 0 ? 'paid' : amountPaid > 0 ? 'partial' : 'unpaid';
      const referenceNumber = generateReceiptNumber('AP');

      const purchasePayload = {
        referenceNumber,
        supplierId: sanitizeStr(params.supplierId, 128),
        supplierName: sanitizeStr(params.supplierName || 'Fournisseur divers', 120),
        items: normalizedItems,
        subtotal,
        extraFees,
        totalAmount,
        amountPaid,
        debtAmount,
        paymentStatus,
        paymentMethod: params.paymentMethod,
        notes: sanitizeStr(params.notes, 400),
        actorUid: params.actor.uid,
        actorName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      };

      tx.set(doc(db, 'shops', params.shopId, 'purchases', purchaseId), purchasePayload);

      for (const upd of stockUpdates) {
        tx.update(upd.ref, {
          stockQty: upd.newQty,
          purchasePrice: upd.unitCost,
          updatedAt: serverTimestamp(),
        });
        const movId = generateSafeId('mov');
        tx.set(doc(db, 'shops', params.shopId, 'stockMovements', movId), {
          productId: upd.ref.id,
          productName: upd.name,
          type: 'purchase',
          quantityDelta: upd.qty,
          previousQty: upd.prevQty,
          newQty: upd.newQty,
          unitCost: upd.unitCost,
          reason: `Approvisionnement ${referenceNumber}`,
          referenceId: purchaseId,
          actorUid: params.actor.uid,
          actorName: sanitizeStr(params.actor.name, 100),
          createdAt: serverTimestamp(),
        });
      }

      if (supplierSnap && supplierSnap.exists()) {
        const s = supplierSnap.data();
        tx.update(supplierSnap.ref, {
          debtBalance: Number(s.debtBalance || 0) + debtAmount,
          totalPurchased: Number(s.totalPurchased || 0) + totalAmount,
          updatedAt: serverTimestamp(),
        });
      }

      return {
        id: purchaseId,
        ...purchasePayload,
        createdAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('fournisseur')) throw error;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createExpense(
  shopId: string,
  actor: { uid: string; name: string },
  input: Omit<Expense, 'id' | 'actorUid' | 'actorName' | 'createdAt'>,
): Promise<Expense> {
  const expenseId = generateSafeId('dep');
  const path = `shops/${shopId}/expenses/${expenseId}`;
  try {
    const payload = {
      category: sanitizeStr(input.category, 80),
      description: sanitizeStr(input.description, 240),
      amount: clampNonNegative(input.amount),
      expenseDate: sanitizeStr(input.expenseDate, 10),
      paymentMethod: input.paymentMethod,
      receiptRef: sanitizeStr(input.receiptRef, 240),
      actorUid: actor.uid,
      actorName: sanitizeStr(actor.name, 100),
      createdAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'shops', shopId, 'expenses', expenseId), payload);
    return {
      id: expenseId,
      ...payload,
      createdAt: new Date().toISOString(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteExpense(shopId: string, expenseId: string): Promise<void> {
  const path = `shops/${shopId}/expenses/${expenseId}`;
  try {
    await deleteDoc(doc(db, 'shops', shopId, 'expenses', expenseId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createCustomer(
  shopId: string,
  input: { name: string; phone: string; address: string; notes: string },
): Promise<Customer> {
  const id = generateSafeId('cli');
  const path = `shops/${shopId}/customers/${id}`;
  try {
    const payload = {
      name: sanitizeStr(input.name, 120),
      phone: sanitizeStr(input.phone, 40),
      address: sanitizeStr(input.address, 240),
      notes: sanitizeStr(input.notes, 400),
      creditBalance: 0,
      totalSpent: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'shops', shopId, 'customers', id), payload);
    const now = new Date().toISOString();
    return { id, ...payload, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCustomer(
  shopId: string,
  id: string,
  input: { name: string; phone: string; address: string; notes: string },
): Promise<void> {
  const path = `shops/${shopId}/customers/${id}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'customers', id), {
      name: sanitizeStr(input.name, 120),
      phone: sanitizeStr(input.phone, 40),
      address: sanitizeStr(input.address, 240),
      notes: sanitizeStr(input.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createSupplier(
  shopId: string,
  input: { name: string; phone: string; address: string; notes: string },
): Promise<Supplier> {
  const id = generateSafeId('frn');
  const path = `shops/${shopId}/suppliers/${id}`;
  try {
    const payload = {
      name: sanitizeStr(input.name, 120),
      phone: sanitizeStr(input.phone, 40),
      address: sanitizeStr(input.address, 240),
      notes: sanitizeStr(input.notes, 400),
      debtBalance: 0,
      totalPurchased: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'shops', shopId, 'suppliers', id), payload);
    const now = new Date().toISOString();
    return { id, ...payload, createdAt: now, updatedAt: now };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateSupplier(
  shopId: string,
  id: string,
  input: { name: string; phone: string; address: string; notes: string },
): Promise<void> {
  const path = `shops/${shopId}/suppliers/${id}`;
  try {
    await updateDoc(doc(db, 'shops', shopId, 'suppliers', id), {
      name: sanitizeStr(input.name, 120),
      phone: sanitizeStr(input.phone, 40),
      address: sanitizeStr(input.address, 240),
      notes: sanitizeStr(input.notes, 400),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordDebtPaymentTransaction(params: {
  shopId: string;
  partyType: 'customer' | 'supplier';
  partyId: string;
  amount: number;
  paymentMethod: DirectPaymentMethod;
  note: string;
  actor: { uid: string; name: string };
}): Promise<DebtPayment> {
  const paymentId = generateSafeId('pay');
  const path = `shops/${params.shopId}/debtPayments/${paymentId}`;

  try {
    return await runTransaction(db, async (tx) => {
      const colName = params.partyType === 'customer' ? 'customers' : 'suppliers';
      const partyRef = doc(db, 'shops', params.shopId, colName, params.partyId);
      const partySnap = await tx.get(partyRef);
      if (!partySnap.exists()) {
        throw new Error(
          params.partyType === 'customer' ? 'Client introuvable.' : 'Fournisseur introuvable.',
        );
      }
      const pData = partySnap.data();
      const currentBalance = Number(
        params.partyType === 'customer' ? pData.creditBalance : pData.debtBalance,
      );
      const amount = Math.min(currentBalance, clampNonNegative(params.amount));
      if (amount <= 0) {
        throw new Error('Le montant du règlement doit être supérieur à 0 FCFA.');
      }

      const nextBalance = Math.max(0, currentBalance - amount);
      tx.update(
        partyRef,
        params.partyType === 'customer'
          ? { creditBalance: nextBalance, updatedAt: serverTimestamp() }
          : { debtBalance: nextBalance, updatedAt: serverTimestamp() },
      );

      const paymentPayload = {
        partyType: params.partyType,
        partyId: params.partyId,
        partyName: sanitizeStr(pData.name, 120),
        amount,
        paymentMethod: params.paymentMethod,
        note: sanitizeStr(params.note || 'Règlement partiel/total', 240),
        actorUid: params.actor.uid,
        actorName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      };
      tx.set(doc(db, 'shops', params.shopId, 'debtPayments', paymentId), paymentPayload);

      const logId = generateSafeId('log');
      tx.set(doc(db, 'shops', params.shopId, 'auditLogs', logId), {
        action: params.partyType === 'customer' ? 'REMBOURSEMENT_CLIENT' : 'REGLEMENT_FOURNISSEUR',
        targetType: params.partyType,
        targetId: params.partyId,
        summary: `${pData.name} : ${amount} FCFA (${params.paymentMethod})`,
        actorUid: params.actor.uid,
        actorName: sanitizeStr(params.actor.name, 100),
        createdAt: serverTimestamp(),
      });

      return {
        id: paymentId,
        ...paymentPayload,
        createdAt: new Date().toISOString(),
      };
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('FCFA')) throw error;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
