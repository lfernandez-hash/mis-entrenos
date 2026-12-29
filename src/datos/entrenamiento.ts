// Entrenamiento guiado: cada acción se guarda al instante en la base local, así que si
// se cierra la app o se apaga el teléfono, se vuelve al mismo punto.

import type { BaseEntrenos } from './db';
import { componerSesion } from '../dominio/planificacion';
import { objetivoSuelto, seriesIniciales } from '../dominio/sesion';
import type { Ejercicio, Fase, RutinaPlanificada, Serie, Sesion, SesionEjercicio } from '../dominio/tipos';

export const nuevoId = (): string => crypto.randomUUID();

export class SesionAbierta extends Error {
  constructor(public sesion: Sesion) {
    super('Ya hay un entrenamiento en curso');
  }
}

export async function sesionEnCurso(base: BaseEntrenos): Promise<Sesion | undefined> {
  return base.sesiones.where('estado').equals('en_curso').first();
}

export interface UltimaVez {
  sesion: Sesion;
  ejercicio: SesionEjercicio;
  series: Serie[];
}

/**
 * La última sesión terminada en que se hizo ese ejercicio, con sus series hechas.
 * Con `unidad`, solo cuenta si se midió igual (reps con reps, segundos con segundos).
 */
export async function ultimaVez(
  base: BaseEntrenos,
  ejercicioId: string,
  opciones: { unidad?: SesionEjercicio['unidad']; excluirSesion?: string } = {},
): Promise<UltimaVez | null> {
  const usos = await base.sesionEjercicios.where('ejercicio_id').equals(ejercicioId).toArray();
  const sesiones = new Map(
    (await base.sesiones.bulkGet([...new Set(usos.map((u) => u.sesion_id))]))
      .filter((s): s is Sesion => !!s && s.estado === 'terminada' && s.id !== opciones.excluirSesion)
      .map((s) => [s.id, s]),
  );
  const candidatos = usos
    .filter((u) => sesiones.has(u.sesion_id) && (!opciones.unidad || u.unidad === opciones.unidad))
    .sort((a, b) => sesiones.get(b.sesion_id)!.inicio - sesiones.get(a.sesion_id)!.inicio);
  for (const u of candidatos) {
    const series = (await base.series.where('sesion_ejercicio_id').equals(u.id).toArray())
      .filter((s) => s.estado === 'hecha')
      .sort((a, b) => a.numero - b.numero);
    if (series.length > 0) return { sesion: sesiones.get(u.sesion_id)!, ejercicio: u, series };
  }
  return null;
}

type Objetivo = Omit<SesionEjercicio, 'id' | 'sesion_id' | 'orden' | 'ejercicio_id' | 'reemplaza_a' | 'molestia' | 'nota' | 'es_extra' | 'origen_extra'>;

async function crearEjercicio(
  base: BaseEntrenos,
  datos: { sesion_id: string; orden: number; ejercicio_id: string; es_extra: boolean; origen_extra: string | null } & Objetivo,
): Promise<{ ejercicio: SesionEjercicio; series: Serie[] }> {
  const ejercicio: SesionEjercicio = {
    id: nuevoId(),
    sesion_id: datos.sesion_id,
    orden: datos.orden,
    ejercicio_id: datos.ejercicio_id,
    reemplaza_a: null,
    molestia: false,
    nota: '',
    es_extra: datos.es_extra,
    origen_extra: datos.origen_extra,
    bloque: datos.bloque,
    series: datos.series,
    min: datos.min,
    max: datos.max,
    unidad: datos.unidad,
    por_lado: datos.por_lado,
    descanso_seg: datos.descanso_seg,
    rir_min: datos.rir_min,
    rir_max: datos.rir_max,
  };
  const antes = await ultimaVez(base, datos.ejercicio_id, { unidad: datos.unidad });
  return { ejercicio, series: seriesIniciales(ejercicio, antes?.series ?? null, nuevoId) };
}

