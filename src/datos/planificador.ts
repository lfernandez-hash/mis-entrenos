// Guardar y leer la planificación en la base local.

import type { BaseEntrenos } from './db';
import type { DiaPlanificado } from '../dominio/tipos';
import { copiarSemana, diasDePrograma, fechasDeSemana, intercambiarDias, diaVacio, sumarDias } from '../dominio/semana';

export async function leerDias(base: BaseEntrenos, fechas: string[]): Promise<Map<string, DiaPlanificado>> {
  const dias = await base.diasPlanificados.bulkGet(fechas);
  return new Map(dias.filter((d): d is DiaPlanificado => !!d).map((d) => [d.fecha, d]));
}

export async function guardarDia(base: BaseEntrenos, dia: DiaPlanificado): Promise<void> {
  await base.diasPlanificados.put(dia);
}

/** Deja el día "sin planificar" (distinto de descanso). */
export async function borrarDia(base: BaseEntrenos, fecha: string): Promise<void> {
  await base.diasPlanificados.delete(fecha);
}

/** Fechas que el programa pisaría y que ya tienen algo planificado (para pedir confirmación). */
export async function fechasOcupadas(base: BaseEntrenos, fechas: string[]): Promise<string[]> {
  return [...(await leerDias(base, fechas)).keys()].sort();
}

/** Llena los días con un programa. Reemplaza lo que hubiera en esas fechas y nada más. */
export async function usarPrograma(base: BaseEntrenos, programaId: string, inicio: string): Promise<DiaPlanificado[]> {
  const programa = await base.programas.get(programaId);
  if (!programa) throw new Error(`No existe el programa ${programaId}`);
  const dias = diasDePrograma(programa, inicio);
  await base.diasPlanificados.bulkPut(dias);
  return dias;
}

/**
 * Copia la semana anterior en la semana del `lunes`. Los días sin planificar de la
 * semana anterior quedan sin planificar también en la nueva. Devuelve cuántos copió.
 */
export async function copiarSemanaAnterior(base: BaseEntrenos, lunes: string): Promise<number> {
  return base.transaction('rw', base.diasPlanificados, async () => {
    const anteriores = [...(await leerDias(base, fechasDeSemana(sumarDias(lunes, -7)))).values()];
    if (anteriores.length === 0) return 0;
    await base.diasPlanificados.where('fecha').anyOf(fechasDeSemana(lunes)).delete();
    await base.diasPlanificados.bulkPut(copiarSemana(anteriores, lunes));
    return anteriores.length;
  });
}

/** Mueve el contenido de un día a otro, intercambiándolos. */
export async function moverDia(base: BaseEntrenos, desde: string, hacia: string): Promise<void> {
  if (desde === hacia) return;
  await base.transaction('rw', base.diasPlanificados, async () => {
    const dias = await leerDias(base, [desde, hacia]);
    const a = dias.get(desde);
    const b = dias.get(hacia);
    const [nuevoA, nuevoB] = intercambiarDias(a ?? diaVacio(desde), b ?? diaVacio(hacia));
    // Si un lado estaba sin planificar, el otro queda sin planificar tras el cambio.
    if (b) await base.diasPlanificados.put(nuevoA);
    else await base.diasPlanificados.delete(desde);
    if (a) await base.diasPlanificados.put(nuevoB);
    else await base.diasPlanificados.delete(hacia);
  });
}
