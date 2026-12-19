import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
});

test('fits the entire board and supports touch movement, cancellation and invalid taps', async ({ page }) => {
  await expect(page.getByRole('button', { name: /^Hex / })).toHaveCount(25);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const board = await page.locator('svg').boundingBox();
  expect(board).not.toBeNull();
  expect(board!.x).toBeGreaterThanOrEqual(0);
  expect(board!.x + board!.width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.locator('[data-hex="4,4"]').tap();
  await expect(page.locator('#feedback')).toContainText('adjacent');
  await expect(page.locator('#player-mana')).toHaveText('4 / 4');
  await page.getByRole('button', { name: 'Ranged ability' }).tap();
  await expect(page.locator('.legal-target')).toHaveCount(1);
  await page.getByRole('button', { name: 'Cancel selection' }).tap();
  await expect(page.locator('.legal-target')).toHaveCount(0);
  await expect(page.locator('#turn')).toHaveText('Your turn');
  await page.locator('#move').tap();
  await page.locator('[data-hex="2,2"]').tap();
  await expect(page.locator('#move')).toBeDisabled();
  await expect(page.locator('#end')).toBeEnabled();
  await expect(page.locator('[data-hex="2,2"]')).toHaveClass(/player/);
  await page.getByRole('button', { name: 'Basic attack' }).tap();
  await page.locator('[data-hex="2,2"]').tap();
  await expect(page.locator('#feedback')).toContainText('Target the enemy');
  await expect(page.locator('#opponent-health')).toHaveText('8 / 8');
});

test('wins a complete deterministic battle, locks input and restarts', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install();
  await page.locator('#ranged').tap();
  await page.locator('[data-hex="3,2"]').tap();
  await expect(page.locator('#turn')).toContainText('Opponent turn');
  await expect(page.locator('#end')).toBeDisabled();
  await page.locator('[data-hex="0,0"]').tap();
  await expect(page.locator('#player-mana')).toHaveText('2 / 4');
  await page.clock.runFor(500);
  await expect(page.locator('#turn')).toHaveText('Your turn');
  await expect(page.locator('#player-health')).toHaveText('6 / 8');
  await page.locator('#ranged').tap();
  await page.locator('[data-hex="2,2"]').tap();
  await page.clock.runFor(500);
  await expect(page.locator('#player-mana')).toHaveText('0 / 4');
  await expect(page.locator('#ranged')).toBeDisabled();
  await expect(page.locator('#availability')).toContainText('Not enough mana');
  await page.locator('#basic').tap();
  await page.locator('[data-hex="2,2"]').tap();
  await expect(page.locator('#turn')).toHaveText('Victory! You win.');
  await expect(page.locator('#opponent-health')).toHaveText('0 / 8');
  await expect(page.locator('#end')).toBeDisabled();
  await page.clock.runFor(1000);
  await expect(page.locator('#player-health')).toHaveText('4 / 8');
  await page.locator('#restart').tap();
  await expect(page.locator('#turn')).toHaveText('Your turn');
  await expect(page.locator('#player-health')).toHaveText('8 / 8');
  await expect(page.locator('#player-mana')).toHaveText('4 / 4');
  await expect(page.locator('[data-hex="1,2"]')).toHaveClass(/player/);
  await expect(page.locator('#history li')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('End Turn is optional before or after movement; restart cancels pending AI', async ({ page }) => {
  await page.clock.install();
  await page.locator('#end').tap();
  await expect(page.locator('#turn')).toContainText('Opponent turn');
  await page.locator('#restart').tap();
  await page.clock.runFor(1000);
  await expect(page.locator('#player-health')).toHaveText('8 / 8');
  await expect(page.locator('[data-hex="3,2"]')).toHaveClass(/opponent/);
  await page.locator('[data-hex="2,1"]').tap();
  await page.locator('#end').tap();
  await page.clock.runFor(500);
  await expect(page.locator('#turn')).toHaveText('Your turn');
  await expect(page.locator('#move')).toBeEnabled();
});

test('repeated passing leads to defeat and stops game actions', async ({ page }) => {
  await page.clock.install();
  for (let i = 0; i < 4; i++) {
    await page.locator('#end').tap();
    await page.clock.runFor(500);
  }
  await expect(page.locator('#turn')).toHaveText('Defeat. Opponent wins.');
  await expect(page.locator('#player-health')).toHaveText('0 / 8');
  await expect(page.locator('#ranged')).toBeDisabled();
  await expect(page.locator('#end')).toBeDisabled();
  await page.locator('#restart').tap();
  await expect(page.locator('#turn')).toHaveText('Your turn');
});

test('hexes and controls support keyboard input and labelled feedback', async ({ page }) => {
  await page.clock.install();
  await page.locator('[data-hex="2,2"]').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-hex="2,2"]')).toHaveClass(/player/);
  await page.locator('#basic').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#basic')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('[data-hex="3,2"]').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#opponent-health')).toHaveText('6 / 8');
  await expect(page.getByRole('status')).toContainText('basic attack');
});
