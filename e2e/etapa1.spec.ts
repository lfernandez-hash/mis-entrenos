import { expect, test } from '@playwright/test';

test.describe('Etapa 1', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Flujo visual: solo en WebKit');

  test('carga los datos de fábrica', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
    await expect(page.getByText('72 ejercicios · 34 rutinas · 7 programas')).toBeVisible();
    await page.screenshot({ path: 'e2e/capturas/hoy.png', fullPage: true });
  });

  test('biblioteca: filtros y detalle de una rutina', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Rutinas' }).click();
    await expect(page.getByRole('heading', { name: 'Rutinas' })).toBeVisible();
    await expect(page.locator('.fila-rutina')).toHaveCount(34);
    await page.screenshot({ path: 'e2e/capturas/rutinas.png' });

    await page.getByRole('tab', { name: 'Extras' }).click();
    await expect(page.locator('.fila-rutina')).toHaveCount(12);
    await page.screenshot({ path: 'e2e/capturas/extras.png' });

    await page.getByRole('tab', { name: 'Todas' }).click();
    await page.getByRole('link', { name: /Torso A/ }).click();
    await expect(page.getByRole('heading', { name: 'Torso A' })).toBeVisible();
    const banca = page.locator('.ejercicio', { hasText: 'Press banca' });
    await expect(banca).toContainText('3 × 6-8');
    await expect(banca).toContainText('RIR 1-2 · descanso 2:30');
    await banca.locator('summary').click();
    await expect(banca).toContainText('Escápulas atrás');
    await page.screenshot({ path: 'e2e/capturas/torso-a.png', fullPage: true });

    // El botón atrás vuelve a la biblioteca.
    await page.getByRole('link', { name: 'Volver a rutinas' }).click();
    await expect(page.getByRole('heading', { name: 'Rutinas' })).toBeVisible();
  });

  test('ajustes muestra la fase inicial', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'Ajustes' }).click();
    await expect(page.getByText('Perder grasa')).toBeVisible();
    await page.getByRole('button', { name: 'Volver' }).click();
    await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
  });
});
