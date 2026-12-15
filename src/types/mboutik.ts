export type MemberRole = 'owner' | 'manager' | 'cashier' | 'stock_clerk';

export interface MemberPermissions {
  canManageProducts: boolean;
  canSell: boolean;
  canCancelSale: boolean;
  canManagePurchases: boolean;
  canManageExpenses: boolean;
  canManageCustomers: boolean;
  canViewAccounting: boolean;
  canManageSettings: boolean;
  allowNegativeStockSale: boolean;
}

export const ROLE_LABELS: Record<MemberRole, string> = {
  owner: 'Propriétaire',
  manager: 'Gérant(e)',
  cashier: 'Caissier(ère)',
  stock_clerk: 'Magasinier',
};

export const DEFAULT_PERMISSIONS_BY_ROLE: Record<MemberRole, MemberPermissions> = {
  owner: {
    canManageProducts: true,
    canSell: true,
    canCancelSale: true,
    canManagePurchases: true,
    canManageExpenses: true,
    canManageCustomers: true,
    canViewAccounting: true,
    canManageSettings: true,
    allowNegativeStockSale: false,
  },
  manager: {
    canManageProducts: true,
    canSell: true,
    canCancelSale: true,
    canManagePurchases: true,
    canManageExpenses: true,
    canManageCustomers: true,
    canViewAccounting: true,
    canManageSettings: false,
    allowNegativeStockSale: false,
  },
  cashier: {
    canManageProducts: false,
    canSell: true,
    canCancelSale: false,
    canManagePurchases: false,
    canManageExpenses: false,
    canManageCustomers: true,
    canViewAccounting: false,
    canManageSettings: false,
    allowNegativeStockSale: false,
  },
  stock_clerk: {
    canManageProducts: true,
    canSell: false,
    canCancelSale: false,
    canManagePurchases: true,
    canManageExpenses: false,
    canManageCustomers: false,
    canViewAccounting: false,
    canManageSettings: false,
    allowNegativeStockSale: false,
  },
};

export type PlanTier = 'gratuit' | 'standard' | 'premium';

export interface PlanDefinition {
  id: PlanTier;
  name: string;
  target: string;
  monthlyPriceFCFA: number;
  maxEmployees: string;
  maxShops: string;
  features: string[];
}

export const PLAN_DEFINITIONS: PlanDefinition[] = [
  {
    id: 'gratuit',
    name: 'Gratuit (Lancement)',
    target: 'Boutiques de proximité et commerçants indépendants',
    monthlyPriceFCFA: 0,
    maxEmployees: 'Illimité pendant le lancement',
    maxShops: 'Multi-boutiques inclus',
    features: [
      'Caisse rapide & reçus imprimables',
      'Gestion des stocks et alertes rupture',
      'Paiements Espèces, Wave, Orange Money & MTN MoMo',
      'Suivi crédits clients, fournisseurs & comptabilité PDF/Excel',
    ],
  },
  {
    id: 'standard',
    name: 'Standard',
    target: 'Commerces avec équipe en caisse et rayon',
    monthlyPriceFCFA: 5000,
    maxEmployees: "Jusqu'à 5 employés",
    maxShops: '1 boutique',
    features: [
      'Toutes les fonctionnalités de gestion de base',
      'Rôles et permissions détaillées par employé',
      'Rapports comptables avancés et exports',
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    target: 'Supérettes et réseaux multi-boutiques',
    monthlyPriceFCFA: 12000,
    maxEmployees: 'Employés illimités',
    maxShops: "Jusqu'à 5 boutiques",
    features: [
      'Consolidation multi-boutiques',
      'Journal d’audit complet des opérations sensibles',
      'Support prioritaire Abidjan & régions',
    ],
  },
];

export type PaymentMethod =
  | 'especes'
  | 'orange_money'
  | 'mtn_momo'
  | 'wave'
  | 'mixte'
  | 'credit';

export type DirectPaymentMethod = 'especes' | 'orange_money' | 'mtn_momo' | 'wave';

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  especes: 'Espèces',
  orange_money: 'Orange Money',
  mtn_momo: 'MTN MoMo',
  wave: 'Wave',
  mixte: 'Paiement mixte',
  credit: 'À crédit',
};

export const PRODUCT_UNITS = [
  'pièce',
  'paquet',
  'carton',
  'sac',
  'kg',
  'litre',
  'bouteille',
  'boîte',
  'bidon',
] as const;

