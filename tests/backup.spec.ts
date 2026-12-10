import { expect, test } from '@playwright/test';
import { inspectFullBackup } from '../src/services/backup';

const emptyShow = {
  id: 'show-original',
  name: 'Show demo',
  banks: [{ id: 'bank-original', name: 'Banco A', pads: [] }],
  activeBankId: 'bank-original',
  bgm: { fileId: null, fileName: null, volume: 0.8, loop: true, duckLevel: 0.25, fadeOut: 1 },
  cues: [],
  notes: '',
  masterVolume: 1,
  createdAt: 1,
  updatedAt: 1,
};

function asFile(value: unknown): File {
  return { text: async () => JSON.stringify(value) } as File;
}

test('checks complete backup metadata and DJ state before import', async () => {
  const backup = {
    format: 'tan-fx-full-backup',
    version: 2,
    createdAt: new Date(0).toISOString(),
    shows: [emptyShow],
    audios: [{ fileId: 'dj-audio', fileName: 'tema.mp3', fileType: 'audio/mpeg', duration: 18, data: 'AQID' }],
    djStates: [{
      showId: 'show-original',
      deckA: null,
      deckB: null,
      queue: [{ queueId: 'queue-1', fileId: 'dj-audio', fileName: 'tema.mp3', duration: 18 }],
    }],
  };

  await expect(inspectFullBackup(asFile(backup))).resolves.toEqual({
    showCount: 1,
    audioCount: 1,
    djShowCount: 1,
  });
});

test('rejects a backup with missing referenced audio before restoring anything', async () => {
  const backup = {
    format: 'tan-fx-full-backup',
    version: 2,
    createdAt: new Date(0).toISOString(),
    shows: [{
      ...emptyShow,
      banks: [{ ...emptyShow.banks[0], pads: [{ id: 'pad-1', fileId: 'missing-audio' }] }],
    }],
    audios: [],
    djStates: [],
  };

  await expect(inspectFullBackup(asFile(backup))).rejects.toThrow('faltan 1 audio(s)');
});

test('rejects malformed audio data before restoring anything', async () => {
  const backup = {
    format: 'tan-fx-full-backup',
    version: 2,
    createdAt: new Date(0).toISOString(),
    shows: [emptyShow],
    audios: [{ fileId: 'audio', fileName: 'tema.mp3', fileType: 'audio/mpeg', duration: 18, data: 'broken!!!' }],
    djStates: [],
  };

  await expect(inspectFullBackup(asFile(backup))).rejects.toThrow('formato válido');
});
