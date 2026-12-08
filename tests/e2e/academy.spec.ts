import { expect, test, type Page } from '@playwright/test';

async function typePassage(page: Page) {
  await page.locator('.typing-character').first().waitFor();
  const text = await page.locator('.typing-copy .typing-character').evaluateAll(nodes => nodes.map(node => node.textContent ?? '').join(''));
  await page.locator('.typing-surface').click();
  await page.keyboard.type(text);
}

test('the keyboard guide stays visible while typing a lesson', async ({ page }) => {
  await page.goto('/academy');
  await page.getByRole('button', { name: 'Course' }).click();
  await page.getByRole('button', { name: /F, J, D and K/ }).click();
  await expect(page.getByRole('heading', { name: 'F, J, D and K' })).toBeVisible();
  await page.getByRole('button', { name: 'Start lesson' }).click();
  await page.locator('.typing-character').first().waitFor();
  const text = await page.locator('.typing-copy .typing-character').evaluateAll(nodes => nodes.map(node => node.textContent ?? '').join(''));
  await page.locator('.typing-surface').click();
  await page.keyboard.type(text.slice(0, 4));
  const guide = page.getByRole('img', { name: /^Keyboard guide\. Next key/ });
  await expect(guide).toBeVisible();
  await expect(guide).toHaveAttribute('aria-label', new RegExp(`Next key ${text[4] === ' ' ? 'Space' : text[4].toUpperCase()}`));
  await expect(page.locator('.kb-key[data-next]')).toHaveCount(1);
});

test('passing a checkpoint unlocks the next lesson', async ({ page }) => {
  await page.goto('/academy');
  await expect(page.getByText('Your practice plan')).toBeVisible();
  await page.evaluate(async () => {
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('KeyHavenDB');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const transaction = database.transaction('academyState', 'readwrite');
    transaction.objectStore('academyState').put({ id: 'academy', version: 2, placementComplete: false, currentLessonId: 'home-1', lessons: { 'home-1': { stepIndex: 3, bestWpm: 0, bestAccuracy: 0, stars: 0, attempts: 3 } }, keyStats: {}, practiceLog: {}, dailyGoalMinutes: 10, updatedAt: 1, dirty: 1 });
    await new Promise<void>((resolve, reject) => { transaction.oncomplete = () => resolve(); transaction.onerror = () => reject(transaction.error); });
    database.close();
  });
  await page.reload();
  await page.getByRole('button', { name: 'Course' }).click();
  await expect(page.getByRole('button', { name: /The whole home row/ })).toBeDisabled();
  await page.getByRole('button', { name: /F, J, D and K/ }).click();
  await page.getByRole('button', { name: 'Resume at step 4' }).click();
  await typePassage(page);
  const result = page.getByRole('dialog', { name: /^Passed · \d of 3 stars$/ });
  await expect(result).toBeVisible();
  await expect(result.getByRole('heading', { name: 'Previous results' })).toBeVisible();
  await result.getByRole('button', { name: 'Next: The whole home row' }).click();
  await expect(page.getByRole('heading', { name: 'The whole home row' })).toBeVisible();
  await page.getByRole('button', { name: 'Course', exact: true }).click();
  await expect(page.getByRole('button', { name: /The whole home row/ })).toBeEnabled();
  await expect(page.getByRole('button', { name: /F, J, D and K/ })).toContainText('Passed');
});

test('the Academy plan offers a daily challenge, and the course has the new lessons', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/academy');
  const challenge = page.getByRole('button', { name: /Daily challenge/ });
  await expect(challenge).toContainText(/Reach \d+ wpm at 96%/);
  await challenge.click();
  await expect(page.getByText('Daily challenge', { exact: true })).toBeVisible();
  await expect(page.locator('.typing-character').first()).toBeVisible();
  await page.getByRole('button', { name: 'Academy' }).first().click();

  await page.getByRole('button', { name: 'Course' }).click();
  for (const title of ['Acronyms and title case', 'Brackets and braces', 'At, hash and friends', 'Code basics', 'Code in context', 'Awkward pairs', 'Sprint drills']) {
    await expect(page.getByRole('button', { name: new RegExp(title) })).toBeVisible();
  }
});
