import { describe, expect, it } from 'vitest';
import {
  agregarExtra,
  agregarRutina,
  cambiarRutina,
  copiarSemana,
  diasDePrograma,
  diaVacio,
  estadoDia,
  fechasDeSemana,
  indiceDiaSemana,
  intercambiarDias,
  lunesDe,
  marcarDescanso,
  minutosDeSesion,
  quitarExtra,
  quitarRutina,
  resumenSemana,
  sumarDias,
} from './semana';
import { componerSesion } from './planificacion';
import { cargarSemilla } from '../datos/semilla';
import { fechaLocal } from '../datos/db';
import type { DiaPlanificado, Sesion } from './tipos';

const semilla = cargarSemilla();
const programa = (id: string) => semilla.programas.find((p) => p.id === id)!;

function sesion(parcial: Partial<Sesion>): Sesion {
  return {
    id: 's',
    fecha: '2026-12-28',
    rutina_id: 'TORSO_A',
    extras: [],
    estado: 'terminada',
    inicio: 0,
    fin: 60 * 60000,
    minutos_corregidos: null,
    esfuerzo: null,
    nota: '',
    fase: 'perder_grasa',
    descanso: null,
    ...parcial,
  };
}

describe('fechas', () => {
  it('la semana parte el lunes', () => {
    expect(lunesDe('2026-12-29')).toBe('2026-12-28'); // martes
    expect(lunesDe('2026-12-28')).toBe('2026-12-28'); // lunes
    expect(lunesDe('2027-01-03')).toBe('2026-12-28'); // domingo
    expect(indiceDiaSemana('2027-01-03')).toBe(6);
  });

  it('un entrenamiento del domingo a las 23:30 cuenta en esa semana', () => {
    const domingo = new Date(2027, 0, 3, 23, 30);
    expect(lunesDe(fechaLocal(domingo))).toBe('2026-12-28');
  });

  it('cruza meses, años y los cambios de horario de Chile', () => {
    expect(sumarDias('2026-12-31', 1)).toBe('2027-01-01');
    expect(sumarDias('2027-03-01', -1)).toBe('2027-02-28');
    // Chile cambia de horario a inicios de abril y de septiembre.
    expect(fechasDeSemana('2027-04-05')).toHaveLength(7);
    expect(sumarDias('2027-04-03', 1)).toBe('2027-04-04');
    expect(sumarDias('2027-09-04', 1)).toBe('2027-09-05');
    expect(sumarDias('2027-09-05', 1)).toBe('2027-09-06');
  });
});

describe('programas', () => {
  it('TP4 llena de lunes a domingo, aunque se aplique un miércoles', () => {
    const dias = diasDePrograma(programa('TP4'), '2026-12-30');
    expect(dias.map((d) => d.fecha)).toEqual(fechasDeSemana('2026-12-28'));
    expect(dias[0].rutinas).toEqual([{ rutina_id: 'TORSO_A', extras: [] }]);
    // Miércoles con dos rutinas: son dos sesiones.
    expect(dias[2].rutinas.map((r) => r.rutina_id)).toEqual(['CADERA_COMPLETA', 'CARDIO_SUAVE']);
    expect(dias[6]).toMatchObject({ rutinas: [], libre: false, programa_id: 'TP4' });
  });

  it('el parón de 14 días parte en la fecha elegida', () => {
    const dias = diasDePrograma(programa('PARON14'), '2026-12-30');
    expect(dias).toHaveLength(14);
    expect(dias[0]).toMatchObject({ fecha: '2026-12-30', rutinas: [{ rutina_id: 'FULL_A' }] });
    expect(dias[6]).toMatchObject({ fecha: '2027-01-05', libre: true, rutinas: [] });
    expect(dias[13]).toMatchObject({ fecha: '2027-01-12', rutinas: [{ rutina_id: 'VUELTA' }] });
  });

  it('copiar semana conserva el día de la semana y los extras', () => {
    const base = diasDePrograma(programa('TP4'), '2026-12-28');
    base[0] = agregarExtra(base[0], 0, 'EXTRA_BRAZOS');
    const copia = copiarSemana(base, '2027-01-04');
    expect(copia[0]).toMatchObject({ fecha: '2027-01-04', rutinas: [{ rutina_id: 'TORSO_A', extras: ['EXTRA_BRAZOS'] }] });
    expect(copia[6].fecha).toBe('2027-01-10');
    // La copia es independiente del original.
    copia[0].rutinas[0].extras.push('CORE_A');
    expect(base[0].rutinas[0].extras).toEqual(['EXTRA_BRAZOS']);
  });
});

