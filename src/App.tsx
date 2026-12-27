import React, { useState, useEffect, useCallback, useMemo, useRef, useContext } from 'react';
import { Show, ShowCue, Bank, SoundPad, PadPlaybackStatus, BgmPlaybackStatus } from './types';
import { storage, createEmptyBank, createDefaultShow, withBgmDefaults } from './services/storage';
import { audioEngine } from './services/audioEngine';
import { createFullBackup, restoreFullBackup } from './services/backup';
import { ConsoleModeSwitch, Header } from './components/Header';
import { AccessGate, AuthUiContext } from './auth/AccessGate';
import { BankBar } from './components/BankBar';
import { PadGrid } from './components/PadGrid';
import { PadSettingsModal } from './components/PadSettingsModal';
import { BackgroundMusicBar } from './components/BackgroundMusicBar';
import { ShowsModal } from './components/ShowsModal';
import { AboutModal } from './components/AboutModal';
import { OnboardingTour } from './components/OnboardingTour';
import { OfflineIndicator } from './components/OfflineIndicator';
import { NameAudioModal } from './components/NameAudioModal';
import { PadContextMenu } from './components/PadContextMenu';
import { CueSequenceBar } from './components/CueSequenceBar';
import { DjMode } from './components/DjMode';

// 24 Keys mapped across rows 1..4
const KEY_MAP: Record<string, number> = {
  '1': 0, '2': 1, '3': 2, '4': 3, '5': 4, '6': 5,
  'q': 6, 'w': 7, 'e': 8, 'r': 9, 't': 10, 'y': 11,
  'a': 12, 's': 13, 'd': 14, 'f': 15, 'g': 16, 'h': 17,
  'z': 18, 'x': 19, 'c': 20, 'v': 21, 'b': 22, 'n': 23,
};

const WELCOME_DISMISSED_KEY = 'tan-fx-welcome-dismissed';
const PAD_TRANSITION_KEY = 'tan-fx-pad-transition-enabled';
const TUTORIAL_COMPLETED_KEY = 'tan-fx-tutorial-completed';

