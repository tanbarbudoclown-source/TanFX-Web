import React, { useContext } from 'react';
import { Volume2, VolumeX, Square, Pause, Flame, Lock, Unlock, FolderOpen, Info, Music, Headphones, ShieldCheck, Waves, Search } from 'lucide-react';
import { PWAInstallButton } from './PWAInstallButton';
import { AuthUiContext } from '../auth/AccessGate';

export type ConsoleMode = 'pads' | 'dj';

interface ConsoleModeSwitchProps {
  consoleMode: ConsoleMode;
  onChange: (mode: ConsoleMode) => void;
  padTransitionEnabled: boolean;
  onTogglePadTransition: () => void;
}

export const ConsoleModeSwitch: React.FC<ConsoleModeSwitchProps> = ({ consoleMode, onChange, padTransitionEnabled, onTogglePadTransition }) => (
  <nav aria-label="Seleccionar modo de TAN FX" className="inline-flex shrink-0 items-center rounded-xl border border-slate-700 bg-slate-950/90 p-1">
    <button type="button" aria-pressed={consoleMode === 'pads'} onClick={() => onChange('pads')}
      className={`min-h-10 rounded-lg px-3 sm:px-4 text-[10px] sm:text-xs font-black tracking-wide transition ${consoleMode === 'pads' ? 'border border-cyan-400/80 bg-cyan-950/70 text-cyan-200' : 'border border-transparent text-slate-400 hover:text-white'}`}
      title="Mostrar pads de efectos">
      <span className="sm:hidden">PADS</span><span className="hidden sm:inline">PADS DE EFECTOS</span>
    </button>
    <button type="button" aria-pressed={consoleMode === 'dj'} onClick={() => onChange('dj')}
      className={`min-h-10 rounded-lg px-3 sm:px-4 text-[10px] sm:text-xs font-black tracking-wide transition ${consoleMode === 'dj' ? 'border border-violet-400/80 bg-violet-950/70 text-violet-200' : 'border border-transparent text-slate-400 hover:text-white'}`}
      title="Mostrar modo DJ">
      <span className="sm:hidden">MODO DJ</span><span className="hidden sm:inline">MODO DJ</span>
    </button>
    <button type="button" aria-pressed={padTransitionEnabled} onClick={onTogglePadTransition}
      className={`min-h-10 rounded-lg px-2.5 sm:px-3 text-[10px] sm:text-xs font-black tracking-wide transition ${padTransitionEnabled ? 'border border-emerald-400/70 bg-emerald-950/60 text-emerald-200' : 'border border-transparent text-slate-400 hover:text-white'}`}
      title={padTransitionEnabled ? 'Cambio suave activado: cada nuevo efecto desvanece los pads anteriores' : 'Cambio suave desactivado: los pads pueden sonar en capas'}>
      <span className="inline-flex items-center gap-1"><Waves className="h-3.5 w-3.5" /><span className="sm:hidden">FADER</span><span className="hidden sm:inline">CAMBIO SUAVE</span></span>
    </button>
  </nav>
);

interface HeaderProps {
  consoleMode: ConsoleMode;
  onConsoleModeChange: (mode: ConsoleMode) => void;
  padTransitionEnabled: boolean;
  onTogglePadTransition: () => void;
  currentShowName: string;
  masterVolume: number;
  onMasterVolumeChange: (vol: number) => void;
  onStopAll: () => void;
  onFadeAll: () => void;
  onPauseAll: () => void;
  performanceMode: boolean;
  onTogglePerformanceMode: () => void;
  isEditingLocked: boolean;
  onToggleLockEditing: () => void;
  onOpenShows: () => void;
  onOpenAbout: () => void;
  onToggleBgmBar: () => void;
  onOpenYouTubeSearch: () => void;
  onSelectOutputDevice: () => void;
  isBgmPlaying: boolean;
  activeSoundsCount: number;
}

