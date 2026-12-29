import { expect, test, type Page } from '@playwright/test';

test.describe('Etapa 3', () => {
  test.skip(({ browserName }) => browserName !== 'webkit', 'Flujo visual: solo en WebKit');

  async function empezarTorsoA(page: Page, extra = false) {
    await page.goto('/');
    await page.getByRole('button', { name: 'Elegir rutina' }).click();
    await page.getByRole('dialog', { name: 'Elegir rutina' }).getByRole('button', { name: /^Torso A/ }).click();
    if (extra) {
      await page.getByRole('button', { name: 'Extra' }).click();
      await page.getByRole('dialog', { name: 'Agregar extra' }).getByRole('button', { name: /Extra brazos/ }).click();
    }
    await page.getByRole('button', { name: 'Empezar' }).click();
    await expect(page.locator('.be-posicion')).toHaveText('Ejercicio 1 de 8 · Serie 1 de 2');
  }

  const posicion = (page: Page) => page.locator('.be-posicion');
  const hecha = (page: Page) => page.locator('.boton-marcar');
  const saltarDescanso = (page: Page) => page.locator('.barra-descanso').getByRole('button', { name: 'Saltar' });

  test('registrar series, descanso, cerrar y volver al mismo punto', async ({ page }) => {
    await empezarTorsoA(page);
    // Calentamiento: marcado simple, sin peso.
    await expect(page.getByLabel('kg')).toHaveCount(0);
    await hecha(page).click();
    await expect(page.locator('.barra-descanso')).toContainText('Descanso');
    await saltarDescanso(page).click();
    await hecha(page).click();
    await saltarDescanso(page).click();

    // Press banca, primera vez: elige el peso.
    await expect(posicion(page)).toHaveText('Ejercicio 2 de 8 · Serie 1 de 3');
    await expect(page.locator('.ea-nombre')).toHaveText('Press banca');
    await expect(page.getByText('Primera vez: elige un peso')).toBeVisible();
    await page.getByLabel('kg', { exact: true }).fill('60');
    await expect(page.getByRole('button', { name: 'RIR: repeticiones que te quedaban' }).or(page.locator('.rir .chip[aria-pressed="true"]'))).toHaveText('2');
    await page.screenshot({ path: 'e2e/capturas/entrenar.png', animations: 'disabled' });

    // Un toque registra la serie tal cual y arranca el descanso de 2:30.
    await hecha(page).click();
    await expect(page.locator('.bd-tiempo')).toHaveText(/^2:(30|29|28)$/);
    await page.getByRole('button', { name: '+15' }).click();
    await expect(page.locator('.bd-tiempo')).toHaveText(/^2:4\d$/);
    await page.screenshot({ path: 'e2e/capturas/descanso.png', animations: 'disabled' });
    await expect(posicion(page)).toHaveText('Ejercicio 2 de 8 · Serie 2 de 3');

    // "Se cierra la app": al abrir de nuevo, vuelve directo a la serie 2 con todo guardado.
    await page.goto('/');
    await expect(posicion(page)).toHaveText('Ejercicio 2 de 8 · Serie 2 de 3');
    await expect(page.locator('.serie-compacta.hecha')).toContainText('60 kg × 8');
    await expect(page.getByLabel('kg', { exact: true })).toHaveValue('60');
    await expect(page.locator('.barra-descanso')).toBeVisible(); // el descanso siguió corriendo

    // Corregir la serie 1: 7 repeticiones.
    await page.locator('.serie-compacta.hecha').click();
    await page.locator('.serie-activa.editando').getByRole('button', { name: 'Menos reps' }).click();
    await page.locator('.serie-activa.editando').getByRole('button', { name: 'Listo' }).click();
    await expect(page.locator('.serie-compacta.hecha')).toContainText('60 kg × 7');
  });

  test('el descanso avisa al terminar', async ({ page }) => {
    await page.clock.install();
    await empezarTorsoA(page);
    await hecha(page).click();
    await expect(page.locator('.bd-tiempo')).toHaveText(/^[01]:\d\d$/);
    await page.clock.fastForward(61_000);
    await expect(page.locator('.destello')).toHaveText('¡A la serie!');
    await expect(page.locator('.barra-descanso')).toHaveCount(0);
  });

  test('me molesta, cambiar ejercicio, extra en marcha y terminar con resumen', async ({ page }) => {
    await empezarTorsoA(page);
    await page.getByRole('button', { name: 'Ejercicio siguiente' }).click();
    await expect(page.locator('.ea-nombre')).toHaveText('Press banca');

    await page.getByRole('button', { name: 'Me molesta' }).click();
    await expect(page.getByText('Si duele, no insistas.')).toBeVisible();
    await page.getByLabel('¿Qué sientes? (opcional)').fill('hombro derecho');
    await page.getByRole('button', { name: 'Seguir con cuidado' }).click();
    await expect(page.locator('.ea-molestia')).toContainText('hombro derecho');

    await page.getByRole('button', { name: 'Cambiar', exact: true }).click();
    const cambiar = page.getByRole('dialog', { name: 'Cambiar ejercicio' });
    await expect(cambiar.getByText('Sugeridos')).toBeVisible();
    await cambiar.locator('.lista-rutinas').first().locator('button').first().click();
    await expect(page.getByText('En vez de Press banca')).toBeVisible();

    await page.getByLabel('kg', { exact: true }).fill('20');
    await hecha(page).click();

    // Extra durante el entrenamiento.
    await page.getByRole('button', { name: 'Opciones del entrenamiento' }).click();
    await page.getByRole('button', { name: 'Agregar extra (bloque)' }).click();
    await page.getByRole('dialog', { name: 'Agregar extra' }).getByRole('button', { name: /Extra brazos/ }).click();
    await expect(posicion(page)).toContainText('de 11');
    await page.getByRole('button', { name: /Ver todos/ }).click();
    await expect(page.getByRole('dialog', { name: 'Ejercicios' })).toContainText('Extra · Brazos');
    await page.screenshot({ path: 'e2e/capturas/lista-ejercicios.png', animations: 'disabled' });
    await page.getByRole('dialog', { name: 'Ejercicios' }).getByRole('button', { name: 'Cerrar' }).click();

    // Terminar con series pendientes.
    await page.getByRole('button', { name: 'Opciones del entrenamiento' }).click();
    await page.getByRole('button', { name: 'Terminar entrenamiento' }).click();
    await expect(page.getByText(/Te faltan \d+ series/)).toBeVisible();
    await page.getByRole('button', { name: 'Terminar igual' }).click();

    await expect(page.getByRole('heading', { name: 'Torso A' })).toBeVisible();
    await expect(page.locator('.cifra', { hasText: 'Series efectivas' })).toContainText('1');
    await expect(page.locator('.dia-extras')).toContainText('Brazos');
    await page.getByRole('group', { name: 'Esfuerzo de la sesión' }).getByRole('button', { name: '7' }).click();
    await expect(page.getByRole('group', { name: 'Esfuerzo de la sesión' }).getByRole('button', { name: '7' })).toHaveAttribute('aria-pressed', 'true');
    await page.screenshot({ path: 'e2e/capturas/resumen.png', fullPage: true, animations: 'disabled' });
    await page.getByRole('link', { name: 'Listo' }).click();

    await expect(page.getByRole('link', { name: /Hecha · .* Ver resumen/ })).toBeVisible();
    await expect(page.getByText('1 de 1 sesión')).toBeVisible();
  });

  test('solo un entrenamiento abierto a la vez', async ({ page }) => {
    await empezarTorsoA(page);
    await page.getByRole('link', { name: /Salir/ }).click();
    // Sale a Hoy y el botón dice Continuar.
    await expect(page.getByRole('link', { name: /Continuar · 0\/\d+ series/ })).toBeVisible();
    await page.getByRole('button', { name: 'Sumar otra rutina' }).click();
    await page.getByRole('dialog', { name: 'Sumar otra rutina' }).getByRole('button', { name: /^Core A/ }).click();
    await page.getByRole('button', { name: 'Empezar' }).click();
    await expect(page.getByRole('dialog', { name: 'Hay un entrenamiento abierto' })).toBeVisible();
    await page.getByRole('button', { name: /Descartarlo y empezar Core A/ }).click();
    await expect(page.locator('.ea-nombre')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Opciones del entrenamiento' })).toBeVisible();
  });
});
