import React, { useEffect, useRef, useState } from 'react';
import { Check, Disc3, Headphones, ListMusic, Music2, Pause, Play, RotateCcw, SkipBack, Square, Upload, Volume2, X } from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { storage } from '../services/storage';

type DeckId = 'A' | 'B';
interface SavedTrack { fileId: string; fileName: string; duration: number }
interface QueueTrack extends SavedTrack { queueId: string }
interface QueueLoadRequest extends QueueTrack { requestId: string }
interface DeckTrack extends SavedTrack { url: string }
interface DeckStatus { hasTrack: boolean; isPlaying: boolean; fileName: string }
interface DeckPanelProps {
  deckId: DeckId;
  storageKey: string;
  masterVolume: number;
  crossfadeGain: number;
  deckVolume: number;
  loadRequest?: QueueLoadRequest;
  pauseRequest?: number;
  onQueueLoadResult: (requestId: string, queueId: string, success: boolean) => void;
  onStatusChange: (deckId: DeckId, status: DeckStatus) => void;
}

const formatTime = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const whole = Math.floor(seconds);
  return Math.floor(whole / 60).toString().padStart(2, '0') + ':' + (whole % 60).toString().padStart(2, '0');
};

const DeckPanel: React.FC<DeckPanelProps> = ({ deckId, storageKey, masterVolume, crossfadeGain, deckVolume, loadRequest, pauseRequest, onQueueLoadResult, onStatusChange }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let source: MediaElementAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;
    let gain: GainNode | null = null;
    try {
      const context = audioEngine.initContext();
      source = context.createMediaElementSource(audio);
      analyser = context.createAnalyser();
      analyser.fftSize = 256;
      gain = context.createGain();
      source.connect(analyser);
      analyser.connect(gain);
      gain.connect(context.destination);
      analyserRef.current = analyser;
      gainNodeRef.current = gain;
      audioContextRef.current = context;
      audio.volume = 1;
    } catch (audioError) {
      console.error('Could not connect DJ deck to Web Audio:', audioError);
    }
    return () => {
      source?.disconnect();
      analyser?.disconnect();
      gain?.disconnect();
      analyserRef.current = null;
      gainNodeRef.current = null;
      audioContextRef.current = null;
    };
  }, []);
  const [track, setTrack] = useState<DeckTrack | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [rate, setRate] = useState(1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [level, setLevel] = useState(0);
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
    if (!loadRequest) return;
    let cancelled = false;
    const loadQueuedTrack = async () => {
      setIsLoading(true);
      setError('');
      try {
        const stored = await storage.getAudioBlob(loadRequest.fileId);
        if (!stored) throw new Error('No se encontró el audio guardado.');
        if (cancelled) return;
        const url = URL.createObjectURL(stored.blob);
        if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = url;
        const nextTrack: DeckTrack = {
          fileId: loadRequest.fileId,
          fileName: loadRequest.fileName,
          duration: stored.duration || loadRequest.duration,
          url,
        };
        localStorage.setItem(storageKey, JSON.stringify({
          fileId: nextTrack.fileId,
          fileName: nextTrack.fileName,
          duration: nextTrack.duration,
        } as SavedTrack));
        setTrack(nextTrack);
        setDuration(nextTrack.duration);
        setCurrentTime(0);
        onQueueLoadResult(loadRequest.requestId, loadRequest.queueId, true);
      } catch (loadError) {
        console.error('Could not load queued DJ track:', loadError);
        if (!cancelled) {
          setError('No se pudo cargar la pista de la cola. Vuelve a intentarlo.');
          onQueueLoadResult(loadRequest.requestId, loadRequest.queueId, false);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };
    void loadQueuedTrack();
    return () => { cancelled = true; };
  }, [loadRequest?.requestId, onQueueLoadResult, storageKey]);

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
    const analyser = analyserRef.current;
    if (!isPlaying || !analyser) {
      setLevel(0);
      return;
    }
    const samples = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    let lastUpdate = 0;
    const measure = (now: number) => {
      analyser.getByteFrequencyData(samples);
      const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
      const nextLevel = Math.min(1, (average / 255) * 2.2);
      if (now - lastUpdate >= 80) {
        setLevel((previous) => Math.abs(previous - nextLevel) > 0.025 ? nextLevel : previous);
        lastUpdate = now;
      }
      frame = window.requestAnimationFrame(measure);
    };
    frame = window.requestAnimationFrame(measure);
    return () => window.cancelAnimationFrame(frame);
  }, [isPlaying, track]);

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

  useEffect(() => {
    if (pauseRequest && pauseRequest > 0) pause();
  }, [pauseRequest]);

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
  const deckAccent = deckId === 'A'
    ? { panel: 'border-cyan-500/50 shadow-cyan-950/25', platter: 'border-cyan-400/50', text: 'text-cyan-300', range: 'accent-cyan-400', signal: 'from-cyan-500 to-emerald-300' }
    : { panel: 'border-violet-500/50 shadow-violet-950/25', platter: 'border-violet-400/50', text: 'text-violet-300', range: 'accent-violet-400', signal: 'from-violet-500 to-fuchsia-300' };

  return (
    <section className={'min-w-0 rounded-2xl border bg-gradient-to-br from-[#111722] to-[#0b1018] p-3 shadow-xl sm:p-4 ' + deckAccent.panel}>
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
        <div className={'relative mx-auto flex aspect-square w-full max-w-32 items-center justify-center rounded-full border-[5px] bg-[radial-gradient(circle_at_center,#182232_0%,#090c12_58%,#05070b_60%,#121824_100%)] shadow-[0_0_0_3px_#080b10,0_8px_20px_rgba(0,0,0,0.55)] sm:max-w-36 ' + deckAccent.platter}>
          <div className="absolute inset-[14%] rounded-full border border-slate-600/80 bg-[repeating-radial-gradient(circle_at_center,#111827_0,#111827_2px,#0b1018_3px,#0b1018_5px)]" />
          <Disc3 className={'relative z-10 h-10 w-10 ' + deckAccent.text + ' ' + (isPlaying ? 'animate-spin' : '')} />
          <span className={'absolute bottom-2 z-10 rounded bg-black/70 px-2 py-0.5 text-[9px] font-bold tracking-widest ' + deckAccent.text}>{rate.toFixed(2)}×</span>
        </div>

        <div className="min-w-0 space-y-3">
          <div className="min-h-12 truncate rounded-lg border border-slate-700/80 bg-[#090e17] px-3 py-2">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Music2 className={'h-4 w-4 shrink-0 ' + deckAccent.text} />
              <span className="truncate">{track?.fileName ?? 'Elige una pista de tu dispositivo'}</span>
            </div>
            <div className="mt-1 font-mono text-[11px] text-slate-500">{formatTime(currentTime)} / {formatTime(duration)}</div>
            <div className="mt-2 flex items-center gap-2" aria-label={'Nivel de audio deck ' + deckId}>
              <span className="shrink-0 text-[9px] font-bold tracking-wider text-slate-400">SEÑAL</span>
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-800" role="meter" aria-label={'Nivel de audio deck ' + deckId} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(level * 100)}>
                <div className={'h-full rounded-full bg-gradient-to-r transition-[width] duration-100 ' + deckAccent.signal}
                  style={{ width: Math.round(level * 100) + '%' }}
                />
              </div>
              <span className="w-8 text-right font-mono text-[9px] text-slate-400">{Math.round(level * 100)}%</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-2">
            <button type="button" onClick={stop} disabled={!track} aria-label={'Detener deck ' + deckId}
              className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700 disabled:opacity-40">
              <Square className="h-4 w-4 fill-current" />
            </button>
            <button type="button" onClick={isPlaying ? pause : () => void play()} disabled={!track} aria-label={isPlaying ? 'Pausar deck ' + deckId : 'Reproducir deck ' + deckId}
              className={'flex h-12 w-12 items-center justify-center rounded-full border text-slate-950 shadow-[0_0_18px_rgba(34,211,238,0.25)] transition disabled:opacity-40 ' + (deckId === 'A' ? 'border-cyan-300/70 bg-cyan-500 hover:bg-cyan-300' : 'border-violet-300/70 bg-violet-500 hover:bg-violet-300')}>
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
            disabled={!track} className={'h-2 w-full ' + deckAccent.range}
          />
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="rounded-lg border border-slate-800 bg-[#0b1018] px-3 py-2 sm:col-span-2">
          <span className="flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-400">
            <span className="flex items-center gap-1.5"><RotateCcw className="h-3 w-3" /> Velocidad</span>
            <span className={'font-mono ' + deckAccent.text}>{rate > 1 ? '+' : ''}{Math.round((rate - 1) * 100)}%</span>
          </span>
          <input aria-label={'Velocidad del deck ' + deckId} type="range" min="0.75" max="1.25" step="0.01" value={rate}
            onChange={(event) => setRate(Number(event.target.value))} className={'mt-2 h-2 w-full ' + deckAccent.range}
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
  const [queue, setQueue] = useState<QueueTrack[]>([]);
  const [queueLoading, setQueueLoading] = useState(false);
  const [queueLoadPending, setQueueLoadPending] = useState(false);
  const [loadRequests, setLoadRequests] = useState<Partial<Record<DeckId, QueueLoadRequest>>>({});
  const queueInputRef = useRef<HTMLInputElement | null>(null);
  const queueStorageKey = 'tan-fx-dj:' + showId + ':queue';
  const [deckStatuses, setDeckStatuses] = useState<Record<DeckId, DeckStatus>>({
    A: { hasTrack: false, isPlaying: false, fileName: '' },
    B: { hasTrack: false, isPlaying: false, fileName: '' },
  });
  const [pauseRequests, setPauseRequests] = useState<Record<DeckId, number>>({ A: 0, B: 0 });
  const [transitioning, setTransitioning] = useState(false);
  const [transitionDoneFrom, setTransitionDoneFrom] = useState<DeckId | null>(null);
  const transitionFrameRef = useRef<number | null>(null);

  const handleStatusChange = React.useCallback((deckId: DeckId, status: DeckStatus) => {
    setDeckStatuses((previous) => ({ ...previous, [deckId]: status }));
  }, []);

  useEffect(() => () => {
    if (transitionFrameRef.current !== null) window.cancelAnimationFrame(transitionFrameRef.current);
  }, []);

  const cancelTransition = () => {
    if (transitionFrameRef.current !== null) {
      window.cancelAnimationFrame(transitionFrameRef.current);
      transitionFrameRef.current = null;
    }
    setTransitioning(false);
    setTransitionDoneFrom(null);
  };

  const startSmoothTransition = () => {
    if (!deckStatuses.A.isPlaying || !deckStatuses.B.isPlaying || transitioning) return;
    const target: DeckId = crossfader <= 0 ? 'B' : 'A';
    const source: DeckId = target === 'A' ? 'B' : 'A';
    const startValue = crossfader;
    const endValue = target === 'A' ? -100 : 100;
    const startTime = performance.now();
    setTransitionDoneFrom(null);
    setTransitioning(true);

    const animate = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 5000);
      const eased = progress * progress * (3 - 2 * progress);
      setCrossfader(Math.round(startValue + (endValue - startValue) * eased));
      if (progress < 1) {
        transitionFrameRef.current = window.requestAnimationFrame(animate);
      } else {
        transitionFrameRef.current = null;
        setTransitioning(false);
        setTransitionDoneFrom(source);
        setPauseRequests((previous) => ({ ...previous, [source]: previous[source] + 1 }));
      }
    };
    transitionFrameRef.current = window.requestAnimationFrame(animate);
  };

  useEffect(() => {
    try {
      const saved = localStorage.getItem(queueStorageKey);
      const parsed: unknown = saved ? JSON.parse(saved) : [];
      setQueue(Array.isArray(parsed) ? parsed.filter((item): item is QueueTrack =>
        Boolean(item && typeof item === 'object' && 'queueId' in item && 'fileId' in item && 'fileName' in item)
      ) : []);
    } catch (restoreError) {
      console.error('Could not restore DJ track queue:', restoreError);
      setQueue([]);
    }
    setLoadRequests({});
    setQueueLoadPending(false);
  }, [queueStorageKey]);

  const updateQueue = (updater: (previous: QueueTrack[]) => QueueTrack[]) => {
    setQueue((previous) => {
      const next = updater(previous);
      try {
        localStorage.setItem(queueStorageKey, JSON.stringify(next));
      } catch (saveError) {
        console.error('Could not save DJ track queue:', saveError);
      }
      return next;
    });
  };

  const handleQueueFiles = async (files: FileList | null) => {
    const selected = files ? Array.from(files) : [];
    if (!selected.length) return;
    setQueueLoading(true);
    try {
      const additions: QueueTrack[] = [];
      for (const file of selected) {
        const registered = await audioEngine.registerFile(file);
        additions.push({
          queueId: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
          fileId: registered.fileId,
          fileName: file.name,
          duration: registered.duration,
        });
      }
      updateQueue((previous) => [...previous, ...additions]);
    } catch (queueError) {
      console.error('Could not add DJ queue files:', queueError);
    } finally {
      setQueueLoading(false);
      if (queueInputRef.current) queueInputRef.current.value = '';
    }
  };

  const handleQueueLoadResult = React.useCallback((requestId: string, queueId: string, success: boolean) => {
    setLoadRequests((previous) => {
      const next = { ...previous };
      (['A', 'B'] as DeckId[]).forEach((deckId) => {
        if (next[deckId]?.requestId === requestId) delete next[deckId];
      });
      return next;
    });
    setQueueLoadPending(false);
    if (success) {
      setQueue((previous) => {
        const next = previous.filter((item) => item.queueId !== queueId);
        try {
          localStorage.setItem(queueStorageKey, JSON.stringify(next));
        } catch (saveError) {
          console.error('Could not save DJ track queue:', saveError);
        }
        return next;
      });
    }
  }, [queueStorageKey]);

  const normalized = (crossfader + 100) / 200;
  const gainA = Math.cos(normalized * Math.PI / 2);
  const gainB = Math.sin(normalized * Math.PI / 2);
  const availableDeck: DeckId | null = deckStatuses.A.isPlaying && deckStatuses.B.isPlaying
    ? null
    : !deckStatuses.A.hasTrack
    ? 'A'
    : !deckStatuses.B.hasTrack
    ? 'B'
    : deckStatuses.A.isPlaying
    ? 'B'
    : deckStatuses.B.isPlaying
    ? 'A'
    : 'A';
  const nextDeck: DeckId = availableDeck ?? (deckStatuses.A.isPlaying ? 'B' : 'A');
  const nextTrackName = queue[0]?.fileName || deckStatuses[nextDeck].fileName;
  const loadNextFromQueue = () => {
    if (!queue[0] || !availableDeck || queueLoadPending) return;
    const queued = queue[0];
    const requestId = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    setQueueLoadPending(true);
    setLoadRequests((previous) => ({
      ...previous,
      [availableDeck]: { ...queued, requestId },
    }));
  };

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

        <input
          ref={queueInputRef}
          type="file"
          accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
          multiple
          className="hidden"
          onChange={(event) => void handleQueueFiles(event.target.files)}
        />

        <div data-testid="dj-layout" className="grid min-h-0 grid-cols-1 gap-3 xl:grid-cols-[minmax(0,1fr)_minmax(260px,300px)_minmax(0,1fr)] xl:items-start">
          <div id="dj-deck-a" data-testid="dj-deck-a" className="order-1 min-w-0 xl:col-start-1 xl:row-start-1">
            <DeckPanel deckId="A" storageKey={'tan-fx-dj:' + showId + ':A'} masterVolume={masterVolume} crossfadeGain={gainA} deckVolume={deckVolumeA} loadRequest={loadRequests.A} pauseRequest={pauseRequests.A} onQueueLoadResult={handleQueueLoadResult} onStatusChange={handleStatusChange} />
          </div>
          <div id="dj-deck-b" data-testid="dj-deck-b" className="order-2 min-w-0 xl:col-start-3 xl:row-start-1">
            <DeckPanel deckId="B" storageKey={'tan-fx-dj:' + showId + ':B'} masterVolume={masterVolume} crossfadeGain={gainB} deckVolume={deckVolumeB} loadRequest={loadRequests.B} pauseRequest={pauseRequests.B} onQueueLoadResult={handleQueueLoadResult} onStatusChange={handleStatusChange} />
          </div>

          <section id="dj-mixer" data-testid="dj-mixer" className="order-3 min-w-0 rounded-2xl border border-slate-700 bg-gradient-to-b from-[#111722] to-[#0b1018] p-3 shadow-xl sm:p-4 xl:col-start-2 xl:row-start-1 xl:self-center">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-950/40 text-cyan-200"><Headphones className="h-4 w-4" /></span>
                <div>
                  <h2 className="text-sm font-black tracking-widest text-white">MEZCLADOR</h2>
                  <p className="text-[10px] text-slate-400">Control independiente de A y B</p>
                </div>
              </div>
              <button type="button" onClick={() => { cancelTransition(); setCrossfader(0); }} aria-label="Centrar crossfader"
                className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 text-[10px] font-bold text-slate-200 hover:bg-slate-700">
                <RotateCcw className="h-3.5 w-3.5" /> CENTRO
              </button>
            </div>

            <div className="mb-3 grid grid-cols-2 gap-2 xl:grid-cols-1">
              <label className="min-w-0 rounded-xl border border-cyan-500/30 bg-cyan-950/30 p-2.5">
                <span className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-black tracking-wider text-cyan-200"><Volume2 className="h-4 w-4 shrink-0" /> DECK A</span>
                  <span className="font-mono text-xs font-bold text-cyan-200">{Math.round(deckVolumeA * 100)}%</span>
                </span>
                <input aria-label="Volumen del deck A, desliza a la izquierda para disminuir" type="range" min="0" max="1" step="0.01" value={deckVolumeA}
                  onChange={(event) => setDeckVolumeA(Number(event.target.value))} className="mt-2 h-3 w-full accent-cyan-400"
                />
                <span className="mt-0.5 flex justify-between text-[9px] text-slate-400"><span>← BAJAR</span><span>SUBIR →</span></span>
              </label>
              <label className="min-w-0 rounded-xl border border-violet-500/30 bg-violet-950/30 p-2.5">
                <span className="flex items-center justify-between gap-1">
                  <span className="flex items-center gap-1.5 text-xs font-black tracking-wider text-violet-200"><Volume2 className="h-4 w-4 shrink-0" /> DECK B</span>
                  <span className="font-mono text-xs font-bold text-violet-200">{Math.round(deckVolumeB * 100)}%</span>
                </span>
                <input aria-label="Volumen del deck B" type="range" min="0" max="1" step="0.01" value={deckVolumeB}
                  onChange={(event) => setDeckVolumeB(Number(event.target.value))} className="mt-2 h-3 w-full accent-violet-400"
                />
                <span className="mt-0.5 flex justify-between text-[9px] text-slate-400"><span>← BAJAR</span><span>SUBIR →</span></span>
              </label>
            </div>

            <label className="block rounded-xl border border-slate-700 bg-[#090e17] px-3 py-3">
              <span className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-widest text-slate-300"><span>Crossfader</span><span>A ↔ B</span></span>
              <input aria-label="Crossfader entre deck A y deck B" type="range" min="-100" max="100" step="1" value={crossfader}
                onChange={(event) => {
                  cancelTransition();
                  setCrossfader(Number(event.target.value));
                }} className="h-4 w-full accent-cyan-400"
              />
              <span className="mt-0.5 flex justify-between font-mono text-[10px] text-slate-400"><span className="text-cyan-300">A</span><span>CENTRO</span><span className="text-violet-300">B</span></span>
            </label>
            <button type="button" onClick={transitioning ? cancelTransition : startSmoothTransition}
              disabled={!transitioning && !(deckStatuses.A.isPlaying && deckStatuses.B.isPlaying)}
              className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/40 bg-cyan-950/40 px-3 text-[10px] font-black tracking-wide text-cyan-100 transition hover:bg-cyan-900/50 disabled:cursor-not-allowed disabled:opacity-45">
              <Play className="h-4 w-4 fill-current" />
              {transitioning ? 'CANCELAR TRANSICIÓN' : 'TRANSICIÓN SUAVE · 5 SEG'}
            </button>
            {!transitioning && !(deckStatuses.A.isPlaying && deckStatuses.B.isPlaying) && (
              <p className="mt-2 text-center text-[10px] leading-4 text-slate-400">Reproduce ambas pistas para mezclar entre ellas.</p>
            )}
            {transitionDoneFrom && (
              <p className="mt-2 text-center text-[10px] font-bold text-emerald-300">Transición lista · Deck {transitionDoneFrom} pausado.</p>
            )}
            <div className="mt-3 flex min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-800 bg-black/20 px-2.5 py-2">
              <p className="min-w-0 truncate text-[10px] text-slate-300" title={nextTrackName || 'Carga una pista en el deck libre'}>
                Siguiente: {nextTrackName || 'agrega una pista a la cola'}
              </p>
              {queue.length > 0 && availableDeck && (
                <button type="button" onClick={loadNextFromQueue} disabled={queueLoadPending}
                  className="min-h-9 shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-2 text-[9px] font-bold text-emerald-200 hover:bg-emerald-900/50 disabled:opacity-50">
                  {queueLoadPending ? 'CARGANDO…' : deckStatuses[availableDeck].hasTrack ? 'REEMPLAZAR ' + availableDeck : 'CARGAR EN ' + availableDeck}
                </button>
              )}
            </div>
          </section>
        </div>

        <section id="dj-queue" className="rounded-2xl border border-slate-700 bg-[#111722] p-3 shadow-lg sm:p-4" aria-label="Cola de pistas">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <ListMusic className="h-5 w-5 shrink-0 text-cyan-300" />
              <h2 className="truncate text-sm font-black tracking-widest text-white">COLA DE PISTAS</h2>
              <span className="rounded-md bg-slate-800 px-2 py-1 text-xs font-bold text-slate-300">{queue.length}</span>
              <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-950/30 px-2 py-1 text-[9px] font-bold text-emerald-300">
                <Check className="h-3 w-3" /> GUARDADA
              </span>
            </div>
            <button type="button" onClick={() => queueInputRef.current?.click()} disabled={queueLoading}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-900/50 disabled:opacity-60">
              <Upload className="h-4 w-4" /> {queueLoading ? 'AGREGANDO…' : 'AGREGAR PISTAS'}
            </button>
          </div>
          {queue.length === 0 ? (
            <p className="rounded-lg border border-dashed border-slate-700 px-3 py-5 text-center text-sm text-slate-400">
              Agrega varios archivos de audio y prepara el deck siguiente cuando quieras.
            </p>
          ) : (
            <ol className="space-y-2">
              {queue.map((item, index) => (
                <li key={item.queueId} className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-800 bg-[#090e17] px-3 py-2">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-slate-800 font-mono text-xs font-bold text-cyan-200">{index + 1}</span>
                  <Music2 className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-200" title={item.fileName}>{item.fileName}</span>
                  <span className="shrink-0 font-mono text-xs text-slate-400">{formatTime(item.duration)}</span>
                  <button type="button" onClick={() => updateQueue((previous) => previous.filter((track) => track.queueId !== item.queueId))}
                    aria-label={'Quitar ' + item.fileName + ' de la cola'}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-950/50 hover:text-red-300">
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </section>

        <p className="flex items-center justify-center gap-2 pb-2 text-center text-[10px] text-slate-600">
          <Music2 className="h-3.5 w-3.5" />
          La lista, las pistas de los decks y los archivos de audio se guardan automáticamente para este show en este dispositivo y navegador.
        </p>
      </div>
    </main>
  );
};
