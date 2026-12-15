import React, { useState } from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'primary' | 'outline' | 'dark';
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'primary',
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowGuide(true);
  };

  const buttonStyles =
    variant === 'primary'
      ? 'bg-emerald-600 text-white hover:bg-emerald-700 border border-emerald-600'
      : variant === 'dark'
        ? 'bg-[#0B1B36] text-white hover:bg-[#142D54] border border-[#0B1B36]'
        : 'bg-white text-[#0B1B36] border border-slate-300 hover:bg-slate-50';

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-1.5 text-xs' : 'px-4 py-2.5 text-xs sm:text-sm'
        } ${buttonStyles}`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span>Télécharger l&apos;application</span>
      </button>

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl text-left">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src="/pwa-192x192.png"
                  alt="M'Boutik"
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-lg object-cover"
                />
                <div>
                  <h3 className="font-display text-base font-bold text-slate-900">
                    Installer M&apos;Boutik sur votre appareil
                  </h3>
                  <p className="text-xs text-slate-500">
                    Accès rapide depuis votre écran d&apos;accueil
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700"
                aria-label="Fermer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-2.5 text-xs text-slate-700">
                <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-[#0B1B36]" />
                  Sur iPhone / iPad (Safari)
                </p>
                <ol className="list-decimal list-inside space-y-1.5 leading-relaxed">
                  <li>
                    Touchez le bouton <Share className="w-3.5 h-3.5 inline mx-0.5 text-sky-600" />{' '}
                    <strong>Partager</strong> dans la barre Safari.
                  </li>
                  <li>
                    Faites défiler vers le bas et sélectionnez{' '}
                    <strong>Sur l&apos;écran d&apos;accueil</strong>.
                  </li>
                  <li>
                    Appuyez sur <strong>Ajouter</strong> en haut à droite.
                  </li>
                </ol>
              </div>
            ) : (
              <div className="space-y-3 text-xs text-slate-700">
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Smartphone className="w-4 h-4 text-emerald-600" />
                    Sur téléphone Android (Chrome)
                  </p>
                  <p className="leading-relaxed">
                    Ouvrez le menu <strong>⋮</strong> en haut à droite de Chrome, puis appuyez sur{' '}
                    <strong>Installer l&apos;application</strong> ou{' '}
                    <strong>Ajouter à l&apos;écran d&apos;accueil</strong>.
                  </p>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                  <p className="font-semibold text-slate-900 flex items-center gap-1.5">
                    <Monitor className="w-4 h-4 text-[#0B1B36]" />
                    Sur ordinateur (Chrome / Edge)
                  </p>
                  <p className="leading-relaxed">
                    Cliquez sur l&apos;icône d&apos;installation dans la barre d&apos;adresse (à
                    droite de l&apos;URL), puis confirmez <strong>Installer M&apos;Boutik</strong>.
                  </p>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2.5 rounded-lg bg-[#0B1B36] text-white text-xs font-semibold hover:bg-[#142D54]"
            >
              Compris
            </button>
          </div>
        </div>
      )}
    </>
  );
};
