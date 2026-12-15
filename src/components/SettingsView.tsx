import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Plus,
  Shield,
  Store,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AuditLog,
  DEFAULT_PERMISSIONS_BY_ROLE,
  MemberPermissions,
  MemberRole,
  PLAN_DEFINITIONS,
  ROLE_LABELS,
  Shop,
  ShopInvite,
  ShopMember,
} from '../types/mboutik';
import { formatDateTimeAbidjan, formatFCFA } from '../utils/format';

interface SettingsViewProps {
  shop: Shop;
  member: ShopMember;
  members: ShopMember[];
  invites: ShopInvite[];
  auditLogs: AuditLog[];
  isDemoMode: boolean;
  onUpdateShop: (updates: {
    name: string;
    activity: string;
    phone: string;
    address: string;
    logoUrl: string;
    allowNegativeStock: boolean;
    expenseCategories: string[];
  }) => Promise<void>;
  onCreateInvite: (params: {
    email: string;
    displayName: string;
    role: Exclude<MemberRole, 'owner'>;
    permissions: MemberPermissions;
  }) => Promise<void>;
  onRevokeInvite: (inviteId: string) => Promise<void>;
  onUpdateMember: (
    memberUid: string,
    updates: {
      displayName: string;
      role: Exclude<MemberRole, 'owner'>;
      status: 'active' | 'disabled';
      permissions: MemberPermissions;
    },
  ) => Promise<void>;
}

const PERMISSION_LABELS: { key: keyof MemberPermissions; label: string }[] = [
  { key: 'canSell', label: 'Effectuer des ventes (Caisse)' },
  { key: 'canCancelSale', label: 'Annuler une vente validée' },
  { key: 'canManageProducts', label: 'Gérer produits et ajuster le stock' },
  { key: 'canManagePurchases', label: 'Enregistrer les approvisionnements' },
  { key: 'canManageExpenses', label: 'Enregistrer les dépenses' },
  { key: 'canManageCustomers', label: 'Gérer clients et crédits' },
  { key: 'canViewAccounting', label: 'Consulter la comptabilité et exports' },
  { key: 'canManageSettings', label: 'Modifier les paramètres boutique' },
  { key: 'allowNegativeStockSale', label: 'Autoriser la vente à stock négatif' },
];

