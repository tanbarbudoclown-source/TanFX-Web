import React, { useState } from 'react';
import { Download, Smartphone, Monitor, X, CheckCircle } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [showWindowsGuide, setShowWindowsGuide] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  // If already running as an installed standalone PWA, display confirmed badge
  if (isInstalled) {
    return (
      <div
        id="pwa-installed-badge"
        className="flex items-center gap-1.5 rounded border border-emerald-500/40 bg-emerald-950/60 px-2 py-1 text-[9px] font-semibold uppercase tracking-wider text-emerald-300 sm:px-2.5 sm:text-[11px]"
        title="TAN FX está ejecutándose como aplicación instalada"
      >
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        <CheckCircle className="w-3 h-3 text-emerald-400" />
        <span className="hidden sm:inline">APP INSTALADA</span><span className="sm:hidden">APP</span>
      </div>
    );
  }

  const handleButtonClick = async () => {
    if (isInstallable) {
      const installed = await install();
      if (!installed) {
        if (isIOS) setShowIOSGuide(true);
        else if (isAndroid) setShowAndroidGuide(true);
        else setShowWindowsGuide(true);
      }
    } else if (isIOS) {
      setShowIOSGuide(true);
    } else if (isAndroid) {
      setShowAndroidGuide(true);
    } else {
      setShowWindowsGuide(true);
    }
  };

  return (
    <>
      <button
        id="btn-install-pwa"
        onClick={handleButtonClick}
        className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-cyan-900/70 hover:bg-cyan-800 border border-cyan-500/60 text-xs font-bold text-cyan-200 shadow-sm transition active:scale-95"
        title="Instalar TAN FX como aplicación en este dispositivo"
      >
        <Download className="w-3.5 h-3.5 text-cyan-300" />
        <span className="font-['Chakra_Petch',sans-serif] tracking-wider">INSTALAR APP</span>
      </button>

      {/* DESKTOP CHROME / EDGE INSTALLATION GUIDE MODAL */}
      {showWindowsGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
          <div
            id="pwa-windows-guide-modal"
            className="w-full max-w-md rounded-2xl bg-[#111622] border border-slate-700 p-5 shadow-2xl text-slate-100 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Monitor className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-base text-white font-['Chakra_Petch',sans-serif]">
                  Instalar TAN FX en computadora
                </h3>
              </div>
              <button
                onClick={() => setShowWindowsGuide(false)}
                className="p-1 rounded text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-300 space-y-3 leading-relaxed">
              <p className="text-slate-200">
                Puedes instalar TAN FX en <strong>Windows o Mac</strong> desde <strong>Microsoft Edge</strong> o <strong>Google Chrome</strong>:
              </p>

              <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2">
                <div className="flex items-start gap-2">
                  <span className="font-mono font-bold text-cyan-400 bg-black/50 px-1.5 py-0.5 rounded text-[11px]">1</span>
                  <span>En la barra de direcciones, busca el ícono de instalación <strong className="text-white">(computadora con flecha o signo +)</strong>.</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono font-bold text-cyan-400 bg-black/50 px-1.5 py-0.5 rounded text-[11px]">2</span>
                  <span>Si no aparece, abre el menú <strong>(••• o ⋮)</strong> y elige <strong>«Instalar TAN FX»</strong> o la opción de instalar esta página como aplicación. El nombre puede variar según el navegador.</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="font-mono font-bold text-cyan-400 bg-black/50 px-1.5 py-0.5 rounded text-[11px]">3</span>
                  <span>Confirma la instalación. Luego podrás abrirla desde el acceso directo que agrega tu computadora.</span>
                </div>
              </div>

              <div className="p-2.5 bg-emerald-950/40 rounded-lg border border-emerald-500/30 text-emerald-300 text-[11px]">
                ✓ Conéctate para iniciar sesión y validar el acceso. Luego TAN FX puede abrirse sin internet con una autorización guardada por hasta 30 días.
              </div>
            </div>

            <button
              onClick={() => setShowWindowsGuide(false)}
              className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition"
            >
              Cerrar y Continuar
            </button>
          </div>
        </div>
      )}

      {/* ANDROID CHROME INSTALLATION GUIDE */}
      {showAndroidGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm space-y-4 rounded-2xl border border-slate-700 bg-[#111622] p-5 text-slate-100 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Smartphone className="h-5 w-5 text-cyan-400" />
                <h3 className="font-bold text-white">Instalar TAN FX en Android</h3>
              </div>
              <button onClick={() => setShowAndroidGuide(false)} aria-label="Cerrar instrucciones" className="rounded p-1 text-slate-400 hover:text-white">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-2 text-xs leading-relaxed text-slate-300">
              <p>1. Abre TAN FX en <strong>Chrome</strong> y toca el menú <strong>⋮</strong>.</p>
              <p>2. Elige <strong>«Instalar aplicación»</strong> o <strong>«Agregar a pantalla principal»</strong>.</p>
              <p>3. Confirma y abre TAN FX desde el ícono instalado.</p>
            </div>
            <p className="rounded-lg border border-emerald-500/30 bg-emerald-950/40 p-2.5 text-[11px] text-emerald-200">
              Para el primer acceso y para renovar la autorización de 30 días necesitas internet.
            </p>
            <button onClick={() => setShowAndroidGuide(false)} className="w-full rounded-lg bg-cyan-600 py-2 text-xs font-bold text-white hover:bg-cyan-500">Entendido</button>
          </div>
        </div>
      )}

      {/* IOS SAFARI MODAL */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
          <div className="w-full max-w-sm rounded-2xl bg-[#111622] border border-slate-700 p-5 shadow-2xl text-slate-100 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-cyan-400" />
                  <h3 className="font-bold text-base text-white">Instalar en iPhone / iPad</h3>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                className="p-1 rounded text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="text-xs text-slate-300 space-y-2">
              <p>1. Abre TAN FX en <strong>Safari</strong> y pulsa <strong>Compartir</strong> (cuadro con flecha hacia arriba).</p>
              <p>2. Busca <strong>«Agregar a pantalla de inicio»</strong>. En iPad, puede estar dentro de <strong>«Ver más»</strong>.</p>
              <p>3. En iPad, activa <strong>«Abrir como app web»</strong> si aparece y pulsa <strong>Agregar</strong>. Luego inicia TAN FX desde el ícono.</p>
            </div>
            <button
              onClick={() => setShowIOSGuide(false)}
              className="w-full py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};

