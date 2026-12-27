import { expect, test } from '@playwright/test';
import { audioFile } from './fixtures/audio.mjs';

const pads = [
  ['Elige tu show', '#btn-open-shows'],
  ['Modo Pads', '#btn-mode-pads'],
  ['Organiza por bancos', '#bank-bar'],
  ['Tus pads de sonido', '#sound-pads-matrix'],
  ['Lista y notas del show', '#cue-sequence-bar'],
  ['Música de fondo', '#background-music-section'],
];
const dj = [
  ['Modo DJ', '#btn-mode-dj'],
  ['Deck A', '#dj-deck-a'],
  ['Deck B', '#dj-deck-b'],
  ['Mezclador', '#dj-mixer'],
  ['Cola de pistas', '#dj-queue'],
];

const tour = (page) => page.locator('section[aria-labelledby="tour-title"]');
const welcome = (page) => page.getByRole('dialog', { name: 'Bienvenidos a TAN FX' });
const spotlight = (page) => page.locator('div[aria-hidden="true"][class~="z-[81]"]');
const active = (page) => page.locator('#active-sounds-indicator');
const firstPad = (page) => page.locator('#sound-pads-matrix button[id^="pad-"]').first();

async function enterConsole(page) {
  await page.goto('./');
  await expect(welcome(page)).toBeVisible();
  await expect(tour(page)).toHaveCount(0);
  await welcome(page).getByRole('button', { name: 'Ir a la consola' }).click();
  await expect(welcome(page)).toHaveCount(0);
  await expect(tour(page)).toBeVisible();
}
async function reopen(page) {
  await page.locator('#btn-about').click();
  await welcome(page).getByRole('button', { name: 'Ver tutorial interactivo' }).click();
  await expect(tour(page)).toBeVisible();
}

async function checkStep(page, steps, index) {
  const [title, selector] = steps[index];
  const target = page.locator(selector);
  await expect(tour(page).getByRole('heading', { name: title, exact: true })).toBeVisible();
  await expect(tour(page).getByText(`Tutorial TAN FX · ${index + 1} de ${steps.length}`)).toBeVisible();
  await expect(target).toBeVisible();
  await expect(target).toBeInViewport();
  await expect(spotlight(page)).toBeVisible();
  // Scroll changes both rectangles; sample them in a single browser evaluation
  // and wait for the padded target and viewport-clipped spotlight to agree.
  await expect.poll(async () => page.evaluate(({ selector }) => {
    const target = document.querySelector(selector)?.getBoundingClientRect();
    const mark = document.querySelector('div[aria-hidden="true"][class~="z-[81]"]')?.getBoundingClientRect();
    if (!target || !mark) return Infinity;
    const expected = [
      Math.max(0, target.left - 10),
      Math.max(0, target.top - 10),
      Math.min(innerWidth, target.right + 10),
      Math.min(innerHeight, target.bottom + 10),
    ];
    return Math.max(...[mark.left, mark.top, mark.right, mark.bottom].map((n, i) => Math.abs(n - expected[i])));
  }, { selector }), { message: `Spotlight follows ${selector}` }).toBeLessThanOrEqual(2);
}

async function next(page) {
  await tour(page).getByRole('button', { name: 'Siguiente' }).click();
}

async function loadPad(page) {
  const pad = firstPad(page);
  const chooser = page.waitForEvent('filechooser');
  await pad.click();
  await (await chooser).setFiles(audioFile('tutorial-test.wav'));
  await page.locator('#btn-save-name-audio').click();
  await expect(pad).toContainText('tutorial-test');
  return pad;
}

async function visibleSpotlightPoint(page, pad) {
  // Verify the actual hit target is the spotlight, not a disabled/covered pad.
  // Test a coordinate rather than forcing DOM click through the overlay.
  const handle = await pad.elementHandle();
  return page.evaluate((element) => {
    const r = element.getBoundingClientRect();
    const mark = document.querySelector('div[aria-hidden="true"][class~="z-[81]"]');
    for (const dx of [0.5, 0.2, 0.8]) {
      for (const dy of [0.5, 0.2, 0.8]) {
        const x = r.left + dx * r.width, y = r.top + dy * r.height;
        if (document.elementFromPoint(x, y) === mark) return { x, y };
      }
    }
    return null;
  }, handle);
}

