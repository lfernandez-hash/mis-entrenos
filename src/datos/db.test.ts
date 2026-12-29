import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseEntrenos, fechaLocal, sembrar } from './db';
import { cargarSemilla } from './semilla';
import type { Semilla } from './parser';

let base: BaseEntrenos;
let n = 0;

beforeEach(() => {
  base = new BaseEntrenos(`prueba-${n++}`);
});
afterEach(async () => {
  await base.delete();
});

describe('siembra de datos de fábrica', () => {
  it('la primera vez carga todo y la fase parte en "perder grasa"', async () => {
    expect(await sembrar(base, cargarSemilla(), 1)).toBe('primera_vez');
    expect(await base.ejercicios.count()).toBe(72);
    expect(await base.rutinas.count()).toBe(34);
    expect(await base.programas.count()).toBe(7);
    const ajustes = await base.ajustes.get('ajustes');
    expect(ajustes?.fase_activa).toBe('perder_grasa');
    expect(ajustes?.version_datos).toBe(1);
  });

  it('abrir la app de nuevo no duplica ni cambia nada', async () => {
    await sembrar(base, cargarSemilla(), 1);
    expect(await sembrar(base, cargarSemilla(), 1)).toBe('sin_cambios');
    expect(await base.rutinaEjercicios.count()).toBe(152);
  });

  it('al subir la versión actualiza lo de fábrica sin tocar lo propio', async () => {
    await sembrar(base, cargarSemilla(), 1);
    await base.ajustes.update('ajustes', { fase_activa: 'ganar_musculo' });
    await base.rutinas.add({
      id: 'MI_RUTINA', nombre: 'Mía', categoria: 'fuerza', descripcion: '',
      es_de_fabrica: false, archivada: false, sirve_como_extra: false,
    });
    await base.rutinaEjercicios.add({
      id: 'MI_RUTINA#1', rutina_id: 'MI_RUTINA', orden: 1, bloque: 'principal', ejercicio_id: 'press_banca',
      series: 5, min: 5, max: 5, unidad: 'reps', por_lado: false, descanso_seg: 180, rir_min: 1, rir_max: 2,
    });

    // Nueva semilla: TORSO_A pasa a 4 series de banca y CORE_B desaparece.
    const nueva: Semilla = structuredClone(cargarSemilla());
    nueva.rutinaEjercicios.find((x) => x.id === 'TORSO_A#2')!.series = 4;
    nueva.rutinas = nueva.rutinas.filter((r) => r.id !== 'CORE_B');
    nueva.rutinaEjercicios = nueva.rutinaEjercicios.filter((x) => x.rutina_id !== 'CORE_B');

    expect(await sembrar(base, nueva, 2)).toBe('actualizada');
    expect((await base.rutinaEjercicios.get('TORSO_A#2'))?.series).toBe(4);
    expect((await base.rutinas.get('CORE_B'))?.archivada).toBe(true);
    expect(await base.rutinaEjercicios.where('rutina_id').equals('CORE_B').count()).toBe(0);
    expect(await base.rutinaEjercicios.get('MI_RUTINA#1')).toBeDefined();
    const ajustes = await base.ajustes.get('ajustes');
    expect(ajustes?.fase_activa).toBe('ganar_musculo');
    expect(ajustes?.version_datos).toBe(2);
  });
});

describe('fecha local', () => {
  it('usa la fecha del teléfono, no la de UTC', () => {
    // Domingo 23:30 en hora local sigue siendo domingo.
    expect(fechaLocal(new Date(2027, 0, 3, 23, 30))).toBe('2027-01-03');
  });
});
