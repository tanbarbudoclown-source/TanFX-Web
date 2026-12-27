import { expect, test } from '@playwright/test';

async function openDjMode(page) {
  await page.goto('./');
  const start = page.getByRole('button', { name: 'Ir a la consola' });
  await start.click();
  await page.getByRole('button', { name: 'Saltar tutorial' }).click();
  await page.getByRole('button', { name: 'MODO DJ' }).click();
  await expect(page.getByRole('heading', { name: 'MEZCLA DE DOS DECKS' })).toBeVisible();
}

test('places both decks around the mixer on desktop', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openDjMode(page);

  const [deckA, mixer, deckB] = await Promise.all([
    page.getByTestId('dj-deck-a').boundingBox(),
    page.getByTestId('dj-mixer').boundingBox(),
    page.getByTestId('dj-deck-b').boundingBox(),
  ]);
  expect(deckA).not.toBeNull();
  expect(mixer).not.toBeNull();
  expect(deckB).not.toBeNull();
  expect(deckA.x).toBeLessThan(mixer.x);
  expect(mixer.x).toBeLessThan(deckB.x);
  expect(Math.abs(deckA.y - mixer.y)).toBeLessThan(2);
  expect(Math.abs(deckB.y - mixer.y)).toBeLessThan(2);
});

test('stacks decks and mixer vertically on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openDjMode(page);

  const [deckA, deckB, mixer] = await Promise.all([
    page.getByTestId('dj-deck-a').boundingBox(),
    page.getByTestId('dj-deck-b').boundingBox(),
    page.getByTestId('dj-mixer').boundingBox(),
  ]);
  expect(deckA).not.toBeNull();
  expect(deckB).not.toBeNull();
  expect(mixer).not.toBeNull();
  expect(deckA.y).toBeLessThan(deckB.y);
  expect(deckB.y).toBeLessThan(mixer.y);
});