/** Empieza una sesión con una rutina y sus extras. Solo puede haber una en curso. */
export async function iniciarSesion(
  base: BaseEntrenos,
  fecha: string,
  planificada: RutinaPlanificada,
  fase: Fase,
  ahora = Date.now(),
): Promise<string> {
  return base.transaction('rw', [base.sesiones, base.sesionEjercicios, base.series, base.rutinaEjercicios], async () => {
    const abierta = await sesionEnCurso(base);
    if (abierta) throw new SesionAbierta(abierta);

    const ids = [planificada.rutina_id, ...planificada.extras];
    const items = componerSesion(
      planificada.rutina_id,
      planificada.extras,
      await base.rutinaEjercicios.where('rutina_id').anyOf(ids).toArray(),
    );
    const sesion: Sesion = {
      id: nuevoId(),
      fecha,
      rutina_id: planificada.rutina_id,
      extras: [...planificada.extras],
      estado: 'en_curso',
      inicio: ahora,
      fin: null,
      minutos_corregidos: null,
      esfuerzo: null,
      nota: '',
      fase,
      descanso: null,
    };
    const ejercicios: SesionEjercicio[] = [];
    const series: Serie[] = [];
    for (const x of items) {
      const nuevo = await crearEjercicio(base, { ...x, sesion_id: sesion.id, orden: x.posicion });
      ejercicios.push(nuevo.ejercicio);
      series.push(...nuevo.series);
    }
    await base.sesiones.add(sesion);
    await base.sesionEjercicios.bulkAdd(ejercicios);
    await base.series.bulkAdd(series);
    return sesion.id;
  });
}

export interface DatosSesion {
  sesion: Sesion;
  /** Ordenados por `orden`. */
  ejercicios: SesionEjercicio[];
  series: Serie[];
  catalogo: Map<string, Ejercicio>;
}

export async function leerSesion(base: BaseEntrenos, id: string): Promise<DatosSesion | null> {
  const sesion = await base.sesiones.get(id);
  if (!sesion) return null;
  const ejercicios = (await base.sesionEjercicios.where('sesion_id').equals(id).toArray()).sort((a, b) => a.orden - b.orden);
  const series = await base.series.where('sesion_ejercicio_id').anyOf(ejercicios.map((e) => e.id)).toArray();
  const usados = new Set(ejercicios.flatMap((e) => [e.ejercicio_id, e.reemplaza_a ?? e.ejercicio_id]));
  const catalogo = new Map(
    (await base.ejercicios.bulkGet([...usados])).filter((e): e is Ejercicio => !!e).map((e) => [e.id, e]),
  );
  return { sesion, ejercicios, series: series.sort((a, b) => a.numero - b.numero), catalogo };
}

// --- Series --------------------------------------------------------------------------

export type ValoresSerie = Pick<Serie, 'peso_kg' | 'texto_banda' | 'valor' | 'rir'>;

/**
 * Marca una serie como hecha y arranca el descanso. Si cambió el peso, las series
 * pendientes de ese ejercicio pasan a ese peso.
 */
export async function marcarSerie(base: BaseEntrenos, serieId: string, valores: ValoresSerie, ahora = Date.now()) {
  await base.transaction('rw', [base.series, base.sesionEjercicios, base.sesiones], async () => {
    const serie = await base.series.get(serieId);
    if (!serie) return;
    const ej = (await base.sesionEjercicios.get(serie.sesion_ejercicio_id))!;
    await base.series.update(serieId, { ...valores, estado: 'hecha', hora: ahora });
    await base.series
      .where('sesion_ejercicio_id')
      .equals(ej.id)
      .filter((s) => s.estado === 'pendiente' && s.numero > serie.numero)
      .modify({ peso_kg: valores.peso_kg, texto_banda: valores.texto_banda });

    // Descanso solo si queda algo por hacer en la sesión.
    const delaSesion = (await base.sesionEjercicios.where('sesion_id').equals(ej.sesion_id).toArray()).map((e) => e.id);
    const quedan = await base.series
      .where('sesion_ejercicio_id')
      .anyOf(delaSesion)
      .filter((s) => s.estado === 'pendiente')
      .count();
    const seg = ej.descanso_seg;
    await base.sesiones.update(ej.sesion_id, {
      descanso: quedan > 0 && seg > 0 ? { hasta: ahora + seg * 1000, segundos: seg } : null,
    });
  });
}

/** Corrige los números de una serie ya hecha. */
export async function editarSerie(base: BaseEntrenos, serieId: string, valores: ValoresSerie) {
  await base.series.update(serieId, valores);
}

export async function desmarcarSerie(base: BaseEntrenos, serieId: string) {
  await base.series.update(serieId, { estado: 'pendiente', hora: null });
}

export async function saltarSerie(base: BaseEntrenos, serieId: string, ahora = Date.now()) {
  await base.series.update(serieId, { estado: 'saltada', hora: ahora });
}