export const Header: React.FC<HeaderProps> = ({
  consoleMode,
  onConsoleModeChange,
  padTransitionEnabled,
  onTogglePadTransition,
  currentShowName,
  masterVolume,
  onMasterVolumeChange,
  onStopAll,
  onFadeAll,
  onPauseAll,
  performanceMode,
  onTogglePerformanceMode,
  isEditingLocked,
  onToggleLockEditing,
  onOpenShows,
  onOpenAbout,
  onToggleBgmBar,
  onOpenYouTubeSearch,
  onSelectOutputDevice,
  isBgmPlaying,
  activeSoundsCount,
}) => {
  const { isAdmin, onOpenAdminPanel } = useContext(AuthUiContext);
  return (
    <header
      id="main-header"
      className="bg-[#0e131d] border-b border-slate-800 px-2 py-1.5 flex flex-wrap items-center justify-between gap-2 shadow-lg sm:px-3 sm:py-2 sm:gap-3 select-none"
    >
      {/* PRIMARY NAVIGATION: show, admin, and console modes stay together */}
      <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:gap-3">
        <div className="flex items-baseline gap-2">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 shadow-[0_0_10px_#ef4444] animate-pulse" />
            <h1 className="text-xl sm:text-2xl font-black tracking-wider text-white font-['Chakra_Petch',sans-serif]">
              TAN FX
            </h1>
          </div>
          <span className="hidden text-[11px] font-semibold uppercase tracking-widest text-cyan-400 font-mono md:inline">
            Performance Soundboard
          </span>
        </div>

        <div className="hidden flex-col border-l border-slate-700/80 pl-3 lg:flex">
          <span className="text-[10px] text-slate-400 uppercase tracking-wider">
            Designed by Payaso Tan Barbudo
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            id="btn-open-shows"
            onClick={onOpenShows}
            className="flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:border-amber-400/60 hover:bg-slate-700 sm:px-3"
            title="Ver y cambiar shows (Mis Shows)"
          >
            <FolderOpen className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="max-w-[125px] truncate sm:max-w-[180px]">{currentShowName}</span>
          </button>

          {isAdmin && (
            <button
              id="btn-admin-access"
              onClick={onOpenAdminPanel}
              className="flex min-h-10 items-center gap-1.5 rounded-lg border border-violet-500/60 bg-violet-950/50 px-2.5 py-1.5 text-[11px] font-black text-violet-200 transition hover:border-violet-300 hover:bg-violet-900/70 sm:px-3"
              title="Administrar accesos de TAN FX"
              aria-label="Administrar accesos de TAN FX"
            >
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>ADMIN</span>
            </button>
          )}
        </div>

        <ConsoleModeSwitch consoleMode={consoleMode} onChange={onConsoleModeChange} padTransitionEnabled={padTransitionEnabled} onTogglePadTransition={onTogglePadTransition} />
      </div>

            {/* MASTER CONTROLS SECTION */}
      <div className="flex items-center flex-wrap gap-1.5 sm:gap-2 lg:gap-3">
        {/* Active sounds counter indicator */}
        {activeSoundsCount > 0 && (
          <div
            id="active-sounds-indicator"
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-amber-950/70 border border-amber-500/50 text-[11px] font-bold text-amber-300 animate-pulse"
            title={`${activeSoundsCount} sonido(s) activo(s)`}
          >
            <span className="w-2 h-2 rounded-full bg-amber-400" />
            <span>{activeSoundsCount} SONANDO</span>
          </div>
        )}

        {/* Master Volume */}
        <div className="flex items-center gap-2 bg-slate-900/90 px-2 py-0.5 rounded-lg border sm:px-2.5 sm:py-1 border-slate-800">
          <button
            id="btn-master-mute-toggle"
            onClick={() => onMasterVolumeChange(masterVolume > 0 ? 0 : 1)}
            className="text-slate-400 hover:text-white transition"
            title={masterVolume > 0 ? 'Silenciar Master' : 'Restablecer Master'}
          >
            {masterVolume > 0 ? (
              <Volume2 className="w-4 h-4 text-cyan-400" />
            ) : (
              <VolumeX className="w-4 h-4 text-red-400" />
            )}
          </button>
          <div className="flex flex-col">
            <span className="text-[9px] uppercase font-mono tracking-wider text-slate-400 -mb-0.5">
              MASTER {Math.round(masterVolume * 100)}%
            </span>
            <input
              id="input-master-volume"
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={masterVolume}
              onChange={(e) => onMasterVolumeChange(parseFloat(e.target.value))}
              className="w-20 sm:w-24 h-1.5 accent-cyan-400 bg-slate-700 rounded cursor-pointer"
              title="Volumen Master"
            />
          </div>
        </div>

        {/* Output routing: available only in browsers that expose audio output selection. */}
        <button
          id="btn-select-audio-output"
          onClick={onSelectOutputDevice}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-cyan-500/70 hover:bg-slate-700 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          title="Elegir una salida de audio (si el navegador lo permite)"
          aria-label="Elegir salida de audio"
        >
          <Headphones className="h-4 w-4 text-cyan-400" />
          <span className="hidden sm:inline">SALIDA</span>
        </button>

        {/* BGM Toggle button */}
        <button
          id="btn-toggle-bgm"
          onClick={onToggleBgmBar}
          className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold transition ${
            isBgmPlaying
              ? 'bg-emerald-950 border-emerald-500/80 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
              : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
          }`}
          title="Abrir / Controlar Música de Fondo"
        >
          <Music className={`w-3.5 h-3.5 ${isBgmPlaying ? 'text-emerald-400 animate-spin' : ''}`} />
          <span className="hidden sm:inline">MÚSICA</span>
        </button>

        <button
          id="btn-youtube-search"
          onClick={onOpenYouTubeSearch}
          className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/30 px-2.5 py-1.5 text-xs font-bold text-red-200 transition hover:border-red-400 hover:bg-red-950/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
          title="Buscar una canción en YouTube; la reproducción se abrirá fuera de TAN FX"
          aria-label="Buscar una canción en YouTube"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="sm:hidden">YT</span>
          <span className="hidden sm:inline">YOUTUBE</span>
        </button>

        {/* PAUSE ALL */}
        <button
          id="btn-pause-all"
          onClick={onPauseAll}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-950/40 hover:bg-amber-900/60 border border-amber-600/50 text-amber-300 hover:text-amber-200 text-xs font-bold transition active:scale-95"
          title="Pausar o reanudar todo el audio"
        >
          <Pause className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">PAUSE ALL</span>
        </button>

        {/* FADE ALL */}
        <button
          id="btn-fade-all"
          onClick={onFadeAll}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-950/40 hover:bg-indigo-900/60 border border-indigo-600/50 text-indigo-300 hover:text-indigo-200 text-xs font-bold transition active:scale-95"
          title="Desvanecer suavemente todos los sonidos activos (Fade All)"
        >
          <Flame className="w-3.5 h-3.5 text-indigo-400" />
          <span className="hidden sm:inline">FADE ALL</span>
        </button>

        {/* STOP ALL (MUST BE VERY VISIBLE AND RED) */}
        <button
          id="btn-stop-all"
          onClick={onStopAll}
          className="flex items-center gap-1.5 px-3.5 sm:px-4 py-1.5 sm:py-2 rounded-lg bg-red-600 hover:bg-red-500 active:bg-red-700 border-2 border-red-300 text-white font-black text-xs sm:text-sm tracking-wider shadow-[0_0_20px_rgba(239,68,68,0.7)] transition transform active:scale-95"
          title="DETENER TODOS LOS SONIDOS INMEDIATAMENTE (Espacio)"
        >
          <Square className="w-4 h-4 fill-white" />
          <span>STOP ALL</span>
        </button>

        {/* PERFORMANCE MODE & LOCK CONTROLS */}
        <div className="flex items-center gap-1 border-l border-slate-700/80 pl-2">
          <button
            id="btn-performance-mode"
            onClick={onTogglePerformanceMode}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold transition active:scale-95 ${
              performanceMode
                ? 'bg-amber-500 text-black border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.5)]'
                : 'bg-slate-800/80 hover:bg-slate-700 border-slate-700 text-slate-300'
            }`}
            title="Modo Actuación: Oculta edición y maximiza pantalla para el show"
          >
            <span>{performanceMode ? 'MODO EN VIVO' : 'EN VIVO'}</span>
          </button>

          <button
            id="btn-lock-editing"
            onClick={onToggleLockEditing}
            className={`p-1.5 rounded-lg border transition ${
              isEditingLocked
                ? 'bg-red-950/60 border-red-600/60 text-red-400'
                : 'bg-slate-800/80 border-slate-700 text-slate-400 hover:text-white'
            }`}
            title={isEditingLocked ? 'Edición Bloqueada (Click para desbloquear)' : 'Bloquear Edición de Pads'}
          >
            {isEditingLocked ? <Lock className="w-4 h-4 text-red-400" /> : <Unlock className="w-4 h-4" />}
          </button>
        </div>

        {/* PWA INSTALL & ABOUT */}
        <div className="flex items-center gap-1 border-l border-slate-700/80 pl-2">
          <PWAInstallButton />

          <button
            id="btn-about"
            onClick={onOpenAbout}
            className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-white transition"
            title="Acerca de TAN FX / Atajos de Teclado"
          >
            <Info className="w-4 h-4" />
          </button>
        </div>
      </div>
    </header>
  );
};
