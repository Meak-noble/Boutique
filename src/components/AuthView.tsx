import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Play,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import {
  resetUserPassword,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../lib/firebase';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthViewProps {
  onEnterDemo: () => void;
}

type AuthTab = 'login' | 'register' | 'reset';

export function AuthView({ onEnterDemo }: AuthViewProps) {
  const [tab, setTab] = useState<AuthTab>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const mapAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      return "La connexion par e-mail/mot de passe n'est pas encore activée dans Firebase Console (Authentication > Sign-in method). Utilisez « Continuer avec Google » ou activez le fournisseur E-mail/Mot de passe.";
    }
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'E-mail ou mot de passe incorrect.';
    }
    if (msg.includes('auth/user-not-found')) {
      return 'Aucun compte trouvé avec cette adresse e-mail.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Cette adresse e-mail est déjà utilisée par un compte.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'Le mot de passe doit contenir au moins 6 caractères.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return "Ce domaine n'est pas encore autorisé dans Firebase Console (Authentication > Settings > Authorized domains). Ajoutez votre domaine Vercel puis réessayez.";
    }
    if (msg.includes('auth/network-request-failed')) {
      return 'Connexion réseau impossible. Vérifiez votre connexion internet et réessayez.';
    }
    if (msg.includes('auth/too-many-requests')) {
      return 'Trop de tentatives. Patientez quelques instants avant de réessayer.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'La fenêtre de connexion Google a été fermée avant la fin.';
    }
    return msg;
  };

  const handleGoogle = async () => {
    setError('');
    setNotice('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setLoading(true);
    try {
      if (tab === 'login') {
        await signInWithEmail(email.trim(), password);
      } else if (tab === 'register') {
        if (!displayName.trim()) {
          setError('Veuillez indiquer votre nom complet.');
          setLoading(false);
          return;
        }
        await signUpWithEmail(email.trim(), password, displayName.trim());
        setNotice(
          'Compte créé ! Un e-mail de vérification vient de vous être envoyé. Vérifiez votre boîte de réception puis actualisez.',
        );
      } else {
        await resetUserPassword(email.trim());
        setNotice(
          'Un lien de réinitialisation de mot de passe a été envoyé à votre adresse e-mail.',
        );
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 grid lg:grid-cols-2 items-stretch">
      {/* Left Brand & Editorial Photography Column */}
      <div className="relative bg-[#0B1B36] text-white flex flex-col justify-between p-8 lg:p-12 overflow-hidden">
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/src/assets/images/mboutik_default_logo_1797345000196.jpg"
              alt="Logo M'Boutik"
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-lg object-cover border border-white/15"
            />
            <div>
              <span className="font-display text-xl font-bold tracking-tight block">
                M&apos;Boutik
              </span>
              <span className="text-xs text-slate-300">
                Gestion commerciale · Côte d&apos;Ivoire
              </span>
            </div>
          </div>
          <PWAInstallButton variant="primary" compact />
        </div>

        <div className="relative z-10 my-8 lg:my-10 space-y-6">
          <div className="rounded-xl overflow-hidden border border-white/15 bg-slate-900 aspect-[4/3] max-w-xl">
            <img
              src="/src/assets/images/mboutik_shop_hero_1797344997540.jpg"
              alt="Boutique moderne à Abidjan utilisant M'Boutik"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="space-y-3 max-w-xl">
            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-tight text-white">
              Maîtrisez votre caisse, vos stocks et vos bénéfices au FCFA près.
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Conçu pour les commerces de proximité en Côte d&apos;Ivoire : encaissements
              Espèces, Wave, Orange Money et MTN MoMo, suivi des crédits clients,
              approvisionnements et comptabilité claire.
            </p>
          </div>
          <div className="grid sm:grid-cols-3 gap-4 pt-2 max-w-xl text-xs text-slate-200">
            <div className="border-t border-white/15 pt-3">
              <p className="font-semibold text-emerald-400">100% Gratuit</p>
              <p className="text-slate-300 mt-0.5">Toutes les fonctions ouvertes au lancement</p>
            </div>
            <div className="border-t border-white/15 pt-3">
              <p className="font-semibold text-emerald-400">Multi-boutiques</p>
              <p className="text-slate-300 mt-0.5">Données isolées et rôles employés</p>
            </div>
            <div className="border-t border-white/15 pt-3">
              <p className="font-semibold text-emerald-400">FCFA · Abidjan</p>
              <p className="text-slate-300 mt-0.5">Exports PDF, Excel et tickets imprimables</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-slate-400 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>Transactions sécurisées et sauvegardées en temps réel</span>
        </div>
      </div>

      {/* Right Auth Form Column */}
      <div className="flex flex-col justify-center px-6 py-10 sm:px-12 lg:px-16 bg-white">
        <div className="w-full max-w-md mx-auto space-y-6">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              {tab === 'login' && 'Accéder à votre boutique'}
              {tab === 'register' && 'Créer votre compte commerçant'}
              {tab === 'reset' && 'Réinitialiser le mot de passe'}
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Connectez-vous pour gérer vos ventes ou testez immédiatement l&apos;environnement de démonstration.
            </p>
          </div>

          {/* Demo CTA Card */}
          <div className="border border-emerald-200 bg-emerald-50/70 rounded-xl p-4 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                <Store className="w-4 h-4 text-emerald-600" />
                Tester sans créer de compte
              </p>
              <p className="text-xs text-slate-600">
                Boutique fictive « Chez Akissi » avec produits, ventes et dépenses.
              </p>
            </div>
            <button
              type="button"
              onClick={onEnterDemo}
              className="shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5" />
              Ouvrir la démo
            </button>
          </div>

          {/* Primary Google Sign-In */}
          <button
            type="button"
            disabled={loading}
            onClick={handleGoogle}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg border border-slate-300 bg-white text-slate-800 text-sm font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            Continuer avec Google
          </button>

          <div className="relative flex items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="px-3 text-xs text-slate-400">ou par e-mail</span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Auth Mode Switch */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setTab('login');
                setError('');
                setNotice('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'login'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Connexion
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setError('');
                setNotice('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Inscription
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('reset');
                setError('');
                setNotice('');
              }}
              className={`py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                tab === 'reset'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Mot de passe
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}

          {notice && (
            <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50 text-xs text-emerald-800 flex items-start gap-2 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {tab === 'register' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nom complet
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Ex. Konan Kouassi"
                    className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Adresse e-mail
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="commercant@exemple.ci"
                  className="w-full pl-9 pr-3 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                />
              </div>
            </div>

            {tab !== 'reset' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Mot de passe
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 caractères"
                    className="w-full pl-9 pr-10 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0B1B36]/20 focus:border-[#0B1B36]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Afficher ou masquer le mot de passe"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-[#0B1B36] text-white text-sm font-semibold hover:bg-[#142D54] transition-colors disabled:opacity-50"
            >
              <span>
                {loading
                  ? 'Traitement...'
                  : tab === 'login'
                    ? 'Se connecter'
                    : tab === 'register'
                      ? 'Créer mon compte'
                      : 'Envoyer le lien de récupération'}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
