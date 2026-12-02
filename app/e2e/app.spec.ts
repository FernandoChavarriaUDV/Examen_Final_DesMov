import { expect, test } from '@playwright/test';

test('redirige al inicio de sesión e impide enviar un formulario vacío', async ({ page }) => {
  await page.goto('/home');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Ingresar' })).toBeDisabled();
});
