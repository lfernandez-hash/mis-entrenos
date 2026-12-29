import { describe, expect, it } from 'vitest';
import {
  avance,
  leerNumero,
  minutosInactivos,
  pasoPeso,
  posicionActual,
  queRegistrar,
  reloj,
  seriesIniciales,
  volumenSerie,
} from './sesion';
import type { Serie, SesionEjercicio } from './tipos';

let n = 0;
const id = () => `s${n++}`;

const ej = (parcial: Partial<SesionEjercicio>): SesionEjercicio => ({
  id: 'e1',
  sesion_id: 'x',
  orden: 1,
  ejercicio_id: 'press_banca',
  reemplaza_a: null,
  molestia: false,
  nota: '',
  es_extra: false,
  origen_extra: null,
  bloque: 'principal',
  series: 3,
  min: 6,
  max: 8,
  unidad: 'reps',
  por_lado: false,
  descanso_seg: 150,
  rir_min: 1,
  rir_max: 2,
  ...parcial,
});

const serie = (parcial: Partial<Serie>): Serie => ({
  id: id(),
  sesion_ejercicio_id: 'e1',
  numero: 1,
  estado: 'pendiente',
  peso_kg: null,
  texto_banda: null,
  valor: null,
  rir: null,
  hora: null,
  ...parcial,
});

describe('series iniciales', () => {
  it('primera vez: valor = máximo del rango, peso vacío, RIR = rir_max', () => {
    const s = seriesIniciales(ej({}), null, id);
    expect(s).toHaveLength(3);
    expect(s.map((x) => x.numero)).toEqual([1, 2, 3]);
    expect(s[0]).toMatchObject({ estado: 'pendiente', valor: 8, peso_kg: null, rir: 2 });
  });

  it('con historial: lo de la última vez en cada serie', () => {
    const antes = [serie({ peso_kg: 60, valor: 8 }), serie({ peso_kg: 60, valor: 7 })];
    const s = seriesIniciales(ej({}), antes, id);
    expect(s.map((x) => [x.peso_kg, x.valor])).toEqual([
      [60, 8],
      [60, 7],
      [60, 7], // si la vez anterior hubo menos series, repite la última
    ]);
  });

  it('calentamiento y ejercicios sin RIR no precargan RIR', () => {
    expect(seriesIniciales(ej({ bloque: 'calentamiento' }), null, id)[0].rir).toBeNull();
    expect(seriesIniciales(ej({ rir_min: null, rir_max: null }), null, id)[0].rir).toBeNull();
  });

  it('qué se anota según la carga y el bloque', () => {
    expect(queRegistrar('barra', 'principal')).toBe('peso');
    expect(queRegistrar('corporal', 'principal')).toBe('peso'); // lastre o asistencia
    expect(queRegistrar('banda', 'core')).toBe('banda');
    expect(queRegistrar('sin_carga', 'core')).toBe('nada');
    expect(queRegistrar('barra', 'calentamiento')).toBe('nada');
  });
});

describe('dónde va', () => {
  const ejercicios = [ej({ id: 'a', orden: 1 }), ej({ id: 'b', orden: 2 })];

  it('ejercicio y serie actuales', () => {
    const series = [
      serie({ sesion_ejercicio_id: 'a', numero: 1, estado: 'hecha' }),
      serie({ sesion_ejercicio_id: 'a', numero: 2 }),
      serie({ sesion_ejercicio_id: 'b', numero: 1 }),
    ];
    expect(posicionActual(ejercicios, series)).toEqual({ ejercicio: 0, serie: 2 });
    series[1].estado = 'saltada';
    expect(posicionActual(ejercicios, series)).toEqual({ ejercicio: 1, serie: 1 });
    expect(avance(series)).toEqual({ hechas: 2, total: 3 });
    series[2].estado = 'hecha';
    expect(posicionActual(ejercicios, series)).toEqual({ ejercicio: 2, serie: 0 });
  });

  it('respeta el orden cambiado', () => {
    const reordenados = [ej({ id: 'a', orden: 2 }), ej({ id: 'b', orden: 1 })];
    const series = [serie({ sesion_ejercicio_id: 'a' }), serie({ sesion_ejercicio_id: 'b' })];
    expect(posicionActual(reordenados, series).ejercicio).toBe(0);
    expect(series.find((s) => s.sesion_ejercicio_id === 'b')).toBeDefined();
  });
});

describe('tiempo', () => {
  const min = 60000;
  it('cuenta solo huecos de más de 30 minutos', () => {
    expect(minutosInactivos(0, [5 * min, 10 * min], 40 * min)).toBe(0);
    expect(minutosInactivos(0, [5 * min, 50 * min], 55 * min)).toBe(45);
    expect(minutosInactivos(0, [5 * min], 125 * min)).toBe(120); // se olvidó de terminar
  });

  it('reloj', () => {
    expect(reloj(0)).toBe('0:00');
    expect(reloj(150_000)).toBe('2:30');
    expect(reloj(3_725_000)).toBe('1:02:05');
    expect(reloj(-5000)).toBe('0:00');
  });
});

describe('números', () => {
  it('acepta coma o punto', () => {
    expect(leerNumero('62,5')).toBe(62.5);
    expect(leerNumero('62.5')).toBe(62.5);
    expect(leerNumero(' ')).toBeNull();
    expect(leerNumero('-20')).toBe(-20);
    expect(leerNumero('abc')).toBeUndefined();
  });

  it('sube y baja por incremento sin decimales raros', () => {
    expect(pasoPeso(60, 2.5, 1)).toBe(62.5);
    expect(pasoPeso(0.1, 0.2, 1)).toBe(0.3);
    expect(pasoPeso(null, 2.5, 1)).toBe(2.5);
    expect(pasoPeso(-20, 2.5, 1)).toBe(-17.5); // asistencia: subir = acercarse a 0
  });
});

describe('volumen de carga', () => {
  const hecha = (peso: number, valor: number) => ({ estado: 'hecha' as const, peso_kg: peso, valor });

  it('búlgara 10 kg × 8 por lado = 320 kg (criterio del documento)', () => {
    expect(volumenSerie(hecha(10, 8), 'mancuernas', 'reps', true)).toBe(320);
  });

  it('barra, banda, sin carga, corporal, segundos y series no hechas', () => {
    expect(volumenSerie(hecha(60, 8), 'barra', 'reps', false)).toBe(480);
    expect(volumenSerie(hecha(10, 8), 'banda', 'reps', false)).toBe(0);
    expect(volumenSerie(hecha(10, 8), 'sin_carga', 'reps', false)).toBe(0);
    expect(volumenSerie(hecha(-20, 8), 'corporal', 'reps', false)).toBe(0); // asistencia
    expect(volumenSerie(hecha(10, 8), 'corporal', 'reps', false)).toBe(80); // lastre
    expect(volumenSerie(hecha(20, 40), 'mancuernas', 'seg', false)).toBe(0);
    expect(volumenSerie({ estado: 'saltada', peso_kg: 60, valor: 8 }, 'barra', 'reps', false)).toBe(0);
  });
});
