import { expect, test } from '@playwright/test';

function audioFile(name) {
  const sampleRate = 8000;
  const samples = sampleRate * 12;
  const buffer = Buffer.alloc(44 + samples * 2);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(buffer.length - 8, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * 2, 28);
  buffer.writeUInt16LE(2, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(samples * 2, 40);
  return { name, mimeType: 'audio/wav', buffer };
}

const showButton = (page) => page.locator('#btn-open-shows');
const showRow = (page, name) => page.getByRole('group', { name, exact: true });
const music = (page) => page.locator('#background-music-section');

async function createShow(page, name) {
  await showButton(page).click();
  await page.getByPlaceholder('Ej. CUMPLEAÑOS, SHOW INFANTIL, MAGIA...').fill(name);
  await page.getByRole('button', { name: 'NUEVO SHOW' }).click();
  await expect(showRow(page, name).getByText('ACTIVO')).toBeVisible();
  await expect(showButton(page)).toHaveText(name);
  await page.getByRole('button', { name: 'Cerrar Mis Shows' }).click();
}

async function selectShow(page, name) {
  await showButton(page).click();
  await showRow(page, name).getByRole('button', { name: 'ABRIR' }).click();
  await expect(showButton(page)).toHaveText(name);
}

async function loadMusic(page, name) {
  await music(page).locator('input[type=file]').setInputFiles(audioFile(name));
  await expect(music(page).getByText(name).first()).toBeVisible();
}

test.beforeEach(async ({ page }) => {
  // Track the actual media elements created by the Web Audio engine.
  await page.addInitScript(() => {
    window.tanFxAudioElements = [];
    window.Audio = class extends Audio {
      constructor(...args) {
        super(...args);
        window.tanFxAudioElements.push(this);
      }
    };
  });
  await page.goto('./');
  await expect(showButton(page)).toHaveText('SHOW INFANTIL');
  await page.getByRole('button', { name: 'Ir a la consola' }).click();
});

test('shows the welcome once and keeps the official links available in About', async ({ page }) => {
  await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/TanFX-Web/manifest.json');
  await expect(page.locator('link[rel=icon]')).toHaveAttribute('href', '/TanFX-Web/pwa-192x192.png');
  await expect(page.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href', '/TanFX-Web/apple-touch-icon.png');
  await page.reload();
  const welcome = page.getByRole('dialog', { name: 'Bienvenidos a TAN FX' });
  await expect(welcome).toHaveCount(0);

  await page.locator('#btn-about').click();
  const portrait = welcome.getByRole('img', { name: 'Tan DJ en su consola' });
  await expect(portrait).toBeVisible();
  await expect(portrait).toHaveJSProperty('naturalWidth', 192);
  await expect(welcome.getByRole('link', { name: 'TikTok' })).toHaveAttribute('href', 'https://www.tiktok.com/@payasotanbarbudo');
  await expect(welcome.getByRole('link', { name: 'YouTube' })).toHaveAttribute('href', 'https://www.youtube.com/@payasotanbarbudo');
  await expect(welcome.getByRole('link', { name: 'Instagram' })).toHaveAttribute('href', 'https://www.instagram.com/payasotanbarbudo');
  await expect(welcome.getByRole('link', { name: 'Facebook' })).toHaveAttribute('href', 'https://www.facebook.com/share/1CyiA78nQJ/');
  await expect(welcome.getByRole('link', { name: 'Canal de WhatsApp' })).toHaveAttribute('href', 'https://whatsapp.com/channel/0029VadZPwbC6ZveKodyvh41');
});

test('creates and duplicates a show without music and restores the active copy', async ({ page }) => {
  await createShow(page, 'ENSAYO');
  await showButton(page).click();
  await showRow(page, 'ENSAYO').getByTitle('Duplicar Show').click();
  await expect(showRow(page, 'ENSAYO (COPIA)').getByText('ACTIVO')).toBeVisible();
  await expect(showButton(page)).toHaveText('ENSAYO (COPIA)');

  await page.reload();
  await expect(showButton(page)).toHaveText('ENSAYO (COPIA)');
  await expect(music(page).getByTitle('Reproducir música')).toHaveCount(0);
  await expect(page.locator('#sound-pads-matrix button[id^="pad-"]')).toHaveCount(24);
  expect(await page.evaluate(() => window.tanFxAudioElements.length)).toBe(0);
});

test('duplicates music, bank and volume and recovers them after reload', async ({ page }) => {
  await loadMusic(page, 'fondo.wav');
  await page.getByRole('button', { name: 'BANCO C', exact: true }).click();
  await page.locator('#input-master-volume').fill('0.42');
  await showButton(page).click();
  await showRow(page, 'SHOW INFANTIL').getByTitle('Duplicar Show').click();
  await expect(showRow(page, 'SHOW INFANTIL (COPIA)').getByText('ACTIVO')).toBeVisible();

  await page.reload();
  await expect(showButton(page)).toHaveText('SHOW INFANTIL (COPIA)');
  await expect(page.locator('#input-master-volume')).toHaveValue('0.42');
  await expect(page.getByRole('button', { name: 'BANCO C', exact: true })).toHaveClass(/text-cyan-300/);
  await expect(music(page).getByText('fondo.wav').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.tanFxAudioElements.length)).toBe(1);
  await music(page).getByTitle('Reproducir música').click();
  await expect(music(page).getByTitle('Pausar música')).toBeVisible();
});

test('stops effects and unloads the previous track when opening a show without music', async ({ page }) => {
  await createShow(page, 'SIN MÚSICA');
  await selectShow(page, 'SHOW INFANTIL');
  await loadMusic(page, 'anterior.wav');

  const pad = page.locator('#sound-pads-matrix button[id^="pad-"]').first();
  const chooser = page.waitForEvent('filechooser');
  await pad.click();
  await (await chooser).setFiles(audioFile('efecto.wav'));
  await expect(page.getByText('NOMBRE DEL AUDIO', { exact: true })).toBeVisible();
  await page.locator('#btn-save-name-audio').click();
  await expect(pad).toContainText('efecto');

  await music(page).getByTitle('Reproducir música').click();
  await expect(music(page).getByTitle('Pausar música')).toBeVisible();
  await pad.click();
  await expect(page.locator('#active-sounds-indicator')).toHaveText('1 SONANDO');
  await page.locator('#btn-fade-all').click();

  await selectShow(page, 'SIN MÚSICA');
  await expect(page.locator('#active-sounds-indicator')).toHaveCount(0);
  await expect(music(page).getByText('anterior.wav')).toHaveCount(0);
  await expect(music(page).getByTitle('Reproducir música')).toHaveCount(0);
  expect(await page.evaluate(() => {
    const [previousTrack] = window.tanFxAudioElements;
    return { paused: previousTrack.paused, src: previousTrack.getAttribute('src') };
  })).toEqual({ paused: true, src: null });

  await selectShow(page, 'SHOW INFANTIL');
  await expect.poll(() => page.evaluate(() => window.tanFxAudioElements.length)).toBe(2);
  await expect(music(page).getByTitle('Reproducir música')).toBeVisible();
  await expect(pad).toContainText('efecto');
});

test('recovers a legacy show without music when the active ID no longer exists', async ({ page }) => {
  await createShow(page, 'RESPALDO');
  await page.evaluate(async () => {
    const { storage } = await import('/TanFX-Web/src/services/storage.ts');
    const active = await storage.getShow(await storage.getActiveShowId());
    delete active.bgm;
    await storage.saveShow(active);
    await storage.setActiveShowId('show_inexistente');
  });

  await page.reload();
  await expect(showButton(page)).toHaveText('RESPALDO');
  await expect(music(page).getByTitle('Reproducir música')).toHaveCount(0);
  await selectShow(page, 'SHOW INFANTIL');
  await page.reload();
  await expect(showButton(page)).toHaveText('SHOW INFANTIL');
  await expect(music(page).getByTitle('Reproducir música')).toHaveCount(0);
});

test('ignores a track load that completes after another show is selected', async ({ page }) => {
  await loadMusic(page, 'demorada.wav');
  await createShow(page, 'SILENCIO');

  await page.evaluate(async () => {
    const { storage } = await import('/TanFX-Web/src/services/storage.ts');
    const readBlob = storage.getAudioBlob.bind(storage);
    storage.getAudioBlob = async (fileId) => {
      const track = await readBlob(fileId);
      return new Promise((resolve) => {
        window.finishTrackLoad = () => resolve(track);
      });
    };
  });

  await selectShow(page, 'SHOW INFANTIL');
  await expect.poll(() => page.evaluate(() => typeof window.finishTrackLoad)).toBe('function');
  await selectShow(page, 'SILENCIO');
  const audioElementCount = await page.evaluate(async () => {
    window.finishTrackLoad();
    await new Promise(requestAnimationFrame);
    return window.tanFxAudioElements.length;
  });
  expect(audioElementCount).toBe(1);
  await expect(music(page).getByTitle('Reproducir música')).toHaveCount(0);
});
