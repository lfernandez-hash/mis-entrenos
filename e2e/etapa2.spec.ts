import { expect, test, type Page } from '@playwright/test';

// Fecha local del navegador, igual que la app.
const hoyLocal = (page: Page) =>
  page.evaluate(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  });

const filaDia = (page: Page, i: number) => page.locator('.fila-dia').nth(i);

test.describe('Etapa 2', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Flujo visual: solo en WebKit');

  test('llenar la semana con TP4 y cambiar un solo día', async ({ page }) => {
    await page.goto('/#/semana');
    await expect(page.getByText('Semana vacía')).toBeVisible();
    await page.getByRole('button', { name: 'Usar programa' }).click();
    await expect(page.getByRole('dialog', { name: 'Usar programa' })).toBeVisible();
    await page.screenshot({ path: 'e2e/capturas/programas.png', animations: 'disabled' });
    await page.getByRole('button', { name: /Torso \/ Pierna 4 días/ }).click();

    await expect(page.getByText('Torso / Pierna 4 días aplicado.')).toBeVisible();
    await expect(filaDia(page, 0)).toContainText('Torso A');
    await expect(filaDia(page, 2)).toContainText('Cadera completa');
    await expect(filaDia(page, 2)).toContainText('Cardio suave');
    await expect(filaDia(page, 6)).toContainText('Descanso');
    const antes = await page.locator('.fila-dia').allInnerTexts();

    // Martes: cambiar Pierna A por Cuerpo completo B.
    await filaDia(page, 1).click();
    const dia = page.getByRole('dialog').first();
    await dia.getByRole('button', { name: 'Cambiar' }).click();
    await page.getByRole('dialog', { name: 'Cambiar rutina' }).getByRole('button', { name: /Cuerpo completo B/ }).click();
    await expect(dia.locator('.rp-nombre')).toHaveText('Cuerpo completo B');

    // Y sumarle un extra de gemelos dentro de la misma sesión.
    await dia.getByRole('button', { name: 'Extra' }).click();
    const extras = page.getByRole('dialog', { name: 'Agregar extra' });
    await expect(extras).toContainText('Extra gemelos y tibial');
    await expect(extras).not.toContainText('Torso A'); // solo rutinas que sirven como extra
    await extras.getByRole('button', { name: /Extra gemelos/ }).click();
    await expect(dia.locator('.chip-extra')).toContainText('+ Gemelos y tibial');
    await page.screenshot({ path: 'e2e/capturas/dia.png', animations: 'disabled' });
    await dia.getByRole('button', { name: 'Cerrar' }).click();

    await expect(filaDia(page, 1)).toContainText('Cuerpo completo B + Gemelos y tibial');
    const despues = await page.locator('.fila-dia').allInnerTexts();
    for (const i of [0, 2, 3, 4, 5, 6]) expect(despues[i]).toBe(antes[i]);
    await page.screenshot({ path: 'e2e/capturas/semana.png', animations: 'disabled', fullPage: true });

    // Reemplazar con otro programa pide confirmación.
    await page.getByRole('button', { name: 'Usar programa' }).click();
    await page.getByRole('button', { name: /Semana ocupada/ }).click();
    await expect(page.getByText(/Hay 7 días ya planificados/)).toBeVisible();
    await page.getByRole('button', { name: 'Reemplazar' }).click();
    await expect(filaDia(page, 0)).toContainText('Express torso');
  });

  test('mover un día y copiar la semana anterior', async ({ page }) => {
    await page.goto('/#/semana');
    await page.getByRole('button', { name: 'Usar programa' }).click();
    await page.getByRole('button', { name: /Torso \/ Pierna 4 días/ }).click();
    await expect(filaDia(page, 0)).toContainText('Torso A');

    // Mover el lunes al domingo.
    await filaDia(page, 0).click();
    await page.getByRole('button', { name: 'Mover a otro día' }).click();
    await page.getByRole('group', { name: 'Mover a' }).getByRole('button', { name: /^Dom/ }).click();
    await expect(filaDia(page, 6)).toContainText('Torso A');
    await expect(filaDia(page, 0)).toContainText('Descanso');

    // Semana siguiente: copiar.
    await page.getByRole('button', { name: 'Semana siguiente' }).click();
    await expect(page.getByText('Semana vacía')).toBeVisible();
    await page.getByRole('button', { name: 'Copiar semana anterior' }).click();
    await expect(filaDia(page, 6)).toContainText('Torso A');
    await expect(filaDia(page, 1)).toContainText('Pierna A');
  });

  test('hoy: elegir rutina, sumar extra y ver la sesión', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Nada planificado')).toBeVisible();
    await page.getByRole('button', { name: 'Elegir rutina' }).click();
    await page.getByRole('dialog', { name: 'Elegir rutina' }).getByRole('button', { name: /^Torso A/ }).click();
    await expect(page.locator('.rp-nombre')).toHaveText('Torso A');

    await page.getByRole('button', { name: 'Extra' }).click();
    await page.getByRole('dialog', { name: 'Agregar extra' }).getByRole('button', { name: /Extra brazos/ }).click();
    await expect(page.locator('.chip-extra')).toContainText('+ Brazos');
    await expect(page.getByText('0 de 1 sesión')).toBeVisible();
    await page.screenshot({ path: 'e2e/capturas/hoy.png', animations: 'disabled', fullPage: true });

    await page.getByRole('button', { name: 'Empezar' }).click();
    const vista = page.getByRole('dialog', { name: 'Torso A' });
    await expect(vista).toContainText('Extra · Extra brazos');
    await expect(vista.locator('.fila-sesion').last()).toContainText('Curl martillo');
    await page.screenshot({ path: 'e2e/capturas/vista-sesion.png', animations: 'disabled' });
    await vista.getByRole('button', { name: 'Cerrar' }).click();

    // Quitar el extra.
    await page.getByRole('button', { name: 'Quitar Extra brazos' }).click();
    await expect(page.locator('.chip-extra')).toHaveCount(0);

    // Se ve también en Semana, en el día de hoy.
    await page.getByRole('link', { name: /Esta semana/ }).click();
    await expect(page.locator('.fila-dia.es-hoy')).toContainText('Torso A');
  });

  test('biblioteca: hacer una rutina hoy', async ({ page }) => {
    await page.goto('/#/rutinas/PIERNA_B');
    await page.getByRole('button', { name: 'Hacer hoy' }).click();
    await expect(page.getByRole('heading', { name: 'Hoy' })).toBeVisible();
    await expect(page.locator('.rp-nombre')).toHaveText('Pierna B - Potencia y arquero');

    // Con algo ya planificado, pregunta: el core se puede sumar como extra.
    await page.goto('/#/rutinas/CORE_A');
    await page.getByRole('button', { name: 'Hacer hoy' }).click();
    await page.getByRole('button', { name: /Sumar como extra al final de Pierna B/ }).click();
    await expect(page.locator('.chip-extra')).toContainText('Core A');
  });

  test('parón de 14 días desde hoy', async ({ page }) => {
    await page.goto('/#/semana');
    await expect(page.getByText('Semana vacía')).toBeVisible();
    const hoy = await hoyLocal(page);
    await page.getByRole('button', { name: 'Usar programa' }).click();
    await page.getByRole('button', { name: /Parón de 14 días/ }).click();
    await expect(page.getByLabel('¿Desde qué día?')).toHaveValue(hoy);
    await page.getByRole('button', { name: 'Aplicar' }).click();
    await expect(page.getByText('Parón de 14 días aplicado.')).toBeVisible();
    await expect(page.locator('.fila-dia.es-hoy')).toContainText('Cuerpo completo A');
  });
});
