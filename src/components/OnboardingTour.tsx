import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, CircleHelp, X } from 'lucide-react';

type TourMode = 'pads' | 'dj';

interface OnboardingTourProps {
  initialMode: TourMode;
  onModeChange: (mode: TourMode) => void;
  onClose: () => void;
}

interface TourStep {
  selector: string;
  title: string;
  description: string;
}

const STEPS: Record<TourMode, TourStep[]> = {
  pads: [
    {
      selector: '#btn-open-shows',
      title: 'Elige tu show',
      description: 'Aquí abres la lista de shows. Cada show puede guardar sus propios bancos de pads, sonidos, lista del show y notas.',
    },
    {
      selector: '#btn-mode-pads',
      title: 'Modo Pads',
      description: 'Usa Pads para disparar efectos y sonidos. En la barra de bancos puedes separar tus sonidos por partes del espectáculo.',
    },
    {
      selector: '#bank-bar',
      title: 'Organiza por bancos',
      description: 'Cada banco sirve para separar sonidos por partes del show. Puedes cambiar de banco y crear, renombrar o duplicar bancos desde esta barra.',
    },
    {
      selector: '#sound-pads-matrix',
      title: 'Tus pads de sonido',
      description: 'Toca un pad cargado para reproducirlo. En los espacios vacíos puedes agregar audio; usa editar para cambiar el nombre o configurar el pad.',
    },
    {
      selector: '#cue-sequence-bar',
      title: 'Lista y notas del show',
      description: 'Ordena las pistas que quieres seguir durante el espectáculo y abre tus notas para tener el guion a mano.',
    },
    {
      selector: '#background-music-section',
      title: 'Música de fondo',
      description: 'Carga una pista ambiental, controla su reproducción y ajusta cómo acompaña los sonidos del show.',
    },
  ],
  dj: [
    {
      selector: '#btn-mode-dj',
      title: 'Modo DJ',
      description: 'Cambia a Modo DJ para trabajar con dos decks, cargar pistas y preparar una mezcla.',
    },
    {
      selector: '#dj-deck-a',
      title: 'Deck A',
      description: 'Carga una pista, reprodúcela y controla su volumen y velocidad desde este deck.',
    },
    {
      selector: '#dj-deck-b',
      title: 'Deck B',
      description: 'Prepara otra pista en paralelo para alternar entre canciones durante la mezcla.',
    },
    {
      selector: '#dj-mixer',
      title: 'Mezclador',
      description: 'Ajusta el volumen de cada deck y mueve el crossfader para hacer la transición entre A y B.',
    },
    {
      selector: '#dj-queue',
      title: 'Cola de pistas',
      description: 'Agrega varias pistas para tenerlas preparadas. La cola y las pistas del DJ se guardan para este show en este dispositivo.',
    },
  ],
};

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ initialMode, onModeChange, onClose }) => {
  const [mode, setMode] = useState<TourMode>(initialMode);
  const [stepIndex, setStepIndex] = useState(0);
  const [rect, setRect] = useState<{ top: number; left: number; right: number; bottom: number; width: number; height: number } | null>(null);
  const steps = useMemo(() => STEPS[mode], [mode]);
  const step = steps[stepIndex];

  useEffect(() => {
    const element = document.querySelector<HTMLElement>(step.selector);
    if (!element) {
      setRect(null);
      return;
    }

    element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    let frame = 0;
    const update = () => {
      const bounds = element.getBoundingClientRect();
      setRect({
        top: bounds.top,
        left: bounds.left,
        right: bounds.right,
        bottom: bounds.bottom,
        width: bounds.width,
        height: bounds.height,
      });
    };
    frame = window.requestAnimationFrame(update);
    const delayedFrame = window.setTimeout(update, 250);
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(update);
    observer?.observe(element);

    return () => {
      window.cancelAnimationFrame(frame);
      window.clearTimeout(delayedFrame);
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
      observer?.disconnect();
    };
  }, [step.selector, mode]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key === 'ArrowRight') setStepIndex((index) => Math.min(index + 1, steps.length - 1));
      if (event.key === 'ArrowLeft') setStepIndex((index) => Math.max(index - 1, 0));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, steps.length]);

  const changeMode = (nextMode: TourMode) => {
    setMode(nextMode);
    setStepIndex(0);
    onModeChange(nextMode);
  };

  const goNext = () => {
    if (stepIndex === steps.length - 1) {
      onClose();
      return;
    }
    setStepIndex((index) => index + 1);
  };

  const pad = 10;
  const viewportWidth = typeof window === 'undefined' ? 0 : window.innerWidth;
  const viewportHeight = typeof window === 'undefined' ? 0 : window.innerHeight;
  const spotlight = rect ? {
    top: Math.max(0, rect.top - pad),
    left: Math.max(0, rect.left - pad),
    right: Math.min(viewportWidth, rect.right + pad),
    bottom: Math.min(viewportHeight, rect.bottom + pad),
  } : null;
  const showCardAtTop = spotlight ? spotlight.bottom > viewportHeight * 0.55 : false;

  return (
    <>
      {spotlight ? (
        <>
          <div aria-hidden="true" className="fixed inset-x-0 top-0 z-[80] bg-black/65" style={{ height: spotlight.top }} />
          <div aria-hidden="true" className="fixed bottom-0 left-0 z-[80] bg-black/65" style={{ top: spotlight.top, width: spotlight.left, height: Math.max(0, spotlight.bottom - spotlight.top) }} />
          <div aria-hidden="true" className="fixed right-0 top-0 z-[80] bg-black/65" style={{ top: spotlight.top, width: Math.max(0, viewportWidth - spotlight.right), height: Math.max(0, spotlight.bottom - spotlight.top) }} />
          <div aria-hidden="true" className="fixed inset-x-0 bottom-0 z-[80] bg-black/65" style={{ height: Math.max(0, viewportHeight - spotlight.bottom) }} />
          <div aria-hidden="true" className="fixed z-[81] rounded-xl border-2 border-cyan-300 shadow-[0_0_0_4px_rgba(34,211,238,0.2)]" style={{ top: spotlight.top, left: spotlight.left, width: Math.max(0, spotlight.right - spotlight.left), height: Math.max(0, spotlight.bottom - spotlight.top), pointerEvents: 'auto' }} />
        </>
      ) : (
        <div aria-hidden="true" className="fixed inset-0 z-[80] bg-black/65" />
      )}

      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="fixed z-[82] w-[calc(100vw-1.5rem)] max-w-xl rounded-2xl border border-cyan-500/50 bg-[#111827] p-4 text-slate-100 shadow-2xl sm:p-5"
        style={{
          left: '50%',
          transform: 'translateX(-50%)',
          top: showCardAtTop ? 'max(env(safe-area-inset-top), 0.75rem)' : undefined,
          bottom: showCardAtTop ? undefined : 'max(env(safe-area-inset-bottom), 0.75rem)',
        }}
      >
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-2.5">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-950/50 text-cyan-200">
              <CircleHelp className="h-5 w-5" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-300">Tutorial TAN FX · {stepIndex + 1} de {steps.length}</p>
              <h2 id="tour-title" className="mt-0.5 text-lg font-bold text-white">{step.title}</h2>
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label="Cerrar tutorial" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-3 flex gap-2" role="group" aria-label="Recorrido por modo">
          <button type="button" aria-pressed={mode === 'pads'} onClick={() => changeMode('pads')} className={`min-h-9 rounded-lg border px-3 text-xs font-bold transition ${mode === 'pads' ? 'border-cyan-400 bg-cyan-950/50 text-cyan-100' : 'border-slate-700 text-slate-400 hover:text-white'}`}>Recorrido Pads</button>
          <button type="button" aria-pressed={mode === 'dj'} onClick={() => changeMode('dj')} className={`min-h-9 rounded-lg border px-3 text-xs font-bold transition ${mode === 'dj' ? 'border-violet-400 bg-violet-950/50 text-violet-100' : 'border-slate-700 text-slate-400 hover:text-white'}`}>Recorrido DJ</button>
        </div>

        <p className="min-h-12 text-sm leading-relaxed text-slate-300">{step.description}</p>
        {!rect && <p className="mt-1 text-xs text-amber-300">Este control no está visible en esta vista. Puedes cambiar de recorrido arriba.</p>}

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
          <button type="button" onClick={onClose} className="min-h-10 rounded-lg px-3 text-xs font-semibold text-slate-400 hover:text-white">Saltar tutorial</button>
          <div className="flex gap-2">
            <button type="button" disabled={stepIndex === 0} onClick={() => setStepIndex((index) => Math.max(0, index - 1))} className="flex min-h-10 items-center gap-1 rounded-lg border border-slate-700 px-3 text-xs font-bold text-slate-300 hover:border-slate-500 disabled:opacity-40"><ArrowLeft className="h-4 w-4" /> Anterior</button>
            <button type="button" onClick={goNext} className="flex min-h-10 items-center gap-1 rounded-lg bg-cyan-600 px-3 text-xs font-bold text-white hover:bg-cyan-500">{stepIndex === steps.length - 1 ? 'Finalizar' : 'Siguiente'}{stepIndex < steps.length - 1 && <ArrowRight className="h-4 w-4" />}</button>
          </div>
        </div>
      </section>
    </>
  );
};