describe('editar un día', () => {
  const lunes: DiaPlanificado = diasDePrograma(programa('TP4'), '2026-12-28')[0];

  it('cambiar la rutina conserva los extras', () => {
    const d = cambiarRutina(agregarExtra(lunes, 0, 'CORE_A'), 0, 'FULL_A');
    expect(d.rutinas).toEqual([{ rutina_id: 'FULL_A', extras: ['CORE_A'] }]);
    expect(lunes.rutinas).toEqual([{ rutina_id: 'TORSO_A', extras: [] }]); // sin mutar
  });

  it('combinar, quitar y no repetir extras', () => {
    let d = agregarRutina(lunes, 'CARDIO_SUAVE');
    d = agregarExtra(d, 0, 'EXTRA_BRAZOS');
    d = agregarExtra(d, 0, 'EXTRA_BRAZOS');
    d = agregarExtra(d, 0, 'CORE_A');
    expect(d.rutinas[0].extras).toEqual(['EXTRA_BRAZOS', 'CORE_A']);
    d = quitarExtra(d, 0, 'EXTRA_BRAZOS');
    expect(d.rutinas[0].extras).toEqual(['CORE_A']);
    d = quitarRutina(d, 0);
    expect(d.rutinas).toEqual([{ rutina_id: 'CARDIO_SUAVE', extras: [] }]);
  });

  it('agregar a un día libre lo vuelve planificado; descanso lo vacía', () => {
    const libre = { ...diaVacio('2027-01-05'), libre: true };
    expect(agregarRutina(libre, 'CARDIO_SUAVE').libre).toBe(false);
    expect(marcarDescanso(lunes)).toMatchObject({ rutinas: [], libre: false });
  });

  it('mover intercambia el contenido y deja las fechas', () => {
    const [a, b] = intercambiarDias(lunes, diaVacio('2027-01-03'));
    expect(a).toMatchObject({ fecha: '2026-12-28', rutinas: [] });
    expect(b).toMatchObject({ fecha: '2027-01-03', rutinas: [{ rutina_id: 'TORSO_A' }] });
  });
});

describe('estado de cada día', () => {
  const dia = diasDePrograma(programa('TP4'), '2026-12-28')[2]; // miércoles 30: cadera + cardio
  const hoy = '2026-12-30';

  it('planificado, en curso, completado y no realizado', () => {
    expect(estadoDia(dia, [], hoy)).toBe('planificado');
    expect(estadoDia(dia, [sesion({ fecha: hoy, estado: 'en_curso' })], hoy)).toBe('en_curso');
    const una = sesion({ fecha: hoy, rutina_id: 'CADERA_COMPLETA' });
    expect(estadoDia(dia, [una], hoy)).toBe('planificado'); // falta el cardio
    expect(estadoDia(dia, [una, sesion({ fecha: hoy, rutina_id: 'CARDIO_SUAVE' })], hoy)).toBe('completado');
    expect(estadoDia(dia, [una], '2026-12-31')).toBe('no_realizado');
    expect(estadoDia(dia, [sesion({ fecha: hoy, rutina_id: 'CADERA_COMPLETA', estado: 'descartada' })], hoy)).toBe(
      'planificado',
    );
  });

  it('descanso, libre, sin plan y entrenamiento no planificado', () => {
    expect(estadoDia(undefined, [], hoy)).toBe('sin_plan');
    expect(estadoDia(diaVacio(hoy), [], hoy)).toBe('descanso');
    expect(estadoDia({ ...diaVacio(hoy), libre: true }, [], hoy)).toBe('libre');
    expect(estadoDia(diaVacio(hoy), [sesion({ fecha: hoy })], hoy)).toBe('completado');
  });
});

describe('resumen de la semana', () => {
  it('cuenta rutinas planificadas, sesiones hechas y minutos', () => {
    const dias = diasDePrograma(programa('TP4'), '2026-12-28');
    const r = resumenSemana(
      dias,
      [
        sesion({ fecha: '2026-12-28' }),
        sesion({ fecha: '2026-12-29', minutos_corregidos: 45 }),
        sesion({ fecha: '2026-12-30', estado: 'en_curso', fin: null }),
        sesion({ fecha: '2027-01-04' }), // otra semana
      ],
      '2026-12-28',
    );
    expect(r).toEqual({ planificadas: 7, hechas: 2, minutos: 105 });
  });

  it('minutos de sesión: corregidos mandan; sin término, 0', () => {
    expect(minutosDeSesion(sesion({ inicio: 0, fin: 50 * 60000 + 29000 }))).toBe(50);
    expect(minutosDeSesion(sesion({ minutos_corregidos: 30 }))).toBe(30);
    expect(minutosDeSesion(sesion({ fin: null }))).toBe(0);
  });
});

describe('armar una sesión con extras', () => {
  it('la rutina primero y los extras al final, en el orden elegido', () => {
    const items = componerSesion('TORSO_A', ['EXTRA_BRAZOS', 'CORE_A'], semilla.rutinaEjercicios);
    const torso = semilla.rutinaEjercicios.filter((x) => x.rutina_id === 'TORSO_A').length;
    const brazos = semilla.rutinaEjercicios.filter((x) => x.rutina_id === 'EXTRA_BRAZOS').length;
    expect(items.map((x) => x.posicion)).toEqual(items.map((_, i) => i + 1));
    expect(items.slice(0, torso).every((x) => !x.es_extra)).toBe(true);
    expect(items[torso]).toMatchObject({ ejercicio_id: 'curl_biceps', es_extra: true, origen_extra: 'EXTRA_BRAZOS' });
    expect(items[torso + brazos].origen_extra).toBe('CORE_A');
  });
});
