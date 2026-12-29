// Tipos del dominio. Siguen la sección 10 del documento, con los cambios de la 16.

export type TipoCarga =
  | 'barra'
  | 'mancuernas'
  | 'mancuerna'
  | 'maquina'
  | 'corporal'
  | 'banda'
  | 'sin_carga';

export const TIPOS_CARGA: readonly TipoCarga[] = [
  'barra',
  'mancuernas',
  'mancuerna',
  'maquina',
  'corporal',
  'banda',
  'sin_carga',
];

export type Bloque =
  | 'calentamiento'
  | 'potencia'
  | 'principal'
  | 'accesorio'
  | 'core'
  | 'movilidad'
  | 'cardio'
  | 'campo';

export const BLOQUES: readonly Bloque[] = [
  'calentamiento',
  'potencia',
  'principal',
  'accesorio',
  'core',
  'movilidad',
  'cardio',
  'campo',
];

export type Unidad = 'reps' | 'seg' | 'min' | 'metros';
export const UNIDADES: readonly Unidad[] = ['reps', 'seg', 'min', 'metros'];

export type Categoria =
  | 'fuerza'
  | 'hipertrofia'
  | 'potencia'
  | 'express'
  | 'campo'
  | 'cardio'
  | 'movilidad'
  | 'core'
  | 'extra';

export const CATEGORIAS: readonly Categoria[] = [
  'fuerza',
  'hipertrofia',
  'potencia',
  'express',
  'campo',
  'cardio',
  'movilidad',
  'core',
  'extra',
];

export interface Ejercicio {
  id: string;
  nombre: string;
  musculo_principal: string;
  secundarios: string[];
  tipo_carga: TipoCarga;
  /** null cuando no aplica ("-"). */
  incremento_kg: number | null;
  alternativas: string[];
  clave_tecnica: string;
  es_propio: boolean;
  archivada: boolean;
}

export interface Rutina {
  id: string;
  nombre: string;
  categoria: Categoria;
  descripcion: string;
  es_de_fabrica: boolean;
  archivada: boolean;
  /** Se puede sumar como extra dentro de otra sesión (16.3). */
  sirve_como_extra: boolean;
}

export interface RutinaEjercicio {
  /** `${rutina_id}#${orden}` en las de fábrica. */
  id: string;
  rutina_id: string;
  orden: number;
  bloque: Bloque;
  ejercicio_id: string;
  series: number;
  min: number;
  max: number;
  unidad: Unidad;
  por_lado: boolean;
  descanso_seg: number;
  rir_min: number | null;
  rir_max: number | null;
}

/** Un día: lista de rutinas. Vacío = descanso. */
export interface DiaPrograma {
  rutinas: string[];
  /** Día "libre": opcional, sin rutina fija (plan del parón). */
  libre: boolean;
}

export interface Programa {
  id: string;
  nombre: string;
  /** semanal: 7 días de lunes a domingo. plan: N días desde la fecha elegida. */
  tipo: 'semanal' | 'plan';
  dias: DiaPrograma[];
  es_de_fabrica: boolean;
}

export interface RutinaPlanificada {
  rutina_id: string;
  extras: string[];
}

export interface DiaPlanificado {
  /** AAAA-MM-DD en hora local. */
  fecha: string;
  rutinas: RutinaPlanificada[];
  libre: boolean;
  programa_id: string | null;
}

export type Fase = 'perder_grasa' | 'ganar_musculo';

export interface Sesion {
  id: string;
  fecha: string;
  rutina_id: string;
  extras: string[];
  estado: 'en_curso' | 'terminada' | 'descartada';
  inicio: number;
  fin: number | null;
  minutos_corregidos: number | null;
  esfuerzo: number | null;
  nota: string;
  fase: Fase;
  /**
   * Descanso en marcha: hora de término (ms) y duración total. Se guarda la hora de
   * término y no los segundos que faltan, porque el iPhone pausa la app en segundo plano.
   */
  descanso: { hasta: number; segundos: number } | null;
}

export interface SesionEjercicio {
  id: string;
  sesion_id: string;
  orden: number;
  ejercicio_id: string;
  reemplaza_a: string | null;
  molestia: boolean;
  nota: string;
  es_extra: boolean;
  /** rutina_id del extra, o "suelto". null si no es extra. */
  origen_extra: string | null;
  // Copia del objetivo: editar la rutina no cambia el historial.
  bloque: Bloque;
  series: number;
  min: number;
  max: number;
  unidad: Unidad;
  por_lado: boolean;
  descanso_seg: number;
  rir_min: number | null;
  rir_max: number | null;
}

export interface Serie {
  id: string;
  sesion_ejercicio_id: string;
  numero: number;
  estado: 'pendiente' | 'hecha' | 'saltada';
  peso_kg: number | null;
  texto_banda: string | null;
  valor: number | null;
  rir: number | null;
  hora: number | null;
}

export interface RegistroCorporal {
  id: string;
  fecha: string;
  peso_kg: number | null;
  cintura_cm: number | null;
}

export interface Ajustes {
  id: 'ajustes';
  fase_activa: Fase;
  fecha_inicio_fase: string;
  sonido: boolean;
  /** ejercicio_id -> incremento elegido por Luisfe. */
  incrementos_personalizados: Record<string, number>;
  /** Versión de los datos semilla cargados. */
  version_datos: number;
  ultimo_respaldo: string | null;
}
