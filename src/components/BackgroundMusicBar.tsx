import React, { useRef } from 'react';
import { Play, Pause, Square, RotateCw, Volume2, Flame, Upload, Music, ArrowDown, ChevronDown, ChevronUp } from 'lucide-react';
import { BgmConfig, BgmPlaybackStatus } from '../types';

interface BackgroundMusicBarProps {
  config: BgmConfig;
  status: BgmPlaybackStatus;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onVolumeChange: (vol: number) => void;
  onLoopToggle: (loop: boolean) => void;
  onDuckLevelChange: (level: number) => void;
  onFadeOut: (seconds: number) => void;
  onLoadTrack: (file: File) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
}

export const BackgroundMusicBar: React.FC<BackgroundMusicBarProps> = ({
  config,
  status,
  onPlay,
  onPause,
  onStop,
  onVolumeChange,
  onLoopToggle,
  onDuckLevelChange,
  onFadeOut,
  onLoadTrack,
  isOpen,
  onToggleOpen,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const formatTime = (secs: number) => {
    if (!secs || isNaN(secs)) return '00:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onLoadTrack(file);
    }
  };

  return (
    <div
      id="background-music-section"
      className={`relative select-none border-t-2 transition-all shadow-[0_-10px_35px_rgba(0,0,0,0.3)] ${
        status.isPlaying
          ? 'border-cyan-400 bg-gradient-to-r from-[#10212a] via-[#101722] to-[#0c1018]'
          : 'border-cyan-500/70 bg-gradient-to-r from-[#111b27] via-[#0e141e] to-[#0c1018]'
      }`}
    >
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.ogg,.m4a,.aac"
        onChange={handleFile}
        className="hidden"
      />

      {/* Always-visible music dock */}
      <div className="flex min-h-[64px] items-center justify-between gap-2 border-b border-slate-700/70 bg-black/10 px-2 py-1.5 sm:min-h-[76px] sm:gap-3 sm:px-5 sm:py-2">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <button
            onClick={onToggleOpen}
            aria-expanded={isOpen}
            aria-controls="background-music-controls"
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg sm:gap-3 py-1 text-left transition hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          >
            <span className={`flex h-9 w-9 shrink-0 sm:h-11 sm:w-11 items-center justify-center rounded-xl border ${status.isPlaying ? 'border-cyan-300/60 bg-cyan-400/15 text-cyan-200' : 'border-slate-600 bg-slate-800/80 text-cyan-300'}`}>
              <Music className={`h-5 w-5 ${status.isPlaying ? 'animate-pulse' : ''}`} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span className="font-['Chakra_Petch',sans-serif] text-sm font-bold uppercase tracking-wider text-white sm:text-base">
                  Música de fondo
                </span>
                <span className="hidden text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500 lg:inline">
                  Background music
                </span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-slate-300 sm:text-sm">
                {config.fileName || 'Sin pista cargada · agrega música para ambientar tu show'}
              </span>
            </span>
            <span className={`hidden shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide sm:inline-flex ${
              status.isPlaying
                ? 'border-emerald-400/50 bg-emerald-950/70 text-emerald-300'
                : config.fileId
                  ? 'border-slate-600 bg-slate-800/80 text-slate-300'
                  : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
            }`}>
              <span className={`h-1.5 w-1.5 rounded-full ${status.isPlaying ? 'animate-pulse bg-emerald-400' : config.fileId ? 'bg-slate-400' : 'bg-amber-400'}`} />
              {status.isPlaying ? 'Sonando' : config.fileId ? 'Lista' : 'Sin pista'}
            </span>
            {isOpen ? <ChevronDown className="h-5 w-5 shrink-0 text-slate-300" /> : <ChevronUp className="h-5 w-5 shrink-0 text-slate-300" />}
          </button>

          {/* DUCKING STATUS BADGE */}
          {status.isDucked && (
            <span
              id="bgm-ducking-badge"
              className="flex items-center gap-1 rounded border border-amber-500/60 bg-amber-950/80 px-2 py-1 text-[10px] font-bold text-amber-300 animate-pulse"
              title="Auto-ducking activado: El volumen de la música está atenuado temporalmente por un efecto o voz"
            >
              <ArrowDown className="w-3 h-3 text-amber-400" />
              AUTO-DUCKING ACTIVO
            </span>
          )}

        </div>

        {/* Large, reachable controls stay visible while the panel is collapsed. */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {config.fileId && (
            <>
              {status.isPlaying ? (
                <button
                  onClick={onPause}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-amber-400/50 bg-amber-600 text-white shadow-lg transition hover:bg-amber-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  title="Pausar música"
                  aria-label="Pausar música de fondo"
                >
                  <Pause className="h-4 w-4" />
                </button>
              ) : (
                <button
                  onClick={onPlay}
                  className="flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-400/50 bg-emerald-600 text-white shadow-lg transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                  title="Reproducir música"
                  aria-label="Reproducir música de fondo"
                >
                  <Play className="h-4 w-4 fill-white" />
                </button>
              )}
              <button
                onClick={onStop}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-red-400/50 bg-red-600 text-white shadow-lg transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                title="Detener música"
                aria-label="Detener música de fondo"
              >
                <Square className="h-4 w-4 fill-white" />
              </button>
            </>
          )}

          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex h-10 items-center justify-center gap-1.5 rounded-lg border border-cyan-300 bg-cyan-500 px-2.5 text-[11px] font-extrabold uppercase tracking-wide text-slate-950 shadow-[0_0_16px_rgba(34,211,238,0.18)] transition hover:bg-cyan-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-200 sm:px-4 sm:text-xs"
            title="Cargar archivo de música"
            aria-label={config.fileId ? 'Cambiar música de fondo' : 'Cargar música de fondo'}
          >
            <Upload className="h-4 w-4" />
            <span className="sm:hidden">{config.fileId ? 'Cambiar' : 'Cargar'}</span>
            <span className="hidden sm:inline">{config.fileId ? 'Cambiar pista' : 'Cargar música'}</span>
          </button>
        </div>
      </div>

      {/* FULL PANEL WHEN EXPANDED */}
      {isOpen && (
        <div id="background-music-controls" className="grid grid-cols-1 items-center gap-3 border-t border-cyan-500/20 bg-[#0c1018] p-3 md:grid-cols-3">
          {/* TRACK INFO & PROGRESS */}
          <div className="flex flex-col space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-white truncate max-w-[200px]">
                {config.fileName || 'Sin música seleccionada'}
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {formatTime(status.currentTime)} / {formatTime(status.duration)}
              </span>
            </div>
            {/* Progress line */}
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
              <div
                className="bg-cyan-400 h-full transition-all duration-100"
                style={{ width: `${Math.min(100, Math.max(0, status.progress * 100))}%` }}
              />
            </div>
          </div>

          {/* MAIN PLAYBACK BUTTONS */}
          <div className="flex items-center justify-center gap-2">
            <button
              onClick={onPlay}
              disabled={!config.fileId}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold text-xs transition active:scale-95 ${
                status.isPlaying
                  ? 'bg-emerald-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.5)] border border-emerald-300'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
              } disabled:opacity-40 disabled:pointer-events-none`}
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>PLAY</span>
            </button>

            <button
              onClick={onPause}
              disabled={!config.fileId || !status.isPlaying}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Pause className="w-3.5 h-3.5" />
              <span>PAUSE</span>
            </button>

            <button
              onClick={onStop}
              disabled={!config.fileId}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-950/70 hover:bg-red-900 border border-red-600/70 text-red-300 font-bold text-xs transition active:scale-95 disabled:opacity-40 disabled:pointer-events-none"
            >
              <Square className="w-3.5 h-3.5 fill-red-300" />
              <span>STOP</span>
            </button>

            <button
              onClick={() => onLoopToggle(!config.loop)}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition ${
                config.loop
                  ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                  : 'bg-slate-900 border-slate-800 text-slate-500'
              }`}
              title="Bucle de música"
            >
              <RotateCw className="w-3 h-3" />
              <span>LOOP</span>
            </button>

            <button
              onClick={() => onFadeOut(2.0)}
              disabled={!status.isPlaying}
              className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-950/60 hover:bg-indigo-900 border border-indigo-600/50 text-indigo-300 text-xs font-bold transition disabled:opacity-40 disabled:pointer-events-none"
              title="Desvanecer suavemente (Fade 2s)"
            >
              <Flame className="w-3 h-3" />
              <span>FADE</span>
            </button>
          </div>

          {/* VOLUME & AUTO-DUCKING SETTINGS */}
          <div className="flex items-center justify-end gap-3">
            {/* Volume slider */}
            <div className="flex items-center gap-2">
              <Volume2 className="w-4 h-4 text-cyan-400" />
              <div className="flex flex-col">
                <span className="text-[9px] uppercase font-mono text-slate-400">
                  VOL {Math.round(config.volume * 100)}%
                </span>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={config.volume}
                  onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
                  className="w-20 sm:w-24 h-1.5 accent-cyan-400 bg-slate-700 rounded cursor-pointer"
                />
              </div>
            </div>

            {/* Duck level dropdown */}
            <div className="flex flex-col">
              <span className="text-[9px] uppercase font-mono text-slate-400">
                NIVEL DUCK
              </span>
              <select
                value={config.duckLevel}
                onChange={(e) => onDuckLevelChange(parseFloat(e.target.value))}
                className="bg-slate-800 border border-slate-700 rounded px-1.5 py-0.5 text-[10px] text-amber-300 font-bold focus:outline-none"
                title="Volumen al que baja la música cuando suena un pad con Auto-Ducking"
              >
                <option value={0.15}>15% (Fuerte)</option>
                <option value={0.25}>25% (Estándar)</option>
                <option value={0.4}>40% (Suave)</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
