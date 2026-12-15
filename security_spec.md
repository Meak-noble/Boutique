# Spécification de Sécurité — M'Boutik (Phase 0 TDD)

## 1. Invariants de Données & Isolation Multi-Boutiques

1. **Isolation stricte des locataires (Boutiques)** : Aucune donnée d'une boutique (`/shops/{shopId}/*`) ne peut être lue ou modifiée par un utilisateur qui n'est pas membre `status == 'active'` dans `/shops/{shopId}/members/{uid}`.
2. **Intégrité d'identité et vérification e-mail** : Toutes les opérations d'écriture nécessitent `request.auth != null && request.auth.token.email_verified == true`. Tout champ `actorUid`, `cashierUid` ou `ownerUid` à la création doit correspondre strictement à `request.auth.uid`.
3. **Verrouillage des rôles (Anti-Escalade)** : Un caissier ou magasinier ne peut jamais modifier son propre rôle ou ses permissions dans `/shops/{shopId}/members/{uid}`. Seul le propriétaire (`owner`) de la boutique peut gérer les membres et paramètres critiques.
4. **Verrouillage d'état terminal sur les ventes** : Une vente passée à `status == 'cancelled'` ne peut plus jamais être modifiée ou réactivée. L'annulation est réservée aux membres ayant `canCancelSale == true` ou au rôle `owner`/`manager`, via `affectedKeys().hasOnly(['status', 'cancelledAt', 'cancelledByUid', 'cancelReason'])`.
5. **Immuabilité de l'historique** : Les journaux `stockMovements`, `debtPayments` et `auditLogs` sont strictement en ajout seul (`create` uniquement, `update`/`delete` interdits).
6. **Isolation PII** : Les profils `/users/{userId}` et leurs références `/users/{userId}/shopRefs` ne sont lisibles et modifiables que par `userId == request.auth.uid`. Les e-mails des membres dans `/shops/{shopId}/members/{memberUid}` ne sont lisibles que par l'intéressé ou le propriétaire/gérant de la boutique.
7. **Horodatage serveur** : `createdAt` et `updatedAt` sont validés via `request.time`.
8. **Bornes de taille et anti-empoisonnement** : Tous les identifiants de document respectent `^[a-zA-Z0-9_\-]+$` et `size() <= 128` ; toutes les chaînes ont un `.size()` borné et les tableaux (`items`, `expenseCategories`) ont une taille bornée (`<= 50` / `<= 20`).

## 2. Les 12 Payloads Adversariaux ("Dirty Dozen")

1. **Lecture inter-boutiques (`shops/boutique_b/sales`)** : Un utilisateur actif dans `boutique_a` tente de lister `boutique_b/sales` -> `PERMISSION_DENIED`.
2. **Champ fantôme sur produit ("Shadow Update")** : Envoi de `{ name: "Riz 25kg", ..., isVerified: true }` -> `PERMISSION_DENIED` (`hasOnly` rejette `isVerified`).
3. **Usurpation d'e-mail non vérifié** : Requête avec `email_verified: false` -> `PERMISSION_DENIED`.
4. **Auto-élévation de privilège membre** : Un `cashier` tente d'actualiser son propre doc `members/{uid}` avec `{ role: "owner" }` -> `PERMISSION_DENIED`.
5. **Empoisonnement d'ID de document** : Création avec un ID de 1500 caractères ou caractères spéciaux `../admin` -> `PERMISSION_DENIED` (`isValidId`).
6. **Falsification de caissier lors d'une vente** : Création d'une vente avec `cashierUid: "autre_uid"` -> `PERMISSION_DENIED`.
7. **Modification d'une vente déjà annulée (État terminal)** : Tentative de repasser `status: "completed"` sur une vente `cancelled` -> `PERMISSION_DENIED`.
8. **Falsification de timestamp** : Création avec `createdAt` daté de 2020 -> `PERMISSION_DENIED` (`createdAt == request.time`).
9. **Suppression d'un mouvement de stock ou log d'audit** : `delete` sur `stockMovements/{id}` ou `auditLogs/{id}` -> `PERMISSION_DENIED`.
10. **Lecture de profil utilisateur tiers (`/users/victime_uid`)** : Un utilisateur connecté tente `get` sur un autre profil -> `PERMISSION_DENIED`.
11. **Tableau non borné de lignes de vente** : Vente avec `items.size() > 50` -> `PERMISSION_DENIED`.
12. **Changement de propriétaire (`ownerUid`) lors de la mise à jour d'une boutique** : Tentative de réassigner `ownerUid` sans autorisation -> `PERMISSION_DENIED`.
