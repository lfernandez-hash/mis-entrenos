// Lee los datos semilla en el formato con barras del documento (secciones 5, 6, 7 y 16)
// y los convierte en objetos. No sabe nada de la base de datos ni de la interfaz.

import {
  BLOQUES,
  CATEGORIAS,
  TIPOS_CARGA,
  UNIDADES,
  type Bloque,
  type Categoria,
  type DiaPrograma,
  type Ejercicio,
  type Programa,
  type Rutina,
  type RutinaEjercicio,
  type TipoCarga,
  type Unidad,
} from '../dominio/tipos';

/** Rutinas que, sin ser de categoría "extra", también se pueden sumar como extra (16.3). */
export const RUTINAS_EXTRA_ADICIONALES = [
  'CORE_A',
  'CORE_B',
  'CADERA_COMPLETA',
  'CADERA_REDUCIDA',
  'CADERA_MINIMA',
] as const;

export interface Semilla {
  ejercicios: Ejercicio[];
  rutinas: Rutina[];
  rutinaEjercicios: RutinaEjercicio[];
  programas: Programa[];
}

export class ErrorSemilla extends Error {
  constructor(public errores: string[]) {
    super(`Datos semilla con ${errores.length} error(es):\n- ${errores.join('\n- ')}`);
  }
}

const NA = '-';

function lineasUtiles(texto: string): { n: number; campos: string[] }[] {
  return texto
    .split(/\r?\n/)
    .map((l, i) => ({ n: i + 1, l: l.trim() }))
    .filter(({ l }) => l !== '' && !l.startsWith('#'))
    .map(({ n, l }) => ({ n, campos: l.split('|').map((c) => c.trim()) }));
}

function lista(valor: string): string[] {
  return valor === NA || valor === '' ? [] : valor.split(',').map((v) => v.trim());
}

function numero(valor: string, donde: string, errores: string[]): number {
  const n = Number(valor.replace(',', '.'));
  if (valor === '' || !Number.isFinite(n)) {
    errores.push(`${donde}: "${valor}" no es un número`);
    return 0;
  }
  return n;
}

function numeroOpcional(valor: string, donde: string, errores: string[]): number | null {
  return valor === NA ? null : numero(valor, donde, errores);
}

function enumeracion<T extends string>(
  valor: string,
  validos: readonly T[],
  donde: string,
  errores: string[],
): T {
  if (!(validos as readonly string[]).includes(valor)) {
    errores.push(`${donde}: "${valor}" no es válido (se espera: ${validos.join(', ')})`);
  }
  return valor as T;
}

function diaDePrograma(valor: string): DiaPrograma {
  if (valor === NA) return { rutinas: [], libre: false };
  if (valor === 'libre') return { rutinas: [], libre: true };
  return { rutinas: valor.split('+').map((r) => r.trim()), libre: false };
}

/** Convierte los textos en objetos. Lanza ErrorSemilla si el formato está mal. */
export function parsearSemilla(textos: {
  ejercicios: string;
  rutinas: string;
  programas: string;
}): Semilla {
  const errores: string[] = [];
  const ejercicios: Ejercicio[] = [];
  const rutinas: Rutina[] = [];
  const rutinaEjercicios: RutinaEjercicio[] = [];
  const programas: Programa[] = [];

  for (const { n, campos } of lineasUtiles(textos.ejercicios)) {
    const donde = `ejercicios.txt línea ${n}`;
    if (campos[0] !== 'E' || campos.length !== 9) {
      errores.push(`${donde}: se esperaban 9 campos empezando por E (hay ${campos.length})`);
      continue;
    }
    const [, id, nombre, principal, secundarios, tipo, incremento, alternativas, clave] = campos;
    ejercicios.push({
      id,
      nombre,
      musculo_principal: principal,
      secundarios: lista(secundarios),
      tipo_carga: enumeracion<TipoCarga>(tipo, TIPOS_CARGA, donde, errores),
      incremento_kg: numeroOpcional(incremento, donde, errores),
      alternativas: lista(alternativas),
      clave_tecnica: clave,
      es_propio: false,
      archivada: false,
    });
  }

  for (const { n, campos } of lineasUtiles(textos.rutinas)) {
    const donde = `rutinas.txt línea ${n}`;
    if (campos[0] === 'R') {
      if (campos.length !== 5) {
        errores.push(`${donde}: una rutina R necesita 5 campos (hay ${campos.length})`);
        continue;
      }
      const [, id, nombre, categoria, descripcion] = campos;
      const cat = enumeracion<Categoria>(categoria, CATEGORIAS, donde, errores);
      rutinas.push({
        id,
        nombre,
        categoria: cat,
        descripcion,
        es_de_fabrica: true,
        archivada: false,
        sirve_como_extra:
          cat === 'extra' || (RUTINAS_EXTRA_ADICIONALES as readonly string[]).includes(id),
      });
    } else if (campos[0] === 'X') {
      if (campos.length !== 13) {
        errores.push(`${donde}: un ejercicio X necesita 13 campos (hay ${campos.length})`);
        continue;
      }
      const [, rutina, orden, bloque, ejercicio, series, min, max, unidad, porLado, descanso, rirMin, rirMax] =
        campos;
      if (porLado !== 'S' && porLado !== 'N') {
        errores.push(`${donde}: por_lado debe ser S o N, no "${porLado}"`);
      }
      const ordenN = numero(orden, donde, errores);
      rutinaEjercicios.push({
        id: `${rutina}#${ordenN}`,
        rutina_id: rutina,
        orden: ordenN,
        bloque: enumeracion<Bloque>(bloque, BLOQUES, donde, errores),
        ejercicio_id: ejercicio,
        series: numero(series, donde, errores),
        min: numero(min, donde, errores),
        max: numero(max, donde, errores),
        unidad: enumeracion<Unidad>(unidad, UNIDADES, donde, errores),
        por_lado: porLado === 'S',
        descanso_seg: numero(descanso, donde, errores),
        rir_min: numeroOpcional(rirMin, donde, errores),
        rir_max: numeroOpcional(rirMax, donde, errores),
      });
    } else {
      errores.push(`${donde}: la línea debe empezar por R o X`);
    }
  }

  for (const { n, campos } of lineasUtiles(textos.programas)) {
    const donde = `programas.txt línea ${n}`;
    const tipo = campos[0];
    const diasEsperados = tipo === 'P' ? 7 : tipo === 'P14' ? 14 : null;
    if (diasEsperados === null) {
      errores.push(`${donde}: la línea debe empezar por P o P14`);
      continue;
    }
    if (campos.length !== 3 + diasEsperados) {
      errores.push(`${donde}: se esperaban ${diasEsperados} días (hay ${campos.length - 3})`);
      continue;
    }
    programas.push({
      id: campos[1],
      nombre: campos[2],
      tipo: tipo === 'P' ? 'semanal' : 'plan',
      dias: campos.slice(3).map(diaDePrograma),
      es_de_fabrica: true,
    });
  }

  if (errores.length) throw new ErrorSemilla(errores);
  return { ejercicios, rutinas, rutinaEjercicios, programas };
}

