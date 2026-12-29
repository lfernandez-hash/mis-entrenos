import { expect, test } from '@playwright/test';

test('abre y muestra las rutinas en modo avión', async ({ page, context }) => {
  await page.goto('/#/ajustes');
  await expect(page.getByText('72 ejercicios')).toBeVisible();
  // Espera a que el teléfono termine de guardar la app para usarla sin internet.
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect(page.locator('.chequeo.ok', { hasText: 'Funciona sin internet' })).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText('72 ejercicios · 34 rutinas · 7 programas')).toBeVisible();
  await page.getByRole('button', { name: 'Rutinas' }).click();
  await page.getByRole('link', { name: /Pierna B/ }).click();
  await expect(page.locator('.ejercicio', { hasText: 'Curl nórdico' })).toContainText('3 × 4-6');

  // La planificación también funciona sin internet.
  await page.getByRole('button', { name: 'Semana' }).click();
  await page.getByRole('button', { name: 'Usar programa' }).click();
  await page.getByRole('button', { name: /Torso \/ Pierna 4 días/ }).click();
  await expect(page.locator('.fila-dia').first()).toContainText('Torso A');

  // Y un entrenamiento completo, de principio a fin, sin internet.
  await page.goto('/#/rutinas/CARDIO_SUAVE');
  await page.getByRole('button', { name: 'Hacer hoy' }).click();
  // Hoy ya tiene la rutina de TP4: hacer el cardio en vez de eso.
  await page.getByRole('button', { name: /en vez de eso/ }).click();
  await page.getByRole('button', { name: 'Empezar' }).click();
  await page.locator('.boton-marcar').click(); // una sola serie
  await expect(page.getByText('¡Todo hecho!')).toBeVisible();
  await page.getByRole('button', { name: 'Terminar entrenamiento' }).click();
  await page.getByRole('button', { name: 'Terminar', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Cardio suave' })).toBeVisible();
  await page.getByRole('link', { name: 'Listo' }).click();
  await expect(page.getByRole('link', { name: /Hecha/ })).toBeVisible();
});
