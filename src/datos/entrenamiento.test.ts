import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { BaseEntrenos, sembrar } from './db';
import { cargarSemilla } from './semilla';
import {
  agregarEjercicioSuelto,
  agregarExtraASesion,
  agregarSerie,
  ajustarDescanso,
  descartarSesion,
  desmarcarSerie,
  iniciarSesion,
  leerSesion,
  marcarSerie,
  moverEjercicio,
  quitarSerie,
  reemplazarEjercicio,
  SesionAbierta,
  sesionEnCurso,
  terminarSesion,
  ultimaVez,
} from './entrenamiento';
import { posicionActual } from '../dominio/sesion';

let base: BaseEntrenos;
let nombre: string;
let n = 0;
const T0 = new Date(2026, 11, 28, 18, 0).getTime();
const MIN = 60000;

beforeEach(async () => {
  nombre = `ent-${n++}`;
  base = new BaseEntrenos(nombre);
  await sembrar(base, cargarSemilla(), 1);
});
afterEach(async () => {
  await base.delete();
});

const empezar = (rutina = 'TORSO_A', extras: string[] = [], ahora = T0) =>
  iniciarSesion(base, '2026-12-28', { rutina_id: rutina, extras }, 'perder_grasa', ahora);

async function banca(sesionId: string) {
  const d = (await leerSesion(base, sesionId))!;
  const e = d.ejercicios.find((x) => x.ejercicio_id === 'press_banca')!;
  return { d, e, series: d.series.filter((s) => s.sesion_ejercicio_id === e.id) };
}

describe('empezar', () => {
  it('copia el objetivo de la rutina y los extras al final', async () => {
    const id = await empezar('TORSO_A', ['EXTRA_BRAZOS']);
    const d = (await leerSesion(base, id))!;
    expect(d.sesion).toMatchObject({ estado: 'en_curso', rutina_id: 'TORSO_A', extras: ['EXTRA_BRAZOS'], inicio: T0 });
    const ultimo = d.ejercicios.at(-1)!;
    expect(ultimo).toMatchObject({ ejercicio_id: 'curl_martillo', es_extra: true, origen_extra: 'EXTRA_BRAZOS' });
    const { e, series } = await banca(id);
    expect(e).toMatchObject({ series: 3, min: 6, max: 8, rir_min: 1, rir_max: 2, descanso_seg: 150, es_extra: false });
    expect(series.map((s) => s.valor)).toEqual([8, 8, 8]);
  });

  it('solo puede haber una sesión en curso', async () => {
    const id = await empezar();
    await expect(empezar('PIERNA_A')).rejects.toBeInstanceOf(SesionAbierta);
    expect((await sesionEnCurso(base))?.id).toBe(id);
    await descartarSesion(base, id);
    expect(await sesionEnCurso(base)).toBeUndefined();
    await expect(empezar('PIERNA_A')).resolves.toBeTypeOf('string');
  });
});

describe('registrar series', () => {
  it('una serie sin cambios se registra con un toque y arranca el descanso', async () => {
    const id = await empezar();
    const { series } = await banca(id);
    const s = series[0];
    await marcarSerie(base, s.id, s, T0 + 5 * MIN);
    const despues = (await base.series.get(s.id))!;
    expect(despues).toMatchObject({ estado: 'hecha', valor: 8, rir: 2, hora: T0 + 5 * MIN });
    expect((await base.sesiones.get(id))!.descanso).toEqual({ hasta: T0 + 5 * MIN + 150_000, segundos: 150 });
  });

  it('el peso nuevo pasa a las series siguientes', async () => {
    const id = await empezar();
    const { series } = await banca(id);
    await marcarSerie(base, series[0].id, { ...series[0], peso_kg: 60 });
    const { series: despues } = await banca(id);
    expect(despues.map((s) => s.peso_kg)).toEqual([60, 60, 60]);
  });

  it('al cerrar la app en la serie 2, vuelve a la serie 2 con todo guardado', async () => {
    const id = await empezar();
    const { d, series } = await banca(id);
    // Marca todo lo anterior a la banca y la primera serie de banca.
    const iBanca = d.ejercicios.findIndex((e) => e.ejercicio_id === 'press_banca');
    for (const e of d.ejercicios.slice(0, iBanca)) {
      for (const s of d.series.filter((x) => x.sesion_ejercicio_id === e.id)) await marcarSerie(base, s.id, s);
    }
    await marcarSerie(base, series[0].id, { ...series[0], peso_kg: 60, valor: 7, rir: 1 });
    base.close();

    // "Se apaga el teléfono": se abre de nuevo la misma base.
    const reabierta = new BaseEntrenos(nombre);
    const enCurso = (await sesionEnCurso(reabierta))!;
    expect(enCurso.id).toBe(id);
    const r = (await leerSesion(reabierta, id))!;
    expect(posicionActual(r.ejercicios, r.series)).toEqual({ ejercicio: iBanca, serie: 2 });
    expect(r.series.find((s) => s.id === series[0].id)).toMatchObject({ peso_kg: 60, valor: 7, rir: 1, estado: 'hecha' });
    reabierta.close();
    base = new BaseEntrenos(nombre);
  });

  it('desmarcar, agregar y quitar series', async () => {
    const id = await empezar();
    const { e, series } = await banca(id);
    await marcarSerie(base, series[0].id, { ...series[0], peso_kg: 60 });
    await desmarcarSerie(base, series[0].id);
    expect((await base.series.get(series[0].id))!.estado).toBe('pendiente');

    await agregarSerie(base, e.id);
    let ahora = (await banca(id)).series;
    expect(ahora.map((s) => s.numero)).toEqual([1, 2, 3, 4]);
    expect(ahora[3].peso_kg).toBe(60);

    await quitarSerie(base, ahora[1].id);
    ahora = (await banca(id)).series;
    expect(ahora.map((s) => s.numero)).toEqual([1, 2, 3]);
  });

  it('no deja descanso después de la última serie de la sesión', async () => {
    const id = await empezar('CARDIO_SUAVE');
    const d = (await leerSesion(base, id))!;
    for (const s of d.series) await marcarSerie(base, s.id, s);
    expect((await base.sesiones.get(id))!.descanso).toBeNull();
  });
});

