import { Show } from '../types';
import { storage, StoredAudio, withBgmDefaults } from './storage';

interface BackupAudio extends Omit<StoredAudio, 'blob' | 'updatedAt'> {
  data: string;
}

interface SavedTrack {
  fileId: string;
  fileName: string;
  duration: number;
}

interface SavedQueueTrack extends SavedTrack {
  queueId: string;
}

interface DjShowState {
  showId: string;
  deckA: SavedTrack | null;
  deckB: SavedTrack | null;
  queue: SavedQueueTrack[];
}

interface TanFxBackup {
  format: 'tan-fx-full-backup';
  version: 2;
  createdAt: string;
  shows: Show[];
  audios: BackupAudio[];
  djStates: DjShowState[];
}

export interface RestoreBackupResult {
  shows: Show[];
  audioCount: number;
  djShowCount: number;
}

export interface BackupSummary {
  showCount: number;
  audioCount: number;
  djShowCount: number;
}

function createId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function encodeBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

function decodeBase64(base64: string): Uint8Array {
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) {
    throw new Error('La copia está dañada: uno de los audios no tiene un formato válido.');
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function isSavedTrack(value: unknown): value is SavedTrack {
  if (!value || typeof value !== 'object') return false;
  const track = value as Partial<SavedTrack>;
  return typeof track.fileId === 'string' && track.fileId.length > 0
    && typeof track.fileName === 'string'
    && typeof track.duration === 'number' && Number.isFinite(track.duration);
}

function readDjStates(shows: Show[]): DjShowState[] {
  if (typeof localStorage === 'undefined') return [];
  return shows.flatMap((show) => {
    const read = (suffix: string): unknown => {
      const raw = localStorage.getItem(`tan-fx-dj:${show.id}:${suffix}`);
      return raw ? JSON.parse(raw) as unknown : null;
    };
    const deckAValue = read('A');
    const deckBValue = read('B');
    const queueValue = read('queue');
    const deckA = deckAValue === null ? null : isSavedTrack(deckAValue) ? deckAValue : null;
    const deckB = deckBValue === null ? null : isSavedTrack(deckBValue) ? deckBValue : null;
    const queueIsValid = queueValue === null || (Array.isArray(queueValue)
      && queueValue.every((item) => Boolean(item && typeof item === 'object'
        && isSavedTrack(item) && typeof (item as SavedQueueTrack).queueId === 'string')));
    const queue = queueValue === null ? [] : queueIsValid ? queueValue as SavedQueueTrack[] : [];
    if ((deckAValue !== null && !deckA) || (deckBValue !== null && !deckB)
      || !queueIsValid) {
      throw new Error(`No se pudo leer la lista DJ del show «${show.name}». Revisa esa lista e inténtalo de nuevo.`);
    }
    return [{ showId: show.id, deckA, deckB, queue }];
  });
}

function referencedAudioIds(shows: Show[], djStates: DjShowState[]): Set<string> {
  const ids = new Set<string>();
  for (const show of shows) {
    for (const bank of show.banks) {
      for (const pad of bank.pads) if (pad.fileId) ids.add(pad.fileId);
    }
    if (show.bgm?.fileId) ids.add(show.bgm.fileId);
  }
  for (const state of djStates) {
    if (state.deckA) ids.add(state.deckA.fileId);
    if (state.deckB) ids.add(state.deckB.fileId);
    for (const track of state.queue) ids.add(track.fileId);
  }
  return ids;
}

export async function createFullBackup(shows: Show[]): Promise<Blob> {
  const djStates = readDjStates(shows);
  const audioIds = referencedAudioIds(shows, djStates);
  const audioRecords = await Promise.all(Array.from(audioIds, (fileId) => storage.getAudioBlob(fileId)));
  const missingAudio = Array.from(audioIds).filter((_, index) => !audioRecords[index]);
  if (missingAudio.length) {
    throw new Error(`No se creó la copia: faltan ${missingAudio.length} archivo(s) de audio usados por tus shows o la lista DJ. Vuelve a cargar esos audios e inténtalo otra vez.`);
  }

  const audios: BackupAudio[] = [];
  for (const audio of audioRecords as StoredAudio[]) {
    audios.push({
      fileId: audio.fileId,
      fileName: audio.fileName,
      fileType: audio.fileType,
      duration: audio.duration,
      data: encodeBase64(new Uint8Array(await audio.blob.arrayBuffer())),
    });
  }

  const backup: TanFxBackup = {
    format: 'tan-fx-full-backup',
    version: 2,
    createdAt: new Date().toISOString(),
    shows,
    audios,
    djStates,
  };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

function isShow(value: unknown): value is Show {
  if (!value || typeof value !== 'object') return false;
  const show = value as Partial<Show>;
  return typeof show.id === 'string' && typeof show.name === 'string'
    && Array.isArray(show.banks)
    && show.banks.every((bank) => Boolean(bank) && typeof bank.id === 'string'
      && Array.isArray(bank.pads)
      && bank.pads.every((pad) => Boolean(pad) && typeof pad.id === 'string'
        && (pad.fileId === null || typeof pad.fileId === 'string')))
    && (show.cues === undefined || (Array.isArray(show.cues)
      && show.cues.every((cue) => Boolean(cue)
        && typeof cue.id === 'string'
        && typeof cue.bankId === 'string'
        && typeof cue.padId === 'string')))
    && (show.bgm === undefined || show.bgm === null || typeof show.bgm === 'object');
}

function isBackup(value: unknown): value is TanFxBackup | (Omit<TanFxBackup, 'version' | 'djStates'> & { version: 1 }) {
  if (!value || typeof value !== 'object') return false;
  const backup = value as Partial<TanFxBackup>;
  const version = (value as { version?: unknown }).version;
  const validAudio = Array.isArray(backup.audios) && backup.audios.every((audio) =>
    Boolean(audio) && typeof audio.fileId === 'string' && audio.fileId.length > 0
    && typeof audio.fileName === 'string' && typeof audio.fileType === 'string'
    && typeof audio.data === 'string' && typeof audio.duration === 'number'
    && Number.isFinite(audio.duration));
  const validDjStates = version === 1 || (Array.isArray(backup.djStates)
    && backup.djStates.every((state) => Boolean(state)
      && typeof state.showId === 'string'
      && (state.deckA === null || isSavedTrack(state.deckA))
      && (state.deckB === null || isSavedTrack(state.deckB))
      && Array.isArray(state.queue)
      && state.queue.every((track) => isSavedTrack(track)
        && typeof track.queueId === 'string')));
  return backup.format === 'tan-fx-full-backup'
    && (version === 1 || version === 2)
    && Array.isArray(backup.shows) && backup.shows.every(isShow)
    && validAudio && validDjStates;
}

function prepareRestore(fileText: string): {
  backup: TanFxBackup;
  decodedAudios: Array<{ source: BackupAudio; bytes: Uint8Array }>;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(fileText) as unknown;
  } catch {
    throw new Error('El archivo no es JSON válido. Selecciona una copia completa de TAN FX.');
  }
  if (!isBackup(parsed)) throw new Error('El archivo no es una copia de seguridad TAN FX compatible.');

  const audioMap = new Map<string, BackupAudio>();
  for (const audio of parsed.audios) {
    if (audioMap.has(audio.fileId)) throw new Error('La copia está dañada: contiene audios duplicados.');
    audioMap.set(audio.fileId, audio);
  }
  const djStates = parsed.version === 2 ? parsed.djStates : [];
  const referenced = referencedAudioIds(parsed.shows, djStates);
  const missing = Array.from(referenced).filter((id) => !audioMap.has(id));
  if (missing.length) {
    throw new Error(`La copia está incompleta: faltan ${missing.length} audio(s) que usan los shows o la lista DJ. No se restauró ningún archivo.`);
  }
  const decodedAudios = parsed.audios.map((audio) => ({ source: audio, bytes: decodeBase64(audio.data) }));
  return {
    backup: {
      format: parsed.format,
      version: 2,
      createdAt: parsed.createdAt,
      shows: parsed.shows,
      audios: parsed.audios,
      djStates,
    },
    decodedAudios,
  };
}

export async function inspectFullBackup(file: File): Promise<BackupSummary> {
  const { backup, decodedAudios } = prepareRestore(await file.text());
  return {
    showCount: backup.shows.length,
    audioCount: decodedAudios.length,
    djShowCount: backup.djStates.length,
  };
}

export async function restoreFullBackup(file: File, existingShows: Show[]): Promise<RestoreBackupResult> {
  const { backup, decodedAudios } = prepareRestore(await file.text());
  const audioIdMap = new Map(backup.audios.map((audio) => [audio.fileId, createId('audio')]));
  const usedNames = new Set(existingShows.map((show) => show.name.toLocaleLowerCase()));
  const restoredShows: Show[] = backup.shows.map((source) => {
    const bankIdMap = new Map(source.banks.map((bank) => [bank.id, createId('bank')]));
    const padIdMap = new Map(source.banks.flatMap((bank) =>
      bank.pads.map((pad) => [pad.id, createId('pad')] as const)
    ));
    let name = source.name;
    if (usedNames.has(name.toLocaleLowerCase())) {
      let suffix = 1;
      do {
        name = `${source.name} (RESTAURADO ${suffix})`;
        suffix += 1;
      } while (usedNames.has(name.toLocaleLowerCase()));
    }
    usedNames.add(name.toLocaleLowerCase());

    const restored = withBgmDefaults({
      ...source,
      id: createId('show'),
      name,
      banks: source.banks.map((bank) => ({
        ...bank,
        id: bankIdMap.get(bank.id)!,
        pads: bank.pads.map((pad) => ({
          ...pad,
          id: padIdMap.get(pad.id)!,
          fileId: pad.fileId ? (audioIdMap.get(pad.fileId) ?? null) : null,
        })),
      })),
      activeBankId: bankIdMap.get(source.activeBankId) ?? bankIdMap.get(source.banks[0]?.id) ?? '',
      bgm: {
        ...source.bgm,
        fileId: source.bgm?.fileId ? (audioIdMap.get(source.bgm.fileId) ?? null) : null,
      },
      cues: (source.cues ?? []).map((cue) => ({
        ...cue,
        id: createId('cue'),
        bankId: bankIdMap.get(cue.bankId) ?? cue.bankId,
        padId: padIdMap.get(cue.padId) ?? cue.padId,
      })),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    return restored;
  });

  const showIdMap = new Map(backup.shows.map((show, index) => [show.id, restoredShows[index].id]));
  for (const { source, bytes } of decodedAudios) {
    await storage.saveAudioBlob(audioIdMap.get(source.fileId)!, new Blob([bytes], { type: source.fileType || 'audio/mpeg' }), {
      fileName: source.fileName,
      fileType: source.fileType,
      duration: source.duration,
    });
  }
  for (const show of restoredShows) await storage.saveShow(show);

  let djShowCount = 0;
  if (typeof localStorage !== 'undefined') {
    for (const state of backup.djStates) {
      const restoredShowId = showIdMap.get(state.showId);
      if (!restoredShowId) continue;
      const remapTrack = (track: SavedTrack | null): SavedTrack | null => track
        ? { ...track, fileId: audioIdMap.get(track.fileId)! }
        : null;
      const deckA = remapTrack(state.deckA);
      const deckB = remapTrack(state.deckB);
      const queue = state.queue.map((track) => ({ ...track, fileId: audioIdMap.get(track.fileId)! }));
      const key = `tan-fx-dj:${restoredShowId}:`;
      if (deckA) localStorage.setItem(`${key}A`, JSON.stringify(deckA));
      if (deckB) localStorage.setItem(`${key}B`, JSON.stringify(deckB));
      localStorage.setItem(`${key}queue`, JSON.stringify(queue));
      djShowCount += 1;
    }
  }

  return { shows: restoredShows, audioCount: decodedAudios.length, djShowCount };
}
