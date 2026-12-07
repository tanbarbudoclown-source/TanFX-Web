import React, { useEffect, useRef, useState } from 'react';
import { Disc3, Headphones, Music2, Pause, Play, RotateCcw, SkipBack, Square, Upload, Volume2 } from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { storage } from '../services/storage';

type DeckId = 'A' | 'B';
interface SavedTrack { fileId: string; fileName: string; duration: number }
interface DeckTrack extends SavedTrack { url: string }
interface DeckStatus { hasTrack: boolean; isPlaying: boolean; fileName: string }
interface DeckPanelProps {
  deckId: DeckId;
  storageKey: string;
  masterVolume: number;
  crossfadeGain: number;
  deckVolume: number;
  onStatusChange: (deckId: DeckId, status: DeckStatus) => void;
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60).toString().padStart(2, '0') + ':' + (whole % 60).toString().padStart(2, '0');
};

const DeckPanel: React.FC<DeckPanelProps> = ({ deckId, storageKey, masterVolume, crossfadeGain, deckVolume, onStatusChange }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let source: MediaElementAudioSourceNode | null = null;
    let gain: GainNode | null = null;
    try {
      const context = audioEngine.initContext();
      source = context.createMediaElementSource(audio);
      gain = context.createGain();
      source.connect(gain);
      gain.connect(context.destination);
      gainNodeRef.current = gain;
      audioContextRef.current = context;
      audio.volume = 1;
    } catch (audioError) {
      console.error('Could not connect DJ deck to Web Audio:', audioError);
    }
    return () => {
      source?.disconnect();
      gain?.disconnect();
      gainNodeRef.current = null;
      audioContextRef.current = null;
    };
  }, []);
  const [track, setTrack] = useState<DeckTrack | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const restoreTrack = async () => {
      try {
        const saved = localStorage.getItem(storageKey);
        if (!saved) return;
        const metadata = JSON.parse(saved) as SavedTrack;
        if (!metadata.fileId || !metadata.fileName) return;
        const stored = await storage.getAudioBlob(metadata.fileId);
        if (!stored || cancelled) return;
        const url = URL.createObjectURL(stored.blob);
        objectUrlRef.current = url;
        setTrack({ ...metadata, url });
        setDuration(stored.duration || metadata.duration || 0);
      } catch (restoreError) {
        console.error('Could not restore DJ deck track:', restoreError);
      }
    };
    void restoreTrack();
    return () => {
      cancelled = true;
      audioRef.current?.pause();
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    };
  }, [storageKey]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
    if (!track) {
      audio.removeAttribute('src');
      audio.load();
      setCurrentTime(0);
      setDuration(0);
      return;
    }
    audio.src = track.url;
    audio.load();
    (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    setCurrentTime(0);
    setDuration(track.duration);
  }, [track]);

  useEffect(() => {
    const audio = audioRef.current;
    const gain = gainNodeRef.current;
    const context = audioContextRef.current;
    if (!audio) return;
    audio.volume = 1;
    audio.playbackRate = rate;
    (audio as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true;
    if (gain && context) {
      const nextGain = Math.max(0, Math.min(1, masterVolume * deckVolume * crossfadeGain));
      gain.gain.setTargetAtTime(nextGain, context.currentTime, 0.025);
    }
  }, [masterVolume, deckVolume, crossfadeGain, rate]);

  useEffect(() => {
    onStatusChange(deckId, { hasTrack: Boolean(track), isPlaying, fileName: track?.fileName ?? '' });
  }, [deckId, track, isPlaying, onStatusChange]);

  const handleLoad = async (file?: File) => {
    if (!file) return;
    setIsLoading(true);
    setError('');
    try {
      const registered = await audioEngine.registerFile(file);
      const url = URL.createObjectURL(file);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      const nextTrack: DeckTrack = { fileId: registered.fileId, fileName: file.name, duration: registered.duration, url };
      localStorage.setItem(storageKey, JSON.stringify({
        fileId: nextTrack.fileId,
        fileName: nextTrack.fileName,
        duration: nextTrack.duration,
      } as SavedTrack));
      setTrack(nextTrack);
      setDuration(registered.duration);
      setCurrentTime(0);
    } catch (loadError) {
      console.error('Could not load DJ track:', loadError);
      setError('No se pudo cargar. Prueba con MP3, WAV, OGG o M4A.');
    } finally {
      setIsLoading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const play = async () => {
    const audio = audioRef.current;
    if (!audio || !track) return;
    setError('');
    try {
      audioEngine.initContext();
      await audio.play();
      setIsPlaying(true);
    } catch {
      setError('Toca reproducir otra vez para iniciar el audio.');
    }
  };

  const pause = () => {
    audioRef.current?.pause();
    setIsPlaying(false);
  };

  const stop = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  };

  const clearTrack = () => {
    stop();
    localStorage.removeItem(storageKey);
    setTrack(null);
    setError('');
  };

  const seek = (value: number) => {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = value;
    setCurrentTime(value);
  };

  const statusClass = isPlaying ? (deckId === 'A' ? 'bg-cyan-400 shadow-[0_0_12px_#22d3ee]' : 'bg-violet-400 shadow-[0_0_12px_#a78bfa]') : 'bg-slate-600';

  return (
    <section className={'min-w-0 rounded-2xl border bg-gradient-to-br from-[#111722] to-[#0b1018] p-3 shadow-xl sm:p-4 ' + (deckId === 'A' ? 'border-cyan-500/40 shadow-cyan-950/20' : 'border-violet-500/40 shadow-violet-950/20')}>
      <audio ref={audioRef} preload="metadata"
        onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
        onLoadedMetadata={(event) => setDuration(event.currentTarget.duration || 0)}
        onEnded={() => setIsPlaying(false)}
      />
      <input ref={inputRef} type="file" accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac" className="hidden"
        onChange={(event) => void handleLoad(event.target.files?.[0])}
      />

      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className={'h-2.5 w-2.5 rounded-full ' + statusClass} />
            <h2 className="font-['Chakra_Petch',sans-serif] text-lg font-black tracking-widest text-white">DECK {deckId}</h2>
          </div>
          <p className="ml-4 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">
            {isPlaying ? 'Al aire' : track ? 'Listo para mezclar' : 'Sin pista'}
          </p>
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} disabled={isLoading}
          className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-cyan-500/50 bg-cyan-950/50 px-3 text-xs font-black tracking-wide text-cyan-200 transition hover:bg-cyan-900/70 disabled:opacity-60">
          <Upload className="h-4 w-4" />{isLoading ? 'CARGANDO' : track ? 'CAMBIAR PISTA' : 'CARGAR PISTA'}
        </button>
      </div>

      <div className="grid grid-cols-[minmax(90px,128px)_1fr] items-center gap-3 sm:grid-cols-[144px_1fr]">
        <div className="relative mx-auto flex aspect-square w-full max-w-32 items-center justify-center rounded-full border-[5px] border-slate-700 bg-[radial-gradient(circle_at_center,#182232_0%,#090c12_58%,#05070b_60%,#121824_100%)] shadow-[0_0_0_3px_#080b10,0_8px_20px_rgba(0,0,0,0.55)] sm:max-w-36">
          <div className="absolute inset-[14%] rounded-full border border-slate-600/80 bg-[repeating-radial-gradient(circle_at_center,#111827_0,#111827_2px,#0b1018_3px,#0b1018_5px)]" />
          <Disc3 className={'relative z-10 h-10 w-10 text-cyan-300 ' + (isPlaying ? 'animate-spin' : '')} />
          <span className="absolute bottom-2 z-10 rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold tracking-widest text-cyan-200">{rate.toFixed(2)}×</span>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="min-h-12 truncate rounded-lg border border-slate-700/80 bg-[#090e17] px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Music2 className="h-4 w-4 shrink-0 text-cyan-400" />
              <span className="truncate">{track?.fileName ?? 'Elige una pista de tu dispositivo'}</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-500">{formatTime(currentTime)} / {formatTime(duration)}</div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={stop} disabled={!track} aria-label={'Detener deck ' + deckId}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40">
              <Square className="h-4 w-4 fill-current" />
            </button>
            <button type="button" onClick={isPlaying ? pause : () => void play()} disabled={!track} aria-label={isPlaying ? 'Pausar deck ' + deckId : 'Reproducir deck ' + deckId}
              className="flex h-12 w-12 items-center justify-center rounded-full border border-cyan-300/70 bg-cyan-500 text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.25)] transition hover:bg-cyan-300 disabled:opacity-40">
              {isPlaying ? <Pause className="h-5 w-5 fill-current" /> : <Play className="ml-0.5 h-5 w-5 fill-current" />}
            </button>
            <button type="button" onClick={() => { if (audioRef.current) audioRef.current.currentTime = 0; setCurrentTime(0); void play(); }} disabled={!track}
              aria-label={'Volver al inicio del deck ' + deckId}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40">
              <SkipBack className="h-4 w-4" />
            </button>
            {track && <button type="button" onClick={clearTrack} aria-label={'Quitar pista del deck ' + deckId} className="ml-1 px-2 py-2 text-[10px] font-bold text-slate-500 hover:text-red-300">QUITAR</button>}
          </div>

          <input aria-label={'Posición de pista deck ' + deckId} type="range" min="0" max={duration || 1} step="0.1"
            value={Math.min(currentTime, duration || 1)} onChange={(event) => seek(Number(event.target.value))}
            disabled={!track} className="h-2 w-full accent-cyan-400"
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="rounded-lg border border-slate-800 bg-[#0b1018] px-3 py-2">
          <span className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span className="flex items-center gap-1.5"><RotateCcw className="h-3 w-3" /> Velocidad</span>
            <span className="font-mono text-cyan-300">{rate > 1 ? '+' : ''}{Math.round((rate - 1) * 100)}%</span>
          </span>
          <input aria-label={'Velocidad del deck ' + deckId} type="range" min="0.75" max="1.25" step="0.01" value={rate}
            onChange={(event) => setRate(Number(event.target.value))} className="mt-2 h-2 w-full accent-cyan-400"
          />
          <span className="mt-1 flex justify-between text-[9px] font-mono text-slate-600"><span>-25%</span><span>100%</span><span>+25%</span></span>
        </label>

      </div>

      {error && <p role="status" className="mt-2 text-xs text-amber-300">{error}</p>}
    </section>
  );
};

