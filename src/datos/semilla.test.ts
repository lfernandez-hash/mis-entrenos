import { describe, expect, it } from 'vitest';
import { cargarSemilla } from './semilla';
import { ErrorSemilla, parsearSemilla, validarSemilla } from './parser';
import { duracionEstimadaMin, seriesPorMusculoPrograma } from '../dominio/planificacion';

const s = cargarSemilla();
const programa = (id: string) => s.programas.find((p) => p.id === id)!;
const ejerciciosDe = (rutinaId: string) => s.rutinaEjercicios.filter((x) => x.rutina_id === rutinaId);

describe('datos semilla', () => {
  it('cada referencia existe y no hay errores (criterio de aceptación 1)', () => {
    expect(validarSemilla(s)).toEqual([]);
  });

  it('carga todo lo del documento', () => {
    expect(s.ejercicios).toHaveLength(72); // 55 originales + 17 de los extras
    expect(s.rutinas).toHaveLength(34); // 22 originales + 12 extras
    expect(s.programas.map((p) => p.id)).toEqual(['TP4', 'FB3', 'HIB5', 'ETP6', 'ATL4', 'EXP3', 'PARON14']);
  });

  it('TP4 queda como en la sección 5', () => {
    const tp4 = programa('TP4');
    expect(tp4.tipo).toBe('semanal');
    expect(tp4.dias.map((d) => d.rutinas)).toEqual([
      ['TORSO_A'],
      ['PIERNA_A'],
      ['CADERA_COMPLETA', 'CARDIO_SUAVE'],
      ['TORSO_B'],
      ['PIERNA_B'],
      ['INTERVALOS'],
      [],
    ]);
  });

  it('el parón es un plan de 14 días con un día libre', () => {
    const p = programa('PARON14');
    expect(p.tipo).toBe('plan');
    expect(p.dias).toHaveLength(14);
    expect(p.dias[6]).toEqual({ rutinas: [], libre: true });
    expect(p.dias[2]).toEqual({ rutinas: [], libre: false });
    expect(p.dias[13].rutinas).toEqual(['VUELTA']);
  });

  it('marca qué rutinas sirven como extra (16.3)', () => {
    const extras = s.rutinas.filter((r) => r.sirve_como_extra).map((r) => r.id);
    expect(extras).toHaveLength(17);
    expect(extras).toContain('EXTRA_BRAZOS');
    expect(extras).toContain('CORE_A');
    expect(extras).toContain('CADERA_MINIMA');
    expect(extras).not.toContain('TORSO_A');
  });

  it('lee bien un ejercicio con RIR y otro sin RIR', () => {
    const banca = ejerciciosDe('TORSO_A').find((x) => x.ejercicio_id === 'press_banca')!;
    expect(banca).toMatchObject({ series: 3, min: 6, max: 8, rir_min: 1, rir_max: 2, por_lado: false, descanso_seg: 150 });
    const pallof = ejerciciosDe('PIERNA_A').find((x) => x.ejercicio_id === 'press_pallof')!;
    expect(pallof).toMatchObject({ bloque: 'core', por_lado: true, rir_min: null, rir_max: null });
  });
});

describe('series semanales por músculo (tabla de la sección 6)', () => {
  const tabla: Record<string, [number, number, number, number, number, number]> = {
    //        pecho espalda hombro_lat cuadriceps isquios gluteo
    TP4: [9, 13.5, 7.5, 8.5, 12, 15.5],
    FB3: [9, 9, 7.5, 9, 9.5, 10.5],
    HIB5: [12, 18, 7.5, 8.5, 12, 15.5],
    ETP6: [12, 21, 9, 8.5, 12, 15.5],
    ATL4: [6, 6, 4.5, 6, 6, 6],
    EXP3: [6, 10, 6, 3, 5, 3],
  };
  for (const [id, esperado] of Object.entries(tabla)) {
    it(id, () => {
      const r = seriesPorMusculoPrograma(programa(id), s.rutinaEjercicios, s.ejercicios);
      const musculos = ['pecho', 'espalda', 'hombro_lateral', 'cuadriceps', 'isquios', 'gluteo'];
      expect(musculos.map((m) => r[m] ?? 0)).toEqual(esperado);
    });
  }
});

describe('duración estimada (tabla de la sección 6, tolerancia ±5 min según 16.2 g)', () => {
  const tabla: Record<string, number> = {
    TORSO_A: 50, PIERNA_A: 60, TORSO_B: 50, PIERNA_B: 60, FULL_A: 50, FULL_B: 60, FULL_C: 60,
    EMPUJE: 45, TIRON: 40, EXPRESS_TORSO: 30, EXPRESS_PIERNA: 30, POTENCIA: 35, VELOCIDAD: 35,
    INTERVALOS: 30, CARDIO_SUAVE: 30, ARQUERO: 25, VUELTA: 25, CADERA_COMPLETA: 20,
    CADERA_REDUCIDA: 5, CADERA_MINIMA: 5, CORE_A: 15, CORE_B: 15,
  };
  for (const [id, minutos] of Object.entries(tabla)) {
    it(`${id} ≈ ${minutos} min`, () => {
      const calculado = duracionEstimadaMin(ejerciciosDe(id));
      expect(Math.abs(calculado - minutos)).toBeLessThanOrEqual(5);
    });
  }
});

describe('el lector detecta errores', () => {
  it('rechaza un tipo de carga inventado', () => {
    expect(() =>
      parsearSemilla({ ejercicios: 'E|x|X|pecho|-|piedra|1|-|ok', rutinas: '', programas: '' }),
    ).toThrow(ErrorSemilla);
  });

  it('avisa si una rutina usa un ejercicio que no existe', () => {
    const malo = parsearSemilla({
      ejercicios: 'E|a|A|pecho|-|barra|2.5|-|ok',
      rutinas: 'R|R1|Uno|fuerza|d\nX|R1|1|principal|fantasma|3|6|8|reps|N|90|1|2',
      programas: 'P|P1|Prog|R1|NO_EXISTE|-|-|-|-|-',
    });
    const errores = validarSemilla(malo);
    expect(errores.some((e) => e.includes('fantasma'))).toBe(true);
    expect(errores.some((e) => e.includes('NO_EXISTE'))).toBe(true);
  });
});
