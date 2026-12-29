// Base de datos local en el teléfono (IndexedDB, mediante Dexie). Sin servidor.

import Dexie, { type EntityTable } from 'dexie';
import type {
  Ajustes,
  DiaPlanificado,
  Ejercicio,
  Programa,
  RegistroCorporal,
  Rutina,
  RutinaEjercicio,
  Serie,
  Sesion,
  SesionEjercicio,
} from '../dominio/tipos';
import type { Semilla } from './parser';

export class BaseEntrenos extends Dexie {
  ejercicios!: EntityTable<Ejercicio, 'id'>;
  rutinas!: EntityTable<Rutina, 'id'>;
  rutinaEjercicios!: EntityTable<RutinaEjercicio, 'id'>;
  programas!: EntityTable<Programa, 'id'>;
  diasPlanificados!: EntityTable<DiaPlanificado, 'fecha'>;
  sesiones!: EntityTable<Sesion, 'id'>;
  sesionEjercicios!: EntityTable<SesionEjercicio, 'id'>;
  series!: EntityTable<Serie, 'id'>;
  registrosCorporales!: EntityTable<RegistroCorporal, 'id'>;
  ajustes!: EntityTable<Ajustes, 'id'>;

  constructor(nombre = 'mis-entrenos') {
    super(nombre);
    // Solo se indexan los campos por los que se busca.
    this.version(1).stores({
      ejercicios: 'id',
      rutinas: 'id, categoria',
      rutinaEjercicios: 'id, rutina_id, ejercicio_id',
      programas: 'id',
      diasPlanificados: 'fecha',
      sesiones: 'id, fecha, estado, rutina_id',
      sesionEjercicios: 'id, sesion_id, ejercicio_id',
      series: 'id, sesion_ejercicio_id',
      registrosCorporales: 'id, fecha',
      ajustes: 'id',
    });
  }
}

export const db = new BaseEntrenos();

/** Fecha local AAAA-MM-DD (no UTC: en Chile la medianoche UTC cae a las 21:00). */
export function fechaLocal(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function ajustesIniciales(version: number): Ajustes {
  return {
    id: 'ajustes',
    fase_activa: 'perder_grasa',
    fecha_inicio_fase: fechaLocal(),
    sonido: true,
    incrementos_personalizados: {},
    version_datos: version,
    ultimo_respaldo: null,
  };
}

export type ResultadoSiembra = 'primera_vez' | 'actualizada' | 'sin_cambios';

/**
 * Carga los datos de fábrica la primera vez, y los actualiza cuando sube la versión.
 * Nunca toca lo creado por Luisfe ni el historial. Lo de fábrica que desaparece de la
 * semilla se archiva, no se borra.
 */
export async function sembrar(base: BaseEntrenos, semilla: Semilla, version: number): Promise<ResultadoSiembra> {
  return base.transaction(
    'rw',
    [base.ejercicios, base.rutinas, base.rutinaEjercicios, base.programas, base.ajustes],
    async () => {
      const ajustes = await base.ajustes.get('ajustes');
      if (ajustes && ajustes.version_datos >= version) return 'sin_cambios';

      if (ajustes) {
        // Actualización: archivar lo de fábrica que ya no viene.
        const idsEj = new Set(semilla.ejercicios.map((e) => e.id));
        const idsRu = new Set(semilla.rutinas.map((r) => r.id));
        const idsPr = new Set(semilla.programas.map((p) => p.id));
        await base.ejercicios
          .filter((e) => !e.es_propio && !idsEj.has(e.id))
          .modify({ archivada: true });
        await base.rutinas
          .filter((r) => r.es_de_fabrica && !idsRu.has(r.id))
          .modify({ archivada: true });
        await base.programas.filter((p) => p.es_de_fabrica && !idsPr.has(p.id)).delete();
        // Los ejercicios de las rutinas de fábrica se reemplazan completos.
        const rutinasFabrica = (await base.rutinas.filter((r) => r.es_de_fabrica).toArray()).map((r) => r.id);
        await base.rutinaEjercicios.where('rutina_id').anyOf(rutinasFabrica).delete();
      }

      await base.ejercicios.bulkPut(semilla.ejercicios);
      await base.rutinas.bulkPut(semilla.rutinas);
      await base.rutinaEjercicios.bulkPut(semilla.rutinaEjercicios);
      await base.programas.bulkPut(semilla.programas);
      await base.ajustes.put(ajustes ? { ...ajustes, version_datos: version } : ajustesIniciales(version));
      return ajustes ? 'actualizada' : 'primera_vez';
    },
  );
}

/**
 * Pide al navegador que no borre los datos por falta de espacio o desuso.
 * Devuelve true si quedó protegido.
 */
export async function pedirAlmacenamientoPersistente(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false;
  if (await navigator.storage.persisted()) return true;
  return navigator.storage.persist();
}