for (const { name, viewport, hasTouch } of [
  { name: 'desktop', viewport: { width: 1440, height: 900 }, hasTouch: false },
  { name: 'mobile', viewport: { width: 390, height: 844 }, hasTouch: true },
]) {
  test.describe(name, () => {
    test.use({ viewport, hasTouch });
    test('walks all eleven highlighted controls, resets mode, completes and reopens', async ({ page }) => {
      await enterConsole(page);
      for (let i = 0; i < pads.length; i++) {
        await checkStep(page, pads, i);
        if (i < pads.length - 1) await next(page);
      }
      await tour(page).getByRole('button', { name: 'Anterior' }).click();
      await checkStep(page, pads, 4);
      await tour(page).getByRole('button', { name: 'Recorrido DJ' }).click();
      await expect(page.locator('#btn-mode-dj')).toHaveAttribute('aria-pressed', 'true');
      for (let i = 0; i < dj.length; i++) {
        await checkStep(page, dj, i);
        if (i < dj.length - 1) await next(page);
      }
      await tour(page).getByRole('button', { name: 'Recorrido Pads' }).click();
      await expect(page.locator('#btn-mode-pads')).toHaveAttribute('aria-pressed', 'true');
      await checkStep(page, pads, 0);
      await tour(page).getByRole('button', { name: 'Recorrido DJ' }).click();
      await checkStep(page, dj, 0);
      for (let i = 0; i < dj.length - 1; i++) await next(page);
      await tour(page).getByRole('button', { name: 'Finalizar' }).click();
      await expect(tour(page)).toHaveCount(0);
      await page.reload();
      await expect(page.locator('#btn-open-shows')).toBeVisible();
      await expect(welcome(page)).toHaveCount(0);
      await expect(tour(page)).toHaveCount(0);
      await reopen(page);
      await checkStep(page, pads, 0);
      await tour(page).getByRole('button', { name: 'Cerrar tutorial' }).click();
      await expect(tour(page)).toHaveCount(0);
    });

    test('blocks an actual pointer over the loaded pad during the tour', async ({ page }) => {
      await enterConsole(page);
      await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
      const pad = await loadPad(page);
      // Positive control confirms this exact sound can be started in this context.
      if (hasTouch) await pad.tap(); else await pad.click();
      await expect(active(page)).toHaveText('1 SONANDO');
      await page.locator('#btn-stop-all').click();
      await expect(active(page)).toHaveCount(0);
      await reopen(page);
      for (let i = 0; i < 3; i++) await next(page);
      await checkStep(page, pads, 3);
      await pad.evaluate(el => el.scrollIntoView({ block: 'center', inline: 'nearest' }));
      let point;
      await expect.poll(async () => !!(point = await visibleSpotlightPoint(page, pad)), { message: 'Loaded pad is behind the visible spotlight' }).toBe(true);
      if (hasTouch) await page.touchscreen.tap(point.x, point.y);
      else await page.mouse.click(point.x, point.y);
      await expect(tour(page)).toBeVisible();
      await expect(active(page)).toHaveCount(0);
      await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
      await page.reload();
      await expect(page.locator('#btn-open-shows')).toBeVisible();
      await expect(tour(page)).toHaveCount(0);
    });
  });
}
test('blocks the verified keyboard shortcut during the tutorial', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await enterConsole(page);
  await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
  await loadPad(page);
  await page.keyboard.press('1');
  await expect(active(page)).toHaveText('1 SONANDO');
  await page.locator('#btn-stop-all').click();
  await expect(active(page)).toHaveCount(0);
  await reopen(page);
  for (let i = 0; i < 3; i++) await next(page);
  await checkStep(page, pads, 3);
  await page.keyboard.press('1');
  await expect(active(page)).toHaveCount(0);
  await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
  await page.keyboard.press('1');
  await expect(active(page)).toHaveText('1 SONANDO');
  await page.locator('#btn-stop-all').click();
});

test('remembers the welcome dismissal when the tour is opened directly', async ({ page }) => {
  await page.goto('./');
  await expect(welcome(page)).toBeVisible();
  await welcome(page).getByRole('button', { name: 'Ver tutorial interactivo' }).click();
  await expect(tour(page)).toBeVisible();
  await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
  await page.reload();
  await expect(page.locator('#btn-open-shows')).toBeVisible();
  await expect(tour(page)).toHaveCount(0);
  await expect(welcome(page)).toHaveCount(0);
});

test('stops existing pad playback when changing tour mode', async ({ page }) => {
  await enterConsole(page);
  await tour(page).getByRole('button', { name: 'Saltar tutorial' }).click();
  const pad = await loadPad(page);
  await pad.click();
  await expect(active(page)).toHaveText('1 SONANDO');
  const padId = (await pad.getAttribute('id')).replace(/^pad-/, '');
  const isPlaying = () => page.evaluate(async id => {
    const { audioEngine } = await import('/TanFX-Web/src/services/audioEngine.ts');
    return audioEngine.isPadPlaying(id);
  }, padId);
  // Read the engine directly because the indicator disappears in DJ mode.
  await expect.poll(isPlaying).toBe(true);
  await reopen(page);
  await tour(page).getByRole('button', { name: 'Recorrido DJ' }).click();
  await checkStep(page, dj, 0);
  await expect.poll(isPlaying).toBe(false);
});