/** Agrega una serie al final del ejercicio, copiando la última. */
export async function agregarSerie(base: BaseEntrenos, sesionEjercicioId: string) {
  await base.transaction('rw', base.series, async () => {
    const series = (await base.series.where('sesion_ejercicio_id').equals(sesionEjercicioId).toArray()).sort(
      (a, b) => a.numero - b.numero,
    );
    const ultima = series.at(-1);
    await base.series.add({
      id: nuevoId(),
      sesion_ejercicio_id: sesionEjercicioId,
      numero: (ultima?.numero ?? 0) + 1,
      estado: 'pendiente',
      peso_kg: ultima?.peso_kg ?? null,
      texto_banda: ultima?.texto_banda ?? null,
      valor: ultima?.valor ?? null,
      rir: ultima?.rir ?? null,
      hora: null,
    });
  });
}

/** Quita una serie pendiente y renumera las siguientes. */
export async function quitarSerie(base: BaseEntrenos, serieId: string) {
  await base.transaction('rw', base.series, async () => {
    const serie = await base.series.get(serieId);
    if (!serie || serie.estado !== 'pendiente') return;
    await base.series.delete(serieId);
    await base.series
      .where('sesion_ejercicio_id')
      .equals(serie.sesion_ejercicio_id)
      .filter((s) => s.numero > serie.numero)
      .modify((s) => {
        s.numero -= 1;
      });
  });
}

// --- Descanso -------------------------------------------------------------------------

export async function ajustarDescanso(base: BaseEntrenos, sesionId: string, segundos: number, ahora = Date.now()) {
  await base.transaction('rw', base.sesiones, async () => {
    const s = await base.sesiones.get(sesionId);
    if (!s?.descanso) return;
    const hasta = s.descanso.hasta + segundos * 1000;
    await base.sesiones.update(sesionId, {
      descanso: hasta <= ahora ? null : { hasta, segundos: Math.max(1, s.descanso.segundos + segundos) },
    });
  });
}

export async function terminarDescanso(base: BaseEntrenos, sesionId: string) {
  await base.sesiones.update(sesionId, { descanso: null });
}

// --- Ejercicios -------------------------------------------------------------------------

/** Sube (-1) o baja (+1) un ejercicio en el orden de la sesión. */
export async function moverEjercicio(base: BaseEntrenos, sesionEjercicioId: string, dir: -1 | 1) {
  await base.transaction('rw', base.sesionEjercicios, async () => {
    const ej = await base.sesionEjercicios.get(sesionEjercicioId);
    if (!ej) return;
    const todos = (await base.sesionEjercicios.where('sesion_id').equals(ej.sesion_id).toArray()).sort(
      (a, b) => a.orden - b.orden,
    );
    const i = todos.findIndex((e) => e.id === ej.id);
    const otro = todos[i + dir];
    if (!otro) return;
    await base.sesionEjercicios.update(ej.id, { orden: otro.orden });
    await base.sesionEjercicios.update(otro.id, { orden: ej.orden });
  });
}

/** Cambia un ejercicio por otro. Mantiene el objetivo; el peso pasa a ser el del nuevo. */
export async function reemplazarEjercicio(base: BaseEntrenos, sesionEjercicioId: string, nuevoEjercicioId: string) {
  const ej = await base.sesionEjercicios.get(sesionEjercicioId);
  if (!ej || ej.ejercicio_id === nuevoEjercicioId) return;
  const antes = await ultimaVez(base, nuevoEjercicioId, { unidad: ej.unidad });
  await base.transaction('rw', [base.sesionEjercicios, base.series], async () => {
    const original = ej.reemplaza_a ?? ej.ejercicio_id;
    await base.sesionEjercicios.update(ej.id, {
      ejercicio_id: nuevoEjercicioId,
      reemplaza_a: original === nuevoEjercicioId ? null : original,
      molestia: false,
    });
    const pendientes = await base.series
      .where('sesion_ejercicio_id')
      .equals(ej.id)
      .filter((s) => s.estado === 'pendiente')
      .toArray();
    for (const s of pendientes) {
      const previa = antes?.series[s.numero - 1] ?? antes?.series.at(-1);
      await base.series.update(s.id, {
        peso_kg: previa?.peso_kg ?? null,
        texto_banda: previa?.texto_banda ?? null,
        valor: previa?.valor ?? ej.max,
      });
    }
  });
}

/** "Me molesta": deja la marca y la nota. Ese ejercicio no recibirá sugerencia de subir. */
export async function marcarMolestia(base: BaseEntrenos, sesionEjercicioId: string, molestia: boolean, nota: string) {
  await base.sesionEjercicios.update(sesionEjercicioId, { molestia, nota });
}

