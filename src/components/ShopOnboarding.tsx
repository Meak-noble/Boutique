import React, { useState } from 'react';
import { Building2, Check, LogOut, MailCheck, Plus, Store } from 'lucide-react';
import { ROLE_LABELS, ShopInvite, UserProfile } from '../types/mboutik';

interface ShopOnboardingProps {
  user: UserProfile;
  pendingInvites: ShopInvite[];
  canCancel?: boolean;
  onCreateShop: (input: {
    name: string;
    activity: string;
    phone: string;
    address: string;
    logoUrl: string;
  }) => Promise<void>;
  onAcceptInvite: (invite: ShopInvite) => Promise<void>;
  onCancel?: () => void;
  onSignOut: () => void;
}

const ACTIVITIES = [
  'Épicerie & Alimentation générale',
  'Supérette / Mini-marché',
  'Dépôt de boissons',
  'Prêt-à-porter & Chaussures',
  'Cosmétique & Parfumerie',
  'Quincaillerie & Matériaux',
  'Téléphonie & Accessoires',
  'Commerce général',
];

export function ShopOnboarding({
  user,
  pendingInvites,
  canCancel,
  onCreateShop,
  onAcceptInvite,
  onCancel,
  onSignOut,
}: ShopOnboardingProps) {
  const [name, setName] = useState('');
  const [activity, setActivity] = useState(ACTIVITIES[0]);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Le nom de la boutique doit contenir au moins 2 caractères.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      await onCreateShop({
        name: name.trim(),
        activity: activity.trim(),
        phone: phone.trim(),
        address: address.trim(),
        logoUrl: logoUrl.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de créer la boutique.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-2xl w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/mboutik_default_logo_1797345000196.jpg"
              alt="M'Boutik"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-lg object-cover"
            />
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Configuration de votre boutique
              </h1>
              <p className="text-xs text-slate-500">
                Connecté en tant que {user.displayName} · {user.email}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50"
              >
                Retour
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              <LogOut className="w-3.5 h-3.5" />
              Déconnexion
            </button>
          </div>
        </div>

        {/* Pending Invitations */}
        {pendingInvites.length > 0 && (
          <div className="bg-white border border-emerald-200 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <MailCheck className="w-5 h-5" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Invitations d&apos;équipe reçues
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{inv.shopName}</p>
                    <p className="text-xs text-slate-500">
                      Rôle proposé : {ROLE_LABELS[inv.role]} · Compte {inv.email}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => onAcceptInvite(inv)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    Rejoindre la boutique
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Create New Shop Form */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#0B1B36] text-white flex items-center justify-center">
              <Store className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-slate-900">
                Créer une nouvelle boutique
              </h2>
              <p className="text-xs text-slate-500">
                Devise FCFA (XOF) · Fuseau horaire Africa/Abidjan · Offre lancement gratuite
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nom de la boutique *
                </label>
                <div className="relative">
                  <Building2 className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Ex. Alimentation La Grâce"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Type d&apos;activité *
                </label>
                <select
                  value={activity}
                  onChange={(e) => setActivity(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                >
                  {ACTIVITIES.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Téléphone
                </label>
                <input
                  type="tel"
                  maxLength={40}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+225 07 XX XX XX XX"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Adresse / Quartier / Ville
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Ex. Yopougon Maroc, Abidjan"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Lien du logo (optionnel)
                </label>
                <input
                  type="url"
                  maxLength={500}
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://... (laisser vide pour le logo M'Boutik)"
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B1B36] text-white text-sm font-semibold hover:bg-[#142D54] transition-colors disabled:opacity-50"
              >
                <Plus className="w-4 h-4" />
                {submitting ? 'Création...' : 'Créer ma boutique'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
