// Rutinas y sus ejercicios en memoria, para nombres y duraciones en cualquier pantalla.

import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../datos/db';
import { duracionEstimadaMin } from '../dominio/planificacion';
import { CATEGORIAS, type Categoria, type Rutina, type RutinaEjercicio } from '../dominio/tipos';

export interface Catalogo {
  rutinas: Map<string, Rutina>;
  /** No archivadas, ordenadas por categoría y nombre. */
  lista: Rutina[];
  /** Minutos estimados de una o varias rutinas hechas en la misma sesión. */
  minutos: (ids: string[]) => number;
  nombre: (id: string) => string;
  /** Nombre de un extra sin la palabra "Extra": "Brazos". */
  nombreExtra: (id: string) => string;
}

export function useCatalogo(): Catalogo | undefined {
  return useLiveQuery(async () => {
    const [rutinas, items] = await Promise.all([db.rutinas.toArray(), db.rutinaEjercicios.toArray()]);
    const porRutina = new Map<string, RutinaEjercicio[]>();
    for (const x of items) porRutina.set(x.rutina_id, [...(porRutina.get(x.rutina_id) ?? []), x]);
    const orden = (c: Categoria) => CATEGORIAS.indexOf(c);
    const mapa = new Map(rutinas.map((r) => [r.id, r]));
    return {
      rutinas: mapa,
      lista: rutinas
        .filter((r) => !r.archivada)
        .sort((a, b) => orden(a.categoria) - orden(b.categoria) || a.nombre.localeCompare(b.nombre, 'es')),
      minutos: (ids: string[]) => duracionEstimadaMin(ids.flatMap((id) => porRutina.get(id) ?? [])),
      nombre: (id: string) => mapa.get(id)?.nombre ?? id,
      nombreExtra: (id: string) => {
        const n = (mapa.get(id)?.nombre ?? id).replace(/^Extra /, '');
        return n.charAt(0).toUpperCase() + n.slice(1);
      },
    };
  });
}