describe('descanso', () => {
  it('sumar, restar y terminar solo cuando se acaba', async () => {
    const id = await empezar();
    const { series } = await banca(id);
    await marcarSerie(base, series[0].id, series[0], T0);
    await ajustarDescanso(base, id, 15, T0);
    expect((await base.sesiones.get(id))!.descanso).toEqual({ hasta: T0 + 165_000, segundos: 165 });
    await ajustarDescanso(base, id, -15, T0 + 100_000);
    expect((await base.sesiones.get(id))!.descanso!.hasta).toBe(T0 + 150_000);
    await ajustarDescanso(base, id, -15, T0 + 140_000);
    expect((await base.sesiones.get(id))!.descanso).toBeNull();
  });
});

describe('cambiar la sesión en marcha', () => {
  it('mover, reemplazar y agregar extras o ejercicios sueltos', async () => {
    const id = await empezar();
    const { d, e } = await banca(id);
    const iBanca = d.ejercicios.indexOf(e);

    await moverEjercicio(base, e.id, 1);
    const movida = (await leerSesion(base, id))!;
    expect(movida.ejercicios[iBanca + 1].id).toBe(e.id);

    await reemplazarEjercicio(base, e.id, 'press_inclinado_mancuernas');
    expect(await base.sesionEjercicios.get(e.id)).toMatchObject({
      ejercicio_id: 'press_inclinado_mancuernas',
      reemplaza_a: 'press_banca',
      series: 3,
      min: 6,
    });
    // Volver al original limpia la marca.
    await reemplazarEjercicio(base, e.id, 'press_banca');
    expect((await base.sesionEjercicios.get(e.id))!.reemplaza_a).toBeNull();

    await agregarExtraASesion(base, id, 'CORE_A');
    await agregarEjercicioSuelto(base, id, 'curl_muneca');
    const final = (await leerSesion(base, id))!;
    expect(final.sesion.extras).toEqual(['CORE_A']);
    expect(final.ejercicios.at(-1)).toMatchObject({ ejercicio_id: 'curl_muneca', origen_extra: 'suelto', es_extra: true });
    expect(final.ejercicios.filter((x) => x.origen_extra === 'CORE_A').length).toBeGreaterThan(0);
    const ordenes = final.ejercicios.map((x) => x.orden);
    expect(new Set(ordenes).size).toBe(ordenes.length);
  });
});

describe('terminar e historial', () => {
  it('lo pendiente queda saltado y la próxima vez precarga lo hecho', async () => {
    const id = await empezar();
    const { series } = await banca(id);
    await marcarSerie(base, series[0].id, { ...series[0], peso_kg: 60, valor: 8 });
    await marcarSerie(base, series[1].id, { ...series[1], peso_kg: 60, valor: 7 });
    await terminarSesion(base, id, T0 + 60 * MIN);

    const d = (await leerSesion(base, id))!;
    expect(d.sesion).toMatchObject({ estado: 'terminada', fin: T0 + 60 * MIN, descanso: null });
    expect(d.series.some((s) => s.estado === 'pendiente')).toBe(false);

    const uv = (await ultimaVez(base, 'press_banca'))!;
    expect(uv.series.map((s) => s.valor)).toEqual([8, 7]);

    const id2 = await empezar('TORSO_A', [], T0 + 2 * 24 * 60 * MIN);
    const { series: nuevas } = await banca(id2);
    expect(nuevas.map((s) => [s.peso_kg, s.valor])).toEqual([
      [60, 8],
      [60, 7],
      [60, 7],
    ]);
  });

  it('editar una rutina no cambia sesiones anteriores', async () => {
    const id = await empezar();
    await terminarSesion(base, id);
    await base.rutinaEjercicios.where('rutina_id').equals('TORSO_A').modify({ series: 5, min: 10, max: 12 });
    const { e } = await banca(id);
    expect(e).toMatchObject({ series: 3, min: 6, max: 8 });
  });

  it('las sesiones descartadas no cuentan como última vez', async () => {
    const id = await empezar();
    const { series } = await banca(id);
    await marcarSerie(base, series[0].id, { ...series[0], peso_kg: 100 });
    await descartarSesion(base, id);
    expect(await ultimaVez(base, 'press_banca')).toBeNull();
  });
});
