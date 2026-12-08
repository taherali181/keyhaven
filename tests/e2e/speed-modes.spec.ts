import { expect, test } from '@playwright/test';

const target = (page: import('@playwright/test').Page) => page.locator('.typing-character').evaluateAll(nodes => nodes.map(node => node.textContent).join(''));

test('Speed offers quote, custom and zen tests, and remembers the last one', async ({ page }) => {
  test.setTimeout(45_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/speed');
  await expect(page.getByRole('group', { name: 'Test mode' })).toBeVisible();

  // Quote: a real quote, with who said it.
  await page.getByRole('button', { name: 'Quote', exact: true }).click();
  await expect(page.locator('.speed-attribution')).toContainText('—');
  await expect(page.locator('.typing-character').first()).toBeVisible();

  // Custom: your own text, made typeable.
  await page.getByRole('button', { name: 'Custom', exact: true }).click();
  const editor = page.getByRole('textbox', { name: /Your practice text/ });
  await expect(editor).toBeFocused();
  await editor.fill('“Practice” makes\nprogress.');
  await page.getByRole('button', { name: 'Use this text' }).click();
  await expect.poll(() => target(page)).toBe('"Practice" makes progress.');

  // Zen: no clock; Shift+Enter ends it with a result.
  await page.getByRole('button', { name: 'Zen', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Zen', exact: true })).toHaveAttribute('aria-pressed', 'true');
  const input = page.getByLabel('Typing input');
  const first = await page.locator('.typing-character').first().innerText();
  await input.press(first);
  await expect(page.getByRole('button', { name: /Finish/ })).toBeEnabled();
  await input.press('Shift+Enter');
  await expect(page.getByRole('dialog', { name: 'Until you stop' })).toBeVisible();

  // The setup is remembered.
  await page.reload();
  await expect(page.getByRole('button', { name: 'Zen', exact: true })).toHaveAttribute('aria-pressed', 'true');
});

test('a speed result counts the key left wrong and shows it on the keyboard', async ({ page }) => {
  test.setTimeout(30_000);
  await page.goto('/speed');
  await page.getByRole('button', { name: 'Words', exact: true }).click();
  await page.getByRole('group', { name: 'Words' }).getByRole('button', { name: '10', exact: true }).click();
  await expect(page.locator('.typing-character').first()).toBeVisible();
  const text = await target(page);
  const input = page.getByLabel('Typing input');
  // One wrong key left in place (backspacing would take the mistake back), then the rest as written.
  const wrong = text[0] === 'z' ? 'q' : 'z';
  await input.press(wrong);
  for (const character of text.slice(1)) await input.press(character === ' ' ? 'Space' : character);
  const dialog = page.getByRole('dialog', { name: '10 words' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'This run' }).click();
  await expect(dialog.locator('.results-chars .is-incorrect dd')).toHaveText('1');
  await expect(dialog.getByRole('heading', { name: 'Missed keys' })).toBeVisible();
});

test('the records bar previews your runs on hover and reopens the last result', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/speed');
  await expect(page.locator('.speed-records')).toBeVisible();
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('KeyHavenDB');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const now = Date.now();
    const transaction = database.transaction(['testResults'], 'readwrite');
    const store = transaction.objectStore('testResults');
    store.put({ clientId: crypto.randomUUID(), mode: 'speed-test', subMode: '30s', title: 'Speed Test · 30s', wpm: 64, rawWpm: 66, accuracy: 94, consistency: 78, duration: 30, timestamp: now - 7_200_000, errors: 4, errorKeys: { e: 3, t: 1 }, totalChars: 170, correctChars: 166, incorrectChars: 4 });
    store.put({ clientId: crypto.randomUUID(), mode: 'speed-test', subMode: '30s', title: 'Speed Test · 30s', wpm: 58, rawWpm: 61, accuracy: 97, consistency: 81, duration: 30, timestamp: now - 3_600_000, errors: 2, errorKeys: { r: 2 }, totalChars: 150, correctChars: 148, incorrectChars: 2 });
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    database.close();
  });
  await page.reload();
  const bar = page.getByRole('button', { name: /Open your last 30s result: 58 wpm/ });
  await bar.hover();
  const card = page.getByRole('tooltip');
  await expect(card).toContainText('Personal best');
  await expect(card).toContainText('64');
  await bar.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toHaveAccessibleName('30 seconds');
  await expect(dialog.locator('.results-wpm-value .sr-only')).toHaveText('58');

  // Clicking an earlier run in the history shows it in place of the latest one and marks it in the list.
  const earlier = dialog.getByRole('button', { name: /: 64 wpm, 94% accuracy/ });
  await earlier.click();
  await expect(earlier).toHaveAttribute('aria-pressed', 'true');
  await expect(dialog.locator('.results-wpm-value .sr-only')).toHaveText('64');
  await expect(dialog.getByText(/Showing an earlier attempt/)).toBeVisible();
  await expect(dialog).toHaveAccessibleName('Speed Test · 30s');
  await dialog.getByRole('button', { name: 'This run' }).click();
  await expect(dialog.locator('.results-chars')).toContainText('170');
  await dialog.getByRole('button', { name: 'Back to this attempt' }).click();
  await expect(dialog.locator('.results-wpm-value .sr-only')).toHaveText('58');

  // The hover card opens it too.
  await dialog.getByRole('button', { name: 'Close results' }).click();
  await expect(dialog).toHaveCount(0);
  await bar.hover();
  await card.click();
  await expect(dialog).toBeVisible();
});
