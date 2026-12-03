import { Show } from '../types';
import { storage, StoredAudio, withBgmDefaults } from './storage';

interface BackupAudio extends Omit<StoredAudio, 'blob' | 'updatedAt'> {
  data: string;
}

interface TanFxBackup {
  format: 'tan-fx-full-backup';
  version: 1;
  createdAt: string;
  shows: Show[];
  audios: BackupAudio[];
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
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

export async function createFullBackup(shows: Show[]): Promise<Blob> {
  const referencedAudioIds = new Set<string>();
  for (const show of shows) {
    for (const bank of show.banks) {
      for (const pad of bank.pads) {
        if (pad.fileId) referencedAudioIds.add(pad.fileId);
      }
    }
    if (show.bgm.fileId) referencedAudioIds.add(show.bgm.fileId);
  }

  const audioRecords = await Promise.all(
    Array.from(referencedAudioIds, (fileId) => storage.getAudioBlob(fileId))
  );
  const audios: BackupAudio[] = [];
  for (const audio of audioRecords) {
    if (!audio) continue;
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
    version: 1,
    createdAt: new Date().toISOString(),
    shows,
    audios,
  };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' });
}

function isValidBackup(value: unknown): value is TanFxBackup {
  if (!value || typeof value !== 'object') return false;
  const backup = value as Partial<TanFxBackup>;
  return backup.format === 'tan-fx-full-backup'
    && backup.version === 1
    && Array.isArray(backup.shows)
    && backup.shows.every((show) =>
      Boolean(show)
      && typeof show.id === 'string'
      && typeof show.name === 'string'
      && Array.isArray(show.banks)
      && show.banks.every((bank) =>
        Boolean(bank)
        && typeof bank.id === 'string'
        && Array.isArray(bank.pads)
        && bank.pads.every((pad) => Boolean(pad) && typeof pad.id === 'string')
      )
    )
    && Array.isArray(backup.audios)
    && backup.audios.every((audio) =>
      Boolean(audio)
      && typeof audio.fileId === 'string'
      && typeof audio.fileName === 'string'
      && typeof audio.fileType === 'string'
      && typeof audio.data === 'string'
    );
}

export async function restoreFullBackup(file: File, existingShows: Show[]): Promise<Show[]> {
  const parsed: unknown = JSON.parse(await file.text());
  if (!isValidBackup(parsed)) {
    throw new Error('El archivo no es una copia de seguridad TAN FX compatible.');
  }

  const audioIdMap = new Map(parsed.audios.map((audio) => [audio.fileId, createId('audio')]));
  for (const audio of parsed.audios) {
    await storage.saveAudioBlob(audioIdMap.get(audio.fileId)!, new Blob(
      [decodeBase64(audio.data)],
      { type: audio.fileType || 'audio/mpeg' }
    ), {
      fileName: audio.fileName,
      fileType: audio.fileType,
      duration: audio.duration,
    });
  }

  const usedNames = new Set(existingShows.map((show) => show.name.toLocaleLowerCase()));
  const restoredShows: Show[] = parsed.shows.map((source) => {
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

  for (const show of restoredShows) {
    await storage.saveShow(show);
  }
  return restoredShows;
}
