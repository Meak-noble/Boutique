import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  ChevronUp,
  LogOut,
  MailCheck,
  PackagePlus,
  Plus,
  Store,
  Trash2,
} from 'lucide-react';
import { ROLE_LABELS, ShopInvite, UserProfile } from '../types/mboutik';
import { clampNonNegative, formatFCFA } from '../utils/format';

export interface StarterProductDraft {
  name: string;
  salePrice: string;
  stockQty: string;
}

interface ShopOnboardingProps {
  user: UserProfile;
  pendingInvites: ShopInvite[];
  canCancel?: boolean;
  onCreateShopWithStarter: (
    shopInput: {
      name: string;
      activity: string;
      phone: string;
      address: string;
      logoUrl: string;
    },
    starterProducts: {
      name: string;
      salePrice: number;
      stockQty: number;
    }[],
  ) => Promise<void>;
  onAcceptInvite: (invite: ShopInvite) => Promise<void>;
  onCancel?: () => void;
  onSignOut: () => void;
}

const ACTIVITIES = [
  'Commerce général',
  'Épicerie & Alimentation générale',
  'Supérette / Mini-marché',
  'Dépôt de boissons',
  'Prêt-à-porter & Chaussures',
  'Cosmétique & Parfumerie',
  'Quincaillerie & Matériaux',
  'Téléphonie & Accessoires',
];

const EMPTY_DRAFT = (): StarterProductDraft => ({
  name: '',
  salePrice: '',
  stockQty: '10',
});