interface DjModeProps {
  showId: string;
  masterVolume: number;
  onMasterVolumeChange: (volume: number) => void;
}

export const DjMode: React.FC<DjModeProps> = ({ showId, masterVolume, onMasterVolumeChange }) => {
  const [crossfader, setCrossfader] = useState(0);
  const [deckVolumeA, setDeckVolumeA] = useState(0.85);
  const [deckVolumeB, setDeckVolumeB] = useState(0.85);
  const [deckStatuses, setDeckStatuses] = useState<Record<DeckId, DeckStatus>>({
    A: { hasTrack: false, isPlaying: false, fileName: '' },
    B: { hasTrack: false, isPlaying: false, fileName: '' },
  });

  const handleStatusChange = React.useCallback((deckId: DeckId, status: DeckStatus) => {
    setDeckStatuses((previous) => ({ ...previous, [deckId]: status }));
  }, []);

  const normalized = (crossfader + 100) / 200;
  const gainA = Math.cos(normalized * Math.PI / 2);
  const gainB = Math.sin(normalized * Math.PI / 2);
  const nextDeck: DeckId = deckStatuses.A.isPlaying ? 'B' : 'A';
  const nextTrack = deckStatuses[nextDeck];

  return (
    <main className="flex min-h-0 flex-1 flex-col overflow-auto bg-[#090c12] p-3 sm:p-5">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-4">
        <div className="flex flex-wrap items-end justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-cyan-400">TAN FX • REPRODUCTOR DJ</p>
            <h1 className="font-['Chakra_Petch',sans-serif] text-xl font-black tracking-wide text-white sm:text-2xl">MEZCLA DE DOS DECKS</h1>
          </div>
          <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#111722] px-3 py-2">
            <Volume2 className="h-4 w-4 text-cyan-400" />
            <span className="text-[10px] font-bold text-slate-400">MASTER</span>
            <input aria-label="Volumen master DJ" type="range" min="0" max="1" step="0.01" value={masterVolume}
              onChange={(event) => onMasterVolumeChange(Number(event.target.value))} className="w-20 accent-cyan-400 sm:w-28"
            />
            <span className="w-8 text-right font-mono text-xs text-cyan-200">{Math.round(masterVolume * 100)}%</span>
          </div>
        </div>

        <div className="grid min-h-0 grid-cols-1 gap-3 xl:grid-cols-2">
          <DeckPanel deckId="A" storageKey={'tan-fx-dj:' + showId + ':A'} masterVolume={masterVolume} crossfadeGain={gainA} deckVolume={deckVolumeA} onStatusChange={handleStatusChange} />

          <DeckPanel deckId="B" storageKey={'tan-fx-dj:' + showId + ':B'} masterVolume={masterVolume} crossfadeGain={gainB} deckVolume={deckVolumeB} onStatusChange={handleStatusChange} />

          <section className="grid grid-cols-1 gap-3 rounded-2xl border border-slate-700 bg-gradient-to-br from-[#121a28] to-[#0b1018] p-3 shadow-xl sm:grid-cols-[minmax(0,1fr)_minmax(260px,1.25fr)_minmax(0,1fr)] sm:items-center sm:p-4 xl:col-span-2">
            <label className="rounded-xl border border-cyan-500/30 bg-cyan-950/20 p-3">
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-black tracking-widest text-cyan-200"><Volume2 className="h-4 w-4" /> VOLUMEN DECK A</span>
                <span className="rounded-md bg-cyan-400/10 px-2 py-1 font-mono text-sm font-bold text-cyan-200">{Math.round(deckVolumeA * 100)}%</span>
              </span>
              <input aria-label="Volumen del deck A, desliza a la izquierda para disminuir" type="range" min="0" max="1" step="0.01" value={deckVolumeA}
                onChange={(event) => setDeckVolumeA(Number(event.target.value))} className="mt-3 h-3 w-full accent-cyan-400"
              />
              <span className="mt-1 flex justify-between text-[10px] text-slate-500"><span>← BAJAR A</span><span>SUBIR A →</span></span>
            </label>

            <div className="rounded-xl border border-slate-700 bg-[#090e17] p-3 sm:px-4">
              <div className="mb-3 flex items-center justify-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full border border-violet-500/40 bg-violet-950/40 text-violet-300"><Headphones className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-black tracking-widest text-white">MEZCLADOR</h2>
                  <p className="text-[10px] text-slate-500">Control independiente de cada deck</p>
                </div>
              </div>
              <label className="block rounded-lg border border-slate-800 bg-black/20 p-3">
                <span className="mb-2 flex justify-between text-[10px] font-bold uppercase tracking-wider">
                  <span className="text-cyan-300">Deck A</span><span className="text-violet-300">Deck B</span>
                </span>
                <input aria-label="Crossfader entre deck A y deck B" type="range" min="-100" max="100" step="1" value={crossfader}
                  onChange={(event) => setCrossfader(Number(event.target.value))} className="w-full accent-cyan-400"
                />
                <span className="mt-1 flex justify-between font-mono text-[9px] text-slate-500"><span>A</span><span>CENTRO</span><span>B</span></span>
              </label>
              <p className="mt-2 text-center text-[10px] text-slate-500">Al moverlo hacia B, A baja; hacia A, B baja.</p>
              <button type="button" onClick={() => setCrossfader(0)}
                className="mt-2 inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2 text-[10px] font-bold text-slate-300 hover:bg-slate-700">
                <RotateCcw className="h-3.5 w-3.5" /> CENTRAR MEZCLA
              </button>
              <div className="mt-3 rounded-lg bg-violet-950/20 p-2 text-center">
                <p className="text-[9px] font-bold uppercase tracking-widest text-slate-500">Siguiente deck</p>
                <p className="mt-1 truncate text-xs text-violet-200">{nextTrack.fileName || 'Carga una pista en el otro deck'}</p>
                {nextTrack.hasTrack && !nextTrack.isPlaying && <p className="mt-1 text-[9px] font-bold text-emerald-400">LISTO PARA REPRODUCIR</p>}
              </div>
            </div>

            <label className="rounded-xl border border-violet-500/30 bg-violet-950/20 p-3">
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-black tracking-widest text-violet-200"><Volume2 className="h-4 w-4" /> VOLUMEN DECK B</span>
                <span className="rounded-md bg-violet-400/10 px-2 py-1 font-mono text-sm font-bold text-violet-200">{Math.round(deckVolumeB * 100)}%</span>
              </span>
              <input aria-label="Volumen del deck B" type="range" min="0" max="1" step="0.01" value={deckVolumeB}
                onChange={(event) => setDeckVolumeB(Number(event.target.value))} className="mt-3 h-3 w-full accent-violet-400"
              />
              <span className="mt-1 flex justify-between text-[10px] text-slate-500"><span>← BAJAR B</span><span>SUBIR B →</span></span>
            </label>
          </section>
        </div>

        <p className="flex items-center justify-center gap-2 pb-2 text-center text-[10px] text-slate-600">
          <Music2 className="h-3.5 w-3.5" />
          Las pistas se cargan desde este dispositivo y quedan guardadas para este show en este navegador.
        </p>
      </div>
    </main>
  );
};