function TanFXConsole() {
  const [shows, setShows] = useState<Show[]>([]);
  const [activeShowId, setActiveShowId] = useState<string>('');
  const [activeBankId, setActiveBankId] = useState<string>('');
  const [currentCueIndex, setCurrentCueIndex] = useState(-1);
  const activeShowIdRef = useRef('');
  const showSelectionGeneration = useRef(0);

  // Performance & Locks
  const [performanceMode, setPerformanceMode] = useState<boolean>(false);
  const [isEditingLocked, setIsEditingLocked] = useState<boolean>(false);

  // Modals & Panels
  const [selectedPadForSettings, setSelectedPadForSettings] = useState<SoundPad | null>(null);
  const [isShowsModalOpen, setIsShowsModalOpen] = useState<boolean>(false);
  const [isAboutModalOpen, setIsAboutModalOpen] = useState(() => {
    try {
      return localStorage.getItem(WELCOME_DISMISSED_KEY) !== 'true';
    } catch {
      return true;
    }
  });
  const [isBgmBarOpen, setIsBgmBarOpen] = useState<boolean>(false);
  const [isTutorialOpen, setIsTutorialOpen] = useState(false);
  const [consoleMode, setConsoleMode] = useState<'pads' | 'dj'>('pads');
  useEffect(() => {
    if (isAboutModalOpen) return;
    try {
      if (localStorage.getItem(TUTORIAL_COMPLETED_KEY) !== 'true') setIsTutorialOpen(true);
    } catch {
      setIsTutorialOpen(true);
    }
  }, [isAboutModalOpen]);

  const [padTransitionEnabled, setPadTransitionEnabled] = useState(() => {
    try {
      return localStorage.getItem(PAD_TRANSITION_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const { isAdmin, isOfflineAuthorized, offlineGrantExpiresAt, onOpenAdminPanel } = useContext(AuthUiContext);
  const [audioOutputNotice, setAudioOutputNotice] = useState('');

  useEffect(() => {
    audioEngine.setPadTransitionEnabled(padTransitionEnabled);
    try {
      localStorage.setItem(PAD_TRANSITION_KEY, String(padTransitionEnabled));
    } catch {
      // The audio setting still works for this session if storage is unavailable.
    }
  }, [padTransitionEnabled]);

  useEffect(() => {
    const handleOutputLost = (event: Event) => {
      const detail = (event as CustomEvent<{ fallbackSucceeded?: boolean }>).detail;
      setAudioOutputNotice(detail?.fallbackSucceeded
        ? 'Se desconectó la salida de audio. TAN FX cambió al audio predeterminado; vuelve a elegir el parlante desde SALIDA.'
        : 'Se desconectó la salida de audio. Conecta el parlante y vuelve a elegirlo desde SALIDA.');
      window.setTimeout(() => setAudioOutputNotice(''), 8000);
    };
    window.addEventListener('tanfx:audio-output-lost', handleOutputLost);
    return () => window.removeEventListener('tanfx:audio-output-lost', handleOutputLost);
  }, []);

  const changeConsoleMode = (mode: 'pads' | 'dj') => {
    if (mode === consoleMode) return;
    audioEngine.stopAll(true);
    setConsoleMode(mode);
  };

  // Custom Audio Naming & Context Menu (Requirements 1, 2, 3, 4, 9, 10)
  const [pendingAudioLoad, setPendingAudioLoad] = useState<{
    pad: SoundPad;
    fileId: string;
    fileName: string;
    duration: number;
    initialName: string;
  } | null>(null);
  const [padToRename, setPadToRename] = useState<SoundPad | null>(null);
  const [contextMenuState, setContextMenuState] = useState<{
    pad: SoundPad;
    position: { x: number; y: number };
  } | null>(null);

  const appFileInputRef = useRef<HTMLInputElement | null>(null);
  const targetFilePadRef = useRef<SoundPad | null>(null);

  // Audio Playback Tracking
  const [activeStatuses, setActiveStatuses] = useState<Map<string, PadPlaybackStatus>>(new Map());
  const [bgmStatus, setBgmStatus] = useState<BgmPlaybackStatus>({
    isPlaying: false,
    isPaused: false,
    currentTime: 0,
    duration: 0,
    progress: 0,
    isDucked: false,
  });
  const [masterVolume, setMasterVolume] = useState<number>(1.0);

  const applyShow = useCallback((show: Show) => {
    activeShowIdRef.current = show.id;
    audioEngine.stopAll();
    setActiveShowId(show.id);
    setCurrentCueIndex(-1);
    setActiveBankId(show.activeBankId || show.banks[0]?.id || '');
    setSelectedPadForSettings(null);
    setPendingAudioLoad(null);
    setPadToRename(null);
    setContextMenuState(null);
    targetFilePadRef.current = null;

    const volume = show.masterVolume ?? 1.0;
    setMasterVolume(volume);
    audioEngine.setMasterVolume(volume);
    audioEngine.setBgmVolume(show.bgm.volume);
    audioEngine.setBgmLoop(show.bgm.loop);
    audioEngine.setBgmDuckLevel(show.bgm.duckLevel);
    audioEngine.setBgmTrack(show.bgm.fileId).catch(console.error);
  }, []);

  // 1. Load initial shows & configuration from IndexedDB
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const loadedShows = await storage.getAllShows();
        const storedActiveId = await storage.getActiveShowId();
        if (!isMounted) return;

        setShows(loadedShows);
        const initialShow = loadedShows.find((show) => show.id === storedActiveId) || loadedShows[0];
        if (initialShow) applyShow(initialShow);
      } catch (err) {
        console.error('Failed to initialize shows from storage:', err);
      }
    })();

    return () => {
      isMounted = false;
    };
  }, [applyShow]);

  // 2. Subscribe to AudioEngine real-time playhead updates
  useEffect(() => {
    const unsubscribe = audioEngine.subscribe((statusMap, currentBgmStatus) => {
      setActiveStatuses(statusMap);
      setBgmStatus(currentBgmStatus);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  // Current active show and active bank
  const currentShow = useMemo(() => {
    return shows.find((s) => s.id === activeShowId) || shows[0];
  }, [shows, activeShowId]);

  const currentBank = useMemo(() => {
    if (!currentShow) return null;
    return currentShow.banks.find((b) => b.id === activeBankId) || currentShow.banks[0];
  }, [currentShow, activeBankId]);

  // Save current show state helper
  const updateCurrentShow = useCallback((updater: (prev: Show) => Show) => {
    setShows((prevShows) => {
      return prevShows.map((show) => {
        if (show.id === activeShowId) {
          const updated = updater(show);
          storage.saveShow(updated).catch(console.error);
          return updated;
        }
        return show;
      });
    });
  }, [activeShowId]);

  const handleCueSequenceChange = (cues: ShowCue[]) => {
    updateCurrentShow((show) => ({ ...show, cues }));
    setCurrentCueIndex(cues.length ? (currentCueIndex < 0 ? 0 : Math.min(currentCueIndex, cues.length - 1)) : -1);
  };

  const handlePlayCue = (cue: ShowCue, index: number) => {
    const bank = currentShow?.banks.find((item) => item.id === cue.bankId);
    const pad = bank?.pads.find((item) => item.id === cue.padId);
    if (!bank || !pad?.fileId) return;
    setCurrentCueIndex(index);
    setActiveBankId(bank.id);
    updateCurrentShow((show) => ({ ...show, activeBankId: bank.id }));
    audioEngine.triggerPad(pad, bank.id).catch(console.error);
  };

  // Master Volume Handler
  const handleMasterVolumeChange = (vol: number) => {
    setMasterVolume(vol);
    audioEngine.setMasterVolume(vol);
    updateCurrentShow((s) => ({ ...s, masterVolume: vol }));
  };

  // Master Action Handlers
  const handleStopAll = () => {
    audioEngine.stopAll(false);
  };

  const handleFadeAll = () => {
    audioEngine.fadeAll(1.8);
  };

  const handlePauseAll = () => {
    audioEngine.pauseAll();
  };

  // Pad Trigger Handler
  const handleTriggerPad = async (pad: SoundPad) => {
    if (!currentBank) return;
    await audioEngine.triggerPad(pad, currentBank.id);
  };

  const handleStopPad = (padId: string) => {
    audioEngine.stopPad(padId);
  };

  // Load Audio File to Pad -> Automatically prompt for Custom Audio Name (Requirements 1, 2, 3, 4, 15)
  const handleLoadAudioFile = async (pad: SoundPad, file: File) => {
    try {
      const { fileId, duration } = await audioEngine.registerFile(file);
      if (activeShowIdRef.current !== activeShowId) return;
      // Pre-fill the field using filename without extension (e.g. magia_final.mp3 -> magia_final)
      const cleanName = file.name.replace(/\.[^/.]+$/, '');

      // Open small modal dialog asking "NOMBRE DEL AUDIO"
      setPendingAudioLoad({
        pad,
        fileId,
        fileName: file.name,
        duration,
        initialName: cleanName,
      });
    } catch (err) {
      console.error('Error loading audio file:', err);
      alert('No se pudo decodificar el archivo de audio. Verifica que sea un archivo MP3, WAV, OGG o M4A compatible.');
    }
  };

  // Commit Custom Audio Name after user confirms or provides name
  const handleCommitAudioLoad = (
    pending: { pad: SoundPad; fileId: string; fileName: string; duration: number; initialName: string },
    customName: string
  ) => {
    // If user does not enter a custom name, automatically use the filename without its extension (Requirement 15)
    const finalName = customName.trim() || pending.initialName;

    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => {
        if (b.id !== currentBank?.id) return b;
        const pads = b.pads.map((p) => {
          if (p.id !== pending.pad.id) return p;
          return {
            ...p,
            fileId: pending.fileId,
            fileName: pending.fileName,
            name: finalName,
            duration: pending.duration,
          };
        });
        return { ...b, pads };
      });
      return { ...show, banks };
    });

    if (selectedPadForSettings && selectedPadForSettings.id === pending.pad.id) {
      setSelectedPadForSettings((prev) =>
        prev
          ? {
              ...prev,
              fileId: pending.fileId,
              fileName: pending.fileName,
              name: finalName,
              duration: pending.duration,
            }
          : null
      );
    }

    setPendingAudioLoad(null);
  };

  // Rename Pad at any time (Requirements 9 & 10)
  const handleRenamePad = (pad: SoundPad, newName: string) => {
    const fallback = pad.fileName
      ? pad.fileName.replace(/\.[^/.]+$/, '')
      : `PAD ${pad.index + 1}`;
    const cleanName = newName.trim() || fallback;

    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => {
        if (b.id !== currentBank?.id) return b;
        const pads = b.pads.map((p) => (p.id === pad.id ? { ...p, name: cleanName } : p));
        return { ...b, pads };
      });
      return { ...show, banks };
    });

    if (selectedPadForSettings && selectedPadForSettings.id === pad.id) {
      setSelectedPadForSettings((prev) => (prev ? { ...prev, name: cleanName } : null));
    }
  };

  // Trigger file selection for a specific pad from context menu
  const handlePromptAudioFile = (pad: SoundPad) => {
    targetFilePadRef.current = pad;
    if (appFileInputRef.current) {
      appFileInputRef.current.value = '';
      appFileInputRef.current.click();
    }
  };

  // Update Pad Settings
  const handleUpdatePad = (updatedPad: SoundPad) => {
    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => {
        if (b.id !== currentBank?.id) return b;
        const pads = b.pads.map((p) => (p.id === updatedPad.id ? updatedPad : p));
        return { ...b, pads };
      });
      return { ...show, banks };
    });
  };

  // Clear Audio from Pad
  const handleClearAudio = (pad: SoundPad) => {
    audioEngine.stopPad(pad.id);
    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => {
        if (b.id !== currentBank?.id) return b;
        const pads = b.pads.map((p) => {
          if (p.id !== pad.id) return p;
          return {
            ...p,
            fileId: null,
            fileName: null,
            name: `PAD ${p.index + 1}`,
            duration: 0,
          };
        });
        return { ...b, pads };
      });
      return { ...show, banks };
    });

    if (selectedPadForSettings && selectedPadForSettings.id === pad.id) {
      setSelectedPadForSettings((prev) =>
        prev
          ? {
              ...prev,
              fileId: null,
              fileName: null,
              name: `PAD ${prev.index + 1}`,
              duration: 0,
            }
          : null
      );
    }
  };

  // Duplicate Pad (Requirement 14: When duplicating a pad, duplicate its custom name and add: "Copia")
  const handleDuplicatePad = (sourcePad: SoundPad, targetPadId: string) => {
    const duplicatedName = `${sourcePad.name} Copia`;
    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => {
        if (b.id !== currentBank?.id) return b;
        const pads = b.pads.map((p) => {
          if (p.id !== targetPadId) return p;
          return {
            ...sourcePad,
            id: p.id,
            index: p.index,
            name: duplicatedName,
          };
        });
        return { ...b, pads };
      });
      return { ...show, banks };
    });
  };

  // Bank Management
  const handleSelectBank = (bankId: string) => {
    setActiveBankId(bankId);
    updateCurrentShow((s) => ({ ...s, activeBankId: bankId }));
  };

  const handleRenameBank = (bankId: string, newName: string) => {
    updateCurrentShow((show) => {
      const banks = show.banks.map((b) => (b.id === bankId ? { ...b, name: newName } : b));
      return { ...show, banks };
    });
  };

  const handleDuplicateBank = (bankId: string) => {
    if (!currentShow) return;
    const target = currentShow.banks.find((b) => b.id === bankId);
    if (!target) return;

    const newId = `bank_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const clonedPads = target.pads.map((p, idx) => ({
      ...p,
      id: `${newId}_pad_${idx + 1}`,
    }));

    const newBank: Bank = {
      id: newId,
      name: `${target.name} (COPIA)`,
      pads: clonedPads,
    };

    updateCurrentShow((show) => ({
      ...show,
      banks: [...show.banks, newBank],
      activeBankId: newId,
    }));
    setActiveBankId(newId);
  };

  const handleCreateBank = () => {
    if (!currentShow) return;
    const count = currentShow.banks.length;
    const bankLetter = String.fromCharCode(65 + count);
    const newId = `bank_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const newBank = createEmptyBank(newId, `BANCO ${bankLetter}`);

    updateCurrentShow((show) => ({
      ...show,
      banks: [...show.banks, newBank],
      activeBankId: newId,
    }));
    setActiveBankId(newId);
  };

  const handleDeleteBank = (bankId: string) => {
    if (!currentShow || currentShow.banks.length <= 1) return;
    const filtered = currentShow.banks.filter((b) => b.id !== bankId);
    const newActive = filtered[0].id;

    updateCurrentShow((show) => ({
      ...show,
      banks: filtered,
      activeBankId: newActive,
    }));
    setActiveBankId(newActive);
  };

  const handleMoveBank = (bankId: string, direction: 'left' | 'right') => {
    if (!currentShow) return;
    const index = currentShow.banks.findIndex((b) => b.id === bankId);
    if (index === -1) return;

    const newBanks = [...currentShow.banks];
    if (direction === 'left' && index > 0) {
      [newBanks[index - 1], newBanks[index]] = [newBanks[index], newBanks[index - 1]];
    } else if (direction === 'right' && index < newBanks.length - 1) {
      [newBanks[index], newBanks[index + 1]] = [newBanks[index + 1], newBanks[index]];
    }

    updateCurrentShow((show) => ({ ...show, banks: newBanks }));
  };

  // Background Music (BGM) Handlers
  const handleLoadBgmTrack = async (file: File) => {
    try {
      const { fileId } = await audioEngine.registerFile(file);
      if (activeShowIdRef.current === activeShowId) {
        await audioEngine.setBgmTrack(fileId, file);
      }

      updateCurrentShow((show) => ({
        ...show,
        bgm: {
          ...show.bgm,
          fileId,
          fileName: file.name,
        },
      }));
    } catch (err) {
      console.error('Error loading BGM file:', err);
      alert('Error cargando la pista de música de fondo.');
    }
  };

  const handleBgmPlay = () => audioEngine.playBgm();
  const handleBgmPause = () => audioEngine.pauseBgm();
  const handleBgmStop = () => audioEngine.stopBgm();
  const handleBgmFade = (dur: number) => audioEngine.fadeBgm(dur);

  const handleSelectOutputDevice = async () => {
    try {
      const selected = await audioEngine.selectOutputDevice();
      if (!selected) {
        const isAppleMobile = /iPhone|iPad|iPod/.test(navigator.userAgent);
        const routeHelp = isAppleMobile
          ? 'En iPhone, selecciona Bluetooth o AirPlay desde el Centro de Control.'
          : 'Selecciona la salida desde los controles de audio de Android o del computador.';
        alert(`Este navegador no permite elegir la salida desde TAN FX. ${routeHelp} La app puede usar una salida a la vez.`);
      }
    } catch (err) {
      console.error('Could not select audio output:', err);
      alert('No se pudo cambiar la salida. Revisa los dispositivos conectados y selecciónala desde el sistema.');
    }
  };


  const handleBgmVolumeChange = (volume: number) => {
    audioEngine.setBgmVolume(volume);
    updateCurrentShow((show) => ({
      ...show,
      bgm: { ...show.bgm, volume },
    }));
  };

  const handleBgmLoopToggle = (loop: boolean) => {
    audioEngine.setBgmLoop(loop);
    updateCurrentShow((show) => ({
      ...show,
      bgm: { ...show.bgm, loop },
    }));
  };

  const handleBgmDuckLevelChange = (duckLevel: number) => {
    audioEngine.setBgmDuckLevel(duckLevel);
    updateCurrentShow((show) => ({
      ...show,
      bgm: { ...show.bgm, duckLevel },
    }));
  };

  // Show Management Handlers
  const selectShow = (show: Show) => {
    showSelectionGeneration.current++;
    applyShow(show);
    storage.setActiveShowId(show.id).catch(console.error);
  };

  const handleSelectShow = (showId: string) => {
    const targetShow = shows.find((show) => show.id === showId);
    if (targetShow && targetShow.id !== activeShowIdRef.current) selectShow(targetShow);
  };

  const addShow = async (show: Show) => {
    const generation = ++showSelectionGeneration.current;
    await storage.saveShow(show, { activate: true });
    setShows((previousShows) => [...previousShows, show]);
    if (generation === showSelectionGeneration.current) applyShow(show);
  };

  const handleCreateShow = async (name: string) => {
    const newId = `show_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newShow = createDefaultShow(newId, name);
    await addShow(newShow).catch(console.error);
  };

  const handleRenameShow = async (showId: string, newName: string) => {
    setShows((prev) => {
      return prev.map((s) => {
        if (s.id === showId) {
          const updated = { ...s, name: newName, updatedAt: Date.now() };
          storage.saveShow(updated).catch(console.error);
          return updated;
        }
        return s;
      });
    });
  };

  const handleDuplicateShow = async (showId: string) => {
    const source = shows.find((s) => s.id === showId);
    if (!source) return;

    const newId = `show_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const newShow: Show = {
      ...source,
      id: newId,
      name: `${source.name} (COPIA)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    await addShow(newShow).catch(console.error);
  };

  const handleDeleteShow = async (showId: string) => {
    if (shows.length <= 1) return;
    await storage.deleteShow(showId);
    const remaining = shows.filter((s) => s.id !== showId);
    setShows((previousShows) => previousShows.filter((show) => show.id !== showId));
    if (activeShowIdRef.current === showId) selectShow(remaining[0]);
  };

  const handleExportShow = (show: Show) => {
    const jsonStr = JSON.stringify(show, null, 2);
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${show.name.replace(/\s+/g, '_').toLowerCase()}_tan_fx.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportBackup = async () => {
    try {
      const backup = await createFullBackup(shows);
      const url = URL.createObjectURL(backup);
      const link = document.createElement('a');
      link.href = url;
      link.download = `tan-fx-copia-completa-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Error creating full backup:', err);
      alert('No se pudo crear la copia completa. Revisa el espacio disponible e inténtalo de nuevo.');
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const result = await restoreFullBackup(file, shows);
      if (!result.shows.length) {
        alert('La copia no contiene shows para restaurar.');
        return;
      }
      setShows((previous) => [...previous, ...result.shows]);
      selectShow(result.shows[0]);
      setIsShowsModalOpen(false);
      alert(`Restauración completada:\n• ${result.shows.length} show(s)\n• ${result.audioCount} audio(s)\n• Listas DJ de ${result.djShowCount} show(s)`);
    } catch (err) {
      console.error('Error restoring full backup:', err);
      alert(err instanceof Error ? err.message : 'No se pudo restaurar la copia de seguridad.');
    }
  };

  const handleImportShow = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Show;
      if (!parsed.banks || !parsed.name) {
        throw new Error('Archivo de show no válido');
      }

      const importedId = `show_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const importedShow: Show = {
        ...parsed,
        id: importedId,
        name: `${parsed.name} (IMPORTADO)`,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };

      await addShow(withBgmDefaults(importedShow));
      setIsShowsModalOpen(false);
      alert(`Show "${importedShow.name}" importado con éxito.`);
    } catch (err) {
      console.error('Error importing show:', err);
      alert('No se pudo importar el archivo JSON del show.');
    }
  };

  const openTutorial = () => {
    setIsAboutModalOpen(false);
    setIsTutorialOpen(true);
    try {
      localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
    } catch {
      // The tutorial can still open when localStorage is unavailable.
    }
  };

  const closeAbout = () => {
    setIsAboutModalOpen(false);
    try {
      localStorage.setItem(WELCOME_DISMISSED_KEY, 'true');
    } catch {
      // The welcome can still be dismissed when localStorage is unavailable.
    }
  };

  // Keyboard Shortcuts for live performance
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isTutorialOpen) return;

      // Don't trigger if user is in an input field
      const activeEl = document.activeElement;
      if (
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          activeEl.tagName === 'SELECT' ||
          (activeEl as HTMLElement).isContentEditable)
      ) {
        return;
      }

      // SPACEBAR -> STOP ALL IMMEDIATELY
      if (e.code === 'Space') {
        e.preventDefault();
        handleStopAll();
        return;
      }

      // 'M' -> MASTER PAUSE / RESUME
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handlePauseAll();
        return;
      }

      // Sound pads mapped 1-24
      const key = e.key.toLowerCase();
      if (key in KEY_MAP && currentBank) {
        const padIndex = KEY_MAP[key];
        const targetPad = currentBank.pads[padIndex];
        if (targetPad) {
          e.preventDefault();
          handleTriggerPad(targetPad);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [currentBank, isTutorialOpen]);

  if (!currentShow || !currentBank) {
    return (
      <div className="flex items-center justify-center h-screen bg-[#0a0d14] text-slate-300 font-mono">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-cyan-400 animate-ping" />
          <span>INICIALIZANDO TAN FX PERFORMANCE SOUNDBOARD...</span>
        </div>
      </div>
    );
  }

  return (
    <div
      id="tan-fx-app-root"
      className="flex flex-col h-screen w-screen overflow-hidden bg-[#0a0d14] text-slate-100 select-none"
    >
      {/* 1. TOP CONSOLE HEADER WITH MODE SELECTOR BESIDE THE SHOW */}
      {consoleMode === 'pads' ? (
        <Header
          consoleMode={consoleMode}
          onConsoleModeChange={changeConsoleMode}
          padTransitionEnabled={padTransitionEnabled}
          onTogglePadTransition={() => setPadTransitionEnabled((enabled) => !enabled)}
          currentShowName={currentShow.name}
          masterVolume={masterVolume}
          onMasterVolumeChange={handleMasterVolumeChange}
          onStopAll={handleStopAll}
          onFadeAll={handleFadeAll}
          onPauseAll={handlePauseAll}
          performanceMode={performanceMode}
          onTogglePerformanceMode={() => setPerformanceMode((prev) => !prev)}
          isEditingLocked={isEditingLocked}
          onToggleLockEditing={() => {
            if (isEditingLocked) {
              setIsEditingLocked(false);
            } else {
              setIsEditingLocked(true);
            }
          }}
          onOpenShows={() => setIsShowsModalOpen(true)}
          onOpenAbout={() => setIsAboutModalOpen(true)}
          onToggleBgmBar={() => setIsBgmBarOpen((prev) => !prev)}
          onSelectOutputDevice={handleSelectOutputDevice}
          isBgmPlaying={bgmStatus.isPlaying}
          activeSoundsCount={activeStatuses.size}
        />
      ) : (
        <header className="flex min-h-14 flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-[#0e131d] px-3 py-2 sm:min-h-16 sm:px-5">
          <div className="flex min-w-0 flex-wrap items-center gap-2 sm:gap-3">
            <div>
              <h1 className="font-['Chakra_Petch',sans-serif] text-xl font-black tracking-widest text-white">TAN FX</h1>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-400">MODO DJ • DOS DECKS</p>
            </div>
            <button
              type="button"
              onClick={() => setIsShowsModalOpen(true)}
              className="flex max-w-[42vw] items-center gap-1.5 truncate rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-2 text-xs font-semibold text-amber-200 sm:max-w-none"
              title="Ver y cambiar shows"
            >
              <span className="truncate">{currentShow.name}</span>
            </button>
            <ConsoleModeSwitch
              consoleMode={consoleMode}
              onChange={changeConsoleMode}
              padTransitionEnabled={padTransitionEnabled}
              onTogglePadTransition={() => setPadTransitionEnabled((enabled) => !enabled)}
            />
            {isAdmin && (
              <button type="button" onClick={onOpenAdminPanel}
                className="min-h-9 rounded-lg border border-violet-400/50 bg-violet-950/50 px-2.5 text-[10px] font-black text-violet-200">
                ADMIN
              </button>
            )}
          </div>
        </header>
      )}

      {consoleMode === 'pads' ? (
        <>
      {/* 2. BANK NAVIGATION BAR (BANCO A, B, C, D...) */}
      <BankBar
        banks={currentShow.banks}
        activeBankId={currentBank.id}
        onSelectBank={handleSelectBank}
        onRenameBank={handleRenameBank}
        onDuplicateBank={handleDuplicateBank}
        onCreateBank={handleCreateBank}
        onDeleteBank={handleDeleteBank}
        onMoveBank={handleMoveBank}
        getActivePadsCount={(bId) => audioEngine.getActivePadsCountInBank(bId)}
        isEditingLocked={isEditingLocked || performanceMode}
      />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden xl:flex-row">
        {/* 3. 24 SOUND PADS MATRIX (6 COLUMNS X 4 ROWS) */}
        <main className="flex min-h-0 min-w-0 w-full flex-1 flex-col overflow-hidden bg-[#090c12] xl:w-auto">
          <PadGrid
            pads={currentBank.pads}
            bankId={currentBank.id}
            activeStatuses={activeStatuses}
            onTriggerPad={handleTriggerPad}
            onStopPad={handleStopPad}
            onOpenSettings={(pad) => setSelectedPadForSettings(pad)}
            onRenamePad={(pad) => setPadToRename(pad)}
            onLoadAudioFile={handleLoadAudioFile}
            onContextMenuAction={(pad, pos) => setContextMenuState({ pad, position: pos })}
            isEditingLocked={isEditingLocked}
            performanceMode={performanceMode}
          />
        </main>

        <CueSequenceBar
          banks={currentShow.banks}
          cues={currentShow.cues ?? []}
          notes={currentShow.notes ?? ''}
          currentCueIndex={currentCueIndex}
          isEditingLocked={isEditingLocked || performanceMode}
          onChange={handleCueSequenceChange}
          onNotesChange={(notes) => updateCurrentShow((show) => ({ ...show, notes }))}
          onPlayCue={handlePlayCue}
          onSelectCue={setCurrentCueIndex}
        />
      </div>
        </>
      ) : (
        <DjMode key={currentShow.id} showId={currentShow.id} masterVolume={masterVolume} onMasterVolumeChange={handleMasterVolumeChange} />
      )}

      {/* HIDDEN FILE INPUT FOR CONTEXT MENU CAMBIAR AUDIO */}
      <input
        ref={appFileInputRef}
        type="file"
        accept="audio/mp3,audio/wav,audio/ogg,audio/m4a,audio/aac,audio/*,.mp3,.wav,.ogg,.m4a,.aac"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file && targetFilePadRef.current) {
            handleLoadAudioFile(targetFilePadRef.current, file);
          }
        }}
        className="hidden"
      />

      {/* 4. BACKGROUND MUSIC SECTION (INDEPENDENT WITH AUTO-DUCKING) */}
      {consoleMode === 'pads' && (
      <BackgroundMusicBar
        config={currentShow.bgm}
        status={bgmStatus}
        onPlay={handleBgmPlay}
        onPause={handleBgmPause}
        onStop={handleBgmStop}
        onVolumeChange={handleBgmVolumeChange}
        onLoopToggle={handleBgmLoopToggle}
        onDuckLevelChange={handleBgmDuckLevelChange}
        onFadeOut={handleBgmFade}
        onLoadTrack={handleLoadBgmTrack}
        isOpen={isBgmBarOpen}
        onToggleOpen={() => setIsBgmBarOpen((prev) => !prev)}
      />
      )}

      {/* 5. PAD SETTINGS MODAL */}
      {selectedPadForSettings && (
        <PadSettingsModal
          pad={selectedPadForSettings}
          allPads={currentBank.pads}
          onClose={() => setSelectedPadForSettings(null)}
          onUpdatePad={handleUpdatePad}
          onReplaceAudio={handleLoadAudioFile}
          onClearAudio={handleClearAudio}
          onDuplicatePad={handleDuplicatePad}
          onTestPlay={handleTriggerPad}
          isPlaying={activeStatuses.get(selectedPadForSettings.id)?.isPlaying ?? false}
        />
      )}

      {/* 6. CONTEXT MENU FOR PADS (RIGHT CLICK / LONG PRESS) */}
      {contextMenuState && (
        <PadContextMenu
          pad={contextMenuState.pad}
          position={contextMenuState.position}
          onClose={() => setContextMenuState(null)}
          onRename={(pad) => setPadToRename(pad)}
          onOpenSettings={(pad) => setSelectedPadForSettings(pad)}
          onChangeAudio={(pad) => handlePromptAudioFile(pad)}
          onClearAudio={(pad) => handleClearAudio(pad)}
        />
      )}

      {/* 7. NEW AUDIO NAME MODAL (AUTO TRIGGERED ON LOAD - REQUIREMENTS 1, 2, 3, 4, 15) */}
      {pendingAudioLoad && (
        <NameAudioModal
          title="NOMBRE DEL AUDIO"
          initialName={pendingAudioLoad.initialName}
          fileName={pendingAudioLoad.fileName}
          padNumber={pendingAudioLoad.pad.index + 1}
          onSave={(customName) => handleCommitAudioLoad(pendingAudioLoad, customName)}
          onCancel={() => setPendingAudioLoad(null)}
        />
      )}

      {/* 8. RENAME PAD MODAL (TRIGGERED ANYTIME VIA CONTEXT MENU OR PAD BUTTON - REQUIREMENTS 9 & 10) */}
      {padToRename && (
        <NameAudioModal
          title="RENOMBRAR PAD"
          initialName={padToRename.name}
          fileName={padToRename.fileName}
          padNumber={padToRename.index + 1}
          onSave={(newName) => {
            handleRenamePad(padToRename, newName);
            setPadToRename(null);
          }}
          onCancel={() => setPadToRename(null)}
        />
      )}

      {/* 9. MIS SHOWS MODAL */}
      {isShowsModalOpen && (
        <ShowsModal
          shows={shows}
          activeShowId={currentShow.id}
          onClose={() => setIsShowsModalOpen(false)}
          onSelectShow={handleSelectShow}
          onCreateShow={handleCreateShow}
          onRenameShow={handleRenameShow}
          onDuplicateShow={handleDuplicateShow}
          onDeleteShow={handleDeleteShow}
          onExportShow={handleExportShow}
          onImportShow={handleImportShow}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
        />
      )}

      {/* 7. ABOUT MODAL */}
      {isAboutModalOpen && (
        <AboutModal onClose={closeAbout} onOpenTutorial={openTutorial} />
      )}

      {isTutorialOpen && (
        <OnboardingTour
          initialMode={consoleMode}
          onModeChange={changeConsoleMode}
          onClose={() => {
            setIsTutorialOpen(false);
            try {
              localStorage.setItem(TUTORIAL_COMPLETED_KEY, 'true');
            } catch {
              // The tutorial stays closed for this session when storage is unavailable.
            }
          }}
        />
      )}

      {/* 8. PWA OFFLINE CONNECTIVITY INDICATOR */}
      {audioOutputNotice && (
        <div role="status" className="fixed bottom-16 left-3 z-[70] max-w-[min(92vw,34rem)] rounded-xl border border-amber-400/50 bg-[#17120a]/95 px-4 py-3 text-xs font-semibold leading-5 text-amber-100 shadow-2xl">
          {audioOutputNotice}
        </div>
      )}
      <OfflineIndicator isOfflineAuthorized={isOfflineAuthorized} offlineGrantExpiresAt={offlineGrantExpiresAt} />
    </div>
  );
}

export default function App() {
  return (
    <AccessGate>
      <TanFXConsole />
    </AccessGate>
  );
}
