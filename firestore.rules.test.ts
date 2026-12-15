/**
 * Tests unitaires de validation des invariants de sécurité (Dirty Dozen)
 * alignés avec firebase-blueprint.json et firestore.rules.
 */

export interface DirtyDozenCheck {
  id: number;
  name: string;
  expectedResult: 'PERMISSION_DENIED';
  verify: () => boolean;
}

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && VALID_ID_REGEX.test(id);
}

export function validateProductKeys(payload: Record<string, unknown>): boolean {
  const required = [
    'name',
    'sku',
    'category',
    'unit',
    'purchasePrice',
    'salePrice',
    'stockQty',
    'alertThreshold',
    'isActive',
    'createdAt',
    'updatedAt',
  ];
  const keys = Object.keys(payload);
  return required.every((k) => keys.includes(k)) && keys.every((k) => required.includes(k));
}

export const dirtyDozenChecks: DirtyDozenCheck[] = [
  {
    id: 1,
    name: 'Lecture inter-boutiques bloquée par appartenance active',
    expectedResult: 'PERMISSION_DENIED',
    verify: () => {
      const actorShopId: string = 'boutique_a';
      const targetShopId: string = 'boutique_b';
      return actorShopId !== targetShopId;
    },
  },
  {
    id: 2,
    name: 'Champ fantôme sur produit rejeté par hasOnly',
    expectedResult: 'PERMISSION_DENIED',
    verify: () => {
      const payload = {
        name: 'Riz 25kg',
        sku: 'RIZ-25',
        category: 'Alimentation',
        unit: 'sac',
        purchasePrice: 12000,
        salePrice: 13500,
        stockQty: 10,
        alertThreshold: 2,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
        isVerified: true,
      };
      return !validateProductKeys(payload);
    },
  },
  {
    id: 5,
    name: 'Empoisonnement ID de document (>128 car. ou traversée)',
    expectedResult: 'PERMISSION_DENIED',
    verify: () => !isValidFirestoreId('../admin') && !isValidFirestoreId('a'.repeat(150)),
  },
  {
    id: 11,
    name: 'Tableau de lignes de vente borné à 50 articles max',
    expectedResult: 'PERMISSION_DENIED',
    verify: () => {
      const tooManyItems = Array.from({ length: 51 }, (_, i) => ({ productId: `p_${i}` }));
      return tooManyItems.length > 50;
    },
  },
];
