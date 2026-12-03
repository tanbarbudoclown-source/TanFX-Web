import React, { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, FileText, ListMusic, Play, Plus, Trash2, X } from 'lucide-react';
import { Bank, ShowCue } from '../types';

interface CueSequenceBarProps {
  banks: Bank[];
  cues: ShowCue[];
  notes: string;
  currentCueIndex: number;
  isEditingLocked: boolean;
  onChange: (cues: ShowCue[]) => void;
  onNotesChange: (notes: string) => void;
  onPlayCue: (cue: ShowCue, index: number) => void;
  onSelectCue: (index: number) => void;
}

const cueKey = (bankId: string, padId: string) => `${bankId}::${padId}`;

export const CueSequenceBar: React.FC<CueSequenceBarProps> = ({
  banks,
  cues,
  notes,
  currentCueIndex,
  isEditingLocked,
  onChange,
  onNotesChange,
  onPlayCue,
  onSelectCue,
}) => {
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isNotesOpen, setIsNotesOpen] = useState(false);
  const [selectedPad, setSelectedPad] = useState('');
  const resolvedCues = useMemo(() => cues.map((cue) => {
    const bank = banks.find((item) => item.id === cue.bankId);
    const pad = bank?.pads.find((item) => item.id === cue.padId);
    return { cue, bank, pad };
  }), [banks, cues]);

  const availablePads = useMemo(() => banks.flatMap((bank) =>
    bank.pads
      .filter((pad) => Boolean(pad.fileId))
      .map((pad) => ({ bank, pad }))
  ), [banks]);

  const addCue = () => {
    const [bankId, padId] = selectedPad.split('::');
    if (!bankId || !padId) return;
    onChange([...cues, { id: `cue_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, bankId, padId }]);
    setSelectedPad('');
  };

  const moveCue = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= cues.length) return;
    const next = [...cues];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  const moveToCue = (index: number) => {
    if (index < 0 || index >= cues.length) return;
    onSelectCue(index);
    onPlayCue(cues[index], index);
  };

  const current = resolvedCues[currentCueIndex];

  return (
    <>
      <section aria-label="Lista del show" className="max-h-[40vh] shrink-0 overflow-y-auto border-y border-cyan-900/60 bg-[#101827] px-3 py-2.5 sm:px-4 xl:max-h-none xl:w-[360px] xl:border-y-0 xl:border-l xl:py-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <ListMusic className="h-4 w-4 shrink-0 text-cyan-300" />
            <span className="shrink-0 text-xs font-black uppercase tracking-wider text-cyan-100">Lista del show</span>
            <span className="shrink-0 rounded bg-slate-800 px-2 py-1 text-[10px] font-bold text-slate-400">{cues.length} CUES</span>
            {current ? (
              <span className="min-w-0 truncate text-xs text-slate-300">
                {current.pad?.name ?? 'Audio no disponible'}
                {current.bank && <span className="ml-1 text-slate-500">· {current.bank.name}</span>}
                {cues.length > 0 && <span className="ml-2 whitespace-nowrap font-bold text-cyan-300">{currentCueIndex + 1}/{cues.length}</span>}
              </span>
            ) : (
              <span className="hidden truncate text-xs text-slate-500 sm:inline">Añade sonidos en el orden de tu presentación</span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-1.5">
            <button type="button" aria-label="Cue anterior" title="Cue anterior" disabled={currentCueIndex <= 0} onClick={() => moveToCue(currentCueIndex - 1)} className="flex min-h-12 min-w-0 items-center justify-center gap-1 rounded-lg border border-slate-700 px-2 text-xs font-bold text-slate-100 hover:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-10 sm:px-2">
              <ChevronLeft className="h-5 w-5 shrink-0" /><span>Anterior</span>
            </button>
            <button type="button" aria-label="Reproducir cue actual" title="Reproducir cue actual" disabled={!current || !current.pad} onClick={() => current && current.pad && onPlayCue(current.cue, currentCueIndex)} className="flex min-h-12 min-w-0 items-center justify-center gap-1 rounded-lg bg-cyan-600 px-2 text-xs font-black text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-40 sm:min-h-10 sm:px-3">
              <Play className="h-4 w-4 shrink-0 fill-current" /><span>Reproducir</span>
            </button>
            <button type="button" aria-label="Cue siguiente" title="Cue siguiente" disabled={currentCueIndex >= cues.length - 1} onClick={() => moveToCue(currentCueIndex + 1)} className="flex min-h-12 min-w-0 items-center justify-center gap-1 rounded-lg border border-slate-700 px-2 text-xs font-bold text-slate-100 hover:border-cyan-500 disabled:cursor-not-allowed disabled:opacity-35 sm:min-h-10 sm:px-2">
              <span>Siguiente</span><ChevronRight className="h-5 w-5 shrink-0" />
            </button>
            <button type="button" onClick={() => setIsEditorOpen(true)} className="col-span-2 min-h-11 rounded-lg border border-cyan-800 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-950/70 sm:col-span-1 sm:ml-1 sm:min-h-10">
              EDITAR LISTA
            </button>
            <button type="button" aria-expanded={isNotesOpen} onClick={() => setIsNotesOpen((open) => !open)} className="col-span-1 flex min-h-11 items-center justify-center gap-1 rounded-lg border border-violet-800 px-2 text-xs font-bold text-violet-200 hover:bg-violet-950/50 sm:col-span-1 sm:min-h-10">
              <FileText className="h-4 w-4" /><span>{isNotesOpen ? 'OCULTAR' : 'NOTAS'}</span>
            </button>
          </div>
        </div>
        <div className={`${isNotesOpen ? 'block' : 'hidden xl:block'} mt-2 rounded-xl border border-violet-900/70 bg-[#0b1220] p-3`}>
            <label htmlFor="show-notes" className="mb-2 flex items-center gap-2 text-xs font-black uppercase tracking-wide text-violet-200">
              <FileText className="h-4 w-4" /> Notas y guion de música
            </label>
            <textarea
              id="show-notes"
              aria-label="Notas de esta presentación"
              value={notes}
              onChange={(event) => onNotesChange(event.target.value)}
              disabled={isEditingLocked}
              placeholder="Escribe aquí el orden de la música, indicaciones, recordatorios o notas para quienes te ayudan…"
              rows={5}
              className="w-full resize-y rounded-lg border border-slate-700 bg-slate-950 px-3 py-3 text-sm leading-6 text-slate-100 placeholder:text-slate-500 focus:border-violet-500 focus:outline-none disabled:cursor-not-allowed disabled:opacity-70"
            />
            <p className="mt-2 text-[11px] text-slate-500">{isEditingLocked ? 'Desbloquea la edición para cambiar estas notas.' : 'Se guardan automáticamente con este show y quedan disponibles sin conexión.'}</p>
        </div>
      </section>

      {isEditorOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm">
          <section role="dialog" aria-modal="true" aria-labelledby="cue-editor-title" className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#111827] text-slate-100 shadow-2xl">
            <header className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h2 id="cue-editor-title" className="font-bold text-white">Guion del show</h2>
                <p className="text-xs text-slate-400">La lista y las notas se guardan con esta presentación.</p>
              </div>
              <button type="button" aria-label="Cerrar guion" onClick={() => setIsEditorOpen(false)} className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"><X className="h-5 w-5" /></button>
            </header>
            <div className="space-y-3 overflow-y-auto p-4">
              {!isEditingLocked && (
                <div className="flex gap-2">
                  <select aria-label="Seleccionar sonido para añadir al guion" value={selectedPad} onChange={(event) => setSelectedPad(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white">
                    <option value="">Elige un sonido cargado…</option>
                    {availablePads.map(({ bank, pad }) => <option key={cueKey(bank.id, pad.id)} value={cueKey(bank.id, pad.id)}>{bank.name} · {pad.name}</option>)}
                  </select>
                  <button type="button" onClick={addCue} disabled={!selectedPad} className="flex items-center gap-1 rounded-lg bg-cyan-600 px-3 text-sm font-bold text-white hover:bg-cyan-500 disabled:opacity-40"><Plus className="h-4 w-4" />Añadir</button>
                </div>
              )}
              {isEditingLocked && <p className="rounded-lg border border-amber-900/60 bg-amber-950/30 p-3 text-xs text-amber-200">Desbloquea la edición para modificar el guion.</p>}
              {cues.length === 0 ? <p className="rounded-lg border border-dashed border-slate-700 p-6 text-center text-sm text-slate-500">Todavía no hay cues. Elige un sonido cargado para crear el orden de la presentación.</p> : (
                <ol className="space-y-2">
                  {resolvedCues.map(({ cue, bank, pad }, index) => (
                    <li key={cue.id} className={`flex items-center gap-2 rounded-xl border p-2 ${index === currentCueIndex ? 'border-cyan-600 bg-cyan-950/30' : 'border-slate-800 bg-slate-900/60'}`}>
                      <span className="w-7 shrink-0 text-center text-xs font-black text-cyan-300">{index + 1}</span>
                      <button type="button" disabled={!pad} onClick={() => moveToCue(index)} className="min-w-0 flex-1 truncate text-left text-sm text-slate-100 disabled:text-slate-500">{pad ? <>{pad.name}<span className="ml-2 text-xs text-slate-500">{bank?.name}</span></> : 'Sonido no disponible · elimínalo del guion'}</button>
                      {!isEditingLocked && <div className="flex shrink-0 items-center gap-1">
                        <button type="button" aria-label={`Mover cue ${index + 1} arriba`} disabled={index === 0} onClick={() => moveCue(index, -1)} className="rounded p-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-25"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Mover cue ${index + 1} abajo`} disabled={index === cues.length - 1} onClick={() => moveCue(index, 1)} className="rounded p-1.5 text-slate-400 hover:bg-slate-800 disabled:opacity-25"><ArrowDown className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Eliminar cue ${index + 1}`} onClick={() => onChange(cues.filter((item) => item.id !== cue.id))} className="rounded p-1.5 text-rose-400 hover:bg-rose-950/70"><Trash2 className="h-4 w-4" /></button>
                      </div>}
                    </li>
                  ))}
                </ol>
              )}
            </div>
            <footer className="flex justify-end border-t border-slate-800 p-3">
              <button type="button" onClick={() => setIsEditorOpen(false)} className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-bold hover:bg-slate-600">Listo</button>
            </footer>
          </section>
        </div>
      )}
    </>
  );
};