export function ShopOnboarding({
  user,
  pendingInvites,
  canCancel,
  onCreateShopWithStarter,
  onAcceptInvite,
  onCancel,
  onSignOut,
}: ShopOnboardingProps) {
  const [step, setStep] = useState<1 | 2>(1);

  // Step 1: Shop name (essential only, details hidden)
  const [name, setName] = useState('');
  const [showExtraShopDetails, setShowExtraShopDetails] = useState(false);
  const [activity, setActivity] = useState(ACTIVITIES[0]);
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  // Step 2: Up to 5 starter products (3 simple fields: name, salePrice, stockQty)
  const [drafts, setDrafts] = useState<StarterProductDraft[]>([
    EMPTY_DRAFT(),
    EMPTY_DRAFT(),
    EMPTY_DRAFT(),
  ]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleStep1Next = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setError('Donnez un nom à votre boutique (au moins 2 lettres).');
      return;
    }
    setError('');
    setStep(2);
  };

  const updateDraft = (idx: number, field: keyof StarterProductDraft, val: string) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, [field]: val } : d)));
  };

  const addDraftRow = () => {
    if (drafts.length >= 5) return;
    setDrafts((prev) => [...prev, EMPTY_DRAFT()]);
  };

  const removeDraftRow = (idx: number) => {
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const finalizeOnboarding = async (skipProducts = false) => {
    setError('');
    const validProducts = skipProducts
      ? []
      : drafts
          .map((d) => ({
            name: d.name.trim(),
            salePrice: clampNonNegative(Number(d.salePrice || 0)),
            stockQty: Math.max(0, Number(d.stockQty || 0)),
          }))
          .filter((d) => d.name.length > 0);

    setSubmitting(true);
    try {
      await onCreateShopWithStarter(
        {
          name: name.trim(),
          activity: activity.trim() || 'Commerce général',
          phone: phone.trim(),
          address: address.trim(),
          logoUrl: '',
        },
        validProducts,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de créer la boutique pour le moment.',
      );
      setSubmitting(false);
    }
  };

  const validCount = drafts.filter((d) => d.name.trim().length > 0).length;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-center py-8 px-4 sm:px-6">
      <div className="max-w-xl w-full mx-auto space-y-6">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src="/src/assets/images/mboutik_default_logo_1797345000196.jpg"
              alt="M'Boutik"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover shrink-0"
            />
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-slate-900 truncate">
                Démarrage rapide
              </h1>
              <p className="text-sm text-slate-500 truncate">
                Bonjour {user.displayName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {canCancel && onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="min-h-[44px] px-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 whitespace-nowrap"
              >
                Retour
              </button>
            )}
            <button
              type="button"
              onClick={onSignOut}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-3 text-sm font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              Quitter
            </button>
          </div>
        </div>

        {/* Step Indicator (3 clear steps: Boutique -> 5 Produits -> 1ère Vente) */}
        <div className="grid grid-cols-3 gap-2 text-xs sm:text-sm font-medium">
          <div
            className={`px-3 py-2.5 rounded-xl border text-center ${
              step === 1
                ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
          >
            1. Votre boutique
          </div>
          <div
            className={`px-3 py-2.5 rounded-xl border text-center ${
              step === 2
                ? 'bg-[#0B1B36] text-white border-[#0B1B36]'
                : 'bg-white text-slate-500 border-slate-200'
            }`}
          >
            2. Vos produits
          </div>
          <div className="px-3 py-2.5 rounded-xl border bg-white text-slate-400 border-slate-200 text-center">
            3. Première vente
          </div>
        </div>

        {/* Pending Invitations */}
        {pendingInvites.length > 0 && (
          <div className="bg-white border border-emerald-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-emerald-700">
              <MailCheck className="w-5 h-5" />
              <h2 className="font-display text-base font-bold text-slate-900">
                On vous a invité dans une boutique
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {pendingInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-base font-semibold text-slate-900">{inv.shopName}</p>
                    <p className="text-sm text-slate-500">
                      Profil : {ROLE_LABELS[inv.role]}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => onAcceptInvite(inv)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <Check className="w-4 h-4" />
                    Rejoindre
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Step 1: Shop Name */}
        {step === 1 && (
          <form
            onSubmit={handleStep1Next}
            className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#0B1B36] text-white flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-xl font-bold text-slate-900">
                  Comment s&apos;appelle votre boutique ?
                </h2>
                <p className="text-sm text-slate-500">
                  Vous pourrez modifier ce nom plus tard.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-2">
                Nom de la boutique
              </label>
              <input
                type="text"
                required
                autoFocus
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex. Alimentation Chez Awa"
                className="w-full px-4 py-3.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
              />
            </div>

            <div>
              <button
                type="button"
                onClick={() => setShowExtraShopDetails((v) => !v)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
              >
                {showExtraShopDetails ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
                Ajouter téléphone ou quartier (facultatif)
              </button>

              {showExtraShopDetails && (
                <div className="mt-4 space-y-3 pt-4 border-t border-slate-100">
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Téléphone
                    </label>
                    <input
                      type="tel"
                      maxLength={40}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="+225 07 XX XX XX XX"
                      className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Quartier / Ville
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Ex. Yopougon Maroc, Abidjan"
                      className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-slate-700 mb-1">
                      Activité
                    </label>
                    <select
                      value={activity}
                      onChange={(e) => setActivity(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-base border border-slate-300 rounded-xl bg-white"
                    >
                      {ACTIVITIES.map((a) => (
                        <option key={a} value={a}>
                          {a}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B1B36] text-white text-base font-semibold hover:bg-[#142D54] transition-colors"
            >
              Continuer
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Step 2: 5 starter products (only 3 simple fields) */}
        {step === 2 && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <PackagePlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-slate-900">
                    Ajoutez vos premiers produits
                  </h2>
                  <p className="text-sm text-slate-500">
                    Jusqu&apos;à 5 articles pour démarrer tout de suite.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(1)}
                className="text-sm font-medium text-slate-500 hover:text-slate-900 shrink-0"
              >
                Modifier le nom
              </button>
            </div>

            {error && (
              <div className="p-3.5 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
                {error}
              </div>
            )}

            <div className="space-y-3">
              {drafts.map((d, idx) => (
                <div
                  key={idx}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-500">
                      Produit {idx + 1}
                    </span>
                    {drafts.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeDraftRow(idx)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        aria-label="Retirer ce produit"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    maxLength={140}
                    value={d.name}
                    onChange={(e) => updateDraft(idx, 'name', e.target.value)}
                    placeholder="Nom (ex. Riz 5 kg, Eau minérale...)"
                    className="w-full px-3.5 py-2.5 text-base bg-white border border-slate-300 rounded-xl"
                  />
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Prix de vente (F)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={d.salePrice}
                        onChange={(e) => updateDraft(idx, 'salePrice', e.target.value)}
                        placeholder="Ex. 500"
                        className="w-full px-3 py-2 text-base font-mono bg-white border border-slate-300 rounded-xl"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Quantité
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={d.stockQty}
                        onChange={(e) => updateDraft(idx, 'stockQty', e.target.value)}
                        placeholder="10"
                        className="w-full px-3 py-2 text-base font-mono bg-white border border-slate-300 rounded-xl"
                      />
                    </div>
                  </div>
                  {d.name.trim() && Number(d.salePrice) > 0 && (
                    <p className="text-xs text-emerald-700 font-medium">
                      {d.name.trim()} · {formatFCFA(Number(d.salePrice))} · {d.stockQty || 0} en stock
                    </p>
                  )}
                </div>
              ))}

              {drafts.length < 5 && (
                <button
                  type="button"
                  onClick={addDraftRow}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl border border-dashed border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-4 h-4" />
                  Ajouter une autre ligne ({drafts.length}/5)
                </button>
              )}
            </div>

            <div className="pt-2 flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void finalizeOnboarding(true)}
                className="min-h-[48px] sm:w-auto px-4 py-3 rounded-xl border border-slate-200 text-sm font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
              >
                Passer cette étape
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void finalizeOnboarding(false)}
                className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-600 text-white text-base font-semibold hover:bg-emerald-700 disabled:opacity-50"
              >
                {submitting
                  ? 'Ouverture de votre boutique...'
                  : validCount > 0
                    ? `Ouvrir la caisse (${validCount} produit${validCount > 1 ? 's' : ''})`
                    : 'Ouvrir la caisse'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
