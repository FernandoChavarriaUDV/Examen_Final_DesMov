import { expect, test } from '@playwright/test';

test('muestra la pantalla inicial', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Inspecciones de campo' })).toBeVisible();
});
