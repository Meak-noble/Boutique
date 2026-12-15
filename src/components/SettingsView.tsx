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
  advancedMode?: boolean;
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

const SIMPLE_ROLE_DESCRIPTIONS: Record<'owner' | 'manager' | 'cashier', string> = {
  owner: 'Accès complet à toute la boutique',
  manager: 'Vend, gère le stock, les clients et les dépenses',
  cashier: 'Vend en caisse et encaisse les clients',
};

export function SettingsView({
  shop,
  member,
  members,
  invites,
  auditLogs,
  isDemoMode,
  advancedMode = false,
  onUpdateShop,
  onCreateInvite,
  onRevokeInvite,
  onUpdateMember,
}: SettingsViewProps) {
  const [tab, setTab] = useState<'shop' | 'team' | 'plans' | 'audit'>('team');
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

  // Invite form (only 2 selectable employee profiles: Gérant or Caissier)
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<'manager' | 'cashier'>('cashier');

  // Edit member modal
  const [editingMember, setEditingMember] = useState<ShopMember | null>(null);

  const isOwner = member.role === 'owner';

  const effectiveTab =
    !advancedMode && (tab === 'plans' || tab === 'audit') ? 'team' : tab;

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await onUpdateShop({
        name: name.trim(),
        activity: activity.trim() || 'Commerce général',
        phone: phone.trim(),
        address: address.trim(),
        logoUrl: logoUrl.trim(),
        allowNegativeStock,
        expenseCategories: categories,
      });
      setNotice('Boutique mise à jour.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’enregistrer.');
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
        permissions: DEFAULT_PERMISSIONS_BY_ROLE[inviteRole],
      });
      setInviteEmail('');
      setInviteName('');
      setNotice(
        'Invitation envoyée ! Votre employé la verra dès qu’il se connectera avec cet e-mail.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible d’inviter cet employé.');
    } finally {
      setSaving(false);
    }
  };

  const visibleTabs = [
    { id: 'team' as const, label: `Équipe (${members.length})` },
    { id: 'shop' as const, label: 'Ma boutique' },
    ...(advancedMode
      ? [
          { id: 'plans' as const, label: 'Formules' },
          { id: 'audit' as const, label: `Journal (${auditLogs.length})` },
        ]
      : []),
  ];

  return (
    <div className="space-y-5">
      <div className="inline-flex flex-wrap p-1 bg-white border border-slate-200 rounded-xl">
        {visibleTabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[40px] px-4 py-1.5 text-sm font-semibold rounded-lg ${
              effectiveTab === t.id ? 'bg-[#0B1B36] text-white' : 'text-slate-600'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {effectiveTab === 'team' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Simple Invite Form (3 profiles total: Patron, Gérant, Caissier) */}
          <form
            onSubmit={handleInviteSubmit}
            className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <UserPlus className="w-5 h-5 text-[#0B1B36]" />
              <h2 className="font-display text-lg font-bold text-slate-900">
                Ajouter un employé
              </h2>
            </div>

            {!isOwner || isDemoMode ? (
              <p className="text-sm text-slate-500">
                {isDemoMode
                  ? 'Ajoutez vos employés une fois votre vraie boutique créée.'
                  : 'Seul le Patron peut ajouter ou modifier des membres.'}
              </p>
            ) : (
              <div className="space-y-4 text-sm">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Nom *</label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="Ex. Koné Ibrahim"
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    E-mail Google / connexion *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={200}
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="employe@gmail.com"
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block font-semibold text-slate-700">Profil</label>
                  <div className="space-y-2">
                    {(['cashier', 'manager'] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setInviteRole(r)}
                        className={`w-full text-left p-3 rounded-xl border transition-colors ${
                          inviteRole === r
                            ? 'border-[#0B1B36] bg-slate-50'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <p className="font-bold text-slate-900">{ROLE_LABELS[r]}</p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {SIMPLE_ROLE_DESCRIPTIONS[r]}
                        </p>
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={saving}
                  className="w-full min-h-[48px] py-2.5 rounded-xl bg-emerald-600 text-white text-base font-bold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Envoi...' : 'Inviter dans la boutique'}
                </button>
              </div>
            )}
          </form>

          {/* Members & Pending Invites */}
          <div className="lg:col-span-7 space-y-4">
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-slate-200 flex items-center gap-2">
                <Users className="w-5 h-5 text-[#0B1B36]" />
                <h3 className="font-display text-base font-bold text-slate-900">
                  L&apos;équipe de la boutique
                </h3>
              </div>
              <div className="divide-y divide-slate-100">
                {members.map((m) => (
                  <div
                    key={m.uid}
                    className="p-4 flex items-center justify-between gap-3 text-sm"
                  >
                    <div>
                      <p className="font-bold text-slate-900">
                        {m.displayName} ·{' '}
                        <span className="text-emerald-700">{ROLE_LABELS[m.role]}</span>
                      </p>
                      <p className="text-xs text-slate-500">
                        {m.email} · {m.status === 'active' ? 'Actif' : 'Bloqué'}
                      </p>
                    </div>
                    {isOwner && m.role !== 'owner' && !isDemoMode && (
                      <button
                        type="button"
                        onClick={() => setEditingMember(m)}
                        className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
                      >
                        Modifier
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {invites.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
                <div className="p-4 border-b border-slate-200">
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Invitations en attente
                  </h3>
                </div>
                <div className="divide-y divide-slate-100">
                  {invites.map((inv) => (
                    <div
                      key={inv.id}
                      className="p-4 flex items-center justify-between gap-3 text-sm"
                    >
                      <div>
                        <p className="font-bold text-slate-900">
                          {inv.displayName} ({inv.email})
                        </p>
                        <p className="text-xs text-slate-500">
                          {ROLE_LABELS[inv.role]} ·{' '}
                          {inv.status === 'pending'
                            ? 'En attente'
                            : inv.status === 'accepted'
                              ? 'Acceptée'
                              : 'Annulée'}
                        </p>
                      </div>
                      {inv.status === 'pending' && isOwner && (
                        <button
                          type="button"
                          onClick={() => onRevokeInvite(inv.id)}
                          className="min-h-[40px] px-3 py-1.5 rounded-xl border border-red-200 text-sm font-medium text-red-600 hover:bg-red-50"
                        >
                          Annuler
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

      {effectiveTab === 'shop' && (
        <form
          onSubmit={handleSaveShop}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5 max-w-2xl"
        >
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <Store className="w-5 h-5 text-[#0B1B36]" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Informations de la boutique
              </h2>
              <p className="text-sm text-slate-500">FCFA · Côte d&apos;Ivoire</p>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">
                Nom de la boutique
              </label>
              <input
                type="text"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Téléphone</label>
              <input
                type="tel"
                maxLength={40}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Quartier / Ville</label>
              <input
                type="text"
                maxLength={240}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
              />
            </div>

            {advancedMode && (
              <>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Activité</label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={activity}
                    onChange={(e) => setActivity(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Lien du logo</label>
                  <input
                    type="url"
                    maxLength={500}
                    value={logoUrl}
                    onChange={(e) => setLogoUrl(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                  />
                </div>
              </>
            )}
          </div>

          <div className="border-t border-slate-100 pt-4">
            <label className="flex items-start gap-3 cursor-pointer text-sm">
              <input
                type="checkbox"
                checked={allowNegativeStock}
                onChange={(e) => setAllowNegativeStock(e.target.checked)}
                className="mt-1 rounded border-slate-300"
              />
              <span>
                <strong className="text-slate-900 block">
                  Autoriser la vente même si le stock est à 0
                </strong>
                <span className="text-slate-500">
                  Utile si vous n&apos;avez pas encore mis tout votre stock à jour.
                </span>
              </span>
            </label>
          </div>

          {advancedMode && (
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <p className="text-sm font-semibold text-slate-900">
                Types de dépenses ({categories.length}/20)
              </p>
              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <span
                    key={cat}
                    className="inline-flex items-center gap-1.5 px-3 py-1 bg-slate-100 text-slate-800 rounded-lg text-sm"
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
                        <X className="w-3.5 h-3.5" />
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
                  placeholder="Ajouter un type de dépense..."
                  className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-xl"
                />
                <button
                  type="button"
                  onClick={addExpenseCategory}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-slate-300 text-sm font-medium hover:bg-slate-50"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter
                </button>
              </div>
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[48px] px-6 py-2.5 rounded-xl bg-[#0B1B36] text-white text-base font-bold hover:bg-[#142D54] disabled:opacity-50"
            >
              {saving ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </div>
        </form>
      )}

      {effectiveTab === 'plans' && (
        <div className="space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-sm text-emerald-900">
            <strong>Gratuit au lancement :</strong> toutes les fonctions sont ouvertes sans limite.
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {PLAN_DEFINITIONS.map((plan) => {
              const active = shop.planTier === plan.id;
              return (
                <div
                  key={plan.id}
                  className={`bg-white border rounded-2xl p-6 flex flex-col justify-between gap-5 ${
                    active ? 'border-emerald-600' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-lg font-bold text-slate-900">
                        {plan.name}
                      </h3>
                      {active && (
                        <span className="text-xs font-bold text-emerald-700">Active</span>
                      )}
                    </div>
                    <p className="text-sm text-slate-500">{plan.target}</p>
                    <p className="font-mono text-2xl font-bold text-[#0B1B36] tabular-nums">
                      {plan.monthlyPriceFCFA === 0
                        ? '0 FCFA'
                        : `${formatFCFA(plan.monthlyPriceFCFA)} / mois`}
                    </p>
                    <ul className="space-y-2 text-sm text-slate-700 pt-2 border-t border-slate-100">
                      {plan.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {effectiveTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0B1B36]" />
            <h2 className="font-display text-base font-bold text-slate-900">
              Journal des opérations importantes
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {auditLogs.length === 0 ? (
              <p className="py-10 text-center text-base text-slate-500">
                Aucune opération sensible enregistrée.
              </p>
            ) : (
              auditLogs.map((l) => (
                <div key={l.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm">
                  <div>
                    <p className="font-bold text-slate-900">{l.summary}</p>
                    <p className="text-xs text-slate-500">
                      {formatDateTimeAbidjan(l.createdAt)} · {l.actorName}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-slate-500">{l.action}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* Simple Edit Member Modal (3 profiles only, zero permission checkboxes) */}
      {editingMember && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-slate-900">
                {editingMember.displayName}
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4 text-sm">
              <div className="space-y-2">
                <label className="block font-semibold text-slate-700">Profil</label>
                {(['cashier', 'manager'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() =>
                      setEditingMember((prev) =>
                        prev
                          ? { ...prev, role: r, permissions: DEFAULT_PERMISSIONS_BY_ROLE[r] }
                          : null,
                      )
                    }
                    className={`w-full text-left p-3 rounded-xl border transition-colors ${
                      editingMember.role === r ||
                      (r === 'manager' && editingMember.role === 'stock_clerk')
                        ? 'border-[#0B1B36] bg-slate-50'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <p className="font-bold text-slate-900">{ROLE_LABELS[r]}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {SIMPLE_ROLE_DESCRIPTIONS[r]}
                    </p>
                  </button>
                ))}
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Accès</label>
                <select
                  value={editingMember.status}
                  onChange={(e) =>
                    setEditingMember((prev) =>
                      prev
                        ? { ...prev, status: e.target.value as 'active' | 'disabled' }
                        : null,
                    )
                  }
                  className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl bg-white"
                >
                  <option value="active">Actif (peut utiliser l&apos;application)</option>
                  <option value="disabled">Bloqué</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-xl"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={async () => {
                  if (!editingMember || editingMember.role === 'owner') return;
                  const normalizedRole: 'manager' | 'cashier' =
                    editingMember.role === 'cashier' ? 'cashier' : 'manager';
                  setSaving(true);
                  try {
                    await onUpdateMember(editingMember.uid, {
                      displayName: editingMember.displayName,
                      role: normalizedRole,
                      status: editingMember.status,
                      permissions: DEFAULT_PERMISSIONS_BY_ROLE[normalizedRole],
                    });
                    setEditingMember(null);
                    setNotice('Profil mis à jour.');
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : 'Impossible de modifier ce membre.',
                    );
                  } finally {
                    setSaving(false);
                  }
                }}
                className="min-h-[44px] px-5 py-2 text-sm font-bold text-white bg-[#0B1B36] rounded-xl hover:bg-[#142D54]"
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