export const DEFAULT_EXPENSE_CATEGORIES = [
  'Loyer',
  'Transport',
  'Électricité & Eau',
  'Salaires',
  'Entretien',
  'Téléphone & Internet',
  'Taxes & Mairie',
  'Divers',
];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  activeShopId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface UserShopRef {
  shopId: string;
  shopName: string;
  role: MemberRole;
  createdAt: string;
}

export interface Shop {
  id: string;
  name: string;
  activity: string;
  phone: string;
  address: string;
  logoUrl: string;
  currency: 'XOF';
  timezone: 'Africa/Abidjan';
  language: 'fr';
  planTier: PlanTier;
  allowNegativeStock: boolean;
  ownerUid: string;
  expenseCategories: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ShopMember {
  uid: string;
  email: string;
  displayName: string;
  role: MemberRole;
  status: 'active' | 'disabled';
  inviteId?: string;
  permissions: MemberPermissions;
  createdAt: string;
  updatedAt: string;
}

export interface ShopInvite {
  id: string;
  shopId: string;
  shopName: string;
  email: string;
  displayName: string;
  role: Exclude<MemberRole, 'owner'>;
  permissions: MemberPermissions;
  invitedByUid: string;
  status: 'pending' | 'accepted' | 'revoked';
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  purchasePrice: number;
  salePrice: number;
  stockQty: number;
  alertThreshold: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type StockMovementType =
  | 'in'
  | 'out'
  | 'adjustment'
  | 'sale'
  | 'sale_cancel'
  | 'purchase';

export interface StockMovement {
  id: string;
  productId: string;
  productName: string;
  type: StockMovementType;
  quantityDelta: number;
  previousQty: number;
  newQty: number;
  unitCost: number;
  reason: string;
  referenceId: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  creditBalance: number;
  totalSpent: number;
  createdAt: string;
  updatedAt: string;
}

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  notes: string;
  debtBalance: number;
  totalPurchased: number;
  createdAt: string;
  updatedAt: string;
}

export interface SaleLineItem {
  productId: string;
  productName: string;
  unit: string;
  qty: number;
  unitPurchasePrice: number;
  unitSalePrice: number;
  lineTotal: number;
  lineCost: number;
}

export interface PaymentBreakdown {
  especes: number;
  orangeMoney: number;
  mtnMomo: number;
  wave: number;
}

export interface Sale {
  id: string;
  receiptNumber: string;
  idempotencyKey: string;
  customerId: string;
  customerName: string;
  items: SaleLineItem[];
  subtotal: number;
  discountAmount: number;
  totalAmount: number;
  totalCost: number;
  amountPaid: number;
  amountTendered: number;
  changeGiven: number;
  creditAmount: number;
  saleType: 'cash' | 'credit';
  paymentMethod: PaymentMethod;
  paymentBreakdown: PaymentBreakdown;
  status: 'completed' | 'cancelled';
  cashierUid: string;
  cashierName: string;
  cancelledAt?: string;
  cancelledByUid?: string;
  cancelReason?: string;
  createdAt: string;
}

export interface PurchaseLineItem {
  productId: string;
  productName: string;
  unit: string;
  qty: number;
  unitCost: number;
  lineTotal: number;
}

export interface Purchase {
  id: string;
  referenceNumber: string;
  supplierId: string;
  supplierName: string;
  items: PurchaseLineItem[];
  subtotal: number;
  extraFees: number;
  totalAmount: number;
  amountPaid: number;
  debtAmount: number;
  paymentStatus: 'paid' | 'partial' | 'unpaid';
  paymentMethod: DirectPaymentMethod | 'credit';
  notes: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface Expense {
  id: string;
  category: string;
  description: string;
  amount: number;
  expenseDate: string; // YYYY-MM-DD
  paymentMethod: DirectPaymentMethod;
  receiptRef: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface DebtPayment {
  id: string;
  partyType: 'customer' | 'supplier';
  partyId: string;
  partyName: string;
  amount: number;
  paymentMethod: DirectPaymentMethod;
  note: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  actorUid: string;
  actorName: string;
  createdAt: string;
}

export type AppRoute =
  | 'dashboard'
  | 'pos'
  | 'products'
  | 'purchases'
  | 'expenses'
  | 'partners'
  | 'accounting'
  | 'settings';
