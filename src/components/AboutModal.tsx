import React from 'react';
import { X, Sparkles, Keyboard, ShieldCheck, Heart, Download } from 'lucide-react';

const socialLinks = [
  { name: 'TikTok', url: 'https://www.tiktok.com/@payasotanbarbudo' },
  { name: 'YouTube', url: 'https://www.youtube.com/@payasotanbarbudo' },
  { name: 'Instagram', url: 'https://www.instagram.com/payasotanbarbudo' },
  { name: 'Facebook', url: 'https://www.facebook.com/share/1CyiA78nQJ/' },
  { name: 'Canal de WhatsApp', url: 'https://whatsapp.com/channel/0029VadZPwbC6ZveKodyvh41' },
];

interface AboutModalProps {
  onClose: () => void;
  onOpenTutorial: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({ onClose, onOpenTutorial }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 select-none">
      <div
        id="about-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="about-title"
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === 'Escape') onClose();
        }}
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-[#111622] border border-slate-700 shadow-2xl text-slate-100 flex flex-col"
      >
        {/* HEADER */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 sticky top-0 bg-[#111622]/95 backdrop-blur z-10">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
            <h2 id="about-title" className="text-lg font-bold font-['Chakra_Petch',sans-serif] tracking-wider text-white">
              Bienvenidos a TAN FX
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar bienvenida"
            autoFocus
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* CONTENT */}
        <div className="p-6 space-y-6 text-sm">
          {/* BRAND HERO */}
          <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-900/80 p-4 sm:grid-cols-[7rem_1fr] sm:items-center">
            <img
              src={`${import.meta.env.BASE_URL}pwa-192x192.png`}
              alt="Tan DJ en su consola"
              width="112"
              height="112"
              className="mx-auto rounded-xl"
            />
            <div className="space-y-3">
              <p className="text-base font-bold text-amber-300">¡Hola! Soy Tan Barbudo.</p>
              <p className="leading-relaxed text-slate-300">
                Creé TAN FX para que tengas la música y los efectos de tu show a mano.
                ¡Que lo disfrutes!
              </p>
              <nav aria-label="Redes de Tan Barbudo" className="flex flex-wrap gap-2">
                {socialLinks.map(({ name, url }) => (
                  <a
                    key={name}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-slate-700 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:border-cyan-400 hover:text-white focus-visible:outline-2 focus-visible:outline-cyan-400"
                  >
                    {name}
                  </a>
                ))}
              </nav>
            </div>
          </div>

          {/* FREE EFFECTS DOWNLOAD */}
          <section className="flex flex-col gap-3 rounded-xl border border-cyan-500/40 bg-cyan-950/25 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <h3 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-cyan-200">
                <Download className="h-4 w-4" />
                Efectos gratis
              </h3>
              <p className="text-xs leading-relaxed text-slate-300">
                Abre la carpeta y descarga los efectos gratuitos para tus shows.
              </p>
            </div>
            <a
              href="https://drive.google.com/drive/folders/187qN0cSkLRt1zApm4mDj73n_bFkY8-p5?usp=sharing"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-cyan-500 focus-visible:outline-2 focus-visible:outline-cyan-300"
            >
              <Download className="h-4 w-4" />
              Descargar efectos gratis
            </a>
          </section>

          {/* AUDIENCE */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              Diseñado Especialmente Para
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-semibold text-slate-200">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🤡 Payasos</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🎈 Animadores Infantiles</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🎧 DJs</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🎩 Magos</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">⛪ Iglesias</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">📖 Evangelismo</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🎓 Profesores</div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-center">🎪 Artistas en Vivo</div>
            </div>
          </div>

          {/* KEYBOARD SHORTCUTS */}
          <div className="space-y-2 bg-slate-900/60 p-4 rounded-xl border border-slate-800">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <Keyboard className="w-4 h-4 text-amber-400" />
              Atajos de Teclado para Portátiles (Laptop Live Control)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
              <div className="flex items-center justify-between p-1.5 bg-slate-800/60 rounded border border-slate-750">
                <span>Pads 1 al 6</span>
                <span className="font-mono font-bold text-cyan-300 px-1.5 py-0.5 bg-black/40 rounded">1 - 6</span>
              </div>
              <div className="flex items-center justify-between p-1.5 bg-slate-800/60 rounded border border-slate-750">
                <span>Pads 7 al 12</span>
                <span className="font-mono font-bold text-cyan-300 px-1.5 py-0.5 bg-black/40 rounded">Q, W, E, R, T, Y</span>
              </div>
              <div className="flex items-center justify-between p-1.5 bg-slate-800/60 rounded border border-slate-750">
                <span>Pads 13 al 18</span>
                <span className="font-mono font-bold text-cyan-300 px-1.5 py-0.5 bg-black/40 rounded">A, S, D, F, G, H</span>
              </div>
              <div className="flex items-center justify-between p-1.5 bg-slate-800/60 rounded border border-slate-750">
                <span>Pads 19 al 24</span>
                <span className="font-mono font-bold text-cyan-300 px-1.5 py-0.5 bg-black/40 rounded">Z, X, C, V, B, N</span>
              </div>
              <div className="flex items-center justify-between p-1.5 bg-red-950/40 rounded border border-red-600/40">
                <span className="text-red-300 font-bold">DETENER TODO (STOP ALL)</span>
                <span className="font-mono font-bold text-white px-2 py-0.5 bg-red-600 rounded">ESPACIO</span>
              </div>
              <div className="flex items-center justify-between p-1.5 bg-slate-800/60 rounded border border-slate-750">
                <span>Pausar / Reanudar Todo</span>
                <span className="font-mono font-bold text-amber-300 px-1.5 py-0.5 bg-black/40 rounded">M</span>
              </div>
            </div>
          </div>

          {/* PRIVACY & OFFLINE NOTE */}
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-bold text-white uppercase tracking-wider">
                Tus archivos quedan en este dispositivo
              </p>
              <p className="text-slate-400 leading-relaxed">
                Los audios y shows se guardan localmente para usarlos sin conexión. El acceso a tu cuenta usa Firebase y requiere internet para iniciar sesión o validar permisos.{' '}
                <a href={`${import.meta.env.BASE_URL}privacy-policy.html`} target="_blank" rel="noopener noreferrer" className="text-cyan-300 underline-offset-2 hover:underline">Lee el aviso de privacidad.</a>
              </p>
            </div>
          </div>

          {/* CREDITS FOOTER */}
          <div className="text-center pt-2 text-xs text-slate-500 flex items-center justify-center gap-1 font-mono">
            <span>Creado con</span>
            <Heart className="w-3.5 h-3.5 text-red-500 fill-red-500 inline" />
            <span>para artistas y animadores por Payaso Tan Barbudo</span>
          </div>
        </div>

        {/* FOOTER */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-t border-slate-800 bg-[#111622] sticky bottom-0">
          <button
            type="button"
            onClick={onOpenTutorial}
            className="rounded-lg border border-violet-500/50 bg-violet-950/30 px-4 py-2 text-xs font-bold text-violet-200 transition hover:border-violet-400 hover:bg-violet-950/60"
          >
            Ver tutorial interactivo
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs transition"
          >
            Ir a la consola
          </button>
        </div>
      </div>
    </div>
  );
};