/** Revisa que todo cuadre: ids únicos, referencias existentes y rangos coherentes. */
export function validarSemilla(s: Semilla): string[] {
  const errores: string[] = [];
  const idsEj = new Set<string>();
  const idsRu = new Set<string>();
  const idsPr = new Set<string>();

  for (const e of s.ejercicios) {
    if (idsEj.has(e.id)) errores.push(`Ejercicio repetido: ${e.id}`);
    idsEj.add(e.id);
  }
  for (const r of s.rutinas) {
    if (idsRu.has(r.id)) errores.push(`Rutina repetida: ${r.id}`);
    idsRu.add(r.id);
  }
  for (const p of s.programas) {
    if (idsPr.has(p.id)) errores.push(`Programa repetido: ${p.id}`);
    idsPr.add(p.id);
  }

  for (const e of s.ejercicios) {
    for (const a of e.alternativas) {
      if (!idsEj.has(a)) errores.push(`${e.id}: la alternativa "${a}" no existe`);
    }
    const conPeso = e.tipo_carga !== 'banda' && e.tipo_carga !== 'sin_carga';
    if (conPeso && e.incremento_kg === null) {
      errores.push(`${e.id}: lleva carga (${e.tipo_carga}) pero no tiene incremento`);
    }
  }

  const ordenesPorRutina = new Map<string, number[]>();
  for (const x of s.rutinaEjercicios) {
    const d = `${x.rutina_id} orden ${x.orden}`;
    if (!idsRu.has(x.rutina_id)) errores.push(`${d}: la rutina no existe`);
    if (!idsEj.has(x.ejercicio_id)) errores.push(`${d}: el ejercicio "${x.ejercicio_id}" no existe`);
    if (x.series < 1) errores.push(`${d}: debe tener al menos 1 serie`);
    if (x.min > x.max) errores.push(`${d}: el mínimo (${x.min}) es mayor que el máximo (${x.max})`);
    if ((x.rir_min === null) !== (x.rir_max === null)) errores.push(`${d}: RIR incompleto`);
    if (x.rir_min !== null && x.rir_max !== null && x.rir_min > x.rir_max) {
      errores.push(`${d}: RIR mínimo mayor que el máximo`);
    }
    if (x.descanso_seg < 0) errores.push(`${d}: descanso negativo`);
    ordenesPorRutina.set(x.rutina_id, [...(ordenesPorRutina.get(x.rutina_id) ?? []), x.orden]);
  }

  for (const r of s.rutinas) {
    const ordenes = (ordenesPorRutina.get(r.id) ?? []).sort((a, b) => a - b);
    if (ordenes.length === 0) errores.push(`${r.id}: la rutina no tiene ejercicios`);
    ordenes.forEach((o, i) => {
      if (o !== i + 1) errores.push(`${r.id}: el orden debe ir 1, 2, 3... (falla en ${o})`);
    });
  }

  for (const p of s.programas) {
    p.dias.forEach((dia, i) => {
      for (const rid of dia.rutinas) {
        if (!idsRu.has(rid)) errores.push(`${p.id} día ${i + 1}: la rutina "${rid}" no existe`);
      }
    });
  }

  return [...new Set(errores)];
}