/** Salta todas las series pendientes de un ejercicio. */
export async function saltarEjercicio(base: BaseEntrenos, sesionEjercicioId: string, ahora = Date.now()) {
  await base.series
    .where('sesion_ejercicio_id')
    .equals(sesionEjercicioId)
    .filter((s) => s.estado === 'pendiente')
    .modify({ estado: 'saltada', hora: ahora });
}

async function siguienteOrden(base: BaseEntrenos, sesionId: string): Promise<number> {
  const todos = await base.sesionEjercicios.where('sesion_id').equals(sesionId).toArray();
  return Math.max(0, ...todos.map((e) => e.orden)) + 1;
}

/** Suma un bloque extra completo al final de la sesión (16.3). */
export async function agregarExtraASesion(base: BaseEntrenos, sesionId: string, rutinaId: string) {
  const items = (await base.rutinaEjercicios.where('rutina_id').equals(rutinaId).toArray()).sort(
    (a, b) => a.orden - b.orden,
  );
  let orden = await siguienteOrden(base, sesionId);
  const ejercicios: SesionEjercicio[] = [];
  const series: Serie[] = [];
  for (const x of items) {
    const nuevo = await crearEjercicio(base, {
      ...x,
      sesion_id: sesionId,
      orden: orden++,
      es_extra: true,
      origen_extra: rutinaId,
    });
    ejercicios.push(nuevo.ejercicio);
    series.push(...nuevo.series);
  }
  await base.transaction('rw', [base.sesiones, base.sesionEjercicios, base.series], async () => {
    const s = await base.sesiones.get(sesionId);
    if (!s) return;
    await base.sesiones.update(sesionId, { extras: [...s.extras, rutinaId] });
    await base.sesionEjercicios.bulkAdd(ejercicios);
    await base.series.bulkAdd(series);
  });
}

/**
 * Suma un ejercicio suelto del catálogo al final. Usa el objetivo con que aparece en
 * alguna rutina; si no está en ninguna, 3 × 8-12.
 */
export async function agregarEjercicioSuelto(base: BaseEntrenos, sesionId: string, ejercicioId: string) {
  const ejercicio = await base.ejercicios.get(ejercicioId);
  if (!ejercicio) return;
  const enRutina = await base.rutinaEjercicios.where('ejercicio_id').equals(ejercicioId).first();
  const objetivo = enRutina
    ? {
        bloque: enRutina.bloque,
        series: enRutina.series,
        min: enRutina.min,
        max: enRutina.max,
        unidad: enRutina.unidad,
        por_lado: enRutina.por_lado,
        descanso_seg: enRutina.descanso_seg,
        rir_min: enRutina.rir_min,
        rir_max: enRutina.rir_max,
      }
    : objetivoSuelto(ejercicio);
  const nuevo = await crearEjercicio(base, {
    ...objetivo,
    sesion_id: sesionId,
    orden: await siguienteOrden(base, sesionId),
    ejercicio_id: ejercicioId,
    es_extra: true,
    origen_extra: 'suelto',
  });
  await base.transaction('rw', [base.sesionEjercicios, base.series], async () => {
    await base.sesionEjercicios.add(nuevo.ejercicio);
    await base.series.bulkAdd(nuevo.series);
  });
}

// --- Terminar ---------------------------------------------------------------------------

/** Termina la sesión. Lo que quedó pendiente cuenta como saltado. */
export async function terminarSesion(base: BaseEntrenos, sesionId: string, ahora = Date.now()) {
  await base.transaction('rw', [base.sesiones, base.sesionEjercicios, base.series], async () => {
    const ids = (await base.sesionEjercicios.where('sesion_id').equals(sesionId).toArray()).map((e) => e.id);
    await base.series
      .where('sesion_ejercicio_id')
      .anyOf(ids)
      .filter((s) => s.estado === 'pendiente')
      .modify({ estado: 'saltada' });
    await base.sesiones.update(sesionId, { estado: 'terminada', fin: ahora, descanso: null });
  });
}

export async function guardarCierre(
  base: BaseEntrenos,
  sesionId: string,
  datos: Partial<Pick<Sesion, 'esfuerzo' | 'nota' | 'minutos_corregidos'>>,
) {
  await base.sesiones.update(sesionId, datos);
}

/** Descarta el entrenamiento: no cuenta en nada, pero no se borra. */
export async function descartarSesion(base: BaseEntrenos, sesionId: string, ahora = Date.now()) {
  await base.sesiones.update(sesionId, { estado: 'descartada', fin: ahora, descanso: null });
}