export function SettingsView({
  shop,
  member,
  members,
  invites,
  auditLogs,
  isDemoMode,
  onUpdateShop,
  onCreateInvite,
  onRevokeInvite,
  onUpdateMember,
}: SettingsViewProps) {
  const [tab, setTab] = useState<'shop' | 'team' | 'plans' | 'audit'>('shop');
  const [name, setName] = useState(shop.name);
  const [activity, setActivity] = useState(shop.activity);
  const [phone, setPhone] = useState(shop.phone);
  const [address, setAddress] = useState(shop.address);
  const [logoUrl, setLogoUrl] = useState(shop.logoUrl);
  const [allowNegativeStock, setAllowNegativeStock] = useState(shop.allowNegativeStock);
  const [categories, setCategories] = useState<string[]>(shop.expenseCategories);
  const [newCategory, setNewCategory] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Invite form
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<Exclude<MemberRole, 'owner'>>('cashier');
  const [invitePerms, setInvitePerms] = useState<MemberPermissions>(
    DEFAULT_PERMISSIONS_BY_ROLE.cashier,
  );

  // Edit member modal
  const [editingMember, setEditingMember] = useState<ShopMember | null>(null);

  const isOwner = member.role === 'owner';

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await onUpdateShop({
        name: name.trim(),
        activity: activity.trim(),
        phone: phone.trim(),
        address: address.trim(),
        logoUrl: logoUrl.trim(),
        allowNegativeStock,
        expenseCategories: categories,
      });
      setNotice('Paramètres de la boutique enregistrés.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la mise à jour.');
    } finally {
      setSaving(false);
    }
  };

  const addExpenseCategory = () => {
    const clean = newCategory.trim();
    if (!clean || categories.includes(clean) || categories.length >= 20) return;
    setCategories((prev) => [...prev, clean]);
    setNewCategory('');
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await onCreateInvite({
        email: inviteEmail.trim().toLowerCase(),
        displayName: inviteName.trim(),
        role: inviteRole,
        permissions: invitePerms,
      });
      setInviteEmail('');
      setInviteName('');
      setNotice(
        "Invitation créée ! Dès que l'employé se connecte avec cet e-mail, il pourra rejoindre la boutique.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'envoyer l'invitation.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap p-1 bg-white border border-slate-200 rounded-lg">
        {(
          [
            { id: 'shop', label: 'Boutique & Préférences' },
            { id: 'team', label: `Équipe (${members.length})` },
            { id: 'plans', label: 'Offres & Abonnement' },
            { id: 'audit', label: `Journal d'audit (${auditLogs.length})` },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md ${
              tab === t.id ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {tab === 'shop' && (
        <form
          onSubmit={handleSaveShop}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6 max-w-3xl"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Store className="w-5 h-5 text-[#0B1B36]" />
            <div>
              <h2 className="font-display text-base font-bold text-slate-900">
                Identité & Paramètres régionaux
              </h2>
              <p className="text-xs text-slate-500">
                Devise : FCFA (XOF) · Fuseau : Africa/Abidjan · Langue : Français
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-xs">
            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Nom de la boutique</label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Activité</label>
              <input
                type="text"
                required
                maxLength={120}
                value={activity}
                onChange={(e) => setActivity(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">Téléphone</label>
              <input
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">Adresse</label>
              <input
                type="text"
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block font-medium text-slate-700 mb-1">URL du logo</label>
              <input
                type="url"
                maxLength={500}
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <label className="flex items-start gap-3 cursor-pointer text-xs">
              <input
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
                className="mt-0.5 rounded border-slate-300"
              />
              <span>
                <strong className="text-slate-900 block">
                  Autoriser les ventes entraînant un stock négatif (déconseillé)
                </strong>
                <span className="text-slate-500">
                  Par défaut, M&apos;Boutik bloque toute vente si la quantité en stock est
                  insuffisante.
                </span>
              </span>
            </label>
          </div>

          <div className="border-t border-slate-100 pt-4 space-y-3">
            <p className="text-xs font-semibold text-slate-900">
              Catégories de dépenses ({categories.length}/20)
            </p>
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-slate-100 text-slate-800 rounded-md text-xs"
                >
                  {cat}
                  {categories.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setCategories((prev) => prev.filter((c) => c !== cat))
                      }
                      className="text-slate-400 hover:text-red-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
            <div className="flex gap-2 max-w-sm">
              <input
                type="text"
                maxLength={60}
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="Nouvelle catégorie..."
                className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                onClick={addExpenseCategory}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-medium hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Ajouter
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54] disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer les modifications'}
            </button>
          </div>
        </form>
      )}

      {tab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Invite Form */}
          <form
            onSubmit={handleInviteSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserPlus className="w-4 h-4 text-[#0B1B36]" />
              <h2 className="font-display text-base font-bold text-slate-900">
                Inviter un employé
              </h2>
            </div>

            {!isOwner || isDemoMode ? (
              <p className="text-xs text-slate-500">
                {isDemoMode
                  ? "L'ajout d'employés réels par e-mail est disponible sur votre boutique authentifiée."
                  : 'Seul le propriétaire de la boutique peut inviter ou modifier des employés.'}
              </p>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Nom de l&apos;employé *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Ex. Koné Ibrahim"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">E-mail Google / Connexion *</label>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="employe@exemple.ci"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-700 mb-1">Rôle</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => {
                      const r = e.target.value as Exclude<MemberRole, 'owner'>;
                      setInviteRole(r);
                      setInvitePerms(DEFAULT_PERMISSIONS_BY_ROLE[r]);
                    }}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="cashier">Caissier(ère)</option>
                    <option value="stock_clerk">Magasinier</option>
                    <option value="manager">Gérant(e)</option>
                  </select>
                </div>

                <div className="space-y-1.5 pt-2 border-t border-slate-100">
                  <p className="font-semibold text-slate-800">Permissions accordées</p>
                  {PERMISSION_LABELS.map((perm) => (
                    <label key={perm.key} className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={invitePerms[perm.key]}
                        onChange={(e) =>
                          setInvitePerms((prev) => ({
                            ...prev,
                            [perm.key]: e.target.checked,
                          }))
                        }
                      />
                      <span className="text-slate-700">{perm.label}</span>
                    </label>
                  ))}
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full py-2.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Envoi...' : "Créer l'invitation"}
                </button>
              </div>
            )}
          </form>

          {/* Members & Pending Invites */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center gap-2">
                <Users className="w-4 h-4 text-[#0B1B36]" />
                <h3 className="font-display text-sm font-bold text-slate-900">
                  Membres actifs de la boutique
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {members.map((m) => (
                  <div key={m.uid} className="p-4 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {m.displayName} ·{' '}
                        <span className="text-emerald-700">{ROLE_LABELS[m.role]}</span>
                      </p>
                      <p className="text-slate-500">
                        {m.email} · {m.status === 'active' ? 'Actif' : 'Désactivé'}
                      </p>
                    </div>
                    {isOwner && m.role !== 'owner' && !isDemoMode && (
                      <button
                        type="button"
                        onClick={() => setEditingMember(m)}
                        className="px-3 py-1.5 rounded border border-slate-200 text-slate-700 hover:bg-slate-50"
                      >
                        Permissions
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {invites.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="p-4 border-b border-slate-200">
                  <h3 className="font-display text-sm font-bold text-slate-900">
                    Invitations envoyées
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {invites.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-4 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {inv.displayName} ({inv.email})
                        </p>
                        <p className="text-slate-500">
                          {ROLE_LABELS[inv.role]} · Statut : {inv.status}
                        </p>
                      </div>
                      {inv.status === 'pending' && isOwner && (
                        <button
                          type="button"
                          onClick={() => onRevokeInvite(inv.id)}
                          className="px-2.5 py-1 rounded border border-red-200 text-red-600 hover:bg-red-50"
                        >
                          Révoquer
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-xs text-emerald-900">
            <strong>Offre de lancement 100% gratuite :</strong> Aucune fonctionnalité n&apos;est
            verrouillée aujourd&apos;hui. Vous bénéficiez librement de la caisse, du multi-boutiques,
            des exports et de la gestion d&apos;équipe pendant toute la phase de lancement.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLAN_DEFINITIONS.map((plan) => {
              const active = shop.planTier === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-5 ${
                    active ? 'border-emerald-600' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-base font-bold text-slate-900">
                        {plan.name}
                      </h3>
                      {active && (
                        <span className="text-xs font-semibold text-emerald-700">Formule active</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500">{plan.target}</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1B36] tabular-nums">
                      {plan.monthlyPriceFCFA === 0
                        ? '0 FCFA'
                        : `${formatFCFA(plan.monthlyPriceFCFA)} / mois`}
                    </p>
                    <p className="text-xs text-slate-600 border-t border-slate-100 pt-3">
                      {plan.maxShops} · {plan.maxEmployees}
                    </p>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-400">
                    {plan.id === 'gratuit'
                      ? 'Inclus par défaut au lancement'
                      : 'Disponible ultérieurement sur option'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#0B1B36]" />
            <h2 className="font-display text-sm font-bold text-slate-900">
              Historique des opérations sensibles
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Date</th>
                  <th className="py-3 px-4 font-semibold">Opération</th>
                  <th className="py-3 px-4 font-semibold">Détail</th>
                  <th className="py-3 px-4 font-semibold">Utilisateur</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-8 text-center text-slate-500">
                      Aucune opération sensible enregistrée.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50">
                      <td className="py-3 px-4 text-slate-500 whitespace-nowrap">
                        {formatDateTimeAbidjan(l.createdAt)}
                      </td>
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900">
                        {l.action}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{l.summary}</td>
                      <td className="py-3 px-4 text-slate-600">{l.actorName}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Member Permissions Modal */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Modifier {editingMember.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Rôle</label>
                <select
                  value={editingMember.role === 'owner' ? 'manager' : editingMember.role}
                  onChange={(e) => {
                    const r = e.target.value as Exclude<MemberRole, 'owner'>;
                    setEditingMember((prev) =>
                      prev
                        ? { ...prev, role: r, permissions: DEFAULT_PERMISSIONS_BY_ROLE[r] }
                        : null,
                    );
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="cashier">Caissier(ère)</option>
                  <option value="stock_clerk">Magasinier</option>
                  <option value="manager">Gérant(e)</option>
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Statut</label>
                <select
                  value={editingMember.status}
                  onChange={(e) =>
                    setEditingMember((prev) =>
                      prev
                        ? { ...prev, status: e.target.value as 'active' | 'disabled' }
                        : null,
                    )
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                >
                  <option value="active">Actif</option>
                  <option value="disabled">Désactivé</option>
                </select>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                {PERMISSION_LABELS.map((perm) => (
                  <label key={perm.key} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingMember.permissions[perm.key]}
                      onChange={(e) =>
                        setEditingMember((prev) =>
                          prev
                            ? {
                                ...prev,
                                permissions: {
                                  ...prev.permissions,
                                  [perm.key]: e.target.checked,
                                },
                              }
                            : null,
                        )
                      }
                    />
                    <span>{perm.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingMember || editingMember.role === 'owner') return;
                  setSaving(true);
                  try {
                    await onUpdateMember(editingMember.uid, {
                      displayName: editingMember.displayName,
                      role: editingMember.role,
                      status: editingMember.status,
                      permissions: editingMember.permissions,
                    });
                    setEditingMember(null);
                    setNotice('Permissions mises à jour.');
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : 'Erreur lors de la mise à jour.',
                    );
                  } finally {
                    setSaving(false);
                  }
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#0B1B36] rounded-lg hover:bg-[#142D54]"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
